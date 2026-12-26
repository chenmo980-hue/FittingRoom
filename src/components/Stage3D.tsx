import React, { useEffect, useRef, useState } from "react";
import { computeMorphWeights, computeStageViewport } from "../utils/fittingMath";
import type { BodyMetrics, Gender, MorphWeights, PoseId } from "../utils/fittingMath";

/**
 * Real-model 3D stage (ronald's entry contract).
 *
 * Loads `/models/{female|male}.glb` when the asset has been delivered.
 * Until joshua's GLB + morph naming table + license record land, the
 * fetch 404s and this renders the honest waiting state instead of a
 * fake model. Gender/body switches only swap the GLB; garments, Pose
 * and slider metrics live in App state and are preserved.
 *
 * Body metrics drive the model immediately:
 * - height slider -> uniform height scale (relative to 170cm)
 * - weight slider -> graded morph weights (computeMorphWeights:
 *   body-type base cross-faded by BMI), lerped per frame so shape
 *   transitions smoothly instead of snapping; a softened width scale
 *   remains only as a secondary cue so the two do not double-deform.
 * Angle (drag / quick angles / auto-spin) drives model Y rotation.
 */
export type Stage3DStatus = "loading" | "ready" | "missing" | "error";

// Each GLB is ~2MB; cache the downloaded bytes per gender so switching
// female/male back and forth never re-downloads (parse still runs per
// mount, which is fast and keeps skeletons independent).
const glbBytesCache = new Map<Gender, Promise<ArrayBuffer>>();

async function fetchGlbBytes(
  gender: Gender,
  onProgress: (pct: number | null) => void
): Promise<ArrayBuffer | null> {
  const cached = glbBytesCache.get(gender);
  if (cached) {
    onProgress(100);
    return cached;
  }
  const task = (async () => {
    const res = await fetch(`/models/${gender}.glb`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const total = Number(res.headers.get("content-length")) || 0;
    if (!res.body || !total) {
      onProgress(null);
      return res.arrayBuffer();
    }
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let received = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value);
      received += value.length;
      onProgress(Math.min(100, Math.round((received / total) * 100)));
    }
    const bytes = new Uint8Array(received);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    return bytes.buffer;
  })();
  glbBytesCache.set(gender, task);
  try {
    return await task;
  } catch {
    glbBytesCache.delete(gender); // don't cache failures; allow retry
    return null;
  }
}

interface Stage3DProps {
  gender: Gender;
  bodyTypeLabel: string;
  metrics: BodyMetrics;
  poseId: PoseId;
  poseLabel: string;
  garmentCount: number;
  angleDeg: number;
  onStatusChange?: (status: Stage3DStatus) => void;
}

// GLB morph names (incl. aliases) -> graded weight key from
// computeMorphWeights: 偏瘦->slim, 强壮->muscular, 偏胖->fat.
const MORPH_KEY_BY_NAME: Record<string, keyof MorphWeights> = {
  slim: "slim",
  thin: "slim",
  muscular: "muscular",
  strong: "muscular",
  fat: "fat",
  curvy: "fat",
  heavy: "fat",
};

export const Stage3D: React.FC<Stage3DProps> = ({
  gender,
  bodyTypeLabel,
  metrics,
  poseId,
  poseLabel,
  garmentCount,
  angleDeg,
  onStatusChange,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const modelRef = useRef<{ rotationY: (deg: number) => void; applyMetrics: () => void; applyPose: () => void } | null>(null);
  const stateRef = useRef({ metrics, bodyTypeLabel, angleDeg, poseId });
  stateRef.current = { metrics, bodyTypeLabel, angleDeg, poseId };
  const [status, setStatus] = useState<Stage3DStatus>("loading");
  const [loadPct, setLoadPct] = useState<number | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const report = (next: Stage3DStatus) => {
    setStatus(next);
    onStatusChange?.(next);
  };

  useEffect(() => {
    modelRef.current?.rotationY(angleDeg);
  }, [angleDeg]);

  useEffect(() => {
    modelRef.current?.applyMetrics();
  }, [metrics, bodyTypeLabel]);

  useEffect(() => {
    modelRef.current?.applyPose();
  }, [poseId]);

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;
    report("loading");
    setLoadPct(null);

    (async () => {
      const bytes = await fetchGlbBytes(gender, (pct) => {
        if (!disposed) setLoadPct(pct);
      });
      if (disposed) return;
      if (!bytes) {
        report("missing");
        return;
      }

      try {
        const THREE = await import("three");
        const { GLTFLoader } = await import(
          "three/examples/jsm/loaders/GLTFLoader.js"
        );
        if (disposed || !mountRef.current) return;

        const mount = mountRef.current;
        const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
        const initialViewport = computeStageViewport(
          mount.clientWidth,
          mount.clientHeight,
          window.devicePixelRatio
        );
        renderer.setPixelRatio(initialViewport.pixelRatio);
        renderer.setSize(initialViewport.width, initialViewport.height);
        renderer.domElement.setAttribute("role", "img");
        renderer.domElement.setAttribute(
          "aria-label",
          `3D 真模舞台：${gender === "female" ? "女模" : "男模"}，可左右拖动旋转`
        );
        mount.appendChild(renderer.domElement);

        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(
          35,
          initialViewport.aspect,
          0.1,
          100
        );
        camera.position.set(0, 0.92, 4.3);
        camera.lookAt(0, 0.86, 0);

        scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c4, 1.15));
        const key = new THREE.DirectionalLight(0xffffff, 1.6);
        key.position.set(1.6, 2.6, 2.2);
        scene.add(key);

        const gltf = await new GLTFLoader().parseAsync(bytes.slice(0), "");
        if (disposed) return;
        const model = gltf.scene;

        // Normalise to ~1.7m tall, feet on y=0, centred on x/z.
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const centre = box.getCenter(new THREE.Vector3());
        const baseScale = size.y > 0 ? 1.7 / size.y : 1;
        const inner = new THREE.Group();
        model.position.set(-centre.x, -box.min.y, -centre.z);
        inner.add(model);
        const root = new THREE.Group();
        root.add(inner);
        scene.add(root);

        // ---- Appearance pass (until joshua's refined GLB lands) ----
        // Warmer skin material + procedural hair cap + eyes, so the
        // stage model reads as a person, not a grey mannequin. All
        // attached to the head bone, so Pose/rotation carry them.
        // Refined assets (face v3+) ship their own hair/eyes/texture;
        // the procedural pass is only a stopgap for bare mannequins.
        let hasRefinedAppearance = false;
        model.traverse((obj) => {
          const mesh = obj as unknown as {
            isMesh?: boolean;
            name?: string;
            visible?: boolean;
            material?: { name?: string; map?: unknown; color?: { set: (c: string) => void }; roughness?: number; metalness?: number };
          };
          if (mesh.material?.name === "hair" || mesh.material?.name === "iris") {
            hasRefinedAppearance = true;
          }
          // v3 assets carry a ground plane; the stage has its own floor.
          if (mesh.name === "Plane" || mesh.material?.name?.startsWith("ground")) {
            mesh.visible = false;
          }
          // v3 hair ships without a base colour (renders white).
          if (mesh.material?.name === "hair" && mesh.material.color) {
            mesh.material.color.set(gender === "female" ? "#2b1c14" : "#1c1713");
          }
          if (
            mesh.isMesh &&
            mesh.material?.color &&
            !mesh.material.map &&
            (mesh.material.name === "skin" || mesh.material.name === "base_layer")
          ) {
            mesh.material.color.set(
              mesh.material.name === "base_layer" ? "#8f8a80" : "#e6bda3"
            );
            mesh.material.roughness = 0.62;
            mesh.material.metalness = 0;
          }
        });
        const headBone = (() => {
          let found: InstanceType<typeof THREE.Object3D> | null = null as InstanceType<typeof THREE.Object3D> | null;
          model.traverse((obj) => { if (obj.name === "head") found = obj; });
          return found;
        })();
        if (headBone && !hasRefinedAppearance) {
          const hairMat = new THREE.MeshStandardMaterial({
            color: gender === "female" ? 0x2b1c14 : 0x1c1713,
            roughness: 0.85,
          });
          const cap = new THREE.Mesh(
            new THREE.SphereGeometry(0.118, 32, 24, 0, Math.PI * 2, 0, Math.PI * 0.62),
            hairMat
          );
          cap.position.set(0, 0.045, -0.018);
          cap.rotation.x = -0.35;
          cap.scale.set(0.92, 1.05, 1);
          headBone.add(cap);
          if (gender === "female") {
            const back = new THREE.Mesh(
              new THREE.SphereGeometry(0.115, 32, 24),
              hairMat
            );
            back.position.set(0, -0.09, -0.055);
            back.scale.set(0.95, 1.9, 0.72);
            headBone.add(back);
          }
          const eyeMat = new THREE.MeshStandardMaterial({ color: 0x201612, roughness: 0.35 });
          for (const side of [-1, 1]) {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(0.008, 16, 12), eyeMat);
            eye.position.set(side * 0.033, 0.012, 0.09);
            headBone.add(eye);
          }
        }

        let morphTargets: { influences: number[]; index: number; target: number }[] = [];
        const applyMetrics = () => {
          const { metrics: m, bodyTypeLabel: label } = stateRef.current;
          const heightScale = m.heightCm / 170;
          const widthScale = Math.min(
            1.18,
            Math.max(0.85, Math.pow(m.weightKg / 65, 0.4))
          );
          root.scale.set(
            baseScale * widthScale,
            baseScale * heightScale,
            baseScale * widthScale
          );
          // Record graded targets; the render loop lerps live
          // influences toward them (smooth, no binary snap).
          const weights = computeMorphWeights(label, m);
          morphTargets = [];
          model.traverse((obj) => {
            const mesh = obj as unknown as {
              morphTargetDictionary?: Record<string, number>;
              morphTargetInfluences?: number[];
            };
            if (!mesh.morphTargetDictionary || !mesh.morphTargetInfluences) return;
            for (const [name, index] of Object.entries(mesh.morphTargetDictionary)) {
              const key = MORPH_KEY_BY_NAME[name.toLowerCase()];
              morphTargets.push({
                influences: mesh.morphTargetInfluences,
                index,
                target: key ? weights[key] : 0,
              });
            }
          });
        };


        // ---- Pose switching ----
        // Preferred: animation clips from the Pose GLB (idle /
        // natural_stand / side_glance / hands_in_pockets / stepping /
        // hands_on_hips), crossfaded. Poses without a clip (cross_arm)
        // fall back to procedural bone posing on the existing rig.
        const bones = new Map<string, InstanceType<typeof THREE.Object3D>>();
        const restQuat = new Map<string, InstanceType<typeof THREE.Quaternion>>();
        model.traverse((obj) => {
          if (obj.name) {
            bones.set(obj.name, obj);
            restQuat.set(obj.name, obj.quaternion.clone());
          }
        });
        const mixer = gltf.animations.length
          ? new THREE.AnimationMixer(model)
          : null;
        const CLIP_BY_POSE: Record<string, string[]> = {
          stand: ["natural_stand", "idle", "stand", "natural"],
          side_look: ["side_glance", "side_look", "lookback", "glance"],
          pocket: ["hands_in_pockets", "pocket"],
          stride: ["stepping", "stride", "walk"],
          hand_hip: ["hands_on_hips", "hand_hip", "hip"],
          cross_arm: ["cross_arm", "arms_crossed"],
        };
        let currentAction: InstanceType<typeof THREE.AnimationAction> | null = null;

        // Procedural targets: bone -> [x,y,z] euler offsets in degrees
        // from rest pose. Arms hang down for stand/idle; side_look
        // twists spine and turns the head back over the shoulder.
        const PROCEDURAL: Record<string, Record<string, [number, number, number]>> = {
          stand: {
            upperarm_l: [0, 0, -52], upperarm_r: [0, 0, 52],
            lowerarm_l: [-6, 0, 4], lowerarm_r: [-6, 0, -4],
          },
          side_look: {
            hips: [0, 18, 0], spine_01: [0, -14, 0], spine_03: [0, -16, 0],
            neck_01: [0, -38, 0], head: [4, -30, 6],
            upperarm_l: [0, 0, -48], upperarm_r: [-18, 0, 58],
            lowerarm_l: [-10, 0, 6], lowerarm_r: [-34, 0, -10],
          },
          pocket: {
            upperarm_l: [8, 0, -44], upperarm_r: [8, 0, 44],
            lowerarm_l: [-38, 0, 10], lowerarm_r: [-38, 0, -10],
          },
          stride: {
            thigh_l: [-22, 0, 0], thigh_r: [16, 0, 0],
            calf_l: [10, 0, 0], calf_r: [26, 0, 0],
            upperarm_l: [16, 0, -48], upperarm_r: [-16, 0, 48],
          },
          hand_hip: {
            upperarm_l: [0, 0, -38], lowerarm_l: [-52, 0, 18],
            upperarm_r: [0, 0, 50], lowerarm_r: [-6, 0, -4],
            hips: [0, 0, 4],
          },
          cross_arm: {
            upperarm_l: [-24, -30, -30], upperarm_r: [-24, 30, 30],
            lowerarm_l: [-58, 0, 0], lowerarm_r: [-58, 0, 0],
          },
        };
        let poseTargets = new Map<string, InstanceType<typeof THREE.Quaternion>>();

        const applyPose = () => {
          const pose = stateRef.current.poseId;
          if (mixer) {
            const wanted = CLIP_BY_POSE[pose] ?? [pose];
            const clip =
              gltf.animations.find((c) =>
                wanted.includes(c.name.toLowerCase())
              ) ??
              gltf.animations.find((c) =>
                wanted.some((w) => c.name.toLowerCase().includes(w))
              );
            if (clip) {
              const next = mixer.clipAction(clip);
              next.reset().fadeIn(0.35).play();
              currentAction?.fadeOut(0.35);
              currentAction = next;
              return;
            }
          }
          const spec = PROCEDURAL[pose] ?? PROCEDURAL.stand;
          poseTargets = new Map();
          for (const [name, rest] of restQuat) {
            const off = spec[name];
            if (!off) {
              poseTargets.set(name, rest.clone());
              continue;
            }
            const q = new THREE.Quaternion().setFromEuler(
              new THREE.Euler(
                THREE.MathUtils.degToRad(off[0]),
                THREE.MathUtils.degToRad(off[1]),
                THREE.MathUtils.degToRad(off[2])
              )
            );
            poseTargets.set(name, rest.clone().multiply(q));
          }
        };

        modelRef.current = {
          rotationY: (deg) => {
            root.rotation.y = THREE.MathUtils.degToRad(deg);
          },
          applyMetrics,
          applyPose,
        };
        applyMetrics();
        applyPose();
        root.rotation.y = THREE.MathUtils.degToRad(stateRef.current.angleDeg);
        report("ready");

        // Keep renderer/camera in sync when the stage box changes
        // (rotation, split-screen, desktop resize) instead of keeping
        // the mount-time aspect forever.
        const resizeObserver = new ResizeObserver(() => {
          const v = computeStageViewport(
            mount.clientWidth,
            mount.clientHeight,
            window.devicePixelRatio
          );
          renderer.setPixelRatio(v.pixelRatio);
          renderer.setSize(v.width, v.height);
          camera.aspect = v.aspect;
          camera.updateProjectionMatrix();
        });
        resizeObserver.observe(mount);

        let raf = 0;
        let paused = document.hidden;
        const clock = new THREE.Clock();
        const render = () => {
          if (paused) return;
          // Cap dt so returning from background does not snap
          // morph/Pose interpolation in one frame.
          const dt = Math.min(clock.getDelta(), 0.05);
          mixer?.update(dt);
          const morphStep = Math.min(1, dt * 5);
          for (const t of morphTargets) {
            t.influences[t.index] += (t.target - t.influences[t.index]) * morphStep;
          }
          if (!mixer) {
            for (const [name, target] of poseTargets) {
              bones.get(name)?.quaternion.slerp(target, Math.min(1, dt * 6));
            }
          }
          renderer.render(scene, camera);
          raf = requestAnimationFrame(render);
        };
        // Pause rendering while the tab/app is hidden: no visible
        // benefit, real battery/GPU cost on phones.
        const onVisibilityChange = () => {
          paused = document.hidden;
          if (!paused) {
            clock.getDelta(); // discard the hidden interval
            cancelAnimationFrame(raf); // never run two render loops
            raf = requestAnimationFrame(render);
          }
        };
        document.addEventListener("visibilitychange", onVisibilityChange);
        render();

        cleanup = () => {
          cancelAnimationFrame(raf);
          resizeObserver.disconnect();
          document.removeEventListener("visibilitychange", onVisibilityChange);
          modelRef.current = null;
          // Release GPU resources so repeated gender switches don't leak.
          scene.traverse((obj) => {
            const mesh = obj as unknown as {
              geometry?: { dispose: () => void };
              material?: { dispose: () => void } | { dispose: () => void }[];
            };
            mesh.geometry?.dispose();
            if (Array.isArray(mesh.material)) mesh.material.forEach((m) => m.dispose());
            else mesh.material?.dispose();
          });
          renderer.dispose();
          if (mount.contains(renderer.domElement)) mount.removeChild(renderer.domElement);
        };
      } catch {
        if (!disposed) report("error");
      }
    })();

    return () => {
      disposed = true;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gender, retryNonce]);

  return (
    <div className="absolute inset-0 z-30" data-testid="stage-3d" data-status={status}>
      <div ref={mountRef} className="absolute inset-0" />
      {status !== "ready" && (
        <div aria-live="polite" className="absolute inset-x-4 bottom-12 rounded-2xl border border-[#E3DFD7] bg-white/95 backdrop-blur-md p-4 shadow-lg">
          <div className="text-sm font-semibold text-[#18181B]">
            {status === "loading"
              ? loadPct !== null
                ? `3D 舞台加载中… ${loadPct}%`
                : "3D 舞台加载中…"
              : status === "error"
                ? "3D 模型加载失败"
                : "3D 舞台待 GLB 资产接入"}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5C5A55]">
            {status === "missing"
              ? `未找到 /models/${gender}.glb。男女 GLB、morph 命名表和许可记录交付后，这里直接渲染真模；现在先保留当前试衣状态，不用假旋转冒充 3D。`
              : "正在准备真模渲染，当前试衣状态保持不变。"}
          </p>
          {status === "loading" && loadPct !== null && (
            <div
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={loadPct}
              aria-label="3D 模型加载进度"
              className="mt-2.5 h-1.5 rounded-full bg-[#E3DFD7] overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-[#18181B] transition-[width] duration-200"
                style={{ width: `${loadPct}%` }}
              />
            </div>
          )}
          {(status === "missing" || status === "error") && (
            <button
              type="button"
              onClick={() => {
                glbBytesCache.delete(gender);
                setRetryNonce((n) => n + 1);
              }}
              className="mt-2.5 px-3 py-1.5 rounded-md bg-[#18181B] text-white text-xs font-medium active:opacity-80"
            >
              重新加载 3D 模型
            </button>
          )}
          <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] tabular-nums">
            <span className="px-2 py-1 rounded-md bg-[#F1EEE7] text-[#18181B]">
              {gender === "female" ? "女模" : "男模"} · {bodyTypeLabel}
            </span>
            <span className="px-2 py-1 rounded-md bg-[#F1EEE7] text-[#18181B]">
              {metrics.heightCm}cm · {metrics.weightKg}kg
            </span>
            <span className="px-2 py-1 rounded-md bg-[#F1EEE7] text-[#18181B]">
              Pose：{poseLabel}
            </span>
            <span className="px-2 py-1 rounded-md bg-[#F1EEE7] text-[#18181B]">
              衣物 {garmentCount} 件
            </span>
          </div>
        </div>
      )}
      {status === "ready" && (
        <div className="absolute left-4 bottom-12 px-2.5 py-1.5 rounded-md bg-[#18181B]/85 text-white text-[11px] tabular-nums">
          3D 真模 · {gender === "female" ? "女模" : "男模"} · {bodyTypeLabel} ·{" "}
          {metrics.heightCm}cm · {metrics.weightKg}kg · Pose：{poseLabel} · 衣物{" "}
          {garmentCount} 件
        </div>
      )}
    </div>
  );
};
