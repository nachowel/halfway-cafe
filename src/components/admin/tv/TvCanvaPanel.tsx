"use client";

import { useState } from "react";

import { TV_CANVA_SIZE } from "@/lib/tv/tv-canva";
import {
  TV_CANVA_SPIN_SECONDS,
  TV_CANVA_SWAP_MINUTES,
  type TvConfig,
  type TvScreenId,
} from "@/lib/tv/tv-config";
import type { TvCanvaUrls, TvImage, TvVideo } from "@/lib/tv/tv-media";
import { BUTTON, Choice, FileButton, Panel } from "./controls";
import { uploadErrorText, uploadTvCanva, uploadTvCanvaVideo } from "./upload-tv-image";

const SIZE = `${TV_CANVA_SIZE.width} x ${TV_CANVA_SIZE.height}`;

const PICTURE_TYPES = "image/jpeg,image/png,image/webp";

type Slot = "canvaImage" | "canvaImage2";

/** One picture or video, with its own upload and error. */
function UploadField({
  accept,
  current,
  kind,
  name,
  onRemove,
  screen,
  send,
}: {
  accept: string;
  current: { label: string } | null;
  kind: "picture" | "video";
  name: string;
  onRemove: () => void;
  screen: TvScreenId;
  /** Uploads the file and puts it in the draft. */
  send: (file: File) => Promise<void>;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setUploading(true);
    setError(null);
    try {
      await send(file);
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
        {current ? current.label || "Uploaded" : `No ${kind} yet`}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        <FileButton
          accept={accept}
          label={uploading ? "Uploading…" : `${current ? "Replace" : "Choose"} ${kind}`}
          name={`${name} for TV ${screen}`}
          disabled={uploading}
          onFile={(file) => void upload(file)}
        />
        {current ? (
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

/** Chooses between the live menu and a finished one on this TV. */
export default function TvCanvaPanel({
  config,
  onUploaded,
  onVideo,
  screen,
  shown,
  update,
}: {
  config: TvConfig;
  onUploaded: (slot: Slot, image: TvImage, urls: TvCanvaUrls) => void;
  onVideo: (video: TvVideo, url: string) => void;
  screen: TvScreenId;
  /** Whether this server can deliver the chosen picture. */
  shown: boolean;
  update: (changes: Partial<TvConfig>) => void;
}) {
  const { canvaVideo } = config;
  const { boardMode, canvaImage, canvaImage2, canvaShow, canvaSpinSeconds, canvaSwapMinutes } =
    config;
  const hasPlates = screen === "1";
  const sendTo = (slot: Slot) => async (file: File) => {
    const { image, canva } = await uploadTvCanva(file);
    onUploaded(slot, image, hasPlates ? canva : { ...canva, plates: [] });
  };

  return (
    <div className="mb-4">
      <Panel title={`What TV ${screen} shows`}>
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
                download it from Canva as a high quality JPG.
                {hasPlates ? " The 7 plates must be in the same places in both pictures." : ""}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <UploadField
                  accept={PICTURE_TYPES}
                  current={canvaImage}
                  kind="picture"
                  name="Picture 1"
                  onRemove={() => update({ canvaImage: null })}
                  screen={screen}
                  send={sendTo("canvaImage")}
                />
                <UploadField
                  accept={PICTURE_TYPES}
                  current={canvaImage2}
                  kind="picture"
                  name="Picture 2 (optional)"
                  onRemove={() => update({ canvaImage2: null, canvaShow: "first" })}
                  screen={screen}
                  send={sendTo("canvaImage2")}
                />
              </div>
            </div>
            {hasPlates ? null : (
              <div>
                <p className="text-sm font-medium text-neutral-900">Moving menu</p>
                <p className="mt-1 mb-3 text-sm text-neutral-600">
                  For a design with a moving part, download the same page from Canva as an MP4 too
                  (up to 60 MB). It repeats without sound in place of the pictures. Keep Picture 1:
                  the TV shows it until the video plays.
                </p>
                <UploadField
                  accept="video/mp4"
                  current={canvaVideo}
                  kind="video"
                  name="Video (optional)"
                  onRemove={() => update({ canvaVideo: null })}
                  screen={screen}
                  send={async (file) => {
                    const { video, url } = await uploadTvCanvaVideo(file);
                    onVideo(video, url);
                  }}
                />
              </div>
            )}
            {canvaImage && canvaImage2 ? (
              <Choice
                legend={`Show on TV ${screen}`}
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
            {hasPlates ? (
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
            ) : null}
            <p className="text-sm text-neutral-600">
              {shown
                ? "The Content, Media and Design settings below are for the live menu, which returns if no picture can load."
                : canvaImage || canvaImage2
                  ? `This server cannot show the picture, so TV ${screen} keeps the live menu.`
                  : `TV ${screen} keeps the live menu until you choose a picture.`}
            </p>
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
