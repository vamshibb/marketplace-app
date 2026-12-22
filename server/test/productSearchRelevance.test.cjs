const { test } = require("node:test");
const assert = require("node:assert/strict");

const products = [
  { id: "exact-b", title: "  CAMERA  ", description: "Body", createdAt: new Date("2027-01-03"), price: 30, latitude: 0, longitude: 0.2, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "exact-a", title: "Camera", description: "Body", createdAt: new Date("2027-01-03"), price: 20, latitude: 0, longitude: 0.3, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "exact-old", title: "Camera", description: "Body", createdAt: new Date("2027-01-01"), price: 10, latitude: 0, longitude: 0.4, listingType: "SALE", quantityAvailable: 1, categoryId: "photo" },
  { id: "prefix", title: "Camera lens", description: "Lens", createdAt: new Date("2027-01-10"), price: 5, latitude: 0, longitude: 0.1, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "substring", title: "Vintage Camera", description: "Used", createdAt: new Date("2027-01-11"), price: 3, latitude: 0, longitude: 0.05, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "description", title: "Tripod", description: "Camera bag", createdAt: new Date("2027-01-12"), price: 1, latitude: 0, longitude: 0.01, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "outside", title: "Tripod", description: "Lens", createdAt: new Date("2027-01-13"), price: 2, latitude: 0, longitude: 0, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
];
const calls = [];
const prismaPath = require.resolve("../src/prisma/client");
require.cache[prismaPath] = {
  id: prismaPath,
  filename: prismaPath,
  loaded: true,
  exports: {
    prisma: {
      product: {
        findMany: async (query) => {
          calls.push(query);
          const { where } = query;
          let matching = products.filter(product =>
            (!where.listingType || product.listingType === where.listingType) &&
            (!where.categoryId || product.categoryId === where.categoryId) &&
            (!where.OR || where.OR.some(clause => {
              const [field, condition] = Object.entries(clause)[0];
              return product[field].toLowerCase().includes(condition.contains.toLowerCase());
            })) &&
            (!where.id || where.id.in.includes(product.id))
          );
          if (query.orderBy) {
            const [field, direction] = Object.entries(query.orderBy)[0];
            matching = matching.sort((a, b) =>
              direction === "asc" ? a[field] - b[field] : b[field] - a[field]);
          }
          if (query.skip !== undefined) matching = matching.slice(query.skip, query.skip + query.take);
          return matching.map(product => query.select
            ? Object.fromEntries(Object.keys(query.select).map(key => [key, product[key]]))
            : { ...product, media: [] });
        },
        count: async ({ where }) => {
          calls.push({ countWhere: where });
          return products.filter(product =>
            !where.OR || where.OR.some(clause => {
              const [field, condition] = Object.entries(clause)[0];
              return product[field].toLowerCase().includes(condition.contains.toLowerCase());
            })
          ).length;
        },
      },
      order: {
        findMany: async () => [{
          productId: "exact-a",
          requestedFrom: new Date("2027-01-02"),
          requestedTo: new Date("2027-01-03"),
          quantity: 1,
        }],
      },
      availabilityBlock: { findMany: async () => [] },
    },
  },
};

const { findProducts, productSummaryInclude } = require("../src/repositories/product.repository");
const { rankProductsBySearchRelevance } = require("../src/utils/productSearchRelevance");

test("pure relevance ranking orders exact, prefix, substring, description, then date and id", () => {
  const ranked = rankProductsBySearchRelevance(products, "  CaMeRa ");
  assert.deepEqual(ranked.slice(0, 6).map(product => product.id), [
    "exact-a", "exact-b", "exact-old", "prefix", "substring", "description",
  ]);
  assert.equal(products[0].id, "exact-b");
});

test("ordinary search ranks all candidates before pagination and hydrates the ranked page", async () => {
  calls.length = 0;
  const result = await findProducts({ search: "camera", page: 2, limit: 2 });
  assert.equal(result.total, 6);
  assert.deepEqual(result.products.map(product => product.id), ["exact-old", "prefix"]);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].skip, undefined);
  assert.deepEqual(calls[0].select, { id: true, title: true, description: true, createdAt: true });
  assert.deepEqual(calls[1].where.id.in, ["exact-old", "prefix"]);
  assert.deepEqual(calls[1].include, productSummaryInclude);
});

test("explicit price and oldest sorts override relevance on the database path", async () => {
  calls.length = 0;
  const cheapest = await findProducts({ search: "camera", sort: "price_asc", page: 1, limit: 2 });
  assert.deepEqual(cheapest.products.map(product => product.id), ["description", "substring"]);
  assert.equal(calls[0].take, 2);
  assert.deepEqual(calls[0].orderBy, { price: "asc" });
  assert.ok("countWhere" in calls[1]);

  calls.length = 0;
  const oldest = await findProducts({ search: "camera", sort: "oldest", page: 1, limit: 2 });
  assert.deepEqual(oldest.products.map(product => product.id), ["exact-old", "exact-b"]);
  assert.deepEqual(calls[0].orderBy, { createdAt: "asc" });
});

test("nearby search keeps nearest-first ordering", async () => {
  const result = await findProducts({ search: "camera", latitude: 0, longitude: 0, radiusKm: 50, page: 1, limit: 3 });
  assert.deepEqual(result.products.map(product => product.id), ["description", "substring", "prefix"]);
});

test("availability search ranks only products with capacity on every requested day", async () => {
  calls.length = 0;
  const result = await findProducts({
    search: "camera",
    availableFrom: "2027-01-01",
    availableTo: "2027-01-04",
    page: 1,
    limit: 2,
  });
  assert.equal(result.total, 4);
  assert.deepEqual(result.products.map(product => product.id), ["exact-b", "prefix"]);
  assert.equal(calls[0].where.listingType, "RENT");
  assert.equal(calls[0].skip, undefined);
});

test("no-search lists retain database pagination and count", async () => {
  calls.length = 0;
  const result = await findProducts({ page: 2, limit: 2 });
  assert.equal(result.total, products.length);
  assert.equal(calls[0].skip, 2);
  assert.equal(calls[0].take, 2);
  assert.deepEqual(calls[0].orderBy, { createdAt: "desc" });
  assert.ok("countWhere" in calls[1]);
});
