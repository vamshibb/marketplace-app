import { CalendarDays } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { addDays, utcToday } from "../../orders/utils/rentalCalendarDates";

export interface AvailabilityValues {
  availableFrom: string;
  availableTo: string;
}

interface AvailabilityFilterProps {
  value: AvailabilityValues;
  onChange: (value: AvailabilityValues) => void;
}

const emptyAvailability: AvailabilityValues = { availableFrom: "", availableTo: "" };

const shortDate = (value: string): string =>
  new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" })
    .format(new Date(`${value}T00:00:00.000Z`));

export const AvailabilityFilter = ({ value, onChange }: AvailabilityFilterProps) => {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<AvailabilityValues>(value);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const active = Boolean(value.availableFrom && value.availableTo);
  const label = active
    ? `${shortDate(value.availableFrom)} – ${shortDate(value.availableTo)}`
    : "Availability";
  const today = utcToday();
  const returnMin = addDays(draft.availableFrom || today, 1);
  const canApply = Boolean(
    draft.availableFrom &&
    draft.availableTo &&
    draft.availableFrom >= today &&
    draft.availableTo > draft.availableFrom,
  );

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

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        ref={triggerRef}
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        title={active ? `${value.availableFrom} to ${value.availableTo}` : undefined}
        onClick={() => {
          if (!open) setDraft(value);
          setOpen((current) => !current);
        }}
        className="inline-flex h-10 w-full min-w-0 items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 text-left text-sm text-slate-700 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600"
      >
        <span className="truncate">{label}</span>
        <CalendarDays className="size-4 shrink-0" aria-hidden="true" />
      </button>
      {open && (
        <div id={panelId} className="absolute left-0 top-full z-30 mt-2 w-72 max-w-[calc(100vw-3rem)] space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm shadow-lg">
          <div>
            <label htmlFor={`${panelId}-from`} className="mb-1 block font-medium text-slate-700">From date</label>
            <input id={`${panelId}-from`} type="date" min={today} value={draft.availableFrom}
              onChange={(event) => setDraft((current) => ({ ...current, availableFrom: event.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-blue-600" />
          </div>
          <div>
            <label htmlFor={`${panelId}-to`} className="mb-1 block font-medium text-slate-700">Return date</label>
            <input id={`${panelId}-to`} type="date" min={returnMin} value={draft.availableTo}
              onChange={(event) => setDraft((current) => ({ ...current, availableTo: event.target.value }))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-blue-600" />
          </div>
          <p className="text-xs text-slate-500">The return date does not consume inventory.</p>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => { onChange(emptyAvailability); setOpen(false); }}
              className="rounded-lg px-3 py-2 font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600">Clear</button>
            <button type="button" disabled={!canApply}
              onClick={() => { onChange(draft); setOpen(false); }}
              className="rounded-lg bg-blue-600 px-3 py-2 font-semibold text-white hover:bg-blue-700 focus-visible:outline-2 focus-visible:outline-blue-600 disabled:opacity-50">Apply</button>
          </div>
        </div>
      )}
    </div>
  );
};
