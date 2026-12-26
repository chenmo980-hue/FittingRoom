import React, { useEffect, useRef } from "react";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useSpring,
  useTransform,
} from "motion/react";

/** Spring-animated metric readout: slider changes glide, never jump. */
const AnimatedMetric: React.FC<{ value: number; unit: string }> = ({
  value,
  unit,
}) => {
  const mv = useMotionValue(value);
  const spring = useSpring(mv, { stiffness: 260, damping: 28 });
  const text = useTransform(spring, (v) => `${Math.round(v)} ${unit}`);
  useEffect(() => {
    mv.set(value);
  }, [value, mv]);
  return <motion.span className="text-sm font-semibold tabular-nums">{text}</motion.span>;
};
import { Loader2, RotateCcw, Upload, X } from "lucide-react";
import {
  type BodyMetrics,
  type BodyType,
  type Gender,
  MODELS,
} from "../utils/fittingMath";

interface MobileFittingSkeletonProps {
  gender: Gender;
  onChangeGender: (gender: Gender) => void;
  bodyType: BodyType;
  onChangeBodyType: (bodyType: BodyType) => void;
  metrics: BodyMetrics;
  onChangeMetrics: (metrics: BodyMetrics) => void;
  onResetMetrics: () => void;
  onUploadFile: (file: File) => void;
  isAnalyzing: boolean;
  uploadError: string | null;
  onDismissError: () => void;
  uploadNotice?: string | null;
  onDismissNotice?: () => void;
  activeGarmentCount: number;
}

/**
 * Mobile-first fitting skeleton (frontend UI, first deliverable).
 *
 * The stage and Pose strip live in StudioStage; this card puts the other
 * three first-screen controls — model selection, height/weight sliders and
 * garment upload — directly under the stage on phones, so the core loop
 * (pick model -> adjust body -> upload -> pose) needs no bottom sheet.
 * Desktop keeps the persistent ControlPanel, hence `lg:hidden`.
 * All state stays in App; this component is purely presentational.
 */
export const MobileFittingSkeleton: React.FC<MobileFittingSkeletonProps> = ({
  gender,
  onChangeGender,
  bodyType,
  onChangeBodyType,
  metrics,
  onChangeMetrics,
  onResetMetrics,
  onUploadFile,
  isAnalyzing,
  uploadError,
  onDismissError,
  uploadNotice,
  onDismissNotice,
  activeGarmentCount,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const genderModels = MODELS.filter((m) => m.gender === gender);

  return (
    <section
      aria-label="移动端试衣控制"
      data-testid="mobile-fitting-skeleton"
      className="lg:hidden mt-3 rounded-2xl border border-[#E3DFD7] bg-white p-4 flex flex-col gap-4"
    >
      {/* Model selection: gender segmented control + body-type chips */}
      <div>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-[#18181B]">选模特</h2>
          <div
            role="group"
            aria-label="模特性别"
            className="flex items-center gap-1 p-1 bg-[#EAE6DE] rounded-lg"
          >
            {(
              [
                { id: "female", label: "女模" },
                { id: "male", label: "男模" },
              ] as const
            ).map((item) => {
              const active = gender === item.id;
              return (
                <motion.button
                  key={item.id}
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onChangeGender(item.id)}
                  aria-pressed={active}
                  className={`relative min-h-[36px] px-4 text-xs font-medium rounded-md cursor-pointer ${
                    active ? "text-[#18181B]" : "text-[#5C5A55]"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="gender-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 34 }}
                      className="absolute inset-0 bg-white rounded-md shadow-xs"
                    />
                  )}
                  <span className="relative">{item.label}</span>
                </motion.button>
              );
            })}
          </div>
        </div>

        <div
          role="group"
          aria-label="模特身材"
          className="mt-2.5 grid grid-cols-3 gap-1.5"
        >
          {genderModels.map((m) => {
            const active = bodyType === m.bodyType;
            return (
              <motion.button
                key={m.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onChangeBodyType(m.bodyType)}
                aria-pressed={active}
                className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-center transition-colors cursor-pointer ${
                  active
                    ? "bg-[#18181B] text-white border-[#18181B]"
                    : "bg-white text-[#18181B] border-[#E3DFD7]"
                }`}
              >
                <span className="block text-xs font-semibold leading-tight">
                  {m.bodyTypeLabel}
                </span>
                <span
                  className={`block text-[10px] tabular-nums leading-tight mt-0.5 ${
                    active ? "text-white/70" : "text-[#7A766D]"
                  }`}
                >
                  {m.defaultMetrics.heightCm}cm · {m.defaultMetrics.weightKg}kg
                </span>
              </motion.button>
            );
          })}
        </div>
      </div>

      {/* Height / weight sliders (ranges match ControlPanel) */}
      <div className="flex flex-col gap-3.5">
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="mobile-metric-height"
              className="text-sm font-medium text-[#18181B]"
            >
              身高
            </label>
            <AnimatedMetric value={metrics.heightCm} unit="cm" />
          </div>
          <input
            id="mobile-metric-height"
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
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label
              htmlFor="mobile-metric-weight"
              className="text-sm font-medium text-[#18181B]"
            >
              体重（胖瘦）
            </label>
            <AnimatedMetric value={metrics.weightKg} unit="kg" />
          </div>
          <input
            id="mobile-metric-weight"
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
        </div>

        <button
          type="button"
          onClick={onResetMetrics}
          className="self-start min-h-[36px] inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5A55] cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          恢复默认身材
        </button>
      </div>

      {/* Garment upload */}
      <div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={isAnalyzing}
          className="hidden"
          aria-label="上传衣物图片"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadFile(file);
            e.target.value = "";
          }}
        />
        <button
          type="button"
          disabled={isAnalyzing}
          onClick={() => fileInputRef.current?.click()}
          className="w-full min-h-[48px] rounded-xl bg-[#18181B] text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
        >
          {isAnalyzing ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="w-4 h-4" aria-hidden="true" />
          )}
          {isAnalyzing
            ? "识别衣物中…"
            : activeGarmentCount > 0
              ? "再上传一件衣物试穿"
              : "上传衣物试穿"}
        </button>
        <p className="mt-1.5 text-[11px] text-[#7A766D] text-center">
          支持 JPG / PNG / WebP，单张不超过 8MB
        </p>

        <AnimatePresence>
        {uploadNotice && (
          <motion.div
            key="upload-notice"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            role="status"
            className="mt-2.5 flex items-start justify-between gap-2 rounded-lg bg-[#FBF6EC] border border-[#EADFC4] px-3 py-2.5 text-xs text-[#7A5C1E]"
          >
            <span>{uploadNotice}</span>
            <button
              type="button"
              onClick={onDismissNotice}
              aria-label="关闭降级提示"
              className="shrink-0 min-h-[28px] min-w-[28px] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}

        {uploadError && (
          <motion.div
            key="upload-error"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            role="alert"
            className="mt-2.5 flex items-start justify-between gap-2 rounded-lg bg-[#FBF1EC] border border-[#EFD5C8] px-3 py-2.5 text-xs text-[#8A4B2A]"
          >
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={onDismissError}
              aria-label="关闭上传错误提示"
              className="shrink-0 min-h-[28px] min-w-[28px] inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </motion.div>
        )}
        </AnimatePresence>
      </div>
    </section>
  );
};
