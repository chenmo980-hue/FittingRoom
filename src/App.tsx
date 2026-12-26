import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, X } from "lucide-react";
import {
  addSavedLook,
  buildAutoOutfit,
  buildLocalDataBackup,
  LOCAL_DATA_BACKUP_MAX_BYTES,
  mergeLocalDataBackup,
  parseLocalDataBackup,
  ANALYZE_TIMEOUT_MS,
  type BodyMetrics,
  type BodyType,
  calculateBodyTransform,
  clampGarmentAdjustment,
  classifyAnalyzeFailure,
  createUploadGate,
  makeLookId,
  makeUploadId,
  DEFAULT_ADJUSTMENT,
  findDuplicateUpload,
  garmentForStorage,
  type GarmentMetaPatch,
  type GarmentItem,
  type Gender,
  getModelSpec,
  getPersonaSpec,
  interpolateAngle,
  LOOKS_STORAGE_BUDGET_CHARS,
  lookForStorage,
  planPersistedItems,
  shortestAngleDelta,
  type ModelPersona,
  type PoseId,
  recommendGarmentSize,
  removeSavedLook,
  patchGarmentMeta,
  renameSavedLook,
  type RemovedSavedLook,
  removeWardrobeGarment,
  type RemovedWardrobeGarment,
  restoreWardrobeGarment,
  restoreClearedGarments,
  restoreSavedLook,
  sanitizeGarmentAnalysis,
  sanitizePersistedGarments,
  SAMPLE_GARMENTS,
  sanitizePersistedSession,
  DEFAULT_FITTING_SESSION,
  type FittingSession,
  sanitizeSavedLooks,
  stripUploadedGarments,
  type SavedLook,
  toggleGarmentLayer,
  togglePinnedSavedLook,
  touchWardrobeGarment,
  validateImageFile,
  WARDROBE_STORAGE_BUDGET_CHARS,
} from "./utils/fittingMath";
import {
  prepareUploadImage,
  readFileAsDataUrl,
  removePlainBackground,
} from "./utils/imageProcessor";
import { StudioStage, type StageMode } from "./components/StudioStage";
import { ControlPanel, type PanelTab } from "./components/ControlPanel";
import { ModelsGalleryView } from "./components/ModelsGalleryView";
import { SizeGuideView } from "./components/SizeGuideView";
import { MobileTabBar } from "./components/MobileTabBar";
import { MobileFittingSkeleton } from "./components/MobileFittingSkeleton";

type AppRoute = "studio" | "models" | "looks" | "sizes";

const STORAGE_KEYS = {
  looks: "yunshang_saved_looks_v1",
  wardrobe: "yunshang_custom_wardrobe_v1",
  session: "yunshang_fitting_session_v1",
};

// localStorage is untrusted (old schema / truncated write / manual edit):
// parse, then sanitize item-by-item instead of casting to the state type.
function readStorage<T>(key: string, fallback: T, sanitize: (raw: unknown) => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return sanitize(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>("studio");
  const [panelTab, setPanelTab] = useState<PanelTab>("model");
  const [mobileSheetTab, setMobileSheetTab] = useState<PanelTab | null>(null);

  // Restore the fitting session (model, sliders, Pose, angle, stage
  // mode) so a reload does not reset everything the user tuned.
  const [initialSession] = useState<FittingSession>(() =>
    readStorage<FittingSession>(STORAGE_KEYS.session, DEFAULT_FITTING_SESSION, (raw) =>
      sanitizePersistedSession(raw)
    )
  );
  const [gender, setGender] = useState<Gender>(initialSession.gender);
  const [persona, setPersona] = useState<ModelPersona>(initialSession.persona);
  const [bodyType, setBodyType] = useState<BodyType>(initialSession.bodyType);
  const [metrics, setMetrics] = useState<BodyMetrics>(initialSession.metrics);

  const [stageMode, setStageMode] = useState<StageMode>(initialSession.stageMode);
  const [poseId, setPoseId] = useState<PoseId>(initialSession.poseId);
  const [angleDeg, setAngleDeg] = useState<number>(initialSession.angleDeg);
  const [isAutoSpin, setIsAutoSpin] = useState<boolean>(false);

  const [activeGarments, setActiveGarments] = useState<GarmentItem[]>([]);
  const [customWardrobe, setCustomWardrobe] = useState<GarmentItem[]>(() =>
    readStorage<GarmentItem[]>(STORAGE_KEYS.wardrobe, [], (raw) =>
      sanitizePersistedGarments(raw)
    )
  );
  const [selectedGarmentId, setSelectedGarmentId] = useState<string | null>(
    null
  );

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  // Single-flight: drag-drop and the mobile/desktop entry points can
  // fire while the button is disabled; overlapping uploads would race.
  const uploadGateRef = useRef(createUploadGate());
  const uploadSeqRef = useRef(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [savedLooks, setSavedLooks] = useState<SavedLook[]>(() =>
    readStorage<SavedLook[]>(STORAGE_KEYS.looks, [], (raw) =>
      sanitizeSavedLooks(raw)
    )
  );
  const [justSaved, setJustSaved] = useState<boolean>(false);
  const lookSeqRef = useRef(0);
  const autoOutfitSeedRef = useRef(0);

  // Undo toast for destructive actions (clear worn layers / delete a
  // saved look): one mis-tap used to lose the outfit permanently.
  // Only the latest action is undoable; it expires after 6s.
  type PendingUndo =
    | { label: string; kind: "garments"; snapshot: GarmentItem[]; exact?: boolean }
    | { label: string; kind: "look"; removed: RemovedSavedLook }
    | {
        label: string;
        kind: "wardrobe";
        removed: RemovedWardrobeGarment;
        // Exact worn copy (with fine-tune adjustments) if it was on the
        // model when deleted, so undo re-wears it as it was.
        wornSnapshot: GarmentItem | null;
      };
  const [pendingUndo, setPendingUndo] = useState<PendingUndo | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const offerUndo = useCallback((undo: PendingUndo) => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setPendingUndo(undo);
    undoTimerRef.current = window.setTimeout(() => {
      setPendingUndo(null);
      undoTimerRef.current = null;
    }, 6000);
  }, []);
  const dismissUndo = useCallback(() => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    setPendingUndo(null);
  }, []);
  useEffect(
    () => () => {
      if (undoTimerRef.current !== null) {
        window.clearTimeout(undoTimerRef.current);
      }
    },
    []
  );
  const handleUndo = useCallback(() => {
    if (!pendingUndo) return;
    if (pendingUndo.kind === "garments") {
      // exact: an auto-outfit replaced the whole set, so undo restores
      // it verbatim instead of merging through layering rules.
      setActiveGarments((prev) =>
        pendingUndo.exact
          ? pendingUndo.snapshot
          : restoreClearedGarments(prev, pendingUndo.snapshot)
      );
      setSelectedGarmentId(pendingUndo.snapshot[0]?.id ?? null);
    } else if (pendingUndo.kind === "look") {
      setSavedLooks((prev) => restoreSavedLook(prev, pendingUndo.removed));
    } else {
      setCustomWardrobe((prev) =>
        restoreWardrobeGarment(prev, pendingUndo.removed)
      );
      if (pendingUndo.wornSnapshot) {
        const snapshot = pendingUndo.wornSnapshot;
        setActiveGarments((prev) => restoreClearedGarments(prev, [snapshot]));
        setSelectedGarmentId(snapshot.id);
      }
    }
    dismissUndo();
  }, [pendingUndo, dismissUndo]);

  const model = useMemo(
    () => getModelSpec(gender, bodyType),
    [gender, bodyType]
  );
  const personaSpec = useMemo(
    () => getPersonaSpec(gender, persona),
    [gender, persona]
  );
  const bodyTransform = useMemo(
    () => calculateBodyTransform(metrics, model.defaultMetrics),
    [metrics, model.defaultMetrics]
  );

  // Persist within a character budget: raw upload photos are stripped
  // and the oldest entries dropped first, instead of the whole write
  // failing silently on quota and everything vanishing on reload.
  // The initial mount write stays quiet; later drops are surfaced.
  const storageNoticeArmedRef = useRef(false);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      storageNoticeArmedRef.current = true;
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    const plan = planPersistedItems(
      savedLooks.map(lookForStorage),
      LOOKS_STORAGE_BUDGET_CHARS
    );
    const ok = writeStorage(STORAGE_KEYS.looks, plan.items);
    if (storageNoticeArmedRef.current && (!ok || plan.droppedCount > 0)) {
      setUploadNotice(
        ok
          ? `本地存储空间有限，已保留最近 ${plan.items.length} 套穿搭，较早的 ${plan.droppedCount} 套刷新后不再保留。`
          : "本地存储空间不足，穿搭未能保存到本机，刷新后可能丢失。"
      );
    }
  }, [savedLooks]);

  useEffect(() => {
    const plan = planPersistedItems(
      customWardrobe.slice(0, 12).map(garmentForStorage),
      WARDROBE_STORAGE_BUDGET_CHARS
    );
    const ok = writeStorage(STORAGE_KEYS.wardrobe, plan.items);
    if (storageNoticeArmedRef.current && (!ok || plan.droppedCount > 0)) {
      setUploadNotice(
        ok
          ? `本地存储空间有限，已保留最近 ${plan.items.length} 件上传衣物，较早的 ${plan.droppedCount} 件刷新后不再保留。`
          : "本地存储空间不足，上传衣物未能保存到本机，刷新后可能丢失。"
      );
    }
  }, [customWardrobe]);

  // Persist the session, debounced: slider drags and auto-spin update
  // state per frame, and localStorage writes must not follow at 60/s.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      writeStorage(STORAGE_KEYS.session, {
        gender,
        persona,
        bodyType,
        metrics,
        poseId,
        angleDeg: Math.round(angleDeg),
        stageMode,
      } satisfies FittingSession);
    }, 400);
    return () => window.clearTimeout(timer);
  }, [gender, persona, bodyType, metrics, poseId, angleDeg, stageMode]);

  // Quick-view angle animation handle (declared before auto-spin so
  // starting auto-spin can cancel a running quick-view turn).
  const angleAnimRef = useRef<number | null>(null);
  const cancelAngleAnimation = useCallback(() => {
    if (angleAnimRef.current !== null) {
      cancelAnimationFrame(angleAnimRef.current);
      angleAnimRef.current = null;
    }
  }, []);
  useEffect(() => cancelAngleAnimation, [cancelAngleAnimation]);

  // Smooth 360-degree auto-spin loop
  const lastFrameRef = useRef<number | null>(null);
  useEffect(() => {
    if (!isAutoSpin) {
      lastFrameRef.current = null;
      return;
    }
    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      setIsAutoSpin(false);
      return;
    }

    cancelAngleAnimation();
    let rafId = 0;
    const step = (ts: number) => {
      if (lastFrameRef.current === null) {
        lastFrameRef.current = ts;
      }
      const dt = Math.min(64, ts - lastFrameRef.current);
      lastFrameRef.current = ts;
      setAngleDeg((prev) => (prev + dt * 0.05) % 360);
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [isAutoSpin, cancelAngleAnimation]);

  // Smooth quick-view rotation: 正面/侧面/背面 buttons, reset and loading
  // a saved look used to snap the angle instantly. Animate along the
  // shortest arc (350° -> 0° is a 10° turn); drag/keyboard input cancels
  // the animation and takes over immediately. Reduced-motion = instant.
  const handleChangeAngle = useCallback(
    (deg: number) => {
      cancelAngleAnimation();
      setAngleDeg(deg);
    },
    [cancelAngleAnimation]
  );

  const handleAnimateAngle = useCallback(
    (targetDeg: number) => {
      cancelAngleAnimation();
      const startDeg = angleDeg;
      const delta = Math.abs(shortestAngleDelta(startDeg, targetDeg));
      const reduced =
        typeof window !== "undefined" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      if (reduced || delta < 0.5) {
        setAngleDeg(targetDeg);
        return;
      }
      const durationMs = Math.min(700, Math.max(300, 300 + delta * 2.2));
      let startTs: number | null = null;
      const step = (ts: number) => {
        if (startTs === null) startTs = ts;
        const t = (ts - startTs) / durationMs;
        setAngleDeg(interpolateAngle(startDeg, targetDeg, t));
        if (t < 1) {
          angleAnimRef.current = requestAnimationFrame(step);
        } else {
          angleAnimRef.current = null;
        }
      };
      angleAnimRef.current = requestAnimationFrame(step);
    },
    [angleDeg, cancelAngleAnimation]
  );

  // Switching gender/body type (incl. future male/female GLB swap) must
  // preserve the fitting state: garments, Pose and body metrics stay as
  // the user set them; only the model asset changes.
  const handleChangeGender = useCallback((nextGender: Gender) => {
    setGender(nextGender);
  }, []);

  const handleChangeBodyType = useCallback((nextBodyType: BodyType) => {
    setBodyType(nextBodyType);
  }, []);

  const handleResetMetrics = useCallback(() => {
    setMetrics(model.defaultMetrics);
  }, [model.defaultMetrics]);

  const handleToggleGarment = useCallback(
    (item: GarmentItem) => {
      const wasWorn = activeGarments.some((g) => g.id === item.id);
      setActiveGarments((prev) => toggleGarmentLayer(prev, item));
      // Auto-select what was just put on so the fine-tune panel (and, for
      // uploads, category/size editing) is immediately available instead
      // of requiring a second tap on the garment chip. Taking it off
      // clears the selection if it pointed at this garment.
      setSelectedGarmentId((cur) =>
        wasWorn ? (cur === item.id ? null : cur) : item.id
      );
    },
    [activeGarments]
  );

  // Manual/degraded mode contract: the user can correct an uploaded
  // garment's name, category, fit, season, size, color, fabric and
  // style tags. Category changes
  // re-apply layering conflicts on the model; both the worn copy and
  // the wardrobe copy are updated so re-wearing it later keeps the
  // correction. Invalid/blank values are dropped by patchGarmentMeta.
  const handleUpdateGarmentMeta = useCallback(
    (id: string, patch: GarmentMetaPatch) => {
      setActiveGarments((prev) =>
        patchGarmentMeta(prev, id, patch, { applyLayering: true })
      );
      setCustomWardrobe((prev) => patchGarmentMeta(prev, id, patch));
    },
    []
  );

  const handleRemoveGarment = useCallback((id: string) => {
    setActiveGarments((prev) => prev.filter((g) => g.id !== id));
    setSelectedGarmentId((cur) => (cur === id ? null : cur));
  }, []);

  const handleClearGarments = useCallback(() => {
    if (activeGarments.length === 0) return;
    offerUndo({
      label: `已清空当前穿戴（${activeGarments.length} 件）`,
      kind: "garments",
      snapshot: activeGarments.map((g) => ({
        ...g,
        adjustment: { ...g.adjustment },
      })),
    });
    setActiveGarments([]);
    setSelectedGarmentId(null);
  }, [activeGarments, offerUndo]);

  // One-tap outfit: build a season/style-coherent complete set from
  // uploads + samples. Replacing the current set is undoable (exact
  // restore); repeated taps rotate through near-best combinations.
  const handleAutoOutfit = useCallback(() => {
    const outfit = buildAutoOutfit(
      [...customWardrobe, ...SAMPLE_GARMENTS],
      autoOutfitSeedRef.current,
      activeGarments.map((g) => g.id)
    );
    autoOutfitSeedRef.current += 1;
    if (outfit.length === 0) {
      setUploadNotice("衣橱里还没有可搭配的衣物，先上传一件或从示例中选择。");
      return;
    }
    if (activeGarments.length > 0) {
      offerUndo({
        label: `已换上一键搭配（${outfit.length} 件）`,
        kind: "garments",
        exact: true,
        snapshot: activeGarments.map((g) => ({
          ...g,
          adjustment: { ...g.adjustment },
        })),
      });
    }
    setActiveGarments(outfit);
    setSelectedGarmentId(outfit[0]?.id ?? null);
    setUploadNotice(
      `一键搭配：${outfit.map((g) => g.name).join(" + ")}。不满意再点一次换一套。`
    );
  }, [activeGarments, customWardrobe, offerUndo]);

  const handleUpdateGarmentAdjustment = useCallback(
    (id: string, patch: Partial<GarmentItem["adjustment"]>) => {
      setActiveGarments((prev) =>
        prev.map((g) =>
          g.id === id
            ? { ...g, adjustment: clampGarmentAdjustment(g.adjustment, patch) }
            : g
        )
      );
    },
    []
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      if (!uploadGateRef.current.tryAcquire()) {
        setUploadNotice("正在识别上一件衣物，请等它完成后再上传下一件。");
        return;
      }
      try {
      setUploadError(null);
      setUploadNotice(null);
      const valid = validateImageFile(file);
      if (!valid.ok) {
        setUploadError(valid.error);
        return;
      }

      setIsAnalyzing(true);
      // Local cutout first: it must survive recognition failure (charles
      // degradation contract) so the garment can still go on the model.
      let dataUrl = "";
      let cutout = { dataUrl: "", applied: false };
      try {
        const raw = await readFileAsDataUrl(file);
        // Bound the photo before storage/render/recognition: an 8MB phone
        // original must not become a ~10.7M-char analyze body, nor land
        // full-size in the wardrobe when background removal does not apply.
        const read = await prepareUploadImage(raw.dataUrl, raw.mimeType);
        dataUrl = read.dataUrl;
        cutout = await removePlainBackground(dataUrl);

        // Same photo already in the wardrobe: reuse that garment (keeping
        // any hand-corrected category/size) instead of re-running
        // recognition and burning one of the 12 wardrobe slots.
        const duplicate = findDuplicateUpload(customWardrobe, {
          imageDataUrl: cutout.dataUrl,
          rawImageDataUrl: dataUrl,
        });
        if (duplicate) {
          setCustomWardrobe((prev) => touchWardrobeGarment(prev, duplicate.id));
          if (activeGarments.some((g) => g.id === duplicate.id)) {
            setSelectedGarmentId(duplicate.id);
          } else {
            handleToggleGarment(duplicate);
          }
          setUploadNotice(
            `这张图已在衣橱里（${duplicate.name}），已直接穿上，未重复识别或占用衣橱名额。`
          );
          return;
        }
        // A genuinely new upload at the 12-item cap evicts the oldest
        // upload; say so instead of dropping it silently.
        const evicted =
          customWardrobe.length >= 12
            ? customWardrobe[customWardrobe.length - 1]
            : undefined;
        const evictionNote = evicted
          ? `衣橱已满，最早上传的「${evicted.name}」已被移除。`
          : "";

        const buildItem = (
          analysis: Record<string, unknown>,
          degradedReason?: string
        ): GarmentItem => {
          const clean = sanitizeGarmentAnalysis(analysis);
          return {
            id: makeUploadId(Date.now(), ++uploadSeqRef.current),
            ...clean,
            recommendedSize:
              clean.recommendedSize ??
              recommendGarmentSize(metrics, gender, clean.fitType),
            source: "upload",
            imageDataUrl: cutout.dataUrl,
            rawImageDataUrl: dataUrl,
            transparentBgApplied: cutout.applied,
            adjustment: { ...DEFAULT_ADJUSTMENT },
            isAiRecognized: !degradedReason,
            degraded: Boolean(degradedReason),
            degradedReason,
          };
        };

        const wearDegraded = (reason: string, notice: string) => {
          const item = buildItem({}, reason);
          setCustomWardrobe((prev) => [item, ...prev].slice(0, 12));
          handleToggleGarment(item);
          setUploadNotice(evictionNote ? `${notice}${evictionNote}` : notice);
        };

        // Bounded wait: a hung recognition endpoint must degrade to
        // manual mode, not leave the upload spinning forever.
        const controller = new AbortController();
        const timer = window.setTimeout(
          () => controller.abort(),
          ANALYZE_TIMEOUT_MS
        );
        let response: Response;
        let payload: Record<string, unknown>;
        try {
          response = await fetch("/api/garment/analyze", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            signal: controller.signal,
            body: JSON.stringify({
              imageBase64: read.base64,
              mimeType: read.mimeType,
              modelProfile: {
                gender,
                bodyType,
                heightCm: metrics.heightCm,
                weightKg: metrics.weightKg,
              },
            }),
          });
          payload = (await response.json().catch(() => ({}))) as Record<
            string,
            unknown
          >;
        } catch {
          const failure = classifyAnalyzeFailure({
            timedOut: controller.signal.aborted,
            networkFailed: !controller.signal.aborted,
          });
          wearDegraded(failure.kind, failure.message);
          return;
        } finally {
          window.clearTimeout(timer);
        }

        if (!response.ok) {
          const failure = classifyAnalyzeFailure({
            status: response.status,
            code: payload.code,
            error: payload.error,
          });
          if (failure.degraded) wearDegraded(failure.kind, failure.message);
          else setUploadError(failure.message);
          return;
        }

        const analysis =
          payload.analysis && typeof payload.analysis === "object"
            ? (payload.analysis as Record<string, unknown>)
            : null;
        if (!analysis || analysis.isGarment === false) {
          const reason =
            typeof analysis?.rejectReason === "string"
              ? analysis.rejectReason.trim().slice(0, 80)
              : "";
          setUploadError(
            reason ||
              "未在图片中识别到清晰的服装单品，请换一张正面衣物照片重试。"
          );
          return;
        }

        const degradedReason =
          payload.degraded || analysis.degraded
            ? (typeof payload.degradedReason === "string" &&
                payload.degradedReason) ||
              (typeof analysis.degradedReason === "string" &&
                analysis.degradedReason) ||
              "degraded"
            : undefined;
        const newItem = buildItem(analysis, degradedReason);
        setCustomWardrobe((prev) => [newItem, ...prev].slice(0, 12));
        handleToggleGarment(newItem);
        if (degradedReason) {
          const notice =
            degradedReason === "missing_api_key"
              ? "未配置识别密钥，已按手动模式上身，可改类别/尺码。"
              : "识别已降级，已按手动模式上身，可改类别/尺码。";
          setUploadNotice(evictionNote ? `${notice}${evictionNote}` : notice);
        } else if (evictionNote) {
          setUploadNotice(evictionNote);
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "上传或识别失败，请稍后重试。";
        setUploadError(message);
      } finally {
        setIsAnalyzing(false);
      }
      } finally {
        uploadGateRef.current.release();
      }
    },
    [activeGarments, bodyType, customWardrobe, gender, handleToggleGarment, metrics]
  );

  const handleSaveLook = useCallback(() => {
    const label =
      activeGarments.length > 0
        ? activeGarments.map((g) => g.name.slice(0, 6)).join(" / ")
        : `${personaSpec.name} · ${model.bodyTypeLabel}打底`;
    const newLook: SavedLook = {
      id: makeLookId(Date.now(), ++lookSeqRef.current),
      title: label,
      createdAt: new Date().toISOString(),
      gender,
      persona,
      bodyType,
      metrics: { ...metrics },
      poseId,
      angleDeg: Math.round(angleDeg),
      garments: activeGarments.map((g) => ({
        ...g,
        adjustment: { ...g.adjustment },
      })),
    };
    // Double-taps and re-saving an unchanged outfit used to fill the
    // 20-look library with identical copies and silently evict the
    // oldest distinct looks. Refuse exact duplicates; say when a new
    // look pushes the oldest past the cap.
    const result = addSavedLook(savedLooks, newLook);
    if (result.duplicate) {
      setUploadNotice("这套穿搭已在穿搭库中，未重复保存。调整衣物、身材或角度后再保存即可新增。");
    } else {
      setSavedLooks(result.looks);
      if (result.evictedCount > 0) {
        setUploadNotice(
          result.evictedPinnedCount > 0
            ? `穿搭库最多保留 20 套，已保存新穿搭；置顶已满，最早的 ${result.evictedCount} 套（含置顶）已移除。`
            : `穿搭库最多保留 20 套，已保存新穿搭，最早的未置顶 ${result.evictedCount} 套已移除，置顶穿搭已保留。`
        );
      }
    }
    setJustSaved(true);
    window.setTimeout(() => setJustSaved(false), 1800);
  }, [
    activeGarments,
    angleDeg,
    bodyType,
    gender,
    metrics,
    model.bodyTypeLabel,
    persona,
    personaSpec.name,
    poseId,
    savedLooks,
  ]);

  const handleLoadLook = useCallback((look: SavedLook) => {
    setGender(look.gender);
    setPersona(look.persona);
    setBodyType(look.bodyType);
    setMetrics({ ...look.metrics });
    setPoseId(look.poseId);
    setIsAutoSpin(false);
    handleAnimateAngle(look.angleDeg);
    setActiveGarments(
      look.garments.map((g) => ({ ...g, adjustment: { ...g.adjustment } }))
    );
    setSelectedGarmentId(look.garments[0]?.id ?? null);
    setRoute("studio");
    setMobileSheetTab(null);
  }, [handleAnimateAngle]);

  const handleDeleteLook = useCallback(
    (id: string) => {
      const { looks, removed } = removeSavedLook(savedLooks, id);
      if (!removed) return;
      offerUndo({
        label: `已删除穿搭「${removed.look.title}」`,
        kind: "look",
        removed,
      });
      setSavedLooks(looks);
    },
    [savedLooks, offerUndo]
  );

  const handleRenameLook = useCallback(
    (id: string, title: string) => {
      setSavedLooks((prev) => renameSavedLook(prev, id, title).looks);
    },
    []
  );

  const handleTogglePinLook = useCallback((id: string) => {
    setSavedLooks((prev) => togglePinnedSavedLook(prev, id).looks);
  }, []);

  // Uploaded garments persist locally; deleting one must also take it
  // off the model and clear selection, with undo restoring both the
  // wardrobe slot and (if worn) the exact fine-tuned worn copy.
  const handleDeleteWardrobeGarment = useCallback(
    (id: string) => {
      const { wardrobe, removed } = removeWardrobeGarment(customWardrobe, id);
      if (!removed) return;
      const worn = activeGarments.find((g) => g.id === id) ?? null;
      offerUndo({
        label: `已删除上传衣物「${removed.garment.name}」`,
        kind: "wardrobe",
        removed,
        wornSnapshot: worn
          ? { ...worn, adjustment: { ...worn.adjustment } }
          : null,
      });
      setCustomWardrobe(wardrobe);
      if (worn) {
        setActiveGarments((prev) => prev.filter((g) => g.id !== id));
        setSelectedGarmentId((cur) => (cur === id ? null : cur));
      }
    },
    [activeGarments, customWardrobe, offerUndo]
  );

  // Clear every piece of on-device personal data in one action:
  // uploaded garments (wardrobe + worn copies), saved looks and the
  // persisted session. Any pending undo snapshot must go too, or the
  // "deleted" photo would still be restorable from the toast. Sample
  // garments are built-in, not personal data, and stay worn. The
  // persistence effects then rewrite empty/default values, so no
  // personal data remains in localStorage after this.
  const handleClearLocalData = useCallback(() => {
    if (isAnalyzing) return;
    dismissUndo();
    cancelAngleAnimation();
    setIsAutoSpin(false);
    setCustomWardrobe([]);
    setSavedLooks([]);
    setActiveGarments((prev) => stripUploadedGarments(prev));
    setSelectedGarmentId((cur) =>
      activeGarments.some((g) => g.id === cur && g.source === "upload")
        ? null
        : cur
    );
    setGender(DEFAULT_FITTING_SESSION.gender);
    setPersona(DEFAULT_FITTING_SESSION.persona);
    setBodyType(DEFAULT_FITTING_SESSION.bodyType);
    setMetrics({ ...DEFAULT_FITTING_SESSION.metrics });
    setPoseId(DEFAULT_FITTING_SESSION.poseId);
    setAngleDeg(DEFAULT_FITTING_SESSION.angleDeg);
    setStageMode(DEFAULT_FITTING_SESSION.stageMode);
    try {
      Object.values(STORAGE_KEYS).forEach((key) =>
        localStorage.removeItem(key)
      );
    } catch {
      // Storage unavailable; in-memory state is already cleared and
      // the persistence effects will overwrite with empty/default.
    }
  }, [activeGarments, cancelAngleAnimation, dismissUndo, isAnalyzing]);

  // Backup escape hatch for on-device-only data: export downloads a
  // versioned JSON (raw upload photos stripped); import merges it
  // back through the same sanitizers as localStorage, never replacing
  // newer data, and restores the backed-up fitting preferences.
  const handleExportLocalData = useCallback(() => {
    const backup = buildLocalDataBackup(
      {
        wardrobe: customWardrobe,
        looks: savedLooks,
        session: {
          gender,
          persona,
          bodyType,
          metrics,
          poseId,
          angleDeg: Math.round(angleDeg),
          stageMode,
        },
      },
      new Date().toISOString()
    );
    const blob = new Blob([JSON.stringify(backup)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `fittingroom-backup-${backup.exportedAt.slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [
    angleDeg,
    bodyType,
    customWardrobe,
    gender,
    metrics,
    persona,
    poseId,
    savedLooks,
    stageMode,
  ]);

  const handleImportLocalData = useCallback(
    async (file: File): Promise<{ ok: boolean; message: string }> => {
      if (isAnalyzing) {
        return { ok: false, message: "识别进行中，完成后可导入备份。" };
      }
      if (file.size > LOCAL_DATA_BACKUP_MAX_BYTES) {
        return { ok: false, message: "备份文件过大（超过 20MB），未做任何更改。" };
      }
      let backup = null;
      try {
        backup = parseLocalDataBackup(JSON.parse(await file.text()));
      } catch {
        backup = null;
      }
      if (!backup) {
        return {
          ok: false,
          message: "不是有效的 FittingRoom 备份文件，未做任何更改。",
        };
      }
      const merged = mergeLocalDataBackup(
        { wardrobe: customWardrobe, looks: savedLooks },
        backup
      );
      dismissUndo();
      cancelAngleAnimation();
      setIsAutoSpin(false);
      setCustomWardrobe(merged.wardrobe);
      setSavedLooks(merged.looks);
      setGender(backup.session.gender);
      setPersona(backup.session.persona);
      setBodyType(backup.session.bodyType);
      setMetrics({ ...backup.session.metrics });
      setPoseId(backup.session.poseId);
      setAngleDeg(backup.session.angleDeg);
      setStageMode(backup.session.stageMode);
      const skipped =
        merged.skippedCount > 0
          ? `，跳过 ${merged.skippedCount} 项重复或超限`
          : "";
      return {
        ok: true,
        message: `已导入 ${merged.addedWardrobeCount} 件衣物、${merged.addedLooksCount} 套穿搭${skipped}，并恢复备份中的试衣偏好。`,
      };
    },
    [
      cancelAngleAnimation,
      customWardrobe,
      dismissUndo,
      isAnalyzing,
      savedLooks,
    ]
  );

  const handleResetPoseAndAngle = useCallback(() => {
    setIsAutoSpin(false);
    handleAnimateAngle(0);
    setPoseId("stand");
  }, [handleAnimateAngle]);

  const handleNavigate = (next: AppRoute) => {
    setRoute(next);
    if (next === "looks") {
      setPanelTab("looks");
      setRoute("studio");
      setMobileSheetTab(null);
      if (window.innerWidth < 1024) {
        setMobileSheetTab("looks");
      }
    }
  };

  const controlPanelProps = {
    activeTab: mobileSheetTab ?? panelTab,
    onTabChange: (tab: PanelTab) => {
      setPanelTab(tab);
      if (mobileSheetTab !== null) {
        setMobileSheetTab(tab);
      }
    },
    gender,
    onChangeGender: handleChangeGender,
    persona,
    onChangePersona: setPersona,
    bodyType,
    onChangeBodyType: handleChangeBodyType,
    metrics,
    onChangeMetrics: setMetrics,
    onResetMetrics: handleResetMetrics,
    bodyTransform,
    activeGarments,
    customWardrobe,
    selectedGarmentId,
    onSelectGarment: setSelectedGarmentId,
    onToggleGarment: handleToggleGarment,
    onRemoveGarment: handleRemoveGarment,
    onClearGarments: handleClearGarments,
    onAutoOutfit: handleAutoOutfit,
    onUpdateGarmentAdjustment: handleUpdateGarmentAdjustment,
    onUpdateGarmentMeta: handleUpdateGarmentMeta,
    onUploadFile: handleUploadFile,
    isAnalyzing,
    uploadError,
    onDismissError: () => setUploadError(null),
    uploadNotice,
    onDismissNotice: () => setUploadNotice(null),
    savedLooks,
    onSaveLook: handleSaveLook,
    onLoadLook: handleLoadLook,
    onDeleteLook: handleDeleteLook,
    onRenameLook: handleRenameLook,
    onTogglePinLook: handleTogglePinLook,
    onDeleteWardrobeGarment: handleDeleteWardrobeGarment,
    onClearLocalData: handleClearLocalData,
    onExportLocalData: handleExportLocalData,
    onImportLocalData: handleImportLocalData,
    justSaved,
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F5F1] text-[#18181B]">
      {/* Strict 3-Zone Top Bar Contract (52px mobile, 60px desktop) */}
      <header className="sticky top-0 z-30 h-[52px] lg:h-[60px] bg-[#F6F5F1]/90 backdrop-blur-md border-b border-[#E3DFD7]">
        <div className="max-w-[1440px] h-full mx-auto px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => {
              setRoute("studio");
              setMobileSheetTab(null);
            }}
            className="text-base lg:text-lg font-semibold tracking-tight text-[#18181B] whitespace-nowrap shrink-0 cursor-pointer"
          >
            云裳试衣
          </button>

          {/* Zone 2: 4 clean single-line nav links */}
          <nav
            aria-label="主导航"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[#5C5A55]"
          >
            {(
              [
                { id: "studio", label: "试衣间" },
                { id: "models", label: "模特库" },
                { id: "looks", label: "穿搭库" },
                { id: "sizes", label: "尺码建议" },
              ] as const
            ).map((nav) => {
              const active =
                (nav.id === "studio" && route === "studio" && panelTab !== "looks") ||
                (nav.id === "looks" && route === "studio" && panelTab === "looks") ||
                (nav.id === route && nav.id !== "studio" && nav.id !== "looks");
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => {
                    if (nav.id === "studio") {
                      setRoute("studio");
                      if (panelTab === "looks") setPanelTab("model");
                    } else {
                      handleNavigate(nav.id);
                    }
                  }}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? "text-[#18181B] underline underline-offset-8 decoration-[#18181B]"
                      : "hover:text-[#18181B]"
                  }`}
                >
                  {nav.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={handleSaveLook}
            className="min-h-[36px] px-3.5 lg:px-4 py-1.5 rounded-lg bg-[#18181B] text-white text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#2E2E33] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {justSaved ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{justSaved ? "已保存" : "保存穿搭"}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      {route === "models" && (
        <ModelsGalleryView
          currentGender={gender}
          currentBodyType={bodyType}
          onPickModel={(g, bt) => {
            setGender(g);
            setBodyType(bt);
            setRoute("studio");
            setPanelTab("wardrobe");
          }}
        />
      )}

      {route === "sizes" && (
        <SizeGuideView
          gender={gender}
          metrics={metrics}
          bodyTransform={bodyTransform}
          onGoToFitting={() => {
            setRoute("studio");
            setPanelTab("body");
          }}
        />
      )}

      {route === "studio" && (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 lg:py-6 pb-20 lg:pb-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 xl:col-span-8">
              <StudioStage
                stageMode={stageMode}
                onChangeStageMode={setStageMode}
                model={model}
                persona={personaSpec}
                metrics={metrics}
                bodyTransform={bodyTransform}
                poseId={poseId}
                onSelectPose={setPoseId}
                angleDeg={angleDeg}
                onChangeAngle={handleChangeAngle}
                onAnimateAngle={handleAnimateAngle}
                isAutoSpin={isAutoSpin}
                onToggleAutoSpin={() => setIsAutoSpin((v) => !v)}
                garments={activeGarments}
                selectedGarmentId={selectedGarmentId}
                onSelectGarment={setSelectedGarmentId}
                onResetPoseAndAngle={handleResetPoseAndAngle}
              />
              {/* Mobile first-screen controls: model, sliders, upload.
                  Pose strip stays inside StudioStage above this card. */}
              <MobileFittingSkeleton
                gender={gender}
                onChangeGender={handleChangeGender}
                bodyType={bodyType}
                onChangeBodyType={handleChangeBodyType}
                metrics={metrics}
                onChangeMetrics={setMetrics}
                onResetMetrics={handleResetMetrics}
                onUploadFile={handleUploadFile}
                isAnalyzing={isAnalyzing}
                uploadError={uploadError}
                onDismissError={() => setUploadError(null)}
                uploadNotice={uploadNotice}
                onDismissNotice={() => setUploadNotice(null)}
                activeGarmentCount={activeGarments.length}
              />
            </div>

            {/* Desktop Persistent Control Panel */}
            <div className="hidden lg:block lg:col-span-5 xl:col-span-4">
              <ControlPanel {...controlPanelProps} activeTab={panelTab} />
            </div>
          </div>
        </main>
      )}

      {/* Mobile Bottom Sheet Drawer */}
      {mobileSheetTab !== null && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex flex-col justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="试衣调节面板"
        >
          <div
            onClick={() => setMobileSheetTab(null)}
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
          />
          <div className="relative z-10 max-h-[76vh] bg-white rounded-t-3xl flex flex-col shadow-2xl overflow-hidden pb-safe">
            <div className="flex items-center justify-between px-5 py-2.5 border-b border-[#EFECE6]">
              <div
                aria-hidden="true"
                className="w-9 h-1 rounded-full bg-[#D6D1C7] mx-auto"
              />
              <button
                type="button"
                onClick={() => setMobileSheetTab(null)}
                aria-label="收起调节面板"
                className="absolute right-3 top-1.5 min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-full text-[#5C5A55] hover:bg-[#F4F2EC] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              <ControlPanel
                {...controlPanelProps}
                activeTab={mobileSheetTab}
              />
            </div>
          </div>
        </div>
      )}

      {/* Undo toast: sits above the mobile tab bar, expires in 6s */}
      {pendingUndo && (
        <div
          role="status"
          className="fixed left-1/2 -translate-x-1/2 bottom-20 lg:bottom-6 z-[60] max-w-[calc(100vw-2rem)] flex items-center gap-3 rounded-xl bg-[#18181B] text-white pl-4 pr-2 py-2 shadow-2xl"
        >
          <span className="text-xs truncate">{pendingUndo.label}</span>
          <button
            type="button"
            onClick={handleUndo}
            className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            撤销
          </button>
          <button
            type="button"
            onClick={dismissUndo}
            aria-label="关闭撤销提示"
            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg hover:bg-white/10 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Mobile Bottom Tab Bar (58px; 52 + 58 = 110px <= 15% of 844px) */}
      <MobileTabBar
        activeTab={mobileSheetTab}
        onSelectTab={(tab) => {
          setRoute("studio");
          setPanelTab(tab);
          setMobileSheetTab((cur) => (cur === tab ? null : tab));
        }}
        savedCount={savedLooks.length}
      />
    </div>
  );
}
