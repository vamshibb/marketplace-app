const { test } = require("node:test");
const assert = require("node:assert/strict");

const products = [
  { id: "far", title: "Camera", description: "Camera", categoryId: "photo", price: 20, latitude: 0, longitude: 0.5 },
  { id: "second", title: "Camera", description: "Camera", categoryId: "photo", price: 20, latitude: 0, longitude: 0.1 },
  { id: "nearest", title: "Camera", description: "Camera", categoryId: "photo", price: 20, latitude: 0, longitude: 0.01 },
  { id: "unlocated", title: "Camera", description: "Camera", categoryId: "photo", price: 20, latitude: null, longitude: null },
  { id: "other-category", title: "Camera", description: "Camera", categoryId: "tools", price: 20, latitude: 0, longitude: 0.005 },
  { id: "other-search", title: "Tripod", description: "Tripod", categoryId: "photo", price: 20, latitude: 0, longitude: 0.005 },
];

const prismaPath = require.resolve("../src/prisma/client");
const queries = [];
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    prisma: {
      product: {
        findMany: async (query) => {
          queries.push(query);
          const where = query.where;
          const matching = products.filter((product) =>
            (where.latitude?.not !== null || product.latitude !== null) &&
            (where.longitude?.not !== null || product.longitude !== null) &&
            (!where.categoryId || product.categoryId === where.categoryId) &&
            (!where.OR || where.OR.some((clause) => {
              const [field, condition] = Object.entries(clause)[0];
              return product[field].toLowerCase().includes(condition.contains.toLowerCase());
            })) &&
            (!where.price || (
              (where.price.gte === undefined || product.price >= where.price.gte) &&
              (where.price.lte === undefined || product.price <= where.price.lte)
            )) &&
            (!where.id || where.id.in.includes(product.id))
          );
          if (query.select) return matching.map(({ id, latitude, longitude }) => ({ id, latitude, longitude }));
          return matching.map((product) => ({ ...product, media: [] }));
        },
        count: async ({ where }) => {
          queries.push({ countWhere: where });
          return products.length;
        },
      },
    },
  },
};

const { findProducts, productSummaryInclude } = require("../src/repositories/product.repository");
const { getProductsQuerySchema } = require("../src/validators/productValidators");

test("nearby results exclude outside and unlocated products, sorted nearest first", async () => {
  queries.length = 0;
  const result = await findProducts({ page: 1, limit: 10, latitude: 0, longitude: 0, radiusKm: 20, search: "camera", categoryId: "photo" });
  assert.equal(result.total, 2);
  assert.deepEqual(result.products.map((product) => product.id), ["nearest", "second"]);
  assert.ok(result.products[0].distanceKm < result.products[1].distanceKm);
  assert.ok(result.products.every((product) => product.distanceKm <= 20));
  assert.equal(queries.length, 2);
  assert.equal(queries[0].where.categoryId, "photo");
  assert.equal(queries[0].where.OR[0].title.contains, "camera");
  assert.deepEqual(queries[1].include, productSummaryInclude);
});

test("nearby pagination follows distance filtering and keeps the full match total", async () => {
  const result = await findProducts({ page: 2, limit: 1, latitude: 0, longitude: 0, radiusKm: 20, search: "camera", categoryId: "photo" });
  assert.equal(result.total, 2);
  assert.deepEqual(result.products.map((product) => product.id), ["second"]);
});

test("ordinary lists keep database pagination, sort, and count", async () => {
  queries.length = 0;
  const result = await findProducts({ page: 2, limit: 1, sort: "oldest" });
  assert.equal(result.total, products.length);
  assert.equal(queries[0].skip, 1);
  assert.equal(queries[0].take, 1);
  assert.deepEqual(queries[0].orderBy, { createdAt: "asc" });
  assert.deepEqual(queries[1], { countWhere: {} });
});

test("nearby validation requires all three parameters and enforces bounds", () => {
  for (const query of [
    { latitude: "0" },
    { latitude: "0", longitude: "0" },
    { longitude: "0", radiusKm: "20" },
    { latitude: "91", longitude: "0", radiusKm: "20" },
    { latitude: "0", longitude: "0", radiusKm: "201" },
  ]) assert.equal(getProductsQuerySchema.safeParse(query).success, false);
  assert.deepEqual(
    getProductsQuerySchema.parse({ latitude: "0", longitude: "0", radiusKm: "20" }),
    { latitude: 0, longitude: 0, radiusKm: 20 },
  );
  assert.equal(getProductsQuerySchema.safeParse({ city: " Toronto " }).success, true);
});
