/**
 * Pure Computer Vision & Image Refinement Engine for CBT/LMS Non-Verbal Question Slicing
 * 
 * Capabilities:
 * - Grayscale and luminance normalization
 * - Uneven illumination & shadow suppression (via fast box-filter background estimation & division)
 * - Bradley-Roth local adaptive thresholding (integral image O(1) algorithm)
 * - Morphological speckle and noise filtering (scanner dust and bleed-through removal)
 * - Automatic skew angle estimation (horizontal projection profile variance)
 * - Deskew & multi-angle canvas rotation
 * - Auto-cropping, whitespace trimming, and square 1:1 padded shape normalization
 * - Built-in synthetic scanned non-verbal test sheet generator for 1-click testing
 */

export interface EnhancementConfig {
  mode: "adaptive" | "contrast" | "raw" | "otsu";
  contrast: number; // 0 to 100 (default: 50)
  sensitivity: number; // 1 to 50 (default: 16)
  windowSizeRatio: number; // 0.02 to 0.2 (default: 0.08)
  noiseFilterRadius: number; // 0 to 3 (default: 1)
  edgeSmoothing: number; // 0 to 5 (default: 2) -> Sub-pixel anti-aliasing & curve smoothing
  lineStraightening: number; // 0 to 3 (default: 1) -> Morphological line smoothing & notch filling
  invertColors: boolean; // false
  deskewAngle: number; // in degrees, e.g. -45 to 45
  autoDeskew: boolean;
  paddingPercent: number; // 5 to 25 (default: 12)
  makeSquare: boolean; // true
}

export const DEFAULT_ENHANCEMENT_CONFIG: EnhancementConfig = {
  mode: "adaptive",
  contrast: 50,
  sensitivity: 16,
  windowSizeRatio: 0.08,
  noiseFilterRadius: 1,
  edgeSmoothing: 2,
  lineStraightening: 1,
  invertColors: false,
  deskewAngle: 0,
  autoDeskew: false,
  paddingPercent: 12,
  makeSquare: true
};

/**
 * Convert an RGBA image buffer to grayscale in-place or into a new buffer.
 */
export function toGrayscale(data: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const gray = new Uint8ClampedArray(width * height);
  for (let i = 0, j = 0; i < data.length; i += 4, j++) {
    // Standard Rec. 601 Luma
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    gray[j] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * Fast 2D Integral Image Computation
 * S(x, y) = sum of all pixels (0..x, 0..y)
 */
export function computeIntegralImage(gray: Uint8ClampedArray, width: number, height: number): Float64Array {
  const integral = new Float64Array(width * height);

  // First row
  let rowSum = 0;
  for (let x = 0; x < width; x++) {
    rowSum += gray[x];
    integral[x] = rowSum;
  }

  // Remaining rows
  for (let y = 1; y < height; y++) {
    rowSum = 0;
    const yOffset = y * width;
    const prevYOffset = (y - 1) * width;
    for (let x = 0; x < width; x++) {
      rowSum += gray[yOffset + x];
      integral[yOffset + x] = integral[prevYOffset + x] + rowSum;
    }
  }

  return integral;
}

/**
 * Get sum of a rectangular sub-region from the integral image in O(1) time
 */
export function getRegionSum(
  integral: Float64Array,
  width: number,
  height: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const rx1 = Math.max(0, Math.min(width - 1, x1));
  const ry1 = Math.max(0, Math.min(height - 1, y1));
  const rx2 = Math.max(0, Math.min(width - 1, x2));
  const ry2 = Math.max(0, Math.min(height - 1, y2));

  let sum = integral[ry2 * width + rx2];
  if (rx1 > 0 && ry1 > 0) {
    sum += integral[(ry1 - 1) * width + (rx1 - 1)];
  }
  if (rx1 > 0) {
    sum -= integral[ry2 * width + (rx1 - 1)];
  }
  if (ry1 > 0) {
    sum -= integral[(ry1 - 1) * width + rx2];
  }
  return sum;
}

/**
 * Local Background Illumination Normalization
 * Mitigates scanner folds, phone camera shadows, and uneven ambient light.
 */
export function normalizeIllumination(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  blurRadius: number = 24
): Uint8ClampedArray {
  const integral = computeIntegralImage(gray, width, height);
  const normalized = new Uint8ClampedArray(width * height);

  for (let y = 0; y < height; y++) {
    const y1 = y - blurRadius;
    const y2 = y + blurRadius;
    const yOffset = y * width;

    for (let x = 0; x < width; x++) {
      const x1 = x - blurRadius;
      const x2 = x + blurRadius;

      const count = (Math.min(width - 1, x2) - Math.max(0, x1) + 1) *
                    (Math.min(height - 1, y2) - Math.max(0, y1) + 1);
      const bgAvg = getRegionSum(integral, width, height, x1, y1, x2, y2) / Math.max(1, count);

      const val = gray[yOffset + x];
      // Divisive background normalization: scaled so background ~ 255
      let normVal = Math.round((val / Math.max(20, bgAvg)) * 240);
      if (normVal > 255) normVal = 255;
      if (normVal < 0) normVal = 0;
      normalized[yOffset + x] = normVal;
    }
  }

  return normalized;
}

/**
 * Bradley-Roth Integral Image Adaptive Thresholding
 * Converts uneven, faint, or hand-drawn strokes into crisp black & white.
 *
 * @param gray Grayscale pixel buffer
 * @param width Image width
 * @param height Image height
 * @param sensitivity Percentage difference from local average to treat as foreground (1..50)
 * @param windowSizeRatio Window dimension relative to image width (e.g. 0.08)
 */
export function adaptiveThresholdBradley(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity: number = 16,
  windowSizeRatio: number = 0.08
): Uint8ClampedArray {
  return adaptiveThresholdSmooth(gray, width, height, sensitivity, windowSizeRatio, 0);
}

/**
 * Edge Refinement & Anti-Aliased Adaptive Thresholding
 * Converts uneven or faint strokes into crisp dark ink while smoothing jagged pixel stairs
 * using sub-pixel anti-aliasing and smooth cubic transitions.
 */
export function adaptiveThresholdSmooth(
  gray: Uint8ClampedArray,
  width: number,
  height: number,
  sensitivity: number = 16,
  windowSizeRatio: number = 0.08,
  edgeSmoothing: number = 2
): Uint8ClampedArray {
  const integral = computeIntegralImage(gray, width, height);
  const output = new Uint8ClampedArray(width * height);

  const s = Math.max(5, Math.round(width * windowSizeRatio));
  const s2 = Math.floor(s / 2);
  const factor = (100 - sensitivity) / 100;

  for (let y = 0; y < height; y++) {
    const y1 = y - s2;
    const y2 = y + s2;
    const yOffset = y * width;

    for (let x = 0; x < width; x++) {
      const x1 = x - s2;
      const x2 = x + s2;

      const count = (Math.min(width - 1, x2) - Math.max(0, x1) + 1) *
                    (Math.min(height - 1, y2) - Math.max(0, y1) + 1);
      const sum = getRegionSum(integral, width, height, x1, y1, x2, y2);
      const targetMean = (sum * factor) / count;

      const val = gray[yOffset + x];

      if (edgeSmoothing <= 0) {
        output[yOffset + x] = val <= targetMean ? 0 : 255;
      } else {
        // Continuous distance from threshold normalized by local sensitivity
        const ramp = Math.max(1.5, edgeSmoothing * 2.8);
        const delta = val - targetMean;

        if (delta <= -ramp) {
          output[yOffset + x] = 0; // Solid black interior
        } else if (delta >= ramp) {
          output[yOffset + x] = 255; // Solid white background
        } else {
          // Cubic Hermite smoothstep for anti-aliased edge smoothing
          const t = (delta + ramp) / (2 * ramp);
          const smooth = t * t * (3 - 2 * t);
          output[yOffset + x] = Math.round(smooth * 255);
        }
      }
    }
  }

  return output;
}

/**
 * Morphological Line Straightening & Curve Refinement
 * Straightens jagged pen lines and smooths contour curves by filling micro-notches,
 * bridging single-pixel breaks, and removing rogue burrs along stroke paths.
 */
export function smoothLinesAndCurves(
  buffer: Uint8ClampedArray,
  width: number,
  height: number,
  passes: number = 1
): Uint8ClampedArray {
  if (passes <= 0) return buffer;

  let current = new Uint8ClampedArray(buffer);
  let next = new Uint8ClampedArray(buffer);

  for (let p = 0; p < Math.min(3, passes); p++) {
    for (let y = 1; y < height - 1; y++) {
      const yOffset = y * width;
      for (let x = 1; x < width - 1; x++) {
        const idx = yOffset + x;
        const val = current[idx];

        // 8-neighborhood
        const n  = current[idx - width];
        const s  = current[idx + width];
        const w  = current[idx - 1];
        const e  = current[idx + 1];
        const nw = current[idx - width - 1];
        const ne = current[idx - width + 1];
        const sw = current[idx + width - 1];
        const se = current[idx + width + 1];

        const isDark = (v: number) => v < 128;
        const darkNeighbors = [n, s, w, e, nw, ne, sw, se].filter(isDark).length;

        if (val >= 128) {
          // White pixel: Check if it's a notch in a straight stroke or curve
          // 1. Surrounded on opposing sides: vertical stroke bridge
          const vertBridge = isDark(n) && isDark(s);
          // 2. Horizontal stroke bridge
          const horizBridge = isDark(w) && isDark(e);
          // 3. Diagonal bridges
          const diag1 = isDark(nw) && isDark(se);
          const diag2 = isDark(ne) && isDark(sw);

          if (darkNeighbors >= 5 || ((vertBridge || horizBridge || diag1 || diag2) && darkNeighbors >= 4)) {
            // Fill notch smoothly with averaged dark tone
            next[idx] = Math.round((n + s + w + e) / 4);
          } else {
            next[idx] = val;
          }
        } else {
          // Dark pixel: Check if it's an isolated burr or boundary spike
          if (darkNeighbors <= 1) {
            next[idx] = 255; // Eliminate lone burr
          } else {
            next[idx] = val;
          }
        }
      }
    }
    current = new Uint8ClampedArray(next);
  }

  return current;
}

/**
 * Morphological Opening / Speckle Filter to erase isolated 1-3px scanner noise and dust
 */
export function removeSpeckles(
  binary: Uint8ClampedArray,
  width: number,
  height: number,
  radius: number = 1
): Uint8ClampedArray {
  if (radius <= 0) return binary;

  const output = new Uint8ClampedArray(binary);
  // Scan internal pixels
  for (let y = radius; y < height - radius; y++) {
    const yOffset = y * width;
    for (let x = radius; x < width - radius; x++) {
      const idx = yOffset + x;
      // If black pixel (foreground)
      if (binary[idx] === 0) {
        let neighborBlackCount = 0;
        for (let dy = -radius; dy <= radius; dy++) {
          for (let dx = -radius; dx <= radius; dx++) {
            if (dx === 0 && dy === 0) continue;
            if (binary[(y + dy) * width + (x + dx)] === 0) {
              neighborBlackCount++;
            }
          }
        }
        // If isolated speckle with minimal neighbor connectivity, convert to background
        if (neighborBlackCount <= 1) {
          output[idx] = 255;
        }
      }
    }
  }

  return output;
}

/**
 * Otsu's Global Thresholding (used as fallback or for high-contrast prints)
 */
export function otsuThreshold(gray: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const histogram = new Int32Array(256);
  const total = width * height;

  for (let i = 0; i < total; i++) {
    histogram[gray[i]]++;
  }

  let sum = 0;
  for (let i = 0; i < 256; i++) {
    sum += i * histogram[i];
  }

  let sumB = 0;
  let wB = 0;
  let maxVariance = 0;
  let threshold = 128;

  for (let t = 0; t < 256; t++) {
    wB += histogram[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;

    sumB += t * histogram[t];
    const mB = sumB / wB;
    const mF = (sum - sumB) / wF;

    const varianceBetween = wB * wF * (mB - mF) * (mB - mF);
    if (varianceBetween > maxVariance) {
      maxVariance = varianceBetween;
      threshold = t;
    }
  }

  const binary = new Uint8ClampedArray(total);
  for (let i = 0; i < total; i++) {
    binary[i] = gray[i] < threshold ? 0 : 255;
  }
  return binary;
}

/**
 * Estimate Deskew Angle using Horizontal Projection Profile Variance
 * Evaluates candidate angles between -12° and +12°.
 */
export function estimateDeskewAngle(
  binary: Uint8ClampedArray,
  width: number,
  height: number,
  maxSearchAngle: number = 10,
  step: number = 0.5
): number {
  // Downsample to fast processing size if large
  const stepSize = Math.max(1, Math.floor(width / 300));
  const sampleW = Math.floor(width / stepSize);
  const sampleH = Math.floor(height / stepSize);

  let bestAngle = 0;
  let maxVariance = -1;

  for (let angle = -maxSearchAngle; angle <= maxSearchAngle; angle += step) {
    const rad = (angle * Math.PI) / 180;
    const cosA = Math.cos(rad);
    const sinA = Math.sin(rad);

    const rowSums = new Float32Array(sampleH);
    const centerX = sampleW / 2;
    const centerY = sampleH / 2;

    for (let sy = 0; sy < sampleH; sy += 2) {
      const origY = sy * stepSize;
      const dy = sy - centerY;
      for (let sx = 0; sx < sampleW; sx += 2) {
        const origX = sx * stepSize;
        if (binary[origY * width + origX] === 0) {
          // Rotated y coordinate
          const dx = sx - centerX;
          const rotY = Math.round(centerY + dx * sinA + dy * cosA);
          if (rotY >= 0 && rotY < sampleH) {
            rowSums[rotY]++;
          }
        }
      }
    }

    // Compute variance of rowSums
    let mean = 0;
    for (let i = 0; i < sampleH; i++) mean += rowSums[i];
    mean /= sampleH;

    let variance = 0;
    for (let i = 0; i < sampleH; i++) {
      const diff = rowSums[i] - mean;
      variance += diff * diff;
    }

    // Only switch if variance is noticeably higher (> 0.5% gain) or smaller angle with equal variance
    if (variance > maxVariance * 1.005 || (Math.abs(variance - maxVariance) < 0.001 && Math.abs(angle) < Math.abs(bestAngle))) {
      maxVariance = variance;
      bestAngle = angle;
    }
  }

  return bestAngle;
}

/**
 * Main Image Enhancement Pipeline
 * Takes an ImageData from a canvas and applies all selected enhancements.
 */
export function enhanceImageData(
  sourceImageData: ImageData,
  config: Partial<EnhancementConfig> = {}
): ImageData {
  const cfg: EnhancementConfig = { ...DEFAULT_ENHANCEMENT_CONFIG, ...config };
  const { width, height } = sourceImageData;

  // 1. Convert to Grayscale
  const rawGray = toGrayscale(sourceImageData.data, width, height);

  let processed: Uint8ClampedArray;

  if (cfg.mode === "raw") {
    // Just contrast stretched grayscale
    processed = rawGray;
  } else if (cfg.mode === "otsu") {
    // Global Otsu binarization
    processed = otsuThreshold(rawGray, width, height);
  } else {
    // 2. Suppress uneven illumination / shadows
    const illuminated = normalizeIllumination(rawGray, width, height, 28);

    // 3. Adaptive Thresholding with Sub-Pixel Anti-Aliasing & Edge Smoothing
    const binarized = adaptiveThresholdSmooth(
      illuminated,
      width,
      height,
      cfg.sensitivity,
      cfg.windowSizeRatio,
      cfg.edgeSmoothing
    );

    // 4. Line Straightening & Curve Refinement
    const smoothed = cfg.lineStraightening > 0
      ? smoothLinesAndCurves(binarized, width, height, cfg.lineStraightening)
      : binarized;

    // 5. Speckle noise removal
    processed = removeSpeckles(smoothed, width, height, cfg.noiseFilterRadius);
  }

  // Create output RGBA ImageData
  const outputData = new Uint8ClampedArray(width * height * 4);
  const isInverted = cfg.invertColors;

  for (let i = 0; i < width * height; i++) {
    const val = processed[i];
    const outVal = isInverted ? 255 - val : val;
    const base = i * 4;

    outputData[base] = outVal;     // R
    outputData[base + 1] = outVal; // G
    outputData[base + 2] = outVal; // B
    outputData[base + 3] = 255;    // Alpha
  }

  // Return new ImageData
  return new ImageData(outputData, width, height);
}

/**
 * Rotate a canvas by angle degrees and return a new canvas.
 */
export function rotateCanvas(
  sourceCanvas: HTMLCanvasElement,
  angleDegrees: number
): HTMLCanvasElement {
  if (Math.abs(angleDegrees) < 0.01) {
    const copy = document.createElement("canvas");
    copy.width = sourceCanvas.width;
    copy.height = sourceCanvas.height;
    const ctx = copy.getContext("2d");
    if (ctx) ctx.drawImage(sourceCanvas, 0, 0);
    return copy;
  }

  const rad = (angleDegrees * Math.PI) / 180;
  const sin = Math.abs(Math.sin(rad));
  const cos = Math.abs(Math.cos(rad));

  const newWidth = Math.round(sourceCanvas.width * cos + sourceCanvas.height * sin);
  const newHeight = Math.round(sourceCanvas.width * sin + sourceCanvas.height * cos);

  const rotatedCanvas = document.createElement("canvas");
  rotatedCanvas.width = newWidth;
  rotatedCanvas.height = newHeight;

  const ctx = rotatedCanvas.getContext("2d");
  if (!ctx) return sourceCanvas;

  // Fill pure white background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, newWidth, newHeight);

  ctx.translate(newWidth / 2, newHeight / 2);
  ctx.rotate(rad);
  ctx.drawImage(sourceCanvas, -sourceCanvas.width / 2, -sourceCanvas.height / 2);

  return rotatedCanvas;
}

/**
 * Trim white margins and center shape with consistent padding into a square 1:1 or aspect-preserved canvas.
 * Returns a crisp PNG Data URL.
 */
export function cropAndNormalizeCell(
  sourceCanvas: HTMLCanvasElement,
  box: { x: number; y: number; w: number; h: number },
  options: {
    paddingPercent?: number;
    makeSquare?: boolean;
    outputSize?: number;
  } = {}
): string {
  const {
    paddingPercent = 12,
    makeSquare = true,
    outputSize = 256
  } = options;

  // Clamp source crop coordinates
  const sx = Math.max(0, Math.min(sourceCanvas.width - 1, Math.round(box.x)));
  const sy = Math.max(0, Math.min(sourceCanvas.height - 1, Math.round(box.y)));
  const sw = Math.max(1, Math.min(sourceCanvas.width - sx, Math.round(box.w)));
  const sh = Math.max(1, Math.min(sourceCanvas.height - sy, Math.round(box.h)));

  // Extract raw cell into temporary canvas
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = sw;
  tempCanvas.height = sh;
  const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
  if (!tempCtx) return "";

  tempCtx.fillStyle = "#ffffff";
  tempCtx.fillRect(0, 0, sw, sh);
  tempCtx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = tempCtx.getImageData(0, 0, sw, sh);
  const data = imgData.data;

  // 1. Find tight bounding box of dark foreground pixels (foreground < 220)
  let minX = sw;
  let minY = sh;
  let maxX = 0;
  let maxY = 0;
  let hasForeground = false;

  for (let y = 0; y < sh; y++) {
    const yOffset = y * sw * 4;
    for (let x = 0; x < sw; x++) {
      const idx = yOffset + x * 4;
      const luma = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      if (luma < 220) {
        hasForeground = true;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // If blank or completely white, use full box
  if (!hasForeground) {
    minX = 0;
    minY = 0;
    maxX = sw - 1;
    maxY = sh - 1;
  }

  const contentW = Math.max(1, maxX - minX + 1);
  const contentH = Math.max(1, maxY - minY + 1);

  // 2. Prepare Final Output Canvas
  const finalCanvas = document.createElement("canvas");
  finalCanvas.width = outputSize;
  finalCanvas.height = outputSize;
  const finalCtx = finalCanvas.getContext("2d");
  if (!finalCtx) return "";

  finalCtx.fillStyle = "#ffffff";
  finalCtx.fillRect(0, 0, outputSize, outputSize);

  // Smooth rendering
  finalCtx.imageSmoothingEnabled = true;
  finalCtx.imageSmoothingQuality = "high";

  // Compute scaling to fit within padded target area
  const paddingPx = Math.round(outputSize * (paddingPercent / 100));
  const availableW = outputSize - paddingPx * 2;
  const availableH = outputSize - paddingPx * 2;

  const scale = Math.min(availableW / contentW, availableH / contentH);
  const drawW = Math.round(contentW * scale);
  const drawH = Math.round(contentH * scale);

  const drawX = Math.round((outputSize - drawW) / 2);
  const drawY = Math.round((outputSize - drawH) / 2);

  finalCtx.drawImage(
    tempCanvas,
    minX,
    minY,
    contentW,
    contentH,
    drawX,
    drawY,
    drawW,
    drawH
  );

  return finalCanvas.toDataURL("image/png");
}

/**
 * Assisted Bounding Box Auto-Detection
 * Uses horizontal & vertical projection profiles to locate candidate figure rows and cells.
 */
export function autoDetectFigureBoxes(
  binary: Uint8ClampedArray,
  width: number,
  height: number,
  expectedProblemCount: number = 4,
  expectedOptionCount: number = 5
): Array<{ x: number; y: number; w: number; h: number; role: "problem" | "option" }> {
  // Horizontal projection profile (dark pixels per row)
  const hProfile = new Int32Array(height);
  for (let y = 0; y < height; y++) {
    const yOffset = y * width;
    let dark = 0;
    for (let x = 0; x < width; x++) {
      if (binary[yOffset + x] === 0) dark++;
    }
    hProfile[y] = dark;
  }

  // Find natural row bands (where dark pixel count exceeds 0.5% of row width)
  const threshold = Math.max(3, Math.round(width * 0.005));
  const rowBands: Array<{ y1: number; y2: number }> = [];
  let inBand = false;
  let bandStart = 0;

  for (let y = 0; y < height; y++) {
    if (hProfile[y] > threshold) {
      if (!inBand) {
        inBand = true;
        bandStart = y;
      }
    } else {
      if (inBand) {
        inBand = false;
        if (y - bandStart > 20) {
          rowBands.push({ y1: Math.max(0, bandStart - 4), y2: Math.min(height - 1, y + 4) });
        }
      }
    }
  }

  if (inBand && height - bandStart > 20) {
    rowBands.push({ y1: Math.max(0, bandStart - 4), y2: height - 1 });
  }

  const results: Array<{ x: number; y: number; w: number; h: number; role: "problem" | "option" }> = [];

  // Helper to slice a horizontal band into columns
  const sliceBandIntoColumns = (band: { y1: number; y2: number }, expectedCols: number, role: "problem" | "option") => {
    const bandH = band.y2 - band.y1 + 1;
    const vProfile = new Int32Array(width);

    for (let x = 0; x < width; x++) {
      let dark = 0;
      for (let y = band.y1; y <= band.y2; y++) {
        if (binary[y * width + x] === 0) dark++;
      }
      vProfile[x] = dark;
    }

    // Find non-empty range in width
    let minX = 0;
    while (minX < width && vProfile[minX] < 2) minX++;
    let maxX = width - 1;
    while (maxX > minX && vProfile[maxX] < 2) maxX--;

    const totalActiveW = Math.max(10, maxX - minX);
    const colW = totalActiveW / expectedCols;

    for (let c = 0; c < expectedCols; c++) {
      const boxX = Math.round(minX + c * colW + colW * 0.04);
      const boxW = Math.round(colW * 0.92);
      const boxY = Math.round(band.y1 + bandH * 0.04);
      const boxH = Math.round(bandH * 0.92);

      results.push({
        x: Math.max(0, boxX),
        y: Math.max(0, boxY),
        w: Math.max(10, boxW),
        h: Math.max(10, boxH),
        role
      });
    }
  };

  const isHorizontalStrip = (width / height >= 1.6) || (rowBands.length <= 1 && width > height * 1.4);

  if (isHorizontalStrip) {
    // Horizontal strip scan (e.g. 1882 × 182): Left section = Problems, Right section = Options
    const band = rowBands[0] || { y1: Math.max(0, Math.round(height * 0.05)), y2: Math.min(height - 1, Math.round(height * 0.95)) };
    const bandH = band.y2 - band.y1 + 1;
    const vProfile = new Int32Array(width);

    for (let x = 0; x < width; x++) {
      let dark = 0;
      for (let y = band.y1; y <= band.y2; y++) {
        if (binary[y * width + x] === 0) dark++;
      }
      vProfile[x] = dark;
    }

    let minX = 0;
    while (minX < width && vProfile[minX] < 2) minX++;
    let maxX = width - 1;
    while (maxX > minX && vProfile[maxX] < 2) maxX--;

    const totalActiveW = Math.max(20, maxX - minX);

    // Look for the largest white gap separating the problem figures from the answer options
    let maxGapStart = -1;
    let maxGapEnd = -1;
    let maxGapLen = 0;
    let inGap = false;
    let curGapStart = 0;

    const searchMin = Math.round(minX + totalActiveW * 0.18);
    const searchMax = Math.round(minX + totalActiveW * 0.82);

    for (let x = searchMin; x <= searchMax; x++) {
      if (vProfile[x] <= 1) {
        if (!inGap) {
          inGap = true;
          curGapStart = x;
        }
      } else {
        if (inGap) {
          inGap = false;
          const len = x - curGapStart;
          if (len > maxGapLen) {
            maxGapLen = len;
            maxGapStart = curGapStart;
            maxGapEnd = x;
          }
        }
      }
    }

    if (inGap) {
      const len = searchMax - curGapStart;
      if (len > maxGapLen) {
        maxGapLen = len;
        maxGapStart = curGapStart;
        maxGapEnd = searchMax;
      }
    }

    // If a significant gap exists between problems and options (e.g. >= 2% of active width)
    if (maxGapLen >= Math.max(10, Math.round(totalActiveW * 0.02))) {
      const leftSpan = maxGapStart - minX;
      const pColW = leftSpan / expectedProblemCount;
      for (let c = 0; c < expectedProblemCount; c++) {
        results.push({
          x: Math.round(minX + c * pColW + pColW * 0.02),
          y: Math.round(band.y1 + bandH * 0.03),
          w: Math.round(pColW * 0.96),
          h: Math.round(bandH * 0.94),
          role: "problem"
        });
      }

      const rightSpan = maxX - maxGapEnd;
      const oColW = rightSpan / expectedOptionCount;
      for (let c = 0; c < expectedOptionCount; c++) {
        results.push({
          x: Math.round(maxGapEnd + c * oColW + oColW * 0.02),
          y: Math.round(band.y1 + bandH * 0.03),
          w: Math.round(oColW * 0.96),
          h: Math.round(bandH * 0.94),
          role: "option"
        });
      }
    } else {
      // Split proportionally: problems take ~46%, options take ~48%
      const probSpan = Math.round(totalActiveW * 0.46);
      const pColW = probSpan / expectedProblemCount;
      for (let c = 0; c < expectedProblemCount; c++) {
        results.push({
          x: Math.round(minX + c * pColW + pColW * 0.03),
          y: Math.round(band.y1 + bandH * 0.04),
          w: Math.round(pColW * 0.94),
          h: Math.round(bandH * 0.92),
          role: "problem"
        });
      }

      const optStart = Math.round(minX + totalActiveW * 0.52);
      const optSpan = maxX - optStart;
      const oColW = optSpan / expectedOptionCount;
      for (let c = 0; c < expectedOptionCount; c++) {
        results.push({
          x: Math.round(optStart + c * oColW + oColW * 0.03),
          y: Math.round(band.y1 + bandH * 0.04),
          w: Math.round(oColW * 0.94),
          h: Math.round(bandH * 0.92),
          role: "option"
        });
      }
    }
  } else if (rowBands.length >= 2) {
    // Row 1 = Problem Figures, Row 2 = Options
    sliceBandIntoColumns(rowBands[0], expectedProblemCount, "problem");
    sliceBandIntoColumns(rowBands[1], expectedOptionCount, "option");
  } else if (rowBands.length === 1) {
    // Single wide band or full image divided into top 45% and bottom 45%
    const midY = Math.round(height * 0.48);
    sliceBandIntoColumns({ y1: 10, y2: midY }, expectedProblemCount, "problem");
    sliceBandIntoColumns({ y1: midY + 10, y2: height - 10 }, expectedOptionCount, "option");
  } else {
    // Fallback: Uniform grid distribution
    const row1H = Math.round(height * 0.44);
    const row2Y = Math.round(height * 0.52);
    const row2H = Math.round(height * 0.44);

    const pW = Math.round((width * 0.94) / expectedProblemCount);
    for (let i = 0; i < expectedProblemCount; i++) {
      results.push({
        x: Math.round(width * 0.03 + i * pW),
        y: Math.round(height * 0.04),
        w: Math.round(pW * 0.92),
        h: row1H,
        role: "problem"
      });
    }

    const oW = Math.round((width * 0.94) / expectedOptionCount);
    for (let i = 0; i < expectedOptionCount; i++) {
      results.push({
        x: Math.round(width * 0.03 + i * oW),
        y: row2Y,
        w: Math.round(oW * 0.92),
        h: row2H,
        role: "option"
      });
    }
  }

  return results;
}

/**
 * Creates a synthetic scanned Non-Verbal reasoning test page with simulated
 * paper texture, faint shadows, problem figures (Series 1..4 + ?), and options A..E.
 * Provides instant 1-click test data for testing the image enhancer & slicer.
 */
export function generateDemoScannedSheet(): string {
  if (typeof document === "undefined") return "";

  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 700;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  // 1. Paper background with slight yellowish tint and shadow gradient
  const grad = ctx.createLinearGradient(0, 0, 1200, 700);
  grad.addColorStop(0, "#fdfbf7");
  grad.addColorStop(0.5, "#f7f3ec");
  grad.addColorStop(1, "#eee6d8");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1200, 700);

  // 2. Faint paper grain / scanner noise
  ctx.fillStyle = "rgba(0, 0, 0, 0.03)";
  for (let i = 0; i < 4000; i++) {
    const rx = Math.random() * 1200;
    const ry = Math.random() * 700;
    ctx.fillRect(rx, ry, 1, 1);
  }

  // 3. Question Header
  ctx.fillStyle = "#2c2c2c";
  ctx.font = "bold 20px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Q24. Non-Verbal Intelligence Test - Series Sequence / پیٹرن کا تسلسل", 40, 50);

  ctx.font = "14px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "#555555";
  ctx.fillText("Problem Figures (1 to 4) ➔ Identify the figure that replaces [?]:", 40, 85);

  // Helper to draw clean hand-drawn styled geometrical frames
  const drawShapeCard = (x: number, y: number, w: number, h: number, label: string) => {
    ctx.strokeStyle = "#333333";
    ctx.lineWidth = 2.5;
    ctx.strokeRect(x, y, w, h);

    // Label underneath
    ctx.fillStyle = "#111111";
    ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(label, x + w / 2, y + h + 24);
    ctx.textAlign = "start";
  };

  // Helper to draw quadrant circle
  const drawQuadrantCircle = (cx: number, cy: number, r: number, shadedAngleDeg: number) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#1a1a1a";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Shaded quadrant
    const startRad = (shadedAngleDeg * Math.PI) / 180;
    const endRad = ((shadedAngleDeg + 90) * Math.PI) / 180;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startRad, endRad);
    ctx.closePath();
    ctx.fillStyle = "#1a1a1a";
    ctx.fill();
  };

  // Draw Problem Figures: Quadrant rotating 90° CW
  // Fig 1: 0° (Top-Right), Fig 2: 90° (Bottom-Right), Fig 3: 180° (Bottom-Left), Fig 4: 270° (Top-Left)
  const problemXStart = 60;
  const cardW = 150;
  const cardH = 150;
  const gapP = 60;

  // Fig 1
  drawShapeCard(problemXStart, 110, cardW, cardH, "Fig 1");
  drawQuadrantCircle(problemXStart + cardW / 2, 110 + cardH / 2, 45, 270);

  // Fig 2
  drawShapeCard(problemXStart + (cardW + gapP), 110, cardW, cardH, "Fig 2");
  drawQuadrantCircle(problemXStart + (cardW + gapP) + cardW / 2, 110 + cardH / 2, 45, 0);

  // Fig 3
  drawShapeCard(problemXStart + (cardW + gapP) * 2, 110, cardW, cardH, "Fig 3");
  drawQuadrantCircle(problemXStart + (cardW + gapP) * 2 + cardW / 2, 110 + cardH / 2, 45, 90);

  // Fig 4
  drawShapeCard(problemXStart + (cardW + gapP) * 3, 110, cardW, cardH, "Fig 4");
  drawQuadrantCircle(problemXStart + (cardW + gapP) * 3 + cardW / 2, 110 + cardH / 2, 45, 180);

  // Target Slot [?]
  const targetX = problemXStart + (cardW + gapP) * 4;
  ctx.strokeStyle = "#d97706";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 6]);
  ctx.strokeRect(targetX, 110, cardW, cardH);
  ctx.setLineDash([]);
  ctx.fillStyle = "#d97706";
  ctx.font = "bold 44px 'Segoe UI', Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("?", targetX + cardW / 2, 110 + cardH / 2 + 15);
  ctx.font = "bold 15px 'Segoe UI', Arial, sans-serif";
  ctx.fillText("Target (?)", targetX + cardW / 2, 110 + cardH + 24);
  ctx.textAlign = "start";

  // Section Divider
  ctx.strokeStyle = "#cbd5e1";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(40, 335);
  ctx.lineTo(1160, 335);
  ctx.stroke();

  // Answer Options Header
  ctx.font = "14px 'Segoe UI', Arial, sans-serif";
  ctx.fillStyle = "#555555";
  ctx.fillText("Answer Choices (Options A to E):", 40, 365);

  // Draw 5 Answer Options (A..E)
  const optXStart = 60;
  const optW = 140;
  const optH = 140;
  const optGap = 55;

  // Option A (Correct answer: 270° Top-Right again)
  drawShapeCard(optXStart, 390, optW, optH, "Option A");
  drawQuadrantCircle(optXStart + optW / 2, 390 + optH / 2, 42, 270);

  // Option B (Half Top)
  drawShapeCard(optXStart + (optW + optGap), 390, optW, optH, "Option B");
  ctx.beginPath();
  ctx.arc(optXStart + (optW + optGap) + optW / 2, 390 + optH / 2, 42, 0, Math.PI * 2);
  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(optXStart + (optW + optGap) + optW / 2, 390 + optH / 2, 42, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = "#1a1a1a";
  ctx.fill();

  // Option C (180° Bottom-Left)
  drawShapeCard(optXStart + (optW + optGap) * 2, 390, optW, optH, "Option C");
  drawQuadrantCircle(optXStart + (optW + optGap) * 2 + optW / 2, 390 + optH / 2, 42, 90);

  // Option D (0° Bottom-Right)
  drawShapeCard(optXStart + (optW + optGap) * 3, 390, optW, optH, "Option D");
  drawQuadrantCircle(optXStart + (optW + optGap) * 3 + optW / 2, 390 + optH / 2, 42, 0);

  // Option E (Nested Circle in Square)
  drawShapeCard(optXStart + (optW + optGap) * 4, 390, optW, optH, "Option E");
  const eCx = optXStart + (optW + optGap) * 4 + optW / 2;
  const eCy = 390 + optH / 2;
  ctx.strokeStyle = "#1a1a1a";
  ctx.lineWidth = 3.5;
  ctx.strokeRect(eCx - 36, eCy - 36, 72, 72);
  ctx.beginPath();
  ctx.arc(eCx, eCy, 24, 0, Math.PI * 2);
  ctx.stroke();

  return canvas.toDataURL("image/png");
}
