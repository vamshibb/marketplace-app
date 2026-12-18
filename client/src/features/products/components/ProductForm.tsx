import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { useForm, useWatch } from "react-hook-form";
import type { ListingSettings } from "../types";

import { Button } from "../../../shared/ui/Button";
import { useCategoriesQuery } from "../../categories/hooks/useCategoriesQuery";
import {
  productSchema,
  type ProductFormValues,
} from "../schemas/productSchema";

export interface ProductFormInitialValues extends ListingSettings {
  title: string;
  description: string;
  price: number | undefined;
  categoryId: string;
  city: string;
  region: string;
  country: string;
  postalCode?: string | null;
  latitude?: number | null;
  longitude?: number | null;
}

interface ProductFormProps {
  initialValues: ProductFormInitialValues;
  onSubmit: (values: ProductFormValues) => void;
  isPending: boolean;
  submitLabel: string;
  pendingLabel: string;
  errorMessage?: string;
  mediaPanel?: ReactNode;
  onCancel?: () => void;
  detailsDisabled?: boolean;
  submitDisabled?: boolean;
}

export const ProductForm = ({
  initialValues,
  onSubmit,
  isPending,
  submitLabel,
  pendingLabel,
  errorMessage,
  mediaPanel,
  onCancel,
  detailsDisabled = false,
  submitDisabled = false,
}: ProductFormProps) => {
  const categoriesQuery = useCategoriesQuery();
  const [locating, setLocating] = useState(false);
  const [locationMessage, setLocationMessage] = useState<"success" | "error" | null>(null);
  const locationRequestId = useRef(0);
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    getValues,
    clearErrors,
    formState: { errors },
  } = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: initialValues,
  });
  const listingType = useWatch({ control, name: "listingType" });
  const latitudeValue = useWatch({ control, name: "latitude" });
  const longitudeValue = useWatch({ control, name: "longitude" });
  const { title, description, price, categoryId, city, region, country, postalCode, latitude, longitude, listingType: initialListingType,
    quantityAvailable, minRentalDays, maxRentalDays, rentalDepositUnitAmount } = initialValues;

  useEffect(() => {
    reset({ title, description, price, categoryId, city, region, country, postalCode, latitude, longitude, listingType: initialListingType,
      quantityAvailable, minRentalDays, maxRentalDays, rentalDepositUnitAmount });
  }, [title, description, price, categoryId, city, region, country, postalCode, latitude, longitude, initialListingType,
    quantityAvailable, minRentalDays, maxRentalDays, rentalDepositUnitAmount, reset]);

  useEffect(() => () => { locationRequestId.current += 1; }, []);

  const clearCoordinates = useCallback(() => {
    locationRequestId.current += 1;
    setLocating(false);
    setLocationMessage(null);
    if (getValues("latitude") != null || getValues("longitude") != null) {
      setValue("latitude", null, { shouldDirty: true });
      setValue("longitude", null, { shouldDirty: true });
    }
  }, [getValues, setValue]);
  const locationRegistrations = {
    city: register("city"),
    region: register("region"),
    country: register("country"),
    postalCode: register("postalCode", {
      setValueAs: (value: string) => value === "" ? null : value,
    }),
  };

  const useCurrentLocation = () => {
    const geolocation = navigator.geolocation;
    if (!geolocation) {
      setLocationMessage("error");
      return;
    }
    const requestId = ++locationRequestId.current;
    setLocating(true);
    setLocationMessage(null);
    try {
      geolocation.getCurrentPosition(
        ({ coords }) => {
          if (requestId !== locationRequestId.current) return;
          setValue("latitude", coords.latitude, { shouldDirty: true });
          setValue("longitude", coords.longitude, { shouldDirty: true });
          setLocating(false);
          setLocationMessage("success");
        },
        () => {
          if (requestId !== locationRequestId.current) return;
          setLocating(false);
          setLocationMessage("error");
        },
      );
    } catch {
      if (requestId !== locationRequestId.current) return;
      setLocating(false);
      setLocationMessage("error");
    }
  };

  return (
    <>
      {errorMessage && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert">
          {errorMessage}
        </p>
      )}

      <form className="space-y-4 pb-24 [&_input]:scroll-mb-24 [&_textarea]:scroll-mb-24 [&_select]:scroll-mb-24" aria-busy={isPending || undefined} noValidate onSubmit={handleSubmit(values => onSubmit({
        ...values,
        minRentalDays: values.listingType === "SALE" ? null : values.minRentalDays ?? null,
        maxRentalDays: values.listingType === "SALE" ? null : values.maxRentalDays ?? null,
        rentalDepositUnitAmount: values.listingType === "SALE" ? null : values.rentalDepositUnitAmount ?? null,
      }))}>
        <div className={mediaPanel ? "grid items-start gap-5 lg:grid-cols-2 lg:items-stretch" : undefined}>
        <fieldset disabled={isPending || detailsDisabled} className="flex min-w-0 flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm [&_label]:mb-1.5 [&_label]:block [&_label]:text-sm [&_label]:font-medium [&_input]:w-full [&_input]:rounded-lg [&_input]:border [&_input]:border-slate-300 [&_input]:px-3 [&_input]:py-2.5 [&_select]:w-full [&_select]:rounded-lg [&_select]:border [&_select]:border-slate-300 [&_select]:px-3 [&_select]:py-2.5 [&_textarea]:min-h-36 [&_textarea]:w-full [&_textarea]:rounded-lg [&_textarea]:border [&_textarea]:border-slate-300 [&_textarea]:px-3 [&_textarea]:py-2.5 [&_p]:text-sm [&_p]:text-red-600">
        <h2 className="text-lg font-semibold text-slate-900">Listing details</h2>
        <div role="group" aria-label="Listing type" className="flex gap-1 self-start rounded-lg border border-slate-200 bg-slate-50 p-1">
          <input type="hidden" {...register("listingType")} />
          {(["SALE", "RENT"] as const).map(type => (
            <button key={type} type="button" aria-pressed={listingType === type}
              className="rounded-md px-4 py-1.5 text-sm font-medium text-slate-600 aria-pressed:bg-white aria-pressed:text-blue-600 aria-pressed:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600"
              onClick={() => {
                setValue("listingType", type, { shouldDirty: true });
                if (type === "SALE") {
                  setValue("minRentalDays", null);
                  setValue("maxRentalDays", null);
                  setValue("rentalDepositUnitAmount", null);
                  clearErrors(["minRentalDays", "maxRentalDays", "rentalDepositUnitAmount"]);
                }
              }}>{type === "SALE" ? "For Sale" : "For Rent"}</button>
          ))}
        </div>
        <div>
          <label htmlFor="title">Title</label>
          <input
            id="title"
            type="text"
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? "title-error" : undefined}
            {...register("title")}
          />
          {errors.title && (
            <p id="title-error" role="alert">
              {errors.title.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="categoryId">Category</label>
          <select
            id="categoryId"
            disabled={categoriesQuery.isPending || categoriesQuery.isError}
            aria-invalid={Boolean(errors.categoryId)}
            aria-describedby={
              errors.categoryId ? "category-id-error" : undefined
            }
            {...register("categoryId")}
          >
            {categoriesQuery.isPending ? (
              <option value="">Loading categories...</option>
            ) : categoriesQuery.isError ? (
              <option value="">Unable to load categories</option>
            ) : (
              <>
                <option value="" disabled>Select a category</option>
                {categoriesQuery.data.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </>
            )}
          </select>
          {errors.categoryId && (
            <p id="category-id-error" role="alert">
              {errors.categoryId.message}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="price">{listingType === "RENT" ? "Price per day" : "Price"}</label>
          <input
            id="price"
            type="number"
            step="any"
            aria-invalid={Boolean(errors.price)}
            aria-describedby={errors.price ? "price-error" : undefined}
            {...register("price", { valueAsNumber: true })}
          />
          {errors.price && (
            <p id="price-error" role="alert">
              {errors.price.message}
            </p>
          )}
        </div>

        {listingType === "RENT" && (
          <div>
            <label htmlFor="rentalDepositUnitAmount">Security deposit per unit (optional)</label>
            <input
              id="rentalDepositUnitAmount"
              type="number"
              min={0}
              step="0.01"
              aria-invalid={Boolean(errors.rentalDepositUnitAmount)}
              aria-describedby={errors.rentalDepositUnitAmount ? "rental-deposit-error" : undefined}
              {...register("rentalDepositUnitAmount", {
                setValueAs: (value) => value === "" || value === null || value === undefined ? null : Number(value),
              })}
            />
            {errors.rentalDepositUnitAmount && (
              <p id="rental-deposit-error" role="alert">
                {errors.rentalDepositUnitAmount.message}
              </p>
            )}
          </div>
        )}

        <div>
          <label htmlFor="quantityAvailable">Quantity available</label>
          <input id="quantityAvailable" type="number" min={1} step={1}
            aria-invalid={Boolean(errors.quantityAvailable)} aria-describedby={errors.quantityAvailable ? "quantity-error" : undefined}
            {...register("quantityAvailable", { valueAsNumber: true })} />
          {errors.quantityAvailable && <p id="quantity-error" role="alert">{errors.quantityAvailable.message}</p>}
        </div>
        {listingType === "RENT" && <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(["minRentalDays", "maxRentalDays"] as const).map(name => (
            <div key={name}>
              <label htmlFor={name}>{name === "minRentalDays" ? "Minimum rental days" : "Maximum rental days"} (optional)</label>
              <input id={name} type="number" min={1} step={1}
                aria-invalid={Boolean(errors[name])} aria-describedby={errors[name] ? `${name}-error` : undefined}
                {...register(name, { setValueAs: value => value === "" || value == null ? null : Number(value) })} />
              {errors[name] && <p id={`${name}-error`} role="alert">{errors[name]?.message}</p>}
            </div>
          ))}
        </div>}
        <div>
          <label htmlFor="description">Description</label>
          <textarea
            id="description"
            aria-invalid={Boolean(errors.description)}
            aria-describedby={
              errors.description ? "description-error" : undefined
            }
            {...register("description")}
          />
          {errors.description && (
            <p id="description-error" role="alert">
              {errors.description.message}
            </p>
          )}
        </div>

        <section aria-labelledby="location-heading" className="space-y-3 border-t border-slate-200 pt-4">
          <h3 id="location-heading" className="text-base font-semibold text-slate-900">Location</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(["city", "region", "country", "postalCode"] as const).map((name) => (
              <div key={name}>
                <label htmlFor={name}>{
                  name === "city" ? "City" :
                  name === "region" ? "Region / Province / State" :
                  name === "country" ? "Country" : "Postal code (optional)"
                }</label>
                <input
                  id={name}
                  type="text"
                  maxLength={name === "postalCode" ? 20 : 100}
                  aria-invalid={Boolean(errors[name])}
                  aria-describedby={errors[name] ? `${name}-error` : undefined}
                  {...locationRegistrations[name]}
                  onChange={(event) => {
                    void locationRegistrations[name].onChange(event);
                    if (name !== "postalCode") clearCoordinates();
                  }}
                />
                {errors[name] && <p id={`${name}-error`} role="alert">{errors[name]?.message}</p>}
              </div>
            ))}
          </div>
          <p className="text-sm text-slate-600">Only use this if the item is physically located at your current device location.</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" disabled={locating} onClick={useCurrentLocation}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:cursor-wait disabled:opacity-50">
              {locating ? "Getting location..." : "Use this device location"}
            </button>
            {latitudeValue != null && longitudeValue != null && (
              <button type="button" onClick={clearCoordinates}
                className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">
                Remove precise location
              </button>
            )}
          </div>
          {locationMessage === "success" && <p role="status" className="text-sm text-emerald-700">Device location added for nearby discovery.</p>}
          {locationMessage === "error" && <p role="status" className="text-sm text-slate-600">Couldn't access your location. You can still publish using the location fields above.</p>}
        </section>

        </fieldset>
        {mediaPanel}
        </div>
        <div className="sticky bottom-0 z-20 flex flex-wrap justify-end gap-3 border-t border-slate-200 bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-4px_12px_rgb(15_23_42/0.04)]">
        {onCancel && <Button variant="secondary" disabled={isPending} onClick={onCancel}>Cancel</Button>}
        <Button type="submit" disabled={isPending || submitDisabled} aria-busy={isPending || undefined}>
          {isPending ? pendingLabel : submitLabel}
        </Button>
        </div>
      </form>
    </>
  );
};
