/**
 * Browser-side image preprocessing for uploaded garment photos:
 * - Reads File as base64 + data URL
 * - Optionally removes near-white / plain studio edge backgrounds via flood-fill
 *   so uploaded flat-lay clothing blends smoothly onto the fashion model.
 */

export async function readFileAsDataUrl(file: File): Promise<{
  dataUrl: string;
  base64: string;
  mimeType: string;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        reject(new Error("读取图片失败"));
        return;
      }
      const commaIdx = result.indexOf(",");
      const base64 = commaIdx >= 0 ? result.slice(commaIdx + 1) : result;
      resolve({ dataUrl: result, base64, mimeType: file.type || "image/jpeg" });
    };
    reader.onerror = () => reject(new Error("读取图片文件时出错"));
    reader.readAsDataURL(file);
  });
}

import { planUploadEncoding } from "./fittingMath";

export interface PreparedUpload {
  dataUrl: string;
  base64: string;
  mimeType: string;
  /** True when the image was downscaled / re-encoded to fit the budget. */
  optimized: boolean;
}

/**
 * Bound an uploaded photo before it is stored, rendered, or sent for
 * recognition: cap the long edge (planUploadEncoding) and re-encode heavy
 * originals. Any failure falls back to the untouched original so upload
 * never breaks because optimization did.
 */
export async function prepareUploadImage(
  dataUrl: string,
  mimeType: string
): Promise<PreparedUpload> {
  const fallback = (): PreparedUpload => {
    const commaIdx = dataUrl.indexOf(",");
    return {
      dataUrl,
      base64: commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl,
      mimeType: mimeType || "image/jpeg",
      optimized: false,
    };
  };
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const plan = planUploadEncoding({
          width: img.naturalWidth || img.width,
          height: img.naturalHeight || img.height,
          mimeType,
          dataUrlChars: dataUrl.length,
        });
        if (!plan.reencode) {
          resolve(fallback());
          return;
        }
        const canvas = document.createElement("canvas");
        canvas.width = plan.width;
        canvas.height = plan.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(fallback());
          return;
        }
        // JPEG has no alpha: flatten onto white instead of black fringes.
        if (plan.mimeType === "image/jpeg") {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, plan.width, plan.height);
        }
        ctx.drawImage(img, 0, 0, plan.width, plan.height);
        const out = canvas.toDataURL(plan.mimeType, plan.quality);
        // Keep whichever is actually smaller; re-encoding a noisy PNG can grow it.
        if (!out || out.length >= dataUrl.length) {
          resolve(fallback());
          return;
        }
        const commaIdx = out.indexOf(",");
        resolve({
          dataUrl: out,
          base64: commaIdx >= 0 ? out.slice(commaIdx + 1) : out,
          mimeType: plan.mimeType,
          optimized: true,
        });
      } catch {
        resolve(fallback());
      }
    };
    img.onerror = () => resolve(fallback());
    img.src = dataUrl;
  });
}

export async function removePlainBackground(
  dataUrl: string,
  tolerance = 42
): Promise<{ dataUrl: string; applied: boolean }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const maxDim = 900;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve({ dataUrl, applied: false });
          return;
        }

        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;

        // Sample corner pixels to check if background is fairly uniform & light
        const samplePoints = [
          [0, 0],
          [w - 1, 0],
          [0, h - 1],
          [w - 1, h - 1],
        ];
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        for (const [sx, sy] of samplePoints) {
          const i = (sy * w + sx) * 4;
          sumR += data[i];
          sumG += data[i + 1];
          sumB += data[i + 2];
        }
        const bgR = sumR / 4;
        const bgG = sumG / 4;
        const bgB = sumB / 4;

        // Compute corner uniformity; skip automatic removal on busy photos
        let maxDiff = 0;
        for (const [sx, sy] of samplePoints) {
          const i = (sy * w + sx) * 4;
          const d = Math.hypot(data[i] - bgR, data[i + 1] - bgG, data[i + 2] - bgB);
          if (d > maxDiff) maxDiff = d;
        }
        if (maxDiff > 65) {
          resolve({ dataUrl, applied: false });
          return;
        }

        // BFS flood fill from all border pixels
        const visited = new Uint8Array(w * h);
        const queue = new Int32Array(w * h);
        let head = 0;
        let tail = 0;

        const enqueueIfMatch = (x: number, y: number) => {
          const idx = y * w + x;
          if (visited[idx]) return;
          const p = idx * 4;
          if (data[p + 3] < 20) {
            visited[idx] = 1;
            queue[tail++] = idx;
            return;
          }
          const dist = Math.hypot(
            data[p] - bgR,
            data[p + 1] - bgG,
            data[p + 2] - bgB
          );
          if (dist <= tolerance) {
            visited[idx] = 1;
            queue[tail++] = idx;
          }
        };

        for (let x = 0; x < w; x++) {
          enqueueIfMatch(x, 0);
          enqueueIfMatch(x, h - 1);
        }
        for (let y = 0; y < h; y++) {
          enqueueIfMatch(0, y);
          enqueueIfMatch(w - 1, y);
        }

        while (head < tail) {
          const idx = queue[head++];
          const x = idx % w;
          const y = (idx - x) / w;
          data[idx * 4 + 3] = 0;
          if (x > 0) enqueueIfMatch(x - 1, y);
          if (x < w - 1) enqueueIfMatch(x + 1, y);
          if (y > 0) enqueueIfMatch(x, y - 1);
          if (y < h - 1) enqueueIfMatch(x, y + 1);
        }

        // Soften 1px anti-aliased fringe pixels next to removed background
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = y * w + x;
            if (visited[idx]) continue;
            const neighborTransparent =
              visited[idx - 1] ||
              visited[idx + 1] ||
              visited[idx - w] ||
              visited[idx + w];
            if (!neighborTransparent) continue;
            const p = idx * 4;
            const dist = Math.hypot(
              data[p] - bgR,
              data[p + 1] - bgG,
              data[p + 2] - bgB
            );
            if (dist < tolerance * 1.45) {
              data[p + 3] = Math.round(data[p + 3] * 0.45);
            }
          }
        }

        // Auto-trim transparent borders so garment fills overlay cleanly
        let minX = w;
        let minY = h;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < h; y++) {
          for (let x = 0; x < w; x++) {
            if (data[(y * w + x) * 4 + 3] > 30) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        ctx.putImageData(imageData, 0, 0);

        if (maxX > minX && maxY > minY) {
          const pad = 6;
          const sx = Math.max(0, minX - pad);
          const sy = Math.max(0, minY - pad);
          const sw = Math.min(w - sx, maxX - minX + pad * 2);
          const sh = Math.min(h - sy, maxY - minY + pad * 2);

          const out = document.createElement("canvas");
          out.width = sw;
          out.height = sh;
          const outCtx = out.getContext("2d");
          if (outCtx) {
            outCtx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);
            resolve({ dataUrl: out.toDataURL("image/png"), applied: true });
            return;
          }
        }

        resolve({ dataUrl: canvas.toDataURL("image/png"), applied: true });
      } catch {
        resolve({ dataUrl, applied: false });
      }
    };
    img.onerror = () => resolve({ dataUrl, applied: false });
    img.src = dataUrl;
  });
}
