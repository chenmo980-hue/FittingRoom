/**
 * 3D-stage skeleton anchors + morph body-width scale (paul/贴合岗).
 *
 * Ported 2026-12-25 from paul's garmentFitting module (branch
 * paul/garment-fitting-on-main) onto the new main, where Stage3D
 * (ronald) already landed but these two interfaces had not: the stage
 * supplies bone world positions + a world->stage projection, fitting
 * code consumes ModelAnchors; bodyWidthScaleForMorph widens the
 * garment as morphs widen the torso (bone anchors do not move).
 * Pure and DOM-free so it is unit-testable in Node.
 */
import type { Gender } from "./fittingMath";

export interface Point {
  x: number;
  y: number;
}

export interface ModelAnchors {
  shoulderLeft: Point;
  shoulderRight: Point;
  waistCenter: Point;
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface SkeletonAnchorQuery {
  /** World position of a named bone, or null when the rig lacks it. */
  getBoneWorldPosition: (boneName: string) => Vec3 | null;
  /** Project a world point to normalized stage coords (0..1, y down). */
  projectToStage: (world: Vec3) => Point;
}

// Real GLB rig (2026-12-25): shoulder.L/R are clavicle roots near the neck
// (x=+-0.023m); the garment shoulder seam sits at upperarm_l/r (+-0.16m),
// so upperarm wins when present.
const SHOULDER_BONES = {
  left: ["upperarm_l", "LeftArm", "mixamorig:LeftArm", "shoulder.L", "shoulder_l", "LeftShoulder", "mixamorig:LeftShoulder"],
  right: ["upperarm_r", "RightArm", "mixamorig:RightArm", "shoulder.R", "shoulder_r", "RightShoulder", "mixamorig:RightShoulder"],
};
const WAIST_BONES = ["spine", "Spine", "mixamorig:Spine", "hips", "Hips", "mixamorig:Hips"];

function firstBone(query: SkeletonAnchorQuery, names: string[]): Vec3 | null {
  for (const name of names) {
    const pos = query.getBoneWorldPosition(name);
    if (pos) return pos;
  }
  return null;
}

/** ModelAnchors from a live skeleton, or null to fall back to photo anchors. */
export function anchorsFromSkeleton(query: SkeletonAnchorQuery): ModelAnchors | null {
  const left = firstBone(query, SHOULDER_BONES.left);
  const right = firstBone(query, SHOULDER_BONES.right);
  const waist = firstBone(query, WAIST_BONES);
  if (!left || !right || !waist) return null;
  // Character-left bones sit at +x, which projects to stage-right in a
  // front view; order by projected x so left/right match the garment image.
  const projected = [query.projectToStage(left), query.projectToStage(right)].sort(
    (a, b) => a.x - b.x
  );
  const shoulderLeft = projected[0];
  const shoulderRight = projected[1];
  const waistCenter = query.projectToStage(waist);
  // Non-finite projection (bone behind camera) slips past the comparisons
  // below and would poison the overlay box with NaN; reject it outright.
  if (
    ![shoulderLeft, shoulderRight, waistCenter].every(
      (p) => Number.isFinite(p.x) && Number.isFinite(p.y)
    )
  ) {
    return null;
  }
  // Reject degenerate projections (behind camera, collapsed rig).
  if (Math.abs(shoulderRight.x - shoulderLeft.x) < 0.02) return null;
  if (waistCenter.y <= Math.max(shoulderLeft.y, shoulderRight.y)) return null;
  return { shoulderLeft, shoulderRight, waistCenter };
}

export interface MorphWeights {
  slim?: number;
  fat?: number;
  muscular?: number;
}

/**
 * Torso width (m) at the waist band of the shipped GLBs, measured
 * 2026-12-25 by skinning model_female/male.glb (band between
 * hips/spine bones, |x| < 0.25 to exclude A-pose arms).
 * Bone anchors do not move under morphs, so the 3D stage must widen
 * the garment by this ratio or it sinks into a fat/muscular torso.
 * 2D photo stage must NOT apply it: each body-type photo already has
 * its own calibrated shoulderWidthPct.
 */
const MORPH_TORSO_WIDTH_M: Record<Gender, { base: number } & Required<MorphWeights>> = {
  female: { base: 0.308, slim: 0.301, fat: 0.345, muscular: 0.308 },
  male: { base: 0.29, slim: 0.283, fat: 0.331, muscular: 0.303 },
};

/** Garment width scale for the 3D stage from GLB morph weights. */
export function bodyWidthScaleForMorph(
  gender: Gender,
  weights: MorphWeights | null | undefined
): number {
  const t = MORPH_TORSO_WIDTH_M[gender];
  // Stage calls this before the GLB morph dictionary exists (weights
  // null) or with an unvalidated gender; either used to throw and
  // break the stage render. No widening (1) is the safe fallback.
  if (!t || !weights || typeof weights !== "object") return 1;
  let width = t.base;
  for (const key of ["slim", "fat", "muscular"] as const) {
    // NaN weight (uninitialized morph slider) must not poison the scale.
    const raw = weights[key] ?? 0;
    const w = Number.isNaN(raw) ? 0 : Math.min(1, Math.max(0, raw));
    width += w * (t[key] - t.base);
  }
  return width / t.base;
}
