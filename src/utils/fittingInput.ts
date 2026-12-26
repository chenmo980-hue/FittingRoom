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
    landmarks: deriveLandmarks(analysis.category, anchor),
    degraded: Boolean(analysis.degraded),
  };
}
