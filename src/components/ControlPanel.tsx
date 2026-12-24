import React, { useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Loader2,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  type BodyMetrics,
  type BodyTransform,
  type BodyType,
  CATEGORY_LABELS,
  FIT_LABELS,
  type GarmentCategory,
  type GarmentItem,
  type Gender,
  type ModelPersona,
  MODELS,
  PERSONAS,
  recommendGarmentSize,
  SAMPLE_GARMENTS,
  type SavedLook,
  SEASON_LABELS,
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
  onUpdateGarmentAdjustment: (
    id: string,
    patch: Partial<GarmentItem["adjustment"]>
  ) => void;
  onUploadFile: (file: File) => void;
  isAnalyzing: boolean;
  uploadError: string | null;
  onDismissError: () => void;
  savedLooks: SavedLook[];
  onSaveLook: () => void;
  onLoadLook: (look: SavedLook) => void;
  onDeleteLook: (id: string) => void;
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
];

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
  onUpdateGarmentAdjustment,
  onUploadFile,
  isAnalyzing,
  uploadError,
  onDismissError,
  savedLooks,
  onSaveLook,
  onLoadLook,
  onDeleteLook,
  justSaved,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [categoryFilter, setCategoryFilter] = useState<"all" | GarmentCategory>("all");
  const [isDragOver, setIsDragOver] = useState(false);

  const genderModels = MODELS.filter((m) => m.gender === gender);
  const genderPersonas = PERSONAS.filter((p) => p.gender === gender);
  const selectedGarment =
    activeGarments.find((g) => g.id === selectedGarmentId) ?? null;

  const filteredSamples =
    categoryFilter === "all"
      ? SAMPLE_GARMENTS
      : SAMPLE_GARMENTS.filter((item) => item.category === categoryFilter);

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
                  <span className="text-sm font-semibold text-[#18181B] tabular-nums">
                    {metrics.heightCm} cm
                  </span>
                </div>
                <input
                  id="metric-height"
                  type="range"
                  min={155}
                  max={195}
                  step={1}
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
                  <span className="text-sm font-semibold text-[#18181B] tabular-nums">
                    {metrics.weightKg} kg
                  </span>
                </div>
                <input
                  id="metric-weight"
                  type="range"
                  min={42}
                  max={105}
                  step={1}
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
                  <span>壮硕 105 kg</span>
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
                  <span className="text-sm font-semibold text-[#18181B] tabular-nums">
                    {metrics.shoulderCm} cm
                  </span>
                </div>
                <input
                  id="metric-shoulder"
                  type="range"
                  min={35}
                  max={56}
                  step={0.5}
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
                  <span className="text-sm font-semibold text-[#18181B] tabular-nums">
                    {metrics.waistCm} cm
                  </span>
                </div>
                <input
                  id="metric-waist"
                  type="range"
                  min={56}
                  max={104}
                  step={1}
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
            {/* Upload Dropzone */}
            <div>
              <h2 className="text-sm font-semibold text-[#18181B] mb-2">
                上传衣物智能识别
              </h2>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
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
                        onClick={() =>
                          onUpdateGarmentAdjustment(selectedGarment.id, {
                            offsetX: 0,
                            offsetY: 0,
                            scale: 1,
                            widthScale: 1,
                          })
                        }
                        className="text-[11px] font-normal text-[#6B675E] hover:text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        重置位置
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
                          min={-15}
                          max={20}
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
                          min={-15}
                          max={15}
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
                          min={0.65}
                          max={1.45}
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
                          min={0.75}
                          max={1.35}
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
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* User Uploaded Garments */}
            {customWardrobe.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-[#E3DFD7]">
                <h3 className="text-sm font-semibold text-[#18181B]">
                  已识别衣物（{customWardrobe.length}）
                </h3>
                <div className="grid grid-cols-2 gap-2.5">
                  {customWardrobe.map((item) => {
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
                    );
                  })}
                </div>
              </div>
            )}

            {/* Built-in Sample Garments */}
            <div className="space-y-3 pt-2 border-t border-[#E3DFD7]">
              <h3 className="text-sm font-semibold text-[#18181B]">
                样衣快速试穿
              </h3>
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

            {savedLooks.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#D3CDC2] p-6 text-center text-xs text-[#6B675E] leading-relaxed">
                还没有保存的穿搭记录。
                <br />
                选好模特、调整身材并搭配衣物后，点击右上角“保存穿搭”即可收藏。
              </div>
            ) : (
              <div className="divide-y divide-[#ECE8E0]">
                {savedLooks.map((look) => {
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
                        <div className="text-xs font-semibold text-[#18181B] truncate">
                          {look.title}
                        </div>
                        <div className="text-[11px] text-[#6B675E] tabular-nums mt-0.5 truncate">
                          {look.gender === "female" ? "女模" : "男模"} ·{" "}
                          {look.bodyType === "slim"
                            ? "偏瘦"
                            : look.bodyType === "muscular"
                              ? "壮硕"
                              : "标准"}{" "}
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
          </div>
        )}
      </div>
    </aside>
  );
};
