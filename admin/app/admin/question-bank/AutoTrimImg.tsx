"use client";

import React, { useEffect, useState } from "react";

const trimCache = new Map<string, string>();

function trimWhiteBorders(src: string): Promise<string> {
  if (!src) return Promise.resolve(src);
  const cached = trimCache.get(src);
  if (cached) return Promise.resolve(cached);

  // Skip trimming SVGs since they are vector and already tightly bounded
  if (src.startsWith("data:image/svg+xml") || src.toLowerCase().endsWith(".svg")) {
    return Promise.resolve(src);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || img.width;
        const h = img.naturalHeight || img.height;
        if (!w || !h) {
          resolve(src);
          return;
        }

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) {
          resolve(src);
          return;
        }

        ctx.drawImage(img, 0, 0);
        const { data } = ctx.getImageData(0, 0, w, h);

        let minX = w;
        let minY = h;
        let maxX = -1;
        let maxY = -1;

        for (let y = 0; y < h; y++) {
          const rowOffset = y * w * 4;
          for (let x = 0; x < w; x++) {
            const idx = rowOffset + x * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const a = data[idx + 3];
            // Non-white, non-transparent pixel
            if (a > 12 && (r < 245 || g < 245 || b < 245)) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        if (maxX < minX || maxY < minY) {
          resolve(src);
          return;
        }

        const contentW = maxX - minX + 1;
        const contentH = maxY - minY + 1;

        // Only crop if at least 8% of width or height is empty border
        if (contentW > w * 0.92 && contentH > h * 0.92) {
          trimCache.set(src, src);
          resolve(src);
          return;
        }

        const pad = Math.max(4, Math.round(Math.max(contentW, contentH) * 0.025));
        const sx = Math.max(0, minX - pad);
        const sy = Math.max(0, minY - pad);
        const sw = Math.min(w - sx, contentW + pad * 2);
        const sh = Math.min(h - sy, contentH + pad * 2);

        const outCanvas = document.createElement("canvas");
        outCanvas.width = sw;
        outCanvas.height = sh;
        const outCtx = outCanvas.getContext("2d");
        if (!outCtx) {
          resolve(src);
          return;
        }
        outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

        const trimmedUrl = outCanvas.toDataURL("image/png");
        trimCache.set(src, trimmedUrl);
        resolve(trimmedUrl);
      } catch {
        resolve(src);
      }
    };
    img.onerror = () => resolve(src);
    img.src = src;
  });
}

interface AutoTrimImgProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
}

export default function AutoTrimImg({ src, alt, ...rest }: AutoTrimImgProps) {
  const [trimmedSrc, setTrimmedSrc] = useState<string>(() => trimCache.get(src) || src);

  useEffect(() => {
    let active = true;
    const cached = trimCache.get(src);
    if (cached) {
      setTrimmedSrc(cached);
      return;
    }
    setTrimmedSrc(src);
    trimWhiteBorders(src).then((res) => {
      if (active) setTrimmedSrc(res);
    });
    return () => {
      active = false;
    };
  }, [src]);

  // eslint-disable-next-line @next/next/no-img-element
  return <img src={trimmedSrc} alt={alt || ""} {...rest} />;
}
