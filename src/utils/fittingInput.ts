import type { GarmentAnalysis, GarmentAnchor } from "./garmentAnalysis";
import { normalizeAnchor } from "./garmentAnalysis";

/**
 * Adapter from recognition output to the garment-fitting module input
 * contract (GARMENT_FITTING_PLAN.md, paul's fitting module):
 *   { category, rgbaImage, alphaMask, anchor, dominantColor, landmarks }
 *
 * Landmarks are first-pass estimates derived from the anchor box and the
 * garment category, in percent coordinates of the uploaded image. The
 * fitting module refines them from the alpha-mask contour and lets the
 * user drag-correct them; they are a starting point, not ground truth.
 */

export interface FittingLandmark {
  name: string;
  /** Percent of image width. */
  x: number;
  /** Percent of image height. */
  y: number;
}

export interface FittingInput {
  category: GarmentAnalysis["category"];
  rgbaImage: string | null;
  alphaMask: string | null;
  anchor: GarmentAnchor;
  /** Anchor expanded by 5% margin, clamped to the image, for cropping. */
  cropBox: GarmentAnchor;
  dominantColor: string;
  landmarks: FittingLandmark[];
  /** True when recognition degraded; fitting should use heuristic subject box. */
  degraded: boolean;
}

function point(name: string, anchor: GarmentAnchor, fx: number, fy: number): FittingLandmark {
  return {
    name,
    x: Math.round((anchor.x + anchor.width * fx) * 10) / 10,
    y: Math.round((anchor.y + anchor.height * fy) * 10) / 10,
  };
}

export function deriveLandmarks(
  category: GarmentAnalysis["category"],
  anchor: GarmentAnchor
): FittingLandmark[] {
  switch (category) {
    case "bottom":
      return [
        point("leftWaist", anchor, 0.08, 0.03),
        point("rightWaist", anchor, 0.92, 0.03),
        point("leftHem", anchor, 0.12, 0.97),
        point("rightHem", anchor, 0.88, 0.97),
      ];
    case "dress":
    case "set":
      return [
        point("leftShoulder", anchor, 0.18, 0.04),
        point("rightShoulder", anchor, 0.82, 0.04),
        point("neckCenter", anchor, 0.5, 0.03),
        point("leftWaist", anchor, 0.3, 0.38),
        point("rightWaist", anchor, 0.7, 0.38),
        point("hemCenter", anchor, 0.5, 0.97),
      ];
    case "top":
    case "outerwear":
    default:
      return [
        point("leftShoulder", anchor, 0.15, 0.05),
        point("rightShoulder", anchor, 0.85, 0.05),
        point("neckCenter", anchor, 0.5, 0.04),
        point("leftWaist", anchor, 0.2, 0.92),
        point("rightWaist", anchor, 0.8, 0.92),
        point("hemCenter", anchor, 0.5, 0.97),
      ];
  }
}

/** Expand an anchor by a margin fraction of its size, clamped to 0-100. */
export function expandAnchor(anchor: GarmentAnchor, margin = 0.05): GarmentAnchor {
  const dx = anchor.width * margin;
  const dy = anchor.height * margin;
  const x = Math.max(0, anchor.x - dx);
  const y = Math.max(0, anchor.y - dy);
  return {
    x: Math.round(x * 10) / 10,
    y: Math.round(y * 10) / 10,
    width: Math.round(Math.min(100 - x, anchor.width + dx * 2) * 10) / 10,
    height: Math.round(Math.min(100 - y, anchor.height + dy * 2) * 10) / 10,
  };
}

/**
 * Semantic validation of recognition-provided landmarks (ported 2026-12-25
 * from paul's landmarksFromRecognition guards). Anchor-derived landmarks are
 * only an estimate; real recognition points are better when they are sane,
 * but a swapped/degenerate/mislabeled set must be rejected as a whole so
 * the caller falls back to deriveLandmarks instead of flipping the garment.
 * Percent coordinates; returns the cleaned set or null.
 */
export function validateRecognitionLandmarks(
  category: GarmentAnalysis["category"],
  raw: FittingLandmark[] | null | undefined
): FittingLandmark[] | null {
  if (!raw?.length) return null;
  const byName = new Map<string, FittingLandmark>();
  for (const lm of raw) {
    if (!lm || typeof lm.name !== "string") return null;
    if (!Number.isFinite(lm.x) || !Number.isFinite(lm.y)) return null;
    if (!byName.has(lm.name)) {
      byName.set(lm.name, {
        name: lm.name,
        x: Math.min(100, Math.max(0, lm.x)),
        y: Math.min(100, Math.max(0, lm.y)),
      });
    }
  }
  const isBottom = category === "bottom";
  const shoulderLeft = byName.get(isBottom ? "leftWaist" : "leftShoulder");
  const shoulderRight = byName.get(isBottom ? "rightWaist" : "rightShoulder");
  const waistLeft = byName.get("leftWaist");
  const waistRight = byName.get("rightWaist");
  const leftHem = byName.get("leftHem");
  const rightHem = byName.get("rightHem");
  const hemY =
    byName.get("hemCenter")?.y ??
    (leftHem && rightHem ? (leftHem.y + rightHem.y) / 2 : undefined);
  if (!shoulderLeft || !shoulderRight || !waistLeft || !waistRight || hemY === undefined) {
    return null;
  }
  // Swapped/degenerate left-right pairs are a recognition error.
  if (shoulderRight.x - shoulderLeft.x <= 1) return null;
  if (waistRight.x - waistLeft.x <= 1) return null;
  // Vertical order shoulder -> waist -> hem (bottoms: waistband doubles as
  // the shoulder pair). 2% tolerance absorbs tilted flat-lay jitter.
  const shoulderY = (shoulderLeft.y + shoulderRight.y) / 2;
  const waistY = (waistLeft.y + waistRight.y) / 2;
  if (waistY < shoulderY - 2) return null;
  if (hemY <= Math.max(shoulderY, waistY) + 1) return null;
  return [...byName.values()];
}

export function toFittingInput(
  analysis: GarmentAnalysis,
  images: { rgbaImage?: string | null; alphaMask?: string | null } = {}
): FittingInput | null {
  if (!analysis.isGarment) return null;
  const anchor = normalizeAnchor(analysis.anchor);
  return {
    category: analysis.category,
    rgbaImage: images.rgbaImage ?? null,
    alphaMask: images.alphaMask ?? null,
    anchor,
    cropBox: expandAnchor(anchor, 0.05),
    dominantColor: analysis.hexColor,
    // Degraded recognition points are not trusted over the anchor estimate.
    landmarks:
      (!analysis.degraded &&
        validateRecognitionLandmarks(analysis.category, analysis.landmarks)) ||
      deriveLandmarks(analysis.category, anchor),
    degraded: Boolean(analysis.degraded),
  };
}
