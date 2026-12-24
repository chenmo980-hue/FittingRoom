import React from "react";
import {
  type BodyMetrics,
  type BodyTransform,
  type Gender,
  recommendGarmentSize,
} from "../utils/fittingMath";

interface SizeGuideViewProps {
  gender: Gender;
  metrics: BodyMetrics;
  bodyTransform: BodyTransform;
  onGoToFitting: () => void;
}

const FEMALE_SIZE_TABLE = [
  { size: "XS", height: "152–158", weight: "40–45", shoulder: "36–37", waist: "58–62" },
  { size: "S", height: "156–164", weight: "46–51", shoulder: "37–39", waist: "62–66" },
  { size: "M", height: "162–170", weight: "52–58", shoulder: "39–41", waist: "66–70" },
  { size: "L", height: "166–174", weight: "59–65", shoulder: "41–42.5", waist: "70–75" },
  { size: "XL", height: "168–178", weight: "66–73", shoulder: "42.5–44", waist: "75–81" },
  { size: "XXL", height: "170–180", weight: "74–83", shoulder: "44–46", waist: "81–88" },
];

const MALE_SIZE_TABLE = [
  { size: "S", height: "164–171", weight: "52–61", shoulder: "42–44", waist: "69–74" },
  { size: "M", height: "170–176", weight: "62–70", shoulder: "44–46", waist: "74–79" },
  { size: "L", height: "175–181", weight: "71–78", shoulder: "46–48", waist: "79–84" },
  { size: "XL", height: "179–186", weight: "79–87", shoulder: "48–50.5", waist: "84–90" },
  { size: "XXL", height: "182–190", weight: "88–97", shoulder: "50.5–53", waist: "90–96" },
  { size: "3XL", height: "185–195", weight: "98–110", shoulder: "53–56", waist: "96–104" },
];

export const SizeGuideView: React.FC<SizeGuideViewProps> = ({
  gender,
  metrics,
  bodyTransform,
  onGoToFitting,
}) => {
  const table = gender === "female" ? FEMALE_SIZE_TABLE : MALE_SIZE_TABLE;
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
                <th className="py-3.5 px-5 font-medium">建议身高 (cm)</th>
                <th className="py-3.5 px-5 font-medium">建议体重 (kg)</th>
                <th className="py-3.5 px-5 font-medium">肩宽 (cm)</th>
                <th className="py-3.5 px-5 font-medium">腰围 (cm)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6] tabular-nums">
              {table.map((row) => {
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
                    </td>
                    <td className="py-3.5 px-5 text-[#3F3E3A]">{row.height}</td>
                    <td className="py-3.5 px-5 text-[#3F3E3A]">{row.weight}</td>
                    <td className="py-3.5 px-5 text-[#3F3E3A]">{row.shoulder}</td>
                    <td className="py-3.5 px-5 text-[#3F3E3A]">{row.waist}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
};
