import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it, vi } from "vitest";

import type { ProductSummary } from "../types";
import { ProductCard } from "./ProductCard";

vi.mock("./WishlistButton", () => ({ WishlistButton: () => null }));
vi.mock("./ProductGallery", () => ({ ProductGallery: () => <div>Gallery</div> }));

const product: ProductSummary = {
  id: "camera",
  title: "Camera",
  description: "A camera in good condition",
  price: 20,
  city: "Toronto",
  region: "Ontario",
  country: "Canada",
  postalCode: null,
  latitude: 43.65,
  longitude: -79.38,
  sellerId: "owner",
  seller: { id: "owner", email: "owner@example.test", displayName: "Owner", role: "USER", status: "ACTIVE" },
  categoryId: null,
  category: null,
  media: [],
  listingType: "SALE",
  quantityAvailable: 1,
  createdAt: "2026-12-21",
  updatedAt: "2026-12-21",
};

it("shows rounded distance only when the product includes it", () => {
  const view = render(<MemoryRouter><ProductCard product={{ ...product, distanceKm: 4.76 }} /></MemoryRouter>);
  expect(screen.getByText("4.8 km away")).toBeTruthy();
  view.rerender(<MemoryRouter><ProductCard product={product} /></MemoryRouter>);
  expect(screen.queryByText(/km away/)).toBeNull();
});
