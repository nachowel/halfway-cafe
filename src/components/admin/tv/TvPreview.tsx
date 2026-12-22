"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

import TvPlayer from "@/components/tv/TvPlayer";
import styles from "./TvPreview.module.css";

type PlayerProps = ComponentProps<typeof TvPlayer> & { fontClassName: string };

/** Scales a real TV stage to its container. */
export default function TvPreview({
  fontClassName,
  children,
}: {
  fontClassName: string;
  children: ReactNode;
}) {
  return (
    <div
      className={`${styles.frame} ${fontClassName}`}
      role="img"
      aria-label="TV preview"
    >
      <div className={styles.scale}>
        {children}
      </div>
    </div>
  );
}

/** Plays exactly what the TV would, with the real times. */
function TvLivePreview({ fontClassName, ...player }: PlayerProps) {
  return (
    <TvPreview fontClassName={fontClassName}>
      <TvPlayer {...player} />
    </TvPreview>
  );
}

function PreviewDialog({
  label,
  className,
  onClose,
  children,
}: {
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog ref={dialog} className={styles.overlay} onClose={onClose} aria-label={label}>
      <div className={className}>{children}</div>
      <button type="button" className={styles.close} onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}

export function TvPreviewDialog({
  fontClassName,
  onClose,
  children,
}: {
  fontClassName: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <PreviewDialog label="Full screen TV preview" className={styles.enlarged} onClose={onClose}>
      <TvPreview fontClassName={fontClassName}>{children}</TvPreview>
    </PreviewDialog>
  );
}

/** All TVs side by side, sized like the real screens. */
export function TvWallDialog({
  screens,
  onClose,
}: {
  screens: { id: string; inches: number; preview: PlayerProps }[];
  onClose: () => void;
}) {
  return (
    <PreviewDialog
      label="All three TVs"
      className={`${styles.enlarged} ${styles.wall}`}
      onClose={onClose}
    >
      {screens.map(({ id, inches, preview }) => (
        <figure key={id}>
          <TvLivePreview {...preview} />
          <figcaption>
            TV {id} · {inches} inch
          </figcaption>
        </figure>
      ))}
    </PreviewDialog>
  );
}
