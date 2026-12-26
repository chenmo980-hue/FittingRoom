import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Bookmark, Check, X } from "lucide-react";
import {
  type BodyMetrics,
  type BodyType,
  calculateBodyTransform,
  DEFAULT_ADJUSTMENT,
  type GarmentItem,
  type Gender,
  getModelSpec,
  getPersonaSpec,
  type ModelPersona,
  type PoseId,
  recommendGarmentSize,
  type SavedLook,
  validateImageFile,
} from "./utils/fittingMath";
import {
  readFileAsDataUrl,
  removePlainBackground,
} from "./utils/imageProcessor";
import { classifyGarmentLocally } from "./utils/localGarmentClassifier";
import { StudioStage } from "./components/StudioStage";
import { ControlPanel, type PanelTab } from "./components/ControlPanel";
import { ModelsGalleryView } from "./components/ModelsGalleryView";
import { SizeGuideView } from "./components/SizeGuideView";
import { MobileTabBar } from "./components/MobileTabBar";

type AppRoute = "studio" | "models" | "looks" | "sizes";

const STORAGE_KEYS = {
  looks: "yunshang_saved_looks_v1",
  wardrobe: "yunshang_custom_wardrobe_v1",
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Gracefully skip if storage quota is full
  }
}

export default function App() {
  const [route, setRoute] = useState<AppRoute>("studio");
  const [panelTab, setPanelTab] = useState<PanelTab>("model");
  const [mobileSheetTab, setMobileSheetTab] = useState<PanelTab | null>(null);

  const [gender, setGender] = useState<Gender>("female");
  const [persona, setPersona] = useState<ModelPersona>("A");
  const [bodyType, setBodyType] = useState<BodyType>("regular");
  const [metrics, setMetrics] = useState<BodyMetrics>(
    getModelSpec("female", "regular").defaultMetrics
  );

  const [poseId, setPoseId] = useState<PoseId>("stand");
  const [angleDeg, setAngleDeg] = useState<number>(0);
  const [isAutoSpin, setIsAutoSpin] = useState<boolean>(false);

  const [activeGarments, setActiveGarments] = useState<GarmentItem[]>([]);
  const [customWardrobe, setCustomWardrobe] = useState<GarmentItem[]>(() =>
    readStorage<GarmentItem[]>(STORAGE_KEYS.wardrobe, [])
  );
  const [selectedGarmentId, setSelectedGarmentId] = useState<string | null>(
    null
  );

  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [savedLooks, setSavedLooks] = useState<SavedLook[]>(() =>
    readStorage<SavedLook[]>(STORAGE_KEYS.looks, [])
  );
  const [justSaved, setJustSaved] = useState<boolean>(false);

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

  // Sync saved looks to localStorage
  useEffect(() => {
    writeStorage(STORAGE_KEYS.looks, savedLooks);
  }, [savedLooks]);

  useEffect(() => {
    writeStorage(STORAGE_KEYS.wardrobe, customWardrobe.slice(0, 12));
  }, [customWardrobe]);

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
  }, [isAutoSpin]);

  const handleChangeGender = useCallback(
    (nextGender: Gender) => {
      setGender(nextGender);
      const nextModel = getModelSpec(nextGender, bodyType);
      setMetrics(nextModel.defaultMetrics);
    },
    [bodyType]
  );

  const handleChangeBodyType = useCallback(
    (nextBodyType: BodyType) => {
      setBodyType(nextBodyType);
      const nextModel = getModelSpec(gender, nextBodyType);
      setMetrics(nextModel.defaultMetrics);
    },
    [gender]
  );

  const handleResetMetrics = useCallback(() => {
    setMetrics(model.defaultMetrics);
  }, [model.defaultMetrics]);

  const handleToggleGarment = useCallback((item: GarmentItem) => {
    setActiveGarments((prev) => {
      const exists = prev.some((g) => g.id === item.id);
      if (exists) {
        setSelectedGarmentId((cur) => (cur === item.id ? null : cur));
        return prev.filter((g) => g.id !== item.id);
      }

      // Layering logic: dress/set replaces top+bottom; top replaces existing top; bottom replaces existing bottom
      let next = prev;
      if (item.category === "dress" || item.category === "set") {
        next = prev.filter(
          (g) => g.category !== "top" && g.category !== "bottom" && g.category !== "dress" && g.category !== "set"
        );
      } else if (item.category === "top") {
        next = prev.filter(
          (g) => g.category !== "top" && g.category !== "dress" && g.category !== "set"
        );
      } else if (item.category === "bottom") {
        next = prev.filter(
          (g) => g.category !== "bottom" && g.category !== "dress" && g.category !== "set"
        );
      } else if (item.category === "outerwear") {
        next = prev.filter((g) => g.category !== "outerwear");
      }

      const freshItem: GarmentItem = {
        ...item,
        adjustment: { ...item.adjustment },
      };
      return [...next, freshItem];
    });
  }, []);

  const handleRemoveGarment = useCallback((id: string) => {
    setActiveGarments((prev) => prev.filter((g) => g.id !== id));
    setSelectedGarmentId((cur) => (cur === id ? null : cur));
  }, []);

  const handleClearGarments = useCallback(() => {
    setActiveGarments([]);
    setSelectedGarmentId(null);
  }, []);

  const handleUpdateGarmentAdjustment = useCallback(
    (id: string, patch: Partial<GarmentItem["adjustment"]>) => {
      setActiveGarments((prev) =>
        prev.map((g) =>
          g.id === id
            ? { ...g, adjustment: { ...g.adjustment, ...patch } }
            : g
        )
      );
    },
    []
  );

  const handleUploadFile = useCallback(
    async (file: File) => {
      setUploadError(null);
      const valid = validateImageFile(file);
      if (!valid.ok) {
        setUploadError(valid.error);
        return;
      }

      setIsAnalyzing(true);
      try {
        const { dataUrl, base64, mimeType } = await readFileAsDataUrl(file);
        // Perform clean plain-background cutout locally while calling Gemini for recognition
        const cutoutPromise = removePlainBackground(dataUrl);
        const localHint = await classifyGarmentLocally(dataUrl);
        const analyzePromise = fetch("/api/garment/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: base64,
            mimeType,
            localHint,
            modelProfile: {
              gender,
              bodyType,
              heightCm: metrics.heightCm,
              weightKg: metrics.weightKg,
            },
          }),
        });

        const [cutout, response] = await Promise.all([
          cutoutPromise,
          analyzePromise,
        ]);

        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(
            payload.error || "衣物识别服务暂时不可用，请稍后重试。"
          );
        }

        const analysis = payload.analysis;
        if (!analysis || analysis.isGarment === false) {
          setUploadError("未在图片中识别到清晰的服装单品，请换一张正面衣物照片重试。");
          return;
        }

        const newItem: GarmentItem = {
          id: `upload-${Date.now()}`,
          name: analysis.name || "已上传单品",
          category: analysis.category || "top",
          color: analysis.color || "未知色",
          hexColor: analysis.hexColor || "#444448",
          style: Array.isArray(analysis.style) ? analysis.style : ["日常"],
          fabric: analysis.fabric || "常规面料",
          fitType: analysis.fitType || "regular",
          season: analysis.season || "all",
          recommendedSize:
            analysis.recommendedSize ||
            recommendGarmentSize(metrics, gender, analysis.fitType || "regular"),
          stylingTip: analysis.stylingTip || "",
          source: "upload",
          imageDataUrl: cutout.dataUrl,
          rawImageDataUrl: dataUrl,
          transparentBgApplied: cutout.applied,
          adjustment: { ...DEFAULT_ADJUSTMENT },
          isAiRecognized: !analysis.degraded,
          anchor: analysis.anchor,
          degraded: Boolean(analysis.degraded),
        };
        if (analysis.degraded) {
          setUploadError(
            "识别服务暂不可用，已按手动模式上身，可自行调整类别、尺码与位置。"
          );
        }

        setCustomWardrobe((prev) => [newItem, ...prev].slice(0, 12));
        handleToggleGarment(newItem);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "上传或识别失败，请稍后重试。";
        setUploadError(message);
      } finally {
        setIsAnalyzing(false);
      }
    },
    [bodyType, gender, handleToggleGarment, metrics]
  );

  const handleSaveLook = useCallback(() => {
    const label =
      activeGarments.length > 0
        ? activeGarments.map((g) => g.name.slice(0, 6)).join(" / ")
        : `${personaSpec.name} · ${model.bodyTypeLabel}打底`;
    const newLook: SavedLook = {
      id: `look-${Date.now()}`,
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
    setSavedLooks((prev) => [newLook, ...prev].slice(0, 20));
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
  ]);

  const handleLoadLook = useCallback((look: SavedLook) => {
    setGender(look.gender);
    setPersona(look.persona);
    setBodyType(look.bodyType);
    setMetrics({ ...look.metrics });
    setPoseId(look.poseId);
    setAngleDeg(look.angleDeg);
    setIsAutoSpin(false);
    setActiveGarments(
      look.garments.map((g) => ({ ...g, adjustment: { ...g.adjustment } }))
    );
    setSelectedGarmentId(look.garments[0]?.id ?? null);
    setRoute("studio");
    setMobileSheetTab(null);
  }, []);

  const handleDeleteLook = useCallback((id: string) => {
    setSavedLooks((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const handleResetPoseAndAngle = useCallback(() => {
    setIsAutoSpin(false);
    setAngleDeg(0);
    setPoseId("stand");
  }, []);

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
    onUpdateGarmentAdjustment: handleUpdateGarmentAdjustment,
    onUploadFile: handleUploadFile,
    isAnalyzing,
    uploadError,
    onDismissError: () => setUploadError(null),
    savedLooks,
    onSaveLook: handleSaveLook,
    onLoadLook: handleLoadLook,
    onDeleteLook: handleDeleteLook,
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
            setMetrics(getModelSpec(g, bt).defaultMetrics);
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
                model={model}
                persona={personaSpec}
                metrics={metrics}
                bodyTransform={bodyTransform}
                poseId={poseId}
                onSelectPose={setPoseId}
                angleDeg={angleDeg}
                onChangeAngle={setAngleDeg}
                isAutoSpin={isAutoSpin}
                onToggleAutoSpin={() => setIsAutoSpin((v) => !v)}
                garments={activeGarments}
                selectedGarmentId={selectedGarmentId}
                onSelectGarment={setSelectedGarmentId}
                onResetPoseAndAngle={handleResetPoseAndAngle}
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
