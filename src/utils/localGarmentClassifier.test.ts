import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeGarmentPixels } from "./localGarmentClassifier";

function canvas(w: number, h: number, draw: (set: (x: number, y: number, r: number, g: number, b: number) => void) => void) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = 245; data[i * 4 + 1] = 245; data[i * 4 + 2] = 245; data[i * 4 + 3] = 255;
  }
  draw((x, y, r, g, b) => {
    const i = (y * w + x) * 4;
    data[i] = r; data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255;
  });
  return data;
}
const rect = (set: any, x0: number, y0: number, x1: number, y1: number, r: number, g: number, b: number) => {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, r, g, b);
};

test("wide subject classifies as top with real anchor and color", () => {
  const hint = analyzeGarmentPixels(canvas(100, 100, (s) => rect(s, 20, 25, 79, 74, 60, 90, 160)), 100, 100);
  assert.equal(hint?.category, "top");
  assert.deepEqual(hint?.anchor, { x: 20, y: 25, width: 60, height: 50 });
  assert.equal(hint?.hexColor, "#3C5AA0");
  assert.equal(hint?.suspectNonGarment, false);
});

test("tall narrow subject classifies as bottom, not top", () => {
  const hint = analyzeGarmentPixels(canvas(100, 100, (s) => rect(s, 35, 10, 64, 89, 50, 50, 55)), 100, 100);
  assert.equal(hint?.category, "bottom");
});

test("tall flared subject classifies as dress", () => {
  const hint = analyzeGarmentPixels(canvas(100, 100, (s) => {
    rect(s, 40, 10, 59, 39, 180, 60, 80);
    rect(s, 25, 40, 74, 89, 180, 60, 80);
  }), 100, 100);
  assert.equal(hint?.category, "dress");
});

test("tiny foreground is suspect non-garment", () => {
  const hint = analyzeGarmentPixels(canvas(100, 100, (s) => rect(s, 48, 48, 51, 51, 10, 10, 10)), 100, 100);
  assert.equal(hint?.suspectNonGarment, true);
});

test("blank image returns null", () => {
  assert.equal(analyzeGarmentPixels(canvas(50, 50, () => {}), 50, 50), null);
});
