import test from "node:test";
import assert from "node:assert/strict";
import { anchorsFromSkeleton, bodyWidthScaleForMorph } from "./skeletonAnchors";

test("anchorsFromSkeleton maps bones to stage anchors and rejects missing rig", () => {
  const bones: Record<string, { x: number; y: number; z: number }> = {
    "shoulder.L": { x: -0.11, y: 1.45, z: 0 },
    "shoulder.R": { x: 0.11, y: 1.45, z: 0 },
    spine: { x: 0, y: 1.0, z: 0 },
  };
  const query = {
    getBoneWorldPosition: (n: string) => bones[n] ?? null,
    projectToStage: (p: { x: number; y: number }) => ({ x: p.x + 0.5, y: 1 - p.y / 1.8 }),
  };
  const anchors = anchorsFromSkeleton(query);
  assert.ok(anchors);
  assert.ok(Math.abs(anchors.shoulderLeft.x - 0.39) < 1e-9);
  assert.ok(anchors.waistCenter.y > anchors.shoulderLeft.y);
  assert.equal(anchorsFromSkeleton({ ...query, getBoneWorldPosition: () => null }), null);
});

test("anchorsFromSkeleton alias priority, ordering, degenerate guards", () => {
  // Real GLB rig: clavicle roots (shoulder.L/R, +-0.023m) must NOT win
  // over upperarm_l/r (+-0.16m) or the garment would anchor at the neck.
  const bones: Record<string, { x: number; y: number; z: number }> = {
    "shoulder.L": { x: 0.023, y: 1.45, z: 0 },
    "shoulder.R": { x: -0.023, y: 1.45, z: 0 },
    upperarm_l: { x: 0.16, y: 1.42, z: 0 },
    upperarm_r: { x: -0.16, y: 1.42, z: 0 },
    spine: { x: 0, y: 1.0, z: 0 },
  };
  const front = {
    getBoneWorldPosition: (n: string) => bones[n] ?? null,
    projectToStage: (p: { x: number; y: number }) => ({ x: p.x + 0.5, y: 1 - p.y / 1.8 }),
  };
  const anchors = anchorsFromSkeleton(front);
  assert.ok(anchors);
  assert.ok(Math.abs(anchors.shoulderLeft.x - 0.34) < 1e-9);
  assert.ok(Math.abs(anchors.shoulderRight.x - 0.66) < 1e-9);
  const collapsed = {
    ...front,
    projectToStage: (p: { x: number; y: number }) => ({ x: 0.5 + p.x * 0.01, y: 1 - p.y / 1.8 }),
  };
  assert.equal(anchorsFromSkeleton(collapsed), null);
  const inverted = {
    getBoneWorldPosition: (n: string) =>
      n === "spine" ? { x: 0, y: 1.7, z: 0 } : bones[n] ?? null,
    projectToStage: front.projectToStage,
  };
  assert.equal(anchorsFromSkeleton(inverted), null);
  const nanProjected = {
    getBoneWorldPosition: front.getBoneWorldPosition,
    projectToStage: () => ({ x: Number.NaN, y: Number.NaN }),
  };
  assert.equal(anchorsFromSkeleton(nanProjected), null);
});

test("bodyWidthScaleForMorph matches measured GLB torso widths", () => {
  assert.equal(bodyWidthScaleForMorph("female", {}), 1);
  assert.ok(Math.abs(bodyWidthScaleForMorph("female", { fat: 1 }) - 0.345 / 0.308) < 1e-9);
  assert.ok(Math.abs(bodyWidthScaleForMorph("male", { slim: 1 }) - 0.283 / 0.29) < 1e-9);
  const half = bodyWidthScaleForMorph("female", { fat: 0.5 });
  assert.ok(half > 1 && half < bodyWidthScaleForMorph("female", { fat: 1 }));
  assert.equal(
    bodyWidthScaleForMorph("male", { muscular: 2 }),
    bodyWidthScaleForMorph("male", { muscular: 1 })
  );
  assert.equal(bodyWidthScaleForMorph("female", null), 1);
  assert.equal(bodyWidthScaleForMorph("male", undefined), 1);
  assert.equal(bodyWidthScaleForMorph("unknown" as never, { fat: 1 }), 1);
  assert.equal(bodyWidthScaleForMorph("female", { fat: Number.NaN }), 1);
  assert.equal(
    bodyWidthScaleForMorph("female", { fat: Number.NaN, slim: 1 }),
    bodyWidthScaleForMorph("female", { slim: 1 })
  );
});
