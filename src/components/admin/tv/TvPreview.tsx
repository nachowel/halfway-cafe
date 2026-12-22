"use client";

import { useEffect, useRef, type ComponentProps, type ReactNode } from "react";

import TvStage from "@/components/tv/TvStage";
import styles from "./TvPreview.module.css";

type PreviewProps = ComponentProps<typeof TvStage> & { fontClassName: string };

/** The real TV stage, scaled to its container. */
export default function TvPreview({ fontClassName, ...stage }: PreviewProps) {
  return (
    <div
      className={`${styles.frame} ${fontClassName}`}
      role="img"
      aria-label="TV preview"
    >
      <div className={styles.scale}>
        <TvStage {...stage} />
      </div>
    </div>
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

export function TvPreviewDialog({ onClose, ...props }: PreviewProps & { onClose: () => void }) {
  return (
    <PreviewDialog label="Full screen TV preview" className={styles.enlarged} onClose={onClose}>
      <TvPreview {...props} />
    </PreviewDialog>
  );
}

/** All TVs side by side, sized like the real screens. */
export function TvWallDialog({
  screens,
  onClose,
}: {
  screens: { id: string; inches: number; preview: PreviewProps }[];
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
          <TvPreview {...preview} />
          <figcaption>
            TV {id} · {inches} inch
          </figcaption>
        </figure>
      ))}
    </PreviewDialog>
  );
}
