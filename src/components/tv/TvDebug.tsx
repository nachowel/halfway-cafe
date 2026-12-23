"use client";

import { useEffect, useState } from "react";

function measure() {
  const { innerWidth, innerHeight, devicePixelRatio, screen } = window;
  const width = Math.round(innerWidth * devicePixelRatio);
  const height = Math.round(innerHeight * devicePixelRatio);
  return {
    rows: [
      ["Page", `${innerWidth} x ${innerHeight}`],
      ["Screen", `${screen.width} x ${screen.height}`],
      ["devicePixelRatio", String(Number(devicePixelRatio.toFixed(3)))],
      ["Pixels drawn", `${width} x ${height}`],
    ],
    is4K: width >= 3840,
  };
}

/** Shows how sharply this TV draws, only on /tv/<n>?debug=1. */
export default function TvDebug() {
  const [size, setSize] = useState<ReturnType<typeof measure> | null>(null);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("debug") !== "1") return;
    const update = () => setSize(measure());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  if (!size) return null;
  return (
    <div
      data-tv-debug
      style={{
        position: "fixed",
        left: "2vw",
        bottom: "2vw",
        zIndex: 10,
        padding: "1vw 1.4vw",
        borderRadius: "0.6vw",
        background: "rgba(0, 0, 0, 0.88)",
        color: "#fff",
        font: "600 1.5vw/1.5 monospace",
      }}
    >
      {size.rows.map(([label, value]) => (
        <div key={label}>
          {label}: {value}
        </div>
      ))}
      <div style={{ color: size.is4K ? "#6ee7a0" : "#ffcf5c" }}>
        {size.is4K ? "4K: yes" : "4K: no"}
      </div>
    </div>
  );
}
