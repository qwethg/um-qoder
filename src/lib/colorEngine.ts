import type { AbilityCategory, RadarThemeConfig } from '../types/domain';

/**
 * Ultimate Wheel v2 感知均匀 OKLCH 色彩空间转换与 10 阶花瓣色带生成引擎
 * 纯数学实现：sRGB <-> Linear RGB <-> OKLab <-> OKLCH，零第三方色彩库依赖
 */

/** 标准 8 位 sRGB 颜色结构 */
export interface RgbColor {
  /** 红色通道 [0, 255] */
  r: number;
  /** 绿色通道 [0, 255] */
  g: number;
  /** 蓝色通道 [0, 255] */
  b: number;
}

/** 感知均匀 OKLCH 颜色结构 */
export interface OklchColor {
  /** 感知明度 Lightness [0, 1] */
  l: number;
  /** 感知色度 Chroma [0, ~0.4] */
  c: number;
  /** 色相角 Hue [0, 360)（单位：度） */
  h: number;
}

/** 单阶花瓣色带完整色值描述 */
export interface PetalStepColorStop {
  /** 阶梯序号 1..10（由内向外） */
  step: number;
  /** 该阶对应的 OKLCH 参数 */
  oklch: OklchColor;
  /** 该阶对应的不透明 Hex 色值 */
  hex: string;
  /** 该阶对应的带透明度 CSS rgba() 色值 */
  rgba: string;
  /** 该阶不透明度 [0, 1] */
  alpha: number;
}

/** 数值区间钳制辅助函数 */
function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/** 线性插值辅助函数 */
function lerp(start: number, end: number, t: number): number {
  return start + (end - start) * t;
}

/** 将角度归一化至 [0, 360) 区间 */
export function normalizeHueDegrees(hue: number): number {
  if (!Number.isFinite(hue)) {
    return 0;
  }
  return ((hue % 360) + 360) % 360;
}

/** 计算两个色相角之间的最短有符号角差 [-180, 180] */
export function shortestHueDeltaDegrees(hueA: number, hueB: number): number {
  const diff = normalizeHueDegrees(hueA) - normalizeHueDegrees(hueB);
  if (diff > 180) {
    return diff - 360;
  }
  if (diff < -180) {
    return diff + 360;
  }
  return diff;
}

/** 解析 Hex 字符串（支持 #RGB 与 #RRGGBB）为 0..255 sRGB 结构 */
export function hexToRgb(hex: string): RgbColor {
  const cleaned = hex.trim().replace(/^#/, '');
  let normalized = cleaned;

  if (cleaned.length === 3) {
    const c0 = cleaned[0] ?? '0';
    const c1 = cleaned[1] ?? '0';
    const c2 = cleaned[2] ?? '0';
    normalized = `${c0}${c0}${c1}${c1}${c2}${c2}`;
  }

  if (!/^[0-9a-fA-F]{6}$/.test(normalized)) {
    // 非法输入时优雅回退至松烟青基准色，避免运行时崩溃
    return { r: 47, g: 80, b: 76 };
  }

  const intVal = Number.parseInt(normalized, 16);
  return {
    r: (intVal >> 16) & 0xff,
    g: (intVal >> 8) & 0xff,
    b: intVal & 0xff,
  };
}

/** 将 0..255 sRGB 结构格式化为大写 #RRGGBB 字符串 */
export function rgbToHex(rgb: RgbColor): string {
  const r = Math.round(clamp(rgb.r, 0, 255))
    .toString(16)
    .padStart(2, '0');
  const g = Math.round(clamp(rgb.g, 0, 255))
    .toString(16)
    .padStart(2, '0');
  const b = Math.round(clamp(rgb.b, 0, 255))
    .toString(16)
    .padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
}

/** 单通道 sRGB [0..255] 转线性光 Linear RGB [0..1]（IEC 61966-2-1 标准） */
export function srgbChannelToLinear(channel255: number): number {
  const v = clamp(channel255 / 255, 0, 1);
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/** 单通道线性光 Linear RGB [0..1] 转 8 位 sRGB [0..255] */
export function linearChannelToSrgb(linearVal: number): number {
  const v = clamp(linearVal, 0, 1);
  const encoded =
    v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
  return Math.round(clamp(encoded, 0, 1) * 255);
}

/** 将 OKLCH 颜色转换为未钳制的线性光 RGB（供色域映射与精确逆变换复用） */
function oklchToLinearRgbUnclamped(
  l: number,
  c: number,
  h: number,
): { lr: number; lg: number; lb: number } {
  const hRad = (normalizeHueDegrees(h) * Math.PI) / 180;
  const a = c * Math.cos(hRad);
  const bLab = c * Math.sin(hRad);

  const lPrime = l + 0.3963377774 * a + 0.2158037573 * bLab;
  const mPrime = l - 0.1055613458 * a - 0.0638541728 * bLab;
  const sPrime = l - 0.0894841775 * a - 1.2914855480 * bLab;

  const lCone = lPrime * lPrime * lPrime;
  const mCone = mPrime * mPrime * mPrime;
  const sCone = sPrime * sPrime * sPrime;

  const lr = +4.0767416621 * lCone - 3.3077115913 * mCone + 0.2309699292 * sCone;
  const lg = -1.2684380046 * lCone + 2.6097574011 * mCone - 0.3413193965 * sCone;
  const lb = -0.0041960863 * lCone - 0.7034186147 * mCone + 1.7076147010 * sCone;

  return { lr, lg, lb };
}

/** 判断线性光 RGB 是否处于 sRGB 合法色域内（预留极小浮点容差以保证无损往返） */
function isLinearRgbInGamut(
  lr: number,
  lg: number,
  lb: number,
  epsilon = 0.0005,
): boolean {
  return (
    lr >= -epsilon &&
    lr <= 1 + epsilon &&
    lg >= -epsilon &&
    lg <= 1 + epsilon &&
    lb >= -epsilon &&
    lb <= 1 + epsilon
  );
}

/**
 * 将 OKLCH 转换为 8 位 sRGB（对超色域高色度点执行保持明度与色相的二分色度收敛，避免通道硬截断造成偏色）
 */
export function oklchToRgb(color: OklchColor): RgbColor {
  const targetL = clamp(color.l, 0, 1);
  const targetC = Math.max(0, color.c);
  const targetH = normalizeHueDegrees(color.h);

  if (targetL <= 0) {
    return { r: 0, g: 0, b: 0 };
  }
  if (targetL >= 1) {
    return { r: 255, g: 255, b: 255 };
  }

  let { lr, lg, lb } = oklchToLinearRgbUnclamped(targetL, targetC, targetH);

  // 若色度超出 sRGB 色域，通过二分搜索收缩色度 C，严格锁定明度 L 与色相 H 不偏移
  if (!isLinearRgbInGamut(lr, lg, lb)) {
    let low = 0;
    let high = targetC;
    for (let iter = 0; iter < 14; iter += 1) {
      const mid = (low + high) * 0.5;
      const candidate = oklchToLinearRgbUnclamped(targetL, mid, targetH);
      if (isLinearRgbInGamut(candidate.lr, candidate.lg, candidate.lb, 0.0001)) {
        low = mid;
      } else {
        high = mid;
      }
    }
    const mapped = oklchToLinearRgbUnclamped(targetL, low, targetH);
    lr = mapped.lr;
    lg = mapped.lg;
    lb = mapped.lb;
  }

  return {
    r: linearChannelToSrgb(lr),
    g: linearChannelToSrgb(lg),
    b: linearChannelToSrgb(lb),
  };
}

/**
 * 将 Hex 颜色（#RRGGBB 或 #RGB）精确转换为 OKLCH 色彩空间坐标
 */
export function hexToOklch(hex: string): OklchColor {
  const { r, g, b } = hexToRgb(hex);
  const lr = srgbChannelToLinear(r);
  const lg = srgbChannelToLinear(g);
  const lb = srgbChannelToLinear(b);

  // Linear sRGB -> LMS 锥体响应（Björn Ottosson 标准矩阵）
  const lCone = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const mCone = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const sCone = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const lPrime = Math.cbrt(lCone);
  const mPrime = Math.cbrt(mCone);
  const sPrime = Math.cbrt(sCone);

  // LMS 立方根 -> OKLab (L, a, b)
  const l = 0.2104542553 * lPrime + 0.7936177850 * mPrime - 0.0040720468 * sPrime;
  const a = 1.9779984951 * lPrime - 2.4285922050 * mPrime + 0.4505937099 * sPrime;
  const bLab = 0.0259040371 * lPrime + 0.7827717662 * mPrime - 0.8086757660 * sPrime;

  // OKLab -> OKLCH 极坐标
  const c = Math.hypot(a, bLab);
  const rawHue = c < 1e-7 ? 0 : (Math.atan2(bLab, a) * 180) / Math.PI;

  return {
    l: clamp(l, 0, 1),
    c: Math.max(0, c),
    h: normalizeHueDegrees(rawHue),
  };
}

/**
 * 将 OKLCH 颜色转换为大写 #RRGGBB 字符串（往返误差 <= 1/255）
 */
export function oklchToHex(color: OklchColor): string {
  return rgbToHex(oklchToRgb(color));
}

/**
 * 将 OKLCH 颜色与指定透明度转换为标准 CSS rgba(r, g, b, a) 字符串
 */
export function oklchToRgba(color: OklchColor, alpha = 1): string {
  const { r, g, b } = oklchToRgb(color);
  const safeAlpha = Number(clamp(alpha, 0, 1).toFixed(4));
  return `rgba(${r}, ${g}, ${b}, ${safeAlpha})`;
}

/**
 * 计算同维度子项的克制色相微调偏移量（严格钳制在 [-4°, +4°] 内，标称跨度 [-3°, +3°] 预留 8 位量化余量）
 */
export function computeSiblingHueOffset(
  siblingIndex: number,
  siblingTotal: number,
): number {
  if (!Number.isFinite(siblingTotal) || siblingTotal <= 1) {
    return 0;
  }
  const safeIndex = clamp(siblingIndex, 0, siblingTotal - 1);
  const centeredRatio = (2 * safeIndex) / (siblingTotal - 1) - 1; // [-1, +1]
  // 使用 ±3.0° 标称最大偏移并双重钳制在 [-4°, +4°]，确保经 8bit RGB 量化后色相偏差依然严格 <= 4°
  return clamp(centeredRatio * 3.0, -4, 4);
}

/**
 * 生成单个花瓣从内圈第 1 阶到外圈第 10 阶的完整色带结构列表
 *
 * 曲线规范（Spec §4.3）：
 * - 浅色模式 (!isDark)：
 *   L: clamp(L0 + 0.18, 0.35, 0.90) -> L0
 *   C: 0.55 * C0 -> 1.05 * C0
 *   alpha: 0.55 -> 0.90（严格单调递增）
 * - 深色模式 (isDark)：
 *   L: clamp(L0 - 0.16, 0.22, 0.75) -> clamp(L0 + 0.08, 0.40, 0.88)
 *   C: 0.60 * C0 -> 1.08 * C0
 *   alpha: 0.50 -> 0.92（严格单调递增）
 */
export function generatePetalStepPalette(
  baseHex: string,
  siblingIndex = 0,
  siblingTotal = 1,
  isDark = false,
): PetalStepColorStop[] {
  const base = hexToOklch(baseHex);
  const deltaHue = computeSiblingHueOffset(siblingIndex, siblingTotal);
  const targetHue = normalizeHueDegrees(base.h + deltaHue);

  const lStart = isDark
    ? clamp(base.l - 0.16, 0.22, 0.75)
    : clamp(base.l + 0.18, 0.35, 0.90);
  const lEnd = isDark ? clamp(base.l + 0.08, 0.40, 0.88) : base.l;

  const cStart = (isDark ? 0.60 : 0.55) * base.c;
  const cEnd = (isDark ? 1.08 : 1.05) * base.c;

  const alphaStart = isDark ? 0.50 : 0.55;
  const alphaEnd = isDark ? 0.92 : 0.90;

  const stops: PetalStepColorStop[] = [];
  for (let step = 1; step <= 10; step += 1) {
    const t = (step - 1) / 9;
    const oklch: OklchColor = {
      l: clamp(lerp(lStart, lEnd, t), 0, 1),
      c: Math.max(0, lerp(cStart, cEnd, t)),
      h: targetHue,
    };
    const alpha = Number(clamp(lerp(alphaStart, alphaEnd, t), 0, 1).toFixed(4));
    stops.push({
      step,
      oklch,
      hex: oklchToHex(oklch),
      rgba: oklchToRgba(oklch, alpha),
      alpha,
    });
  }

  return stops;
}

/**
 * 生成单个花瓣从第 1 阶（最内圈）到第 10 阶（最外圈）的 10 级 CSS rgba() 颜色数组
 * 可直接赋值给 SVG fill 或 Canvas 2D fillStyle
 */
export function generatePetalStepColors(
  baseHex: string,
  siblingIndex = 0,
  siblingTotal = 1,
  isDark = false,
): string[] {
  return generatePetalStepPalette(
    baseHex,
    siblingIndex,
    siblingTotal,
    isDark,
  ).map((stop) => stop.rgba);
}

/**
 * 从雷达图主题配置中读取指定能力维度的基准 Hex 颜色
 */
export function getThemeCategoryHex(
  theme: RadarThemeConfig,
  category: AbilityCategory,
): string {
  switch (category) {
    case 'athleticism':
      return theme.athleticismColor;
    case 'awareness':
      return theme.awarenessColor;
    case 'technique':
      return theme.techniqueColor;
    case 'mind':
      return theme.mindColor;
  }
}
