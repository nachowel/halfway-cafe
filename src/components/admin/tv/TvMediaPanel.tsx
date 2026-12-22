"use client";

import { ImagePlus } from "lucide-react";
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
} from "@/lib/tv/tv-media";
import { Panel, Toggle } from "./controls";
import { TvUploadError, uploadTvImage } from "./upload-tv-image";

const ACCEPT = "image/gif,image/webp,image/jpeg,image/png";
const BUTTON =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-neutral-300 px-3 text-sm font-semibold text-neutral-800";

function FileButton({
  label,
  name,
  disabled,
  primary = false,
  onFile,
}: {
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
        accept={ACCEPT}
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

export default function TvMediaPanel({
  board,
  categories,
  config,
  mediaUrls,
  onUploaded,
  update,
}: {
  board: TvBoard | null;
  categories: QrMenuCategory[];
  config: TvConfig;
  mediaUrls: Record<string, TvMediaUrl>;
  /** Adds the image to the draft of the TV that was open when the upload began. */
  onUploaded: (media: TvMedia, url: TvMediaUrl, replacedId: string | null) => void;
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
      const { media, url } = await uploadTvImage(file, uploadTarget);
      onUploaded(media, url, replacedId);
    } catch (reason) {
      setError(
        reason instanceof TvUploadError
          ? reason.message
          : "The image could not be uploaded. Check your connection and that you are still signed in.",
      );
    } finally {
      setUploading(null);
    }
  }

  return (
    <div className="space-y-4">
      {withoutPhoto.length > 0 ? (
        <p className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-neutral-900">
          Cards without a photo: <strong>{withoutPhoto.map((card) => card.name).join(", ")}</strong>.
          The website has none, or uses one that belongs to another card. Add it below.
        </p>
      ) : null}
      <Panel
        title="Add an image"
        hint="For moving images choose animated WebP: it is sharper and much smaller than a GIF. GIF, JPG and PNG work too. Up to 10 MB, about 960 × 540."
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
              const url = mediaUrls[media.publicId];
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
                      onClick={() =>
                        update({
                          media: config.media.filter(
                            ({ publicId }) => publicId !== media.publicId,
                          ),
                        })
                      }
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
