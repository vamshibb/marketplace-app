import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

export interface LocationValues {
  city: string;
  region: string;
  country: string;
}

interface LocationFilterProps {
  value: LocationValues;
  onChange: (value: LocationValues) => void;
}

export const LocationFilter = ({ value, onChange }: LocationFilterProps) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<LocationValues>(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const label = [value.city, value.region, value.country].filter(Boolean).join(", ") || "Location";

  useEffect(() => {
    if (!open) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, [open]);

  const apply = () => {
    onChange({
      city: draft.city.trim(),
      region: draft.region.trim(),
      country: draft.country.trim(),
    });
    setOpen(false);
  };

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => {
          if (!open) setDraft(value);
          setOpen((current) => !current);
        }}
        className="inline-flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <span className="truncate">{label}</span>
        <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-3rem)] space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-lg">
          {([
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
          ))}
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { onChange({ city: "", region: "", country: "" }); setOpen(false); }}
              className="rounded-lg px-3 py-2 font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">Clear</button>
            <button type="button" onClick={apply}
              className="rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600">Apply</button>
          </div>
        </div>
      )}
    </div>
  );
};
