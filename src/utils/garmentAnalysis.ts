/**
 * Pure normalization for garment-recognition results.
 *
 * The model is asked for an anchor bounding box, but its JSON is never
 * trusted as-is: enums, colors and the anchor are validated/clamped here,
 * non-garment images are rejected without fabricated fields, and a missing
 * or unusable API key degrades to a manual-mode result instead of a dead end.
 */

export interface GarmentAnchor {
  /** Left edge, percent of image width (0-100). */
  x: number;
  /** Top edge, percent of image height (0-100). */
  y: number;
  /** Width, percent of image width (0-100). */
  width: number;
  /** Height, percent of image height (0-100). */
  height: number;
}

export const DEFAULT_ANCHOR: GarmentAnchor = { x: 15, y: 10, width: 70, height: 80 };

export type GarmentCategoryValue = "top" | "outerwear" | "bottom" | "dress" | "set";
export type FitTypeValue = "slim" | "regular" | "oversized";
export type SeasonValue = "spring" | "summer" | "autumn" | "winter" | "all";
export type SizeValue = "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL";

export interface GarmentLandmark {
  name: string;
  /** Percent of image width (0-100). */
  x: number;
  /** Percent of image height (0-100). */
  y: number;
}

export interface GarmentAnalysis {
  isGarment: boolean;
  rejectReason?: string;
  name: string;
  category: GarmentCategoryValue;
  color: string;
  hexColor: string;
  style: string[];
  fabric: string;
  fitType: FitTypeValue;
  season: SeasonValue;
  recommendedSize: SizeValue;
  stylingTip: string;
  anchor: GarmentAnchor;
  /** Recognition landmarks if the model returned them; semantic validation
   * (required pairs, left/right and vertical order) happens in fittingInput. */
  landmarks?: GarmentLandmark[];
  degraded?: boolean;
  degradedReason?: string;
}

const CATEGORIES: GarmentCategoryValue[] = ["top", "outerwear", "bottom", "dress", "set"];
const FIT_TYPES: FitTypeValue[] = ["slim", "regular", "oversized"];
const SEASONS: SeasonValue[] = ["spring", "summer", "autumn", "winter", "all"];
const SIZES: SizeValue[] = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function finiteNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Validate and clamp an anchor box; fall back to a centered default box. */
export function normalizeAnchor(input: unknown): GarmentAnchor {
  if (!input || typeof input !== "object") return { ...DEFAULT_ANCHOR };
  const raw = input as Record<string, unknown>;
  const x = finiteNumber(raw.x);
  const y = finiteNumber(raw.y);
  const width = finiteNumber(raw.width);
  const height = finiteNumber(raw.height);
  if (x === null || y === null || width === null || height === null) {
    return { ...DEFAULT_ANCHOR };
  }
  const w = clamp(width, 1, 100);
  const h = clamp(height, 1, 100);
  return {
    x: clamp(x, 0, 100 - w),
    y: clamp(y, 0, 100 - h),
    width: w,
    height: h,
  };
}

function pickEnum<T extends string>(value: unknown, allowed: T[], fallback: T): T {
  return typeof value === "string" && (allowed as string[]).includes(value)
    ? (value as T)
    : fallback;
}

function pickString(value: unknown, fallback: string): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

/**
 * Normalize raw model JSON. Non-garment results keep only the rejection
 * reason; garment results get validated enums, color and anchor.
 */
export function normalizeGarmentAnalysis(raw: unknown): GarmentAnalysis {
  const obj: Record<string, unknown> =
    raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};

  if (obj.isGarment === false) {
    return {
      isGarment: false,
      rejectReason: pickString(
        obj.rejectReason,
        "图片主体不是可试穿的服装，请换一张正面、单件、背景干净的衣物照片重试。"
      ),
      name: "",
      category: "top",
      color: "",
      hexColor: "#444448",
      style: [],
      fabric: "",
      fitType: "regular",
      season: "all",
      recommendedSize: "M",
      stylingTip: "",
      anchor: { ...DEFAULT_ANCHOR },
    };
  }

  const hex = pickString(obj.hexColor, "#444448");
  return {
    isGarment: true,
    name: pickString(obj.name, "已上传单品"),
    category: pickEnum(obj.category, CATEGORIES, "top"),
    color: pickString(obj.color, "未知色"),
    hexColor: /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#444448",
    style: Array.isArray(obj.style)
      ? obj.style.filter((s): s is string => typeof s === "string" && s.trim().length > 0).slice(0, 3)
      : ["日常"],
    fabric: pickString(obj.fabric, "常规面料"),
    fitType: pickEnum(obj.fitType, FIT_TYPES, "regular"),
    season: pickEnum(obj.season, SEASONS, "all"),
    recommendedSize: pickEnum(obj.recommendedSize, SIZES, "M"),
    stylingTip: pickString(obj.stylingTip, ""),
    anchor: normalizeAnchor(obj.anchor),
    landmarks: normalizeLandmarks(obj.landmarks),
  };
}

/** Keep only well-formed landmark entries, clamped to the image. */
export function normalizeLandmarks(raw: unknown): GarmentLandmark[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: GarmentLandmark[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const { name, x, y } = entry as Record<string, unknown>;
    const fx = finiteNumber(x);
    const fy = finiteNumber(y);
    if (typeof name !== "string" || !name.trim() || fx === null || fy === null) continue;
    out.push({ name: name.trim(), x: clamp(fx, 0, 100), y: clamp(fy, 0, 100) });
  }
  return out.length ? out : undefined;
}

/**
 * Manual-mode fallback when recognition cannot run (no key, invalid key,
 * quota exhausted). The upload still goes on the model; the user can adjust
 * category/size/position by hand.
 */
export interface LocalHintInput {
  category?: unknown;
  anchor?: unknown;
  hexColor?: unknown;
}

export function degradedGarmentAnalysis(
  reason: string,
  hint?: LocalHintInput | null
): GarmentAnalysis {
  const hex = pickString(hint?.hexColor, "#444448");
  return {
    isGarment: true,
    name: "已上传单品",
    category: pickEnum(hint?.category, CATEGORIES, "top"),
    color: "未知色",
    hexColor: /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : "#444448",
    style: ["日常"],
    fabric: "常规面料",
    fitType: "regular",
    season: "all",
    recommendedSize: "M",
    stylingTip: "",
    anchor: hint?.anchor ? normalizeAnchor(hint.anchor) : { ...DEFAULT_ANCHOR },
    degraded: true,
    degradedReason: reason,
  };
}

/** Parse model output text; returns null when it is not valid JSON. */
export function parseGarmentAnalysisText(text: string): GarmentAnalysis | null {
  try {
    return normalizeGarmentAnalysis(JSON.parse(text));
  } catch {
    return null;
  }
}

/** Clamp model-profile numbers to the product range. */
export function clampModelProfile(profile: {
  heightCm?: unknown;
  weightKg?: unknown;
}): { heightCm: number; weightKg: number } {
  const height = finiteNumber(profile?.heightCm);
  const weight = finiteNumber(profile?.weightKg);
  return {
    heightCm: height === null ? 170 : clamp(height, 140, 200),
    weightKg: weight === null ? 60 : clamp(weight, 35, 150),
  };
}
