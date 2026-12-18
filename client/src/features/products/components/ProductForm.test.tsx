import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { api } from "../../../shared/api/axios";
import { createTestQueryClient, queryWrapper } from "../../../test/queryClient";
import { ProductForm, type ProductFormInitialValues } from "./ProductForm";

const initialValues: ProductFormInitialValues = {
  title: "Camera", description: "A camera in good condition", price: 20,
  categoryId: "00000000-0000-4000-8000-000000000001", listingType: "RENT",
  city: "Toronto", region: "Ontario", country: "Canada", postalCode: null,
  quantityAvailable: 2, minRentalDays: 1, maxRentalDays: 7,
  rentalDepositUnitAmount: null,
};

const setup = async () => {
  vi.spyOn(api, "get").mockResolvedValue({ data: { data: [
    { id: initialValues.categoryId, name: "Electronics", slug: "electronics" },
  ] } });
  const onSubmit = vi.fn();
  const props = { initialValues, onSubmit, isPending: false, submitLabel: "Save Changes", pendingLabel: "Saving..." };
  const view = render(<ProductForm {...props} />, { wrapper: queryWrapper(createTestQueryClient()) });
  await screen.findByRole("option", { name: "Electronics" });
  return { ...view, props, onSubmit, user: userEvent.setup() };
};

it("preserves unsaved edits when a parent rerenders with equivalent initial values", async () => {
  const { user, rerender, props, onSubmit } = await setup();
  await user.clear(screen.getByLabelText("Title"));
  await user.type(screen.getByLabelText("Title"), "My edited camera");
  await user.clear(screen.getByLabelText("Price per day"));
  await user.type(screen.getByLabelText("Price per day"), "35");

  rerender(<ProductForm {...props} initialValues={{ ...initialValues }} errorMessage="Parent updated" />);

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Title" }).value).toBe("My edited camera");
  expect(screen.getByRole<HTMLInputElement>("spinbutton", { name: "Price per day" }).value).toBe("35");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({ ...initialValues, title: "My edited camera", price: 35 }));
});

it("initializes genuinely changed product data after an unsaved edit", async () => {
  const { user, rerender, props, onSubmit } = await setup();
  await user.clear(screen.getByLabelText("Title"));
  await user.type(screen.getByLabelText("Title"), "Unsaved title");
  const next: ProductFormInitialValues = {
    ...initialValues, title: "Tripod", description: "A different product", price: 80,
    quantityAvailable: 4, minRentalDays: 2, maxRentalDays: 14,
  };

  rerender(<ProductForm {...props} initialValues={next} />);

  expect(screen.getByRole<HTMLInputElement>("textbox", { name: "Title" }).value).toBe("Tripod");
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Description" }).value).toBe(next.description);
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(next));
});

it("validates rental limits and clears rental settings when switching to SALE", async () => {
  const { user, onSubmit } = await setup();
  await user.clear(screen.getByLabelText("Minimum rental days (optional)"));
  await user.type(screen.getByLabelText("Minimum rental days (optional)"), "10");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  expect((await screen.findByRole("alert")).textContent).toBe("Maximum rental days must be at least the minimum");
  expect(onSubmit).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "For Sale" }));
  expect(screen.queryByLabelText("Minimum rental days (optional)")).toBeNull();
  expect(screen.queryByLabelText("Maximum rental days (optional)")).toBeNull();
  expect(screen.queryByRole("alert")).toBeNull();
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith({
    ...initialValues, listingType: "SALE", minRentalDays: null, maxRentalDays: null,
  }));
  await user.click(screen.getByRole("button", { name: "For Rent" }));
  expect(screen.getByRole<HTMLInputElement>("spinbutton", { name: "Minimum rental days (optional)" }).value).toBe("");
  expect(screen.getByRole<HTMLInputElement>("spinbutton", { name: "Maximum rental days (optional)" }).value).toBe("");
});


it("tabs through listing fields in the same order they are displayed", async () => {
  const { user } = await setup();
  screen.getByLabelText("Title").focus();
  for (const label of ["Category", "Price per day", "Security deposit per unit (optional)", "Quantity available", "Minimum rental days (optional)", "Maximum rental days (optional)", "Description", "City", "Region / Province / State", "Country", "Postal code (optional)"]) {
    await user.tab();
    expect(document.activeElement).toBe(screen.getByLabelText(label));
  }
});

it("validates and trims listing location", async () => {
  const { user, onSubmit } = await setup();
  await user.clear(screen.getByLabelText("City"));
  await user.type(screen.getByLabelText("City"), "   ");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  const city = screen.getByLabelText("City");
  expect(city.getAttribute("aria-invalid")).toBe("true");
  expect(city.getAttribute("aria-describedby")).toBe("city-error");
  expect(screen.getByText("City is required")).toBeTruthy();
  expect(onSubmit).not.toHaveBeenCalled();

  await user.clear(city);
  await user.type(city, "  Ottawa  ");
  await user.click(screen.getByRole("button", { name: "Save Changes" }));
  await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
    expect.objectContaining({ city: "Ottawa", region: "Ontario", country: "Canada", postalCode: null }),
  ));
});
