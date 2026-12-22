"use client";

import { useEffect, useState } from "react";

import styles from "./TvStage.module.css";

const PHOTO_SECONDS = 9;

/**
 * The only moving part of the board. Photos, GIFs or animated WebPs cross-fade
 * inside a fixed, clipped frame, so nothing around them can shift. Keeping the
 * timer here also means a change never re-renders the menu text.
 */
export default function TvPhotoSlot({ photos, order }: { photos: string[]; order: number }) {
  const [index, setIndex] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const playable = photos.filter((photo) => !failed.includes(photo));
  const count = playable.length;

  useEffect(() => {
    if (count < 2) return;
    let id = setTimeout(function next() {
      setIndex((current) => current + 1);
      id = setTimeout(next, PHOTO_SECONDS * 1000);
      // Frames change one after another, not all at once.
    }, (PHOTO_SECONDS + order * 2.5) * 1000);
    return () => clearTimeout(id);
  }, [count, order]);

  return (
    <div className={styles.photo} data-tv-photo>
      {playable.map((photo, position) => (
        // Signed Cloudinary URLs are delivered directly, not through next/image.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={photo}
          src={photo}
          alt=""
          data-active={position === index % count}
          style={{ animationDelay: `${-7 * (order + position)}s` }}
          onError={() => setFailed((current) => [...current, photo])}
        />
      ))}
    </div>
  );
}
