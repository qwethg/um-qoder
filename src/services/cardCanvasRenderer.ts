import type {
  AbilityCategory,
  AbilityDefinition,
  AssessmentMetrics,
  LanguageCode,
  PillarCode,
  PlayerRole,
  Point2D,
  RadarChartStyle,
  RadarThemeConfig,
  ScoreScaleMode,
  ShareCardRenderOptions,
  ShareCardTemplate,
} from '../types/domain';
import { calculateAssessmentMetrics } from '../lib/metrics';
import {
  generatePetalStepPalette,
  getThemeCategoryHex,
  hexToOklch,
  oklchToRgba,
} from '../lib/colorEngine';
import {
  DEFAULT_WHEEL_ABILITIES,
  computeAllDodecagonRings,
  computeDodecagonRingPoints,
  computePetalTrapezoids,
  computeRadarPolygonPoints,
  computeWheelLabelAnchors,
  getAbilitySiblingPosition,
} from '../lib/wheelGeometry';

/**
 * Ultimate Wheel v2 高分屏（1080 × 1440，3:4 社交黄金竖幅）球员卡确定性 Canvas 2D 渲染引擎
 * 复用与屏幕 SVG 组件完全同源的 wheelGeometry 与 colorEngine，彻底杜绝 DOM 截图错位。
 */

/** 海报固定物理像素宽度 */
export const SHARE_CARD_WIDTH = 1080;
/** 海报固定物理像素高度 */
export const SHARE_CARD_HEIGHT = 1440;

/** 三层字体栈（与全局设计系统严格对齐） */
const FONT_SANS =
  "'Plus Jakarta Sans', 'PingFang SC', 'HarmonyOS Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif";
const FONT_MONO =
  "'JetBrains Mono', 'Space Grotesk', ui-monospace, SFMono-Regular, monospace";
const FONT_EDITORIAL = "'LXGWWenKaiGBLite', 'Songti SC', 'STSong', serif";

/** 四大维度顺序元数据 */
const PILLAR_ITEMS: ReadonlyArray<{
  category: AbilityCategory;
  code: PillarCode;
  nameZh: string;
  nameEn: string;
}> = [
  { category: 'athleticism', code: 'ATH', nameZh: '身体', nameEn: 'Athleticism' },
  { category: 'awareness', code: 'AWR', nameZh: '意识', nameEn: 'Awareness' },
  { category: 'technique', code: 'TEC', nameZh: '技术', nameEn: 'Technique' },
  { category: 'mind', code: 'MNT', nameZh: '心灵', nameEn: 'Mind' },
];

/** 数值钳制辅助 */
function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/** 将原始能力分值标准化为 [0, 10] 区间内的 0.5 步长合法数值 */
function normalizeSingleScore(raw: number | undefined): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    return 0;
  }
  return Math.round(clamp(raw, 0, 10) * 2) / 2;
}

/**
 * 球员卡评估指标计算（严格委托底层 calculateAssessmentMetrics，确保全站与导出海报圆融度 100% 同源一致）
 */
export function computeCardAssessmentMetrics(
  scores: Record<string, number>,
  _abilities: readonly AbilityDefinition[] = DEFAULT_WHEEL_ABILITIES,
  role: PlayerRole = '',
): AssessmentMetrics {
  return calculateAssessmentMetrics(scores, role);
}

/**
 * 等待浏览器自定义字体就绪（按需触发目标文本对应 WOFF2 unicode-range 分片加载，附带 600ms 超时兜底防止无头测试环境挂起）
 */
async function waitForFontsReady(editorialSampleText?: string): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return;
  }
  try {
    const tasks: Promise<unknown>[] = [document.fonts.ready];
    const cleanSample = editorialSampleText?.trim();
    if (typeof document.fonts.load === 'function') {
      tasks.push(
        cleanSample
          ? document.fonts.load('400 26px LXGWWenKaiGBLite', cleanSample)
          : document.fonts.load('400 26px LXGWWenKaiGBLite'),
      );
    }
    await Promise.race([
      Promise.allSettled(tasks),
      new Promise<void>((resolve) => {
        setTimeout(resolve, 600);
      }),
    ]);
  } catch {
    // 字体加载异常时优雅回退至系统后备字体继续绘制
  }
}

/**
 * 三层离屏缓存池：
 * 1. Layer 0 静态模板底图缓存（obsidian-pro / editorial-paper / growth-overlay，上限 3 项）
 * 2. 头像 Image 解码缓存（按 Base64 DataURL 键控，上限 8 项，避免打字重复解码图片）
 * 3. Layer 1 雷达图离屏渲染缓存（按得分/主题/风格/语言键控，上限 6 项，改昵称/判词 1 次 drawImage 复用）
 */
const MAX_AVATAR_CACHE = 8;
const MAX_WHEEL_CACHE = 6;
const backdropLayerCache = new Map<ShareCardTemplate, HTMLCanvasElement>();
const avatarImageCache = new Map<string, HTMLImageElement>();
const wheelLayerCache = new Map<string, HTMLCanvasElement>();

/**
 * 安全创建离屏 Canvas 2D 上下文（jsdom 等无真实 Canvas 后端环境自动跳过并优雅降级，避免无头测试输出未实现告警）
 */
function createOffscreenCanvas(
  width: number,
  height: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } | null {
  if (typeof document === 'undefined') {
    return null;
  }
  if (typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent)) {
    return null;
  }
  try {
    const offscreen = document.createElement('canvas');
    offscreen.width = width;
    offscreen.height = height;
    const offCtx = offscreen.getContext('2d');
    if (!offCtx) {
      return null;
    }
    return { canvas: offscreen, ctx: offCtx };
  } catch {
    return null;
  }
}

/** 写入有界 LRU Map（超出容量时淘汰最早键） */
function setBoundedMap<K, V>(map: Map<K, V>, key: K, value: V, maxSize: number): void {
  if (map.has(key)) {
    map.delete(key);
  } else if (map.size >= maxSize) {
    const oldestKey = map.keys().next().value;
    if (oldestKey !== undefined) {
      map.delete(oldestKey);
    }
  }
  map.set(key, value);
}

/** 安全加载本地头像 Base64 DataURL 图像（命中解码缓存 O(1) 返回，失败或超时回退矢量徽章） */
async function loadOptionalImage(
  dataUrl: string | undefined,
): Promise<HTMLImageElement | null> {
  const cleanUrl = dataUrl?.trim();
  if (!cleanUrl || typeof Image === 'undefined') {
    return null;
  }

  const cached = avatarImageCache.get(cleanUrl);
  if (cached) {
    return cached;
  }

  return new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    const timer = setTimeout(() => {
      resolve(null);
    }, 800);

    img.onload = () => {
      clearTimeout(timer);
      setBoundedMap(avatarImageCache, cleanUrl, img, MAX_AVATAR_CACHE);
      resolve(img);
    };
    img.onerror = () => {
      clearTimeout(timer);
      resolve(null);
    };
    img.src = cleanUrl;
  });
}

/** 兼容性圆角矩形路径辅助（不依赖实验性 ctx.roundRect） */
function traceRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(Math.max(0, radius), width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

/** 绘制闭合二维多边形路径 */
function tracePolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly Point2D[],
): void {
  const first = points[0];
  if (!first) {
    return;
  }
  ctx.beginPath();
  ctx.moveTo(first.x, first.y);
  for (let i = 1; i < points.length; i += 1) {
    const pt = points[i];
    if (pt) {
      ctx.lineTo(pt.x, pt.y);
    }
  }
  ctx.closePath();
}

/** 格式化 ISO 日期为 YYYY.MM.DD */
function formatPosterDate(isoDate: string | undefined): string {
  if (!isoDate) {
    return '2026.12.12';
  }
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate.slice(0, 10).replace(/-/g, '.');
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  return `${year}.${month}.${day}`;
}

/** 提取并安全裁剪 <=35 字球员判词 */
function resolveVerdictQuote(
  options: ShareCardRenderOptions,
  language: LanguageCode,
): string {
  const candidate = (
    options.verdictText ??
    options.assessment.aiVerdict ??
    options.assessment.aiAnalysisSummary ??
    ''
  )
    .trim()
    .replace(/^[“"「『《]+|[”"」』》]+$/g, '')
    .trim();

  if (candidate.length > 0) {
    return candidate.length > 38 ? `${candidate.slice(0, 37)}…` : candidate;
  }

  return language === 'zh'
    ? '看清当下的轮廓，是为了在每一次出盘与奔跑中更从容地走向圆融。'
    : 'Seeing your present contour clearly is the quiet path toward balance.';
}

/** 按指定像素宽度将中日英混合文本折行为最多 maxLines 行 */
function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 2,
): string[] {
  if (!text) {
    return [];
  }
  const chars = Array.from(text);
  const lines: string[] = [];
  let current = '';

  for (const ch of chars) {
    const next = current + ch;
    if (ctx.measureText(next).width > maxWidth && current.length > 0) {
      lines.push(current);
      current = ch;
    } else {
      current = next;
    }
  }

  if (current.length > 0) {
    lines.push(current);
  }

  if (lines.length <= maxLines) {
    return lines;
  }

  const kept = lines.slice(0, maxLines);
  const lastIdx = maxLines - 1;
  let lastLine = kept[lastIdx] ?? '';
  while (
    lastLine.length > 1 &&
    ctx.measureText(`${lastLine}…`).width > maxWidth
  ) {
    lastLine = lastLine.slice(0, -1);
  }
  kept[lastIdx] = `${lastLine}…`;
  return kept;
}

/** 绘制品牌正十二边形几何徽章（用于头像占位与页脚烙印） */
function drawDodecagonBrandEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerRadius: number,
  strokeColor: string,
  accentColor: string,
): void {
  ctx.save();
  const outerPts = computeDodecagonRingPoints(cx, cy, outerRadius);
  const midPts = computeDodecagonRingPoints(cx, cy, outerRadius * 0.62);
  const innerPts = computeDodecagonRingPoints(cx, cy, outerRadius * 0.28);

  tracePolygon(ctx, outerPts);
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.5, outerRadius * 0.08);
  ctx.stroke();

  tracePolygon(ctx, midPts);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = Math.max(1.2, outerRadius * 0.065);
  ctx.stroke();

  tracePolygon(ctx, innerPts);
  ctx.fillStyle = accentColor;
  ctx.fill();
  ctx.restore();
}

/** 绘制圆形玩家头像或正十二边形矢量徽章回退态 */
function drawCircularAvatar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  avatarImg: HTMLImageElement | null,
  nickname: string,
  isDark: boolean,
  accentColor: string,
): void {
  ctx.save();

  // 外层金属质感双细环
  ctx.beginPath();
  ctx.arc(cx, cy, radius + 5, 0, Math.PI * 2);
  ctx.strokeStyle = isDark
    ? 'rgba(88, 184, 172, 0.42)'
    : 'rgba(47, 80, 76, 0.28)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? '#111927' : '#EFECE4';
  ctx.fill();
  ctx.clip();

  if (avatarImg && avatarImg.width > 0 && avatarImg.height > 0) {
    // 居中正方形裁切绘制
    const side = Math.min(avatarImg.width, avatarImg.height);
    const sx = (avatarImg.width - side) / 2;
    const sy = (avatarImg.height - side) / 2;
    ctx.drawImage(
      avatarImg,
      sx,
      sy,
      side,
      side,
      cx - radius,
      cy - radius,
      radius * 2,
      radius * 2,
    );
  } else {
    // 精致矢量正十二边形底纹 + 昵称首字符
    drawDodecagonBrandEmblem(
      ctx,
      cx,
      cy,
      radius * 0.72,
      isDark ? 'rgba(237, 241, 247, 0.20)' : 'rgba(23, 24, 26, 0.16)',
      isDark ? 'rgba(88, 184, 172, 0.28)' : 'rgba(47, 80, 76, 0.22)',
    );
    const initial = Array.from(nickname.trim())[0]?.toUpperCase() ?? 'U';
    ctx.fillStyle = isDark ? '#EDF1F7' : '#17181A';
    ctx.font = `700 ${Math.round(radius * 0.74)}px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(initial, cx, cy + 2);
  }

  ctx.restore();

  // 内沿细描边
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/**
 * 绘制右上角精密正六边形蜂巢微网格肌理（Obsidian Pro 专属）
 * 按衰减透明度量化为 4 个批处理桶，将 154 次独立 beginPath+stroke 收敛为 4 次批量描边
 */
function drawHexagonHoneycombMesh(
  ctx: CanvasRenderingContext2D,
  originX: number,
  originY: number,
  cols: number,
  rows: number,
  hexRadius: number,
): void {
  ctx.save();
  const dx = hexRadius * 1.5;
  const dy = hexRadius * Math.sqrt(3);
  const bucketAlphas = [0.028, 0.048, 0.072, 0.092] as const;
  const buckets: Array<Array<{ cx: number; cy: number }>> = [[], [], [], []];

  for (let col = 0; col < cols; col += 1) {
    for (let row = 0; row < rows; row += 1) {
      const cx = originX + col * dx;
      const cy = originY + row * dy + (col % 2 === 1 ? dy * 0.5 : 0);
      // 距离右上角越远透明度越柔和衰减
      const dist = Math.hypot(SHARE_CARD_WIDTH - cx, cy);
      const alpha = clamp(0.11 - dist / 6200, 0.012, 0.095);
      if (alpha <= 0.015) {
        continue;
      }
      const bucketIdx = Math.min(3, Math.floor(((alpha - 0.015) / 0.08) * 4));
      buckets[bucketIdx]!.push({ cx, cy });
    }
  }

  ctx.lineWidth = 1;
  for (let b = 0; b < buckets.length; b += 1) {
    const cells = buckets[b]!;
    if (cells.length === 0) {
      continue;
    }
    ctx.beginPath();
    for (let c = 0; c < cells.length; c += 1) {
      const cell = cells[c]!;
      for (let v = 0; v < 6; v += 1) {
        const angle = (v * Math.PI) / 3;
        const px = cell.cx + (hexRadius - 2) * Math.cos(angle);
        const py = cell.cy + (hexRadius - 2) * Math.sin(angle);
        if (v === 0) {
          ctx.moveTo(px, py);
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.closePath();
    }
    ctx.strokeStyle = `rgba(88, 184, 172, ${bucketAlphas[b]!.toFixed(3)})`;
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * 绘制指定海报模板的静态 Layer 0 底图内容（供离屏缓存或无离屏回退直绘复用）
 */
function paintTemplateStaticBackdrop(
  ctx: CanvasRenderingContext2D,
  template: ShareCardTemplate,
): void {
  if (template === 'editorial-paper') {
    // 宣纸暖白底色（#F8F6F1）+ 单路径批量绘制全部 78 条水平织纹 + 双层典藏杂志画框
    ctx.fillStyle = '#F8F6F1';
    ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

    ctx.save();
    ctx.strokeStyle = 'rgba(23, 24, 26, 0.018)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = 48; y < SHARE_CARD_HEIGHT - 48; y += 18) {
      ctx.moveTo(40, y);
      ctx.lineTo(SHARE_CARD_WIDTH - 40, y);
    }
    ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = 'rgba(23, 24, 26, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(38, 38, SHARE_CARD_WIDTH - 76, SHARE_CARD_HEIGHT - 76);

    ctx.strokeStyle = 'rgba(23, 24, 26, 0.09)';
    ctx.lineWidth = 1;
    ctx.strokeRect(48, 48, SHARE_CARD_WIDTH - 96, SHARE_CARD_HEIGHT - 96);
    return;
  }

  if (template === 'growth-overlay') {
    // 夜芒石板深蓝灰底色（#0B0F17 -> #131B2B）+ 外围边框
    const bgGrad = ctx.createLinearGradient(0, 0, 0, SHARE_CARD_HEIGHT);
    bgGrad.addColorStop(0, '#0B0F17');
    bgGrad.addColorStop(1, '#131B2B');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

    traceRoundedRect(
      ctx,
      34,
      34,
      SHARE_CARD_WIDTH - 68,
      SHARE_CARD_HEIGHT - 68,
      26,
    );
    ctx.strokeStyle = 'rgba(237, 241, 247, 0.12)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    return;
  }

  // 默认 obsidian-pro：深海黑曜渐变背景 + 批量六边形微网格 + 外围精密细线金属暗框
  const bgGrad = ctx.createLinearGradient(
    0,
    0,
    SHARE_CARD_WIDTH * 0.4,
    SHARE_CARD_HEIGHT,
  );
  bgGrad.addColorStop(0, '#060911');
  bgGrad.addColorStop(0.55, '#0A101D');
  bgGrad.addColorStop(1, '#0D1628');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  drawHexagonHoneycombMesh(ctx, 520, -20, 14, 11, 30);

  traceRoundedRect(
    ctx,
    32,
    32,
    SHARE_CARD_WIDTH - 64,
    SHARE_CARD_HEIGHT - 64,
    28,
  );
  ctx.strokeStyle = 'rgba(237, 241, 247, 0.11)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

/**
 * Layer 0 静态底图合成：支持离屏缓存时仅执行 1 次 drawImage，无离屏上下文时直绘目标画布
 */
function drawCachedTemplateBackdrop(
  ctx: CanvasRenderingContext2D,
  template: ShareCardTemplate,
): void {
  const cached = backdropLayerCache.get(template);
  if (cached) {
    ctx.drawImage(cached, 0, 0);
    return;
  }

  const offscreen = createOffscreenCanvas(SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);
  if (offscreen) {
    paintTemplateStaticBackdrop(offscreen.ctx, template);
    backdropLayerCache.set(template, offscreen.canvas);
    ctx.drawImage(offscreen.canvas, 0, 0);
    return;
  }

  paintTemplateStaticBackdrop(ctx, template);
}

/** Canvas 正十二边形飞盘之轮共享绘制参数 */
interface CanvasWheelDrawParams {
  cx: number;
  cy: number;
  maxR: number;
  scores: Record<string, number>;
  comparisonScores?: Record<string, number> | null;
  microFocusIds?: string[];
  theme: RadarThemeConfig;
  styleMode: RadarChartStyle;
  isDark: boolean;
  language: LanguageCode;
  abilities: readonly AbilityDefinition[];
  showInnerHighScores: boolean;
}

/**
 * 在 Canvas 2D 上精确绘制正十二边形 10 阶飞盘之轮（与 SVG 组件像素级同源）
 */
function drawWheelOnCanvas(
  ctx: CanvasRenderingContext2D,
  params: CanvasWheelDrawParams,
): void {
  const {
    cx,
    cy,
    maxR,
    scores,
    comparisonScores,
    microFocusIds,
    theme,
    styleMode,
    isDark,
    language,
    abilities,
    showInnerHighScores,
  } = params;

  const rings = computeAllDodecagonRings(cx, cy, maxR, 10);
  const outerRingPts = rings[rings.length - 1]?.points ?? [];
  const labelAnchors = computeWheelLabelAnchors(cx, cy, maxR, 1.16, 0.68);
  const microSet = new Set<string>(microFocusIds ?? []);

  // 1. 绘制暗夜背光氛围或纸本微衬底
  ctx.save();
  if (isDark) {
    const ambient = ctx.createRadialGradient(
      cx,
      cy,
      maxR * 0.08,
      cx,
      cy,
      maxR * 1.12,
    );
    ambient.addColorStop(0, 'rgba(88, 184, 172, 0.10)');
    ambient.addColorStop(0.65, 'rgba(18, 28, 45, 0.22)');
    ambient.addColorStop(1, 'rgba(6, 9, 17, 0)');
    ctx.fillStyle = ambient;
    ctx.beginPath();
    ctx.arc(cx, cy, maxR * 1.12, 0, Math.PI * 2);
    ctx.fill();
  } else {
    tracePolygon(ctx, outerRingPts);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.fill();
  }
  ctx.restore();

  // 2. 批量绘制 10 层同心正十二边形直线弦网格（8 条次级环合并为单次描边）与 12 条辐射轴线（单次描边）
  ctx.save();
  const minorStroke = isDark
    ? 'rgba(237, 241, 247, 0.085)'
    : 'rgba(23, 24, 26, 0.08)';
  const majorStroke = isDark
    ? 'rgba(237, 241, 247, 0.24)'
    : 'rgba(23, 24, 26, 0.20)';

  // 批量描边 8 条次级正十二边形环
  ctx.beginPath();
  for (const ring of rings) {
    if (ring.step === 5 || ring.step === 10) {
      continue;
    }
    const pts = ring.points;
    const first = pts[0];
    if (!first) {
      continue;
    }
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < pts.length; i += 1) {
      const pt = pts[i]!;
      ctx.lineTo(pt.x, pt.y);
    }
    ctx.closePath();
  }
  ctx.setLineDash([]);
  ctx.strokeStyle = minorStroke;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // 独立描边 5 分虚线中环与 10 分外缘主环
  for (const ring of rings) {
    if (ring.step !== 5 && ring.step !== 10) {
      continue;
    }
    tracePolygon(ctx, ring.points);
    ctx.strokeStyle = majorStroke;
    ctx.lineWidth = ring.step === 10 ? 2.0 : 1.5;
    ctx.setLineDash(ring.step === 5 ? [6, 5] : []);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // 单路径批量描边全部 12 条辐射轴线
  ctx.beginPath();
  for (const pt of outerRingPts) {
    ctx.moveTo(cx, cy);
    ctx.lineTo(pt.x, pt.y);
  }
  ctx.strokeStyle = isDark
    ? 'rgba(237, 241, 247, 0.10)'
    : 'rgba(23, 24, 26, 0.085)';
  ctx.lineWidth = 1.0;
  ctx.stroke();
  ctx.restore();

  // 3. 绘制可选历史对比评估灰阶虚线轮廓层
  if (comparisonScores) {
    const compPts = computeRadarPolygonPoints(
      cx,
      cy,
      maxR,
      comparisonScores,
      abilities,
    );
    ctx.save();
    tracePolygon(ctx, compPts);
    ctx.fillStyle = isDark
      ? 'rgba(147, 160, 184, 0.11)'
      : 'rgba(90, 94, 102, 0.08)';
    ctx.fill();
    ctx.setLineDash([10, 7]);
    ctx.strokeStyle = isDark
      ? 'rgba(196, 208, 226, 0.72)'
      : 'rgba(90, 94, 102, 0.62)';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.setLineDash([]);

    compPts.forEach((pt, idx) => {
      const ability = abilities[idx];
      const val = ability ? normalizeSingleScore(comparisonScores[ability.id]) : 0;
      if (val <= 0) {
        return;
      }
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#93A0B8' : '#5A5E66';
      ctx.fill();
    });
    ctx.restore();
  }

  // 4. 绘制当前主评分轮（stepped 等腰梯形阶梯花瓣 或 polygon 经典闭合多边形）
  if (styleMode === 'stepped') {
    abilities.forEach((ability, index) => {
      const score = normalizeSingleScore(scores[ability.id]);
      if (score <= 0) {
        return;
      }
      const baseHex = getThemeCategoryHex(theme, ability.category);
      const { siblingIndex, siblingTotal } = getAbilitySiblingPosition(
        abilities,
        ability,
      );
      const palette = generatePetalStepPalette(
        baseHex,
        siblingIndex,
        siblingTotal,
        isDark,
      );
      // 1080p 海报画布按 ~1.5x 比例缩放微缝内缩像素，确保超清导出时呼吸刻痕锐利精致
      const trapezoids = computePetalTrapezoids(cx, cy, maxR, index, score, {
        normalInset: 1.3,
        radialInset: 1.0,
      });

      trapezoids.forEach((trap, trapIdx) => {
        const stop = palette[trap.step - 1] ?? palette[9];
        // 直接填充梯形，省去每片约 120 次冗余 ctx.save()/ctx.restore() 状态栈开销
        tracePolygon(ctx, trap.vertices);
        ctx.fillStyle = stop ? stop.rgba : baseHex;
        ctx.fill();

        // 最外阶直线弦叠加高亮微光锋线
        if (trapIdx === trapezoids.length - 1) {
          const highlightRgba = stop
            ? oklchToRgba(
                {
                  l: Math.min(0.96, stop.oklch.l + (isDark ? 0.10 : 0.03)),
                  c: stop.oklch.c * 1.06,
                  h: stop.oklch.h,
                },
                0.98,
              )
            : baseHex;

          ctx.save();
          if (isDark) {
            ctx.shadowColor = highlightRgba;
            ctx.shadowBlur = 12;
          }
          ctx.beginPath();
          ctx.moveTo(trap.outerChord[0].x, trap.outerChord[0].y);
          ctx.lineTo(trap.outerChord[1].x, trap.outerChord[1].y);
          ctx.strokeStyle = highlightRgba;
          ctx.lineWidth = 3.0;
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }
      });
    });
  } else {
    const polyPts = computeRadarPolygonPoints(cx, cy, maxR, scores, abilities);
    const accentHex = isDark ? '#58B8AC' : '#2F504C';

    ctx.save();
    tracePolygon(ctx, polyPts);
    const polyGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    polyGrad.addColorStop(
      0,
      oklchToRgba(hexToOklch(theme.awarenessColor), isDark ? 0.22 : 0.18),
    );
    polyGrad.addColorStop(
      0.65,
      oklchToRgba(hexToOklch(theme.athleticismColor), isDark ? 0.36 : 0.30),
    );
    polyGrad.addColorStop(
      1,
      oklchToRgba(hexToOklch(theme.techniqueColor), isDark ? 0.50 : 0.42),
    );
    ctx.fillStyle = polyGrad;
    ctx.fill();

    if (isDark) {
      ctx.shadowColor = 'rgba(88, 184, 172, 0.55)';
      ctx.shadowBlur = 14;
    }
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();

    polyPts.forEach((pt, idx) => {
      const ability = abilities[idx];
      if (!ability) {
        return;
      }
      const baseHex = getThemeCategoryHex(theme, ability.category);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, 6.5, 0, Math.PI * 2);
      ctx.fillStyle = baseHex;
      ctx.fill();
      ctx.strokeStyle = isDark ? '#0D1628' : '#F8F6F1';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    });
  }

  // 5. 海报模式高分花瓣（>= 5.0）在 0.68 * R 处绘制半透明内嵌评分
  if (showInnerHighScores && styleMode === 'stepped') {
    abilities.forEach((ability, idx) => {
      const score = normalizeSingleScore(scores[ability.id]);
      const anchor = labelAnchors[idx];
      if (score < 5.0 || !anchor) {
        return;
      }

      const text = score.toFixed(1);
      ctx.save();
      ctx.font = `700 18px ${FONT_MONO}`;
      const pillW = 48;
      const pillH = 24;
      traceRoundedRect(
        ctx,
        anchor.innerBadgePoint.x - pillW / 2,
        anchor.innerBadgePoint.y - pillH / 2,
        pillW,
        pillH,
        8,
      );
      ctx.fillStyle = isDark
        ? 'rgba(11, 14, 20, 0.62)'
        : 'rgba(248, 246, 241, 0.78)';
      ctx.fill();
      ctx.fillStyle = isDark ? '#EDF1F7' : '#17181A';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, anchor.innerBadgePoint.x, anchor.innerBadgePoint.y + 1);
      ctx.restore();
    });
  }

  // 6. 外圈 1.16 * R 处无遮挡绘制 12 项能力名称与等宽分值
  abilities.forEach((ability, idx) => {
    const anchor = labelAnchors[idx];
    if (!anchor) {
      return;
    }
    const score = normalizeSingleScore(scores[ability.id]);
    const isMicro = microSet.has(ability.id);
    const rawName = language === 'zh' ? ability.nameZh : ability.nameEn;
    const displayName = isMicro
      ? anchor.textAnchor === 'end'
        ? `${rawName} ◆`
        : `◆ ${rawName}`
      : rawName;

    const canvasAlign: CanvasTextAlign =
      anchor.textAnchor === 'start'
        ? 'left'
        : anchor.textAnchor === 'end'
          ? 'right'
          : 'center';

    let nameY = anchor.y - 11;
    let scoreY = anchor.y + 13;
    if (anchor.verticalAlign === 'bottom') {
      nameY = anchor.y - 26;
      scoreY = anchor.y - 2;
    } else if (anchor.verticalAlign === 'top') {
      nameY = anchor.y + 4;
      scoreY = anchor.y + 28;
    }

    ctx.save();
    ctx.textAlign = canvasAlign;
    ctx.textBaseline = 'middle';

    ctx.font = `${isMicro ? 700 : 600} ${language === 'en' ? 19 : 22}px ${FONT_SANS}`;
    ctx.fillStyle = isMicro
      ? isDark
        ? '#58B8AC'
        : '#2F504C'
      : isDark
        ? '#EDF1F7'
        : '#17181A';
    ctx.fillText(displayName, anchor.x, nameY);

    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillStyle = isDark ? '#93A0B8' : '#5A5E66';
    ctx.fillText(score.toFixed(1), anchor.x, scoreY);
    ctx.restore();
  });

  // 7. 中心轴点印记
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = isDark ? '#182030' : '#F0EDE6';
  ctx.fill();
  ctx.strokeStyle = isDark ? '#58B8AC' : '#2F504C';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

/** 生成 Layer 1 雷达图离屏缓存的确定性指纹键 */
function buildWheelLayerCacheKey(params: CanvasWheelDrawParams): string {
  const scoreList = params.abilities
    .map((ab) => normalizeSingleScore(params.scores[ab.id]))
    .join(',');
  const compList = params.comparisonScores
    ? params.abilities
        .map((ab) => normalizeSingleScore(params.comparisonScores![ab.id]))
        .join(',')
    : 'none';
  const focusKey = (params.microFocusIds ?? []).join(',');
  const themeKey = `${params.theme.athleticismColor}|${params.theme.awarenessColor}|${params.theme.techniqueColor}|${params.theme.mindColor}`;
  return `${params.maxR}|${params.styleMode}|${params.isDark ? 1 : 0}|${params.language}|${params.showInnerHighScores ? 1 : 0}|${themeKey}|${scoreList}|${compList}|${focusKey}`;
}

/**
 * Layer 1 飞盘之轮离屏合成：当仅修改昵称、背号、队名、判词或分制时命中缓存，
 * 仅执行 1 次 drawImage 即可合成整个 120 阶梯花瓣雷达图。
 */
function drawWheelWithCache(
  ctx: CanvasRenderingContext2D,
  params: CanvasWheelDrawParams,
): void {
  const cacheKey = buildWheelLayerCacheKey(params);
  const boxH = Math.ceil(params.maxR * 2.9);
  const halfH = Math.floor(boxH / 2);
  const drawY = Math.round(params.cy - halfH);

  const cached = wheelLayerCache.get(cacheKey);
  if (cached) {
    ctx.drawImage(cached, 0, drawY);
    return;
  }

  const offscreen = createOffscreenCanvas(SHARE_CARD_WIDTH, boxH);
  if (offscreen) {
    drawWheelOnCanvas(offscreen.ctx, {
      ...params,
      cy: halfH,
    });
    setBoundedMap(wheelLayerCache, cacheKey, offscreen.canvas, MAX_WHEEL_CACHE);
    ctx.drawImage(offscreen.canvas, 0, drawY);
    return;
  }

  // 无离屏画布环境（如 jsdom 桩测试）直接绘制到主画布
  drawWheelOnCanvas(ctx, params);
}

/** 格式化主评分与四维评分数值文本（兼容 sync-100、ovr-100 与 classic-10） */
function formatPrimaryRating(
  metrics: AssessmentMetrics,
  scale: ScoreScaleMode,
  language: LanguageCode = 'zh',
): { valueText: string; unitText: string; captionText: string } {
  if (scale === 'sync-100') {
    return {
      valueText: String(metrics.ovrScore),
      unitText: 'SYNC',
      captionText: language === 'zh' ? '理想契合' : 'SELF-SYNC',
    };
  }
  if (scale === 'ovr-100') {
    return {
      valueText: String(metrics.ovrScore),
      unitText: 'OVR',
      captionText: language === 'zh' ? '竞技总评' : 'OVERALL',
    };
  }
  return {
    valueText: metrics.averageScore.toFixed(1),
    unitText: 'AVG',
    captionText: language === 'zh' ? '平均得分' : 'AVERAGE',
  };
}

function formatPillarValue(
  metrics: AssessmentMetrics,
  category: AbilityCategory,
  code: PillarCode,
  scale: ScoreScaleMode,
): string {
  if (scale === 'ovr-100' || scale === 'sync-100') {
    return String(metrics.pillarRatings[code]);
  }
  return metrics.categoryScores[category].toFixed(1);
}

/**
 * 模板 1：暗夜竞技球员卡（Obsidian Pro）
 */
function renderObsidianProTemplate(
  ctx: CanvasRenderingContext2D,
  options: ShareCardRenderOptions,
  abilities: readonly AbilityDefinition[],
  metrics: AssessmentMetrics,
  avatarImg: HTMLImageElement | null,
): void {
  const language: LanguageCode = options.language ?? 'zh';
  const styleMode: RadarChartStyle = options.styleMode ?? 'stepped';
  const profile = options.playerProfile;
  const nickname =
    profile.nickname.trim() ||
    (language === 'zh' ? '飞盘玩家' : 'Ultimate Player');
  const teamText =
    profile.teamName.trim() ||
    (language === 'zh' ? '独立飞盘人' : 'Independent Club');
  const roleText = profile.role ? profile.role.toUpperCase() : 'ULTIMATE';
  const jersey = profile.jerseyNumber.trim();

  // 1. Layer 0 静态深海黑曜渐变背景 + 六边形蜂巢微网格 + 外围金属暗框
  drawCachedTemplateBackdrop(ctx, 'obsidian-pro');

  // 2. 顶部左区：圆形金属边头像 + 昵称 + 队名与角色胶囊
  const avatarX = 132;
  const avatarY = 142;
  drawCircularAvatar(
    ctx,
    avatarX,
    avatarY,
    56,
    avatarImg,
    nickname,
    true,
    '#58B8AC',
  );

  const infoX = 214;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 40px ${FONT_SANS}`;
  ctx.fillStyle = '#EDF1F7';
  ctx.fillText(nickname.slice(0, 14), infoX, 132);

  let curHeaderX = infoX;

  // 角色胶囊徽章
  ctx.font = `700 18px ${FONT_MONO}`;
  const roleBadgeW = Math.max(96, ctx.measureText(roleText).width + 28);
  traceRoundedRect(ctx, curHeaderX, 148, roleBadgeW, 32, 8);
  ctx.fillStyle = 'rgba(88, 184, 172, 0.16)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(88, 184, 172, 0.45)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#58B8AC';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(roleText, curHeaderX + roleBadgeW / 2, 165);
  curHeaderX += roleBadgeW + 12;

  // 可选篇章铭牌（CH.1 · 初心校准）
  if (options.chapterBadgeText?.trim()) {
    const chapterText = options.chapterBadgeText.trim();
    ctx.font = `600 15px ${FONT_EDITORIAL}`;
    const chapterW = ctx.measureText(chapterText).width + 22;
    traceRoundedRect(ctx, curHeaderX, 148, chapterW, 32, 8);
    ctx.fillStyle = 'rgba(237, 241, 247, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(237, 241, 247, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#EDF1F7';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chapterText, curHeaderX + chapterW / 2, 165);
    curHeaderX += chapterW + 14;
  }

  // 队名与圆融度副标
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `500 20px ${FONT_SANS}`;
  ctx.fillStyle = '#93A0B8';
  const balLabel =
    language === 'zh'
      ? `圆融度 ${metrics.balanceScore}%`
      : `BAL ${metrics.balanceScore}%`;
  ctx.fillText(
    `${teamText.slice(0, 12)}  ·  ${balLabel}`,
    curHeaderX,
    165,
  );
  ctx.restore();

  // 3. 顶部右区：巨幅等宽竞技大字（#背号 + OVR/SYNC，或巨幅 OVR/SYNC）
  const primary = formatPrimaryRating(metrics, options.scoreScale, language);
  ctx.save();
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'right';

  if (jersey) {
    // 并列展示 #背号 与 主总评
    ctx.font = `700 84px ${FONT_MONO}`;
    ctx.fillStyle = '#EDF1F7';
    ctx.fillText(primary.valueText, SHARE_CARD_WIDTH - 76, 150);
    const ovrWidth = ctx.measureText(primary.valueText).width;

    if (options.scoreScale === 'sync-100') {
      ctx.font = `700 20px ${FONT_MONO}`;
      ctx.fillStyle = '#58B8AC';
      ctx.fillText('SYNC', SHARE_CARD_WIDTH - 78, 174);

      ctx.font = `600 12px ${FONT_SANS}`;
      ctx.fillStyle = '#93A0B8';
      ctx.fillText(primary.captionText, SHARE_CARD_WIDTH - 78, 192);
    } else {
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillStyle = '#58B8AC';
      ctx.fillText(primary.unitText, SHARE_CARD_WIDTH - 78, 182);
    }

    // 左侧背号分割线与 #背号
    const dividerX = SHARE_CARD_WIDTH - 76 - ovrWidth - 26;
    ctx.beginPath();
    ctx.moveTo(dividerX, 92);
    ctx.lineTo(dividerX, 192);
    ctx.strokeStyle = 'rgba(237, 241, 247, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.font = `600 46px ${FONT_MONO}`;
    ctx.fillStyle = 'rgba(237, 241, 247, 0.72)';
    ctx.fillText(`#${jersey.slice(0, 4)}`, dividerX - 22, 146);

    ctx.font = `600 17px ${FONT_MONO}`;
    ctx.fillStyle = '#5B677D';
    ctx.fillText('JERSEY', dividerX - 22, 178);
  } else {
    ctx.font = `700 94px ${FONT_MONO}`;
    ctx.fillStyle = '#EDF1F7';
    ctx.fillText(primary.valueText, SHARE_CARD_WIDTH - 76, 154);

    if (options.scoreScale === 'sync-100') {
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillStyle = '#58B8AC';
      ctx.fillText('SYNC', SHARE_CARD_WIDTH - 78, 178);

      ctx.font = `600 13px ${FONT_SANS}`;
      ctx.fillStyle = '#93A0B8';
      ctx.fillText(primary.captionText, SHARE_CARD_WIDTH - 78, 196);
    } else {
      ctx.font = `700 22px ${FONT_MONO}`;
      ctx.fillStyle = '#58B8AC';
      ctx.fillText(
        `${primary.unitText} RATING`,
        SHARE_CARD_WIDTH - 78,
        186,
      );
    }
  }
  ctx.restore();

  // 顶部分割细线
  ctx.beginPath();
  ctx.moveTo(72, 224);
  ctx.lineTo(SHARE_CARD_WIDTH - 72, 224);
  ctx.strokeStyle = 'rgba(237, 241, 247, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // 4. 中央正十二边形 10 阶飞盘之轮（优先命中 Layer 1 离屏雷达缓存）
  drawWheelWithCache(ctx, {
    cx: SHARE_CARD_WIDTH / 2,
    cy: 626,
    maxR: 256,
    scores: options.assessment.scores,
    comparisonScores: null,
    microFocusIds: options.assessment.microFocusIds,
    theme: options.theme,
    styleMode,
    isDark: true,
    language,
    abilities,
    showInnerHighScores: true,
  });

  // 5. 下方黑曜暗玻璃四维竞技数据舱（ATH | AWR | TEC | MNT）
  const podX = 72;
  const podY = 1024;
  const podW = SHARE_CARD_WIDTH - 144;
  const podH = 158;

  ctx.save();
  traceRoundedRect(ctx, podX, podY, podW, podH, 20);
  ctx.fillStyle = 'rgba(18, 25, 38, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(237, 241, 247, 0.12)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const colW = podW / 4;
  PILLAR_ITEMS.forEach((pillar, idx) => {
    const colLeft = podX + idx * colW;
    const colCenter = colLeft + colW / 2;
    const catColor = getThemeCategoryHex(options.theme, pillar.category);
    const valStr = formatPillarValue(
      metrics,
      pillar.category,
      pillar.code,
      options.scoreScale,
    );

    if (idx > 0) {
      ctx.beginPath();
      ctx.moveTo(colLeft, podY + 26);
      ctx.lineTo(colLeft, podY + podH - 26);
      ctx.strokeStyle = 'rgba(237, 241, 247, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // 顶部维度色彩短横标
    traceRoundedRect(ctx, colCenter - 22, podY + 20, 44, 4, 2);
    ctx.fillStyle = catColor;
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = `700 20px ${FONT_MONO}`;
    ctx.fillStyle = '#93A0B8';
    ctx.fillText(pillar.code, colCenter, podY + 52);

    ctx.font = `700 48px ${FONT_MONO}`;
    ctx.fillStyle = '#EDF1F7';
    ctx.fillText(valStr, colCenter, podY + 104);

    ctx.font = `500 18px ${FONT_SANS}`;
    ctx.fillStyle = '#5B677D';
    ctx.fillText(
      language === 'zh' ? pillar.nameZh : pillar.nameEn,
      colCenter,
      podY + 136,
    );
  });
  ctx.restore();

  // 6. 霞鹜文楷金句判词区
  const verdict = resolveVerdictQuote(options, language);
  ctx.save();
  ctx.font = `400 26px ${FONT_EDITORIAL}`;
  ctx.fillStyle = '#D7E0EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wrappedVerdict = wrapCanvasText(
    ctx,
    `“${verdict}”`,
    SHARE_CARD_WIDTH - 190,
    2,
  );
  wrappedVerdict.forEach((line, idx) => {
    const startY = wrappedVerdict.length === 1 ? 1252 : 1236;
    ctx.fillText(line, SHARE_CARD_WIDTH / 2, startY + idx * 36);
  });
  ctx.restore();

  // 7. 页脚品牌烙印与日期戳
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(72, 1326);
  ctx.lineTo(SHARE_CARD_WIDTH - 72, 1326);
  ctx.strokeStyle = 'rgba(237, 241, 247, 0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  drawDodecagonBrandEmblem(
    ctx,
    92,
    1366,
    16,
    'rgba(237, 241, 247, 0.55)',
    '#58B8AC',
  );

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 20px ${FONT_SANS}`;
  ctx.fillStyle = '#93A0B8';
  ctx.fillText(
    language === 'zh'
      ? 'Ultimate Wheel · 与理想中的自己对话'
      : 'Ultimate Wheel · Dialogue With Your Ideal Self',
    120,
    1366,
  );

  ctx.textAlign = 'right';
  ctx.font = `600 20px ${FONT_MONO}`;
  ctx.fillStyle = '#5B677D';
  const typeTag = options.assessment.type === 'deep' ? 'DEEP' : 'QUICK';
  ctx.fillText(
    `${typeTag} · ${formatPosterDate(options.assessment.createdAt)}`,
    SHARE_CARD_WIDTH - 72,
    1366,
  );
  ctx.restore();
}

/**
 * 模板 2：纸本典藏画报卡（Editorial Paper）
 */
function renderEditorialPaperTemplate(
  ctx: CanvasRenderingContext2D,
  options: ShareCardRenderOptions,
  abilities: readonly AbilityDefinition[],
  metrics: AssessmentMetrics,
  avatarImg: HTMLImageElement | null,
): void {
  const language: LanguageCode = options.language ?? 'zh';
  const styleMode: RadarChartStyle = options.styleMode ?? 'stepped';
  const profile = options.playerProfile;
  const nickname =
    profile.nickname.trim() ||
    (language === 'zh' ? '飞盘玩家' : 'Ultimate Player');
  const teamText =
    profile.teamName.trim() ||
    (language === 'zh' ? '个人评估档案' : 'Personal Archive');
  const roleText = profile.role ? profile.role.toUpperCase() : 'PLAYER';
  const jersey = profile.jerseyNumber.trim();

  // 1. Layer 0 宣纸暖白底色 + 批量水平织纹 + 双层典藏杂志画框
  drawCachedTemplateBackdrop(ctx, 'editorial-paper');

  // 2. 杂志刊头 Masthead（期号、日期、玩家署名与圆融度 Balance %）
  ctx.save();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `700 17px ${FONT_MONO}`;
  ctx.fillStyle = '#2F504C';
  ctx.fillText('ULTIMATE WHEEL  //  EDITORIAL EDITION', 82, 84);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#5A5E66';
  ctx.fillText(
    `DATE ${formatPosterDate(options.assessment.createdAt)}  ·  TOTAL ${metrics.totalScore.toFixed(1)}/120`,
    SHARE_CARD_WIDTH - 82,
    84,
  );

  // 刊头重墨横线
  ctx.beginPath();
  ctx.moveTo(82, 106);
  ctx.lineTo(SHARE_CARD_WIDTH - 82, 106);
  ctx.strokeStyle = '#17181A';
  ctx.lineWidth = 2.0;
  ctx.stroke();

  // 左侧头像与玩家署名区
  drawCircularAvatar(
    ctx,
    126,
    170,
    40,
    avatarImg,
    nickname,
    false,
    '#2F504C',
  );

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 38px ${FONT_SANS}`;
  ctx.fillStyle = '#17181A';
  const jerseyPrefix = jersey ? `#${jersey} ` : '';
  ctx.fillText(`${jerseyPrefix}${nickname}`.slice(0, 16), 186, 166);

  ctx.font = `500 20px ${FONT_SANS}`;
  ctx.fillStyle = '#5A5E66';
  const sublineText = `${teamText.slice(0, 14)}  ·  ${roleText}`;
  ctx.fillText(sublineText, 186, 198);

  // 可选篇章铭牌（CH.1 · 初心校准）
  if (options.chapterBadgeText?.trim()) {
    const chapterText = options.chapterBadgeText.trim();
    const sublineW = ctx.measureText(sublineText).width;
    const tagX = 186 + sublineW + 16;
    ctx.font = `600 14px ${FONT_EDITORIAL}`;
    const tagW = ctx.measureText(chapterText).width + 18;
    traceRoundedRect(ctx, tagX, 178, tagW, 26, 6);
    ctx.fillStyle = 'rgba(47, 80, 76, 0.08)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(47, 80, 76, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#2F504C';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chapterText, tagX + tagW / 2, 191);
  }

  // 右侧：主评分与圆融度 Balance % 双指标并置
  const primary = formatPrimaryRating(metrics, options.scoreScale, language);
  ctx.textAlign = 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 62px ${FONT_MONO}`;
  ctx.fillStyle = '#17181A';
  ctx.fillText(primary.valueText, SHARE_CARD_WIDTH - 246, 174);

  if (options.scoreScale === 'sync-100') {
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillStyle = '#2F504C';
    ctx.fillText('SYNC', SHARE_CARD_WIDTH - 248, 194);

    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.fillStyle = '#7C828D';
    ctx.fillText(primary.captionText, SHARE_CARD_WIDTH - 248, 208);
  } else {
    ctx.font = `700 17px ${FONT_MONO}`;
    ctx.fillStyle = '#8C919C';
    ctx.fillText(primary.unitText, SHARE_CARD_WIDTH - 248, 202);
  }

  // 竖向细隔线
  ctx.beginPath();
  ctx.moveTo(SHARE_CARD_WIDTH - 220, 128);
  ctx.lineTo(SHARE_CARD_WIDTH - 220, 208);
  ctx.strokeStyle = 'rgba(23, 24, 26, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.font = `700 54px ${FONT_MONO}`;
  ctx.fillStyle = '#2F504C';
  ctx.fillText(`${metrics.balanceScore}%`, SHARE_CARD_WIDTH - 82, 176);

  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillStyle = '#5A5E66';
  ctx.fillText(
    language === 'zh' ? '圆融度 BALANCE' : 'BALANCE INDEX',
    SHARE_CARD_WIDTH - 82,
    202,
  );

  ctx.beginPath();
  ctx.moveTo(82, 224);
  ctx.lineTo(SHARE_CARD_WIDTH - 82, 224);
  ctx.strokeStyle = 'rgba(23, 24, 26, 0.12)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  // 3. 中央浅色宣纸态 10 阶正十二边形飞盘之轮（优先命中 Layer 1 离屏缓存）
  drawWheelWithCache(ctx, {
    cx: SHARE_CARD_WIDTH / 2,
    cy: 616,
    maxR: 252,
    scores: options.assessment.scores,
    comparisonScores: null,
    microFocusIds: options.assessment.microFocusIds,
    theme: options.theme,
    styleMode,
    isDark: false,
    language,
    abilities,
    showInnerHighScores: false,
  });

  // 4. 四大维度极简双列水平刻度条（2×2 杂志图例排版）
  const gridTop = 1012;
  const colWidth = 430;
  const colGap = 56;
  const rowGap = 72;

  ctx.save();
  PILLAR_ITEMS.forEach((pillar, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const x = 82 + col * (colWidth + colGap);
    const y = gridTop + row * rowGap;
    const catHex = getThemeCategoryHex(options.theme, pillar.category);
    const ratio = clamp(metrics.categoryScores[pillar.category] / 10, 0, 1);
    const valStr = formatPillarValue(
      metrics,
      pillar.category,
      pillar.code,
      options.scoreScale,
    );

    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.font = `700 19px ${FONT_MONO}`;
    ctx.fillStyle = '#17181A';
    ctx.fillText(pillar.code, x, y + 20);

    ctx.font = `500 19px ${FONT_SANS}`;
    ctx.fillStyle = '#5A5E66';
    ctx.fillText(
      language === 'zh' ? pillar.nameZh : pillar.nameEn,
      x + 54,
      y + 20,
    );

    ctx.textAlign = 'right';
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillStyle = '#17181A';
    ctx.fillText(valStr, x + colWidth, y + 20);

    // 宣纸凹槽底轨 + 彩色刻度条
    traceRoundedRect(ctx, x, y + 32, colWidth, 10, 5);
    ctx.fillStyle = '#EAE5DC';
    ctx.fill();

    if (ratio > 0) {
      traceRoundedRect(
        ctx,
        x,
        y + 32,
        Math.max(12, colWidth * ratio),
        10,
        5,
      );
      ctx.fillStyle = catHex;
      ctx.fill();
    }
  });
  ctx.restore();

  // 5. 文楷手记签注区（左侧松烟青竖向边线 + 判词）
  const verdict = resolveVerdictQuote(options, language);
  const noteBoxY = 1178;
  ctx.save();
  traceRoundedRect(ctx, 82, noteBoxY, SHARE_CARD_WIDTH - 164, 118, 12);
  ctx.fillStyle = '#F0EDE6';
  ctx.fill();

  traceRoundedRect(ctx, 82, noteBoxY + 18, 5, 82, 2.5);
  ctx.fillStyle = '#2F504C';
  ctx.fill();

  ctx.font = `400 26px ${FONT_EDITORIAL}`;
  ctx.fillStyle = '#17181A';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const lines = wrapCanvasText(
    ctx,
    `“${verdict}”`,
    SHARE_CARD_WIDTH - 230,
    2,
  );
  lines.forEach((line, idx) => {
    const startY = lines.length === 1 ? noteBoxY + 59 : noteBoxY + 42;
    ctx.fillText(line, 110, startY + idx * 36);
  });
  ctx.restore();

  // 6. 典藏尾注 Colophon
  ctx.save();
  drawDodecagonBrandEmblem(
    ctx,
    98,
    1354,
    15,
    'rgba(23, 24, 26, 0.65)',
    '#2F504C',
  );
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.fillStyle = '#5A5E66';
  ctx.fillText(
    language === 'zh'
      ? 'Ultimate Wheel · 与理想中的自己对话'
      : 'Ultimate Wheel · Dialogue With Your Ideal Self',
    124,
    1354,
  );

  ctx.textAlign = 'right';
  ctx.font = `600 18px ${FONT_MONO}`;
  ctx.fillStyle = '#8C919C';
  ctx.fillText('um-wheel.off-beat.cn', SHARE_CARD_WIDTH - 82, 1354);
  ctx.restore();
}

/**
 * 模板 3：时光叠影成长卡（Growth Overlay）
 */
function renderGrowthOverlayTemplate(
  ctx: CanvasRenderingContext2D,
  options: ShareCardRenderOptions,
  abilities: readonly AbilityDefinition[],
  currentMetrics: AssessmentMetrics,
): void {
  const language: LanguageCode = options.language ?? 'zh';
  const styleMode: RadarChartStyle = options.styleMode ?? 'stepped';
  const baselineRecord = options.comparisonAssessment ?? null;
  const baselineScores = baselineRecord?.scores ?? {};
  const baselineMetrics = baselineRecord
    ? computeCardAssessmentMetrics(
        baselineScores,
        abilities,
        options.playerProfile.role,
      )
    : currentMetrics;

  const profile = options.playerProfile;
  const nickname =
    profile.nickname.trim() ||
    (language === 'zh' ? '飞盘玩家' : 'Ultimate Player');

  // 1. Layer 0 夜芒石板深蓝灰底色与外框
  drawCachedTemplateBackdrop(ctx, 'growth-overlay');

  // 2. 顶部跨度标题与净增减徽章区
  const currentDateStr = formatPosterDate(options.assessment.createdAt);
  const baseDateStr = baselineRecord
    ? formatPosterDate(baselineRecord.createdAt)
    : currentDateStr;
  const spanLabel = baselineRecord
    ? `${baseDateStr}  →  ${currentDateStr}`
    : currentDateStr;

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 18px ${FONT_MONO}`;
  ctx.fillStyle = '#58B8AC';
  ctx.fillText('GROWTH OVERLAY  ·  TIMELINE COMPARISON', 76, 94);

  ctx.font = `700 38px ${FONT_SANS}`;
  ctx.fillStyle = '#EDF1F7';
  const titleSuffix =
    language === 'zh' ? '的成长轨迹' : ' · Growth Snapshot';
  ctx.fillText(`${nickname.slice(0, 12)}${titleSuffix}`, 76, 146);

  // 日期跨度胶囊
  ctx.font = `600 19px ${FONT_MONO}`;
  const spanW = ctx.measureText(spanLabel).width + 34;
  traceRoundedRect(ctx, 76, 166, spanW, 34, 10);
  ctx.fillStyle = 'rgba(24, 32, 48, 0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(237, 241, 247, 0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = '#93A0B8';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spanLabel, 76 + spanW / 2, 183);

  // 可选篇章铭牌（CH.1 · 初心校准）
  if (options.chapterBadgeText?.trim()) {
    const chapterText = options.chapterBadgeText.trim();
    ctx.font = `600 15px ${FONT_EDITORIAL}`;
    const chapterW = ctx.measureText(chapterText).width + 24;
    const chapX = 76 + spanW + 12;
    traceRoundedRect(ctx, chapX, 166, chapterW, 34, 10);
    ctx.fillStyle = 'rgba(88, 184, 172, 0.14)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(88, 184, 172, 0.4)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#58B8AC';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(chapterText, chapX + chapterW / 2, 183);
  }

  // 右侧双净增减指标卡（OVR/SYNC/AVG Delta + Balance % Delta）
  const is100Scale =
    options.scoreScale === 'ovr-100' || options.scoreScale === 'sync-100';
  const primaryDelta = is100Scale
    ? currentMetrics.ovrScore - baselineMetrics.ovrScore
    : Number(
        (currentMetrics.averageScore - baselineMetrics.averageScore).toFixed(1),
      );
  const balanceDelta =
    currentMetrics.balanceScore - baselineMetrics.balanceScore;

  const drawDeltaBadge = (
    rightX: number,
    label: string,
    subLabel: string | null,
    mainValue: string,
    deltaVal: number,
    suffix = '',
  ) => {
    const cardW = 196;
    const cardH = 114;
    const leftX = rightX - cardW;
    traceRoundedRect(ctx, leftX, 86, cardW, cardH, 16);
    ctx.fillStyle = 'rgba(18, 25, 38, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(237, 241, 247, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    if (subLabel) {
      ctx.font = `700 15px ${FONT_MONO}`;
      ctx.fillStyle = '#58B8AC';
      ctx.fillText(label, leftX + cardW / 2, 108);

      ctx.font = `600 11px ${FONT_SANS}`;
      ctx.fillStyle = '#93A0B8';
      ctx.fillText(subLabel, leftX + cardW / 2, 122);
    } else {
      ctx.font = `600 16px ${FONT_MONO}`;
      ctx.fillStyle = '#93A0B8';
      ctx.fillText(label, leftX + cardW / 2, 114);
    }

    ctx.font = `700 40px ${FONT_MONO}`;
    ctx.fillStyle = '#EDF1F7';
    ctx.fillText(mainValue, leftX + cardW / 2, 158);

    const sign = deltaVal > 0 ? '+' : '';
    const deltaText = `${sign}${deltaVal}${suffix}`;
    ctx.font = `700 18px ${FONT_MONO}`;
    ctx.fillStyle =
      deltaVal > 0 ? '#4CC39A' : deltaVal < 0 ? '#E07A68' : '#93A0B8';
    ctx.fillText(deltaText, leftX + cardW / 2, 186);
  };

  const primaryFormatted = formatPrimaryRating(
    currentMetrics,
    options.scoreScale,
    language,
  );
  drawDeltaBadge(
    SHARE_CARD_WIDTH - 76,
    language === 'zh' ? '圆融度 BAL' : 'BALANCE',
    null,
    `${currentMetrics.balanceScore}%`,
    balanceDelta,
    '%',
  );
  drawDeltaBadge(
    SHARE_CARD_WIDTH - 288,
    primaryFormatted.unitText,
    options.scoreScale === 'sync-100' ? primaryFormatted.captionText : null,
    primaryFormatted.valueText,
    primaryDelta,
  );
  ctx.restore();

  // 图例说明条
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `500 18px ${FONT_SANS}`;
  ctx.fillStyle = '#93A0B8';
  ctx.fillText(
    language === 'zh'
      ? '┄┄  虚线轮廓：历史基线      ■  彩色阶梯：当前评估'
      : '┄┄  Dashed: Baseline      ■  Stepped Color: Current',
    SHARE_CARD_WIDTH / 2,
    244,
  );
  ctx.restore();

  // 3. 中央双轮叠影对比图（优先命中 Layer 1 离屏缓存）
  drawWheelWithCache(ctx, {
    cx: SHARE_CARD_WIDTH / 2,
    cy: 616,
    maxR: 246,
    scores: options.assessment.scores,
    comparisonScores: baselineRecord ? baselineScores : null,
    microFocusIds: options.assessment.microFocusIds,
    theme: options.theme,
    styleMode,
    isDark: true,
    language,
    abilities,
    showInnerHighScores: false,
  });

  // 4. 进步最显著 Top 3 能力高光卡片区
  const abilityDeltas = abilities
    .map((ability) => {
      const curr = normalizeSingleScore(options.assessment.scores[ability.id]);
      const prev = baselineRecord
        ? normalizeSingleScore(baselineScores[ability.id])
        : curr;
      return {
        ability,
        curr,
        prev,
        delta: Number((curr - prev).toFixed(1)),
      };
    })
    .sort((a, b) => {
      if (b.delta !== a.delta) {
        return b.delta - a.delta;
      }
      return b.curr - a.curr;
    })
    .slice(0, 3);

  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `700 20px ${FONT_SANS}`;
  ctx.fillStyle = '#EDF1F7';
  ctx.fillText(
    language === 'zh'
      ? '本期高光演进 · TOP 3 HIGHLIGHTS'
      : 'TOP 3 GROWTH HIGHLIGHTS',
    76,
    1014,
  );

  const cardGap = 22;
  const totalW = SHARE_CARD_WIDTH - 152;
  const itemW = (totalW - cardGap * 2) / 3;
  const itemY = 1034;
  const itemH = 162;

  abilityDeltas.forEach((entry, idx) => {
    const x = 76 + idx * (itemW + cardGap);
    const catHex = getThemeCategoryHex(options.theme, entry.ability.category);

    traceRoundedRect(ctx, x, itemY, itemW, itemH, 18);
    ctx.fillStyle = 'rgba(18, 25, 38, 0.90)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(237, 241, 247, 0.11)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 维度小标
    ctx.textAlign = 'left';
    ctx.font = `700 16px ${FONT_MONO}`;
    ctx.fillStyle = catHex;
    ctx.fillText(entry.ability.pillar, x + 22, itemY + 34);

    // 增幅胶囊
    const sign = entry.delta > 0 ? '+' : '';
    const deltaStr = `${sign}${entry.delta.toFixed(1)}`;
    ctx.textAlign = 'right';
    ctx.font = `700 22px ${FONT_MONO}`;
    ctx.fillStyle =
      entry.delta > 0 ? '#4CC39A' : entry.delta < 0 ? '#E07A68' : '#93A0B8';
    ctx.fillText(deltaStr, x + itemW - 22, itemY + 36);

    // 能力名
    ctx.textAlign = 'left';
    ctx.font = `700 26px ${FONT_SANS}`;
    ctx.fillStyle = '#EDF1F7';
    const nameStr =
      language === 'zh' ? entry.ability.nameZh : entry.ability.nameEn;
    ctx.fillText(nameStr.slice(0, 14), x + 22, itemY + 80);

    // 前后分值演进
    ctx.font = `600 21px ${FONT_MONO}`;
    ctx.fillStyle = '#93A0B8';
    ctx.fillText(
      `${entry.prev.toFixed(1)}  →  ${entry.curr.toFixed(1)}`,
      x + 22,
      itemY + 118,
    );

    // 底部进度对比细条
    const barW = itemW - 44;
    traceRoundedRect(ctx, x + 22, itemY + 134, barW, 8, 4);
    ctx.fillStyle = 'rgba(237, 241, 247, 0.10)';
    ctx.fill();

    if (entry.curr > 0) {
      traceRoundedRect(
        ctx,
        x + 22,
        itemY + 134,
        Math.max(8, barW * clamp(entry.curr / 10, 0, 1)),
        8,
        4,
      );
      ctx.fillStyle = catHex;
      ctx.fill();
    }
  });
  ctx.restore();

  // 5. 文楷判词与页脚
  const verdict = resolveVerdictQuote(options, language);
  ctx.save();
  ctx.font = `400 25px ${FONT_EDITORIAL}`;
  ctx.fillStyle = '#D7E0EE';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = wrapCanvasText(
    ctx,
    `“${verdict}”`,
    SHARE_CARD_WIDTH - 190,
    2,
  );
  lines.forEach((line, idx) => {
    const startY = lines.length === 1 ? 1264 : 1248;
    ctx.fillText(line, SHARE_CARD_WIDTH / 2, startY + idx * 34);
  });

  drawDodecagonBrandEmblem(
    ctx,
    92,
    1362,
    15,
    'rgba(237, 241, 247, 0.55)',
    '#58B8AC',
  );
  ctx.textAlign = 'left';
  ctx.font = `600 19px ${FONT_SANS}`;
  ctx.fillStyle = '#93A0B8';
  ctx.fillText(
    language === 'zh'
      ? 'Ultimate Wheel · 与理想中的自己对话'
      : 'Ultimate Wheel · Dialogue With Your Ideal Self',
    118,
    1362,
  );

  ctx.textAlign = 'right';
  ctx.font = `600 19px ${FONT_MONO}`;
  ctx.fillStyle = '#5B677D';
  ctx.fillText('um-wheel.off-beat.cn', SHARE_CARD_WIDTH - 76, 1362);
  ctx.restore();
}

/**
 * 将指定模板与评估数据完整渲染至目标 HTMLCanvasElement（固定 1080 × 1440 分辨率）
 */
export async function renderShareCardToCanvas(
  canvas: HTMLCanvasElement,
  options: ShareCardRenderOptions,
): Promise<void> {
  // 仅在物理尺寸不一致时重新分配画布缓冲区，避免每次预览重绘触发 6.22 MB GPU 纹理重建
  if (canvas.width !== SHARE_CARD_WIDTH) {
    canvas.width = SHARE_CARD_WIDTH;
  }
  if (canvas.height !== SHARE_CARD_HEIGHT) {
    canvas.height = SHARE_CARD_HEIGHT;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('当前浏览器环境不支持 HTML5 Canvas 2D 渲染上下文');
  }

  const language: LanguageCode = options.language ?? 'zh';
  const verdictSample = resolveVerdictQuote(options, language);
  const chapterSample = options.chapterBadgeText?.trim() ?? '';
  const editorialSampleText = `“${verdictSample}”${chapterSample}`;

  await waitForFontsReady(editorialSampleText);
  const avatarImg = await loadOptionalImage(options.playerProfile.avatarDataUrl);

  const abilities =
    options.abilities && options.abilities.length === 12
      ? options.abilities
      : DEFAULT_WHEEL_ABILITIES;
  const metrics = computeCardAssessmentMetrics(
    options.assessment.scores,
    abilities,
    options.playerProfile.role,
  );

  ctx.clearRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  switch (options.template) {
    case 'editorial-paper':
      renderEditorialPaperTemplate(ctx, options, abilities, metrics, avatarImg);
      break;
    case 'growth-overlay':
      renderGrowthOverlayTemplate(ctx, options, abilities, metrics);
      break;
    case 'obsidian-pro':
    default:
      renderObsidianProTemplate(ctx, options, abilities, metrics, avatarImg);
      break;
  }
}

/** 将 DataURL 解码为 Blob 的后备方案（兼容部分不支持 toBlob 的 WebView 环境） */
function dataUrlToBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(',');
  const header = parts[0] ?? '';
  const base64 = parts[1] ?? '';
  const mimeMatch = /data:([^;]+);base64/.exec(header);
  const mime = mimeMatch?.[1] ?? 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

/**
 * 离屏渲染并导出 1080 × 1440 超清 PNG Blob
 * 若调用方传入已渲染最新画面的 sourceCanvas，则直接编码导出，跳过重复 1080×1440 重绘
 */
export async function exportShareCardBlob(
  options: ShareCardRenderOptions,
  sourceCanvas?: HTMLCanvasElement | null,
): Promise<Blob> {
  let canvas: HTMLCanvasElement;
  if (
    sourceCanvas &&
    sourceCanvas.width === SHARE_CARD_WIDTH &&
    sourceCanvas.height === SHARE_CARD_HEIGHT
  ) {
    canvas = sourceCanvas;
  } else {
    if (typeof document === 'undefined') {
      throw new Error('需要在浏览器 DOM 环境中导出海报图片');
    }
    canvas = document.createElement('canvas');
    await renderShareCardToCanvas(canvas, options);
  }

  return new Promise<Blob>((resolve, reject) => {
    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
            return;
          }
          try {
            resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
          } catch (err) {
            reject(
              err instanceof Error ? err : new Error('导出球员卡 PNG 失败'),
            );
          }
        },
        'image/png',
        1.0,
      );
      return;
    }

    try {
      resolve(dataUrlToBlob(canvas.toDataURL('image/png')));
    } catch (err) {
      reject(err instanceof Error ? err : new Error('导出球员卡 PNG 失败'));
    }
  });
}

/** 生成规范化默认导出文件名 */
function buildDefaultCardFilename(options: ShareCardRenderOptions): string {
  const datePart = formatPosterDate(options.assessment.createdAt).replace(
    /\./g,
    '-',
  );
  const rawNick = options.playerProfile.nickname
    .trim()
    .replace(/[\\/:*?"<>|\s]+/g, '-');
  const nickPart = rawNick ? `-${rawNick}` : '';
  return `ultimate-wheel-${options.template}${nickPart}-${datePart}.png`;
}

/**
 * 一键渲染并触发浏览器下载 1080 × 1440 超清 PNG 球员卡（支持复用已渲染预览画布零重绘直出）
 */
export async function downloadShareCardPng(
  options: ShareCardRenderOptions,
  filename?: string,
  sourceCanvas?: HTMLCanvasElement | null,
): Promise<void> {
  const blob = await exportShareCardBlob(options, sourceCanvas);
  const resolvedName = filename?.trim() || buildDefaultCardFilename(options);
  const objectUrl = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = resolvedName;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 1000);
  }
}

/**
 * 调用系统级 Web Share API 分享球员卡 PNG 文件（支持复用已渲染预览画布零重绘直出）
 * 返回 true 表示分享成功完成，返回 false 表示当前环境不支持文件级系统分享或用户主动取消
 */
export async function shareCardViaSystem(
  options: ShareCardRenderOptions,
  sourceCanvas?: HTMLCanvasElement | null,
): Promise<boolean> {
  if (
    typeof navigator === 'undefined' ||
    typeof navigator.share !== 'function' ||
    typeof File === 'undefined'
  ) {
    return false;
  }

  const blob = await exportShareCardBlob(options, sourceCanvas);
  const filename = buildDefaultCardFilename(options);
  const file = new File([blob], filename, { type: 'image/png' });

  if (
    typeof navigator.canShare === 'function' &&
    !navigator.canShare({ files: [file] })
  ) {
    return false;
  }

  try {
    const language = options.language ?? 'zh';
    await navigator.share({
      files: [file],
      title:
        language === 'zh'
          ? 'Ultimate Wheel · 飞盘选手能力卡'
          : 'Ultimate Wheel · Player Card',
      text: resolveVerdictQuote(options, language),
    });
    return true;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return false;
    }
    return false;
  }
}
