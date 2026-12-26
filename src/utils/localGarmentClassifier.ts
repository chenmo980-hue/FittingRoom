/**
 * Local (no-API) garment classification fallback.
 *
 * Root-cause fix for degraded mode: instead of always returning
 * category=top with a default anchor, estimate the foreground subject
 * from pixels (corner-background distance), then derive anchor,
 * dominant color and a shape-based category. This is a heuristic,
 * not recognition: results stay marked degraded and user-adjustable.
 */
import type { GarmentAnchor, GarmentCategoryValue } from "./garmentAnalysis";

export interface LocalGarmentHint {
  category: GarmentCategoryValue;
  anchor: GarmentAnchor;
  hexColor: string;
  foregroundRatio: number;
  confidence: number;
  suspectNonGarment: boolean;
}

function toHex(r: number, g: number, b: number): string {
  const part = (v: number) =>
    Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`.toUpperCase();
}

/** Analyze raw RGBA pixels (e.g. canvas ImageData.data). Pure and testable. */
export function analyzeGarmentPixels(
  data: ArrayLike<number>,
  width: number,
  height: number
): LocalGarmentHint | null {
  if (width < 4 || height < 4 || data.length < width * height * 4) return null;

  const corners = [
    [0, 0],
    [width - 1, 0],
    [0, height - 1],
    [width - 1, height - 1],
  ];
  let bgR = 0, bgG = 0, bgB = 0;
  for (const [x, y] of corners) {
    const i = (y * width + x) * 4;
    bgR += data[i]; bgG += data[i + 1]; bgB += data[i + 2];
  }
  bgR /= 4; bgG /= 4; bgB /= 4;

  const scan = (threshold: number) => {
    let minX = width, minY = height, maxX = -1, maxY = -1;
    let fg = 0, sumR = 0, sumG = 0, sumB = 0;
    const rowFg = new Array<number>(height).fill(0);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i + 3] < 30) continue;
        const dist = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB);
        if (dist <= threshold) continue;
        fg++;
        rowFg[y]++;
        sumR += data[i]; sumG += data[i + 1]; sumB += data[i + 2];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    return { minX, minY, maxX, maxY, fg, sumR, sumG, sumB, rowFg };
  };
  // Calibrated 2026-12-25: low-contrast garments (e.g. light gray on white)
  // fall under the 42 threshold; retry once at 16 before giving up.
  let s = scan(42);
  if (s.fg === 0) s = scan(16);
  const { minX, minY, maxX, maxY, fg, sumR, sumG, sumB, rowFg } = s;
  if (fg === 0 || maxX < 0) return null;

  const foregroundRatio = fg / (width * height);
  const boxW = maxX - minX + 1;
  const boxH = maxY - minY + 1;
  const aspect = boxH / boxW;

  // Width profile: average foreground width in top vs bottom third.
  const third = Math.max(1, Math.floor(boxH / 3));
  const avgRows = (from: number, to: number) => {
    let s = 0;
    for (let y = from; y < to; y++) s += rowFg[y];
    return s / Math.max(1, to - from);
  };
  const topWidth = avgRows(minY, minY + third);
  const bottomWidth = avgRows(maxY - third + 1, maxY + 1);
  const flare = topWidth > 0 ? bottomWidth / topWidth : 1;

  let category: GarmentCategoryValue = "top";
  if (aspect >= 1.2 && aspect < 1.9 && flare >= 1.25) category = "dress";
  else if (aspect >= 1.35) category = "bottom";

  const suspectNonGarment = foregroundRatio < 0.03 || foregroundRatio > 0.92;
  const confidence = suspectNonGarment
    ? 0.2
    : Math.min(0.85, 0.45 + Math.abs(aspect - 1.2) * 0.25);

  return {
    category,
    anchor: {
      x: Math.round((minX / width) * 1000) / 10,
      y: Math.round((minY / height) * 1000) / 10,
      width: Math.round((boxW / width) * 1000) / 10,
      height: Math.round((boxH / height) * 1000) / 10,
    },
    hexColor: toHex(sumR / fg, sumG / fg, sumB / fg),
    foregroundRatio: Math.round(foregroundRatio * 1000) / 1000,
    confidence: Math.round(confidence * 100) / 100,
    suspectNonGarment,
  };
}

/** Browser helper: downscale a data URL and classify its pixels. */
export async function classifyGarmentLocally(
  dataUrl: string
): Promise<LocalGarmentHint | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, 160 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(analyzeGarmentPixels(ctx.getImageData(0, 0, w, h).data, w, h));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}
