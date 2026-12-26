export type Gender = "female" | "male";
export type BodyType = "slim" | "regular" | "muscular";
export type ModelPersona = "A" | "B";
export type PoseId =
  | "stand"
  | "pocket"
  | "side_look"
  | "stride"
  | "hand_hip"
  | "cross_arm";

export type GarmentCategory = "top" | "outerwear" | "bottom" | "dress" | "set";
export type FitType = "slim" | "regular" | "oversized";
export type Season = "spring" | "summer" | "autumn" | "winter" | "all";
export type ClothingSize = "XS" | "S" | "M" | "L" | "XL" | "XXL" | "3XL";

export interface BodyMetrics {
  heightCm: number;
  weightKg: number;
  shoulderCm: number;
  waistCm: number;
}

export interface ModelSpec {
  id: string;
  gender: Gender;
  bodyType: BodyType;
  bodyTypeLabel: string;
  imageUrl: string;
  defaultMetrics: BodyMetrics;
  description: string;
  /** Y% anchor of shoulder line inside the model frame */
  shoulderTopPct: number;
  /** Y% anchor of waist line inside the model frame */
  waistTopPct: number;
  /** Normalized torso width % of image width */
  torsoWidthPct: number;
  /** Normalized hip/leg width % of image width */
  hipWidthPct: number;
  /** Bottom inset padding to align feet evenly on the turntable plane */
  footOffsetPx: number;
}

export interface PersonaSpec {
  id: ModelPersona;
  gender: Gender;
  name: string;
  tag: string;
  filterCss: string;
  rimTint: string;
}

export interface PoseSpec {
  id: PoseId;
  label: string;
  shortDesc: string;
  yawOffsetDeg: number;
  tiltDeg: number;
  scale: number;
  translateX: number;
  translateY: number;
  shadowSkewDeg: number;
  shadowScaleX: number;
  keyLightX: number;
}

export interface GarmentAdjustment {
  offsetX: number;
  offsetY: number;
  scale: number;
  widthScale: number;
  opacity: number;
}

export interface GarmentItem {
  id: string;
  name: string;
  category: GarmentCategory;
  color: string;
  hexColor: string;
  style: string[];
  fabric: string;
  fitType: FitType;
  season: Season;
  recommendedSize?: ClothingSize;
  stylingTip?: string;
  source: "sample" | "upload";
  sampleKey?:
    | "white_shirt"
    | "charcoal_blazer"
    | "denim_jeans"
    | "oat_knit"
    | "black_dress"
    | "khaki_trench"
    | "sage_tee"
    | "slate_trousers";
  imageDataUrl?: string;
  rawImageDataUrl?: string;
  transparentBgApplied?: boolean;
  adjustment: GarmentAdjustment;
  isAiRecognized?: boolean;
  /** Garment bounding box in the uploaded photo, percent coords (paul/charles contract). */
  anchor?: GarmentAnchor;
  /** True when recognition degraded to manual mode (e.g. no API key). */
  degraded?: boolean;
  degradedReason?: string;
}

export interface GarmentAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BodyTransform {
  scaleX: number;
  scaleY: number;
  shoulderRatio: number;
  waistRatio: number;
  bmi: number;
  bmiLabel: string;
  frameLabel: string;
}

export interface SavedLook {
  id: string;
  title: string;
  createdAt: string;
  gender: Gender;
  persona: ModelPersona;
  bodyType: BodyType;
  metrics: BodyMetrics;
  poseId: PoseId;
  angleDeg: number;
  garments: GarmentItem[];
  /** Pinned looks sort first and survive cap eviction before unpinned ones. */
  pinned?: boolean;
}

export const DEFAULT_ADJUSTMENT: GarmentAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  widthScale: 1,
  opacity: 0.96,
};

/**
 * Single source of truth for fine-tune ranges. The ControlPanel
 * sliders, the App-level patch clamp and persisted-data sanitizing
 * all read these bounds, so the three can never drift apart (the
 * opacity bound previously existed only in the sanitizer, with no
 * slider able to reach it).
 */
export const GARMENT_ADJUSTMENT_LIMITS: Record<
  keyof GarmentAdjustment,
  { min: number; max: number }
> = {
  offsetX: { min: -15, max: 15 },
  offsetY: { min: -15, max: 20 },
  scale: { min: 0.65, max: 1.45 },
  widthScale: { min: 0.75, max: 1.35 },
  // Floor stays well above 0: a fully transparent garment would look
  // like it vanished while still occupying its layer slot.
  opacity: { min: 0.2, max: 1 },
};

/**
 * Single source of truth for body-metric ranges, same reasoning as
 * GARMENT_ADJUSTMENT_LIMITS: the ControlPanel sliders, the numeric
 * inputs beside them and persisted-data sanitizing all read these
 * bounds (the ranges previously lived as literals in three places).
 */
export const BODY_METRIC_LIMITS: Record<
  keyof BodyMetrics,
  { min: number; max: number; step: number }
> = {
  heightCm: { min: 155, max: 195, step: 1 },
  weightKg: { min: 42, max: 105, step: 1 },
  shoulderCm: { min: 35, max: 56, step: 0.5 },
  waistCm: { min: 56, max: 104, step: 1 },
};

/**
 * Parse a typed body-metric value (the sliders alone make hitting an
 * exact height/weight fiddly on a phone). Out-of-range values clamp
 * to the slider bounds and snap to the slider step; empty or
 * non-numeric input keeps the current value instead of jumping the
 * model to a bound mid-edit.
 */
export function parseBodyMetricInput(
  key: keyof BodyMetrics,
  raw: string,
  fallback: number
): number {
  const parsed = Number(raw.trim());
  if (raw.trim() === "" || !Number.isFinite(parsed)) return fallback;
  const { min, max, step } = BODY_METRIC_LIMITS[key];
  const snapped = Math.round(parsed / step) * step;
  // 0.5-step shoulder values can carry float dust (e.g. 40.50000001);
  // round to 2dp so display and storage stay clean.
  return Math.round(Math.min(max, Math.max(min, snapped)) * 100) / 100;
}

export const PERSONAS: PersonaSpec[] = [
  {
    id: "A",
    gender: "female",
    name: "林知夏",
    tag: "清冷极简 · 棚拍冷光",
    filterCss: "contrast(1.02) saturate(0.96)",
    rimTint: "rgba(220, 224, 230, 0.28)",
  },
  {
    id: "B",
    gender: "female",
    name: "苏晚晴",
    tag: "暖调摩登 · 杂志柔光",
    filterCss: "contrast(1.04) saturate(1.08) sepia(0.06)",
    rimTint: "rgba(232, 214, 192, 0.34)",
  },
  {
    id: "A",
    gender: "male",
    name: "陈屿白",
    tag: "清爽廓形 · 棚拍自然光",
    filterCss: "contrast(1.02) saturate(0.96)",
    rimTint: "rgba(218, 224, 230, 0.28)",
  },
  {
    id: "B",
    gender: "male",
    name: "周砚深",
    tag: "都市质感 · 胶片暖影",
    filterCss: "contrast(1.06) saturate(1.05) sepia(0.07)",
    rimTint: "rgba(225, 206, 184, 0.34)",
  },
];

export const MODELS: ModelSpec[] = [
  {
    id: "female-slim",
    gender: "female",
    bodyType: "slim",
    bodyTypeLabel: "偏瘦",
    imageUrl: "/src/assets/images/model_female_slim_1798090337205.jpg",
    defaultMetrics: { heightCm: 168, weightKg: 47, shoulderCm: 38, waistCm: 60 },
    description: "纤细高挑比例，适合修身与叠穿廓形展示。",
    shoulderTopPct: 24.5,
    waistTopPct: 43.5,
    torsoWidthPct: 22.5,
    hipWidthPct: 23.0,
    footOffsetPx: 0,
  },
  {
    id: "female-regular",
    gender: "female",
    bodyType: "regular",
    bodyTypeLabel: "强壮",
    imageUrl: "/src/assets/images/model_female_regular_1798090333614.jpg",
    defaultMetrics: { heightCm: 168, weightKg: 55, shoulderCm: 40, waistCm: 67 },
    description: "匀称健康体态，最贴近日常大众穿搭参考。",
    shoulderTopPct: 21.5,
    waistTopPct: 42.5,
    torsoWidthPct: 25.5,
    hipWidthPct: 25.5,
    footOffsetPx: 2,
  },
  {
    id: "female-muscular",
    gender: "female",
    bodyType: "muscular",
    bodyTypeLabel: "偏胖",
    imageUrl: "/src/assets/images/model_female_curvy_1798090336771.jpg",
    defaultMetrics: { heightCm: 169, weightKg: 66, shoulderCm: 42.5, waistCm: 74 },
    description: "健美饱满曲线，立体呈现挺括剪裁与包容度。",
    shoulderTopPct: 20.5,
    waistTopPct: 42.0,
    torsoWidthPct: 28.5,
    hipWidthPct: 29.0,
    footOffsetPx: 2,
  },
  {
    id: "male-slim",
    gender: "male",
    bodyType: "slim",
    bodyTypeLabel: "偏瘦",
    imageUrl: "/src/assets/images/model_male_slim_1798090337065.jpg",
    defaultMetrics: { heightCm: 180, weightKg: 63, shoulderCm: 44, waistCm: 73 },
    description: "修长清瘦身形，适配日系简约与宽松落肩单品。",
    shoulderTopPct: 19.5,
    waistTopPct: 43.0,
    torsoWidthPct: 27.5,
    hipWidthPct: 25.0,
    footOffsetPx: 2,
  },
  {
    id: "male-regular",
    gender: "male",
    bodyType: "regular",
    bodyTypeLabel: "强壮",
    imageUrl: "/src/assets/images/model_male_regular_1798090336880.jpg",
    defaultMetrics: { heightCm: 180, weightKg: 73, shoulderCm: 47, waistCm: 80 },
    description: "黄金标准肩腰比，兼顾正装剪裁与休闲卫衣。",
    shoulderTopPct: 20.0,
    waistTopPct: 43.5,
    torsoWidthPct: 29.5,
    hipWidthPct: 26.5,
    footOffsetPx: 2,
  },
  {
    id: "male-muscular",
    gender: "male",
    bodyType: "muscular",
    bodyTypeLabel: "偏胖",
    imageUrl: "/src/assets/images/model_male_muscular_1798090337966.jpg",
    defaultMetrics: { heightCm: 182, weightKg: 86, shoulderCm: 51, waistCm: 84 },
    description: "宽肩厚实肌肉线条，直观检验肩袖围度与弹性。",
    shoulderTopPct: 20.0,
    waistTopPct: 43.0,
    torsoWidthPct: 33.5,
    hipWidthPct: 28.5,
    footOffsetPx: 2,
  },
];

export const POSES: PoseSpec[] = [
  {
    id: "stand",
    label: "自然站姿",
    shortDesc: "全身正面基准视图",
    yawOffsetDeg: 0,
    tiltDeg: 0,
    scale: 1,
    translateX: 0,
    translateY: 0,
    shadowSkewDeg: 0,
    shadowScaleX: 1,
    keyLightX: 50,
  },
  {
    id: "pocket",
    label: "插兜冷峻",
    shortDesc: "微侧重心 · 都市画报",
    yawOffsetDeg: -14,
    tiltDeg: -1.4,
    scale: 1.03,
    translateX: -6,
    translateY: 0,
    shadowSkewDeg: -10,
    shadowScaleX: 0.96,
    keyLightX: 38,
  },
  {
    id: "side_look",
    label: "侧身回眸",
    shortDesc: "立体侧面 · 肩线轮廓",
    yawOffsetDeg: 32,
    tiltDeg: 1.6,
    scale: 1.02,
    translateX: 8,
    translateY: -2,
    shadowSkewDeg: 16,
    shadowScaleX: 0.88,
    keyLightX: 66,
  },
  {
    id: "stride",
    label: "迈步动态",
    shortDesc: "抓拍步态 · 飘逸垂感",
    yawOffsetDeg: -22,
    tiltDeg: 2.2,
    scale: 1.06,
    translateX: -10,
    translateY: -6,
    shadowSkewDeg: -18,
    shadowScaleX: 1.12,
    keyLightX: 42,
  },
  {
    id: "hand_hip",
    label: "叉腰展示",
    shortDesc: "强化腰线 · 高挑比例",
    yawOffsetDeg: 16,
    tiltDeg: -2.0,
    scale: 1.04,
    translateX: 4,
    translateY: -2,
    shadowSkewDeg: 8,
    shadowScaleX: 1.05,
    keyLightX: 60,
  },
  {
    id: "cross_arm",
    label: "抱臂定格",
    shortDesc: "近景焦点 · 上装质感",
    yawOffsetDeg: -8,
    tiltDeg: 0.8,
    scale: 1.14,
    translateX: 0,
    translateY: 30,
    shadowSkewDeg: -6,
    shadowScaleX: 1.02,
    keyLightX: 46,
  },
];

export const SAMPLE_GARMENTS: GarmentItem[] = [
  {
    id: "sample-white-shirt",
    name: "极简府绸白衬衫",
    category: "top",
    color: "象牙白",
    hexColor: "#F3F1EC",
    style: ["极简", "通勤", "百搭"],
    fabric: "高支纯棉府绸",
    fitType: "regular",
    season: "all",
    stylingTip: "搭配深色直筒裤，利落凸显肩腰比例。",
    source: "sample",
    sampleKey: "white_shirt",
    adjustment: { ...DEFAULT_ADJUSTMENT },
  },
  {
    id: "sample-charcoal-blazer",
    name: "炭灰廓形西装外套",
    category: "outerwear",
    color: "炭灰",
    hexColor: "#3A3B3F",
    style: ["都市", "质感", "廓形"],
    fabric: "精纺羊毛混纺",
    fitType: "oversized",
    season: "autumn",
    stylingTip: "内搭浅色打底，层次对比清晰高级。",
    source: "sample",
    sampleKey: "charcoal_blazer",
    adjustment: { ...DEFAULT_ADJUSTMENT, scale: 1.04, widthScale: 1.06 },
  },
  {
    id: "sample-oat-knit",
    name: "燕麦色圆领针织衫",
    category: "top",
    color: "燕麦米",
    hexColor: "#D6CAB8",
    style: ["温柔", "日系", "简约"],
    fabric: "美利奴羊毛混纺",
    fitType: "regular",
    season: "autumn",
    stylingTip: "同色系叠穿或配牛仔裤，清爽柔和。",
    source: "sample",
    sampleKey: "oat_knit",
    adjustment: { ...DEFAULT_ADJUSTMENT },
  },
  {
    id: "sample-sage-tee",
    name: "鼠尾草绿重磅T恤",
    category: "top",
    color: "鼠尾草绿",
    hexColor: "#7E8B7A",
    style: ["休闲", "干净", "少年感"],
    fabric: "260g精梳纯棉",
    fitType: "oversized",
    season: "summer",
    stylingTip: "落肩版型包容肩臂线条，日常耐穿。",
    source: "sample",
    sampleKey: "sage_tee",
    adjustment: { ...DEFAULT_ADJUSTMENT, widthScale: 1.04 },
  },
  {
    id: "sample-denim-jeans",
    name: "浅蓝直筒牛仔裤",
    category: "bottom",
    color: "水洗浅蓝",
    hexColor: "#7A94B0",
    style: ["休闲", "复古", "百搭"],
    fabric: "12oz纯棉丹宁",
    fitType: "regular",
    season: "all",
    stylingTip: "直筒裤型顺直修饰腿型，拉长视觉比例。",
    source: "sample",
    sampleKey: "denim_jeans",
    adjustment: { ...DEFAULT_ADJUSTMENT },
  },
  {
    id: "sample-slate-trousers",
    name: "深石板垂感西裤",
    category: "bottom",
    color: "深石板灰",
    hexColor: "#2C2E33",
    style: ["通勤", "显瘦", "极简"],
    fabric: "抗皱垂感混纺",
    fitType: "slim",
    season: "all",
    stylingTip: "利落九分裤脚搭配白鞋，重心轻盈。",
    source: "sample",
    sampleKey: "slate_trousers",
    adjustment: { ...DEFAULT_ADJUSTMENT },
  },
  {
    id: "sample-black-dress",
    name: "黑色修身无袖连衣裙",
    category: "dress",
    color: "曜石黑",
    hexColor: "#202024",
    style: ["优雅", "极简", "修身"],
    fabric: "高弹针织莫代尔",
    fitType: "slim",
    season: "summer",
    stylingTip: "单穿简洁大气，外搭风衣更具轮廓感。",
    source: "sample",
    sampleKey: "black_dress",
    adjustment: { ...DEFAULT_ADJUSTMENT },
  },
  {
    id: "sample-khaki-trench",
    name: "卡其双排扣长风衣",
    category: "outerwear",
    color: "暖卡其",
    hexColor: "#B79B78",
    style: ["经典", "大气", "通勤"],
    fabric: "防风斜纹棉布",
    fitType: "oversized",
    season: "spring",
    stylingTip: "敞穿更显行走垂感，适合中长身材比例。",
    source: "sample",
    sampleKey: "khaki_trench",
    adjustment: { ...DEFAULT_ADJUSTMENT, scale: 1.06, widthScale: 1.08 },
  },
];

export const CATEGORY_LABELS: Record<GarmentCategory, string> = {
  top: "上装",
  outerwear: "外套",
  bottom: "下装",
  dress: "连衣裙",
  set: "套装",
};

export const FIT_LABELS: Record<FitType, string> = {
  slim: "修身",
  regular: "标准",
  oversized: "宽松",
};

export const SEASON_LABELS: Record<Season, string> = {
  spring: "春季",
  summer: "夏季",
  autumn: "秋季",
  winter: "冬季",
  all: "四季",
};

export function getModelSpec(gender: Gender, bodyType: BodyType): ModelSpec {
  return (
    MODELS.find((m) => m.gender === gender && m.bodyType === bodyType) ??
    MODELS[1]
  );
}

export function getPersonaSpec(gender: Gender, persona: ModelPersona): PersonaSpec {
  return (
    PERSONAS.find((p) => p.gender === gender && p.id === persona) ?? PERSONAS[0]
  );
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

/**
 * Apply a fine-tune patch with every field clamped to
 * GARMENT_ADJUSTMENT_LIMITS. Non-finite patch values (NaN from a
 * broken slider event, Infinity) keep the current value instead of
 * poisoning the overlay transform.
 */
export function clampGarmentAdjustment(
  current: GarmentAdjustment,
  patch: Partial<GarmentAdjustment>
): GarmentAdjustment {
  const next = { ...current };
  (Object.keys(GARMENT_ADJUSTMENT_LIMITS) as (keyof GarmentAdjustment)[]).forEach(
    (key) => {
      const raw = patch[key];
      if (typeof raw !== "number" || !Number.isFinite(raw)) return;
      const { min, max } = GARMENT_ADJUSTMENT_LIMITS[key];
      next[key] = Number(clamp(raw, min, max).toFixed(3));
    }
  );
  return next;
}

export function isDefaultGarmentAdjustment(
  adjustment: GarmentAdjustment
): boolean {
  return (
    Object.keys(GARMENT_ADJUSTMENT_LIMITS) as (keyof GarmentAdjustment)[]
  ).every(
    (key) => Math.abs(adjustment[key] - DEFAULT_ADJUSTMENT[key]) < 0.001
  );
}

export function normalizeAngle(deg: number): number {
  const mod = deg % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function getAngleViewLabel(deg: number): string {
  const a = normalizeAngle(deg);
  if (a < 23 || a >= 338) return "正面";
  if (a < 68) return "右前";
  if (a < 113) return "右侧";
  if (a < 158) return "右后";
  if (a < 203) return "背面";
  if (a < 248) return "左后";
  if (a < 293) return "左侧";
  return "左前";
}

export function calculateBodyTransform(
  metrics: BodyMetrics,
  baseMetrics: BodyMetrics
): BodyTransform {
  const heightM = clamp(metrics.heightCm, 145, 210) / 100;
  const bmi = Number((metrics.weightKg / (heightM * heightM)).toFixed(1));

  // Visual vertical scale relative to base model height
  const heightDiff = (metrics.heightCm - baseMetrics.heightCm) / baseMetrics.heightCm;
  const scaleY = Number(clamp(1 + heightDiff * 0.72, 0.88, 1.12).toFixed(3));

  // Visual horizontal scale influenced by weight delta, waist & shoulder
  const weightRatio = (metrics.weightKg - baseMetrics.weightKg) / baseMetrics.weightKg;
  const waistRatioRaw = (metrics.waistCm - baseMetrics.waistCm) / baseMetrics.waistCm;
  const shoulderRatioRaw =
    (metrics.shoulderCm - baseMetrics.shoulderCm) / baseMetrics.shoulderCm;

  const scaleX = Number(
    clamp(1 + weightRatio * 0.24 + waistRatioRaw * 0.14 + shoulderRatioRaw * 0.12, 0.86, 1.18).toFixed(3)
  );

  let bmiLabel = "标准匀称";
  if (bmi < 18.5) bmiLabel = "偏瘦轻盈";
  else if (bmi < 24) bmiLabel = "标准匀称";
  else if (bmi < 27.5) bmiLabel = "微壮饱满";
  else bmiLabel = "健硕敦实";

  const frameLabel =
    metrics.heightCm >= 182
      ? "高挑"
      : metrics.heightCm >= 170
        ? "中等"
        : "精致";

  return {
    scaleX,
    scaleY,
    shoulderRatio: Number(clamp(1 + shoulderRatioRaw, 0.85, 1.2).toFixed(3)),
    waistRatio: Number(clamp(1 + waistRatioRaw, 0.82, 1.22).toFixed(3)),
    bmi,
    bmiLabel,
    frameLabel,
  };
}

export function recommendGarmentSize(
  metrics: BodyMetrics,
  gender: Gender,
  fitType: FitType = "regular"
): ClothingSize {
  const sizes: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
  // Composite sizing score calibrated for East Asian apparel sizing
  let index = 2; // M baseline
  if (gender === "female") {
    if (metrics.weightKg < 46) index = 0;
    else if (metrics.weightKg < 52) index = 1;
    else if (metrics.weightKg < 59) index = 2;
    else if (metrics.weightKg < 66) index = 3;
    else if (metrics.weightKg < 74) index = 4;
    else if (metrics.weightKg < 84) index = 5;
    else index = 6;
    if (metrics.heightCm >= 174 && index < 6) index += 1;
    if (metrics.shoulderCm > 43.5 && index < 6) index += 1;
  } else {
    if (metrics.weightKg < 54) index = 0;
    else if (metrics.weightKg < 63) index = 1;
    else if (metrics.weightKg < 71) index = 2;
    else if (metrics.weightKg < 79) index = 3;
    else if (metrics.weightKg < 88) index = 4;
    else if (metrics.weightKg < 98) index = 5;
    else index = 6;
    if (metrics.heightCm >= 186 && index < 6) index += 1;
    if (metrics.shoulderCm >= 50.5 && index < 6) index += 1;
  }

  if (fitType === "slim" && index < 6 && metrics.waistCm > (gender === "male" ? 84 : 72)) {
    index += 1;
  } else if (fitType === "oversized" && index > 0) {
    // Allow relaxed sizing down only when user prefers snug fit; keep baseline for comfort
  }

  return sizes[clamp(index, 0, sizes.length - 1)];
}

export interface GarmentSizeAdvice {
  /** Size stored on the garment (frozen at upload / last manual edit). */
  storedSize?: ClothingSize;
  /** Size recommended for the metrics currently on the sliders. */
  liveSize: ClothingSize;
  /** True when a stored size no longer matches the current body. */
  isStale: boolean;
}

/**
 * Live size advice for the selected garment. An upload's recommendedSize
 * is computed once, from the metrics at upload time; dragging the
 * height/weight sliders afterwards left that size silently stale, and
 * sample garments showed no size at all. Recompute from the current
 * metrics (and the garment's own fit type) so the panel can show the
 * live size and offer a one-tap update instead of overwriting a size
 * the user may have set by hand.
 */
export function garmentSizeAdvice(
  item: Pick<GarmentItem, "fitType" | "recommendedSize">,
  metrics: BodyMetrics,
  gender: Gender
): GarmentSizeAdvice {
  const liveSize = recommendGarmentSize(metrics, gender, item.fitType);
  return {
    storedSize: item.recommendedSize,
    liveSize,
    isStale: item.recommendedSize !== undefined && item.recommendedSize !== liveSize,
  };
}

export interface SizeGuideRange {
  min: number;
  max: number;
}

export interface SizeGuideRow {
  size: ClothingSize;
  height: SizeGuideRange;
  weight: SizeGuideRange;
  shoulder: SizeGuideRange;
  waist: SizeGuideRange;
}

/**
 * Reference size tables as numeric ranges (previously display strings
 * hardcoded in SizeGuideView, so nothing could tell which metric fell
 * in which size). Note the tables do not span every ClothingSize:
 * female stops at XXL and male starts at S, while recommendGarmentSize
 * can return female 3XL / male XS — evaluateSizeGuide reports that as
 * out-of-table instead of silently highlighting no row.
 */
export const SIZE_GUIDE_TABLES: Record<Gender, SizeGuideRow[]> = {
  female: [
    { size: "XS", height: { min: 152, max: 158 }, weight: { min: 40, max: 45 }, shoulder: { min: 36, max: 37 }, waist: { min: 58, max: 62 } },
    { size: "S", height: { min: 156, max: 164 }, weight: { min: 46, max: 51 }, shoulder: { min: 37, max: 39 }, waist: { min: 62, max: 66 } },
    { size: "M", height: { min: 162, max: 170 }, weight: { min: 52, max: 58 }, shoulder: { min: 39, max: 41 }, waist: { min: 66, max: 70 } },
    { size: "L", height: { min: 166, max: 174 }, weight: { min: 59, max: 65 }, shoulder: { min: 41, max: 42.5 }, waist: { min: 70, max: 75 } },
    { size: "XL", height: { min: 168, max: 178 }, weight: { min: 66, max: 73 }, shoulder: { min: 42.5, max: 44 }, waist: { min: 75, max: 81 } },
    { size: "XXL", height: { min: 170, max: 180 }, weight: { min: 74, max: 83 }, shoulder: { min: 44, max: 46 }, waist: { min: 81, max: 88 } },
  ],
  male: [
    { size: "S", height: { min: 164, max: 171 }, weight: { min: 52, max: 61 }, shoulder: { min: 42, max: 44 }, waist: { min: 69, max: 74 } },
    { size: "M", height: { min: 170, max: 176 }, weight: { min: 62, max: 70 }, shoulder: { min: 44, max: 46 }, waist: { min: 74, max: 79 } },
    { size: "L", height: { min: 175, max: 181 }, weight: { min: 71, max: 78 }, shoulder: { min: 46, max: 48 }, waist: { min: 79, max: 84 } },
    { size: "XL", height: { min: 179, max: 186 }, weight: { min: 79, max: 87 }, shoulder: { min: 48, max: 50.5 }, waist: { min: 84, max: 90 } },
    { size: "XXL", height: { min: 182, max: 190 }, weight: { min: 88, max: 97 }, shoulder: { min: 50.5, max: 53 }, waist: { min: 90, max: 96 } },
    { size: "3XL", height: { min: 185, max: 195 }, weight: { min: 98, max: 110 }, shoulder: { min: 53, max: 56 }, waist: { min: 96, max: 104 } },
  ],
};

export type SizeMetricKey = "height" | "weight" | "shoulder" | "waist";
export type MetricFit = "below" | "in" | "above";

export interface SizeGuideRowFit {
  row: SizeGuideRow;
  fits: Record<SizeMetricKey, MetricFit>;
  /** How many of the four metrics fall inside this row's ranges. */
  inCount: number;
  /** Normalized distance outside the ranges (0 when fully inside). */
  outsideDistance: number;
}

export interface SizeGuideEvaluation {
  rows: SizeGuideRowFit[];
  /** Row containing the most metrics; ties go to the closest ranges. */
  bestSize: ClothingSize;
  /** Sizes containing at least one metric, in table order. */
  splitSizes: ClothingSize[];
  /** No single row contains all four metrics, but some contain some. */
  isBetweenSizes: boolean;
  /** No metric falls in any row: body is beyond the table on this side. */
  outOfTable: "below" | "above" | null;
}

const SIZE_METRIC_VALUES: Record<SizeMetricKey, (m: BodyMetrics) => number> = {
  height: (m) => m.heightCm,
  weight: (m) => m.weightKg,
  shoulder: (m) => m.shoulderCm,
  waist: (m) => m.waistCm,
};

/**
 * Score the current body against every size-guide row so the UI can
 * mark each metric's landing size and say plainly when the body sits
 * between sizes (e.g. height in L, waist in M) instead of only
 * highlighting the single recommended row.
 */
export function evaluateSizeGuide(
  gender: Gender,
  metrics: BodyMetrics
): SizeGuideEvaluation {
  const keys = Object.keys(SIZE_METRIC_VALUES) as SizeMetricKey[];
  const rows = SIZE_GUIDE_TABLES[gender].map((row) => {
    const fits = {} as Record<SizeMetricKey, MetricFit>;
    let inCount = 0;
    let outsideDistance = 0;
    for (const key of keys) {
      const value = SIZE_METRIC_VALUES[key](metrics);
      const range = row[key];
      fits[key] = value < range.min ? "below" : value > range.max ? "above" : "in";
      if (fits[key] === "in") inCount += 1;
      else {
        const width = Math.max(range.max - range.min, 1);
        outsideDistance +=
          (fits[key] === "below" ? range.min - value : value - range.max) / width;
      }
    }
    return { row, fits, inCount, outsideDistance };
  });
  const best = rows.reduce((a, b) =>
    b.inCount > a.inCount ||
    (b.inCount === a.inCount && b.outsideDistance < a.outsideDistance)
      ? b
      : a
  );
  const splitSizes = rows.filter((r) => r.inCount > 0).map((r) => r.row.size);
  const outOfTable =
    splitSizes.length > 0
      ? null
      : keys.some((k) => best.fits[k] === "above")
        ? "above"
        : "below";
  return {
    rows,
    bestSize: best.row.size,
    splitSizes,
    isBetweenSizes: splitSizes.length > 0 && best.inCount < keys.length,
    outOfTable,
  };
}

/**
 * Layering conflicts: wearing one category takes off the categories it
 * covers. A dress/set replaces top+bottom (and each other); a top or
 * bottom replaces its own kind plus any dress/set; outerwear only
 * replaces outerwear so it can layer over everything else.
 */
const LAYER_CONFLICTS: Record<GarmentCategory, GarmentCategory[]> = {
  top: ["top", "dress", "set"],
  bottom: ["bottom", "dress", "set"],
  dress: ["top", "bottom", "dress", "set"],
  set: ["top", "bottom", "dress", "set"],
  outerwear: ["outerwear"],
};

/**
 * Toggle a garment on/off the model, applying layering conflicts.
 * Returns the next worn list; the caller decides selection state.
 */
export function toggleGarmentLayer(
  active: GarmentItem[],
  item: GarmentItem
): GarmentItem[] {
  if (active.some((g) => g.id === item.id)) {
    return active.filter((g) => g.id !== item.id);
  }
  const conflicts = LAYER_CONFLICTS[item.category];
  const kept = active.filter((g) => !conflicts.includes(g.category));
  return [...kept, { ...item, adjustment: { ...item.adjustment } }];
}

/**
 * Re-categorize a worn garment (manual/degraded mode: recognition may
 * have guessed the wrong category). The garment stays on; anything its
 * new category covers comes off, mirroring toggleGarmentLayer.
 */
export function changeWornGarmentCategory(
  active: GarmentItem[],
  id: string,
  category: GarmentCategory
): GarmentItem[] {
  const target = active.find((g) => g.id === id);
  if (!target || target.category === category) return active;
  const conflicts = LAYER_CONFLICTS[category];
  return active
    .filter((g) => g.id === id || !conflicts.includes(g.category))
    .map((g) => (g.id === id ? { ...g, category } : g));
}

export interface GarmentOverlayBox {
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
  zIndex: number;
}

export function computeGarmentOverlayBox(
  garment: GarmentItem,
  model: ModelSpec
): GarmentOverlayBox {
  const { adjustment, category } = garment;
  const baseTorsoW = model.torsoWidthPct * (category === "outerwear" ? 1.24 : 1.14);
  const baseHipW = model.hipWidthPct * 1.16;

  let topPct = model.shoulderTopPct - 1;
  let widthPct = baseTorsoW;
  let heightPct = 29;
  let zIndex = 20;

  if (category === "top") {
    topPct = model.shoulderTopPct - 1.5;
    widthPct = baseTorsoW * 1.28;
    heightPct = 29.5;
    zIndex = 20;
  } else if (category === "outerwear") {
    topPct = model.shoulderTopPct - 2.0;
    const isLongCoat = garment.sampleKey === "khaki_trench";
    widthPct = baseTorsoW * 1.38;
    heightPct = isLongCoat ? 56 : 33.5;
    zIndex = 30;
  } else if (category === "bottom") {
    topPct = model.waistTopPct - 1.0;
    widthPct = baseHipW * 1.2;
    heightPct = 49.5;
    zIndex = 15;
  } else if (category === "dress") {
    topPct = model.shoulderTopPct - 0.8;
    widthPct = Math.max(baseTorsoW, baseHipW) * 1.2;
    heightPct = 53;
    zIndex = 24;
  } else if (category === "set") {
    topPct = model.shoulderTopPct - 1.5;
    widthPct = Math.max(baseTorsoW, baseHipW) * 1.28;
    heightPct = 66;
    zIndex = 25;
  }

  const finalWidth = clamp(widthPct * adjustment.scale * adjustment.widthScale, 12, 86);
  const finalHeight = clamp(heightPct * adjustment.scale, 10, 86);
  const leftPct = 50 - finalWidth / 2 + adjustment.offsetX;
  const finalTop = topPct + adjustment.offsetY;

  return {
    topPct: Number(finalTop.toFixed(2)),
    leftPct: Number(leftPct.toFixed(2)),
    widthPct: Number(finalWidth.toFixed(2)),
    heightPct: Number(finalHeight.toFixed(2)),
    zIndex,
  };
}

/**
 * Validate an anchor coming from the recognition API (charles contract):
 * percent coords, top-left + size. Returns undefined for anything unusable
 * so rendering falls back to the category overlay box instead of breaking.
 */
export function sanitizeGarmentAnchor(
  raw: unknown
): GarmentAnchor | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const a = raw as Record<string, unknown>;
  const nums = [a.x, a.y, a.width, a.height].map((v) =>
    typeof v === "number" && Number.isFinite(v) ? v : NaN
  );
  if (nums.some((v) => Number.isNaN(v))) return undefined;
  const [x, y, width, height] = nums;
  if (width <= 0 || height <= 0) return undefined;
  const cx = clamp(x, 0, 99);
  const cy = clamp(y, 0, 99);
  return {
    x: Number(cx.toFixed(2)),
    y: Number(cy.toFixed(2)),
    width: Number(clamp(width, 1, 100 - cx).toFixed(2)),
    height: Number(clamp(height, 1, 100 - cy).toFixed(2)),
  };
}

export interface SanitizedGarmentAnalysis {
  name: string;
  category: GarmentCategory;
  color: string;
  hexColor: string;
  style: string[];
  fabric: string;
  fitType: FitType;
  season: Season;
  recommendedSize?: ClothingSize;
  stylingTip: string;
  anchor?: GarmentAnchor;
}

const GARMENT_CATEGORIES: GarmentCategory[] = ["top", "outerwear", "bottom", "dress", "set"];
const FIT_TYPES: FitType[] = ["slim", "regular", "oversized"];
const SEASONS: Season[] = ["spring", "summer", "autumn", "winter", "all"];
const CLOTHING_SIZES: ClothingSize[] = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];

function cleanText(raw: unknown, fallback: string, maxLen: number): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  return trimmed ? trimmed.slice(0, maxLen) : fallback;
}

/**
 * Validate the recognition payload before it reaches rendering (charles
 * contract): enum fields must be known values or fall back to safe
 * defaults, free text is trimmed/capped, hex must be a real color, and an
 * unknown size is dropped so the caller can recommend one locally. A bad
 * payload degrades to a manual-mode garment instead of breaking labels,
 * overlay boxes, or size logic.
 */
export function sanitizeGarmentAnalysis(raw: unknown): SanitizedGarmentAnalysis {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const hex = typeof a.hexColor === "string" ? a.hexColor.trim() : "";
  const style = normalizeGarmentStyleTags(a.style) ?? [];
  return {
    name: cleanText(a.name, "已上传单品", 40),
    category: GARMENT_CATEGORIES.includes(a.category as GarmentCategory)
      ? (a.category as GarmentCategory) : "top",
    color: cleanText(a.color, "未知色", 16),
    hexColor: /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex) ? hex.toUpperCase() : "#444448",
    style: style.length ? style : ["日常"],
    fabric: normalizeGarmentFabric(a.fabric) ?? "常规面料",
    fitType: FIT_TYPES.includes(a.fitType as FitType) ? (a.fitType as FitType) : "regular",
    season: SEASONS.includes(a.season as Season) ? (a.season as Season) : "all",
    recommendedSize: CLOTHING_SIZES.includes(a.recommendedSize as ClothingSize)
      ? (a.recommendedSize as ClothingSize) : undefined,
    stylingTip: normalizeGarmentStylingTip(a.stylingTip) ?? "",
    anchor: sanitizeGarmentAnchor(a.anchor),
  };
}

/**
 * Paul's anchored fitting render (2D stage): start from the category
 * overlay box (shoulder/waist aligned), then let the recognition anchor
 * refine it — the garment's real aspect ratio adjusts the box height
 * (bounded, so a bad anchor cannot distort the garment), and the anchor
 * centre offset nudges alignment. Manual adjustment still applies via
 * computeGarmentOverlayBox. No anchor -> identical to the base box.
 */
export function anchoredOverlay(
  garment: GarmentItem,
  model: ModelSpec
): GarmentOverlayBox {
  const base = computeGarmentOverlayBox(garment, model);
  const anchor = sanitizeGarmentAnchor(garment.anchor);
  if (!anchor) return base;

  // Overlay % are of container width/height; the model frame is 3:4, so
  // physical aspect = (heightPct * 4/3) / widthPct. Solve for heightPct
  // matching the anchor aspect, bounded to ±35% of the category height.
  const anchorAspect = anchor.height / anchor.width;
  const aspectHeight = base.widthPct * anchorAspect * 0.75;
  const heightPct = clamp(
    aspectHeight,
    base.heightPct * 0.65,
    base.heightPct * 1.35
  );

  const centreDx = clamp((anchor.x + anchor.width / 2 - 50) * 0.12, -4, 4);
  const centreDy = clamp((anchor.y + anchor.height / 2 - 50) * 0.08, -3, 3);

  return {
    ...base,
    topPct: Number((base.topPct + centreDy).toFixed(2)),
    leftPct: Number((base.leftPct + centreDx).toFixed(2)),
    heightPct: Number(clamp(heightPct, 10, 86).toFixed(2)),
  };
}

export interface TurntablePresentation {
  normalizedAngle: number;
  viewLabel: string;
  rotateYDeg: number;
  scaleXParallax: number;
  lightingGradientX: number;
  isBackFacing: boolean;
  isSideFacing: boolean;
  silhouetteShadowOpacity: number;
  rimHighlightOpacity: number;
  ringRotationDeg: number;
}

export function computeTurntablePresentation(
  angleDeg: number,
  pose: PoseSpec
): TurntablePresentation {
  const normalizedAngle = normalizeAngle(angleDeg);
  const effectiveAngle = normalizeAngle(normalizedAngle + pose.yawOffsetDeg);
  const rad = (effectiveAngle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  // Subtle 3D perspective turn without flipping flat photo upside-down or paper-thin
  const isBackFacing = normalizedAngle > 110 && normalizedAngle < 250;
  const isSideFacing =
    (normalizedAngle >= 60 && normalizedAngle <= 120) ||
    (normalizedAngle >= 240 && normalizedAngle <= 300);

  const rotateYDeg = Number((sin * 26).toFixed(2));
  const scaleXParallax = Number(clamp(0.84 + Math.abs(cos) * 0.16, 0.84, 1.0).toFixed(3));
  const lightingGradientX = Number(clamp(pose.keyLightX - sin * 28, 12, 88).toFixed(1));
  const silhouetteShadowOpacity = Number(clamp((1 - cos) * 0.16, 0, 0.3).toFixed(2));
  const rimHighlightOpacity = Number(clamp(Math.abs(sin) * 0.42, 0, 0.42).toFixed(2));

  return {
    normalizedAngle: Math.round(normalizedAngle),
    viewLabel: getAngleViewLabel(normalizedAngle),
    rotateYDeg,
    scaleXParallax,
    lightingGradientX,
    isBackFacing,
    isSideFacing,
    silhouetteShadowOpacity,
    rimHighlightOpacity,
    ringRotationDeg: Math.round(normalizedAngle),
  };
}

export function validateImageFile(file: {
  type: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(file.type)) {
    return { ok: false, error: "请选择 JPG、PNG 或 WebP 格式的衣物图片。" };
  }
  const maxBytes = 8 * 1024 * 1024;
  if (file.size > maxBytes) {
    return { ok: false, error: "图片不能超过 8MB，请压缩后重新上传。" };
  }
  return { ok: true };
}

/**
 * Upload preprocessing budget. A phone photo can be 8MB / 4000px+, but the
 * stage renders at most ~390 CSS px wide and recognition needs no more than
 * ~1280px on the long edge. Sending/storing the original meant a ~10.7M-char
 * JSON body for analyze and, when background removal did not apply, the full
 * original landing in the wardrobe (blowing the storage budget in one item).
 */
export const UPLOAD_MAX_DIMENSION = 1280;
/** Data URLs at or below this length are already cheap; leave them untouched. */
export const UPLOAD_REENCODE_THRESHOLD_CHARS = 1_800_000;

export interface DownscalePlan {
  width: number;
  height: number;
  /** True when the source exceeds maxDimension and must be resampled. */
  resized: boolean;
}

/** Aspect-preserving fit inside maxDimension; never upscales, never 0/NaN. */
export function computeDownscaleDimensions(
  width: number,
  height: number,
  maxDimension: number = UPLOAD_MAX_DIMENSION
): DownscalePlan {
  const w = Number.isFinite(width) && width > 0 ? Math.round(width) : 1;
  const h = Number.isFinite(height) && height > 0 ? Math.round(height) : 1;
  const cap =
    Number.isFinite(maxDimension) && maxDimension > 0
      ? Math.round(maxDimension)
      : UPLOAD_MAX_DIMENSION;
  const longEdge = Math.max(w, h);
  if (longEdge <= cap) return { width: w, height: h, resized: false };
  const scale = cap / longEdge;
  return {
    width: Math.max(1, Math.round(w * scale)),
    height: Math.max(1, Math.round(h * scale)),
    resized: true,
  };
}

/**
 * Decide whether an upload needs re-encoding and to what. PNG/WebP may carry
 * transparency the cutout relies on, so they stay PNG; opaque photos become
 * JPEG (far smaller at the same dimensions). Small images pass through as-is
 * so we never degrade an already-cheap upload.
 */
export function planUploadEncoding(input: {
  width: number;
  height: number;
  mimeType: string;
  dataUrlChars: number;
}): { reencode: boolean; mimeType: string; quality?: number } & DownscalePlan {
  const plan = computeDownscaleDimensions(input.width, input.height);
  const mime = typeof input.mimeType === "string" ? input.mimeType : "";
  const keepAlpha = mime === "image/png" || mime === "image/webp";
  const reencode =
    plan.resized || input.dataUrlChars > UPLOAD_REENCODE_THRESHOLD_CHARS;
  if (!reencode) return { ...plan, reencode: false, mimeType: mime || "image/jpeg" };
  return keepAlpha
    ? { ...plan, reencode: true, mimeType: "image/png" }
    : { ...plan, reencode: true, mimeType: "image/jpeg", quality: 0.85 };
}

/** Max wait for the garment-recognition endpoint before degrading locally. */
export const ANALYZE_TIMEOUT_MS = 20_000;

export type AnalyzeFailureKind =
  | "missing_api_key"
  | "invalid_api_key"
  | "quota_exceeded"
  | "service_unavailable"
  | "service_timeout"
  | "rejected";

export interface AnalyzeFailure {
  kind: AnalyzeFailureKind;
  /** True when the garment should still go on the model in manual mode. */
  degraded: boolean;
  /** User-facing copy; never echoes raw server error text. */
  message: string;
}

/**
 * Classify a failed /api/garment/analyze call (charles degradation
 * contract). Key/quota/network/timeout failures degrade to manual mode
 * so the local cutout still goes on the model; other HTTP failures are
 * surfaced as a retryable error. Server `error` text is only pattern-
 * matched for the missing-key case, never shown verbatim (it can carry
 * env var names or upstream detail).
 */
export function classifyAnalyzeFailure(input: {
  status?: number;
  code?: unknown;
  error?: unknown;
  timedOut?: boolean;
  networkFailed?: boolean;
}): AnalyzeFailure {
  const code = typeof input.code === "string" ? input.code : "";
  const error = typeof input.error === "string" ? input.error : "";
  const manual = "已按手动模式上身，可改类别/尺码。";
  if (input.timedOut) {
    return { kind: "service_timeout", degraded: true, message: `识别超时，${manual}` };
  }
  if (input.networkFailed) {
    return { kind: "service_unavailable", degraded: true, message: `识别服务暂不可用，${manual}` };
  }
  if (input.status === 503 || code === "missing_api_key" || /密钥|GEMINI_API_KEY/.test(error)) {
    return { kind: "missing_api_key", degraded: true, message: `未配置识别密钥，${manual}` };
  }
  if (code === "invalid_api_key" || input.status === 401) {
    return { kind: "invalid_api_key", degraded: true, message: `识别密钥无效，${manual}` };
  }
  if (code === "quota_exceeded" || input.status === 429) {
    return { kind: "quota_exceeded", degraded: true, message: `识别额度已用完，${manual}` };
  }
  return {
    kind: "rejected",
    degraded: false,
    message: "衣物识别服务暂时不可用，请稍后重试。",
  };
}

export interface MorphWeights {
  slim: number;
  muscular: number;
  fat: number;
}

/**
 * Graded morph-target weights for the 3D stage (slim / muscular / fat,
 * matching the GLB morph names measured in docs/ASSETS.md).
 *
 * The selected body type （偏瘦 / 强壮 / 偏胖） sets a 0.6 base on its own
 * morph; BMI then modulates continuously so dragging the weight slider
 * cross-fades shape instead of snapping between binary 0/1 influences:
 * - fat rises with BMI above 22, falls below it;
 * - slim rises as BMI drops below 20;
 * - muscular peaks near BMI 24 and fades at both extremes.
 * All weights are clamped to [0, 1]. Stage3D lerps the live influences
 * toward these targets each frame, so transitions are visibly smooth.
 */
export function computeMorphWeights(
  bodyTypeLabel: string,
  metrics: BodyMetrics
): MorphWeights {
  const heightM = clamp(metrics.heightCm, 145, 210) / 100;
  const bmi = metrics.weightKg / (heightM * heightM);
  const base: MorphWeights = { slim: 0, muscular: 0, fat: 0 };
  if (bodyTypeLabel === "偏瘦") base.slim = 0.6;
  else if (bodyTypeLabel === "强壮") base.muscular = 0.6;
  else if (bodyTypeLabel === "偏胖") base.fat = 0.6;
  const round = (v: number) => Number(clamp(v, 0, 1).toFixed(3));
  return {
    slim: round(base.slim + clamp((20 - bmi) / 8, -0.3, 0.4)),
    muscular: round(
      base.muscular + clamp(1 - Math.abs(bmi - 24) / 10, 0, 1) * 0.25 - clamp((bmi - 30) / 10, 0, 0.2)
    ),
    fat: round(base.fat + clamp((bmi - 22) / 10, -0.3, 0.55)),
  };
}

export interface StageViewport {
  width: number;
  height: number;
  aspect: number;
  pixelRatio: number;
}

/**
 * Safe viewport for the 3D stage renderer/camera. Container size can be
 * 0/NaN during mount, rotation or tab restore; never hand Three.js a
 * zero/NaN aspect (it poisons the projection matrix until remount).
 * Pixel ratio is capped at 2: beyond that the ~2MB GLB stage gains no
 * visible detail on phones but costs fill-rate and battery.
 */
export function computeStageViewport(
  width: number,
  height: number,
  devicePixelRatio: number
): StageViewport {
  const w = Number.isFinite(width) && width > 0 ? Math.round(width) : 1;
  const h = Number.isFinite(height) && height > 0 ? Math.round(height) : 1;
  const dpr =
    Number.isFinite(devicePixelRatio) && devicePixelRatio > 0
      ? devicePixelRatio
      : 1;
  return {
    width: w,
    height: h,
    aspect: Number((w / h).toFixed(4)),
    pixelRatio: Number(clamp(dpr, 1, 2).toFixed(2)),
  };
}

/**
 * Keyboard rotation step for the 360° stage, so the turntable is not
 * drag-only (keyboard / switch-device users could only hit the five
 * quick-angle buttons). Arrow keys step 5° (Shift = 15° fine/coarse),
 * PageUp/PageDown jump 45°, Home = front (0°), End = back (180°).
 * Returns the normalized next angle, or null for keys the stage does
 * not handle (caller must not preventDefault those).
 */
export function stepAngleByKey(
  angleDeg: number,
  key: string,
  shiftKey = false
): number | null {
  const current = Number.isFinite(angleDeg) ? angleDeg : 0;
  const step = shiftKey ? 15 : 5;
  switch (key) {
    case "ArrowRight":
    case "ArrowUp":
      return normalizeAngle(current + step);
    case "ArrowLeft":
    case "ArrowDown":
      return normalizeAngle(current - step);
    case "PageUp":
      return normalizeAngle(current + 45);
    case "PageDown":
      return normalizeAngle(current - 45);
    case "Home":
      return 0;
    case "End":
      return 180;
    default:
      return null;
  }
}

/**
 * Shortest signed rotation from one angle to another, in (-180, 180].
 * Quick-view buttons （正面/侧面/背面…) used to snap instantly; animating
 * along the shortest arc keeps 350° -> 0° a 10° turn instead of a 350°
 * spin the wrong way.
 */
export function shortestAngleDelta(fromDeg: number, toDeg: number): number {
  const from = Number.isFinite(fromDeg) ? fromDeg : 0;
  const to = Number.isFinite(toDeg) ? toDeg : 0;
  const delta = normalizeAngle(to - from);
  return delta > 180 ? delta - 360 : delta;
}

/**
 * Eased angle between two headings at progress t in [0, 1]
 * (easeInOutCubic, shortest arc). Endpoints are exact and t is clamped,
 * so callers can feed raw rAF elapsed/duration without overshoot.
 */
export function interpolateAngle(
  fromDeg: number,
  toDeg: number,
  t: number
): number {
  const progress = clamp(Number.isFinite(t) ? t : 0, 0, 1);
  if (progress === 0) return normalizeAngle(Number.isFinite(fromDeg) ? fromDeg : 0);
  if (progress === 1) return normalizeAngle(Number.isFinite(toDeg) ? toDeg : 0);
  const eased =
    progress < 0.5
      ? 4 * progress * progress * progress
      : 1 - Math.pow(-2 * progress + 2, 3) / 2;
  return normalizeAngle(fromDeg + shortestAngleDelta(fromDeg, toDeg) * eased);
}

/**
 * Persisted-state sanitizers. localStorage is untrusted input: an older
 * app version, a half-written quota-truncated value, or manual edits can
 * hand rendering a garment with no adjustment (crash on .offsetX), a look
 * with NaN metrics, or a non-image URL in an <img>. Restore must degrade
 * item-by-item — drop what cannot render, clamp what can — instead of
 * trusting `JSON.parse(...) as T`.
 */
const SAMPLE_KEYS = SAMPLE_GARMENTS.map((g) => g.sampleKey).filter(
  (k): k is NonNullable<GarmentItem["sampleKey"]> => Boolean(k)
);
const POSE_IDS: PoseId[] = POSES.map((p) => p.id);
const BODY_TYPES: BodyType[] = ["slim", "regular", "muscular"];
// 8MB upload cap -> base64 data URL is ~4/3 of that, plus prefix.
const MAX_IMAGE_DATA_URL_LEN = 12 * 1024 * 1024;

function cleanImageDataUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string" || raw.length > MAX_IMAGE_DATA_URL_LEN) {
    return undefined;
  }
  return /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(raw)
    ? raw
    : undefined;
}

function cleanNumber(raw: unknown, fallback: number, min: number, max: number): number {
  const v = typeof raw === "number" && Number.isFinite(raw) ? raw : fallback;
  return Number(clamp(v, min, max).toFixed(3));
}

function sanitizeAdjustment(raw: unknown): GarmentAdjustment {
  const a = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  // Bounds mirror the ControlPanel sliders, so a restored garment can
  // never sit outside what the user could set by hand.
  const bounded = (key: keyof GarmentAdjustment) =>
    cleanNumber(
      a[key],
      DEFAULT_ADJUSTMENT[key],
      GARMENT_ADJUSTMENT_LIMITS[key].min,
      GARMENT_ADJUSTMENT_LIMITS[key].max
    );
  return {
    offsetX: bounded("offsetX"),
    offsetY: bounded("offsetY"),
    scale: bounded("scale"),
    widthScale: bounded("widthScale"),
    opacity: bounded("opacity"),
  };
}

export function sanitizePersistedGarments(raw: unknown, cap = 12): GarmentItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: GarmentItem[] = [];
  for (const entry of raw) {
    if (out.length >= cap) break;
    if (!entry || typeof entry !== "object") continue;
    const g = entry as Record<string, unknown>;
    const id = cleanText(g.id, "", 80);
    if (!id || seen.has(id)) continue;
    const sampleKey = SAMPLE_KEYS.includes(g.sampleKey as NonNullable<GarmentItem["sampleKey"]>)
      ? (g.sampleKey as GarmentItem["sampleKey"])
      : undefined;
    const imageDataUrl = cleanImageDataUrl(g.imageDataUrl);
    const source: GarmentItem["source"] =
      g.source === "sample" && sampleKey ? "sample" : "upload";
    // An upload with no usable image renders as a blank layer; drop it.
    if (source === "upload" && !imageDataUrl) continue;
    seen.add(id);
    out.push({
      id,
      ...sanitizeGarmentAnalysis(g),
      source,
      sampleKey: source === "sample" ? sampleKey : undefined,
      imageDataUrl,
      rawImageDataUrl: cleanImageDataUrl(g.rawImageDataUrl),
      transparentBgApplied: g.transparentBgApplied === true,
      adjustment: sanitizeAdjustment(g.adjustment),
      isAiRecognized: g.isAiRecognized === true,
      degraded: g.degraded === true,
      degradedReason:
        g.degraded === true ? cleanText(g.degradedReason, "degraded", 60) : undefined,
    });
  }
  return out;
}

export function sanitizeSavedLooks(raw: unknown, cap = 20): SavedLook[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SavedLook[] = [];
  for (const entry of raw) {
    if (out.length >= cap) break;
    if (!entry || typeof entry !== "object") continue;
    const look = entry as Record<string, unknown>;
    const id = cleanText(look.id, "", 80);
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const gender: Gender = look.gender === "male" ? "male" : "female";
    const bodyType: BodyType = BODY_TYPES.includes(look.bodyType as BodyType)
      ? (look.bodyType as BodyType)
      : "regular";
    const defaults = getModelSpec(gender, bodyType).defaultMetrics;
    const m = (look.metrics && typeof look.metrics === "object"
      ? look.metrics
      : {}) as Record<string, unknown>;
    const created = typeof look.createdAt === "string" ? Date.parse(look.createdAt) : NaN;
    out.push({
      id,
      title: cleanText(look.title, "未命名穿搭", 60),
      createdAt: Number.isFinite(created)
        ? new Date(created).toISOString()
        : new Date(0).toISOString(),
      gender,
      persona: look.persona === "B" ? "B" : "A",
      bodyType,
      metrics: {
        heightCm: cleanNumber(m.heightCm, defaults.heightCm, BODY_METRIC_LIMITS.heightCm.min, BODY_METRIC_LIMITS.heightCm.max),
        weightKg: cleanNumber(m.weightKg, defaults.weightKg, BODY_METRIC_LIMITS.weightKg.min, BODY_METRIC_LIMITS.weightKg.max),
        shoulderCm: cleanNumber(m.shoulderCm, defaults.shoulderCm, BODY_METRIC_LIMITS.shoulderCm.min, BODY_METRIC_LIMITS.shoulderCm.max),
        waistCm: cleanNumber(m.waistCm, defaults.waistCm, BODY_METRIC_LIMITS.waistCm.min, BODY_METRIC_LIMITS.waistCm.max),
      },
      poseId: POSE_IDS.includes(look.poseId as PoseId)
        ? (look.poseId as PoseId)
        : "stand",
      angleDeg: normalizeAngle(
        typeof look.angleDeg === "number" && Number.isFinite(look.angleDeg)
          ? look.angleDeg
          : 0
      ),
      garments: sanitizePersistedGarments(look.garments, 8),
      pinned: look.pinned === true ? true : undefined,
    });
  }
  return out;
}

/**
 * The fitting session itself (model choice, body sliders, Pose, view
 * angle, stage mode) persists across reloads like the wardrobe and
 * looks do; before this, a refresh reset every slider the user had
 * tuned. Same untrusted-storage rule: enums fall back, metrics clamp
 * to the slider ranges, the angle normalizes.
 */
export interface FittingSession {
  gender: Gender;
  persona: ModelPersona;
  bodyType: BodyType;
  metrics: BodyMetrics;
  poseId: PoseId;
  angleDeg: number;
  stageMode: "simulation" | "3d";
}

export const DEFAULT_FITTING_SESSION: FittingSession = {
  gender: "female",
  persona: "A",
  bodyType: "regular",
  metrics: { ...getModelSpec("female", "regular").defaultMetrics },
  poseId: "stand",
  angleDeg: 0,
  stageMode: "simulation",
};

export function sanitizePersistedSession(raw: unknown): FittingSession {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_FITTING_SESSION, metrics: { ...DEFAULT_FITTING_SESSION.metrics } };
  }
  const s = raw as Record<string, unknown>;
  const gender: Gender = s.gender === "male" ? "male" : "female";
  const bodyType: BodyType = BODY_TYPES.includes(s.bodyType as BodyType)
    ? (s.bodyType as BodyType)
    : "regular";
  const defaults = getModelSpec(gender, bodyType).defaultMetrics;
  const m = (s.metrics && typeof s.metrics === "object"
    ? s.metrics
    : {}) as Record<string, unknown>;
  return {
    gender,
    persona: s.persona === "B" ? "B" : "A",
    bodyType,
    metrics: {
      heightCm: cleanNumber(m.heightCm, defaults.heightCm, BODY_METRIC_LIMITS.heightCm.min, BODY_METRIC_LIMITS.heightCm.max),
      weightKg: cleanNumber(m.weightKg, defaults.weightKg, BODY_METRIC_LIMITS.weightKg.min, BODY_METRIC_LIMITS.weightKg.max),
      shoulderCm: cleanNumber(m.shoulderCm, defaults.shoulderCm, BODY_METRIC_LIMITS.shoulderCm.min, BODY_METRIC_LIMITS.shoulderCm.max),
      waistCm: cleanNumber(m.waistCm, defaults.waistCm, BODY_METRIC_LIMITS.waistCm.min, BODY_METRIC_LIMITS.waistCm.max),
    },
    poseId: POSE_IDS.includes(s.poseId as PoseId) ? (s.poseId as PoseId) : "stand",
    angleDeg: normalizeAngle(
      typeof s.angleDeg === "number" && Number.isFinite(s.angleDeg) ? s.angleDeg : 0
    ),
    stageMode: s.stageMode === "3d" ? "3d" : "simulation",
  };
}

/**
 * localStorage persistence budget. Uploaded garments carry a cutout
 * data URL (and, in memory, the raw photo up to 8MB -> ~10M base64
 * chars). Persisting that verbatim blows the ~5MB origin quota and
 * the write fails silently, so the wardrobe/looks vanish on reload.
 * Strip the raw photo before persisting (it is never rendered; the
 * cutout is) and keep only the newest entries that fit the budget,
 * reporting how many oldest entries were dropped.
 */
export const WARDROBE_STORAGE_BUDGET_CHARS = 1_400_000;
export const LOOKS_STORAGE_BUDGET_CHARS = 1_000_000;

export function garmentForStorage(item: GarmentItem): GarmentItem {
  if (!item.rawImageDataUrl) return item;
  const { rawImageDataUrl: _raw, ...rest } = item;
  return rest;
}

export function lookForStorage(look: SavedLook): SavedLook {
  return { ...look, garments: look.garments.map(garmentForStorage) };
}

export interface StoragePlan<T> {
  items: T[];
  droppedCount: number;
  /** True when even the single newest entry exceeds the budget. */
  overBudget: boolean;
}

/** Items are newest-first; keep a prefix that fits, drop the oldest. */
export function planPersistedItems<T>(
  items: T[],
  budgetChars: number
): StoragePlan<T> {
  const kept: T[] = [];
  let used = 2; // "[]"
  for (const item of items) {
    const size = JSON.stringify(item).length + 1; // comma
    if (kept.length > 0 && used + size > budgetChars) break;
    kept.push(item);
    used += size;
  }
  return {
    items: kept,
    droppedCount: items.length - kept.length,
    overBudget: used > budgetChars,
  };
}

/**
 * Single-flight gate for garment uploads. The upload button disables
 * while analyzing, but drag-and-drop and the second (mobile/desktop)
 * entry point can still fire, and two overlapping uploads race: the
 * first to finish clears the spinner, notices overwrite each other,
 * and same-millisecond `upload-${Date.now()}` ids collide in the
 * wardrobe. Acquire before any state change; release in `finally`.
 */
export interface UploadGate {
  tryAcquire(): boolean;
  release(): void;
  isBusy(): boolean;
}

export function createUploadGate(): UploadGate {
  let busy = false;
  return {
    tryAcquire() {
      if (busy) return false;
      busy = true;
      return true;
    },
    release() {
      busy = false;
    },
    isBusy() {
      return busy;
    },
  };
}

/** Unique upload id even for two uploads inside the same millisecond. */
export function makeUploadId(nowMs: number, sequence: number): string {
  const t = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : 0;
  const seq = Number.isFinite(sequence) ? Math.max(0, Math.floor(sequence)) : 0;
  return `upload-${t}-${seq}`;
}

/**
 * Undo for destructive actions. Clearing the worn layers and deleting a
 * saved look used to be instant and permanent (looks persist to
 * localStorage), so one mis-tap on mobile lost the outfit. These pure
 * helpers snapshot what was removed and put it back: a look returns to
 * its original position, and cleared garments are re-worn through the
 * layering rules so anything put on in the meantime is merged, not
 * silently dropped or left in a conflicting stack.
 */
export interface RemovedSavedLook {
  look: SavedLook;
  index: number;
}

export function removeSavedLook(
  looks: SavedLook[],
  id: string
): { looks: SavedLook[]; removed: RemovedSavedLook | null } {
  const index = looks.findIndex((l) => l.id === id);
  if (index < 0) return { looks, removed: null };
  return {
    looks: looks.filter((l) => l.id !== id),
    removed: { look: looks[index], index },
  };
}

export function restoreSavedLook(
  looks: SavedLook[],
  removed: RemovedSavedLook
): SavedLook[] {
  if (looks.some((l) => l.id === removed.look.id)) return looks;
  const at = clamp(Math.floor(removed.index) || 0, 0, looks.length);
  return [...looks.slice(0, at), removed.look, ...looks.slice(at)].slice(0, 20);
}

export function restoreClearedGarments(
  current: GarmentItem[],
  snapshot: GarmentItem[]
): GarmentItem[] {
  let worn = current;
  for (const item of snapshot) {
    if (worn.some((g) => g.id === item.id)) continue;
    worn = toggleGarmentLayer(worn, item);
  }
  return worn;
}

/**
 * Saving a look. The save button sits in the top bar and in the looks
 * tab, and nothing stopped a double-tap (or re-saving an unchanged
 * outfit) from filling the 20-look library with identical copies,
 * silently evicting the oldest distinct looks. Compare outfit content
 * (model, metrics, pose, angle, worn garments with their adjustments;
 * not id/title/createdAt) and refuse exact duplicates; report when a
 * genuinely new look pushes the oldest one past the cap so the UI can
 * say so instead of dropping it silently.
 */
export function savedLookSignature(
  look: Omit<SavedLook, "id" | "title" | "createdAt">
): string {
  const num = (v: number) => (Number.isFinite(v) ? v.toFixed(2) : "0");
  const m = look.metrics;
  const garments = look.garments.map((g) => {
    const a = g.adjustment;
    return [
      g.id,
      g.category,
      g.recommendedSize,
      num(a.offsetX),
      num(a.offsetY),
      num(a.scale),
      num(a.widthScale),
      num(a.opacity),
    ].join(":");
  });
  return [
    look.gender,
    look.persona,
    look.bodyType,
    num(m.heightCm),
    num(m.weightKg),
    num(m.shoulderCm),
    num(m.waistCm),
    look.poseId,
    String(Math.round(normalizeAngle(look.angleDeg))),
    ...garments,
  ].join("|");
}

export interface AddSavedLookResult {
  looks: SavedLook[];
  added: boolean;
  /** An identical outfit is already in the library; nothing changed. */
  duplicate: boolean;
  /** Looks pushed past the cap by this save (oldest unpinned first). */
  evictedCount: number;
  /**
   * Pinned looks among the evicted. Non-zero only when every slot is
   * pinned, so the cap leaves nothing unpinned to drop; callers must
   * not promise pinned looks were all kept in that case.
   */
  evictedPinnedCount: number;
}

export function addSavedLook(
  looks: SavedLook[],
  candidate: SavedLook,
  cap = 20
): AddSavedLookResult {
  const signature = savedLookSignature(candidate);
  if (looks.some((l) => savedLookSignature(l) === signature)) {
    return {
      looks,
      added: false,
      duplicate: true,
      evictedCount: 0,
      evictedPinnedCount: 0,
    };
  }
  // Pinned looks keep their slot ahead of unpinned ones, so saving a
  // new outfit evicts the oldest unpinned look instead of the oldest
  // look overall. Relative order inside each group is preserved, and
  // pinned looks sit near the front, which also protects them when
  // the storage budget keeps only a prefix.
  const next = [
    candidate,
    ...looks.filter((l) => l.pinned),
    ...looks.filter((l) => !l.pinned),
  ].slice(0, Math.max(1, cap));
  const keptIds = new Set(next.map((l) => l.id));
  const evicted = looks.filter((l) => !keptIds.has(l.id));
  return {
    looks: next,
    added: true,
    duplicate: false,
    evictedCount: evicted.length,
    evictedPinnedCount: evicted.filter((l) => l.pinned).length,
  };
}

/**
 * Pinning a saved look. The 20-look cap evicts on every new save, so
 * a look the user cares about ("面试那套") could vanish just because
 * it is old. Pinning marks it to sort first and survive eviction
 * ahead of unpinned looks; unknown ids are a no-op returning the
 * original array so callers can skip a storage write.
 */
export function togglePinnedSavedLook(
  looks: SavedLook[],
  id: string
): { looks: SavedLook[]; toggled: boolean; pinned: boolean } {
  const index = looks.findIndex((l) => l.id === id);
  if (index < 0) return { looks, toggled: false, pinned: false };
  const pinned = !looks[index].pinned;
  const next = looks.slice();
  next[index] = { ...looks[index], pinned: pinned ? true : undefined };
  return { looks: next, toggled: true, pinned };
}

/** Unique look id even for two saves inside the same millisecond. */
export function makeLookId(nowMs: number, sequence: number): string {
  const t = Number.isFinite(nowMs) ? Math.max(0, Math.floor(nowMs)) : 0;
  const seq = Number.isFinite(sequence) ? Math.max(0, Math.floor(sequence)) : 0;
  return `look-${t}-${seq}`;
}

/**
 * Deleting an uploaded garment. Uploads persist in localStorage, but
 * until now there was no way to remove one: a mis-uploaded or private
 * photo stayed in the wardrobe until 12 newer uploads evicted it.
 * Snapshot the removed item and its position so the undo toast can put
 * it back exactly where it was (capped, no duplicates), mirroring the
 * saved-look delete/restore pair above.
 */
export interface RemovedWardrobeGarment {
  garment: GarmentItem;
  index: number;
}

export function removeWardrobeGarment(
  wardrobe: GarmentItem[],
  id: string
): { wardrobe: GarmentItem[]; removed: RemovedWardrobeGarment | null } {
  const index = wardrobe.findIndex((g) => g.id === id);
  if (index < 0) return { wardrobe, removed: null };
  return {
    wardrobe: wardrobe.filter((g) => g.id !== id),
    removed: { garment: wardrobe[index], index },
  };
}

export function restoreWardrobeGarment(
  wardrobe: GarmentItem[],
  removed: RemovedWardrobeGarment,
  cap = 12
): GarmentItem[] {
  if (wardrobe.some((g) => g.id === removed.garment.id)) return wardrobe;
  const at = clamp(Math.floor(removed.index) || 0, 0, wardrobe.length);
  return [...wardrobe.slice(0, at), removed.garment, ...wardrobe.slice(at)].slice(
    0,
    Math.max(1, cap)
  );
}

/**
 * Clearing all on-device data. Uploaded photos, saved looks and the
 * fitting session persist in localStorage, but until now they could
 * only be deleted one item at a time (and the session not at all), so
 * a user handing the phone over or wanting their uploads gone had no
 * single action. Summarize what a clear would remove (for the confirm
 * copy) and strip worn uploads off the model; built-in sample garments
 * are not personal data and stay worn.
 */
export interface LocalDataSummary {
  wardrobeCount: number;
  savedLookCount: number;
  wornUploadCount: number;
  hasLocalData: boolean;
}

export function summarizeLocalData(input: {
  customWardrobe: GarmentItem[];
  savedLooks: SavedLook[];
  activeGarments: GarmentItem[];
}): LocalDataSummary {
  const wornUploadCount = input.activeGarments.filter(
    (g) => g.source === "upload"
  ).length;
  return {
    wardrobeCount: input.customWardrobe.length,
    savedLookCount: input.savedLooks.length,
    wornUploadCount,
    hasLocalData:
      input.customWardrobe.length > 0 ||
      input.savedLooks.length > 0 ||
      wornUploadCount > 0,
  };
}

export function stripUploadedGarments(
  activeGarments: GarmentItem[]
): GarmentItem[] {
  return activeGarments.filter((g) => g.source !== "upload");
}

/**
 * Shareable text summary of a saved look. Saved looks could only be
 * loaded or deleted, so there was no way to send the outfit (model,
 * metrics, garments, sizes) to someone else or paste it into a chat /
 * order note. Build a plain-text清单 from the stored look; garment
 * names/titles are whitespace-collapsed so a crafted name cannot break
 * the line format, and no image data is ever included.
 */
export function buildLookSummaryText(look: SavedLook): string {
  const oneLine = (s: string) => s.replace(/\s+/g, " ").trim();
  const model = getModelSpec(look.gender, look.bodyType);
  const persona = getPersonaSpec(look.gender, look.persona);
  const pose = POSES.find((p) => p.id === look.poseId);
  const angle = Math.round(normalizeAngle(look.angleDeg));
  const lines = [
    `【云裳试衣】${oneLine(look.title) || "未命名穿搭"}`,
    `模特：${look.gender === "female" ? "女模" : "男模"} · ${model.bodyTypeLabel}（${persona.name}） ${look.metrics.heightCm}cm / ${look.metrics.weightKg}kg`,
    `Pose：${pose ? pose.label : "自然站姿"} · 视角 ${angle}°`,
  ];
  if (look.garments.length === 0) {
    lines.push("单品：基础打底造型（未搭配衣物）");
  } else {
    lines.push("单品：");
    for (const g of look.garments) {
      const parts = [oneLine(g.color), FIT_LABELS[g.fitType]];
      if (g.recommendedSize) parts.push(`推荐尺码 ${g.recommendedSize}`);
      if (g.fabric) parts.push(oneLine(g.fabric));
      lines.push(`- ${CATEGORY_LABELS[g.category]}｜${oneLine(g.name)}（${parts.filter(Boolean).join("，")}）`);
    }
  }
  lines.push("注：试衣预览效果仅供参考，尺码请结合实际身材确认。");
  return lines.join("\n");
}

/**
 * One-tap outfit builder. Until now every outfit was assembled garment
 * by garment, so a first-time user faced an empty model and a grid of
 * samples with no starting point. Enumerate every layering-legal
 * combination from the pool (uploads + samples): a complete base
 * (top+bottom, dress, or set), optionally layered with outerwear.
 * Score season coherence (summer+winter is heavily penalized,
 * spring/autumn pair well, "all" is neutral) and shared style tags,
 * then rotate deterministically within the near-best tier by `seed`
 * so repeated taps cycle through good outfits instead of returning
 * the same one. The currently worn set is excluded when an
 * alternative exists. With no complete base in the pool, fall back
 * to the best partial (single piece, optionally + outerwear); an
 * empty pool returns [].
 */
function seasonPairScore(a: Season, b: Season): number {
  if (a === "all" || b === "all") return 1;
  if (a === b) return 3;
  const pair = [a, b].sort().join("+");
  if (pair === "autumn+spring") return 2;
  if (pair === "summer+winter") return -4;
  return 1; // adjacent seasons
}

function outfitScore(items: GarmentItem[], complete: boolean): number {
  let score = complete ? 10 : 0;
  if (items.some((g) => g.category === "outerwear")) score += 2;
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      score += seasonPairScore(items[i].season, items[j].season);
      const shared = items[i].style.filter((s) => items[j].style.includes(s));
      score += shared.length * 2;
    }
  }
  return score;
}

export function buildAutoOutfit(
  pool: GarmentItem[],
  seed = 0,
  currentIds: string[] = []
): GarmentItem[] {
  const seen = new Set<string>();
  const items = pool.filter((g) => {
    if (seen.has(g.id)) return false;
    seen.add(g.id);
    return true;
  });
  if (items.length === 0) return [];
  const byCat = (c: GarmentCategory) => items.filter((g) => g.category === c);
  const tops = byCat("top");
  const bottoms = byCat("bottom");
  const outerwear = byCat("outerwear");

  const bases: { items: GarmentItem[]; complete: boolean }[] = [];
  for (const top of tops) {
    for (const bottom of bottoms) {
      bases.push({ items: [top, bottom], complete: true });
    }
  }
  for (const dress of byCat("dress")) bases.push({ items: [dress], complete: true });
  for (const set of byCat("set")) bases.push({ items: [set], complete: true });
  if (!bases.some((b) => b.complete)) {
    for (const g of [...tops, ...bottoms]) {
      bases.push({ items: [g], complete: false });
    }
    if (bases.length === 0) {
      for (const g of outerwear) bases.push({ items: [g], complete: false });
    }
  }

  const candidates: { items: GarmentItem[]; score: number; key: string }[] = [];
  for (const base of bases) {
    for (const outer of [null, ...outerwear]) {
      if (outer && base.items.some((g) => g.id === outer.id)) continue;
      const outfit = outer ? [...base.items, outer] : base.items;
      candidates.push({
        items: outfit,
        score: outfitScore(outfit, base.complete),
        key: outfit.map((g) => g.id).sort().join("|"),
      });
    }
  }
  candidates.sort((a, b) => b.score - a.score || a.key.localeCompare(b.key));

  // A summer+winter pairing is never a rotation pick when any
  // clash-free outfit exists, however the seed lands.
  const clashFree = candidates.filter(
    (c) =>
      !c.items.some((g) => g.season === "summer") ||
      !c.items.some((g) => g.season === "winter")
  );
  const ranked = clashFree.length > 0 ? clashFree : candidates;
  const best = ranked[0].score;
  // Near-best tier, capped: a single dominant outfit must not make
  // every tap return the same set.
  let tier = ranked.filter((c) => c.score >= best - 6).slice(0, 8);
  const currentKey = [...currentIds].sort().join("|");
  if (tier.length > 1 && currentKey) {
    const fresh = tier.filter((c) => c.key !== currentKey);
    if (fresh.length > 0) tier = fresh;
  }
  const index = ((Math.trunc(seed) % tier.length) + tier.length) % tier.length;
  return tier[index].items.map((g) => ({
    ...g,
    adjustment: { ...g.adjustment },
  }));
}

// --- Wardrobe search / category filter ---
// One filter for both the uploaded wardrobe (up to 12 items) and the
// sample rack: previously the category chips only filtered samples,
// so uploaded garments could not be narrowed down at all, and the
// "set" category had no chip. Query tokens are AND-matched against
// name/color/fabric/style tags plus the Chinese category/fit/season
// labels, so "黑色 连衣裙" or "通勤" both work; Latin text is
// case-insensitive.
export interface GarmentFilter {
  category: "all" | GarmentCategory;
  query: string;
}

export function filterGarments(
  items: GarmentItem[],
  filter: GarmentFilter
): GarmentItem[] {
  const tokens = filter.query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  return items.filter((item) => {
    if (filter.category !== "all" && item.category !== filter.category) {
      return false;
    }
    if (tokens.length === 0) return true;
    const haystack = [
      item.name,
      item.color,
      item.fabric,
      item.stylingTip ?? "",
      ...item.style,
      CATEGORY_LABELS[item.category],
      FIT_LABELS[item.fitType],
      SEASON_LABELS[item.season],
      item.recommendedSize ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
}

/**
 * Renaming a saved look. Titles are auto-generated from truncated
 * garment names on save, so a library of up to 20 looks is a list of
 * near-identical labels with no way to tell "面试那套" from "周末那套".
 * Normalize the typed title (collapse whitespace/newlines, cap length
 * by code point so emoji are not split); blank or unchanged titles and
 * unknown ids are no-ops returning the original array, so callers can
 * skip a storage write. Duplicate titles are allowed on purpose:
 * renaming must never silently fail because another look shares a name.
 */
export const LOOK_TITLE_MAX_CHARS = 30;

export function normalizeLookTitle(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return [...collapsed].slice(0, LOOK_TITLE_MAX_CHARS).join("").trimEnd() || null;
}

export function renameSavedLook(
  looks: SavedLook[],
  id: string,
  rawTitle: unknown
): { looks: SavedLook[]; renamed: boolean } {
  const title = normalizeLookTitle(rawTitle);
  if (!title) return { looks, renamed: false };
  const index = looks.findIndex((l) => l.id === id);
  if (index < 0 || looks[index].title === title) {
    return { looks, renamed: false };
  }
  const next = looks.slice();
  next[index] = { ...looks[index], title };
  return { looks: next, renamed: true };
}

/**
 * Searching / sorting the saved-look library. The wardrobe got a
 * search box earlier, but saved looks (up to 20, now renameable) could
 * still only be found by scrolling: "面试那套" or the look with the
 * black dress meant reading every row. Query tokens are AND-matched
 * (Latin case-insensitive) against the title, model/body/persona/pose
 * labels, height/weight, and every garment's name/color/fabric/style
 * plus its category/fit/season labels, so "女模 强壮 黑色" and
 * "168cm 连衣裙" both narrow correctly. Sorting never mutates the
 * stored order: newest/oldest read createdAt (unparseable dates sink
 * to the epoch end of newest-first), title uses zh collation.
 */
export type SavedLookSort = "newest" | "oldest" | "title";

export function searchSavedLooks(
  looks: SavedLook[],
  query: string,
  sort: SavedLookSort = "newest"
): SavedLook[] {
  const tokens = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 0);
  const matched = looks.filter((look) => {
    if (tokens.length === 0) return true;
    const haystack = [
      look.title,
      look.pinned ? "置顶 已置顶" : "",
      look.gender === "female" ? "女模" : "男模",
      getModelSpec(look.gender, look.bodyType).bodyTypeLabel,
      getPersonaSpec(look.gender, look.persona).name,
      POSES.find((p) => p.id === look.poseId)?.label ?? "",
      `${look.metrics.heightCm}cm`,
      `${look.metrics.weightKg}kg`,
      ...look.garments.flatMap((g) => [
        g.name,
        g.color,
        g.fabric,
        g.stylingTip ?? "",
        ...g.style,
        CATEGORY_LABELS[g.category],
        FIT_LABELS[g.fitType],
        SEASON_LABELS[g.season],
        g.recommendedSize ?? "",
      ]),
    ]
      .join(" ")
      .toLowerCase();
    return tokens.every((t) => haystack.includes(t));
  });
  const time = (look: SavedLook) => {
    const t = Date.parse(look.createdAt);
    return Number.isFinite(t) ? t : 0;
  };
  return matched.slice().sort((a, b) => {
    // Pinned looks always lead, whichever sort the user picked.
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    if (sort === "title") return a.title.localeCompare(b.title, "zh");
    return sort === "oldest" ? time(a) - time(b) : time(b) - time(a);
  });
}

/**
 * Local-data backup export/import. Uploads, looks and the session live
 * only in this browser's localStorage: clearing site data or switching
 * devices loses everything, and the one-tap clear above is explicitly
 * irreversible. A versioned JSON backup is the escape hatch. Export
 * strips raw upload photos (never rendered, up to ~10M chars each);
 * import treats the file as untrusted exactly like localStorage -
 * every garment/look/session field goes through the same sanitizers -
 * and merges instead of replacing, so importing an old backup can
 * never delete newer on-device data. Wardrobe duplicates are matched
 * by id (current copy wins), looks by id or content signature.
 */
export const LOCAL_DATA_BACKUP_APP = "fittingroom";
export const LOCAL_DATA_BACKUP_VERSION = 1;
/** Reject absurd import files before JSON.parse churns on them. */
export const LOCAL_DATA_BACKUP_MAX_BYTES = 20 * 1024 * 1024;

export interface LocalDataBackup {
  app: typeof LOCAL_DATA_BACKUP_APP;
  version: typeof LOCAL_DATA_BACKUP_VERSION;
  exportedAt: string;
  wardrobe: GarmentItem[];
  looks: SavedLook[];
  session: FittingSession;
}

export function buildLocalDataBackup(
  input: {
    wardrobe: GarmentItem[];
    looks: SavedLook[];
    session: FittingSession;
  },
  exportedAtIso: string
): LocalDataBackup {
  const parsed = Date.parse(exportedAtIso);
  return {
    app: LOCAL_DATA_BACKUP_APP,
    version: LOCAL_DATA_BACKUP_VERSION,
    exportedAt: Number.isFinite(parsed)
      ? new Date(parsed).toISOString()
      : new Date(0).toISOString(),
    wardrobe: input.wardrobe.slice(0, 12).map(garmentForStorage),
    looks: input.looks.slice(0, 20).map(lookForStorage),
    session: sanitizePersistedSession(input.session),
  };
}

/** Null when the file is not a backup this build understands. */
export function parseLocalDataBackup(raw: unknown): LocalDataBackup | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (b.app !== LOCAL_DATA_BACKUP_APP) return null;
  if (b.version !== LOCAL_DATA_BACKUP_VERSION) return null;
  if (!Array.isArray(b.wardrobe) || !Array.isArray(b.looks)) return null;
  const exported = typeof b.exportedAt === "string" ? Date.parse(b.exportedAt) : NaN;
  return {
    app: LOCAL_DATA_BACKUP_APP,
    version: LOCAL_DATA_BACKUP_VERSION,
    exportedAt: Number.isFinite(exported)
      ? new Date(exported).toISOString()
      : new Date(0).toISOString(),
    wardrobe: sanitizePersistedGarments(b.wardrobe, 12),
    looks: sanitizeSavedLooks(b.looks, 20),
    session: sanitizePersistedSession(b.session),
  };
}

export interface MergeLocalDataResult {
  wardrobe: GarmentItem[];
  looks: SavedLook[];
  addedWardrobeCount: number;
  addedLooksCount: number;
  /** Backup entries skipped as duplicates or pushed past the caps. */
  skippedCount: number;
}

export function mergeLocalDataBackup(
  current: { wardrobe: GarmentItem[]; looks: SavedLook[] },
  backup: LocalDataBackup
): MergeLocalDataResult {
  const wardrobeIds = new Set(current.wardrobe.map((g) => g.id));
  const wardrobe = current.wardrobe.slice(0, 12);
  let addedWardrobeCount = 0;
  let skippedCount = 0;
  for (const garment of backup.wardrobe) {
    if (wardrobeIds.has(garment.id) || wardrobe.length >= 12) {
      skippedCount += 1;
      continue;
    }
    wardrobeIds.add(garment.id);
    wardrobe.push(garment);
    addedWardrobeCount += 1;
  }

  const lookIds = new Set(current.looks.map((l) => l.id));
  const lookSignatures = new Set(current.looks.map((l) => savedLookSignature(l)));
  const looks = current.looks.slice(0, 20);
  let addedLooksCount = 0;
  for (const look of backup.looks) {
    const signature = savedLookSignature(look);
    if (lookIds.has(look.id) || lookSignatures.has(signature) || looks.length >= 20) {
      skippedCount += 1;
      continue;
    }
    lookIds.add(look.id);
    lookSignatures.add(signature);
    looks.push(look);
    addedLooksCount += 1;
  }

  return { wardrobe, looks, addedWardrobeCount, addedLooksCount, skippedCount };
}

// --- Current outfit check ---
// Manual dressing had no feedback at all: a top with no bottom, or a
// summer piece layered with a winter one, looked the same in the UI
// as a complete outfit (only buildAutoOutfit knew these rules, and
// it only runs on tap). evaluateOutfit applies the same completeness
// and season-clash rules to whatever is currently worn, plus the
// deduplicated main-color palette and the style tags at least two
// pieces share, so the wardrobe tab can show an honest check panel.
// It reports facts only — no invented color-harmony verdicts.
export interface OutfitPaletteEntry {
  /** Normalized #RRGGBB, uppercase. */
  hex: string;
  /** Color name of the first worn piece carrying this hex. */
  colorLabel: string;
}

export interface OutfitCheck {
  /** Top+bottom, or a dress/set (outerwear is always optional). */
  complete: boolean;
  /** Categories still needed for a complete base, in dressing order. */
  missing: GarmentCategory[];
  /** A summer piece and a winter piece are worn together. */
  seasonClash: boolean;
  /** Distinct non-"all" seasons worn, in spring→winter order. */
  seasons: Season[];
  palette: OutfitPaletteEntry[];
  /** Style tags shared by ≥2 pieces, most-shared first, capped at 4. */
  sharedStyles: string[];
  headline: string;
  notes: string[];
}

/** Normalize a hex color to uppercase #RRGGBB (short #RGB expanded), or null. */
export function normalizeHexColor(raw: unknown): string | null {
  const hex = typeof raw === "string" ? raw.trim() : "";
  const short = /^#([0-9a-fA-F]{3})$/.exec(hex);
  if (short) {
    return (
      "#" +
      short[1]
        .split("")
        .map((c) => c + c)
        .join("")
        .toUpperCase()
    );
  }
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex.toUpperCase() : null;
}

export function evaluateOutfit(garments: GarmentItem[]): OutfitCheck {
  const worn = garments.filter(
    (g, i) => garments.findIndex((other) => other.id === g.id) === i
  );
  const has = (c: GarmentCategory) => worn.some((g) => g.category === c);
  const hasBase = has("dress") || has("set");
  const missing: GarmentCategory[] = hasBase
    ? []
    : [
        ...(has("top") ? [] : (["top"] as GarmentCategory[])),
        ...(has("bottom") ? [] : (["bottom"] as GarmentCategory[])),
      ];
  const complete = worn.length > 0 && missing.length === 0;

  const seasonOrder: Season[] = ["spring", "summer", "autumn", "winter"];
  const seasons = seasonOrder.filter((s) => worn.some((g) => g.season === s));
  const seasonClash = seasons.includes("summer") && seasons.includes("winter");

  const palette: OutfitPaletteEntry[] = [];
  for (const garment of worn) {
    const hex = normalizeHexColor(garment.hexColor);
    if (hex && !palette.some((entry) => entry.hex === hex)) {
      palette.push({ hex, colorLabel: garment.color.trim() || hex });
    }
  }

  const styleCounts = new Map<string, { count: number; firstSeen: number }>();
  worn.forEach((garment, garmentIndex) => {
    for (const style of new Set(garment.style.map((s) => s.trim()).filter(Boolean))) {
      const entry = styleCounts.get(style);
      if (entry) entry.count += 1;
      else styleCounts.set(style, { count: 1, firstSeen: garmentIndex });
    }
  });
  const sharedStyles = [...styleCounts.entries()]
    .filter(([, entry]) => entry.count >= 2)
    .sort((a, b) => b[1].count - a[1].count || a[1].firstSeen - b[1].firstSeen)
    .slice(0, 4)
    .map(([style]) => style);

  const missingLabels = missing.map((c) => CATEGORY_LABELS[c]).join("、");
  const headline =
    worn.length === 0
      ? "还没有穿戴单品"
      : complete
        ? seasonClash
          ? "穿搭完整，但季节冲突"
          : "穿搭完整"
        : `还缺${missingLabels}`;

  const notes: string[] = [];
  if (worn.length === 0) {
    notes.push("从下方衣橱点选单品，或用「搭一套」组一套完整穿搭。");
  } else if (!complete) {
    notes.push(
      has("outerwear") && !has("top") && !has("bottom") && !hasBase
        ? "只有外套还不够，再加一件上装和下装（或连衣裙/套装）。"
        : `再加一件${missingLabels}就是一套完整穿搭，外套可加可不加。`
    );
  }
  if (seasonClash) {
    const summer = worn.filter((g) => g.season === "summer").map((g) => g.name);
    const winter = worn.filter((g) => g.season === "winter").map((g) => g.name);
    notes.push(
      `夏装（${summer.join("、")}）和冬装（${winter.join("、")}）穿在一起，换掉一件季节更统一。`
    );
  } else if (seasons.length > 0) {
    notes.push(
      `季节：${seasons.map((s) => SEASON_LABELS[s]).join("、")}${
        worn.some((g) => g.season === "all") ? "，另有四季款" : ""
      }。`
    );
  }
  if (palette.length > 0) {
    notes.push(
      `主色 ${palette.length} 个：${palette.map((entry) => entry.colorLabel).join("、")}。`
    );
  }
  if (sharedStyles.length > 0) {
    notes.push(`共同风格：${sharedStyles.join("、")}。`);
  }

  return { complete, missing, seasonClash, seasons, palette, sharedStyles, headline, notes };
}

/**
 * Duplicate-upload guard. Re-uploading the same photo used to mint a new
 * garment id, re-run recognition, and consume one of the 12 wardrobe
 * slots (silently evicting the oldest upload) even though the identical
 * image was already in the wardrobe. The prepared upload and its cutout
 * are deterministic for the same file, so exact data-URL equality
 * against the stored cutout (persisted) or the in-session raw original
 * identifies a re-upload; cross-checking raw vs cutout covers the case
 * where background removal applied on one pass but not the other. Empty
 * strings never match. A different photo of the same garment is not a
 * duplicate by this test and still uploads normally.
 */
export function findDuplicateUpload(
  wardrobe: GarmentItem[],
  candidate: { imageDataUrl: string; rawImageDataUrl?: string }
): GarmentItem | undefined {
  const candidateUrls = [candidate.imageDataUrl, candidate.rawImageDataUrl].filter(
    (url): url is string => Boolean(url)
  );
  if (candidateUrls.length === 0) return undefined;
  return wardrobe.find((item) =>
    [item.imageDataUrl, item.rawImageDataUrl].some(
      (url) => Boolean(url) && candidateUrls.includes(url as string)
    )
  );
}

/**
 * Move a wardrobe garment to the front (most-recent position) without
 * changing anything else. Re-uploading an existing garment signals it is
 * in active use, so it should be the last to be evicted by the 12-item
 * cap / storage budget. Unknown id returns the wardrobe unchanged.
 */
export function touchWardrobeGarment(
  wardrobe: GarmentItem[],
  id: string
): GarmentItem[] {
  const index = wardrobe.findIndex((item) => item.id === id);
  if (index <= 0) return wardrobe;
  const next = [...wardrobe];
  const [item] = next.splice(index, 1);
  next.unshift(item);
  return next;
}

/**
 * Renaming an uploaded garment. Category and size became editable in
 * the fine-tune panel, but the name stayed whatever recognition (or
 * the degraded fallback "已上传单品") produced — so wardrobe search,
 * outfit-check season notes and copied look清单 all carried a wrong
 * or generic name with no way to fix it. Normalization mirrors the
 * persisted-name cap (cleanText 40 in sanitizeGarmentAnalysis):
 * whitespace collapsed, capped by code point so emoji are not split.
 * Blank/unchanged/unknown-id renames are no-ops returning the
 * original array, so callers can skip a storage write.
 */
export const GARMENT_NAME_MAX_CHARS = 40;

export function normalizeGarmentName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return [...collapsed].slice(0, GARMENT_NAME_MAX_CHARS).join("").trimEnd() || null;
}

/** Color-name cap mirrors sanitizeGarmentAnalysis (cleanText 16). */
export const GARMENT_COLOR_MAX_CHARS = 16;

export function normalizeGarmentColor(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return [...collapsed].slice(0, GARMENT_COLOR_MAX_CHARS).join("").trimEnd() || null;
}

/** Fabric cap mirrors sanitizeGarmentAnalysis (24 chars). */
export const GARMENT_FABRIC_MAX_CHARS = 24;

export function normalizeGarmentFabric(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return [...collapsed].slice(0, GARMENT_FABRIC_MAX_CHARS).join("").trimEnd() || null;
}

/** Styling-tip cap mirrors sanitizeGarmentAnalysis (120 chars). */
export const GARMENT_STYLING_TIP_MAX_CHARS = 120;

export function normalizeGarmentStylingTip(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const collapsed = raw.replace(/\s+/g, " ").trim();
  if (!collapsed) return null;
  return (
    [...collapsed].slice(0, GARMENT_STYLING_TIP_MAX_CHARS).join("").trimEnd() ||
    null
  );
}

/** Style-tag caps mirror sanitizeGarmentAnalysis (4 tags x 12 chars). */
export const GARMENT_STYLE_MAX_TAGS = 4;
export const GARMENT_STYLE_TAG_MAX_CHARS = 12;

/**
 * Normalize style tags from recognition (string[]), persisted storage,
 * or the fine-tune text field (one string, tags separated by
 * comma/顿号/semicolon/slash/whitespace). Whitespace collapsed, each
 * tag capped by code point, duplicates dropped keeping first order,
 * at most GARMENT_STYLE_MAX_TAGS. Returns null when nothing usable
 * remains, so callers can fall back / no-op instead of storing [].
 */
export function normalizeGarmentStyleTags(raw: unknown): string[] | null {
  const parts =
    typeof raw === "string"
      ? raw.split(/[,，、;；/\s]+/)
      : Array.isArray(raw)
        ? raw
        : [];
  const tags: string[] = [];
  for (const part of parts) {
    if (typeof part !== "string") continue;
    const collapsed = part.replace(/\s+/g, " ").trim();
    if (!collapsed) continue;
    const tag = [...collapsed]
      .slice(0, GARMENT_STYLE_TAG_MAX_CHARS)
      .join("")
      .trimEnd();
    if (tag && !tags.includes(tag)) tags.push(tag);
    if (tags.length >= GARMENT_STYLE_MAX_TAGS) break;
  }
  return tags.length ? tags : null;
}

export function renameGarment(
  garments: GarmentItem[],
  id: string,
  rawName: unknown
): { garments: GarmentItem[]; renamed: boolean } {
  const name = normalizeGarmentName(rawName);
  if (!name) return { garments, renamed: false };
  const index = garments.findIndex((g) => g.id === id);
  if (index < 0 || garments[index].name === name) {
    return { garments, renamed: false };
  }
  const next = garments.slice();
  next[index] = { ...garments[index], name };
  return { garments: next, renamed: true };
}

/**
 * Editable metadata for an uploaded garment. Recognition (or the
 * degraded/manual defaults) can get any of these wrong, and each one
 * drives a downstream feature: category -> layering, fitType -> size
 * recommendation, season -> auto-outfit compatibility and the outfit
 * check's season-clash warning, recommendedSize -> stored size,
 * name -> search / look summary, color/hexColor -> wardrobe search,
 * outfit-check palette and look summary, fabric -> search / look
 * summary, style -> search, auto-outfit shared-tag scoring and the
 * outfit check's shared styles, stylingTip -> the fine-tune note and
 * wardrobe/look search (blank clears it: a wrong AI tip must be
 * removable, not just replaceable). Values are re-validated at runtime
 * because the UI passes select values through a type cast; an
 * invalid enum is dropped, never stored.
 */
export interface GarmentMetaPatch {
  name?: string;
  color?: string;
  hexColor?: string;
  fabric?: string;
  style?: string[];
  stylingTip?: string;
  category?: GarmentCategory;
  fitType?: FitType;
  season?: Season;
  recommendedSize?: ClothingSize;
}

/**
 * Apply a metadata patch to one garment in a list. With
 * `applyLayering` (the worn list) a category change also takes off
 * whatever the new category covers; without it (the wardrobe copy)
 * only the garment itself changes. Returns the original array when
 * nothing actually changes (unknown id, invalid/blank values, or
 * values already set), so callers can skip a storage write.
 */
export function patchGarmentMeta(
  garments: GarmentItem[],
  id: string,
  patch: GarmentMetaPatch,
  options?: { applyLayering?: boolean }
): GarmentItem[] {
  const target = garments.find((g) => g.id === id);
  if (!target) return garments;

  const clean: Partial<GarmentItem> = {};
  if (patch.category && GARMENT_CATEGORIES.includes(patch.category)) {
    clean.category = patch.category;
  }
  if (patch.fitType && FIT_TYPES.includes(patch.fitType)) {
    clean.fitType = patch.fitType;
  }
  if (patch.season && SEASONS.includes(patch.season)) {
    clean.season = patch.season;
  }
  if (
    patch.recommendedSize &&
    CLOTHING_SIZES.includes(patch.recommendedSize)
  ) {
    clean.recommendedSize = patch.recommendedSize;
  }
  if (patch.name !== undefined) {
    const name = normalizeGarmentName(patch.name);
    if (name) clean.name = name;
  }
  if (patch.color !== undefined) {
    const color = normalizeGarmentColor(patch.color);
    if (color) clean.color = color;
  }
  if (patch.hexColor !== undefined) {
    const hexColor = normalizeHexColor(patch.hexColor);
    if (hexColor) clean.hexColor = hexColor;
  }
  if (patch.fabric !== undefined) {
    const fabric = normalizeGarmentFabric(patch.fabric);
    if (fabric) clean.fabric = fabric;
  }
  if (patch.style !== undefined) {
    const style = normalizeGarmentStyleTags(patch.style);
    if (style) clean.style = style;
  }
  if (typeof patch.stylingTip === "string") {
    // Blank is an explicit clear, unlike the other text fields where
    // blank means "keep": storing undefined drops the note entirely.
    clean.stylingTip = normalizeGarmentStylingTip(patch.stylingTip) ?? undefined;
  }

  const changed = (
    Object.keys(clean) as (keyof GarmentItem)[]
  ).some((key) => {
    const next = clean[key];
    // style is the only array field: compare element-wise so an
    // unchanged tag list is a no-op, not a storage write.
    if (Array.isArray(next)) {
      const current = target[key];
      return (
        !Array.isArray(current) ||
        current.length !== next.length ||
        current.some((value, i) => value !== next[i])
      );
    }
    // A persisted "" tip and a cleared undefined are the same state.
    if (key === "stylingTip") return (target.stylingTip || undefined) !== next;
    return target[key] !== next;
  });
  if (!changed) return garments;

  const base =
    options?.applyLayering && clean.category
      ? changeWornGarmentCategory(garments, id, clean.category)
      : garments;
  return base.map((g) => (g.id === id ? { ...g, ...clean } : g));
}
