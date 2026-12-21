import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";

import type { ProductFilters } from "../types";
import { ProductsPage } from "./ProductsPage";

const queryCalls = vi.hoisted(() => [] as ProductFilters[]);
vi.mock("../hooks/useProductsQuery", () => ({
  useProductsQuery: (filters: ProductFilters) => {
    queryCalls.push(filters);
    return {
      isPending: false,
      isError: false,
      data: {
        products: [{ id: "product-1" }],
        pagination: {
          page: filters.page,
          totalPages: 3,
          hasNext: filters.page !== 3,
          hasPrevious: filters.page !== 1,
        },
      },
    };
  },
}));
vi.mock("../components/ProductCard", () => ({ ProductCard: () => <div>Product card</div> }));
vi.mock("../components/CategoryFilter", () => ({
  CategoryFilter: () => <div>Category filter</div>,
}));
vi.mock("../../auth", () => ({
  useAuthenticationGuard: () => (action: () => void) => action(),
}));

beforeEach(() => { queryCalls.length = 0; });
const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");
const setGeolocation = (value: Geolocation | undefined) => {
  Object.defineProperty(navigator, "geolocation", { configurable: true, value });
};
afterEach(() => {
  if (originalGeolocation) Object.defineProperty(navigator, "geolocation", originalGeolocation);
  else Reflect.deleteProperty(navigator, "geolocation");
});

it("applies trimmed location filters, clears them, and resets pagination", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "2" }));
  expect(queryCalls.at(-1)?.page).toBe(2);

  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.type(screen.getByLabelText("City"), "  Toronto  ");
  await user.type(screen.getByLabelText("Region / Province / State"), "  Ontario  ");
  await user.type(screen.getByLabelText("Country"), "  Canada  ");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({
    page: 1, city: "Toronto", region: "Ontario", country: "Canada",
  });
  const trigger = screen.getByRole("button", { name: "Toronto, Ontario, Canada" });
  expect(trigger).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "2" }));
  await user.click(trigger);
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(queryCalls.at(-1)).toMatchObject({
    page: 1, city: undefined, region: undefined, country: undefined,
  });
  expect(screen.getByRole("button", { name: "Location" })).toBeTruthy();
});

it("discards draft changes on Escape and outside click", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.type(screen.getByLabelText("City"), "Ottawa");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  const active = screen.getByRole("button", { name: "Ottawa" });
  const count = queryCalls.length;

  await user.click(active);
  await user.clear(screen.getByLabelText("City"));
  await user.type(screen.getByLabelText("City"), "Montreal");
  await user.keyboard("{Escape}");
  expect(active.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(active);
  expect(queryCalls).toHaveLength(count);

  await user.click(active);
  expect(screen.getByLabelText<HTMLInputElement>("City").value).toBe("Ottawa");
  await user.clear(screen.getByLabelText("City"));
  await user.click(screen.getByText("Product card"));
  expect(active.getAttribute("aria-expanded")).toBe("false");
  expect(queryCalls).toHaveLength(count);
  expect(queryCalls.at(-1)?.city).toBe("Ottawa");
});

it("applies nearby coordinates and radius, clears manual filters, and omits sort", async () => {
  let succeed!: PositionCallback;
  setGeolocation({ getCurrentPosition: (callback: PositionCallback) => { succeed = callback; } } as Geolocation);
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.type(screen.getByLabelText("City"), "Toronto");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  await user.selectOptions(screen.getByLabelText("Sort by"), "price_desc");
  await user.click(screen.getByRole("button", { name: "2" }));
  await user.click(screen.getByRole("button", { name: "Toronto" }));
  await user.click(screen.getByRole("button", { name: "Near me" }));
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Apply" }).disabled).toBe(true);
  await user.click(screen.getByRole("button", { name: "Use my current location" }));
  expect(queryCalls.at(-1)?.city).toBe("Toronto");
  succeed({ coords: { latitude: 43.65, longitude: -79.38 } } as GeolocationPosition);
  await user.selectOptions(screen.getByLabelText("Radius"), "50");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({
    page: 1, city: undefined, region: undefined, country: undefined,
    latitude: 43.65, longitude: -79.38, radiusKm: 50, sort: undefined,
  });
  expect(screen.getByRole("button", { name: "Near me · 50 km" })).toBeTruthy();

  await user.click(screen.getByRole("button", { name: "Near me · 50 km" }));
  await user.click(screen.getByRole("button", { name: "Manual" }));
  await user.type(screen.getByLabelText("Region / Province / State"), "Ontario");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({
    region: "Ontario", latitude: undefined, longitude: undefined, radiusKm: undefined, sort: "price_desc",
  });
  await user.click(screen.getByRole("button", { name: "Ontario" }));
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(queryCalls.at(-1)).toMatchObject({
    city: undefined, region: undefined, country: undefined,
    latitude: undefined, longitude: undefined, radiusKm: undefined,
  });
});

it.each(["denied", "unavailable"] as const)("keeps manual filtering usable when geolocation is %s", async (state) => {
  if (state === "denied") {
    setGeolocation({ getCurrentPosition: (_success: PositionCallback, fail: PositionErrorCallback) => fail({} as GeolocationPositionError) } as Geolocation);
  } else setGeolocation(undefined);
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.click(screen.getByRole("button", { name: "Near me" }));
  await user.click(screen.getByRole("button", { name: "Use my current location" }));
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Apply" }).disabled).toBe(true);
  await user.click(screen.getByRole("button", { name: "Manual" }));
  await user.type(screen.getByLabelText("Country"), "Canada");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({ country: "Canada", latitude: undefined, radiusKm: undefined });
});

it("clears drafted coordinates before retrying geolocation", async () => {
  let succeed!: PositionCallback;
  let fail!: PositionErrorCallback;
  setGeolocation({ getCurrentPosition: (success: PositionCallback, error: PositionErrorCallback) => {
    succeed = success;
    fail = error;
  } } as Geolocation);
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.click(screen.getByRole("button", { name: "Near me" }));
  await user.click(screen.getByRole("button", { name: "Use my current location" }));
  succeed({ coords: { latitude: 43.65, longitude: -79.38 } } as GeolocationPosition);
  expect(await screen.findByText("Location ready. Apply to search nearby.")).toBeTruthy();
  await user.click(screen.getByRole("button", { name: "Use my current location" }));
  expect(screen.queryByText("Location ready. Apply to search nearby.")).toBeNull();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Apply" }).disabled).toBe(true);
  fail({} as GeolocationPositionError);
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.queryByText("Location ready. Apply to search nearby.")).toBeNull();
  expect(queryCalls.at(-1)?.latitude).toBeUndefined();
});
