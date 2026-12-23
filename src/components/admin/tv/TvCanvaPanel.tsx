"use client";

import { useState } from "react";

import { TV_CANVA_SIZE } from "@/lib/tv/tv-canva";
import { TV_CANVA_SPIN_SECONDS, type TvConfig } from "@/lib/tv/tv-config";
import type { TvCanvaUrls, TvImage } from "@/lib/tv/tv-media";
import { BUTTON, Choice, FileButton, Panel } from "./controls";
import { uploadErrorText, uploadTvCanva } from "./upload-tv-image";

const SIZE = `${TV_CANVA_SIZE.width} x ${TV_CANVA_SIZE.height}`;

/** Chooses between the live menu and one finished picture on TV 1. */
export default function TvCanvaPanel({
  config,
  onUploaded,
  shown,
  update,
}: {
  config: TvConfig;
  onUploaded: (image: TvImage, urls: TvCanvaUrls) => void;
  /** Whether this server can deliver the chosen picture. */
  shown: boolean;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { boardMode, canvaImage, canvaSpinSeconds } = config;

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      const { image, canva } = await uploadTvCanva(file);
      onUploaded(image, canva);
    } catch (reason) {
      setError(uploadErrorText(reason));
    } finally {
      setUploading(false);
    }
  }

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
              <p className="text-sm font-medium text-neutral-900">Canva picture</p>
              <p className="mt-1 text-sm text-neutral-600">
                JPG, PNG or WebP, exactly {SIZE} pixels and up to 10 MB. If a PNG is too large,
                download it from Canva as a high quality JPG.
              </p>
              {canvaImage?.label ? (
                <p className="mt-2 break-all text-sm text-neutral-900">{canvaImage.label}</p>
              ) : null}
              <div className="mt-2 flex flex-wrap gap-2">
                <FileButton
                  accept="image/jpeg,image/png,image/webp"
                  label={uploading ? "Uploading…" : canvaImage ? "Replace picture" : "Choose picture"}
                  name="Canva picture for TV 1"
                  disabled={uploading}
                  onFile={(file) => void upload(file)}
                />
                {canvaImage ? (
                  <button
                    type="button"
                    className={BUTTON}
                    onClick={() => update({ canvaImage: null })}
                  >
                    Remove picture
                  </button>
                ) : null}
              </div>
              <p role="alert" className="mt-2 text-sm text-red-700 empty:hidden">
                {error ? `${error} The TV and your other changes are not affected.` : ""}
              </p>
            </div>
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
                ? "The Content, Media and Design settings below are for the live menu, which returns if the picture cannot load."
                : canvaImage
                  ? "This server cannot show the picture, so TV 1 keeps the live menu."
                  : "TV 1 keeps the live menu until you choose a picture."}
            </p>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
