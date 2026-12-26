import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { GoogleGenAI } from "@google/genai";
import {
  clampModelProfile,
  degradedGarmentAnalysis,
  parseGarmentAnalysisText,
} from "./src/utils/garmentAnalysis";

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

app.use(express.json({ limit: "15mb" }));

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
}

app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

app.post("/api/garment/analyze", async (req, res) => {
  const body = req.body ?? {};
  try {
    const imageBase64 = typeof body.imageBase64 === "string" ? body.imageBase64 : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
    const modelProfile = body.modelProfile ?? {};

    if (!imageBase64 || imageBase64.length < 32) {
      res.status(400).json({ error: "请先上传有效的衣物图片。" });
      return;
    }

    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      res.status(400).json({ error: "仅支持 JPG、PNG 或 WebP 格式的衣物图片。" });
      return;
    }

    if (imageBase64.length > 12 * 1024 * 1024) {
      res.status(400).json({ error: "图片体积过大，请压缩至 8MB 以内后重试。" });
      return;
    }

    const ai = getAiClient();
    if (!ai) {
      // No key: degrade to manual mode instead of blocking the upload.
      res.json({ analysis: degradedGarmentAnalysis("missing_api_key", body.localHint) });
      return;
    }

    const { heightCm, weightKg } = clampModelProfile(modelProfile);
    const genderLabel = modelProfile.gender === "male" ? "男性" : "女性";
    const bodyTypeLabel =
      modelProfile.bodyType === "slim"
        ? "偏瘦"
        : modelProfile.bodyType === "muscular"
          ? "壮硕"
          : "标准";

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      system_instruction:
        "你是专业服装买手与虚拟试衣视觉识别专家。请准确识别图片中的主要衣物单品（如上装、外套、裤装/半身裙、连衣裙或套装），结合模特身材给出尺码建议和简短穿搭建议，所有文本使用自然简洁的简体中文。",
      input: [
        {
          type: "image",
          mime_type: mimeType,
          data: imageBase64,
        },
        {
          type: "text",
          text: `请识别这张图片中的主衣物信息，并为以下模特提供尺码与穿搭建议：${genderLabel}模特，${bodyTypeLabel}身形，身高 ${heightCm}cm，体重 ${weightKg}kg。同时估计主衣物在原图中的边界框 anchor：x/y 为左上角、width/height 为宽高，均为占原图宽/高的百分比（0-100）。若图片明显不是衣物，请将 isGarment 设为 false 并在 rejectReason 说明原因，其余字段可留空，不要编造。`,
        },
      ],
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema: {
          type: "object",
          properties: {
            isGarment: { type: "boolean", description: "图片是否包含可试穿的服装" },
            name: { type: "string", description: "简洁中文单品名称，如炭灰廓形西装外套" },
            category: {
              type: "string",
              enum: ["top", "outerwear", "bottom", "dress", "set"],
              description: "衣物大类",
            },
            color: { type: "string", description: "主色中文名称" },
            hexColor: { type: "string", description: "近似主色十六进制色值，如 #2D2D2F" },
            style: {
              type: "array",
              items: { type: "string" },
              description: "2到3个中文风格词",
            },
            fabric: { type: "string", description: "估计面料材质" },
            fitType: {
              type: "string",
              enum: ["slim", "regular", "oversized"],
              description: "版型松紧",
            },
            season: {
              type: "string",
              enum: ["spring", "summer", "autumn", "winter", "all"],
              description: "适用季节",
            },
            recommendedSize: {
              type: "string",
              enum: ["XS", "S", "M", "L", "XL", "XXL", "3XL"],
              description: "针对该模特身材的推荐尺码",
            },
            stylingTip: { type: "string", description: "一句话穿搭建议（24字以内）" },
            anchor: {
              type: "object",
              description: "主衣物在原图中的边界框，均为百分比（0-100）",
              properties: {
                x: { type: "number", description: "左上角 x，占图宽百分比" },
                y: { type: "number", description: "左上角 y，占图高百分比" },
                width: { type: "number", description: "框宽，占图宽百分比" },
                height: { type: "number", description: "框高，占图高百分比" },
              },
              required: ["x", "y", "width", "height"],
            },
            rejectReason: {
              type: "string",
              description: "isGarment 为 false 时的拒绝原因，如图片主体是宠物",
            },
          },
          required: ["isGarment", "anchor"],
        },
      },
      store: false,
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: "识别服务返回空结果，请换一张清晰衣物图重试。" });
      return;
    }

    const analysis = parseGarmentAnalysisText(rawText);
    if (!analysis) {
      res.status(502).json({
        code: "bad_model_output",
        error: "识别服务返回了无法解析的结果，请换一张清晰衣物图重试。",
      });
      return;
    }
    if (!analysis.isGarment) {
      res.status(422).json({
        code: "not_a_garment",
        error: analysis.rejectReason,
        analysis,
      });
      return;
    }
    res.json({ analysis });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[garment/analyze] error:", message);

    if (message.includes("PERMISSION_DENIED") || message.includes("API_KEY_INVALID")) {
      res.json({ analysis: degradedGarmentAnalysis("invalid_api_key", body.localHint) });
      return;
    }
    if (message.includes("RESOURCE_EXHAUSTED") || message.includes("429")) {
      res.json({ analysis: degradedGarmentAnalysis("quota_exceeded", body.localHint) });
      return;
    }

    res.status(500).json({ error: "衣物识别失败，请确认图片清晰并稍后重试。" });
  }
});

async function startServer() {
  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server listening on http://localhost:${PORT}`);
  });
}

startServer();
