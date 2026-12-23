"use client";

import { useState } from "react";

import type { QrMenuCategory } from "@/lib/qr-menu-data";
import { getBoardPhotos, selectTvCategories, type TvBoard } from "@/lib/tv/tv-board";
import { TV_PHOTO_SECONDS, type TvConfig } from "@/lib/tv/tv-config";
import {
  assignTvMedia,
  categoryTarget,
  itemTarget,
  type TvMedia,
  type TvMediaUrl,
  type TvPhotoShape,
  type TvPhotos,
} from "@/lib/tv/tv-media";
import { BUTTON, FileButton, Panel, Toggle } from "./controls";
import { uploadErrorText, uploadTvImage } from "./upload-tv-image";

const SHAPES: { value: TvPhotoShape; label: string }[] = [
  { value: "photo", label: "Photo in a rounded frame" },
  { value: "cutout", label: "No frame (transparent background)" },
  { value: "plate", label: "Round plate from above (can turn)" },
];

function TargetSelect({
  areas,
  label,
  value,
  onChange,
}: {
  areas: QrMenuCategory[];
  label: string;
  value: string;
  onChange: (target: string) => void;
}) {
  const known = areas.some(
    ({ slug, products }) =>
      value === categoryTarget(slug) || products.some(({ id }) => value === itemTarget(id)),
  );
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="min-h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-2 text-sm text-neutral-900"
    >
      {known ? null : <option value={value}>Not on this TV now</option>}
      {areas.map(({ slug, name, products }) => (
        <optgroup key={slug} label={name}>
          <option value={categoryTarget(slug)}>{name}: category image</option>
          {products.map((product) => (
            <option key={product.id} value={itemTarget(product.id)}>
              {product.name}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}

/** Every product of this TV with the photo it uses now, each with its own button. */
function ProductPhotos({
  areas,
  config,
  disabled,
  photos,
  onFile,
  onRemove,
}: {
  areas: QrMenuCategory[];
  config: TvConfig;
  disabled: boolean;
  photos: TvPhotos;
  onFile: (file: File, target: string, replacedId: string | null) => void;
  onRemove: (publicId: string) => void;
}) {
  return (
    <div className="divide-y divide-neutral-200">
      {areas.map(({ slug, name, products }) => {
        const rows = products.map((product) => {
          const uploaded = config.media.find(({ target }) => target === itemTarget(product.id));
          const cutout = photos.cutouts?.[product.id];
          const src = uploaded
            ? photos.media[uploaded.publicId]?.still
            : (cutout?.src ?? photos.products[product.id]);
          const status = uploaded
            ? "Uploaded here"
            : cutout?.own
              ? "Your own photo"
              : src
                ? "Website photo, your own is missing"
                : "No photo";
          return { product, uploaded, src, status, done: Boolean(uploaded || cutout?.own) };
        });
        return (
          <details key={slug}>
            <summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3 text-sm font-semibold text-neutral-900">
              {name}
              <span className="text-xs font-normal text-neutral-600">
                {rows.filter(({ done }) => done).length} of {rows.length} with your own photo
              </span>
            </summary>
            <ul className="space-y-3 pb-4">
              {rows.map(({ product, uploaded, src, status }) => (
                <li key={product.id} className="flex flex-wrap items-center gap-3">
                  {src ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={src}
                      alt=""
                      loading="lazy"
                      className="h-14 w-16 shrink-0 rounded-md bg-neutral-800 object-contain"
                    />
                  ) : (
                    <span className="h-14 w-16 shrink-0 rounded-md border border-dashed border-neutral-400" />
                  )}
                  <span className="min-w-32 flex-1 text-sm font-medium text-neutral-900">
                    {product.name}
                    <span className="block text-xs font-normal text-neutral-600">{status}</span>
                  </span>
                  <span className="flex gap-2">
                    <FileButton
                      label={src ? "Replace" : "Add"}
                      name={`Choose photo for ${product.name}`}
                      disabled={disabled}
                      onFile={(file) =>
                        onFile(file, itemTarget(product.id), uploaded?.publicId ?? null)
                      }
                    />
                    {uploaded ? (
                      <button
                        type="button"
                        className={BUTTON}
                        aria-label={`Undo photo of ${product.name}`}
                        onClick={() => onRemove(uploaded.publicId)}
                      >
                        Undo
                      </button>
                    ) : null}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

export default function TvMediaPanel({
  board,
  categories,
  config,
  onUploaded,
  photos,
  update,
}: {
  board: TvBoard | null;
  categories: QrMenuCategory[];
  config: TvConfig;
  /** Adds the image to the draft of the TV that was open when the upload began. */
  onUploaded: (media: TvMedia, url: TvMediaUrl, replacedId: string | null) => void;
  photos: TvPhotos;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const areas = selectTvCategories(categories, config);
  const [chosenTarget, setChosenTarget] = useState("");
  const [uploading, setUploading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const firstTarget = areas[0] ? categoryTarget(areas[0].slug) : "";
  const target = chosenTarget || firstTarget;
  const showing = new Set(getBoardPhotos(board));
  const withoutPhoto = (board?.cards ?? []).filter((card) => !card.photo);

  async function upload(file: File, uploadTarget: string, replacedId: string | null) {
    setUploading(file.name);
    setError(null);
    try {
      const { image, url, transparent } = await uploadTvImage(file);
      const replaced = config.media.find(({ publicId }) => publicId === replacedId);
      const shape = replaced?.shape ?? (transparent ? "cutout" : "photo");
      onUploaded({ ...image, target: uploadTarget, shape }, url, replacedId);
    } catch (reason) {
      setError(uploadErrorText(reason));
    } finally {
      setUploading(null);
    }
  }

  const remove = (removedId: string) =>
    update({ media: config.media.filter(({ publicId }) => publicId !== removedId) });

  return (
    <div className="space-y-4">
      {withoutPhoto.length > 0 ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-neutral-900">
          Cards without a photo: <strong>{withoutPhoto.map((card) => card.name).join(", ")}</strong>.
          The website has none, or uses one that belongs to another card. Add it below.
        </p>
      ) : null}
      <Panel
        title="Photo of each product"
        hint="Change one photo without touching the others. The website and QR menu keep theirs."
      >
        <ProductPhotos
          areas={areas}
          config={config}
          disabled={uploading !== null}
          photos={photos}
          onFile={(file, itemOf, replacedId) => void upload(file, itemOf, replacedId)}
          onRemove={remove}
        />
        <p role="status" className="text-sm text-neutral-700 empty:hidden">
          {uploading ? `Uploading ${uploading}…` : ""}
        </p>
      </Panel>

      <Panel
        title="Add an image"
        hint="PNG or WebP photos with a transparent background blend into the menu. For moving images choose animated WebP: it is sharper and much smaller than a GIF. GIF, JPG and PNG work too. Up to 10 MB, about 960 × 540."
      >
        <div className="space-y-3">
          <TargetSelect
            areas={areas}
            label="Where the image goes"
            value={target}
            onChange={setChosenTarget}
          />
          <FileButton
            primary
            label={uploading ? "Uploading…" : "Choose image"}
            name="Choose image to upload"
            disabled={uploading !== null || target === ""}
            onFile={(file) => void upload(file, target, null)}
          />
          <p role="alert" className="text-sm text-red-700 empty:hidden">
            {error ? `${error} The TV and your other changes are not affected.` : ""}
          </p>
        </div>
      </Panel>

      <Panel
        title="Images on this TV"
        hint="Areas without an uploaded image use the website photos."
      >
        {config.media.length === 0 ? (
          <p className="text-sm text-neutral-700">No uploaded images yet.</p>
        ) : (
          <ul className="space-y-3">
            {config.media.map((media) => {
              const url = photos.media[media.publicId];
              const visible = url && (showing.has(url.src) || showing.has(url.still));
              return (
                <li key={media.publicId} className="rounded-lg border border-neutral-200 p-3">
                  <div className="flex items-center gap-3">
                    {url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={config.animate ? url.src : url.still}
                        alt=""
                        className="h-14 w-20 shrink-0 rounded-md bg-neutral-100 object-cover"
                      />
                    ) : null}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-neutral-900">
                        {media.label || "Image"}
                      </p>
                      <p className="text-xs text-neutral-600">
                        {media.format.toUpperCase()} · {media.animated ? "Moving" : "Still"} ·{" "}
                        {visible ? "On the board" : "Not showing: its area is full or hidden"}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="col-span-2">
                      <TargetSelect
                        areas={areas}
                        label={`Where ${media.label} goes`}
                        value={media.target}
                        onChange={(next) =>
                          update({ media: assignTvMedia(config.media, { ...media, target: next }) })
                        }
                      />
                    </div>
                    <select
                      aria-label={`How ${media.label} looks`}
                      value={media.shape}
                      onChange={(event) =>
                        update({
                          media: config.media.map((entry) =>
                            entry.publicId === media.publicId
                              ? { ...entry, shape: event.target.value as TvPhotoShape }
                              : entry,
                          ),
                        })
                      }
                      className="col-span-2 min-h-11 w-full min-w-0 rounded-lg border border-neutral-300 bg-white px-2 text-sm text-neutral-900"
                    >
                      {SHAPES.map(({ value, label }) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <FileButton
                      label="Replace"
                      name={`Replace ${media.label}`}
                      disabled={uploading !== null}
                      onFile={(file) => void upload(file, media.target, media.publicId)}
                    />
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label={`Remove ${media.label}`}
                      onClick={() => remove(media.publicId)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Panel>

      <Panel title="Movement">
        <Toggle
          label="Moving images"
          hint="Off shows the first frame of each GIF and animated WebP."
          checked={config.animate}
          onChange={(animate) => update({ animate })}
        />
        <label className="mt-3 block border-t border-neutral-100 pt-4 text-sm font-medium text-neutral-900">
          <span className="flex justify-between gap-4">
            Time per image <span>{config.photoSeconds} seconds</span>
          </span>
          <input
            type="range"
            min={TV_PHOTO_SECONDS.min}
            max={TV_PHOTO_SECONDS.max}
            value={config.photoSeconds}
            onChange={(event) => update({ photoSeconds: Number(event.target.value) })}
            className="mt-2 h-11 w-full accent-[#FF6B35]"
          />
          <span className="block text-xs font-normal text-neutral-600">
            Used where several images take turns in one area. Up to 3 share a heading.
          </span>
        </label>
      </Panel>
    </div>
  );
}
