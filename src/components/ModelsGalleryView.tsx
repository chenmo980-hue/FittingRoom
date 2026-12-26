import React from "react";
import {
  type BodyType,
  type Gender,
  MODELS,
  PERSONAS,
} from "../utils/fittingMath";

interface ModelsGalleryViewProps {
  currentGender: Gender;
  currentBodyType: BodyType;
  onPickModel: (gender: Gender, bodyType: BodyType) => void;
}

export const ModelsGalleryView: React.FC<ModelsGalleryViewProps> = ({
  currentGender,
  currentBodyType,
  onPickModel,
}) => {
  return (
    <main className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-10">
      <div className="max-w-2xl">
        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]">
          棚拍模特库
        </h1>
        <p className="text-sm text-[#5C5A55] mt-2 leading-relaxed">
          男女各内置三类典型身形（偏瘦、强壮、偏胖），并支持在试衣间内切换 A/B 两位光影形象与自由微调身高、体重、肩宽和腰围。
        </p>
      </div>

      {(["female", "male"] as const).map((g) => {
        const list = MODELS.filter((m) => m.gender === g);
        const personas = PERSONAS.filter((p) => p.gender === g);
        return (
          <section key={g} className="space-y-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-3 border-b border-[#E3DFD7]">
              <h2 className="text-lg font-semibold text-[#18181B]">
                {g === "female" ? "女模系列" : "男模系列"}
              </h2>
              <span className="text-xs text-[#6B675E]">
                可选形象：{personas.map((p) => p.name).join(" / ")}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {list.map((m) => {
                const isCurrent =
                  m.gender === currentGender && m.bodyType === currentBodyType;
                return (
                  <article
                    key={m.id}
                    className="flex flex-col bg-white border border-[#E3DFD7] rounded-2xl overflow-hidden"
                  >
                    <div className="w-full aspect-[3/4] bg-[#EFECE6] overflow-hidden">
                      <img
                        src={m.imageUrl}
                        alt={`${g === "female" ? "女模" : "男模"}${m.bodyTypeLabel}身形`}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover object-top"
                      />
                    </div>
                    <div className="p-4 flex-1 flex flex-col gap-2">
                      <div className="flex items-baseline justify-between">
                        <h3 className="text-base font-semibold text-[#18181B]">
                          {m.bodyTypeLabel}身材
                        </h3>
                        <span className="text-xs text-[#6B675E] tabular-nums">
                          {m.defaultMetrics.heightCm} cm ·{" "}
                          {m.defaultMetrics.weightKg} kg
                        </span>
                      </div>
                      <p className="text-xs text-[#5C5A55] leading-relaxed flex-1">
                        {m.description}
                      </p>
                      <div className="text-[11px] text-[#6B675E] tabular-nums pt-2 border-t border-[#F1EEE8]">
                        肩宽 {m.defaultMetrics.shoulderCm} cm · 腰围{" "}
                        {m.defaultMetrics.waistCm} cm
                      </div>
                      <button
                        type="button"
                        onClick={() => onPickModel(m.gender, m.bodyType)}
                        className={`mt-2 w-full min-h-[40px] rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                          isCurrent
                            ? "bg-[#EFECE6] text-[#18181B] border border-[#18181B]"
                            : "bg-[#18181B] text-white hover:bg-[#2E2E33]"
                        }`}
                      >
                        {isCurrent ? "当前使用中 · 返回试衣" : "选用此模特试衣"}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        );
      })}
    </main>
  );
};
