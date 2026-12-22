"use client";

import { useEffect, useRef, type ComponentProps } from "react";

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

export function TvPreviewDialog({ onClose, ...props }: PreviewProps & { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={styles.overlay}
      onClose={onClose}
      aria-label="Full screen TV preview"
    >
      <div className={styles.enlarged}>
        <TvPreview {...props} />
      </div>
      <button type="button" className={styles.close} onClick={onClose}>
        Close
      </button>
    </dialog>
  );
}
