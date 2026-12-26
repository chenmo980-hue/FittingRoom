import React, { useRef, useState } from "react";
import { motion } from "motion/react";
import { Pause, Play, RotateCcw, Move } from "lucide-react";
import {
  type BodyMetrics,
  type BodyTransform,
  CATEGORY_LABELS,
  anchoredOverlay,
  computeTurntablePresentation,
  stepAngleByKey,
  type GarmentItem,
  type ModelSpec,
  type PersonaSpec,
  type PoseId,
  POSES,
} from "../utils/fittingMath";
import { GarmentSvgArt } from "./GarmentSvgArt";
import { Stage3D } from "./Stage3D";

export type StageMode = "simulation" | "3d";

interface StudioStageProps {
  stageMode: StageMode;
  onChangeStageMode: (mode: StageMode) => void;
  model: ModelSpec;
  persona: PersonaSpec;
  metrics: BodyMetrics;
  bodyTransform: BodyTransform;
  poseId: PoseId;
  onSelectPose: (poseId: PoseId) => void;
  angleDeg: number;
  onChangeAngle: (deg: number) => void;
  onAnimateAngle: (deg: number) => void;
  isAutoSpin: boolean;
  onToggleAutoSpin: () => void;
  garments: GarmentItem[];
  selectedGarmentId: string | null;
  onSelectGarment: (id: string | null) => void;
  onResetPoseAndAngle: () => void;
  isMobileCompact?: boolean;
}

const QUICK_ANGLES = [
  { label: "正面", deg: 0 },
  { label: "45°", deg: 45 },
  { label: "侧面", deg: 90 },
  { label: "背面", deg: 180 },
  { label: "270°", deg: 270 },
];

export const StudioStage: React.FC<StudioStageProps> = ({
  stageMode,
  onChangeStageMode,
  model,
  persona,
  metrics,
  bodyTransform,
  poseId,
  onSelectPose,
  angleDeg,
  onChangeAngle,
  onAnimateAngle,
  isAutoSpin,
  onToggleAutoSpin,
  garments,
  selectedGarmentId,
  onSelectGarment,
  onResetPoseAndAngle,
}) => {
  const dragStartRef = useRef<{ x: number; startAngle: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [imgError, setImgError] = useState(false);

  const pose = POSES.find((p) => p.id === poseId) ?? POSES[0];
  const turntable = computeTurntablePresentation(angleDeg, pose);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    if (isAutoSpin) onToggleAutoSpin();
    dragStartRef.current = { x: e.clientX, startAngle: angleDeg };
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const nextAngle = dragStartRef.current.startAngle + dx * 0.65;
    onChangeAngle(nextAngle);
  };

  const handlePointerUp = () => {
    dragStartRef.current = null;
    setIsDragging(false);
  };

  // Keyboard 360° rotation (drag-only before): arrows step, Shift coarser,
  // PageUp/Down jump 45°, Home/End front/back. Unhandled keys pass through.
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest("button")) return;
    const next = stepAngleByKey(angleDeg, e.key, e.shiftKey);
    if (next === null) return;
    e.preventDefault();
    if (isAutoSpin) onToggleAutoSpin();
    onChangeAngle(next);
  };

  const sortedGarments = [...garments].sort((a, b) => {
    const order = { bottom: 1, top: 2, dress: 3, set: 4, outerwear: 5 };
    return order[a.category] - order[b.category];
  });

  // Back view subtly darkens and shows tasteful studio silhouette cue so 360 rotation feels physical
  const modelFilter = `${persona.filterCss} brightness(${
    turntable.isBackFacing ? 0.88 : 1 - turntable.silhouetteShadowOpacity * 0.35
  })`;

  return (
    <section
      aria-label="虚拟试衣舞台"
      data-testid="studio-stage"
      data-pose={poseId}
      data-stage-mode={stageMode}
      data-angle={turntable.normalizedAngle}
      className="flex flex-col w-full"
    >
      {/* Main Studio Cyclorama Stage */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="group"
        aria-label={`试衣舞台，当前${turntable.viewLabel} ${turntable.normalizedAngle} 度。拖动或用左右方向键旋转模特，Shift 加方向键步进更大，Home 回正面，End 到背面`}
        className={`studio-cyclorama relative w-full h-[54vh] min-h-[380px] max-h-[680px] lg:h-[calc(100vh-196px)] lg:min-h-[540px] rounded-2xl overflow-hidden border border-[#E3DFD7] select-none touch-pan-y outline-none focus-visible:ring-2 focus-visible:ring-[#18181B] focus-visible:ring-offset-2 ${
          isDragging ? "cursor-grabbing" : "cursor-grab"
        }`}
      >
        {/* Dynamic Studio Key Light Overlay */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-200"
          style={{
            background: `radial-gradient(ellipse 56% 70% at ${turntable.lightingGradientX}% 28%, rgba(255,255,255,0.48) 0%, rgba(255,255,255,0) 70%)`,
          }}
        />

        {/* Quiet top-left editorial identity line (zero pills, zero fake telemetry) */}
        <div className="pointer-events-none absolute top-3.5 left-4 right-4 z-30 flex items-start justify-between gap-3">
          <div className="text-xs leading-relaxed text-[#5C5A55] min-w-0">
            <div className="font-semibold text-[#18181B] text-sm tracking-tight truncate">
              {persona.name}
            </div>
            <div className="flex items-center gap-x-1.5 tabular-nums whitespace-nowrap">
              <span>{model.gender === "female" ? "女模" : "男模"}</span>
              <span aria-hidden="true">·</span>
              <span>{model.bodyTypeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{metrics.heightCm}cm</span>
              <span aria-hidden="true">·</span>
              <span>{metrics.weightKg}kg</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
            <span
              className="text-xs font-medium text-[#18181B] tabular-nums pr-1 whitespace-nowrap shrink-0"
              aria-live="polite"
            >
              {turntable.viewLabel} {turntable.normalizedAngle}°
            </span>
            <button
              type="button"
              onClick={onToggleAutoSpin}
              aria-label={isAutoSpin ? "暂停视角模拟" : "开启视角模拟自动旋转"}
              aria-pressed={isAutoSpin}
              className={`min-h-[36px] min-w-[36px] px-2.5 inline-flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isAutoSpin
                  ? "bg-[#18181B] text-white"
                  : "bg-white/80 text-[#18181B] hover:bg-white border border-[#DED9CE]"
              }`}
            >
              {isAutoSpin ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {isAutoSpin ? "暂停" : "视角模拟"}
              </span>
            </button>
            <button
              type="button"
              onClick={onResetPoseAndAngle}
              aria-label="重置视角与姿势"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-white/80 text-[#18181B] hover:bg-white border border-[#DED9CE] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Turntable Floor Plane */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-6 left-1/2 -translate-x-1/2 w-[78%] max-w-[440px] h-[68px]"
        >
          <div className="studio-floor w-full h-full rounded-[50%] border border-[#D4CEC2]/80" />
          <svg
            viewBox="0 0 360 72"
            className="absolute inset-0 w-full h-full opacity-55"
            fill="none"
          >
            <ellipse
              cx="180"
              cy="36"
              rx="172"
              ry="31"
              stroke="#B8B0A2"
              strokeWidth="1"
              strokeDasharray="3 5"
            />
            <ellipse
              cx="180"
              cy="36"
              rx="132"
              ry="22"
              stroke="#C9C2B6"
              strokeWidth="0.75"
            />
            {/* Front degree marker rotating along the turntable ellipse */}
            <circle
              cx={
                180 +
                Math.sin((turntable.normalizedAngle * Math.PI) / 180) * 172
              }
              cy={
                36 + Math.cos((turntable.normalizedAngle * Math.PI) / 180) * 31
              }
              r="3.5"
              fill="#18181B"
            />
          </svg>
        </div>

        {/* Soft Dynamic Contact Shadow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute bottom-10 left-1/2 h-5 rounded-[50%] bg-[#4A463E]/22 blur-md transition-transform duration-200 motion-safe-transform"
          style={{
            width: `${Math.round(146 * bodyTransform.scaleX * pose.shadowScaleX)}px`,
            transform: `translateX(-50%) skewX(${pose.shadowSkewDeg}deg)`,
          }}
        />

        {/* Perspective Wrapper for Model + Garments (2.5D only; the 3D
            stage replaces the photo so the GLB is not double-exposed) */}
        {stageMode === "simulation" && (
        <div
          className="absolute inset-0 flex items-end justify-center pt-11 pb-8"
          style={{ perspective: "1400px" }}
        >
          <div
            className={`relative h-full aspect-[3/4] max-w-[90%] ${
              isDragging
                ? ""
                : "transition-transform duration-300 ease-out motion-safe-transform"
            }`}
            style={{
              transformOrigin: "50% 94%",
              transform: `
                translate3d(${pose.translateX}px, ${pose.translateY}px, 0)
                rotateY(${(turntable.rotateYDeg * 0.45).toFixed(2)}deg)
                rotateZ(${pose.tiltDeg}deg)
                scale(${pose.scale})
                scaleX(${bodyTransform.scaleX * (0.9 + (turntable.scaleXParallax - 0.84) * 0.625)})
                scaleY(${bodyTransform.scaleY})
              `,
            }}
          >
            {/* Base Photorealistic Model with seamless radial studio vignette mask */}
            {!imgError ? (
              <img
                src={model.imageUrl}
                alt={`${persona.name} ${model.gender === "female" ? "女模" : "男模"} ${model.bodyTypeLabel}身形`}
                referrerPolicy="no-referrer"
                draggable={false}
                onError={() => setImgError(true)}
                className="w-full h-full object-contain object-bottom transition-[filter] duration-200"
                style={{
                  filter: modelFilter,
                  paddingBottom: `${model.footOffsetPx}px`,
                  maskImage:
                    "radial-gradient(ellipse 68% 92% at 50% 52%, black 62%, transparent 98%)",
                  WebkitMaskImage:
                    "radial-gradient(ellipse 68% 92% at 50% 52%, black 62%, transparent 98%)",
                }}
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-[#ECE8E0] text-[#5C5A55] rounded-xl p-4 text-center">
                <span className="text-sm font-medium">{persona.name}</span>
                <span className="text-xs mt-1">
                  {model.bodyTypeLabel}身材 · {metrics.heightCm}cm
                </span>
              </div>
            )}

            {/* Studio Rim Light Accent on Rotation */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-xl mix-blend-soft-light transition-opacity duration-200"
              style={{
                opacity: turntable.rimHighlightOpacity,
                background:
                  turntable.rotateYDeg >= 0
                    ? `linear-gradient(90deg, transparent 58%, ${persona.rimTint} 90%, transparent 100%)`
                    : `linear-gradient(270deg, transparent 58%, ${persona.rimTint} 90%, transparent 100%)`,
              }}
            />

            {/* Worn Garment Overlay Layers */}
            {sortedGarments.map((garment) => {
              const box = anchoredOverlay(garment, model);
              const isSelected = selectedGarmentId === garment.id;
              return (
                <button
                  key={garment.id}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectGarment(isSelected ? null : garment.id);
                  }}
                  aria-label={`选择已穿戴衣物 ${garment.name}`}
                  style={{
                    top: `${box.topPct}%`,
                    left: `${box.leftPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                    zIndex: box.zIndex,
                    opacity: turntable.isBackFacing
                      ? garment.adjustment.opacity * 0.9
                      : garment.adjustment.opacity,
                    filter: `brightness(${turntable.isBackFacing ? 0.88 : 1}) drop-shadow(0 6px 10px rgba(24,24,27,0.16))`,
                  }}
                  className={`absolute flex items-center justify-center rounded-md transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#8A6E52] ${
                    isSelected
                      ? "outline-1 outline-dashed outline-[#8A6E52]/80"
                      : "hover:outline-1 hover:outline-dashed hover:outline-[#18181B]/25"
                  }`}
                >
                  {garment.source === "sample" && garment.sampleKey ? (
                    <GarmentSvgArt
                      sampleKey={garment.sampleKey}
                      className="w-full h-full"
                    />
                  ) : garment.imageDataUrl ? (
                    <img
                      src={garment.imageDataUrl}
                      alt={garment.name}
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className="w-full h-full object-contain pointer-events-none"
                    />
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
        )}

        {/* Quiet bottom drag hint */}
        <div className="pointer-events-none absolute bottom-2.5 left-4 right-4 z-20 flex items-center justify-between text-[11px] text-[#6B675E]">
          <span className="inline-flex items-center gap-1">
            <Move className="w-3 h-3" aria-hidden="true" />
            <span>{stageMode === "3d" ? "左右拖动 · 3D 真模" : "左右拖动 · 视角模拟"}</span>
          </span>
          <span className="tabular-nums truncate max-w-[58%] text-right">
            {stageMode === "3d"
              ? "GLB 真模渲染"
              : turntable.isBackFacing
                ? "视角模拟 · 正面实拍底图"
              : garments.length > 0
                ? garments.map((g) => CATEGORY_LABELS[g.category]).join(" + ")
                : "基础打底 · 等待试穿"}
          </span>
        </div>

        {/* Ronald 3D stage: real GLB rendering when the asset is
            delivered, honest waiting state until then. */}
        {stageMode === "3d" && (
          <Stage3D
            gender={model.gender}
            bodyTypeLabel={model.bodyTypeLabel}
            metrics={metrics}
            poseId={poseId}
            poseLabel={pose.label}
            garmentCount={garments.length}
            angleDeg={angleDeg}
          />
        )}
      </div>

      {/* Angle Quick Buttons + Pose Switcher */}
      <div className="mt-3 flex flex-col gap-2.5">
        {/* Stage mode switch: 2.5D simulation vs ronald 3D stage entry */}
        <div
          role="group"
          aria-label="舞台模式切换"
          className="grid grid-cols-2 gap-1 p-1 bg-[#EAE6DE] rounded-lg"
        >
          {(
            [
              { id: "simulation", label: "视角模拟" },
              { id: "3d", label: "3D 舞台" },
            ] as const
          ).map((item) => {
            const active = stageMode === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                whileTap={{ scale: 0.97 }}
                onClick={() => onChangeStageMode(item.id)}
                aria-pressed={active}
                className={`relative min-h-[40px] px-3 text-xs font-medium rounded-md cursor-pointer ${
                  active ? "text-[#18181B]" : "text-[#5C5A55]"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="stage-mode-pill"
                    transition={{ type: "spring", stiffness: 420, damping: 34 }}
                    className="absolute inset-0 bg-white rounded-md shadow-xs"
                  />
                )}
                <span className="relative">{item.label}</span>
              </motion.button>
            );
          })}
        </div>
        {/* Quick Angle Row */}
        <div className="flex items-center justify-between gap-2">
          <div
            role="group"
            aria-label="快捷视角切换"
            className="flex items-center gap-1 p-1 bg-[#EAE6DE] rounded-lg overflow-x-auto"
          >
            {QUICK_ANGLES.map((item) => {
              const active =
                Math.abs(turntable.normalizedAngle - item.deg) <= 12 ||
                (item.deg === 0 && turntable.normalizedAngle >= 348);
              return (
                <button
                  key={item.deg}
                  type="button"
                  onClick={() => {
                    if (isAutoSpin) onToggleAutoSpin();
                    onAnimateAngle(item.deg);
                  }}
                  aria-pressed={active}
                  className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? "bg-white text-[#18181B] shadow-xs"
                      : "text-[#5C5A55] hover:text-[#18181B]"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <span className="hidden sm:inline text-xs text-[#5C5A55] tabular-nums whitespace-nowrap shrink-0">
            BMI {bodyTransform.bmi} · {bodyTransform.bmiLabel}
          </span>
        </div>

        {/* Professional Pose Strip */}
        <div
          role="group"
          aria-label="专业Pose姿势切换"
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
        >
          {POSES.map((p) => {
            const active = p.id === poseId;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPose(p.id)}
                aria-pressed={active}
                title={p.shortDesc}
                className={`min-h-[40px] px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? "bg-[#18181B] text-white border-[#18181B]"
                    : "bg-white text-[#18181B] border-[#E3DFD7] hover:border-[#B9B1A3]"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
