import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateBodyTransform,
  computeGarmentOverlayBox,
  computeTurntablePresentation,
  getAngleViewLabel,
  getModelSpec,
  MODELS,
  normalizeAngle,
  POSES,
  recommendGarmentSize,
  SAMPLE_GARMENTS,
  validateImageFile,
} from "./fittingMath";

test("catalog provides 3 distinct body types for both male and female", () => {
  const female = MODELS.filter((m) => m.gender === "female");
  const male = MODELS.filter((m) => m.gender === "male");
  assert.equal(female.length, 3);
  assert.equal(male.length, 3);
  assert.deepEqual(
    female.map((m) => m.bodyType),
    ["slim", "regular", "muscular"]
  );
  assert.deepEqual(
    male.map((m) => m.bodyType),
    ["slim", "regular", "muscular"]
  );
});

test("angle normalization and directional labels wrap cleanly", () => {
  assert.equal(normalizeAngle(0), 0);
  assert.equal(normalizeAngle(360), 0);
  assert.equal(normalizeAngle(-90), 270);
  assert.equal(getAngleViewLabel(0), "正面");
  assert.equal(getAngleViewLabel(45), "右前");
  assert.equal(getAngleViewLabel(90), "右侧");
  assert.equal(getAngleViewLabel(180), "背面");
  assert.equal(getAngleViewLabel(270), "左侧");
});

test("calculateBodyTransform scales height and weight within safe bounds", () => {
  const base = getModelSpec("male", "regular").defaultMetrics;
  const tallerHeavier = calculateBodyTransform(
    { ...base, heightCm: 192, weightKg: 90, shoulderCm: 52, waistCm: 88 },
    base
  );
  assert.ok(tallerHeavier.scaleY > 1);
  assert.ok(tallerHeavier.scaleX > 1);
  assert.ok(tallerHeavier.scaleY <= 1.12);
  assert.ok(tallerHeavier.scaleX <= 1.18);

  const shorterLighter = calculateBodyTransform(
    { ...base, heightCm: 162, weightKg: 54, shoulderCm: 41, waistCm: 70 },
    base
  );
  assert.ok(shorterLighter.scaleY < 1);
  assert.ok(shorterLighter.scaleX < 1);
  assert.equal(shorterLighter.bmiLabel, "标准匀称");
});

test("recommendGarmentSize accurately distinguishes slim vs muscular builds", () => {
  const femaleSlim = getModelSpec("female", "slim").defaultMetrics;
  const femaleCurvy = getModelSpec("female", "muscular").defaultMetrics;
  const maleMuscular = getModelSpec("male", "muscular").defaultMetrics;

  assert.equal(recommendGarmentSize(femaleSlim, "female"), "S");
  assert.equal(recommendGarmentSize(femaleCurvy, "female"), "XL");
  assert.equal(recommendGarmentSize(maleMuscular, "male"), "XXL");
});

test("computeGarmentOverlayBox keeps layers ordered and centered", () => {
  const model = getModelSpec("female", "regular");
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const outerwear = SAMPLE_GARMENTS.find((g) => g.category === "outerwear")!;
  const bottom = SAMPLE_GARMENTS.find((g) => g.category === "bottom")!;

  const topBox = computeGarmentOverlayBox(top, model);
  const outerBox = computeGarmentOverlayBox(outerwear, model);
  const bottomBox = computeGarmentOverlayBox(bottom, model);

  assert.ok(outerBox.zIndex > topBox.zIndex);
  assert.ok(topBox.zIndex > bottomBox.zIndex);
  assert.ok(bottomBox.topPct > topBox.topPct);
});

test("computeTurntablePresentation reflects back view correctly", () => {
  const standPose = POSES[0];
  const front = computeTurntablePresentation(0, standPose);
  const back = computeTurntablePresentation(180, standPose);

  assert.equal(front.isBackFacing, false);
  assert.equal(front.viewLabel, "正面");
  assert.equal(back.isBackFacing, true);
  assert.equal(back.viewLabel, "背面");
});

test("validateImageFile rejects invalid mime types and oversized payloads", () => {
  assert.equal(validateImageFile({ type: "image/jpeg", size: 500_000 }).ok, true);
  assert.equal(validateImageFile({ type: "image/png", size: 1_200_000 }).ok, true);
  assert.equal(validateImageFile({ type: "image/gif", size: 100_000 }).ok, false);
  assert.equal(validateImageFile({ type: "image/png", size: 10 * 1024 * 1024 }).ok, false);
});
