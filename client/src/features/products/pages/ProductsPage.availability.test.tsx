import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";

import { addDays, utcToday } from "../../orders/utils/rentalCalendarDates";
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
        pagination: { page: filters.page, totalPages: 3, hasNext: true, hasPrevious: filters.page !== 1 },
      },
    };
  },
}));
vi.mock("../components/ProductCard", () => ({ ProductCard: () => <div>Product card</div> }));
vi.mock("../components/CategoryFilter", () => ({ CategoryFilter: () => <div>Category filter</div> }));
vi.mock("../../auth", () => ({ useAuthenticationGuard: () => (action: () => void) => action() }));

beforeEach(() => { queryCalls.length = 0; });

const from = addDays(utcToday(), 2);
const to = addDays(from, 3);
const setDates = () => {
  fireEvent.change(screen.getByLabelText("From date"), { target: { value: from } });
  fireEvent.change(screen.getByLabelText("Return date"), { target: { value: to } });
};

it("applies both dates, resets the page, and clears the range", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "2" }));
  expect(queryCalls.at(-1)?.page).toBe(2);
  await user.click(screen.getByRole("button", { name: "Availability" }));
  expect(screen.getByText("The return date does not consume inventory.")).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>("From date").min).toBe(utcToday());
  setDates();
  expect(screen.getByLabelText<HTMLInputElement>("Return date").min).toBe(addDays(from, 1));
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({ availableFrom: from, availableTo: to, page: 1 });
  await user.click(screen.getByRole("button", { name: "2" }));
  await user.click(screen.getByTitle(`${from} to ${to}`));
  await user.click(screen.getByRole("button", { name: "Clear" }));
  expect(queryCalls.at(-1)).toMatchObject({ availableFrom: undefined, availableTo: undefined, page: 1 });
  expect(screen.getByRole("button", { name: "Availability" })).toBeTruthy();
});

it("requires complete ordered dates before Apply", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Availability" }));
  const apply = screen.getByRole<HTMLButtonElement>("button", { name: "Apply" });
  expect(apply.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("From date"), { target: { value: from } });
  expect(apply.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Return date"), { target: { value: from } });
  expect(apply.disabled).toBe(true);
  fireEvent.change(screen.getByLabelText("Return date"), { target: { value: addDays(from, -1) } });
  expect(apply.disabled).toBe(true);
  expect(queryCalls.at(-1)?.availableFrom).toBeUndefined();
});

it("discards date drafts on Escape and outside click", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  const trigger = screen.getByRole("button", { name: "Availability" });
  await user.click(trigger);
  setDates();
  await user.keyboard("{Escape}");
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(document.activeElement).toBe(trigger);
  expect(queryCalls.at(-1)?.availableFrom).toBeUndefined();

  await user.click(trigger);
  expect(screen.getByLabelText<HTMLInputElement>("From date").value).toBe("");
  setDates();
  await user.click(screen.getByText("Product card"));
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
  expect(queryCalls.at(-1)?.availableTo).toBeUndefined();

  await user.click(trigger);
  setDates();
  await user.click(screen.getByRole("button", { name: "Apply" }));
  const active = screen.getByTitle(`${from} to ${to}`);
  await user.click(active);
  fireEvent.change(screen.getByLabelText("Return date"), { target: { value: addDays(to, 1) } });
  await user.keyboard("{Escape}");
  expect(queryCalls.at(-1)).toMatchObject({ availableFrom: from, availableTo: to });
  await user.click(active);
  expect(screen.getByLabelText<HTMLInputElement>("Return date").value).toBe(to);
});

it("composes availability with manual and nearby location filters", async () => {
  const user = userEvent.setup();
  render(<MemoryRouter><ProductsPage /></MemoryRouter>);
  await user.click(screen.getByRole("button", { name: "Location" }));
  await user.type(screen.getByLabelText("City"), "Toronto");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  await user.click(screen.getByRole("button", { name: "Availability" }));
  setDates();
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(queryCalls.at(-1)).toMatchObject({ city: "Toronto", availableFrom: from, availableTo: to });

  let succeed!: PositionCallback;
  const originalGeolocation = Object.getOwnPropertyDescriptor(navigator, "geolocation");
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: (callback: PositionCallback) => { succeed = callback; } },
  });
  try {
    await user.click(screen.getByRole("button", { name: "Toronto" }));
    await user.click(screen.getByRole("button", { name: "Near me" }));
    await user.click(screen.getByRole("button", { name: "Use my current location" }));
    succeed({ coords: { latitude: 43.65, longitude: -79.38 } } as GeolocationPosition);
    await user.click(screen.getByRole("button", { name: "Apply" }));
    expect(queryCalls.at(-1)).toMatchObject({
      latitude: 43.65, longitude: -79.38, radiusKm: 25,
      availableFrom: from, availableTo: to, city: undefined,
    });
  } finally {
    if (originalGeolocation) Object.defineProperty(navigator, "geolocation", originalGeolocation);
    else Reflect.deleteProperty(navigator, "geolocation");
  }
});
