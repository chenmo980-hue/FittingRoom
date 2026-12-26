import React from "react";
import {
  type BodyMetrics,
  type BodyTransform,
  type Gender,
  type SizeGuideRange,
  type SizeMetricKey,
  evaluateSizeGuide,
  recommendGarmentSize,
} from "../utils/fittingMath";

interface SizeGuideViewProps {
  gender: Gender;
  metrics: BodyMetrics;
  bodyTransform: BodyTransform;
  onGoToFitting: () => void;
}

const formatRange = (r: SizeGuideRange) => `${r.min}–${r.max}`;

const METRIC_COLUMNS: { key: SizeMetricKey; label: string }[] = [
  { key: "height", label: "建议身高 (cm)" },
  { key: "weight", label: "建议体重 (kg)" },
  { key: "shoulder", label: "肩宽 (cm)" },
  { key: "waist", label: "腰围 (cm)" },
];

export const SizeGuideView: React.FC<SizeGuideViewProps> = ({
  gender,
  metrics,
  bodyTransform,
  onGoToFitting,
}) => {
  const evaluation = evaluateSizeGuide(gender, metrics);
  const slimRec = recommendGarmentSize(metrics, gender, "slim");
  const regRec = recommendGarmentSize(metrics, gender, "regular");
  const overRec = recommendGarmentSize(metrics, gender, "oversized");

  return (
    <main className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-24 lg:pb-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]">
            智能尺码参考
          </h1>
          <p className="text-sm text-[#5C5A55] mt-2 tabular-nums">
            当前参数：{gender === "female" ? "女模" : "男模"} · {metrics.heightCm} cm ·{" "}
            {metrics.weightKg} kg · 肩宽 {metrics.shoulderCm} cm · 腰围{" "}
            {metrics.waistCm} cm
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToFitting}
          className="min-h-[40px] px-4 rounded-lg bg-[#18181B] text-white text-sm font-medium hover:bg-[#2E2E33] transition-colors cursor-pointer"
        >
          返回调整身材
        </button>
      </div>

      {/* Personalized Recommendation Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-6 py-6 border-y border-[#E3DFD7]">
        <div>
          <div className="text-xs text-[#6B675E]">修身贴合版型</div>
          <div className="text-3xl font-semibold text-[#18181B] tabular-nums mt-1">
            {slimRec}
          </div>
          <div className="text-xs text-[#5C5A55] mt-1">
            适合针织、紧身T恤与西装内搭
          </div>
        </div>
        <div>
          <div className="text-xs text-[#6B675E]">标准常规版型</div>
          <div className="text-3xl font-semibold text-[#8A6E52] tabular-nums mt-1">
            {regRec}
          </div>
          <div className="text-xs text-[#5C5A55] mt-1">
            最推荐日常衬衫、直筒裤与夹克
          </div>
        </div>
        <div>
          <div className="text-xs text-[#6B675E]">宽松廓形 / BMI</div>
          <div className="text-3xl font-semibold text-[#18181B] tabular-nums mt-1">
            {overRec}
          </div>
          <div className="text-xs text-[#5C5A55] mt-1 tabular-nums">
            BMI {bodyTransform.bmi} · {bodyTransform.bmiLabel}
          </div>
        </div>
      </section>

      {/* Clean Editorial Size Chart Table */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#18181B]">
          {gender === "female" ? "女装常规参考对照表" : "男装常规参考对照表"}
        </h2>
        <div className="bg-white border border-[#E3DFD7] rounded-2xl overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-[#E3DFD7] text-xs text-[#6B675E]">
                <th className="py-3.5 px-5 font-medium">尺码</th>
                {METRIC_COLUMNS.map(({ key, label }) => (
                  <th key={key} className="py-3.5 px-5 font-medium">
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] tabular-nums">
              {evaluation.rows.map(({ row, fits, inCount }) => {
                const isRec = row.size === regRec;
                return (
                  <tr
                    key={row.size}
                    className={isRec ? "bg-[#FAF6F0]" : "hover:bg-[#FAF9F6]"}
                  >
                    <td className="py-3.5 px-5 font-semibold text-[#18181B]">
                      {row.size}
                      {isRec && (
                        <span className="ml-2 text-xs font-normal text-[#8A6E52]">
                          当前推荐
                        </span>
                      )}
                      {inCount > 0 && (
                        <span className="ml-2 text-xs font-normal text-[#6B675E]">
                          {inCount}/4 项落入
                        </span>
                      )}
                    </td>
                    {METRIC_COLUMNS.map(({ key, label }) => (
                      <td
                        key={key}
                        aria-label={
                          fits[key] === "in"
                            ? `${label} ${formatRange(row[key])}，当前参数落入此区间`
                            : undefined
                        }
                        className={
                          fits[key] === "in"
                            ? "py-3.5 px-5 font-semibold text-[#8A6E52]"
                            : "py-3.5 px-5 text-[#3F3E3A]"
                        }
                      >
                        {formatRange(row[key])}
                        {fits[key] === "in" && <span aria-hidden="true"> ●</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-[#5C5A55]" aria-live="polite">
          {evaluation.outOfTable
            ? `当前参数整体${evaluation.outOfTable === "above" ? "超出" : "低于"}对照表范围，最接近 ${evaluation.bestSize}，建议结合上方推荐尺码选购。`
            : evaluation.isBetweenSizes
              ? `当前参数分布在 ${evaluation.splitSizes.join(" / ")} 之间（● 为落入区间），卡码时修身版型选大一码、宽松版型选小一码。`
              : `四项参数均落入 ${evaluation.bestSize} 区间。`}
        </p>
      </section>
    </main>
  );
};
