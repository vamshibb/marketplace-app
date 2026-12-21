import { ChevronDown } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";

export interface LocationValues {
  city: string;
  region: string;
  country: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
}

interface LocationFilterProps {
  value: LocationValues;
  onChange: (value: LocationValues) => void;
}

const emptyLocation: LocationValues = { city: "", region: "", country: "" };
const radiusOptions = [5, 10, 25, 50, 100] as const;

export const LocationFilter = ({ value, onChange }: LocationFilterProps) => {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"manual" | "nearby">("manual");
  const [draft, setDraft] = useState<LocationValues>(value);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const requestId = useRef(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const nearbyActive = value.latitude !== undefined && value.longitude !== undefined && value.radiusKm !== undefined;
  const label = nearbyActive
    ? `Near me · ${value.radiusKm} km`
    : [value.city, value.region, value.country].filter(Boolean).join(", ") || "Location";

  const dismiss = useCallback(() => {
    requestId.current += 1;
    setLocating(false);
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) dismiss();
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      dismiss();
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open, dismiss]);

  useEffect(() => () => { requestId.current += 1; }, []);

  const useCurrentLocation = () => {
    const currentRequest = ++requestId.current;
    setDraft((current) => ({ ...current, latitude: undefined, longitude: undefined }));
    setLocationError(false);
    const geolocation = navigator.geolocation;
    if (!geolocation) {
      setLocationError(true);
      return;
    }
    setLocating(true);
    try {
      geolocation.getCurrentPosition(
        ({ coords }) => {
          if (currentRequest !== requestId.current) return;
          setDraft((current) => ({ ...current, latitude: coords.latitude, longitude: coords.longitude }));
          setLocating(false);
        },
        () => {
          if (currentRequest !== requestId.current) return;
          setLocating(false);
          setLocationError(true);
        },
      );
    } catch {
      if (currentRequest !== requestId.current) return;
      setLocating(false);
      setLocationError(true);
    }
  };

  const apply = () => {
    if (mode === "nearby") {
      if (draft.latitude === undefined || draft.longitude === undefined) return;
      onChange({
        ...emptyLocation,
        latitude: draft.latitude,
        longitude: draft.longitude,
        radiusKm: draft.radiusKm ?? 25,
      });
    } else {
      onChange({
        city: draft.city.trim(),
        region: draft.region.trim(),
        country: draft.country.trim(),
      });
    }
    dismiss();
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (open) {
            dismiss();
          } else {
            setDraft({ ...value, radiusKm: value.radiusKm ?? 25 });
            setMode(nearbyActive ? "nearby" : "manual");
            setLocationError(false);
            setOpen(true);
          }
        }}
        className="inline-flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-3rem)] space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-lg">
          <div role="group" aria-label="Location mode" className="flex rounded-lg bg-slate-100 p-1">
            {(["manual", "nearby"] as const).map((option) => (
              <button key={option} type="button" aria-pressed={mode === option}
                onClick={() => {
                  requestId.current += 1;
                  setLocating(false);
                  setLocationError(false);
                  setMode(option);
                }}
                className="flex-1 rounded-md px-2 py-1.5 font-medium text-slate-700 aria-pressed:bg-white aria-pressed:text-blue-700 aria-pressed:shadow-sm focus-visible:outline-2 focus-visible:outline-blue-600">
                {option === "manual" ? "Manual" : "Near me"}
              </button>
            ))}
          </div>
          {mode === "manual" ? (
            ([
              ["city", "City"],
              ["region", "Region / Province / State"],
              ["country", "Country"],
            ] as const).map(([name, fieldLabel]) => (
              <div key={name}>
                <label htmlFor={`${panelId}-${name}`} className="mb-1 block font-medium text-slate-700">{fieldLabel}</label>
                <input
                  id={`${panelId}-${name}`}
                  type="text"
                  maxLength={100}
                  value={draft[name]}
                  onChange={(event) => setDraft((current) => ({ ...current, [name]: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>
            ))
          ) : (
            <div className="space-y-3">
              <button type="button" disabled={locating} onClick={useCurrentLocation}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50">
                {locating ? "Getting location..." : "Use my current location"}
              </button>
              {draft.latitude !== undefined && draft.longitude !== undefined && (
                <p role="status" className="text-xs text-emerald-700">Location ready. Apply to search nearby.</p>
              )}
              {locationError && <p role="alert" className="text-xs text-red-700">Couldn't access your location. You can still use Manual filtering.</p>}
              <div>
                <label htmlFor={`${panelId}-radius`} className="mb-1 block font-medium text-slate-700">Radius</label>
                <select id={`${panelId}-radius`} value={draft.radiusKm ?? 25}
                  onChange={(event) => setDraft((current) => ({ ...current, radiusKm: Number(event.target.value) }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-blue-600">
                  {radiusOptions.map((radius) => <option key={radius} value={radius}>{radius} km</option>)}
                </select>
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { onChange(emptyLocation); dismiss(); }}
              className="rounded-lg px-3 py-2 font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">Clear</button>
            <button type="button" onClick={apply} disabled={mode === "nearby" && (draft.latitude === undefined || draft.longitude === undefined)}
              className="rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50">Apply</button>
          </div>
        </div>
      )}
    </div>
  );
};
