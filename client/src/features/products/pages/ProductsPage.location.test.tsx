import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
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
