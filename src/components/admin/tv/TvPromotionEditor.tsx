"use client";

import { useState } from "react";

import type { QrMenuCategory } from "@/lib/qr-menu-data";
import type { TvImage, TvMediaUrl } from "@/lib/tv/tv-media";
import {
  TV_PROMOTION_HEADLINES,
  TV_PROMOTION_LIMITS,
  TV_PROMOTION_SCREENS,
  TV_PROMOTION_TEMPLATES,
  type TvPromotion,
} from "@/lib/tv/tv-promotions";
import { BUTTON, Choice, FileButton, Panel, Seconds, Toggle } from "./controls";
import { uploadErrorText, uploadTvImage } from "./upload-tv-image";

const FIELD =
  "min-h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-base text-neutral-900 sm:text-sm";
const LABEL = "block text-sm font-medium text-neutral-900";
const SLIDE_SECONDS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];

function ProductSelect({
  categories,
  empty,
  label,
  value,
  onChange,
}: {
  categories: QrMenuCategory[];
  /** Text of the choice that means no product. */
  empty: string;
  label: string;
  value: string | null;
  onChange: (id: string | null) => void;
}) {
  const known = categories.some(({ products }) => products.some(({ id }) => id === value));
  return (
    <label className={LABEL}>
      {label}
      <select
        className={`${FIELD} mt-1`}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
      >
        <option value="">{empty}</option>
        {value && !known ? <option value={value}>No longer on the menu</option> : null}
        {categories.map(({ slug, name, products }) => (
          <optgroup key={slug} label={name}>
            {products.map((product) => (
              <option key={product.id} value={product.id}>
                {product.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

function TextField({
  label,
  limit,
  placeholder = "",
  multiline = false,
  value,
  onChange,
}: {
  label: string;
  limit: number;
  placeholder?: string;
  multiline?: boolean;
  value: string;
  onChange: (value: string) => void;
}) {
  const Field = multiline ? "textarea" : "input";
  return (
    <label className={LABEL}>
      {label}
      <Field
        className={`${FIELD} mt-1`}
        maxLength={limit}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function TimeField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
}) {
  return (
    <label className={LABEL}>
      {label}
      <input
        type="datetime-local"
        className={`${FIELD} mt-1`}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
      />
    </label>
  );
}

/** Keeps what was typed, so "4." is not turned into "4" while typing "4.50". */
function PriceField({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
}) {
  const [typed, setTyped] = useState(value === null ? "" : value.toFixed(2));
  const valid = typed.trim() === "" || /^\d{1,3}([.,]\d{1,2})?$/.test(typed.trim());
  return (
    <label className={LABEL}>
      Price in £ (optional)
      <input
        className={`${FIELD} mt-1`}
        inputMode="decimal"
        placeholder="4.50"
        aria-invalid={!valid}
        value={typed}
        onChange={(event) => {
          const text = event.target.value;
          setTyped(text);
          const price = /^\d{1,3}([.,]\d{1,2})?$/.test(text.trim())
            ? Number(text.trim().replace(",", "."))
            : null;
          onChange(price);
        }}
      />
      {valid ? null : (
        <span className="mt-1 block text-xs font-normal text-red-700">
          Type a price such as 4.50. No price is shown until then.
        </span>
      )}
    </label>
  );
}

export default function TvPromotionEditor({
  categories,
  promotion,
  update,
  onDone,
  onRemove,
  onUploaded,
}: {
  categories: QrMenuCategory[];
  promotion: TvPromotion;
  update: (changes: Partial<TvPromotion>) => void;
  onDone: () => void;
  onRemove: () => void;
  onUploaded: (image: TvImage, url: TvMediaUrl) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const product = categories
    .flatMap(({ products }) => products)
    .find(({ id }) => id === promotion.itemId);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { image, large } = await uploadTvImage(file);
      onUploaded(image, large);
      update({ image });
    } catch (reason) {
      setError(uploadErrorText(reason));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-4">
      <Panel title="Promotion" hint="The preview shows it as you type.">
        <div className="space-y-4">
          <Choice
            legend="Design"
            name="promotion-template"
            className="grid grid-cols-2 gap-2"
            options={TV_PROMOTION_TEMPLATES.map((value) => ({
              value,
              label: TV_PROMOTION_HEADLINES[value],
            }))}
            value={promotion.template}
            onChange={(template) => update({ template })}
          />
          <ProductSelect
            label="Product"
            empty="None: write my own text"
            categories={categories}
            value={promotion.itemId}
            onChange={(itemId) => update({ itemId })}
          />
          <TextField
            label="Title"
            limit={TV_PROMOTION_LIMITS.title}
            placeholder={product?.name}
            value={promotion.title}
            onChange={(title) => update({ title })}
          />
          <TextField
            label="Subtitle (optional)"
            limit={TV_PROMOTION_LIMITS.subtitle}
            value={promotion.subtitle}
            onChange={(subtitle) => update({ subtitle })}
          />
          <TextField
            multiline
            label="Description (optional)"
            limit={TV_PROMOTION_LIMITS.description}
            placeholder={product?.description}
            value={promotion.description}
            onChange={(description) => update({ description })}
          />
          {promotion.itemId ? (
            <Toggle
              label="Show the price"
              hint="Always the live menu price. Change it in Menu Items."
              checked={promotion.showMenuPrice}
              onChange={(showMenuPrice) => update({ showMenuPrice })}
            />
          ) : (
            <PriceField value={promotion.price} onChange={(price) => update({ price })} />
          )}
        </div>
      </Panel>

      <Panel
        title="Photo"
        hint="For moving images choose animated WebP, about 960 × 960, up to 10 MB. GIF, JPG and PNG work too."
      >
        <div className="space-y-3">
          {promotion.image ? (
            <p className="text-sm text-neutral-800">
              Uploaded: <strong>{promotion.image.label || "image"}</strong>
            </p>
          ) : (
            <ProductSelect
              label="Website photo"
              empty={promotion.itemId ? "Photo of this product" : "No photo"}
              categories={categories}
              value={promotion.photoItemId}
              onChange={(photoItemId) => update({ photoItemId })}
            />
          )}
          <div className="flex gap-2">
            <FileButton
              primary
              label={uploading ? "Uploading…" : promotion.image ? "Replace image" : "Upload image"}
              name="Choose promotion image"
              disabled={uploading}
              onFile={(file) => void upload(file)}
            />
            {promotion.image ? (
              <button
                type="button"
                className={BUTTON}
                aria-label="Remove uploaded image"
                onClick={() => update({ image: null })}
              >
                Remove
              </button>
            ) : null}
          </div>
          <p role="alert" className="text-sm text-red-700 empty:hidden">
            {error ? `${error} The TVs and your other changes are not affected.` : ""}
          </p>
        </div>
      </Panel>

      <Panel title="Where and when">
        <div className="space-y-4">
          <Toggle
            label="Active"
            checked={promotion.active}
            onChange={(active) => update({ active })}
          />
          <fieldset>
            <legend className={LABEL}>Show on</legend>
            <div className="mt-1 flex gap-6">
              {TV_PROMOTION_SCREENS.map((screen) => (
                <label key={screen} className="flex min-h-11 items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-5 w-5 accent-[#FF6B35]"
                    checked={promotion.screens.includes(screen)}
                    onChange={(event) =>
                      update({
                        screens: TV_PROMOTION_SCREENS.filter((entry) =>
                          entry === screen
                            ? event.target.checked
                            : promotion.screens.includes(entry),
                        ),
                      })
                    }
                  />
                  TV {screen}
                </label>
              ))}
            </div>
          </fieldset>
          <Seconds
            label="Time on screen"
            options={SLIDE_SECONDS}
            value={promotion.seconds}
            onChange={(seconds) => update({ seconds })}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TimeField
              label="Starts (optional)"
              value={promotion.startsAt}
              onChange={(startsAt) => update({ startsAt })}
            />
            <TimeField
              label="Ends (optional)"
              value={promotion.endsAt}
              onChange={(endsAt) => update({ endsAt })}
            />
          </div>
          <p className="text-xs text-neutral-600">
            UK time. {promotion.startsAt && promotion.endsAt && promotion.endsAt <= promotion.startsAt ? (
              <strong className="text-red-700">It ends before it starts, so it will not show.</strong>
            ) : null}
          </p>
        </div>
      </Panel>

      <div className="flex gap-2">
        <button type="button" className={`${BUTTON} flex-1 bg-white`} onClick={onRemove}>
          Remove promotion
        </button>
        <button
          type="button"
          className={`${BUTTON} flex-1 border-transparent bg-neutral-900 text-white`}
          onClick={onDone}
        >
          Back to the list
        </button>
      </div>
    </div>
  );
}
