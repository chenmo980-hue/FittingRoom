import test from "node:test";
import assert from "node:assert/strict";
import {
  clampModelProfile,
  DEFAULT_ANCHOR,
  degradedGarmentAnalysis,
  normalizeAnchor,
  normalizeGarmentAnalysis,
  parseGarmentAnalysisText,
} from "./garmentAnalysis";

test("normalizeAnchor keeps a valid box and clamps out-of-range values", () => {
  assert.deepEqual(normalizeAnchor({ x: 10, y: 5, width: 80, height: 90 }), {
    x: 10,
    y: 5,
    width: 80,
    height: 90,
  });
  const clamped = normalizeAnchor({ x: 90, y: -20, width: 50, height: 130 });
  assert.equal(clamped.x + clamped.width, 100);
  assert.equal(clamped.y, 0);
  assert.equal(clamped.height, 100);
});

test("normalizeAnchor falls back to the default box on missing or invalid input", () => {
  assert.deepEqual(normalizeAnchor(undefined), DEFAULT_ANCHOR);
  assert.deepEqual(normalizeAnchor({ x: "a", y: 1, width: 2, height: 3 }), DEFAULT_ANCHOR);
  assert.deepEqual(normalizeAnchor(null), DEFAULT_ANCHOR);
});

test("normalizeGarmentAnalysis validates enums, hex color and anchor", () => {
  const result = normalizeGarmentAnalysis({
    isGarment: true,
    name: "炭灰廓形西装外套",
    category: "outerwear",
    color: "炭灰",
    hexColor: "not-a-color",
    style: ["通勤", 42, "极简"],
    fabric: "羊毛混纺",
    fitType: "huge",
    season: "autumn",
    recommendedSize: "L",
    stylingTip: "配直筒裤",
    anchor: { x: 20, y: 10, width: 60, height: 75 },
  });
  assert.equal(result.isGarment, true);
  assert.equal(result.category, "outerwear");
  assert.equal(result.hexColor, "#444448");
  assert.deepEqual(result.style, ["通勤", "极简"]);
  assert.equal(result.fitType, "regular");
  assert.deepEqual(result.anchor, { x: 20, y: 10, width: 60, height: 75 });
});

test("non-garment results are rejected with a reason and no fabricated fields", () => {
  const result = normalizeGarmentAnalysis({
    isGarment: false,
    rejectReason: "图片主体是一只猫",
    name: "编造的外套",
    category: "outerwear",
  });
  assert.equal(result.isGarment, false);
  assert.equal(result.rejectReason, "图片主体是一只猫");
  assert.equal(result.name, "");
});

test("degraded analysis lets the upload continue in manual mode", () => {
  const result = degradedGarmentAnalysis("missing_api_key");
  assert.equal(result.isGarment, true);
  assert.equal(result.degraded, true);
  assert.equal(result.degradedReason, "missing_api_key");
  assert.deepEqual(result.anchor, DEFAULT_ANCHOR);
});

test("parseGarmentAnalysisText returns null on invalid JSON", () => {
  assert.equal(parseGarmentAnalysisText("not json"), null);
  const ok = parseGarmentAnalysisText('{"isGarment":true,"category":"dress"}');
  assert.equal(ok?.category, "dress");
});

test("clampModelProfile clamps height and weight to the product range", () => {
  assert.deepEqual(clampModelProfile({ heightCm: 999, weightKg: 1 }), {
    heightCm: 200,
    weightKg: 35,
  });
  assert.deepEqual(clampModelProfile({}), { heightCm: 170, weightKg: 60 });
});
