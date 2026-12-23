"use client";

import { ImagePlus } from "lucide-react";
import type { ReactNode } from "react";

export const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-3 text-sm font-semibold text-neutral-800";
export const ICON_BUTTON =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white text-neutral-700 disabled:opacity-30";
const IMAGE_TYPES = "image/gif,image/webp,image/jpeg,image/png";

export function Panel({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-xl bg-white p-4 shadow-sm sm:p-5">
      <h2 className="font-playfair text-lg font-bold text-neutral-900">{title}</h2>
      {hint ? <p className="mt-1 text-sm text-neutral-600">{hint}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Toggle({
  label,
  name,
  hint,
  checked,
  onChange,
}: {
  label: string;
  /** Spoken name, where several switches have the same label. */
  name?: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-12 cursor-pointer items-center justify-between gap-4 py-2">
      <span>
        <span className="block text-sm font-medium text-neutral-900">{label}</span>
        {hint ? <span className="block text-xs text-neutral-600">{hint}</span> : null}
      </span>
      <input
        type="checkbox"
        role="switch"
        aria-label={name}
        className="peer sr-only"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span
        aria-hidden="true"
        className="relative h-7 w-12 shrink-0 rounded-full bg-neutral-300 transition-colors after:absolute after:left-1 after:top-1 after:h-5 after:w-5 after:rounded-full after:bg-white after:shadow after:transition-transform peer-checked:bg-[#FF6B35] peer-checked:after:translate-x-5 peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900 peer-focus-visible:ring-offset-2"
      />
    </label>
  );
}

/** A radio group drawn as cards. */
export function Choice<T extends string | number>({
  legend,
  name,
  options,
  value,
  onChange,
  className = "grid grid-cols-3 gap-2",
}: {
  legend: string;
  name: string;
  options: { value: T; label: string; detail?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-neutral-900">{legend}</legend>
      <div className={className}>
        {options.map((option) => (
          <label key={option.value} className="cursor-pointer">
            <input
              type="radio"
              name={name}
              className="peer sr-only"
              checked={option.value === value}
              onChange={() => onChange(option.value)}
            />
            <span className="flex h-full min-h-11 flex-col items-center justify-center gap-1.5 rounded-lg border-2 border-neutral-200 px-2 py-2 text-center text-sm font-medium text-neutral-700 peer-checked:border-[#FF6B35] peer-checked:bg-orange-50 peer-checked:text-neutral-900 peer-focus-visible:ring-2 peer-focus-visible:ring-neutral-900">
              {option.detail}
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Seconds({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: number[];
  value: number;
  onChange: (value: number) => void;
}) {
  const known = options.includes(value) ? options : [...options, value].sort((a, b) => a - b);
  return (
    <label className="flex items-center justify-between gap-4 text-sm font-medium text-neutral-900">
      {label}
      <select
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-11 shrink-0 rounded-lg border border-neutral-300 bg-white px-2 text-base sm:text-sm"
      >
        {known.map((seconds) => (
          <option key={seconds} value={seconds}>
            {seconds < 120 ? `${seconds} seconds` : `${seconds / 60} minutes`}
          </option>
        ))}
      </select>
    </label>
  );
}

export function FileButton({
  accept = IMAGE_TYPES,
  label,
  name,
  disabled,
  primary = false,
  onFile,
}: {
  accept?: string;
  label: string;
  name: string;
  disabled: boolean;
  primary?: boolean;
  onFile: (file: File) => void;
}) {
  return (
    <label
      className={`${BUTTON} focus-within:ring-2 focus-within:ring-neutral-900 focus-within:ring-offset-2 ${
        disabled ? "opacity-40" : "cursor-pointer"
      } ${primary ? "w-full border-transparent bg-neutral-900 text-white" : ""}`}
    >
      {primary ? <ImagePlus size={18} aria-hidden="true" /> : null}
      {label}
      <input
        type="file"
        className="sr-only"
        accept={accept}
        aria-label={name}
        disabled={disabled}
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Lets the same file be chosen again after an error.
          event.target.value = "";
          if (file) onFile(file);
        }}
      />
    </label>
  );
}
