"use client";

import { useState } from "react";

import {
  TV_COLUMN_COUNTS,
  TV_PERCENT,
  TV_SPIN_SECONDS,
  TV_STRENGTH,
  type TvAccent,
  type TvConfig,
  type TvNameColor,
  type TvPriceColor,
  type TvTemplate,
  type TvTextSizes,
} from "@/lib/tv/tv-config";
import type { TvImage } from "@/lib/tv/tv-media";
import { getTvTheme } from "@/lib/tv/tv-theme";
import { BUTTON, Choice, FileButton, Panel, Toggle } from "./controls";
import { uploadErrorText, uploadTvImage } from "./upload-tv-image";

const TEMPLATES: { value: TvTemplate; label: string }[] = [
  { value: "petrol", label: "Petrol" },
  { value: "charcoal", label: "Charcoal" },
  { value: "green", label: "Dark Green" },
  { value: "black", label: "Black" },
];

const ACCENTS: { value: TvAccent; label: string }[] = [
  { value: "green", label: "Turquoise" },
  { value: "gold", label: "Gold" },
  { value: "orange", label: "Orange" },
];

function TemplateSwatch({ config }: { config: TvConfig }) {
  const theme = getTvTheme(config);
  return (
    <span
      aria-hidden="true"
      className="flex aspect-video w-full overflow-hidden rounded border border-black/10"
      style={{ background: theme.background }}
    >
      <span className="flex flex-1 flex-col gap-1">
        <span className="h-1/4" style={{ background: theme.panel }} />
        <span className="mx-1.5 h-1 w-1/2" style={{ background: theme.heading }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.text }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.muted }} />
        <span className="mx-1.5 h-0.5" style={{ background: theme.text }} />
      </span>
    </span>
  );
}

const NAME_COLORS: { value: TvNameColor; label: string }[] = [
  { value: "white", label: "White" },
  { value: "cream", label: "Cream" },
];

const PRICE_COLORS: { value: TvPriceColor; label: string }[] = [
  { value: "gold", label: "Gold" },
  { value: "yellow", label: "Pale yellow" },
  { value: "white", label: "White" },
];

const TEXT_SIZES: { key: keyof TvTextSizes; label: string }[] = [
  { key: "heading", label: "Headings" },
  { key: "name", label: "Product names" },
  { key: "description", label: "Descriptions" },
  { key: "price", label: "Prices" },
];

function ColorDot({ color }: { color: string }) {
  return (
    <span
      aria-hidden="true"
      className="h-5 w-5 rounded-full border border-black/20"
      style={{ background: color }}
    />
  );
}

function Percent({
  label,
  range = TV_PERCENT,
  unit = "%",
  value,
  onChange,
}: {
  label: string;
  range?: { min: number; max: number };
  unit?: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="block text-sm font-medium text-neutral-900">
      <span className="flex justify-between gap-4">
        {label} <span className="font-normal text-neutral-600">
          {value}
          {unit}
        </span>
      </span>
      <input
        type="range"
        min={range.min}
        max={range.max}
        step={5}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="h-11 w-full accent-[#FF6B35]"
      />
    </label>
  );
}

/** Smoke, light and an own image behind the menu. */
function BackgroundPanel({
  backdropSrc,
  config,
  onBackdrop,
  update,
}: {
  backdropSrc: string | null;
  config: TvConfig;
  onBackdrop: (image: TvImage, src: string) => void;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { image, backdrop } = await uploadTvImage(file);
      onBackdrop(image, backdrop);
    } catch (reason) {
      setError(uploadErrorText(reason));
    } finally {
      setUploading(false);
    }
  }

  return (
    <Panel title="Background" hint="Moves slowly behind the menu. The text never moves.">
      <Toggle
        label="Smoke and light"
        checked={config.smoke}
        onChange={(smoke) => update({ smoke })}
      />
      {config.smoke ? (
        <div className="mt-2 space-y-4">
          <Choice
            legend="Movement"
            name="tv-smoke-speed"
            className="grid grid-cols-4 gap-2"
            options={[
              { value: "still", label: "Still" },
              { value: "slow", label: "Slow" },
              { value: "normal", label: "Normal" },
              { value: "fast", label: "Fast" },
            ]}
            value={config.smokeSpeed}
            onChange={(smokeSpeed) => update({ smokeSpeed })}
          />
          <Percent
            label="Smoke strength"
            range={TV_STRENGTH}
            value={config.smokeStrength}
            onChange={(smokeStrength) => update({ smokeStrength })}
          />
        </div>
      ) : null}
      <div className="mt-4 space-y-3 border-t border-neutral-100 pt-4">
        <p className="text-sm font-medium text-neutral-900">
          Your own background
          <span className="block text-xs font-normal text-neutral-600">
            For example from Canva: 1920 × 1080, dark and without text. JPG, PNG or WebP, up to 10
            MB. Moving files show their first frame.
          </span>
        </p>
        {config.backdrop ? (
          <>
            {backdropSrc ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={backdropSrc} alt="" className="aspect-video w-full rounded-lg object-cover" />
            ) : null}
            <Percent
              label="Background visibility"
              range={TV_STRENGTH}
              value={config.backdropStrength}
              onChange={(backdropStrength) => update({ backdropStrength })}
            />
          </>
        ) : null}
        <div className="flex flex-wrap gap-2">
          <FileButton
            label={uploading ? "Uploading…" : config.backdrop ? "Replace" : "Choose background"}
            name="Choose background image"
            disabled={uploading}
            onFile={(file) => void upload(file)}
          />
          {config.backdrop ? (
            <button type="button" className={BUTTON} onClick={() => update({ backdrop: null })}>
              Remove background
            </button>
          ) : null}
        </div>
        <p role="alert" className="text-sm text-red-700 empty:hidden">
          {error ? `${error} The TV and your other changes are not affected.` : ""}
        </p>
      </div>
    </Panel>
  );
}

export default function TvDesignPanel({
  backdropSrc,
  config,
  onBackdrop,
  onReset,
  update,
}: {
  backdropSrc: string | null;
  config: TvConfig;
  onBackdrop: (image: TvImage, src: string) => void;
  onReset: () => void;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const colors = <T extends string>(
    options: { value: T; label: string }[],
    colorOf: (value: T) => string,
  ) => options.map((option) => ({ ...option, detail: <ColorDot color={colorOf(option.value)} /> }));

  return (
    <div className="space-y-4">
      <Panel title="Colours" hint="Recommended: Petrol, Turquoise, White and Gold on every TV.">
        <div className="space-y-5">
          <Choice
            legend="Background"
            name="tv-template"
            className="grid grid-cols-2 gap-2 sm:grid-cols-4"
            options={TEMPLATES.map((option) => ({
              ...option,
              detail: <TemplateSwatch config={{ ...config, template: option.value }} />,
            }))}
            value={config.template}
            onChange={(template) => update({ template })}
          />
          <Choice
            legend="Headings"
            name="tv-accent"
            options={colors(ACCENTS, (accent) => getTvTheme({ ...config, accent }).heading)}
            value={config.accent}
            onChange={(accent) => update({ accent })}
          />
          <Choice
            legend="Product names"
            name="tv-name-color"
            options={colors(NAME_COLORS, (nameColor) => getTvTheme({ ...config, nameColor }).text)}
            value={config.nameColor}
            onChange={(nameColor) => update({ nameColor })}
          />
          <Choice
            legend="Prices"
            name="tv-price-color"
            options={colors(
              PRICE_COLORS,
              (priceColor) => getTvTheme({ ...config, priceColor }).price,
            )}
            value={config.priceColor}
            onChange={(priceColor) => update({ priceColor })}
          />
        </div>
      </Panel>

      <BackgroundPanel
        backdropSrc={backdropSrc}
        config={config}
        onBackdrop={onBackdrop}
        update={update}
      />

      {config.showPhotoCards ? (
        <Panel
          title="Turning plates"
          hint="Only round plates photographed from above turn. Names and prices never do."
        >
          <Toggle label="Turn the plates" checked={config.spin} onChange={(spin) => update({ spin })} />
          {config.spin ? (
            <div className="mt-2 space-y-4">
              <Percent
                label="Time for one full turn"
                range={TV_SPIN_SECONDS}
                unit=" seconds"
                value={config.spinSeconds}
                onChange={(spinSeconds) => update({ spinSeconds })}
              />
              <Choice
                legend="Direction"
                name="tv-spin-direction"
                className="grid grid-cols-2 gap-2"
                options={[
                  { value: "right", label: "Clockwise" },
                  { value: "left", label: "Anticlockwise" },
                ]}
                value={config.spinDirection}
                onChange={(spinDirection) => update({ spinDirection })}
              />
            </div>
          ) : null}
        </Panel>
      ) : null}

      <Panel
        title="Text sizes"
        hint="Text always fills the screen, so making one part larger can make the others a little smaller."
      >
        {TEXT_SIZES.map(({ key, label }) => (
          <Percent
            key={key}
            label={label}
            value={config.textSizes[key]}
            onChange={(value) => update({ textSizes: { ...config.textSizes, [key]: value } })}
          />
        ))}
      </Panel>

      <Panel title="Columns and photos" hint="A category always stays together in one column.">
        <div className="space-y-5">
          <Choice
            legend="Columns"
            name="tv-columns"
            className="grid grid-cols-4 gap-2"
            options={[
              { value: 0, label: "Auto" },
              ...TV_COLUMN_COUNTS.map((count) => ({ value: count, label: String(count) })),
            ]}
            value={config.columns ?? 0}
            onChange={(value) =>
              update({ columns: TV_COLUMN_COUNTS.find((count) => count === value) ?? null })
            }
          />
          {config.columns ? (
            <div>
              {config.columnWidths.slice(0, config.columns).map((width, index) => (
                <Percent
                  key={index}
                  label={`Width of column ${index + 1}`}
                  value={width}
                  onChange={(value) =>
                    update({
                      columnWidths: config.columnWidths.map((current, position) =>
                        position === index ? value : current,
                      ),
                    })
                  }
                />
              ))}
            </div>
          ) : null}
          <Percent
            label="Photo size"
            value={config.photoSize}
            onChange={(photoSize) => update({ photoSize })}
          />
          <Choice
            legend="Photo column, on TVs with room for one"
            name="tv-photo-side"
            className="grid grid-cols-2 gap-2"
            options={[
              { value: "left", label: "Left" },
              { value: "right", label: "Right" },
            ]}
            value={config.photoSide}
            onChange={(photoSide) => update({ photoSide })}
          />
        </div>
      </Panel>

      <button
        type="button"
        onClick={onReset}
        className="min-h-11 w-full rounded-lg border border-neutral-300 bg-white px-4 text-sm font-semibold text-neutral-800"
      >
        Use the recommended design on this TV
      </button>
      <p className="px-1 text-xs text-neutral-600">
        Your categories, products and uploaded images stay as they are.
      </p>
    </div>
  );
}
