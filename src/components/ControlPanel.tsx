import React, { useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Loader2,
  Pencil,
  Pin,
  RotateCcw,
  Search,
  Shuffle,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  type BodyMetrics,
  type BodyTransform,
  type BodyType,
  BODY_METRIC_LIMITS,
  buildLookSummaryText,
  CATEGORY_LABELS,
  DEFAULT_ADJUSTMENT,
  GARMENT_ADJUSTMENT_LIMITS,
  isDefaultGarmentAdjustment,
  evaluateOutfit,
  type ClothingSize,
  filterGarments,
  FIT_LABELS,
  garmentSizeAdvice,
  LOOK_TITLE_MAX_CHARS,
  normalizeGarmentStyleTags,
  normalizeHexColor,
  normalizeLookTitle,
  parseBodyMetricInput,
  type GarmentCategory,
  type GarmentItem,
  type GarmentMetaPatch,
  type FitType,
  type Season,
  type Gender,
  type ModelPersona,
  MODELS,
  PERSONAS,
  recommendGarmentSize,
  SAMPLE_GARMENTS,
  searchSavedLooks,
  type SavedLook,
  type SavedLookSort,
  SEASON_LABELS,
  summarizeLocalData,
} from "../utils/fittingMath";
import { GarmentSvgArt } from "./GarmentSvgArt";

export type PanelTab = "model" | "body" | "wardrobe" | "looks";

interface ControlPanelProps {
  activeTab: PanelTab;
  onTabChange: (tab: PanelTab) => void;
  gender: Gender;
  onChangeGender: (gender: Gender) => void;
  persona: ModelPersona;
  onChangePersona: (persona: ModelPersona) => void;
  bodyType: BodyType;
  onChangeBodyType: (bodyType: BodyType) => void;
  metrics: BodyMetrics;
  onChangeMetrics: (metrics: BodyMetrics) => void;
  onResetMetrics: () => void;
  bodyTransform: BodyTransform;
  activeGarments: GarmentItem[];
  customWardrobe: GarmentItem[];
  selectedGarmentId: string | null;
  onSelectGarment: (id: string | null) => void;
  onToggleGarment: (garment: GarmentItem) => void;
  onRemoveGarment: (id: string) => void;
  onClearGarments: () => void;
  onAutoOutfit: () => void;
  onUpdateGarmentAdjustment: (
    id: string,
    patch: Partial<GarmentItem["adjustment"]>
  ) => void;
  onUpdateGarmentMeta: (id: string, patch: GarmentMetaPatch) => void;
  onUploadFile: (file: File) => void;
  isAnalyzing: boolean;
  uploadError: string | null;
  onDismissError: () => void;
  uploadNotice?: string | null;
  onDismissNotice?: () => void;
  savedLooks: SavedLook[];
  onSaveLook: () => void;
  onLoadLook: (look: SavedLook) => void;
  onDeleteLook: (id: string) => void;
  onRenameLook: (id: string, title: string) => void;
  onTogglePinLook: (id: string) => void;
  onDeleteWardrobeGarment: (id: string) => void;
  onClearLocalData: () => void;
  onExportLocalData: () => void;
  onImportLocalData: (file: File) => Promise<{ ok: boolean; message: string }>;
  justSaved: boolean;
}

const TABS: { id: PanelTab; label: string }[] = [
  { id: "model", label: "模特" },
  { id: "body", label: "身材" },
  { id: "wardrobe", label: "换装" },
  { id: "looks", label: "穿搭" },
];

const CATEGORY_FILTERS: { id: "all" | GarmentCategory; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "top", label: "上装" },
  { id: "outerwear", label: "外套" },
  { id: "bottom", label: "下装" },
  { id: "dress", label: "连衣裙" },
  { id: "set", label: "套装" },
];

/**
 * Numeric companion to a body-metric slider: typing an exact
 * height/weight beats dragging on a phone. The draft is local while
 * editing (so typing "1" on the way to "175" is not clamped to the
 * minimum mid-keystroke); blur/Enter commits through
 * parseBodyMetricInput, Escape cancels back to the current value.
 */
const MetricNumberInput: React.FC<{
  metricKey: keyof BodyMetrics;
  label: string;
  unit: string;
  value: number;
  onCommit: (value: number) => void;
}> = ({ metricKey, label, unit, value, onCommit }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const limits = BODY_METRIC_LIMITS[metricKey];
  const commit = () => {
    if (!cancelledRef.current && draft !== null) {
      onCommit(parseBodyMetricInput(metricKey, draft, value));
    }
    cancelledRef.current = false;
    setDraft(null);
  };
  return (
    <span className="inline-flex items-center gap-1">
      <input
        type="text"
        inputMode="decimal"
        aria-label={`${label}数值（${limits.min}–${limits.max} ${unit}）`}
        value={draft ?? String(value)}
        onFocus={(e) => {
          setDraft(String(value));
          e.target.select();
        }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            // Blur fires commit synchronously with the stale draft
            // closure, so flag the cancel in a ref commit can see.
            cancelledRef.current = true;
            e.currentTarget.blur();
          }
        }}
        className="w-16 min-h-[36px] rounded-md border border-[#E3DFD7] px-2 text-right text-sm font-semibold text-[#18181B] tabular-nums focus:border-[#18181B] focus:outline-none"
      />
      <span className="text-sm text-[#6B675E]">{unit}</span>
    </span>
  );
};

/**
 * Name editor for an uploaded garment: recognition/degraded names
 * ("已上传单品") are what wardrobe search and look清单 show, so they
 * must be correctable like category/size. Draft is local while
 * editing; blur/Enter commits (blank is a no-op upstream and the
 * field snaps back), Escape cancels.
 */
const GarmentNameInput: React.FC<{
  garmentId: string;
  name: string;
  onCommit: (name: string) => void;
  inputId?: string;
  ariaLabel?: string;
  maxLength?: number;
  /** Styling tip only: blank commits as an explicit clear. */
  allowBlank?: boolean;
  placeholder?: string;
}> = ({
  garmentId,
  name,
  onCommit,
  inputId = "garment-name",
  ariaLabel,
  maxLength = 60,
  allowBlank = false,
  placeholder,
}) => {
  const [draft, setDraft] = useState<string | null>(null);
  const cancelledRef = useRef(false);
  const commit = () => {
    if (
      !cancelledRef.current &&
      draft !== null &&
      (allowBlank || draft.trim() !== "")
    ) {
      onCommit(draft);
    }
    cancelledRef.current = false;
    setDraft(null);
  };
  return (
    <input
      key={garmentId}
      id={inputId}
      type="text"
      maxLength={maxLength}
      placeholder={placeholder}
      aria-label={ariaLabel ?? `衣物名称，原名 ${name}`}
      value={draft ?? name}
      onFocus={(e) => {
        setDraft(name);
        e.target.select();
      }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          cancelledRef.current = true;
          e.currentTarget.blur();
        }
      }}
      className="w-full min-h-[36px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] focus:border-[#18181B] focus:outline-none"
    />
  );
};

export const ControlPanel: React.FC<ControlPanelProps> = ({
  activeTab,
  onTabChange,
  gender,
  onChangeGender,
  persona,
  onChangePersona,
  bodyType,
  onChangeBodyType,
  metrics,
  onChangeMetrics,
  onResetMetrics,
  bodyTransform,
  activeGarments,
  customWardrobe,
  selectedGarmentId,
  onSelectGarment,
  onToggleGarment,
  onRemoveGarment,
  onClearGarments,
  onAutoOutfit,
  onUpdateGarmentAdjustment,
  onUpdateGarmentMeta,
  onUploadFile,
  isAnalyzing,
  uploadError,
  onDismissError,
  uploadNotice,
  onDismissNotice,
  savedLooks,
  onSaveLook,
  onLoadLook,
  onDeleteLook,
  onRenameLook,
  onTogglePinLook,
  onDeleteWardrobeGarment,
  onClearLocalData,
  onExportLocalData,
  onImportLocalData,
  justSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const [backupState, setBackupState] = useState<{ ok: boolean; message: string } | null>(null);
  const [importingBackup, setImportingBackup] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<"all" | GarmentCategory>("all");
  const [wardrobeQuery, setWardrobeQuery] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [justCleared, setJustCleared] = useState(false);
  const [copyState, setCopyState] = useState<{ id: string; ok: boolean } | null>(null);
  const [editingLookId, setEditingLookId] = useState<string | null>(null);
  const [lookTitleDraft, setLookTitleDraft] = useState("");
  const [lookQuery, setLookQuery] = useState("");
  const [lookSort, setLookSort] = useState<SavedLookSort>("newest");

  const commitRenameLook = (id: string) => {
    if (normalizeLookTitle(lookTitleDraft)) {
      onRenameLook(id, lookTitleDraft);
    }
    setEditingLookId(null);
  };

  // Copy a saved look as a plain-text清单 so it can be pasted into a
  // chat or order note; clipboard API first, textarea fallback for
  // non-secure contexts / older webviews.
  const handleCopyLook = async (look: SavedLook) => {
    const text = buildLookSummaryText(look);
    let ok = false;
    try {
      await navigator.clipboard.writeText(text);
      ok = true;
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        ok = document.execCommand("copy");
      } catch {
        ok = false;
      }
      ta.remove();
    }
    setCopyState({ id: look.id, ok });
    window.setTimeout(() => setCopyState((s) => (s?.id === look.id ? null : s)), 2000);
  };

  const genderModels = MODELS.filter((m) => m.gender === gender);
  const genderPersonas = PERSONAS.filter((p) => p.gender === gender);
  const selectedGarment =
    activeGarments.find((g) => g.id === selectedGarmentId) ?? null;

  const garmentFilter = { category: categoryFilter, query: wardrobeQuery };
  const filteredSamples = filterGarments(SAMPLE_GARMENTS, garmentFilter);
  const filteredWardrobe = filterGarments(customWardrobe, garmentFilter);
  const visibleLooks = searchSavedLooks(savedLooks, lookQuery, lookSort);
  const isFilteringLooks = lookQuery.trim() !== "";
  const isFiltering = categoryFilter !== "all" || wardrobeQuery.trim() !== "";
  const clearGarmentFilter = () => {
    setCategoryFilter("all");
    setWardrobeQuery("");
  };

  const outfitCheck = evaluateOutfit(activeGarments);

  const recRegular = recommendGarmentSize(metrics, gender, "regular");
  const recSlim = recommendGarmentSize(metrics, gender, "slim");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = "";
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      onUploadFile(file);
    }
  };

  return (
    <aside
      aria-label="试衣控制面板"
      className="flex flex-col w-full bg-white border border-[#E3DFD7] rounded-2xl overflow-hidden lg:h-[calc(100vh-116px)]"
    >
      {/* Top Segmented Panel Tabs */}
      <div
        role="tablist"
        aria-label="调节选项"
        className="grid grid-cols-4 border-b border-[#E3DFD7] bg-[#FAF9F6] shrink-0"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[48px] text-sm font-medium transition-colors relative whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? "text-[#18181B]"
                  : "text-[#6D6A63] hover:text-[#18181B]"
              }`}
            >
              {tab.label}
              {tab.id === "looks" && savedLooks.length > 0 && (
                <span className="ml-1 text-xs text-[#8A6E52] tabular-nums">
                  {savedLooks.length}
                </span>
              )}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-3 right-3 h-[2px] bg-[#18181B]"
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Scrollable Tab Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {/* TAB 1: MODEL SELECTION */}
        {activeTab === "model" && (
          <div className="space-y-6">
            <div>
              <h2 className="text-sm font-semibold text-[#18181B] mb-2.5">
                性别选择
              </h2>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#EFECE6] rounded-lg">
                {(
                  [
                    { id: "female", label: "女模" },
                    { id: "male", label: "男模" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeGender(item.id)}
                    aria-pressed={gender === item.id}
                    className={`min-h-[40px] text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      gender === item.id
                        ? "bg-white text-[#18181B] shadow-xs"
                        : "text-[#5C5A55] hover:text-[#18181B]"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[#18181B] mb-2.5">
                模特形象（每性别两位风格）
              </h2>
              <div className="grid grid-cols-2 gap-2.5">
                {genderPersonas.map((p) => {
                  const active = persona === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangePersona(p.id)}
                      aria-pressed={active}
                      className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? "border-[#18181B] bg-[#FAF9F6]"
                          : "border-[#E3DFD7] hover:border-[#B9B1A3]"
                      }`}
                    >
                      <div className="text-sm font-semibold text-[#18181B]">
                        {p.name}
                      </div>
                      <div className="text-xs text-[#6B675E] mt-0.5 truncate">
                        {p.tag}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h2 className="text-sm font-semibold text-[#18181B] mb-2.5">
                三类基础身形
              </h2>
              <div className="grid grid-cols-3 gap-2.5">
                {genderModels.map((m) => {
                  const active = m.bodyType === bodyType;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => onChangeBodyType(m.bodyType)}
                      aria-pressed={active}
                      className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? "border-[#18181B] bg-[#FAF9F6]"
                          : "border-[#E3DFD7] hover:border-[#B9B1A3]"
                      }`}
                    >
                      <div className="w-full aspect-[3/4] bg-[#EFECE6] overflow-hidden">
                        <img
                          src={m.imageUrl}
                          alt={`${m.gender === "female" ? "女模" : "男模"}${m.bodyTypeLabel}`}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover object-top transition-transform duration-200 group-hover:scale-[1.03]"
                        />
                      </div>
                      <div className="p-2">
                        <div className="text-xs font-semibold text-[#18181B]">
                          {m.bodyTypeLabel}
                        </div>
                        <div className="text-[11px] text-[#6B675E] tabular-nums mt-0.5">
                          {m.defaultMetrics.heightCm}cm · {m.defaultMetrics.weightKg}kg
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#6B675E] mt-3 leading-relaxed">
                {genderModels.find((m) => m.bodyType === bodyType)?.description}
              </p>
            </div>

            {/* Balanced quick summary & next step */}
            <div className="pt-4 border-t border-[#E3DFD7] space-y-3">
              <div className="flex items-center justify-between text-xs text-[#5C5A55] tabular-nums">
                <span>当前推荐尺码（标准版）</span>
                <span className="font-semibold text-[#18181B]">{recRegular} 码</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onTabChange("body")}
                  className="min-h-[40px] rounded-lg border border-[#E3DFD7] text-xs font-medium text-[#18181B] hover:border-[#18181B] transition-colors cursor-pointer"
                >
                  调节身高胖瘦
                </button>
                <button
                  type="button"
                  onClick={() => onTabChange("wardrobe")}
                  className="min-h-[40px] rounded-lg bg-[#18181B] text-white text-xs font-medium hover:bg-[#2E2E33] transition-colors cursor-pointer"
                >
                  上传衣物试穿
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: BODY MEASUREMENTS */}
        {activeTab === "body" && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#18181B]">
                自定义身高与胖瘦
              </h2>
              <button
                type="button"
                onClick={onResetMetrics}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#5C5A55] hover:text-[#18181B] min-h-[36px] px-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>恢复默认</span>
              </button>
            </div>

            {/* Summary Metric Strip (unboxed hairline layout) */}
            <div className="grid grid-cols-3 gap-3 pb-4 border-b border-[#E3DFD7]">
              <div>
                <div className="text-xs text-[#6B675E]">BMI 指数</div>
                <div className="text-xl font-semibold text-[#18181B] tabular-nums mt-0.5">
                  {bodyTransform.bmi}
                </div>
                <div className="text-[11px] text-[#6B675E]">
                  {bodyTransform.bmiLabel}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#6B675E]">标准版推荐</div>
                <div className="text-xl font-semibold text-[#18181B] tabular-nums mt-0.5">
                  {recRegular}
                </div>
                <div className="text-[11px] text-[#6B675E]">日常合身</div>
              </div>
              <div>
                <div className="text-xs text-[#6B675E]">修身版推荐</div>
                <div className="text-xl font-semibold text-[#8A6E52] tabular-nums mt-0.5">
                  {recSlim}
                </div>
                <div className="text-[11px] text-[#6B675E]">贴合利落</div>
              </div>
            </div>

            {/* Sliders */}
            <div className="space-y-5">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="metric-height"
                    className="text-sm font-medium text-[#18181B]"
                  >
                    身高
                  </label>
                  <MetricNumberInput
                    metricKey="heightCm"
                    label="身高"
                    unit="cm"
                    value={metrics.heightCm}
                    onCommit={(v) => onChangeMetrics({ ...metrics, heightCm: v })}
                  />
                </div>
                <input
                  id="metric-height"
                  type="range"
                  min={BODY_METRIC_LIMITS.heightCm.min}
                  max={BODY_METRIC_LIMITS.heightCm.max}
                  step={BODY_METRIC_LIMITS.heightCm.step}
                  value={metrics.heightCm}
                  onChange={(e) =>
                    onChangeMetrics({
                      ...metrics,
                      heightCm: Number(e.target.value),
                    })
                  }
                  className="studio-slider"
                />
                <div className="flex justify-between text-[11px] text-[#7A766D] tabular-nums mt-1.5">
                  <span>155 cm</span>
                  <span>175 cm</span>
                  <span>195 cm</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="metric-weight"
                    className="text-sm font-medium text-[#18181B]"
                  >
                    体重（胖瘦）
                  </label>
                  <MetricNumberInput
                    metricKey="weightKg"
                    label="体重"
                    unit="kg"
                    value={metrics.weightKg}
                    onCommit={(v) => onChangeMetrics({ ...metrics, weightKg: v })}
                  />
                </div>
                <input
                  id="metric-weight"
                  type="range"
                  min={BODY_METRIC_LIMITS.weightKg.min}
                  max={BODY_METRIC_LIMITS.weightKg.max}
                  step={BODY_METRIC_LIMITS.weightKg.step}
                  value={metrics.weightKg}
                  onChange={(e) =>
                    onChangeMetrics({
                      ...metrics,
                      weightKg: Number(e.target.value),
                    })
                  }
                  className="studio-slider"
                />
                <div className="flex justify-between text-[11px] text-[#7A766D] tabular-nums mt-1.5">
                  <span>偏瘦 42 kg</span>
                  <span>70 kg</span>
                  <span>偏胖 105 kg</span>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="metric-shoulder"
                    className="text-sm font-medium text-[#18181B]"
                  >
                    肩宽
                  </label>
                  <MetricNumberInput
                    metricKey="shoulderCm"
                    label="肩宽"
                    unit="cm"
                    value={metrics.shoulderCm}
                    onCommit={(v) => onChangeMetrics({ ...metrics, shoulderCm: v })}
                  />
                </div>
                <input
                  id="metric-shoulder"
                  type="range"
                  min={BODY_METRIC_LIMITS.shoulderCm.min}
                  max={BODY_METRIC_LIMITS.shoulderCm.max}
                  step={BODY_METRIC_LIMITS.shoulderCm.step}
                  value={metrics.shoulderCm}
                  onChange={(e) =>
                    onChangeMetrics({
                      ...metrics,
                      shoulderCm: Number(e.target.value),
                    })
                  }
                  className="studio-slider"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="metric-waist"
                    className="text-sm font-medium text-[#18181B]"
                  >
                    腰围
                  </label>
                  <MetricNumberInput
                    metricKey="waistCm"
                    label="腰围"
                    unit="cm"
                    value={metrics.waistCm}
                    onCommit={(v) => onChangeMetrics({ ...metrics, waistCm: v })}
                  />
                </div>
                <input
                  id="metric-waist"
                  type="range"
                  min={BODY_METRIC_LIMITS.waistCm.min}
                  max={BODY_METRIC_LIMITS.waistCm.max}
                  step={BODY_METRIC_LIMITS.waistCm.step}
                  value={metrics.waistCm}
                  onChange={(e) =>
                    onChangeMetrics({
                      ...metrics,
                      waistCm: Number(e.target.value),
                    })
                  }
                  className="studio-slider"
                />
              </div>
            </div>

            <p className="text-xs text-[#6B675E] leading-relaxed pt-2 border-t border-[#E3DFD7]">
              调节参数后，舞台上的模特体态与已穿戴衣物会同步按比例缩放，便于直观评估不同身高和肩腰比例的上身效果。
            </p>
          </div>
        )}

        {/* TAB 3: UPLOAD, AI RECOGNITION & TRY-ON */}
        {activeTab === "wardrobe" && (
          <div className="space-y-6">
            {/* One-tap outfit from uploads + samples */}
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF9F6] border border-[#E3DFD7] p-3.5">
              <div className="min-w-0">
                <div className="text-sm font-semibold text-[#18181B]">一键搭配</div>
                <p className="text-[11px] text-[#6B675E] mt-0.5">
                  按季节与风格从衣橱和示例里组一套完整穿搭
                </p>
              </div>
              <button
                type="button"
                onClick={onAutoOutfit}
                className="shrink-0 min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] text-white text-sm font-medium px-4 py-2.5 hover:bg-[#2E2E33] transition-colors cursor-pointer"
              >
                <Shuffle className="w-4 h-4" aria-hidden="true" />
                <span>{activeGarments.length > 0 ? "换一套" : "搭一套"}</span>
              </button>
            </div>

            {/* Current outfit check: completeness / season / palette.
                Manual dressing previously gave no feedback — a top
                with no bottom or a summer+winter mix looked the
                same as a complete outfit. */}
            {activeGarments.length > 0 && (
              <div
                aria-live="polite"
                className={`rounded-xl border p-3.5 ${
                  outfitCheck.seasonClash || !outfitCheck.complete
                    ? "bg-[#FBF6EC] border-[#EADFC4]"
                    : "bg-[#F4F7F1] border-[#DCE5D2]"
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="text-sm font-semibold text-[#18181B]">
                    穿搭检查
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-medium rounded-full px-2 py-0.5 ${
                      outfitCheck.seasonClash || !outfitCheck.complete
                        ? "bg-[#F3E5C3] text-[#7A5C1E]"
                        : "bg-[#E2EBD6] text-[#44592F]"
                    }`}
                  >
                    {outfitCheck.headline}
                  </span>
                </div>
                {outfitCheck.palette.length > 0 && (
                  <div
                    className="mt-2.5 flex items-center gap-1.5"
                    role="img"
                    aria-label={`主色：${outfitCheck.palette
                      .map((entry) => entry.colorLabel)
                      .join("、")}`}
                  >
                    {outfitCheck.palette.map((entry) => (
                      <span
                        key={entry.hex}
                        title={`${entry.colorLabel} ${entry.hex}`}
                        className="w-5 h-5 rounded-full border border-black/15"
                        style={{ backgroundColor: entry.hex }}
                      />
                    ))}
                    <span className="text-[11px] text-[#6B675E] ml-1">
                      {outfitCheck.palette
                        .map((entry) => entry.colorLabel)
                        .join(" · ")}
                    </span>
                  </div>
                )}
                <ul className="mt-2 space-y-1">
                  {outfitCheck.notes.map((note) => (
                    <li key={note} className="text-[11px] leading-relaxed text-[#6B675E]">
                      {note}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Upload Dropzone */}
            <div>
              <h2 className="text-sm font-semibold text-[#18181B] mb-2">
                上传衣物智能识别
              </h2>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isAnalyzing) setIsDragOver(true);
                }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleDrop}
                className={`rounded-xl border border-dashed p-4 text-center transition-colors ${
                  isDragOver
                    ? "border-[#18181B] bg-[#EFECE6]"
                    : "border-[#C9C2B6] bg-[#FAF9F6]"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  disabled={isAnalyzing}
                  onChange={handleFileChange}
                  className="sr-only"
                  aria-label="选择衣物图片文件"
                />
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-[#18181B] text-white text-sm font-medium px-4 py-2.5 hover:bg-[#2E2E33] disabled:opacity-60 transition-colors cursor-pointer"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>正在识别衣物并抠图...</span>
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" aria-hidden="true" />
                      <span>上传衣服照片试穿</span>
                    </>
                  )}
                </button>
                <p className="text-[11px] text-[#6B675E] mt-2">
                  支持 JPG / PNG / WebP · 浅色纯背景平铺图贴合效果最佳
                </p>
              </div>

              {uploadNotice && (
                <div
                  role="status"
                  className="mt-2.5 flex items-start justify-between gap-2 rounded-lg bg-[#FBF6EC] border border-[#EADFC4] p-3 text-xs text-[#7A5C1E]"
                >
                  <span>{uploadNotice}</span>
                  <button
                    type="button"
                    onClick={onDismissNotice}
                    aria-label="关闭降级提示"
                    className="shrink-0 p-0.5 hover:opacity-70 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}

              {uploadError && (
                <div
                  role="alert"
                  className="mt-2.5 flex items-start justify-between gap-2 rounded-lg bg-[#FBEFED] border border-[#EBC7C2] p-3 text-xs text-[#8C2D23]"
                >
                  <span>{uploadError}</span>
                  <button
                    type="button"
                    onClick={onDismissError}
                    aria-label="关闭错误提示"
                    className="shrink-0 p-0.5 hover:opacity-70 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Active Worn Layers */}
            {activeGarments.length > 0 && (
              <div className="space-y-3 pt-2 border-t border-[#E3DFD7]">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-[#18181B]">
                    当前穿戴（{activeGarments.length} 件）
                  </h3>
                  <button
                    type="button"
                    onClick={onClearGarments}
                    className="text-xs text-[#6B675E] hover:text-[#18181B] min-h-[32px] px-1 cursor-pointer"
                  >
                    清空
                  </button>
                </div>
                <div className="divide-y divide-[#ECE8E0]">
                  {activeGarments.map((item) => {
                    const selected = item.id === selectedGarmentId;
                    return (
                      <div
                        key={item.id}
                        className={`py-2.5 flex items-center justify-between gap-2 ${
                          selected ? "text-[#18181B]" : ""
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onSelectGarment(selected ? null : item.id)
                          }
                          className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                        >
                          <div className="w-10 h-10 rounded-lg bg-[#F2EFE9] border border-[#E3DFD7] flex items-center justify-center p-1 shrink-0 overflow-hidden">
                            {item.source === "sample" && item.sampleKey ? (
                              <GarmentSvgArt sampleKey={item.sampleKey} />
                            ) : (
                              <img
                                src={item.imageDataUrl}
                                alt={item.name}
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-[#18181B] truncate">
                              {item.name}
                            </div>
                            <div className="text-[11px] text-[#6B675E] truncate">
                              {CATEGORY_LABELS[item.category]} · {item.color}
                              {item.recommendedSize
                                ? ` · 建议 ${item.recommendedSize}`
                                : ""}
                            </div>
                          </div>
                        </button>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              onSelectGarment(selected ? null : item.id)
                            }
                            aria-label={`微调 ${item.name}`}
                            aria-pressed={selected}
                            className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                              selected
                                ? "bg-[#18181B] text-white"
                                : "text-[#5C5A55] hover:bg-[#EFECE6]"
                            }`}
                          >
                            <SlidersHorizontal
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                          </button>
                          <button
                            type="button"
                            onClick={() => onRemoveGarment(item.id)}
                            aria-label={`脱下 ${item.name}`}
                            className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-[#5C5A55] hover:bg-[#FBEFED] hover:text-[#8C2D23] transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Fine-Tune Selected Garment Overlay */}
                {selectedGarment && (
                  <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#E3DFD7] space-y-3">
                    <div className="text-xs font-semibold text-[#18181B] flex items-center justify-between">
                      <span className="truncate">微调：{selectedGarment.name}</span>
                      <button
                        type="button"
                        disabled={isDefaultGarmentAdjustment(
                          selectedGarment.adjustment
                        )}
                        onClick={() =>
                          onUpdateGarmentAdjustment(selectedGarment.id, {
                            ...DEFAULT_ADJUSTMENT,
                          })
                        }
                        className="text-[11px] font-normal text-[#6B675E] hover:text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-default"
                      >
                        重置微调
                      </button>
                    </div>
                    {selectedGarment.stylingTip && (
                      <p className="text-[11px] text-[#5C5A55]">
                        {selectedGarment.fabric} ·{" "}
                        {FIT_LABELS[selectedGarment.fitType]} ·{" "}
                        {SEASON_LABELS[selectedGarment.season]} —{" "}
                        {selectedGarment.stylingTip}
                      </p>
                    )}
                    {(() => {
                      const advice = garmentSizeAdvice(selectedGarment, metrics, gender);
                      if (selectedGarment.source !== "upload") {
                        return (
                          <p className="text-[11px] text-[#5C5A55]" aria-live="polite">
                            按当前身材（{metrics.heightCm}cm / {metrics.weightKg}kg）推荐尺码{" "}
                            <span className="font-semibold text-[#18181B]">{advice.liveSize}</span>
                          </p>
                        );
                      }
                      if (!advice.isStale) return null;
                      return (
                        <div className="flex items-center justify-between gap-3" aria-live="polite">
                          <p className="text-[11px] text-[#5C5A55]">
                            身材已变化：已存尺码 {advice.storedSize}，按当前身材建议{" "}
                            <span className="font-semibold text-[#18181B]">{advice.liveSize}</span>
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                recommendedSize: advice.liveSize,
                              })
                            }
                            className="min-h-[32px] px-3 rounded-lg border border-[#E3DFD7] bg-white text-[11px] font-medium text-[#18181B] hover:bg-[#FAF9F6] whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            更新为 {advice.liveSize}
                          </button>
                        </div>
                      );
                    })()}
                    {selectedGarment.source === "upload" && (
                      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                        <div className="col-span-2">
                          <label
                            htmlFor="garment-name"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            衣物名称（搜索与穿搭清单按此显示）
                          </label>
                          <GarmentNameInput
                            garmentId={selectedGarment.id}
                            name={selectedGarment.name}
                            onCommit={(name) =>
                              onUpdateGarmentMeta(selectedGarment.id, { name })
                            }
                          />
                        </div>
                        <div>
                          <label
                            htmlFor="garment-category"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            类别{selectedGarment.degraded ? "（手动模式可改）" : ""}
                          </label>
                          <select
                            id="garment-category"
                            value={selectedGarment.category}
                            onChange={(e) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                category: e.target.value as GarmentCategory,
                              })
                            }
                            className="w-full min-h-[36px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] cursor-pointer"
                          >
                            {(
                              Object.keys(CATEGORY_LABELS) as GarmentCategory[]
                            ).map((cat) => (
                              <option key={cat} value={cat}>
                                {CATEGORY_LABELS[cat]}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="garment-size"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            推荐尺码
                          </label>
                          <select
                            id="garment-size"
                            value={selectedGarment.recommendedSize ?? "M"}
                            onChange={(e) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                recommendedSize: e.target
                                  .value as ClothingSize,
                              })
                            }
                            className="w-full min-h-[36px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] cursor-pointer"
                          >
                            {(
                              ["XS", "S", "M", "L", "XL", "XXL", "3XL"] as ClothingSize[]
                            ).map((size) => (
                              <option key={size} value={size}>
                                {size}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="garment-fit"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            版型（影响尺码推荐）
                          </label>
                          <select
                            id="garment-fit"
                            value={selectedGarment.fitType}
                            onChange={(e) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                fitType: e.target.value as FitType,
                              })
                            }
                            className="w-full min-h-[36px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] cursor-pointer"
                          >
                            {(Object.keys(FIT_LABELS) as FitType[]).map(
                              (fit) => (
                                <option key={fit} value={fit}>
                                  {FIT_LABELS[fit]}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                        <div>
                          <label
                            htmlFor="garment-season"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            季节（影响一键搭配与穿搭检查）
                          </label>
                          <select
                            id="garment-season"
                            value={selectedGarment.season}
                            onChange={(e) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                season: e.target.value as Season,
                              })
                            }
                            className="w-full min-h-[36px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] cursor-pointer"
                          >
                            {(Object.keys(SEASON_LABELS) as Season[]).map(
                              (season) => (
                                <option key={season} value={season}>
                                  {SEASON_LABELS[season]}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="garment-color"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            颜色（搜索、穿搭检查色板与清单按此显示）
                          </label>
                          <div className="flex items-center gap-2">
                            <input
                              type="color"
                              aria-label="主色色值"
                              value={(
                                normalizeHexColor(selectedGarment.hexColor) ??
                                "#444448"
                              ).toLowerCase()}
                              onChange={(e) =>
                                onUpdateGarmentMeta(selectedGarment.id, {
                                  hexColor: e.target.value,
                                })
                              }
                              className="h-[36px] w-12 shrink-0 rounded-lg border border-[#E3DFD7] bg-white p-1 cursor-pointer"
                            />
                            <div className="flex-1">
                              <GarmentNameInput
                                garmentId={selectedGarment.id}
                                name={selectedGarment.color}
                                inputId="garment-color"
                                maxLength={24}
                                ariaLabel={`颜色名称，原为 ${selectedGarment.color}`}
                                onCommit={(color) =>
                                  onUpdateGarmentMeta(selectedGarment.id, {
                                    color,
                                  })
                                }
                              />
                            </div>
                          </div>
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="garment-fabric"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            面料（搜索与穿搭清单按此显示）
                          </label>
                          <GarmentNameInput
                            garmentId={selectedGarment.id}
                            name={selectedGarment.fabric}
                            inputId="garment-fabric"
                            maxLength={36}
                            ariaLabel={`面料，原为 ${selectedGarment.fabric}`}
                            onCommit={(fabric) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                fabric,
                              })
                            }
                          />
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="garment-style"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            风格标签（顿号分隔，最多 4 个；影响一键搭配与穿搭检查）
                          </label>
                          <GarmentNameInput
                            garmentId={selectedGarment.id}
                            name={selectedGarment.style.join("、")}
                            inputId="garment-style"
                            maxLength={80}
                            ariaLabel={`风格标签，原为 ${selectedGarment.style.join("、")}`}
                            onCommit={(text) => {
                              const style = normalizeGarmentStyleTags(text);
                              if (style) {
                                onUpdateGarmentMeta(selectedGarment.id, {
                                  style,
                                });
                              }
                            }}
                          />
                        </div>
                        <div className="col-span-2">
                          <label
                            htmlFor="garment-styling-tip"
                            className="block text-[11px] text-[#5C5A55] mb-1.5"
                          >
                            搭配提示 / 备注（可搜索；清空即删除提示）
                          </label>
                          <GarmentNameInput
                            garmentId={selectedGarment.id}
                            name={selectedGarment.stylingTip ?? ""}
                            inputId="garment-styling-tip"
                            maxLength={160}
                            allowBlank
                            placeholder="例如：面试穿，配深色直筒裤"
                            ariaLabel={`搭配提示，原为 ${selectedGarment.stylingTip || "无"}`}
                            onCommit={(stylingTip) =>
                              onUpdateGarmentMeta(selectedGarment.id, {
                                stylingTip,
                              })
                            }
                          />
                        </div>
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-x-4 gap-y-3">
                      <div>
                        <label
                          htmlFor="adj-y"
                          className="flex justify-between text-[11px] text-[#5C5A55] mb-1.5"
                        >
                          <span>上下位置</span>
                          <span className="tabular-nums">
                            {selectedGarment.adjustment.offsetY.toFixed(0)}
                          </span>
                        </label>
                        <input
                          id="adj-y"
                          type="range"
                          min={GARMENT_ADJUSTMENT_LIMITS.offsetY.min}
                          max={GARMENT_ADJUSTMENT_LIMITS.offsetY.max}
                          step={0.5}
                          value={selectedGarment.adjustment.offsetY}
                          onChange={(e) =>
                            onUpdateGarmentAdjustment(selectedGarment.id, {
                              offsetY: Number(e.target.value),
                            })
                          }
                          className="studio-slider"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="adj-x"
                          className="flex justify-between text-[11px] text-[#5C5A55] mb-1.5"
                        >
                          <span>左右位置</span>
                          <span className="tabular-nums">
                            {selectedGarment.adjustment.offsetX.toFixed(0)}
                          </span>
                        </label>
                        <input
                          id="adj-x"
                          type="range"
                          min={GARMENT_ADJUSTMENT_LIMITS.offsetX.min}
                          max={GARMENT_ADJUSTMENT_LIMITS.offsetX.max}
                          step={0.5}
                          value={selectedGarment.adjustment.offsetX}
                          onChange={(e) =>
                            onUpdateGarmentAdjustment(selectedGarment.id, {
                              offsetX: Number(e.target.value),
                            })
                          }
                          className="studio-slider"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="adj-scale"
                          className="flex justify-between text-[11px] text-[#5C5A55] mb-1.5"
                        >
                          <span>整体大小</span>
                          <span className="tabular-nums">
                            {Math.round(selectedGarment.adjustment.scale * 100)}%
                          </span>
                        </label>
                        <input
                          id="adj-scale"
                          type="range"
                          min={GARMENT_ADJUSTMENT_LIMITS.scale.min}
                          max={GARMENT_ADJUSTMENT_LIMITS.scale.max}
                          step={0.02}
                          value={selectedGarment.adjustment.scale}
                          onChange={(e) =>
                            onUpdateGarmentAdjustment(selectedGarment.id, {
                              scale: Number(e.target.value),
                            })
                          }
                          className="studio-slider"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="adj-width"
                          className="flex justify-between text-[11px] text-[#5C5A55] mb-1.5"
                        >
                          <span>版型宽窄</span>
                          <span className="tabular-nums">
                            {Math.round(
                              selectedGarment.adjustment.widthScale * 100
                            )}
                            %
                          </span>
                        </label>
                        <input
                          id="adj-width"
                          type="range"
                          min={GARMENT_ADJUSTMENT_LIMITS.widthScale.min}
                          max={GARMENT_ADJUSTMENT_LIMITS.widthScale.max}
                          step={0.02}
                          value={selectedGarment.adjustment.widthScale}
                          onChange={(e) =>
                            onUpdateGarmentAdjustment(selectedGarment.id, {
                              widthScale: Number(e.target.value),
                            })
                          }
                          className="studio-slider"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="adj-opacity"
                          className="flex justify-between text-[11px] text-[#5C5A55] mb-1.5"
                        >
                          <span>不透明度</span>
                          <span className="tabular-nums">
                            {Math.round(
                              selectedGarment.adjustment.opacity * 100
                            )}
                            %
                          </span>
                        </label>
                        <input
                          id="adj-opacity"
                          type="range"
                          min={GARMENT_ADJUSTMENT_LIMITS.opacity.min}
                          max={GARMENT_ADJUSTMENT_LIMITS.opacity.max}
                          step={0.02}
                          value={selectedGarment.adjustment.opacity}
                          onChange={(e) =>
                            onUpdateGarmentAdjustment(selectedGarment.id, {
                              opacity: Number(e.target.value),
                            })
                          }
                          className="studio-slider"
                        />
                      </div>
                      <p className="text-[11px] leading-relaxed text-[#6B675E] self-center">
                        调低不透明度可透出底下的衣物与模特，方便对齐肩线/腰线后再调回。
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Search + category filter: applies to uploads AND samples */}
            <div className="space-y-2.5 pt-2 border-t border-[#E3DFD7]">
              <div className="relative">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B675E]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={wardrobeQuery}
                  onChange={(e) => setWardrobeQuery(e.target.value)}
                  placeholder="搜索衣物：名称 / 颜色 / 风格 / 季节"
                  aria-label="搜索衣物"
                  className="w-full min-h-[40px] rounded-lg border border-[#E3DFD7] bg-white pl-9 pr-9 text-sm text-[#18181B] placeholder:text-[#6B675E] focus:outline-none focus:border-[#18181B]"
                />
                {wardrobeQuery && (
                  <button
                    type="button"
                    onClick={() => setWardrobeQuery("")}
                    aria-label="清除搜索"
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-[#6B675E] hover:text-[#18181B] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {CATEGORY_FILTERS.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(cat.id)}
                    aria-pressed={categoryFilter === cat.id}
                    className={`min-h-[32px] px-2.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                      categoryFilter === cat.id
                        ? "bg-[#18181B] text-white"
                        : "bg-[#F1EEE8] text-[#5C5A55] hover:text-[#18181B]"
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              {isFiltering && (
                <p className="text-[11px] text-[#6B675E]" aria-live="polite">
                  筛选结果：上传 {filteredWardrobe.length}/{customWardrobe.length} 件 · 样衣{" "}
                  {filteredSamples.length}/{SAMPLE_GARMENTS.length} 件（已穿衣物不受筛选影响）
                  <button
                    type="button"
                    onClick={clearGarmentFilter}
                    className="ml-2 underline underline-offset-2 text-[#18181B] cursor-pointer"
                  >
                    清除筛选
                  </button>
                </p>
              )}
            </div>

            {/* User Uploaded Garments */}
            {customWardrobe.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#E3DFD7]">
                <h3 className="text-sm font-semibold text-[#18181B]">
                  已识别衣物（{filteredWardrobe.length}/{customWardrobe.length}）
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {filteredWardrobe.map((item) => {
                    const isWorn = activeGarments.some((g) => g.id === item.id);
                    return (
                      <div key={item.id} className="relative">
                      <button
                        type="button"
                        onClick={() => onToggleGarment(item)}
                        aria-pressed={isWorn}
                        className={`w-full p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          isWorn
                            ? "border-[#18181B] bg-[#FAF9F6]"
                            : "border-[#E3DFD7] hover:border-[#B9B1A3]"
                        }`}
                      >
                        <div className="w-full aspect-square bg-[#F2EFE9] rounded-lg overflow-hidden p-2 flex items-center justify-center">
                          <img
                            src={item.imageDataUrl}
                            alt={item.name}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="mt-2 text-xs font-medium text-[#18181B] truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-[#6B675E] truncate">
                          {CATEGORY_LABELS[item.category]} · {item.color}
                          {item.recommendedSize
                            ? ` · ${item.recommendedSize}`
                            : ""}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteWardrobeGarment(item.id)}
                        aria-label={`删除上传衣物 ${item.name}`}
                        title="删除这件上传衣物"
                        className="absolute top-1.5 right-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/85 text-[#6B675E] hover:text-[#8C2D23] hover:bg-[#FBEFED] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      </div>
                    );
                  })}
                </div>
                {filteredWardrobe.length === 0 && (
                  <p className="text-xs text-[#6B675E] py-2">
                    没有符合筛选的上传衣物。
                  </p>
                )}
              </div>
            )}

            {/* Built-in Sample Garments */}
            <div className="space-y-3 pt-2 border-t border-[#E3DFD7]">
              <h3 className="text-sm font-semibold text-[#18181B]">
                样衣快速试穿（{filteredSamples.length}/{SAMPLE_GARMENTS.length}）
              </h3>

              <div className="grid grid-cols-2 gap-2.5">
                {filteredSamples.map((item) => {
                  const isWorn = activeGarments.some((g) => g.id === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onToggleGarment(item)}
                      aria-pressed={isWorn}
                      className={`p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                        isWorn
                          ? "border-[#18181B] bg-[#FAF9F6]"
                          : "border-[#E3DFD7] hover:border-[#B9B1A3]"
                      }`}
                    >
                      <div className="w-full aspect-[4/3] bg-[#F4F2EC] rounded-lg flex items-center justify-center p-2 relative">
                        {item.sampleKey && (
                          <GarmentSvgArt
                            sampleKey={item.sampleKey}
                            className="w-full h-full"
                          />
                        )}
                        {isWorn && (
                          <span
                            aria-hidden="true"
                            className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[#18181B] text-white flex items-center justify-center"
                          >
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div className="mt-2 text-xs font-semibold text-[#18181B] truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-[#6B675E] truncate">
                        {CATEGORY_LABELS[item.category]} · {item.color}
                      </div>
                    </button>
                  );
                })}
              </div>
              {filteredSamples.length === 0 && (
                <p className="text-xs text-[#6B675E] py-2">
                  没有符合筛选的样衣，
                  <button
                    type="button"
                    onClick={clearGarmentFilter}
                    className="underline underline-offset-2 text-[#18181B] cursor-pointer"
                  >
                    清除筛选
                  </button>
                  查看全部。
                </p>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: SAVED LOOKS */}
        {activeTab === "looks" && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#18181B]">
                已保存穿搭（{savedLooks.length}）
              </h2>
              <button
                type="button"
                onClick={onSaveLook}
                className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] text-white text-xs font-medium hover:bg-[#2E2E33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {justSaved ? (
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{justSaved ? "已保存" : "保存当前"}</span>
              </button>
            </div>

            {savedLooks.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="relative flex-1 min-w-0">
                    <Search
                      className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#6B675E]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={lookQuery}
                      onChange={(e) => setLookQuery(e.target.value)}
                      placeholder="搜索穿搭：名称 / 衣物 / 置顶"
                      aria-label="搜索已保存穿搭"
                      className="w-full min-h-[40px] rounded-lg border border-[#E3DFD7] bg-white pl-9 pr-9 text-sm text-[#18181B] placeholder:text-[#6B675E] focus:outline-none focus:border-[#18181B]"
                    />
                    {lookQuery && (
                      <button
                        type="button"
                        onClick={() => setLookQuery("")}
                        aria-label="清除穿搭搜索"
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-md text-[#6B675E] hover:text-[#18181B] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                  <select
                    value={lookSort}
                    onChange={(e) => setLookSort(e.target.value as SavedLookSort)}
                    aria-label="穿搭排序"
                    className="min-h-[40px] rounded-lg border border-[#E3DFD7] bg-white px-2 text-sm text-[#18181B] shrink-0 cursor-pointer"
                  >
                    <option value="newest">最新</option>
                    <option value="oldest">最早</option>
                    <option value="title">名称</option>
                  </select>
                </div>
                {isFilteringLooks && (
                  <p className="text-[11px] text-[#6B675E]" aria-live="polite">
                    找到 {visibleLooks.length} / {savedLooks.length} 套
                  </p>
                )}
                <p className="text-[11px] text-[#6B675E]">
                  置顶穿搭排在前面，保存新穿搭时优先保留，不被挤掉。
                </p>
              </div>
            )}

            {savedLooks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D3CDC2] p-6 text-center text-xs text-[#6B675E] leading-relaxed">
                还没有保存的穿搭记录。
                <br />
                选好模特、调整身材并搭配衣物后，点击右上角“保存穿搭”即可收藏。
              </div>
            ) : visibleLooks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D3CDC2] p-6 text-center text-xs text-[#6B675E] leading-relaxed">
                没有匹配「{lookQuery.trim()}」的穿搭。
                <br />
                <button
                  type="button"
                  onClick={() => setLookQuery("")}
                  className="mt-1 font-medium text-[#18181B] underline underline-offset-2 cursor-pointer"
                >
                  清除搜索，查看全部 {savedLooks.length} 套
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#ECE8E0]">
                {visibleLooks.map((look) => {
                  const lookModel = MODELS.find(
                    (m) => m.gender === look.gender && m.bodyType === look.bodyType
                  );
                  return (
                    <div
                      key={look.id}
                      className="py-3.5 flex items-center gap-3"
                    >
                      <div className="w-12 h-16 rounded-lg bg-[#EFECE6] overflow-hidden shrink-0">
                        {lookModel && (
                          <img
                            src={lookModel.imageUrl}
                            alt={look.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        {editingLookId === look.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={lookTitleDraft}
                              autoFocus
                              maxLength={LOOK_TITLE_MAX_CHARS}
                              aria-label={`穿搭新名称，原名 ${look.title}`}
                              onChange={(e) => setLookTitleDraft(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") commitRenameLook(look.id);
                                if (e.key === "Escape") setEditingLookId(null);
                              }}
                              className="min-w-0 flex-1 h-[30px] px-2 text-xs font-semibold rounded-md border border-[#18181B] bg-white text-[#18181B] outline-none"
                            />
                            <button
                              type="button"
                              disabled={!normalizeLookTitle(lookTitleDraft)}
                              onClick={() => commitRenameLook(look.id)}
                              className="min-h-[30px] px-2 text-xs font-medium rounded-md bg-[#18181B] text-white disabled:opacity-40 whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              保存
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingLookId(null)}
                              className="min-h-[30px] px-2 text-xs font-medium rounded-md border border-[#E3DFD7] whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              取消
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="text-xs font-semibold text-[#18181B] truncate">
                              {look.title}
                            </span>
                            {look.pinned && (
                              <span className="shrink-0 rounded bg-[#18181B] px-1 py-px text-[10px] font-medium text-white">
                                置顶
                              </span>
                            )}
                          </div>
                        )}
                        <div className="text-[11px] text-[#6B675E] tabular-nums mt-0.5 truncate">
                          {look.gender === "female" ? "女模" : "男模"} ·{" "}
                          {look.bodyType === "slim"
                            ? "偏瘦"
                            : look.bodyType === "muscular"
                              ? "偏胖"
                              : "强壮"}{" "}
                          · {look.metrics.heightCm}cm · {look.metrics.weightKg}kg
                        </div>
                        <div className="text-[11px] text-[#7A766D] mt-0.5 truncate">
                          {look.garments.length > 0
                            ? look.garments.map((g) => g.name).join(" + ")
                            : "基础打底造型"}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onLoadLook(look)}
                          className="min-h-[34px] px-2.5 text-xs font-medium rounded-md border border-[#E3DFD7] text-[#18181B] hover:border-[#18181B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          载入
                        </button>
                        <button
                          type="button"
                          onClick={() => onTogglePinLook(look.id)}
                          aria-pressed={!!look.pinned}
                          aria-label={
                            look.pinned
                              ? `取消置顶穿搭 ${look.title}`
                              : `置顶穿搭 ${look.title}`
                          }
                          className={`min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                            look.pinned
                              ? "bg-[#18181B] text-white hover:bg-[#2E2E33]"
                              : "text-[#6B675E] hover:text-[#18181B] hover:bg-[#EFECE6]"
                          }`}
                        >
                          <Pin
                            className="w-3.5 h-3.5"
                            fill={look.pinned ? "currentColor" : "none"}
                            aria-hidden="true"
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLookId(look.id);
                            setLookTitleDraft(look.title);
                          }}
                          aria-label={`重命名穿搭 ${look.title}`}
                          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-[#6B675E] hover:text-[#18181B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCopyLook(look)}
                          aria-label={`复制穿搭清单 ${look.title}`}
                          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-[#6B675E] hover:text-[#18181B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                        >
                          {copyState?.id === look.id && copyState.ok ? (
                            <Check className="w-3.5 h-3.5 text-[#2F6B3A]" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteLook(look.id)}
                          aria-label={`删除穿搭 ${look.title}`}
                          className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-[#6B675E] hover:text-[#8C2D23] hover:bg-[#FBEFED] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            {copyState && (
              <p role="status" aria-live="polite" className={`text-[11px] font-medium ${copyState.ok ? "text-[#2F6B3A]" : "text-[#8C2D23]"}`}>
                {copyState.ok ? "穿搭清单已复制，可粘贴到聊天或订单备注。" : "复制失败，请长按清单内容手动复制或更换浏览器重试。"}
              </p>
            )}
            {/* On-device data: uploads/looks/session live only in this
                browser; give one confirmed action to remove them all
                instead of deleting item by item. */}
            <div className="border-t border-[#ECE8E0] pt-4 space-y-2">
              <h3 className="text-xs font-semibold text-[#18181B]">本机数据</h3>
              <p className="text-[11px] text-[#6B675E] leading-relaxed">
                上传衣物 {customWardrobe.length} 件、已保存穿搭 {savedLooks.length}{" "}
                套与试衣偏好保存在本机浏览器。清除后上传图片与穿搭记录不可恢复，
                模特/身材/Pose 恢复默认；内置示例衣物不受影响。换设备或清除前，
                先导出备份；导入会合并衣物与穿搭（重复跳过，不覆盖现有数据）
                并恢复备份中的试衣偏好。
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBackupState(null);
                    onExportLocalData();
                  }}
                  className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E3DFD7] text-xs font-medium hover:border-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>导出备份</span>
                </button>
                <button
                  type="button"
                  disabled={isAnalyzing || importingBackup}
                  onClick={() => backupInputRef.current?.click()}
                  className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E3DFD7] text-xs font-medium hover:border-[#18181B] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{importingBackup ? "导入中…" : "导入备份"}</span>
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  className="hidden"
                  aria-label="选择 FittingRoom 备份文件"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setImportingBackup(true);
                    setJustCleared(false);
                    void onImportLocalData(file)
                      .then((result) => setBackupState(result))
                      .catch(() =>
                        setBackupState({
                          ok: false,
                          message: "导入失败，未做任何更改，请重试。",
                        })
                      )
                      .finally(() => setImportingBackup(false));
                  }}
                />
              </div>
              {backupState && (
                <p
                  role="status"
                  aria-live="polite"
                  className={`text-[11px] font-medium ${backupState.ok ? "text-[#2F6B3A]" : "text-[#8C2D23]"}`}
                >
                  {backupState.message}
                </p>
              )}
              {justCleared && !summarizeLocalData({ customWardrobe, savedLooks, activeGarments }).hasLocalData ? (
                <p role="status" className="text-[11px] font-medium text-[#2F6B3A]">
                  已清除本机上传衣物、穿搭记录与试衣偏好。
                </p>
              ) : confirmingClear ? (
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium text-[#8C2D23]">确认清除？不可撤销。</span>
                  <button
                    type="button"
                    disabled={isAnalyzing}
                    onClick={() => {
                      onClearLocalData();
                      setConfirmingClear(false);
                      setJustCleared(true);
                    }}
                    className="min-h-[34px] px-3 rounded-lg bg-[#8C2D23] text-white text-xs font-medium disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    确认清除
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingClear(false)}
                    className="min-h-[34px] px-3 rounded-lg border border-[#E3DFD7] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    取消
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isAnalyzing}
                  onClick={() => {
                    setJustCleared(false);
                    setConfirmingClear(true);
                  }}
                  className="min-h-[34px] px-3 inline-flex items-center gap-1.5 rounded-lg border border-[#E3DFD7] text-xs font-medium text-[#8C2D23] hover:border-[#8C2D23] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{isAnalyzing ? "识别中，完成后可清除" : "清除本机数据"}</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
