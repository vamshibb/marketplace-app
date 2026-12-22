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
let activeProducts = products;
let blockedProductId = "exact-a";
const matchesSearch = (product, where) => {
  const matchesGroup = (group) => group.OR.some(clause => {
    const [field, condition] = Object.entries(clause)[0];
    return product[field].toLowerCase().includes(condition.contains.toLowerCase());
  });
  return (!where.OR || matchesGroup({ OR: where.OR })) &&
    (!where.AND || where.AND.every(matchesGroup));
};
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
          let matching = activeProducts.filter(product =>
            (!where.listingType || product.listingType === where.listingType) &&
            (!where.categoryId || product.categoryId === where.categoryId) &&
            matchesSearch(product, where) &&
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
          return activeProducts.filter(product => matchesSearch(product, where)).length;
        },
      },
      order: {
        findMany: async () => [{
          productId: blockedProductId,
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
const { rankProductsBySearchRelevance, tokenizeProductSearch } = require("../src/utils/productSearchRelevance");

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

const multiProducts = [
  { id: "exact", title: "Canon Camera", description: "Body", createdAt: new Date("2027-01-01"), price: 9, latitude: 0, longitude: 0.3, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "prefix", title: "Canon Camera Kit", description: "Body", createdAt: new Date("2027-01-02"), price: 8, latitude: 0, longitude: 0.2, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "substring", title: "Vintage Canon Camera", description: "Body", createdAt: new Date("2027-01-03"), price: 7, latitude: 0, longitude: 0.15, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "title-tokens", title: "Canon EOS Camera", description: "Body", createdAt: new Date("2027-01-04"), price: 6, latitude: 0, longitude: 0.1, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "split", title: "Canon EOS", description: "Camera body", createdAt: new Date("2027-01-05"), price: 5, latitude: 0, longitude: 0.05, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "description-only", title: "Tripod", description: "Canon Camera gear", createdAt: new Date("2027-01-06"), price: 4, latitude: 0, longitude: 0.01, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "missing-token", title: "Canon EOS", description: "Lens", createdAt: new Date("2027-01-07"), price: 3, latitude: 0, longitude: 0.005, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
  { id: "reserved-prefix", title: "Canon Camera Body", description: "Body", createdAt: new Date("2027-01-08"), price: 2, latitude: 0, longitude: 0.008, listingType: "RENT", quantityAvailable: 1, categoryId: "photo" },
];

test("multi-word filtering requires every token and ranks phrase, title, split, then description", async () => {
  activeProducts = multiProducts;
  try {
    assert.deepEqual(tokenizeProductSearch("  CANON  \t Camera  "), ["canon", "camera"]);
    calls.length = 0;
    const result = await findProducts({ search: "  canon   camera ", page: 1, limit: 10, categoryId: "photo" });
    assert.equal(result.total, 7);
    assert.deepEqual(result.products.map(product => product.id), [
      "exact", "reserved-prefix", "prefix", "substring", "title-tokens", "split", "description-only",
    ]);
    assert.equal(calls[0].where.AND.length, 2);
    assert.equal(calls[0].where.AND[0].OR[0].title.contains, "canon");
    assert.equal(calls[0].where.AND[1].OR[1].description.contains, "camera");
    assert.equal(calls[0].where.AND[0].OR[0].title.mode, "insensitive");
  } finally {
    activeProducts = products;
  }
});

test("multi-word relevance ranks before pagination and explicit sort overrides it", async () => {
  activeProducts = multiProducts;
  try {
    calls.length = 0;
    const page = await findProducts({ search: "canon camera", page: 2, limit: 2 });
    assert.equal(page.total, 7);
    assert.deepEqual(page.products.map(product => product.id), ["prefix", "substring"]);
    assert.equal(calls[0].skip, undefined);
    assert.deepEqual(calls[1].where.id.in, ["prefix", "substring"]);

    calls.length = 0;
    const cheapest = await findProducts({ search: "canon camera", sort: "price_asc", page: 1, limit: 2 });
    assert.deepEqual(cheapest.products.map(product => product.id), ["reserved-prefix", "description-only"]);
    assert.equal(calls[0].take, 2);
    assert.deepEqual(calls[0].orderBy, { price: "asc" });
  } finally {
    activeProducts = products;
  }
});

test("nearby multi-word search remains nearest-first", async () => {
  activeProducts = multiProducts;
  try {
    const result = await findProducts({
      search: "canon camera", latitude: 0, longitude: 0, radiusKm: 50, page: 1, limit: 3,
    });
    assert.deepEqual(result.products.map(product => product.id), [
      "reserved-prefix", "description-only", "split",
    ]);
  } finally {
    activeProducts = products;
  }
});

test("availability filters multi-word matches before ranking", async () => {
  activeProducts = multiProducts;
  blockedProductId = "reserved-prefix";
  try {
    calls.length = 0;
    const result = await findProducts({
      search: "canon camera",
      availableFrom: "2027-01-01",
      availableTo: "2027-01-04",
      page: 1,
      limit: 3,
    });
    assert.equal(result.total, 6);
    assert.deepEqual(result.products.map(product => product.id), ["exact", "prefix", "substring"]);
    assert.equal(calls[0].where.AND.length, 2);
    assert.equal(calls[0].skip, undefined);
  } finally {
    activeProducts = products;
    blockedProductId = "exact-a";
  }
});
