import test from "node:test";
import assert from "node:assert/strict";
import {
  addSavedLook,
  ANALYZE_TIMEOUT_MS,
  buildAutoOutfit,
  buildLocalDataBackup,
  mergeLocalDataBackup,
  parseLocalDataBackup,
  BODY_METRIC_LIMITS,
  buildLookSummaryText,
  parseBodyMetricInput,
  patchGarmentMeta,
  anchoredOverlay,
  classifyAnalyzeFailure,
  createUploadGate,
  makeLookId,
  makeUploadId,
  computeDownscaleDimensions,
  garmentForStorage,
  planUploadEncoding,
  UPLOAD_MAX_DIMENSION,
  lookForStorage,
  planPersistedItems,
  calculateBodyTransform,
  clampGarmentAdjustment,
  DEFAULT_ADJUSTMENT,
  GARMENT_ADJUSTMENT_LIMITS,
  isDefaultGarmentAdjustment,
  changeWornGarmentCategory,
  computeGarmentOverlayBox,
  computeMorphWeights,
  computeTurntablePresentation,
  getAngleViewLabel,
  getModelSpec,
  MODELS,
  normalizeAngle,
  POSES,
  evaluateOutfit,
  filterGarments,
  findDuplicateUpload,
  touchWardrobeGarment,
  GARMENT_COLOR_MAX_CHARS,
  GARMENT_NAME_MAX_CHARS,
  normalizeGarmentColor,
  normalizeGarmentFabric,
  normalizeGarmentStylingTip,
  GARMENT_STYLING_TIP_MAX_CHARS,
  normalizeGarmentStyleTags,
  GARMENT_FABRIC_MAX_CHARS,
  GARMENT_STYLE_MAX_TAGS,
  normalizeHexColor,
  normalizeGarmentName,
  renameGarment,
  garmentSizeAdvice,
  evaluateSizeGuide,
  SIZE_GUIDE_TABLES,
  recommendGarmentSize,
  SAMPLE_GARMENTS,
  sanitizeGarmentAnchor,
  sanitizeGarmentAnalysis,
  sanitizePersistedGarments,
  sanitizePersistedSession,
  DEFAULT_FITTING_SESSION,
  LOOK_TITLE_MAX_CHARS,
  normalizeLookTitle,
  removeSavedLook,
  renameSavedLook,
  searchSavedLooks,
  removeWardrobeGarment,
  restoreWardrobeGarment,
  restoreClearedGarments,
  restoreSavedLook,
  sanitizeSavedLooks,
  stripUploadedGarments,
  summarizeLocalData,
  toggleGarmentLayer,
  togglePinnedSavedLook,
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

test("body type labels use the unified product naming", () => {
  for (const gender of ["female", "male"] as const) {
    assert.deepEqual(
      MODELS.filter((m) => m.gender === gender).map((m) => m.bodyTypeLabel),
      ["偏瘦", "强壮", "偏胖"]
    );
  }
});

test("anchoredOverlay falls back to the base box without a valid anchor", () => {
  const model = getModelSpec("female", "regular");
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  assert.deepEqual(anchoredOverlay(top, model), computeGarmentOverlayBox(top, model));
  assert.equal(sanitizeGarmentAnchor(null), undefined);
  assert.equal(sanitizeGarmentAnchor({ x: 0, y: 0, width: 0, height: 50 }), undefined);
  assert.deepEqual(
    sanitizeGarmentAnchor({ x: 90, y: 80, width: 50, height: 50 }),
    { x: 90, y: 80, width: 10, height: 20 }
  );
});

test("anchoredOverlay refines height from the anchor aspect, bounded", () => {
  const model = getModelSpec("female", "regular");
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const base = computeGarmentOverlayBox(top, model);
  const tall = anchoredOverlay(
    { ...top, anchor: { x: 30, y: 5, width: 40, height: 90 } },
    model
  );
  assert.ok(tall.heightPct > base.heightPct);
  assert.ok(tall.heightPct <= base.heightPct * 1.35 + 0.01);
  const wide = anchoredOverlay(
    { ...top, anchor: { x: 5, y: 40, width: 90, height: 30 } },
    model
  );
  assert.ok(wide.heightPct < base.heightPct);
  assert.ok(wide.heightPct >= base.heightPct * 0.65 - 0.01);
});

test("computeMorphWeights makes the selected body type dominant at defaults", () => {
  for (const model of MODELS) {
    const w = computeMorphWeights(model.bodyTypeLabel, model.defaultMetrics);
    const dominant = (Object.entries(w) as [string, number][]).sort((a, b) => b[1] - a[1])[0][0];
    const expected =
      model.bodyTypeLabel === "偏瘦" ? "slim" : model.bodyTypeLabel === "强壮" ? "muscular" : "fat";
    assert.equal(dominant, expected, `${model.id} dominant morph`);
    for (const v of Object.values(w)) assert.ok(v >= 0 && v <= 1);
  }
});

test("computeMorphWeights cross-fades continuously with the weight slider", () => {
  const at = (weightKg: number) =>
    computeMorphWeights("强壮", { heightCm: 170, weightKg, shoulderCm: 45, waistCm: 75 });
  const light = at(50);
  const mid = at(70);
  const heavy = at(95);
  assert.ok(light.slim > mid.slim && mid.slim >= heavy.slim, "slim fades as weight rises");
  assert.ok(light.fat < mid.fat && mid.fat < heavy.fat, "fat rises as weight rises");
  assert.ok(heavy.fat > 0.5, "heavy end is fat-dominant even on 强壮 base");
  // No binary snap: a 1kg step moves every weight by at most 0.05.
  for (let kg = 45; kg < 110; kg += 1) {
    const a = at(kg);
    const b = at(kg + 1);
    for (const k of ["slim", "muscular", "fat"] as const) {
      assert.ok(Math.abs(b[k] - a[k]) <= 0.05, `${k} step at ${kg}kg`);
    }
  }
});

test("computeStageViewport guards zero/NaN sizes and caps pixel ratio", async () => {
  const { computeStageViewport } = await import("./fittingMath");
  assert.deepEqual(computeStageViewport(390, 844, 3), {
    width: 390,
    height: 844,
    aspect: 0.4621,
    pixelRatio: 2,
  });
  for (const [w, h, dpr] of [
    [0, 0, 0],
    [NaN, NaN, NaN],
    [-10, -10, -1],
  ] as const) {
    const v = computeStageViewport(w, h, dpr);
    assert.ok(v.width >= 1 && v.height >= 1);
    assert.ok(Number.isFinite(v.aspect) && v.aspect > 0);
    assert.equal(v.pixelRatio, 1);
  }
  assert.equal(computeStageViewport(800, 600, 1.5).aspect, 1.3333);
});

test("stepAngleByKey rotates by keyboard and ignores other keys", async () => {
  const { stepAngleByKey } = await import("./fittingMath");
  assert.equal(stepAngleByKey(0, "ArrowRight"), 5);
  assert.equal(stepAngleByKey(0, "ArrowRight", true), 15);
  assert.equal(stepAngleByKey(0, "ArrowLeft"), 355);
  assert.equal(stepAngleByKey(350, "PageUp"), 35);
  assert.equal(stepAngleByKey(10, "PageDown"), 325);
  assert.equal(stepAngleByKey(123, "Home"), 0);
  assert.equal(stepAngleByKey(123, "End"), 180);
  assert.equal(stepAngleByKey(123, "Tab"), null);
  assert.equal(stepAngleByKey(123, "a"), null);
  assert.equal(stepAngleByKey(NaN, "ArrowRight"), 5);
});

test("interpolateAngle takes the shortest arc with exact endpoints", async () => {
  const { interpolateAngle, shortestAngleDelta } = await import("./fittingMath");
  assert.equal(shortestAngleDelta(350, 10), 20);
  assert.equal(shortestAngleDelta(10, 350), -20);
  assert.equal(shortestAngleDelta(0, 180), 180);
  assert.equal(shortestAngleDelta(270, 0), 90);
  assert.equal(interpolateAngle(350, 10, 0), 350);
  assert.equal(interpolateAngle(350, 10, 1), 10);
  assert.equal(interpolateAngle(350, 10, 0.5), 0);
  assert.equal(interpolateAngle(10, 350, 0.5), 0);
  // t is clamped, no overshoot past the target heading
  assert.equal(interpolateAngle(0, 90, 2), 90);
  assert.equal(interpolateAngle(0, 90, -1), 0);
  // eased: quarter progress covers less than a quarter of the arc
  assert.ok(interpolateAngle(0, 90, 0.25) < 22.5);
  assert.ok(interpolateAngle(0, 90, 0.75) > 67.5);
});

test("sanitizeGarmentAnalysis rejects unknown enums and bad hex, caps text", () => {
  const bad = sanitizeGarmentAnalysis({
    name: "  " + "x".repeat(80),
    category: "hat",
    color: 42,
    hexColor: "red; background:url(x)",
    style: [" 通勤 ", 7, "", "a", "b", "c", "d"],
    fabric: null,
    fitType: "skinny",
    season: "monsoon",
    recommendedSize: "XXXXL",
    stylingTip: " tip ",
    anchor: { x: -5, y: 10, width: 50, height: 40 },
  });
  assert.equal(bad.category, "top");
  assert.equal(bad.fitType, "regular");
  assert.equal(bad.season, "all");
  assert.equal(bad.recommendedSize, undefined);
  assert.equal(bad.hexColor, "#444448");
  assert.equal(bad.color, "未知色");
  assert.equal(bad.fabric, "常规面料");
  assert.equal(bad.name.length, 40);
  assert.deepEqual(bad.style, ["通勤", "a", "b", "c"]);
  assert.equal(bad.stylingTip, "tip");
  assert.deepEqual(bad.anchor, { x: 0, y: 10, width: 50, height: 40 });

  const good = sanitizeGarmentAnalysis({
    name: "连衣裙", category: "dress", hexColor: "#a1b2c3",
    fitType: "slim", season: "summer", recommendedSize: "M",
  });
  assert.equal(good.category, "dress");
  assert.equal(good.hexColor, "#A1B2C3");
  assert.equal(good.recommendedSize, "M");
  assert.deepEqual(sanitizeGarmentAnalysis(null).style, ["日常"]);
});

test("sanitizePersistedGarments drops unrenderable entries, clamps adjustment", () => {
  const img = "data:image/png;base64,iVBORw0KGgo=";
  const out = sanitizePersistedGarments([
    null,
    "junk",
    { id: "up-1", name: "衬衫", category: "top", source: "upload",
      imageDataUrl: img, rawImageDataUrl: "https://evil.example/x.png",
      adjustment: { offsetX: 999, offsetY: NaN, scale: 9, widthScale: 0, opacity: 5 } },
    { id: "up-1", source: "upload", imageDataUrl: img }, // duplicate id
    { id: "up-2", source: "upload", imageDataUrl: "javascript:alert(1)" },
    { id: "up-3", source: "upload" }, // no image -> blank layer, dropped
    { source: "upload", imageDataUrl: img }, // no id
    { id: "s-1", source: "sample", sampleKey: "white_shirt" },
    { id: "s-2", source: "sample", sampleKey: "not_a_sample" }, // -> upload, no image, dropped
  ]);
  assert.deepEqual(out.map((g) => g.id), ["up-1", "s-1"]);
  assert.equal(out[0].rawImageDataUrl, undefined);
  assert.deepEqual(out[0].adjustment,
    { offsetX: 15, offsetY: 0, scale: 1.45, widthScale: 0.75, opacity: 1 });
  assert.equal(out[1].source, "sample");
  assert.deepEqual(sanitizePersistedGarments("not-an-array"), []);
  assert.equal(sanitizePersistedGarments(
    Array.from({ length: 20 }, (_, i) => ({ id: `g${i}`, source: "sample", sampleKey: "sage_tee" }))
  ).length, 12);
});

test("sanitizeSavedLooks repairs enums, metrics and angle, drops bad rows", () => {
  const out = sanitizeSavedLooks([
    { id: "look-1", title: "  通勤  ", createdAt: "not-a-date",
      gender: "alien", persona: "Z", bodyType: "huge", poseId: "moonwalk",
      angleDeg: 725, metrics: { heightCm: 999, weightKg: "heavy" },
      garments: [{ id: "s-1", source: "sample", sampleKey: "sage_tee" }, null] },
    { id: "look-1", title: "dup" },
    42,
    { title: "no id" },
  ]);
  assert.equal(out.length, 1);
  const look = out[0];
  assert.equal(look.title, "通勤");
  assert.equal(look.gender, "female");
  assert.equal(look.persona, "A");
  assert.equal(look.bodyType, "regular");
  assert.equal(look.poseId, "stand");
  assert.equal(look.angleDeg, 5);
  assert.equal(look.metrics.heightCm, 195);
  assert.equal(look.metrics.weightKg, 55); // female/regular default
  assert.equal(look.garments.length, 1);
  assert.deepEqual(sanitizeSavedLooks({}), []);
});

test("classifyAnalyzeFailure degrades key/quota/network/timeout, never echoes server text", () => {
  assert.ok(ANALYZE_TIMEOUT_MS >= 5_000 && ANALYZE_TIMEOUT_MS <= 60_000);
  assert.equal(classifyAnalyzeFailure({ timedOut: true }).kind, "service_timeout");
  assert.equal(classifyAnalyzeFailure({ networkFailed: true }).kind, "service_unavailable");
  assert.equal(classifyAnalyzeFailure({ status: 503 }).kind, "missing_api_key");
  assert.equal(
    classifyAnalyzeFailure({ status: 500, error: "GEMINI_API_KEY not set in /srv/.env" }).kind,
    "missing_api_key"
  );
  assert.equal(classifyAnalyzeFailure({ status: 401 }).kind, "invalid_api_key");
  assert.equal(classifyAnalyzeFailure({ code: "quota_exceeded" }).kind, "quota_exceeded");
  for (const f of [
    classifyAnalyzeFailure({ timedOut: true }),
    classifyAnalyzeFailure({ status: 429 }),
    classifyAnalyzeFailure({ status: 503, error: "secret-path /srv/.env" }),
  ]) {
    assert.equal(f.degraded, true);
    assert.ok(!f.message.includes("/srv") && !f.message.includes("GEMINI"));
  }
  const rejected = classifyAnalyzeFailure({ status: 500, error: "stack trace detail" });
  assert.equal(rejected.kind, "rejected");
  assert.equal(rejected.degraded, false);
  assert.ok(!rejected.message.includes("stack"));
  // Non-string code/error from a malformed payload must not throw.
  assert.equal(classifyAnalyzeFailure({ status: 500, code: 42, error: {} }).kind, "rejected");
});

test("storage plan strips raw photos and drops oldest over budget", () => {
  const base = SAMPLE_GARMENTS[0];
  const withRaw = { ...base, id: "up-1", source: "upload" as const,
    imageDataUrl: "data:image/png;base64,AAAA",
    rawImageDataUrl: "data:image/jpeg;base64," + "A".repeat(5000) };
  const stripped = garmentForStorage(withRaw);
  assert.equal(stripped.rawImageDataUrl, undefined);
  assert.equal(stripped.imageDataUrl, withRaw.imageDataUrl);
  assert.equal(garmentForStorage(base), base); // no raw -> same object

  const look = { id: "look-1", title: "t", createdAt: new Date(0).toISOString(),
    gender: "female" as const, persona: "A" as const, bodyType: "regular" as const,
    metrics: getModelSpec("female", "regular").defaultMetrics,
    poseId: "stand" as const, angleDeg: 0, garments: [withRaw] };
  assert.equal(lookForStorage(look).garments[0].rawImageDataUrl, undefined);

  // Newest-first: keep prefix that fits, drop the oldest tail.
  const items = [{ id: "new", blob: "x".repeat(100) },
    { id: "mid", blob: "x".repeat(100) }, { id: "old", blob: "x".repeat(100) }];
  const plan = planPersistedItems(items, 250);
  assert.deepEqual(plan.items.map((i) => i.id), ["new", "mid"]);
  assert.equal(plan.droppedCount, 1);
  assert.equal(plan.overBudget, false);
  // A single oversized newest entry is kept but flagged, never silently lost.
  const single = planPersistedItems([{ id: "huge", blob: "x".repeat(1000) }], 100);
  assert.equal(single.items.length, 1);
  assert.equal(single.overBudget, true);
  assert.deepEqual(planPersistedItems([], 100),
    { items: [], droppedCount: 0, overBudget: false });
});

test("upload downscale caps long edge, preserves aspect, never upscales", () => {
  assert.deepEqual(computeDownscaleDimensions(4000, 3000),
    { width: UPLOAD_MAX_DIMENSION, height: 960, resized: true });
  assert.deepEqual(computeDownscaleDimensions(900, 1600),
    { width: 720, height: UPLOAD_MAX_DIMENSION, resized: true });
  assert.deepEqual(computeDownscaleDimensions(800, 600),
    { width: 800, height: 600, resized: false });
  // Degenerate input must not yield 0/NaN canvas dimensions.
  assert.deepEqual(computeDownscaleDimensions(0, Number.NaN),
    { width: 1, height: 1, resized: false });
  assert.equal(computeDownscaleDimensions(10000, 10).height, 1);
});

test("upload encoding plan re-encodes heavy photos, keeps alpha formats", () => {
  // Small cheap upload passes through untouched.
  const small = planUploadEncoding(
    { width: 800, height: 600, mimeType: "image/jpeg", dataUrlChars: 200_000 });
  assert.equal(small.reencode, false);
  // Oversized phone photo -> capped JPEG.
  const phone = planUploadEncoding(
    { width: 4032, height: 3024, mimeType: "image/jpeg", dataUrlChars: 10_000_000 });
  assert.equal(phone.reencode, true);
  assert.equal(phone.mimeType, "image/jpeg");
  assert.equal(Math.max(phone.width, phone.height), UPLOAD_MAX_DIMENSION);
  // Heavy PNG keeps PNG so transparency survives for the cutout.
  const png = planUploadEncoding(
    { width: 1000, height: 1000, mimeType: "image/png", dataUrlChars: 5_000_000 });
  assert.equal(png.reencode, true);
  assert.equal(png.mimeType, "image/png");
  assert.equal(png.resized, false);
});

test("upload gate is single-flight and releases for the next upload", () => {
  const gate = createUploadGate();
  assert.equal(gate.isBusy(), false);
  assert.equal(gate.tryAcquire(), true);
  // Drag-drop / second entry point during analysis must be turned away.
  assert.equal(gate.tryAcquire(), false);
  assert.equal(gate.isBusy(), true);
  gate.release();
  assert.equal(gate.isBusy(), false);
  assert.equal(gate.tryAcquire(), true);
  gate.release();
  // Releasing an idle gate is harmless (finally-path safety).
  gate.release();
  assert.equal(gate.tryAcquire(), true);
});

test("upload ids stay unique within the same millisecond", () => {
  assert.notEqual(makeUploadId(1000, 1), makeUploadId(1000, 2));
  assert.equal(makeUploadId(1000, 1), "upload-1000-1");
  assert.equal(makeUploadId(Number.NaN, -3), "upload-0-0");
});

test("toggleGarmentLayer applies layering conflicts and toggles off", () => {
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const bottom = SAMPLE_GARMENTS.find((g) => g.category === "bottom")!;
  const dress = SAMPLE_GARMENTS.find((g) => g.category === "dress")!;
  const coat = SAMPLE_GARMENTS.find((g) => g.category === "outerwear")!;

  let worn = toggleGarmentLayer([], top);
  worn = toggleGarmentLayer(worn, bottom);
  assert.deepEqual(worn.map((g) => g.id), [top.id, bottom.id]);

  // Dress replaces top+bottom; outerwear layers over it.
  worn = toggleGarmentLayer(worn, dress);
  assert.deepEqual(worn.map((g) => g.id), [dress.id]);
  worn = toggleGarmentLayer(worn, coat);
  assert.deepEqual(worn.map((g) => g.id), [dress.id, coat.id]);

  // A top under a dress takes the dress off but keeps the coat.
  worn = toggleGarmentLayer(worn, top);
  assert.deepEqual(worn.map((g) => g.id), [coat.id, top.id]);

  // Toggling a worn garment removes only itself; input list untouched.
  const before = worn;
  worn = toggleGarmentLayer(worn, top);
  assert.deepEqual(worn.map((g) => g.id), [coat.id]);
  assert.equal(before.length, 2);
});

test("changeWornGarmentCategory keeps the garment, drops covered layers", () => {
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const bottom = SAMPLE_GARMENTS.find((g) => g.category === "bottom")!;
  const coat = SAMPLE_GARMENTS.find((g) => g.category === "outerwear")!;
  const worn = [top, bottom, coat];

  // Manual-mode correction: the "top" was really a dress.
  const fixed = changeWornGarmentCategory(worn, top.id, "dress");
  assert.deepEqual(
    fixed.map((g) => `${g.id}:${g.category}`),
    [`${top.id}:dress`, `${coat.id}:outerwear`]
  );
  // Original list and garment objects are not mutated.
  assert.equal(worn[0].category, "top");

  // Same category / unknown id are no-ops returning the same list.
  assert.equal(changeWornGarmentCategory(worn, top.id, "top"), worn);
  assert.equal(changeWornGarmentCategory(worn, "missing", "dress"), worn);
});

test("deleted saved look restores to its original position", () => {
  const mk = (id: string) => ({
    id,
    title: id,
    createdAt: "2026-12-25T00:00:00.000Z",
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "regular" as const,
    metrics: { heightCm: 165, weightKg: 55, shoulderCm: 40, waistCm: 68 },
    poseId: "stand" as const,
    angleDeg: 0,
    garments: [],
  });
  const looks = [mk("a"), mk("b"), mk("c")];
  const { looks: after, removed } = removeSavedLook(looks, "b");
  assert.deepEqual(after.map((l) => l.id), ["a", "c"]);
  assert.equal(removed?.index, 1);
  // A look saved while the undo toast is up keeps its place; b returns
  // to index 1 instead of jumping to the front.
  const restored = restoreSavedLook([mk("new"), ...after], removed!);
  assert.deepEqual(restored.map((l) => l.id), ["new", "b", "a", "c"]);
  // Double-undo / unknown id are no-ops.
  assert.equal(restoreSavedLook(restored, removed!), restored);
  assert.equal(removeSavedLook(looks, "missing").removed, null);
});

test("undoing clear re-wears snapshot through layering rules", () => {
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const bottom = SAMPLE_GARMENTS.find((g) => g.category === "bottom")!;
  const dress = SAMPLE_GARMENTS.find((g) => g.category === "dress")!;
  const coat = SAMPLE_GARMENTS.find((g) => g.category === "outerwear")!;

  // Nothing worn since the clear: the exact outfit comes back.
  assert.deepEqual(
    restoreClearedGarments([], [top, bottom]).map((g) => g.id),
    [top.id, bottom.id]
  );
  // A coat put on after clearing survives the undo (no silent drop),
  // and re-wearing top+bottom takes the interim dress off instead of
  // stacking a conflicting layer combination.
  assert.deepEqual(
    restoreClearedGarments([coat], [top, bottom]).map((g) => g.id),
    [coat.id, top.id, bottom.id]
  );
  assert.deepEqual(
    restoreClearedGarments([dress], [top, bottom]).map((g) => g.id),
    [top.id, bottom.id]
  );
  // Already re-worn items are not duplicated or toggled off.
  assert.deepEqual(
    restoreClearedGarments([top], [top, bottom]).map((g) => g.id),
    [top.id, bottom.id]
  );
});

test("saving an identical outfit twice does not duplicate or evict", () => {
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const mk = (id: string, angleDeg = 0, garments = [top]) => ({
    id,
    title: id,
    createdAt: "2026-12-25T00:00:00.000Z",
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "regular" as const,
    metrics: { heightCm: 165, weightKg: 55, shoulderCm: 40, waistCm: 68 },
    poseId: "stand" as const,
    angleDeg,
    garments,
  });
  const first = addSavedLook([], mk("a"));
  assert.equal(first.added, true);
  // Double-tap / unchanged re-save: same content, new id/title/time.
  const again = addSavedLook(first.looks, mk("b"));
  assert.equal(again.duplicate, true);
  assert.equal(again.added, false);
  assert.equal(again.looks, first.looks);
  assert.equal(again.evictedCount, 0);
  // 360 degrees is the same view as 0; a real angle change is a new look.
  assert.equal(addSavedLook(first.looks, mk("c", 360)).duplicate, true);
  assert.equal(addSavedLook(first.looks, mk("d", 90)).added, true);
  // Fine-tuning a garment adjustment makes it a distinct look.
  const tuned = {
    ...top,
    adjustment: { ...top.adjustment, offsetY: top.adjustment.offsetY + 2 },
  };
  assert.equal(addSavedLook(first.looks, mk("e", 0, [tuned])).added, true);
  // At the cap, a new look reports the oldest one it evicts.
  const full = Array.from({ length: 20 }, (_, i) => mk(`look-${i}`, i * 10));
  const overflow = addSavedLook(full, mk("new", 355));
  assert.equal(overflow.added, true);
  assert.equal(overflow.looks.length, 20);
  assert.equal(overflow.looks[0].id, "new");
  assert.equal(overflow.evictedCount, 1);
  // Same-millisecond saves still get distinct ids.
  assert.notEqual(makeLookId(1000, 1), makeLookId(1000, 2));
});

test("deleted uploaded garment restores to its wardrobe position", () => {
  const mk = (id: string) => ({
    ...SAMPLE_GARMENTS[0],
    id,
    name: id,
    source: "upload" as const,
    imageDataUrl: "data:image/png;base64,AAAA",
  });
  const wardrobe = [mk("a"), mk("b"), mk("c")];
  const { wardrobe: after, removed } = removeWardrobeGarment(wardrobe, "b");
  assert.deepEqual(after.map((g) => g.id), ["a", "c"]);
  assert.equal(removed?.index, 1);
  // An upload added while the undo toast is up keeps the front slot;
  // b returns to its original index instead of jumping ahead of it.
  const restored = restoreWardrobeGarment([mk("new"), ...after], removed!);
  assert.deepEqual(restored.map((g) => g.id), ["new", "b", "a", "c"]);
  // Double-undo / unknown id are no-ops; restore respects the 12 cap.
  assert.equal(restoreWardrobeGarment(restored, removed!), restored);
  assert.equal(removeWardrobeGarment(wardrobe, "missing").removed, null);
  const full = Array.from({ length: 12 }, (_, i) => mk(`up-${i}`));
  assert.equal(restoreWardrobeGarment(full, removed!).length, 12);
});

test("persisted fitting session restores sanitized, defaults when corrupt", () => {
  assert.deepEqual(sanitizePersistedSession(null), DEFAULT_FITTING_SESSION);
  assert.deepEqual(sanitizePersistedSession("junk"), DEFAULT_FITTING_SESSION);
  const restored = sanitizePersistedSession({
    gender: "male",
    persona: "B",
    bodyType: "muscular",
    metrics: { heightCm: 999, weightKg: "heavy", shoulderCm: 50, waistCm: 90 },
    poseId: "side_look",
    angleDeg: 450,
    stageMode: "3d",
  });
  assert.equal(restored.gender, "male");
  assert.equal(restored.persona, "B");
  assert.equal(restored.bodyType, "muscular");
  assert.equal(restored.metrics.heightCm, 195);
  // Non-number weight falls back to that model's default, not NaN.
  assert.equal(restored.metrics.weightKg, getModelSpec("male", "muscular").defaultMetrics.weightKg);
  assert.equal(restored.poseId, "side_look");
  assert.equal(restored.angleDeg, 90);
  assert.equal(restored.stageMode, "3d");
  const bogus = sanitizePersistedSession({ gender: "x", poseId: "fly", stageMode: "vr", angleDeg: NaN });
  assert.equal(bogus.gender, "female");
  assert.equal(bogus.poseId, "stand");
  assert.equal(bogus.stageMode, "simulation");
  assert.equal(bogus.angleDeg, 0);
});

test("clear-all summary counts personal data, samples stay worn", () => {
  const upload = { ...SAMPLE_GARMENTS[0], id: "up-1", source: "upload" as const, imageDataUrl: "data:image/png;base64,AAAA" };
  const sample = SAMPLE_GARMENTS[1];
  const summary = summarizeLocalData({
    customWardrobe: [upload],
    savedLooks: [],
    activeGarments: [sample, upload],
  });
  assert.deepEqual(summary, { wardrobeCount: 1, savedLookCount: 0, wornUploadCount: 1, hasLocalData: true });
  assert.deepEqual(stripUploadedGarments([sample, upload]).map((g) => g.id), [sample.id]);
  const empty = summarizeLocalData({ customWardrobe: [], savedLooks: [], activeGarments: [sample] });
  assert.equal(empty.hasLocalData, false);
  assert.equal(empty.wornUploadCount, 0);
});

test("saved look summary text lists model, pose and garments with sizes", () => {
  const look = {
    id: "look-1",
    title: "通勤\n套装",
    createdAt: "2026-12-25T00:00:00.000Z",
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "slim" as const,
    metrics: { heightCm: 168, weightKg: 47, shoulderCm: 38, waistCm: 60 },
    poseId: "side_look" as const,
    angleDeg: 450,
    garments: [
      { ...SAMPLE_GARMENTS[0], recommendedSize: "M" as const, imageDataUrl: "data:image/png;base64,AAAA" },
      SAMPLE_GARMENTS[2],
    ],
  };
  const text = buildLookSummaryText(look);
  assert.match(text, /【云裳试衣】通勤 套装/);
  assert.match(text, /女模 · 偏瘦（林知夏） 168cm \/ 47kg/);
  assert.match(text, /Pose：侧身回眸 · 视角 90°/);
  assert.match(text, /- 上装｜/);
  assert.match(text, /推荐尺码 M/);
  // No image payload ever leaks into the shareable text.
  assert.equal(text.includes("data:image"), false);
  const empty = buildLookSummaryText({ ...look, title: "  ", garments: [] });
  assert.match(empty, /未命名穿搭/);
  assert.match(empty, /基础打底造型（未搭配衣物）/);
});

test("garment size advice tracks current metrics, flags stale stored size", () => {
  const slim = { heightCm: 165, weightKg: 47, shoulderCm: 38, waistCm: 60 };
  const heavier = { heightCm: 165, weightKg: 72, shoulderCm: 42, waistCm: 80 };
  // Sample garment: no stored size, live advice only, never stale.
  const sample = garmentSizeAdvice({ fitType: "regular" }, slim, "female");
  assert.equal(sample.storedSize, undefined);
  assert.equal(sample.liveSize, recommendGarmentSize(slim, "female", "regular"));
  assert.equal(sample.isStale, false);
  // Upload sized for the old body goes stale after the sliders move.
  const stale = garmentSizeAdvice(
    { fitType: "regular", recommendedSize: sample.liveSize },
    heavier,
    "female"
  );
  assert.equal(stale.isStale, true);
  assert.notEqual(stale.liveSize, stale.storedSize);
  // Stored size matching the current body is not flagged.
  const fresh = garmentSizeAdvice(
    { fitType: "regular", recommendedSize: stale.liveSize },
    heavier,
    "female"
  );
  assert.equal(fresh.isStale, false);
  // The garment's own fit type drives the advice (slim + wide waist upsizes).
  const slimFit = garmentSizeAdvice({ fitType: "slim" }, heavier, "female");
  assert.equal(slimFit.liveSize, recommendGarmentSize(heavier, "female", "slim"));
});

test("auto outfit builds a complete, layering-legal set and rotates", () => {
  const outfit = buildAutoOutfit(SAMPLE_GARMENTS, 0);
  const cats = outfit.map((g) => g.category);
  // Complete base: top+bottom or dress/set, at most one outerwear,
  // never a dress mixed with top/bottom.
  const complete =
    (cats.includes("top") && cats.includes("bottom")) ||
    cats.includes("dress") ||
    cats.includes("set");
  assert.equal(complete, true);
  assert.equal(cats.filter((c) => c === "outerwear").length <= 1, true);
  if (cats.includes("dress") || cats.includes("set")) {
    assert.equal(cats.includes("top") || cats.includes("bottom"), false);
  }
  // Deterministic for a seed; excluding the worn set changes the pick.
  assert.deepEqual(
    buildAutoOutfit(SAMPLE_GARMENTS, 0).map((g) => g.id),
    outfit.map((g) => g.id)
  );
  const next = buildAutoOutfit(SAMPLE_GARMENTS, 0, outfit.map((g) => g.id));
  assert.notDeepEqual(
    [...next.map((g) => g.id)].sort(),
    [...outfit.map((g) => g.id)].sort()
  );
  // Returned garments are copies: fine-tuning must not mutate samples.
  outfit[0].adjustment.scale = 9;
  assert.notEqual(
    SAMPLE_GARMENTS.find((g) => g.id === outfit[0].id)?.adjustment.scale,
    9
  );
});

test("auto outfit avoids summer+winter clash and handles partial pools", () => {
  const mk = (id: string, category: string, season: string) => ({
    ...SAMPLE_GARMENTS[0],
    id,
    category: category as never,
    season: season as never,
    style: [] as string[],
  });
  const pool = [
    mk("summer-top", "top", "summer"),
    mk("summer-bottom", "bottom", "summer"),
    mk("winter-coat", "outerwear", "winter"),
  ];
  // Winter coat over a summer base scores below the bare summer set.
  assert.deepEqual(
    buildAutoOutfit(pool, 0).map((g) => g.id).sort(),
    ["summer-bottom", "summer-top"]
  );
  assert.deepEqual(buildAutoOutfit([], 0), []);
  // Partial pool still yields something wearable, deduped by id.
  const partial = buildAutoOutfit([pool[2], pool[2]], 3);
  assert.deepEqual(partial.map((g) => g.id), ["winter-coat"]);
});

test("wardrobe filter covers uploads and samples, incl. set category", () => {
  const uploaded = {
    ...SAMPLE_GARMENTS[0],
    id: "up-set",
    name: "My Denim Set",
    category: "set" as const,
    color: "靛蓝",
    source: "upload" as const,
  };
  const pool = [...SAMPLE_GARMENTS, uploaded];
  // Category chip now reaches uploaded items and the set category.
  assert.deepEqual(
    filterGarments(pool, { category: "set", query: "" }).map((g) => g.id),
    ["up-set"]
  );
  assert.ok(
    filterGarments(pool, { category: "top", query: "" }).every(
      (g) => g.category === "top"
    )
  );
  // Multi-token AND across name/color/labels; Latin case-insensitive.
  assert.deepEqual(
    filterGarments(pool, { category: "all", query: "denim 套装" }).map(
      (g) => g.id
    ),
    ["up-set"]
  );
  assert.ok(
    filterGarments(pool, { category: "all", query: "通勤" }).length >= 2
  );
  assert.deepEqual(
    filterGarments(pool, { category: "dress", query: "牛仔" }),
    []
  );
  // Blank query + all category is identity (order preserved).
  assert.deepEqual(
    filterGarments(pool, { category: "all", query: "  " }).map((g) => g.id),
    pool.map((g) => g.id)
  );
});

test("saved look rename normalizes titles and no-ops on blank/unknown", () => {
  const base = {
    createdAt: new Date(0).toISOString(),
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "regular" as const,
    metrics: { heightCm: 168, weightKg: 55, shoulderCm: 40, waistCm: 67 },
    poseId: "stand" as const,
    angleDeg: 0,
    garments: [],
  };
  const looks = [
    { ...base, id: "a", title: "衬衫 / 牛仔裤" },
    { ...base, id: "b", title: "连衣裙" },
  ];
  const renamed = renameSavedLook(looks, "a", "  面试\n那套  ");
  assert.equal(renamed.renamed, true);
  assert.equal(renamed.looks[0].title, "面试 那套");
  assert.equal(renamed.looks[1], looks[1]);
  // Blank, non-string, unknown id and unchanged title keep the same array.
  for (const [id, title] of [
    ["a", "   "],
    ["a", null],
    ["missing", "新名"],
    ["a", "衬衫 / 牛仔裤"],
  ] as const) {
    const r = renameSavedLook(looks, id, title);
    assert.equal(r.renamed, false);
    assert.equal(r.looks, looks);
  }
  // Length caps by code point: emoji are never split into lone surrogates.
  const long = normalizeLookTitle("👗".repeat(LOOK_TITLE_MAX_CHARS + 5));
  assert.equal([...(long ?? "")].length, LOOK_TITLE_MAX_CHARS);
  // Renamed title survives the storage sanitizer round-trip.
  const restored = sanitizeSavedLooks(renamed.looks);
  assert.equal(restored[0].title, "面试 那套");
});

test("saved look search matches title/garment/body/pose and sorts without mutating", () => {
  const dress = SAMPLE_GARMENTS.find((g) => g.category === "dress")!;
  const base = {
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "regular" as const,
    metrics: { heightCm: 168, weightKg: 55, shoulderCm: 40, waistCm: 67 },
    poseId: "side_look" as const,
    angleDeg: 0,
    garments: [dress],
  };
  const looks = [
    { ...base, id: "new", title: "面试那套", createdAt: "2026-12-25T10:00:00.000Z" },
    {
      ...base,
      id: "old",
      title: "周末那套",
      createdAt: "2026-12-24T10:00:00.000Z",
      gender: "male" as const,
      bodyType: "slim" as const,
      poseId: "stand" as const,
      garments: [],
    },
    { ...base, id: "bad-date", title: "无日期", createdAt: "not-a-date", garments: [] },
  ];
  const ids = (list: { id: string }[]) => list.map((l) => l.id);
  // Multi-token AND across title + garment category label.
  assert.deepEqual(ids(searchSavedLooks(looks, "面试 连衣裙")), ["new"]);
  // Body display label （强壮 = regular), pose label and metrics are searchable.
  assert.deepEqual(ids(searchSavedLooks(looks, "女模 强壮 侧身回眸 168cm")), ["new", "bad-date"]);
  assert.deepEqual(ids(searchSavedLooks(looks, "男模 偏瘦")), ["old"]);
  assert.deepEqual(searchSavedLooks(looks, "不存在的词"), []);
  // Sorting: newest first (bad date sinks), oldest, zh title; input untouched.
  assert.deepEqual(ids(searchSavedLooks(looks, "")), ["new", "old", "bad-date"]);
  assert.deepEqual(ids(searchSavedLooks(looks, "", "oldest")), ["bad-date", "old", "new"]);
  assert.deepEqual(ids(searchSavedLooks(looks, "", "title")), ["new", "bad-date", "old"]);
  assert.deepEqual(ids(looks), ["new", "old", "bad-date"]);
});

test("pinned saved looks sort first and survive cap eviction", () => {
  const base = {
    gender: "female" as const,
    persona: "A" as const,
    bodyType: "regular" as const,
    metrics: { heightCm: 168, weightKg: 55, shoulderCm: 40, waistCm: 67 },
    poseId: "stand" as const,
    garments: [],
  };
  const mk = (id: string, angleDeg: number, pinned = false) => ({
    ...base,
    id,
    title: id,
    createdAt: "2026-12-25T00:00:00.000Z",
    angleDeg,
    ...(pinned ? { pinned: true } : {}),
  });
  // Toggle on/off; unknown id is a same-array no-op.
  const looks = [mk("a", 0), mk("b", 10)];
  const pinned = togglePinnedSavedLook(looks, "b");
  assert.equal(pinned.toggled, true);
  assert.equal(pinned.pinned, true);
  assert.equal(pinned.looks[1].pinned, true);
  assert.equal(togglePinnedSavedLook(pinned.looks, "b").looks[1].pinned, undefined);
  const missing = togglePinnedSavedLook(looks, "missing");
  assert.equal(missing.toggled, false);
  assert.equal(missing.looks, looks);
  // Pinned flag survives storage sanitizing; non-boolean junk does not.
  const restored = sanitizeSavedLooks([
    mk("keep", 0, true),
    { ...mk("junk", 20), pinned: "yes" },
  ]);
  assert.equal(restored[0].pinned, true);
  assert.equal(restored[1].pinned, undefined);
  // At the cap the oldest look is pinned: the oldest unpinned goes instead.
  const full = [
    ...Array.from({ length: 19 }, (_, i) => mk(`look-${i}`, i * 10)),
    mk("oldest-pinned", 190, true),
  ];
  const overflow = addSavedLook(full, mk("new", 355));
  assert.equal(overflow.looks.length, 20);
  assert.equal(overflow.evictedCount, 1);
  assert.equal(overflow.evictedPinnedCount, 0);
  assert.ok(overflow.looks.some((l) => l.id === "oldest-pinned"));
  assert.ok(!overflow.looks.some((l) => l.id === "look-18"));
  // Every slot pinned: the cap still wins and the result says so.
  const allPinned = Array.from({ length: 20 }, (_, i) =>
    mk(`pin-${i}`, i * 10, true)
  );
  const forced = addSavedLook(allPinned, mk("newer", 355));
  assert.equal(forced.looks.length, 20);
  assert.equal(forced.evictedPinnedCount, 1);
  // Pinned leads every sort and is findable by the 置顶 token.
  const mixed = [
    { ...mk("newer-unpinned", 0), createdAt: "2026-12-25T10:00:00.000Z" },
    { ...mk("older-pinned", 10, true), createdAt: "2026-12-24T10:00:00.000Z" },
  ];
  assert.deepEqual(
    searchSavedLooks(mixed, "").map((l) => l.id),
    ["older-pinned", "newer-unpinned"]
  );
  assert.deepEqual(
    searchSavedLooks(mixed, "", "title").map((l) => l.id),
    ["older-pinned", "newer-unpinned"]
  );
  assert.deepEqual(
    searchSavedLooks(mixed, "置顶").map((l) => l.id),
    ["older-pinned"]
  );
});

test("size guide evaluation marks per-metric landing sizes and between-sizes", () => {
  // Fully inside female M.
  const inside = evaluateSizeGuide("female", {
    heightCm: 166, weightKg: 55, shoulderCm: 40, waistCm: 68,
  });
  assert.equal(inside.bestSize, "M");
  assert.equal(inside.isBetweenSizes, false);
  assert.equal(inside.outOfTable, null);
  assert.equal(inside.rows.find((r) => r.row.size === "M")?.inCount, 4);

  // Tall but slim: height lands in L/XL, the rest in M -> between sizes.
  const split = evaluateSizeGuide("female", {
    heightCm: 172, weightKg: 55, shoulderCm: 40, waistCm: 68,
  });
  assert.equal(split.isBetweenSizes, true);
  assert.ok(split.splitSizes.includes("M"));
  assert.ok(split.splitSizes.includes("L"));
  assert.equal(split.bestSize, "M");

  // Beyond the female table (recommendGarmentSize can return 3XL here):
  // no row contains any metric, reported as out-of-table above.
  const beyond = evaluateSizeGuide("female", {
    heightCm: 188, weightKg: 95, shoulderCm: 48, waistCm: 96,
  });
  assert.deepEqual(beyond.splitSizes, []);
  assert.equal(beyond.outOfTable, "above");
  assert.equal(beyond.bestSize, "XXL");
  assert.equal(recommendGarmentSize(
    { heightCm: 188, weightKg: 95, shoulderCm: 48, waistCm: 96 }, "female"
  ), "3XL");

  // Below the male table (which starts at S).
  const below = evaluateSizeGuide("male", {
    heightCm: 155, weightKg: 45, shoulderCm: 38, waistCm: 62,
  });
  assert.equal(below.outOfTable, "below");
  assert.equal(below.bestSize, "S");

  // Tables stay ordered with sane ranges.
  for (const rows of Object.values(SIZE_GUIDE_TABLES)) {
    for (const row of rows) {
      for (const key of ["height", "weight", "shoulder", "waist"] as const) {
        assert.ok(row[key].min < row[key].max, `${row.size} ${key}`);
      }
    }
  }
});

test("local data backup round-trips, sanitizes and merges without overwriting", () => {
  const img = "data:image/png;base64,iVBORw0KGgo=";
  const upload = {
    ...SAMPLE_GARMENTS[0],
    id: "up-1",
    source: "upload" as const,
    sampleKey: undefined,
    imageDataUrl: img,
    rawImageDataUrl: img,
  };
  const top = SAMPLE_GARMENTS.find((g) => g.category === "top")!;
  const look = {
    id: "look-1",
    title: "备份穿搭",
    createdAt: "2026-12-25T00:00:00.000Z",
    gender: "male" as const,
    persona: "B" as const,
    bodyType: "muscular" as const,
    metrics: { heightCm: 180, weightKg: 80, shoulderCm: 48, waistCm: 84 },
    poseId: "stand" as const,
    angleDeg: 45,
    garments: [upload],
  };
  const session = {
    ...DEFAULT_FITTING_SESSION,
    gender: "male" as const,
    angleDeg: 90,
  };
  const backup = buildLocalDataBackup(
    { wardrobe: [upload], looks: [look], session },
    "2026-12-25T15:23:00.000Z"
  );
  // Raw upload photos never enter the backup file.
  assert.equal(backup.wardrobe[0].rawImageDataUrl, undefined);
  assert.equal(backup.looks[0].garments[0].rawImageDataUrl, undefined);
  assert.equal(backup.exportedAt, "2026-12-25T15:23:00.000Z");

  // Round-trip through JSON + the untrusted-file parser.
  const parsed = parseLocalDataBackup(JSON.parse(JSON.stringify(backup)));
  assert.ok(parsed);
  assert.equal(parsed.wardrobe[0].id, "up-1");
  assert.equal(parsed.looks[0].title, "备份穿搭");
  assert.equal(parsed.session.gender, "male");
  assert.equal(parsed.session.angleDeg, 90);

  // Not a backup / wrong version / missing arrays: rejected whole.
  assert.equal(parseLocalDataBackup(null), null);
  assert.equal(parseLocalDataBackup({ app: "other", version: 1, wardrobe: [], looks: [] }), null);
  assert.equal(parseLocalDataBackup({ ...backup, version: 2 }), null);
  assert.equal(parseLocalDataBackup({ ...backup, wardrobe: "x" }), null);

  // Hostile rows inside a valid envelope are sanitized, not trusted:
  // an upload with a non-image URL drops out, session enums fall back.
  const hostile = parseLocalDataBackup({
    ...backup,
    wardrobe: [{ ...upload, id: "evil", imageDataUrl: "javascript:alert(1)" }],
    session: { gender: "x", metrics: { heightCm: 9999 } },
  });
  assert.ok(hostile);
  assert.equal(hostile.wardrobe.length, 0);
  assert.equal(hostile.session.gender, "female");
  assert.ok(hostile.session.metrics.heightCm <= 195);

  // Merge onto existing data: duplicates (wardrobe id, look id and
  // look content under a new id) skip, genuinely new entries append,
  // current copies win.
  const currentLook = { ...look, id: "look-current", garments: [top] };
  const sameContentNewId = { ...currentLook, id: "look-clone" };
  const newLook = { ...look, id: "look-2", angleDeg: 180 };
  const merged = mergeLocalDataBackup(
    { wardrobe: [upload], looks: [currentLook] },
    { ...backup, wardrobe: [upload, { ...upload, id: "up-2" }], looks: [sameContentNewId, newLook] }
  );
  assert.deepEqual(merged.wardrobe.map((g) => g.id), ["up-1", "up-2"]);
  assert.deepEqual(merged.looks.map((l) => l.id), ["look-current", "look-2"]);
  assert.equal(merged.addedWardrobeCount, 1);
  assert.equal(merged.addedLooksCount, 1);
  assert.equal(merged.skippedCount, 2);

  // Caps hold on merge: a full wardrobe/looks list imports nothing.
  const fullWardrobe = Array.from({ length: 12 }, (_, i) => ({ ...upload, id: `w-${i}` }));
  const capped = mergeLocalDataBackup(
    { wardrobe: fullWardrobe, looks: [] },
    backup
  );
  assert.equal(capped.wardrobe.length, 12);
  assert.equal(capped.addedWardrobeCount, 0);
  assert.equal(capped.addedLooksCount, 1);
});

test("evaluateOutfit flags missing pieces, season clashes and palette", () => {
  const base = SAMPLE_GARMENTS[0];
  const piece = (patch: Partial<typeof base>) => ({ ...base, ...patch });

  // Nothing worn: not complete, both base pieces missing.
  const empty = evaluateOutfit([]);
  assert.equal(empty.complete, false);
  assert.deepEqual(empty.missing, ["top", "bottom"]);
  assert.equal(empty.headline, "还没有穿戴单品");
  assert.deepEqual(empty.palette, []);

  // Top only (plus outerwear) still needs a bottom; dress alone is
  // complete; top+bottom is complete with outerwear optional.
  const topOnly = evaluateOutfit([
    piece({ id: "t", category: "top" }),
    piece({ id: "o", category: "outerwear" }),
  ]);
  assert.equal(topOnly.complete, false);
  assert.deepEqual(topOnly.missing, ["bottom"]);
  assert.equal(topOnly.headline, "还缺下装");
  assert.equal(evaluateOutfit([piece({ id: "d", category: "dress" })]).complete, true);
  assert.equal(
    evaluateOutfit([
      piece({ id: "t", category: "top" }),
      piece({ id: "b", category: "bottom" }),
    ]).complete,
    true
  );
  // Outerwear alone needs the whole base.
  assert.deepEqual(
    evaluateOutfit([piece({ id: "o", category: "outerwear" })]).missing,
    ["top", "bottom"]
  );

  // Summer + winter clash is named; "all" never clashes and stays
  // out of the season list.
  const clash = evaluateOutfit([
    piece({ id: "t", category: "top", name: "短袖T恤", season: "summer" }),
    piece({ id: "b", category: "bottom", name: "加绒长裤", season: "winter" }),
  ]);
  assert.equal(clash.complete, true);
  assert.equal(clash.seasonClash, true);
  assert.equal(clash.headline, "穿搭完整，但季节冲突");
  assert.ok(clash.notes.some((n) => n.includes("短袖T恤") && n.includes("加绒长裤")));
  const allSeason = evaluateOutfit([
    piece({ id: "t", category: "top", season: "all" }),
    piece({ id: "b", category: "bottom", season: "spring" }),
  ]);
  assert.equal(allSeason.seasonClash, false);
  assert.deepEqual(allSeason.seasons, ["spring"]);

  // Palette: short hex expands, duplicates (any case) collapse to
  // the first piece's color name, invalid hex is skipped, and a
  // duplicated worn id counts once.
  const palette = evaluateOutfit([
    piece({ id: "t", category: "top", color: "白色", hexColor: "#fff" }),
    piece({ id: "b", category: "bottom", color: "米白", hexColor: "#FFFFFF" }),
    piece({ id: "o", category: "outerwear", color: "未知", hexColor: "red" }),
    piece({ id: "t", category: "top", color: "黑色", hexColor: "#000000" }),
  ]);
  assert.deepEqual(palette.palette, [{ hex: "#FFFFFF", colorLabel: "白色" }]);

  // Shared styles need ≥2 pieces, most-shared first.
  const styled = evaluateOutfit([
    piece({ id: "t", category: "top", style: ["通勤", "极简"] }),
    piece({ id: "b", category: "bottom", style: ["通勤", "极简"] }),
    piece({ id: "o", category: "outerwear", style: ["通勤", "复古"] }),
  ]);
  assert.deepEqual(styled.sharedStyles, ["通勤", "极简"]);
});

test("clampGarmentAdjustment bounds every field incl. opacity", () => {
  // Opacity was rendered and sanitized but had no slider; its bound
  // now lives in the shared limits the UI reads.
  assert.deepEqual(GARMENT_ADJUSTMENT_LIMITS.opacity, { min: 0.2, max: 1 });
  const clamped = clampGarmentAdjustment(DEFAULT_ADJUSTMENT, {
    offsetX: 999,
    offsetY: -999,
    scale: 9,
    widthScale: 0,
    opacity: 0,
  });
  assert.deepEqual(clamped, {
    offsetX: 15,
    offsetY: -15,
    scale: 1.45,
    widthScale: 0.75,
    opacity: 0.2,
  });
  // In-range values pass through; untouched fields keep current.
  const tweaked = clampGarmentAdjustment(
    { ...DEFAULT_ADJUSTMENT, offsetX: 3 },
    { opacity: 0.5 }
  );
  assert.equal(tweaked.opacity, 0.5);
  assert.equal(tweaked.offsetX, 3);
  // Non-finite patch values keep the current value, never poison it.
  const guarded = clampGarmentAdjustment(tweaked, {
    opacity: Number.NaN,
    scale: Number.POSITIVE_INFINITY,
  });
  assert.equal(guarded.opacity, 0.5);
  assert.equal(guarded.scale, DEFAULT_ADJUSTMENT.scale);
  // Default detection drives the reset button's disabled state and
  // must notice an opacity-only tweak (the old reset missed it).
  assert.equal(isDefaultGarmentAdjustment(DEFAULT_ADJUSTMENT), true);
  assert.equal(
    isDefaultGarmentAdjustment({ ...DEFAULT_ADJUSTMENT, opacity: 0.5 }),
    false
  );
});

test("findDuplicateUpload matches re-uploaded photo, touch promotes it", () => {
  const base = SAMPLE_GARMENTS[0];
  const older = {
    ...base, id: "up-old", source: "upload" as const,
    imageDataUrl: "data:image/png;base64,CUTOUT_A",
    rawImageDataUrl: "data:image/jpeg;base64,RAW_A",
  };
  const newer = {
    ...base, id: "up-new", source: "upload" as const,
    imageDataUrl: "data:image/png;base64,CUTOUT_B",
  };
  const wardrobe = [newer, older];
  // Same cutout (persisted form, survives reload) is a duplicate.
  assert.equal(
    findDuplicateUpload(wardrobe, { imageDataUrl: older.imageDataUrl })?.id,
    "up-old"
  );
  // Cutout pass differed but the raw original matches in-session.
  assert.equal(
    findDuplicateUpload(wardrobe, {
      imageDataUrl: "data:image/jpeg;base64,RAW_A",
      rawImageDataUrl: "data:image/jpeg;base64,RAW_A",
    })?.id,
    "up-old"
  );
  // A different photo is not a duplicate; empty urls never match.
  assert.equal(
    findDuplicateUpload(wardrobe, { imageDataUrl: "data:image/png;base64,OTHER" }),
    undefined
  );
  assert.equal(findDuplicateUpload(wardrobe, { imageDataUrl: "" }), undefined);
  assert.equal(
    findDuplicateUpload([{ ...base, id: "s", imageDataUrl: undefined }], {
      imageDataUrl: "",
      rawImageDataUrl: "",
    }),
    undefined
  );
  // Re-upload promotes the garment so the cap evicts something else;
  // already-front and unknown ids are no-ops.
  assert.deepEqual(
    touchWardrobeGarment(wardrobe, "up-old").map((g) => g.id),
    ["up-old", "up-new"]
  );
  assert.equal(touchWardrobeGarment(wardrobe, "up-new"), wardrobe);
  assert.equal(touchWardrobeGarment(wardrobe, "missing"), wardrobe);
});

test("parseBodyMetricInput clamps, snaps to step, keeps fallback on junk", () => {
  // Exact typed values pass through (the point of the numeric input).
  assert.equal(parseBodyMetricInput("heightCm", "175", 168), 175);
  assert.equal(parseBodyMetricInput("weightKg", " 62 ", 55), 62);
  // Out of slider range clamps to the same bounds the slider uses.
  assert.equal(parseBodyMetricInput("heightCm", "220", 168), BODY_METRIC_LIMITS.heightCm.max);
  assert.equal(parseBodyMetricInput("weightKg", "30", 55), BODY_METRIC_LIMITS.weightKg.min);
  // Shoulder snaps to its 0.5 step without float dust.
  assert.equal(parseBodyMetricInput("shoulderCm", "40.3", 38), 40.5);
  assert.equal(parseBodyMetricInput("shoulderCm", "40.24", 38), 40);
  // Empty / non-numeric keeps the current value, never jumps to a bound.
  assert.equal(parseBodyMetricInput("heightCm", "", 168), 168);
  assert.equal(parseBodyMetricInput("waistCm", "abc", 64), 64);
  assert.equal(parseBodyMetricInput("waistCm", "Infinity", 64), 64);
});

test("renameGarment fixes recognition names, blank/unchanged no-op", () => {
  const base = SAMPLE_GARMENTS[0];
  const uploaded = { ...base, id: "up-1", source: "upload" as const, name: "已上传单品" };
  const other = { ...base, id: "up-2", source: "upload" as const, name: "黑裙", fabric: "雪纺", color: "黑色", style: [] };
  const wardrobe = [uploaded, other];
  // Whitespace collapsed; only the target garment changes.
  const renamed = renameGarment(wardrobe, "up-1", "  白色\n 府绸 衬衫 ");
  assert.equal(renamed.renamed, true);
  assert.equal(renamed.garments[0].name, "白色 府绸 衬衫");
  assert.equal(renamed.garments[1], other);
  // Blank / unchanged / unknown id return the original array.
  assert.equal(renameGarment(wardrobe, "up-1", "   ").garments, wardrobe);
  assert.equal(renameGarment(wardrobe, "up-1", "已上传单品").renamed, false);
  assert.equal(renameGarment(wardrobe, "missing", "新名").garments, wardrobe);
  // Cap matches the persisted-name limit, by code point (no split emoji).
  const long = normalizeGarmentName("衣".repeat(50));
  assert.equal([...(long ?? "")].length, GARMENT_NAME_MAX_CHARS);
  assert.equal(normalizeGarmentName(42), null);
  // Renamed garment is findable by its new name in wardrobe search.
  assert.deepEqual(
    filterGarments(renamed.garments, { category: "all", query: "府绸" }).map((g) => g.id),
    ["up-1"]
  );
});

test("patchGarmentMeta edits fit/season, drops invalid, layers worn copy", () => {
  const base = SAMPLE_GARMENTS[0];
  const uploaded = {
    ...base,
    id: "up-1",
    source: "upload" as const,
    category: "top" as const,
    fitType: "regular" as const,
    season: "all" as const,
  };
  const bottom = { ...base, id: "up-2", source: "upload" as const, category: "bottom" as const, season: "winter" as const };
  const wardrobe = [uploaded, bottom];

  // Fit/season correction lands on the target only.
  const fixed = patchGarmentMeta(wardrobe, "up-1", {
    fitType: "oversized",
    season: "summer",
  });
  assert.equal(fixed[0].fitType, "oversized");
  assert.equal(fixed[0].season, "summer");
  assert.equal(fixed[1], bottom);
  // Season fix is what the outfit check reads: summer top + winter
  // bottom clashes until the user corrects the misrecognized season.
  assert.equal(evaluateOutfit(fixed).seasonClash, true);
  assert.equal(
    evaluateOutfit(patchGarmentMeta(fixed, "up-1", { season: "winter" }))
      .seasonClash,
    false
  );

  // Invalid enums (select cast gone wrong) and blank names are
  // dropped; unchanged / unknown id return the original array.
  assert.equal(
    patchGarmentMeta(wardrobe, "up-1", {
      fitType: "baggy" as never,
      season: "monsoon" as never,
      name: "   ",
    }),
    wardrobe
  );
  assert.equal(patchGarmentMeta(wardrobe, "up-1", { season: "all" }), wardrobe);
  assert.equal(patchGarmentMeta(wardrobe, "missing", { season: "summer" }), wardrobe);

  // Worn copy: recategorizing to dress takes the bottom off;
  // wardrobe copy keeps every garment.
  const worn = patchGarmentMeta(
    wardrobe,
    "up-1",
    { category: "dress" },
    { applyLayering: true }
  );
  assert.deepEqual(worn.map((g) => g.id), ["up-1"]);
  assert.equal(worn[0].category, "dress");
  assert.equal(patchGarmentMeta(wardrobe, "up-1", { category: "dress" }).length, 2);
});

test("patchGarmentMeta edits fabric and style tags, drops invalid", () => {
  const base = SAMPLE_GARMENTS[0];
  const uploaded = {
    ...base,
    id: "up-fabric",
    source: "upload" as const,
    fabric: "常规面料",
    style: ["日常"],
  };
  const wardrobe = [uploaded];

  // Fabric/style correction lands normalized: whitespace collapsed,
  // duplicate tags dropped, order kept — what search, auto-outfit
  // shared-tag scoring and the look summary read.
  const fixed = patchGarmentMeta(wardrobe, "up-fabric", {
    fabric: "  美利奴   羊毛 ",
    style: ["极简", "通勤", "极简", "  "],
  });
  assert.equal(fixed[0].fabric, "美利奴 羊毛");
  assert.deepEqual(fixed[0].style, ["极简", "通勤"]);
  assert.equal(filterGarments(fixed, { category: "all", query: "美利奴" }).length, 1);
  assert.equal(filterGarments(fixed, { category: "all", query: "通勤" }).length, 1);

  // Text-field input parses comma/顿号/whitespace separators.
  assert.deepEqual(normalizeGarmentStyleTags("极简、通勤, 百搭"), [
    "极简",
    "通勤",
    "百搭",
  ]);
  // Caps: 4 tags x 12 chars, fabric 24 — mirrors the sanitizer, so an
  // edited garment survives a persist/reload round-trip unchanged.
  assert.equal(
    normalizeGarmentStyleTags(["a", "b", "c", "d", "e"])?.length,
    GARMENT_STYLE_MAX_TAGS
  );
  assert.equal(normalizeGarmentStyleTags(["x".repeat(30)])?.[0].length, 12);
  assert.equal(normalizeGarmentFabric("x".repeat(40))?.length, GARMENT_FABRIC_MAX_CHARS);
  const roundTripped = sanitizeGarmentAnalysis(fixed[0]);
  assert.equal(roundTripped.fabric, fixed[0].fabric);
  assert.deepEqual(roundTripped.style, fixed[0].style);

  // Blank fabric / empty tag list dropped; unchanged (incl. same tags
  // in a fresh array) returns the original, no storage write.
  assert.equal(
    patchGarmentMeta(wardrobe, "up-fabric", { fabric: "  ", style: [] }),
    wardrobe
  );
  assert.equal(
    patchGarmentMeta(fixed, "up-fabric", {
      fabric: "美利奴 羊毛",
      style: ["极简", "通勤"],
    }),
    fixed
  );
  assert.equal(normalizeGarmentStyleTags(""), null);
  assert.equal(normalizeGarmentStyleTags(42), null);
  assert.equal(normalizeGarmentFabric(null), null);
});

test("patchGarmentMeta edits color name and hex, drops invalid color", () => {
  const base = SAMPLE_GARMENTS[0];
  const uploaded = {
    ...base,
    id: "up-color",
    source: "upload" as const,
    color: "未知色",
    hexColor: "#444448",
  };
  const wardrobe = [uploaded];

  // Color correction lands normalized: whitespace collapsed, short hex
  // expanded to uppercase #RRGGBB — what search/palette/summary read.
  const fixed = patchGarmentMeta(wardrobe, "up-color", {
    color: "  雾霾   蓝 ",
    hexColor: "#7a9",
  });
  assert.equal(fixed[0].color, "雾霾 蓝");
  assert.equal(fixed[0].hexColor, "#77AA99");
  assert.equal(evaluateOutfit(fixed).palette[0].colorLabel, "雾霾 蓝");
  assert.equal(filterGarments(fixed, { category: "all", query: "雾霾" }).length, 1);

  // Invalid hex / blank color dropped; unchanged returns original.
  assert.equal(
    patchGarmentMeta(wardrobe, "up-color", { color: "  ", hexColor: "blue" }),
    wardrobe
  );
  assert.equal(
    patchGarmentMeta(fixed, "up-color", { color: "雾霾 蓝", hexColor: "#77aa99" }),
    fixed
  );

  // Caps mirror the recognition sanitizer (16 chars, code-point safe).
  assert.equal(normalizeGarmentColor("x".repeat(30))?.length, GARMENT_COLOR_MAX_CHARS);
  assert.equal(normalizeGarmentColor("   "), null);
  assert.equal(normalizeHexColor("#abc"), "#AABBCC");
  assert.equal(normalizeHexColor("#abcd"), null);
  assert.equal(normalizeHexColor(42), null);
});

test("patchGarmentMeta edits and clears styling tip, tip is searchable", () => {
  const uploaded = {
    ...SAMPLE_GARMENTS[0],
    id: "up-tip",
    source: "upload" as const,
    stylingTip: "AI 写的错误提示",
  };
  const wardrobe = [uploaded];

  const fixed = patchGarmentMeta(wardrobe, "up-tip", {
    stylingTip: "  面试穿，\n配深色直筒裤 ",
  });
  assert.equal(fixed[0].stylingTip, "面试穿， 配深色直筒裤");
  assert.equal(filterGarments(fixed, { category: "all", query: "面试穿" }).length, 1);
  const look = {
    id: "look-tip", title: "通勤", createdAt: "2026-12-25T00:00:00.000Z",
    gender: "female" as const, persona: "A" as const, bodyType: "regular" as const,
    metrics: { heightCm: 168, weightKg: 55, shoulderCm: 40, waistCm: 68 },
    poseId: "stand" as const, angleDeg: 0, garments: fixed,
  };
  assert.equal(searchSavedLooks([look], "直筒裤").length, 1);
  // Round-trip: sanitizer uses the same normalization/cap.
  assert.equal(sanitizeGarmentAnalysis(fixed[0]).stylingTip, fixed[0].stylingTip);
  assert.equal(
    normalizeGarmentStylingTip("x".repeat(200))?.length,
    GARMENT_STYLING_TIP_MAX_CHARS
  );

  // Blank clears (unlike other text fields); clearing again / unchanged
  // returns the original array, no storage write. "" counts as cleared.
  const cleared = patchGarmentMeta(fixed, "up-tip", { stylingTip: "  " });
  assert.equal(cleared[0].stylingTip, undefined);
  assert.equal(patchGarmentMeta(cleared, "up-tip", { stylingTip: "" }), cleared);
  assert.equal(
    patchGarmentMeta([{ ...uploaded, stylingTip: "" }], "up-tip", { stylingTip: "" }).length,
    1
  );
  const emptyTip = [{ ...uploaded, stylingTip: "" }];
  assert.equal(patchGarmentMeta(emptyTip, "up-tip", { stylingTip: "" }), emptyTip);
  assert.equal(patchGarmentMeta(fixed, "up-tip", { stylingTip: "面试穿， 配深色直筒裤" }), fixed);
  assert.equal(normalizeGarmentStylingTip("   "), null);
  assert.equal(normalizeGarmentStylingTip(42), null);
});
