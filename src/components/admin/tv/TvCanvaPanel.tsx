"use client";

import { useState } from "react";

import { TV_CANVA_SIZE } from "@/lib/tv/tv-canva";
import {
  TV_CANVA_SPIN_SECONDS,
  TV_CANVA_SWAP_MINUTES,
  type TvConfig,
} from "@/lib/tv/tv-config";
import type { TvCanvaUrls, TvImage } from "@/lib/tv/tv-media";
import { BUTTON, Choice, FileButton, Panel } from "./controls";
import { uploadErrorText, uploadTvCanva } from "./upload-tv-image";

const SIZE = `${TV_CANVA_SIZE.width} x ${TV_CANVA_SIZE.height}`;

type Slot = "canvaImage" | "canvaImage2";

/** One of the two pictures, with its own upload and error. */
function PictureField({
  image,
  name,
  onRemove,
  onUploaded,
}: {
  image: TvImage | null;
  name: string;
  onRemove: () => void;
  onUploaded: (image: TvImage, urls: TvCanvaUrls) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { image: uploaded, canva } = await uploadTvCanva(file);
      onUploaded(uploaded, canva);
    } catch (reason) {
      setError(uploadErrorText(reason));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="rounded-lg border border-neutral-200 p-3">
      <p className="text-sm font-medium text-neutral-900">{name}</p>
      <p className="mt-1 break-all text-sm text-neutral-600">
        {image ? image.label || "Uploaded" : "No picture yet"}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <FileButton
          accept="image/jpeg,image/png,image/webp"
          label={uploading ? "Uploading…" : image ? "Replace picture" : "Choose picture"}
          name={`${name} for TV 1`}
          disabled={uploading}
          onFile={(file) => void upload(file)}
        />
        {image ? (
          <button
            type="button"
            className={BUTTON}
            aria-label={`Remove ${name}`}
            onClick={onRemove}
          >
            Remove
          </button>
        ) : null}
      </div>
      <p role="alert" className="mt-2 text-sm text-red-700 empty:hidden">
        {error ? `${error} The TV and your other changes are not affected.` : ""}
      </p>
    </div>
  );
}

/** Chooses between the live menu and one or two finished pictures on TV 1. */
export default function TvCanvaPanel({
  config,
  onUploaded,
  shown,
  update,
}: {
  config: TvConfig;
  onUploaded: (slot: Slot, image: TvImage, urls: TvCanvaUrls) => void;
  /** Whether this server can deliver the chosen picture. */
  shown: boolean;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const { boardMode, canvaImage, canvaImage2, canvaShow, canvaSpinSeconds, canvaSwapMinutes } =
    config;

  return (
    <div className="mb-4">
      <Panel title="What TV 1 shows">
        <Choice
          legend="Menu"
          name="tv-board-mode"
          className="grid grid-cols-2 gap-2"
          options={[
            { value: "live", label: "Live menu" },
            { value: "canva", label: "Canva menu" },
          ]}
          value={boardMode}
          onChange={(next) => update({ boardMode: next })}
        />
        {boardMode === "canva" ? (
          <div className="mt-5 space-y-4">
            <div>
              <p className="text-sm font-medium text-neutral-900">Canva pictures</p>
              <p className="mt-1 text-sm text-neutral-600">
                JPG, PNG or WebP, exactly {SIZE} pixels and up to 10 MB. If a PNG is too large,
                download it from Canva as a high quality JPG. The 7 plates must be in the same
                places in both pictures.
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <PictureField
                  image={canvaImage}
                  name="Picture 1"
                  onRemove={() => update({ canvaImage: null })}
                  onUploaded={(image, urls) => onUploaded("canvaImage", image, urls)}
                />
                <PictureField
                  image={canvaImage2}
                  name="Picture 2 (optional)"
                  onRemove={() => update({ canvaImage2: null, canvaShow: "first" })}
                  onUploaded={(image, urls) => onUploaded("canvaImage2", image, urls)}
                />
              </div>
            </div>
            {canvaImage && canvaImage2 ? (
              <Choice
                legend="Show on TV 1"
                name="tv-canva-show"
                options={[
                  { value: "first", label: "Picture 1 only" },
                  { value: "second", label: "Picture 2 only" },
                  { value: "both", label: "Take turns" },
                ]}
                value={canvaShow}
                onChange={(next) => update({ canvaShow: next })}
              />
            ) : null}
            {canvaImage && canvaImage2 && canvaShow === "both" ? (
              <Choice
                legend="Change the picture every"
                name="tv-canva-swap"
                className="grid grid-cols-2 gap-2 sm:grid-cols-4"
                options={TV_CANVA_SWAP_MINUTES.map((minutes) => ({
                  value: minutes,
                  label: minutes === 1 ? "1 minute" : `${minutes} minutes`,
                }))}
                value={canvaSwapMinutes}
                onChange={(next) => update({ canvaSwapMinutes: next })}
              />
            ) : null}
            <Choice
              legend="Turn the 7 set breakfast plates"
              name="tv-canva-spin"
              options={TV_CANVA_SPIN_SECONDS.map((seconds) => ({
                value: seconds,
                label: seconds === 0 ? "Off" : `${seconds} seconds`,
              }))}
              value={canvaSpinSeconds}
              onChange={(next) => update({ canvaSpinSeconds: next })}
            />
            <p className="text-sm text-neutral-600">
              {shown
                ? "The Content, Media and Design settings below are for the live menu, which returns if no picture can load."
                : canvaImage || canvaImage2
                  ? "This server cannot show the picture, so TV 1 keeps the live menu."
                  : "TV 1 keeps the live menu until you choose a picture."}
            </p>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
