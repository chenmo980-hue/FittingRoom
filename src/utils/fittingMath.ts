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
  /** Garment bounding box in the uploaded image, percent coordinates. */
  anchor?: { x: number; y: number; width: number; height: number };
  /** True when recognition degraded to manual mode (e.g. no API key). */
  degraded?: boolean;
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
}

export const DEFAULT_ADJUSTMENT: GarmentAdjustment = {
  offsetX: 0,
  offsetY: 0,
  scale: 1,
  widthScale: 1,
  opacity: 0.96,
};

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
    bodyTypeLabel: "标准",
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
    bodyTypeLabel: "壮硕",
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
    bodyTypeLabel: "标准",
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
    bodyTypeLabel: "壮硕",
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
