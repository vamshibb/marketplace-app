const { test } = require("node:test");
const assert = require("node:assert/strict");

const products = [
  { id: "reserved", title: "Camera", description: "Camera", categoryId: "photo", listingType: "RENT", quantityAvailable: 1, price: 30, latitude: 0, longitude: 0.005, createdAt: new Date("2027-01-08") },
  { id: "blocked", title: "Camera", description: "Camera", categoryId: "photo", listingType: "RENT", quantityAvailable: 1, price: 25, latitude: 0, longitude: 0.006, createdAt: new Date("2027-01-07") },
  { id: "available", title: "Camera", description: "Camera", categoryId: "photo", listingType: "RENT", quantityAvailable: 1, price: 20, latitude: 0, longitude: 0.1, createdAt: new Date("2027-01-06") },
  { id: "partial", title: "Camera", description: "Camera", categoryId: "photo", listingType: "RENT", quantityAvailable: 2, price: 15, latitude: 0, longitude: 0.01, createdAt: new Date("2027-01-05") },
  { id: "sale", title: "Camera", description: "Camera", categoryId: "photo", listingType: "SALE", quantityAvailable: 1, price: 10, latitude: 0, longitude: 0.001, createdAt: new Date("2027-01-04") },
  { id: "other-search", title: "Tripod", description: "Tripod", categoryId: "photo", listingType: "RENT", quantityAvailable: 1, price: 10, latitude: 0, longitude: 0.001, createdAt: new Date("2027-01-03") },
  { id: "other-category", title: "Camera", description: "Camera", categoryId: "tools", listingType: "RENT", quantityAvailable: 1, price: 10, latitude: 0, longitude: 0.001, createdAt: new Date("2027-01-02") },
  { id: "far", title: "Camera", description: "Camera", categoryId: "photo", listingType: "RENT", quantityAvailable: 1, price: 10, latitude: 0, longitude: 0.5, createdAt: new Date("2027-01-01") },
];
const from = new Date("2027-01-01T00:00:00.000Z");
const to = new Date("2027-01-04T00:00:00.000Z");
const reservations = [
  { productId: "reserved", requestedFrom: new Date("2027-01-02T00:00:00.000Z"), requestedTo: new Date("2027-01-03T00:00:00.000Z"), quantity: 1, status: "ACCEPTED", transactionType: "RENT" },
  { productId: "partial", requestedFrom: from, requestedTo: to, quantity: 1, status: "ACTIVE", transactionType: "RENT" },
];
const blocks = [
  { productId: "blocked", blockedFrom: from, blockedTo: new Date("2027-01-02T00:00:00.000Z"), quantity: 1 },
];
const calls = { products: [], reservations: [], blocks: [] };

const prismaPath = require.resolve("../src/prisma/client");
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    prisma: {
      product: {
        findMany: async (query) => {
          calls.products.push(query);
          const where = query.where;
          let matching = products.filter(product =>
            (!where.listingType || product.listingType === where.listingType) &&
            (!where.categoryId || product.categoryId === where.categoryId) &&
            (!where.OR || where.OR.some(clause => {
              const [field, condition] = Object.entries(clause)[0];
              return product[field].toLowerCase().includes(condition.contains.toLowerCase());
            })) &&
            (!where.price || (
              (where.price.gte === undefined || product.price >= where.price.gte) &&
              (where.price.lte === undefined || product.price <= where.price.lte)
            )) &&
            (!where.latitude || product.latitude !== null) &&
            (!where.longitude || product.longitude !== null) &&
            (!where.id || where.id.in.includes(product.id))
          );
          if (query.orderBy) {
            const [field, direction] = Object.entries(query.orderBy)[0];
            matching = matching.sort((a, b) => direction === "asc" ? a[field] - b[field] : b[field] - a[field]);
          }
          return matching.map(product => query.select
            ? Object.fromEntries(Object.keys(query.select).map(key => [key, product[key]]))
            : { ...product, media: [] });
        },
      },
      order: {
        findMany: async ({ where }) => {
          calls.reservations.push(where);
          return reservations.filter(item =>
            where.productId.in.includes(item.productId) &&
            where.status.in.includes(item.status) &&
            item.requestedFrom < where.requestedFrom.lt &&
            item.requestedTo > where.requestedTo.gt
          ).map(({ productId, requestedFrom, requestedTo, quantity }) => ({ productId, requestedFrom, requestedTo, quantity }));
        },
      },
      availabilityBlock: {
        findMany: async ({ where }) => {
          calls.blocks.push(where);
          return blocks.filter(item =>
            where.productId.in.includes(item.productId) &&
            item.blockedFrom < where.blockedFrom.lt &&
            item.blockedTo > where.blockedTo.gt
          );
        },
      },
    },
  },
};

const { findProducts } = require("../src/repositories/product.repository");
const { getProductsQuerySchema } = require("../src/validators/productValidators");
const dateFilters = { availableFrom: "2027-01-01", availableTo: "2027-01-04" };

test("availability excludes exhausted reservations, blocks, and sales while keeping partial capacity", async () => {
  calls.products.length = calls.reservations.length = calls.blocks.length = 0;
  const result = await findProducts({ ...dateFilters, page: 1, limit: 20, search: "camera", categoryId: "photo" });
  assert.equal(result.total, 3);
  assert.deepEqual(result.products.map(product => product.id), ["available", "partial", "far"]);
  assert.equal(result.products.some(product => "distanceKm" in product), false);
  assert.equal(calls.reservations.length, 1);
  assert.equal(calls.blocks.length, 1);
  assert.equal(calls.products[0].where.listingType, "RENT");
  assert.equal(calls.products[0].where.categoryId, "photo");
  assert.equal(calls.products[0].where.OR[0].title.contains, "camera");
});

test("pagination runs after availability filtering and honors existing sort", async () => {
  const secondPage = await findProducts({ ...dateFilters, page: 2, limit: 1, search: "camera", categoryId: "photo" });
  assert.equal(secondPage.total, 3);
  assert.deepEqual(secondPage.products.map(product => product.id), ["partial"]);
  const cheapest = await findProducts({ ...dateFilters, page: 1, limit: 2, sort: "price_asc", search: "camera", categoryId: "photo" });
  assert.deepEqual(cheapest.products.map(product => product.id), ["far", "partial"]);
});

test("nearby availability composes with search and category and keeps nearest-first order", async () => {
  const result = await findProducts({
    ...dateFilters, page: 1, limit: 10, search: "camera", categoryId: "photo",
    latitude: 0, longitude: 0, radiusKm: 20,
  });
  assert.equal(result.total, 2);
  assert.deepEqual(result.products.map(product => product.id), ["partial", "available"]);
  assert.ok(result.products[0].distanceKm < result.products[1].distanceKm);
});

test("date validation requires a real, ordered pair", () => {
  for (const query of [
    { availableFrom: "2027-01-01" },
    { availableTo: "2027-01-04" },
    { availableFrom: "2027-02-30", availableTo: "2027-03-01" },
    { availableFrom: "2027-01-04", availableTo: "2027-01-04" },
    { availableFrom: "2027-01-04", availableTo: "2027-01-01" },
  ]) assert.equal(getProductsQuerySchema.safeParse(query).success, false);
  assert.equal(getProductsQuerySchema.safeParse(dateFilters).success, true);
});
