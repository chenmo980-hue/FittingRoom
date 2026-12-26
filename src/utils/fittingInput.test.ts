import test from "node:test";
import assert from "node:assert/strict";
import { degradedGarmentAnalysis, normalizeGarmentAnalysis } from "./garmentAnalysis";
import { deriveLandmarks, expandAnchor, toFittingInput } from "./fittingInput";

test("toFittingInput maps recognition output to the fitting contract", () => {
  const analysis = normalizeGarmentAnalysis({
    isGarment: true,
    category: "top",
    hexColor: "#3C5AA0",
    anchor: { x: 20, y: 10, width: 60, height: 70 },
  });
  const input = toFittingInput(analysis, { rgbaImage: "data:image/png;base64,x" });
  assert.ok(input);
  assert.equal(input.category, "top");
  assert.equal(input.dominantColor, "#3C5AA0");
  assert.equal(input.rgbaImage, "data:image/png;base64,x");
  assert.equal(input.alphaMask, null);
  assert.deepEqual(input.anchor, { x: 20, y: 10, width: 60, height: 70 });
  assert.equal(input.degraded, false);
  const names = input.landmarks.map((l) => l.name);
  assert.ok(names.includes("leftShoulder") && names.includes("rightWaist"));
  for (const lm of input.landmarks) {
    assert.ok(lm.x >= 20 && lm.x <= 80, `${lm.name} x inside anchor`);
    assert.ok(lm.y >= 10 && lm.y <= 80, `${lm.name} y inside anchor`);
  }
});

test("landmarks differ by category (bottom has no shoulders)", () => {
  const anchor = { x: 25, y: 15, width: 50, height: 75 };
  const bottom = deriveLandmarks("bottom", anchor).map((l) => l.name);
  assert.ok(!bottom.includes("leftShoulder"));
  assert.ok(bottom.includes("leftHem"));
  const dress = deriveLandmarks("dress", anchor).map((l) => l.name);
  assert.ok(dress.includes("leftShoulder") && dress.includes("hemCenter"));
});

test("expandAnchor adds 5% margin and clamps to the image", () => {
  assert.deepEqual(expandAnchor({ x: 20, y: 10, width: 60, height: 70 }), {
    x: 17,
    y: 6.5,
    width: 66,
    height: 77,
  });
  const edge = expandAnchor({ x: 0, y: 0, width: 100, height: 100 });
  assert.deepEqual(edge, { x: 0, y: 0, width: 100, height: 100 });
});

test("non-garment analysis produces no fitting input; degraded is flagged", () => {
  const rejected = normalizeGarmentAnalysis({ isGarment: false, rejectReason: "主体是风景" });
  assert.equal(toFittingInput(rejected), null);
  const degraded = toFittingInput(degradedGarmentAnalysis("missing_api_key"));
  assert.ok(degraded);
  assert.equal(degraded.degraded, true);
});
