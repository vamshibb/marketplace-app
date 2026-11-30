require('ts-node/register/transpile-only');

const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { Module } = require('node:module');
const { Prisma } = require('../src/generated/prisma');

function stub(path, exports) {
  const id = require.resolve(path);
  const module = new Module(id);
  module.exports = exports;
  require.cache[id] = module;
}

let order, deposit, dispute, calls, failRelease, persistRelease;
const provider = {};
const prisma = {
  order: { findUnique: async () => ({ ...order }) },
  $transaction: async (callback, options) => {
    assert.equal(options.isolationLevel, 'Serializable');
    return callback({
      order: {
        ...prisma.order,
        update: async ({ data }) => {
          Object.assign(order, data);
          return { ...order };
        },
      },
      rentalDispute: { findUnique: async () => dispute },
      payment: { findUnique: async () => deposit },
    });
  },
};

stub('../src/prisma/client.ts', { prisma });
stub('../src/services/paymentProvider.ts', { getConfiguredPaymentProvider: () => provider });
stub('../src/services/payment.service.ts', {
  releaseRentalDeposit: async (id, configuredProvider) => {
    assert.equal(id, order.id);
    assert.equal(configuredProvider, provider);
    assert.ok(order.returnSettlementStartedAt instanceof Date);
    assert.equal(order.status, 'RETURN_PENDING');
    calls.push('release');
    if (failRelease) throw new Error('release unavailable');
    if (persistRelease) deposit.status = 'CANCELLED';
  },
});
stub('../src/dto/order.dto.ts', { toOrderDTO: (order) => order });
stub('../src/services/notification.service.ts', {
  notifyRentalTransition: async () => calls.push('notification'),
});
stub('../src/utils/availabilityPublisher.ts', {
  publishAvailabilityChanged: (_id, reason) => calls.push(reason),
});
stub('../src/utils/userRealtimePublisher.ts', {
  publishOrderChanged: () => calls.push('order_changed'),
});

const { transitionRental } = require('../src/services/order.service.ts');
const { openRentalDispute } = require('../src/services/rentalDispute.service.ts');
const { confirmRentalReturnAtomically } = require('../src/repositories/order.repository.ts');
const confirm = () => transitionRental('order-1', 'seller-1', 'confirm-return');
const conflict = (error) => error.statusCode === 409;

beforeEach(() => {
  order = {
    id: 'order-1',
    buyerId: 'buyer-1',
    sellerId: 'seller-1',
    transactionType: 'RENT',
    status: 'RETURN_PENDING',
    rentalDepositAmount: new Prisma.Decimal(50),
    returnSettlementStartedAt: null,
  };
  deposit = { status: 'AUTHORIZED' };
  dispute = null;
  calls = [];
  failRelease = false;
  persistRelease = true;
});

test('failed release leaves a claim that blocks disputes and can be retried', async () => {
  failRelease = true;
  await assert.rejects(confirm(), /release unavailable/);
  const claim = order.returnSettlementStartedAt;
  assert.ok(claim instanceof Date);
  assert.equal(order.status, 'RETURN_PENDING');
  await assert.rejects(openRentalDispute(order.id, order.buyerId, 'damage'), conflict);
  assert.deepEqual(calls, ['release']);

  failRelease = false;
  assert.equal((await confirm()).status, 'COMPLETED');
  assert.equal(order.returnSettlementStartedAt, claim);
  assert.equal((await confirm()).status, 'COMPLETED');
  assert.deepEqual(calls, ['release', 'release', 'order_changed', 'RENTAL_COMPLETED', 'notification']);
});

test('final verification requires persisted settlement before completing', async () => {
  const result = await confirmRentalReturnAtomically(order.id, order.sellerId);
  assert.equal(result.kind, 'deposit-conflict');
  assert.deepEqual(calls, []);

  persistRelease = false;
  await assert.rejects(confirm(), conflict);
  assert.equal(order.status, 'RETURN_PENDING');
  assert.deepEqual(calls, ['release']);

  deposit.status = 'CANCELLED';
  assert.equal((await confirm()).status, 'COMPLETED');
  assert.deepEqual(calls, ['release', 'order_changed', 'RENTAL_COMPLETED', 'notification']);
});

for (const [resolution, expectedStatus] of [
  ['RELEASE_DEPOSIT', 'CANCELLED'],
  ['CAPTURE_DEPOSIT', 'CAPTURED'],
]) {
  test(`resolved ${resolution} requires ${expectedStatus} without another provider call`, async () => {
    dispute = { status: 'RESOLVED', resolution };
    await assert.rejects(confirm(), conflict);
    assert.deepEqual(calls, []);
    deposit.status = expectedStatus;
    assert.equal((await confirm()).status, 'COMPLETED');
    assert.deepEqual(calls, ['order_changed', 'RENTAL_COMPLETED', 'notification']);
  });
}

test('deposit-free completion blocks unresolved disputes and unexpected deposits', async () => {
  order.rentalDepositAmount = new Prisma.Decimal(0);
  await assert.rejects(confirm(), conflict);
  deposit = null;
  dispute = { status: 'RESOLVING' };
  await assert.rejects(confirm(), conflict);
  dispute.status = 'CANCELLED';
  assert.equal((await confirm()).status, 'COMPLETED');
  assert.deepEqual(calls, ['order_changed', 'RENTAL_COMPLETED', 'notification']);
});

test('required rental deposit must have a payment record', async () => {
  deposit = null;

  await assert.rejects(
    confirm(),
    conflict
  );

  assert.equal(order.status, 'RETURN_PENDING');
  assert.equal(order.returnSettlementStartedAt, null);
  assert.deepEqual(calls, []);
});