import type {
  AbilityDefinition,
  PetalTrapezoid,
  Point2D,
  WheelLabelAnchor,
} from '../types/domain';

/**
 * Ultimate Wheel v2 正十二边形蛛网与 10 阶等腰梯形花瓣几何引擎
 * 核心几何铁律：所有同心刻度与花瓣内外边缘均为严格的正十二边形直线弦，绝不使用圆弧。
 */

/** 花瓣扇区微缝内缩参数 */
export interface PetalInsetOptions {
  /** 相邻扇区左右边界法向内缩像素（默认 0.8px，形成约 1.6px 呼吸微缝） */
  normalInset?: number;
  /** 相邻同心阶梯之间径向（弦法向）内缩像素（默认 0.6px，形成清晰阶梯刻痕） */
  radialInset?: number;
}

/** 单层同心正十二边形网格环几何数据 */
export interface DodecagonRingGeometry {
  /** 层级序号 1..10 */
  step: number;
  /** 顶点外接圆半径 r_k = R * k / 10 */
  radius: number;
  /** 顺时针 12 个顶点坐标（对应各扇区左边界射线角 alpha_i） */
  points: Point2D[];
  /** 可直接赋给 SVG <polygon points="..." /> 的坐标串 */
  svgPoints: string;
}

/** 扇区角度弧度常量：半扇区张角 15° */
const HALF_SECTOR_DEG = 15;
const HALF_SECTOR_RAD = (HALF_SECTOR_DEG * Math.PI) / 180;
const COS_15 = Math.cos(HALF_SECTOR_RAD);
const SIN_15 = Math.sin(HALF_SECTOR_RAD);
const TAN_15 = Math.tan(HALF_SECTOR_RAD);

/**
 * 内置标准顺时针 12 项极限飞盘核心能力定义（Spec §4.1 自包含兜底常量）
 * 12 点钟方向起顺时针编号 0..11，支持组件与海报渲染器零外部常量依赖独立运行
 */
export const DEFAULT_WHEEL_ABILITIES: readonly AbilityDefinition[] = [
  {
    id: 'running_jumping',
    order: 0,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '跑跳',
    nameEn: 'Running & Jumping',
    descZh: '直线冲刺速度、爆发力与高空争盘弹跳表现',
    descEn: 'Sprint speed, explosive acceleration, and vertical leap in aerial contests',
  },
  {
    id: 'agility',
    order: 1,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '灵敏',
    nameEn: 'Agility',
    descZh: '急停变向、步频切换与身体重心控制能力',
    descEn: 'Sharp cuts, rapid footwork transitions, and center-of-gravity control',
  },
  {
    id: 'endurance',
    order: 2,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '体力',
    nameEn: 'Endurance',
    descZh: '多回合高强度跑动与锦标赛末段体能维持',
    descEn: 'Sustained high-intensity points and late-tournament stamina retention',
  },
  {
    id: 'spatial_awareness',
    order: 3,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '空间感',
    nameEn: 'Spatial Awareness',
    descZh: '对有效空当、跑位走廊与攻防阵型空间的感知',
    descEn: 'Reading open lanes, cutting spaces, and offensive/defensive spacing',
  },
  {
    id: 'timing',
    order: 4,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '时机感',
    nameEn: 'Timing',
    descZh: '启动切入、出手衔接与协防补位的节奏拿捏',
    descEn: 'Initiating cuts, release synchronization, and help-defense timing',
  },
  {
    id: 'game_iq',
    order: 5,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '明智',
    nameEn: 'Game IQ',
    descZh: '战术理解、风险权衡与场上最优决策选择',
    descEn: 'Tactical comprehension, risk-reward judgment, and smart decision making',
  },
  {
    id: 'throwing',
    order: 6,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '传盘',
    nameEn: 'Throwing',
    descZh: '正反手出盘稳定性、破防角度与中远距离控制',
    descEn: 'Forehand/backhand consistency, break-mark angles, and huck precision',
  },
  {
    id: 'catching',
    order: 7,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '接盘/读盘',
    nameEn: 'Catching/Reading',
    descZh: '飞行轨迹预判、风向读盘与对抗下稳健接盘',
    descEn: 'Disc flight trajectory reading, wind judgment, and contested catching',
  },
  {
    id: 'marking',
    order: 8,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '盯防',
    nameEn: 'Marking',
    descZh: '封锁持盘手出盘线路、脚步响应与合法施压',
    descEn: 'Force discipline on the thrower, footwork reactivity, and active pressure',
  },
  {
    id: 'defending',
    order: 9,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '跟防',
    nameEn: 'Defending',
    descZh: '一对一紧逼选位、路线封堵与安全断盘能力',
    descEn: 'Downfield positioning, lane denial, and clean defensive bids',
  },
  {
    id: 'teamwork',
    order: 10,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '团队',
    nameEn: 'Teamwork',
    descZh: '场上呼应沟通、无球奉献与彼此信任联结',
    descEn: 'On-field communication, selfless clearing, and mutual team trust',
  },
  {
    id: 'mentality',
    order: 11,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '心态',
    nameEn: 'Mentality',
    descZh: '逆境与失误后的情绪自洽、专注度与飞盘精神',
    descEn: 'Composure after turnovers, clutch focus, and Spirit of the Game',
  },
] as const;

/** 数值区间钳制辅助函数 */
function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.min(Math.max(value, min), max);
}

/** 角度转弧度 */
export function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/** 将二维点集格式化为高可读性的 SVG points 属性字符串 */
export function pointsToSvgString(points: readonly Point2D[]): string {
  return points
    .map((pt) => `${ Number(pt.x.toFixed(3)) },${ Number(pt.y.toFixed(3)) }`)
    .join(' ');
}

/**
 * 获取第 i 个扇区（0..11）的角度参数：
 * - centerDeg: 扇区中心角 theta_i = -90 + i * 30（第 0 项为正上方 12 点钟 -90°）
 * - leftDeg: 左边界射线角 alpha_i = theta_i - 15
 * - rightDeg: 右边界射线角 beta_i = theta_i + 15
 */
export function getSectorAngles(sectorIndex: number): {
  centerDeg: number;
  leftDeg: number;
  rightDeg: number;
} {
  const normalizedIndex = ((Math.trunc(sectorIndex) % 12) + 12) % 12;
  const centerDeg = -90 + normalizedIndex * 30;
  return {
    centerDeg,
    leftDeg: centerDeg - HALF_SECTOR_DEG,
    rightDeg: centerDeg + HALF_SECTOR_DEG,
  };
}

/**
 * 计算某一能力在其所属维度内的同辈序号与总数（供 OKLCH 同维度色相微调使用）
 */
export function getAbilitySiblingPosition(
  abilities: readonly AbilityDefinition[],
  target: AbilityDefinition,
): { siblingIndex: number; siblingTotal: number } {
  const siblings = abilities.filter((item) => item.category === target.category);
  const idx = siblings.findIndex((item) => item.id === target.id);
  return {
    siblingIndex: idx >= 0 ? idx : 0,
    siblingTotal: Math.max(1, siblings.length),
  };
}

/**
 * 计算给定外接圆半径的正十二边形 12 个顶点坐标（顺时针，对应各扇区左射线 alpha_0..alpha_11）
 * 相邻顶点直线相连即构成 12 条直线弦组成的正十二边形。
 */
export function computeDodecagonRingPoints(
  cx: number,
  cy: number,
  radius: number,
): Point2D[] {
  const safeRadius = Math.max(0, radius);
  const points: Point2D[] = [];
  for (let i = 0; i < 12; i += 1) {
    const { leftDeg } = getSectorAngles(i);
    const rad = degToRad(leftDeg);
    points.push({
      x: cx + safeRadius * Math.cos(rad),
      y: cy + safeRadius * Math.sin(rad),
    });
  }
  return points;
}

/**
 * 一次性生成 K=10 层同心正十二边形蛛网环几何数据（r_k = maxR * k / 10）
 */
export function computeAllDodecagonRings(
  cx: number,
  cy: number,
  maxR: number,
  ringCount = 10,
): DodecagonRingGeometry[] {
  const rings: DodecagonRingGeometry[] = [];
  const total = Math.max(1, Math.trunc(ringCount));
  for (let step = 1; step <= total; step += 1) {
    const radius = (Math.max(0, maxR) * step) / total;
    const points = computeDodecagonRingPoints(cx, cy, radius);
    rings.push({
      step,
      radius,
      points,
      svgPoints: pointsToSvgString(points),
    });
  }
  return rings;
}

/**
 * 计算单个扇区用于交互悬停/点击命中的完整三角形楔形三顶点（支持 0 分空扇区精准点击）
 */
export function computeSectorWedgePoints(
  cx: number,
  cy: number,
  radius: number,
  sectorIndex: number,
): [Point2D, Point2D, Point2D] {
  const { leftDeg, rightDeg } = getSectorAngles(sectorIndex);
  const leftRad = degToRad(leftDeg);
  const rightRad = degToRad(rightDeg);
  const r = Math.max(0, radius);
  return [
    { x: cx, y: cy },
    { x: cx + r * Math.cos(leftRad), y: cy + r * Math.sin(leftRad) },
    { x: cx + r * Math.cos(rightRad), y: cy + r * Math.sin(rightRad) },
  ];
}

/**
 * 计算单个扇区在给定分值 [0, 10] 下的所有等腰梯形色阶几何数据
 *
 * 几何严谨性保证：
 * 1. 当 score <= 0 时返回空数组；
 * 2. 当 score > 0 时拆解为 m = Math.floor(score) 个完整阶（1..m），
 *    若 score - m >= 0.5 则额外生成第 m+1 个半高阶（停在 (m + 0.5)/10 * maxR）；
 * 3. 左右腰严格落在沿左右边界射线法向内缩 normalInset（默认 0.8px）的直线上；
 * 4. 外底边严格共线于对应层级的正十二边形直线弦，内底边严格平行于该直线弦并向内留出 radialInset（默认 0.6px）阶梯刻痕，
 *    四顶点精确构成对称等腰梯形（绝非圆弧扇环）。
 */
export function computePetalTrapezoids(
  cx: number,
  cy: number,
  maxR: number,
  sectorIndex: number,
  score: number,
  insets?: PetalInsetOptions,
): PetalTrapezoid[] {
  if (!Number.isFinite(score) || !Number.isFinite(maxR) || maxR <= 0) {
    return [];
  }

  const clampedScore = clamp(score, 0, 10);
  if (clampedScore <= 0) {
    return [];
  }

  const normalInset = Math.max(0, insets?.normalInset ?? 0.8);
  const radialInset = Math.max(0, insets?.radialInset ?? 0.6);

  // 拆解完整阶数 m 与可选的 0.5 半高阶
  const fullSteps = Math.floor(clampedScore + 1e-6);
  const hasHalfStep = fullSteps < 10 && clampedScore - fullSteps >= 0.5 - 1e-6;

  const { centerDeg } = getSectorAngles(sectorIndex);
  const centerRad = degToRad(centerDeg);

  // u 为扇区中心向外单位向量，v 为平行于十二边形直线弦（由左向右）的单位切向向量
  const ux = Math.cos(centerRad);
  const uy = Math.sin(centerRad);
  const vx = -uy;
  const vy = ux;

  const stepSpecs: Array<{
    step: number;
    isHalf: boolean;
    innerLevel: number;
    outerLevel: number;
  }> = [];

  for (let k = 1; k <= fullSteps; k += 1) {
    stepSpecs.push({
      step: k,
      isHalf: false,
      innerLevel: k - 1,
      outerLevel: k,
    });
  }

  if (hasHalfStep) {
    stepSpecs.push({
      step: fullSteps + 1,
      isHalf: true,
      innerLevel: fullSteps,
      outerLevel: fullSteps + 0.5,
    });
  }

  const trapezoids: PetalTrapezoid[] = [];

  for (const spec of stepSpecs) {
    const rOuter = (maxR * spec.outerLevel) / 10;
    const rInner = (maxR * spec.innerLevel) / 10;

    // 正十二边形在顶点半径 r 处的直线弦心距（apothem）h = r * cos(15°)
    const hOuter = rOuter * COS_15;

    // 对极小缩略轮做防翻转保护，确保法向内缩交点不超过当前阶外弦高度
    const maxSafeNormalInset = Math.max(0, (hOuter - 0.4) * SIN_15);
    const effectiveNormalInset = Math.min(normalInset, maxSafeNormalInset);
    const apexApothem =
      effectiveNormalInset > 0 ? effectiveNormalInset / SIN_15 : 0;

    const rawInnerApothem = rInner * COS_15 + radialInset;
    // 确保内底边不越过两侧内缩射线交点，且与外底边保持最小正厚度
    const minInnerApothem = apexApothem + (effectiveNormalInset > 0 ? 0.15 : 0);
    const hInner = Math.min(
      Math.max(rawInnerApothem, minInnerApothem),
      Math.max(minInnerApothem, hOuter - 0.25),
    );

    // 在弦心距 h 处，左/右法向内缩射线在弦方向 v 上的对称半宽：
    // halfWidth(h) = h * tan(15°) - d_n / cos(15°)
    const normalOffsetAlongChord = effectiveNormalInset / COS_15;
    const innerHalfWidth = Math.max(0, hInner * TAN_15 - normalOffsetAlongChord);
    const outerHalfWidth = Math.max(0, hOuter * TAN_15 - normalOffsetAlongChord);

    const innerCenterX = cx + hInner * ux;
    const innerCenterY = cy + hInner * uy;
    const outerCenterX = cx + hOuter * ux;
    const outerCenterY = cy + hOuter * uy;

    const innerLeft: Point2D = {
      x: innerCenterX - innerHalfWidth * vx,
      y: innerCenterY - innerHalfWidth * vy,
    };
    const outerLeft: Point2D = {
      x: outerCenterX - outerHalfWidth * vx,
      y: outerCenterY - outerHalfWidth * vy,
    };
    const outerRight: Point2D = {
      x: outerCenterX + outerHalfWidth * vx,
      y: outerCenterY + outerHalfWidth * vy,
    };
    const innerRight: Point2D = {
      x: innerCenterX + innerHalfWidth * vx,
      y: innerCenterY + innerHalfWidth * vy,
    };

    const vertices: [Point2D, Point2D, Point2D, Point2D] = [
      innerLeft,
      outerLeft,
      outerRight,
      innerRight,
    ];

    trapezoids.push({
      step: spec.step,
      isHalf: spec.isHalf,
      vertices,
      svgPoints: pointsToSvgString(vertices),
      outerChord: [outerLeft, outerRight],
    });
  }

  return trapezoids;
}

/**
 * 计算经典多边形模式（styleMode === 'polygon'）与历史虚线对比轮的 12 个顶点坐标
 * 沿每个扇区中心角 theta_i 取半径 maxR * (s_i / 10)
 */
export function computeRadarPolygonPoints(
  cx: number,
  cy: number,
  maxR: number,
  scores: Record<string, number> | readonly number[],
  abilities: readonly AbilityDefinition[] = DEFAULT_WHEEL_ABILITIES,
): Point2D[] {
  const safeMaxR = Math.max(0, maxR);
  const points: Point2D[] = [];

  for (let i = 0; i < 12; i += 1) {
    let rawScore = 0;
    if (Array.isArray(scores)) {
      const val = scores[i];
      rawScore = typeof val === 'number' ? val : 0;
    } else {
      const ability = abilities[i] ?? DEFAULT_WHEEL_ABILITIES[i];
      const scoreMap = scores as Record<string, number>;
      const val = ability ? scoreMap[ability.id] : 0;
      rawScore = typeof val === 'number' ? val : 0;
    }

    const clampedScore = clamp(rawScore, 0, 10);
    const radius = (safeMaxR * clampedScore) / 10;
    const { centerDeg } = getSectorAngles(i);
    const rad = degToRad(centerDeg);

    points.push({
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    });
  }

  return points;
}

/**
 * 计算外圈 1.16 * R 无遮挡标签排版锚点以及 0.68 * R 海报高分内嵌徽章坐标
 * - 顶部 (i=0, -90°) 与底部 (i=6, 90°): textAnchor = 'middle'
 * - 右半圈 (i=1..5): textAnchor = 'start'
 * - 左半圈 (i=7..11): textAnchor = 'end'
 */
export function computeWheelLabelAnchors(
  cx: number,
  cy: number,
  maxR: number,
  outerRadiusFactor = 1.16,
  innerBadgeRadiusFactor = 0.68,
): WheelLabelAnchor[] {
  const safeMaxR = Math.max(0, maxR);
  const outerR = safeMaxR * outerRadiusFactor;
  const innerR = safeMaxR * innerBadgeRadiusFactor;
  const anchors: WheelLabelAnchor[] = [];

  for (let index = 0; index < 12; index += 1) {
    const { centerDeg } = getSectorAngles(index);
    const rad = degToRad(centerDeg);
    const cosVal = Math.cos(rad);
    const sinVal = Math.sin(rad);

    let textAnchor: 'start' | 'middle' | 'end';
    if (Math.abs(cosVal) < 1e-6) {
      textAnchor = 'middle';
    } else if (cosVal > 0) {
      textAnchor = 'start';
    } else {
      textAnchor = 'end';
    }

    let verticalAlign: 'top' | 'middle' | 'bottom';
    if (sinVal < -0.7) {
      verticalAlign = 'bottom';
    } else if (sinVal > 0.7) {
      verticalAlign = 'top';
    } else {
      verticalAlign = 'middle';
    }

    anchors.push({
      index,
      angleDeg: centerDeg,
      x: cx + outerR * cosVal,
      y: cy + outerR * sinVal,
      textAnchor,
      verticalAlign,
      innerBadgePoint: {
        x: cx + innerR * cosVal,
        y: cy + innerR * sinVal,
      },
    });
  }

  return anchors;
}
