import type {
  AbilityId,
  AssessmentMetrics,
  AssessmentRecord,
} from '../types/domain';
import { ABILITY_IDS } from '../types/domain';

/**
 * 将传入的分数钳制在 [0, 10] 范围且严格符合 0.5 步长
 * 若输入为非法数值、NaN 或 undefined 则回退为 0
 */
export function clampAbilityScore(val: unknown): number {
  if (typeof val !== 'number' || isNaN(val) || !isFinite(val)) {
    return 0;
  }
  const clamped = Math.min(10, Math.max(0, val));
  return Math.round(clamped * 2) / 2;
}

/**
 * 创建一份全量 12 项能力的初始分值映射表（默认每个维度赋 5.0 中值）
 */
export function createEmptyScores(initialValue = 5): Record<AbilityId, number> {
  const safeInit = clampAbilityScore(initialValue);
  const result: Partial<Record<AbilityId, number>> = {};
  for (const id of ABILITY_IDS) {
    result[id] = safeInit;
  }
  return result as Record<AbilityId, number>;
}

/**
 * 将任意外部原始打分字典规整化为合法的 12 项 AbilityId 映射表
 * 补齐可能缺失的键为 0，并严格执行 0.5 步长与 [0, 10] 范围钳制
 */
export function normalizeScores(raw?: Record<string, number>): Record<AbilityId, number> {
  const result: Partial<Record<AbilityId, number>> = {};
  for (const id of ABILITY_IDS) {
    const rawVal = raw?.[id];
    result[id] = clampAbilityScore(rawVal);
  }
  return result as Record<AbilityId, number>;
}

/**
 * 计算单次评估派生的全部核心数学指标
 * 包含总分、均分、OVR 百分制评分、四维十分制均分、四维百分制竞技分与圆融度
 */
export function calculateAssessmentMetrics(
  scores: Record<string, number>,
): AssessmentMetrics {
  const normalized = normalizeScores(scores);
  const values = ABILITY_IDS.map((id) => normalized[id]);

  // 1. 12 项总分与算术均分
  const rawTotal = values.reduce((sum, v) => sum + v, 0);
  const totalScore = Number(rawTotal.toFixed(1));
  const rawMean = rawTotal / 12;
  const averageScore = Number(rawMean.toFixed(1));

  // 2. 球员卡总评 OVR (0 ~ 100 整数)
  const ovrScore = Math.round(rawMean * 10);

  // 3. 四大维度细分：身体 ATH (3项), 意识 AWR (3项), 技术 TEC (4项), 心灵 MNT (2项)
  const athSum = normalized.running_jumping + normalized.agility + normalized.endurance;
  const awrSum = normalized.spatial_awareness + normalized.timing + normalized.game_iq;
  const tecSum =
    normalized.throwing +
    normalized.catching +
    normalized.marking +
    normalized.defending;
  const mntSum = normalized.teamwork + normalized.mentality;

  const rawAthMean = athSum / 3;
  const rawAwrMean = awrSum / 3;
  const rawTecMean = tecSum / 4;
  const rawMntMean = mntSum / 2;

  const categoryScores = {
    athleticism: Number(rawAthMean.toFixed(1)),
    awareness: Number(rawAwrMean.toFixed(1)),
    technique: Number(rawTecMean.toFixed(1)),
    mind: Number(rawMntMean.toFixed(1)),
  };

  const pillarRatings = {
    ATH: Math.round(rawAthMean * 10),
    AWR: Math.round(rawAwrMean * 10),
    TEC: Math.round(rawTecMean * 10),
    MNT: Math.round(rawMntMean * 10),
  };

  // 4. 圆融度 / 均衡指数 (Balance %)
  // 当全部未评分 (rawTotal === 0) 时圆融度直接返回 0
  let balanceScore = 0;
  if (rawTotal > 0) {
    const variance =
      values.reduce((sum, v) => sum + Math.pow(v - rawMean, 2), 0) / 12;
    const sigma = Math.sqrt(variance);
    const balanceFraction = Math.max(0, Math.min(1, 1 - sigma / 3.5));
    balanceScore = Math.round(balanceFraction * 100);
  }

  return {
    totalScore,
    averageScore,
    ovrScore,
    balanceScore,
    categoryScores,
    pillarRatings,
  };
}

/**
 * 单项能力的分差对比记录
 */
export interface AbilityDelta {
  abilityId: AbilityId;
  currentScore: number;
  baselineScore: number;
  delta: number;
}

/**
 * 两次评估对比的完整分析报告
 */
export interface AssessmentComparison {
  /** 12 项能力精确分差 (current - baseline) */
  deltas: Record<AbilityId, number>;
  /** 12 项能力分差列表（按顺时针 0..11 排列） */
  abilityDeltas: AbilityDelta[];
  /** 进步最显著的 Top 3 项能力（按正向增量从大到小排列） */
  topGains: AbilityDelta[];
  /** 跌幅或回落最明显的 Top 3 项能力（按负向降幅从小到大排列） */
  topDrops: AbilityDelta[];
  /** 总分净变化 */
  netTotalDelta: number;
  /** 总均分净变化 */
  netAverageDelta: number;
  /** OVR 总评净变化 */
  netOvrDelta: number;
  /** 圆融度净变化 */
  netBalanceDelta: number;
}

/**
 * 对比两次评估，计算各项分差与 Top 3 变化能力
 */
export function compareAssessments(
  current: AssessmentRecord,
  baseline: AssessmentRecord,
): AssessmentComparison {
  const currScores = normalizeScores(current.scores);
  const baseScores = normalizeScores(baseline.scores);

  const currMetrics = calculateAssessmentMetrics(currScores);
  const baseMetrics = calculateAssessmentMetrics(baseScores);

  const deltas: Partial<Record<AbilityId, number>> = {};
  const abilityDeltas: AbilityDelta[] = [];

  for (const id of ABILITY_IDS) {
    const cVal = currScores[id];
    const bVal = baseScores[id];
    const delta = Number((cVal - bVal).toFixed(1));
    deltas[id] = delta;
    abilityDeltas.push({
      abilityId: id,
      currentScore: cVal,
      baselineScore: bVal,
      delta,
    });
  }

  // 计算正向进步项与负向退步项
  const sortedByGains = [...abilityDeltas]
    .filter((item) => item.delta > 0)
    .sort((a, b) => b.delta - a.delta);

  const sortedByDrops = [...abilityDeltas]
    .filter((item) => item.delta < 0)
    .sort((a, b) => a.delta - b.delta);

  const topGains = sortedByGains.slice(0, 3);
  const topDrops = sortedByDrops.slice(0, 3);

  return {
    deltas: deltas as Record<AbilityId, number>,
    abilityDeltas,
    topGains,
    topDrops,
    netTotalDelta: Number((currMetrics.totalScore - baseMetrics.totalScore).toFixed(1)),
    netAverageDelta: Number((currMetrics.averageScore - baseMetrics.averageScore).toFixed(1)),
    netOvrDelta: currMetrics.ovrScore - baseMetrics.ovrScore,
    netBalanceDelta: currMetrics.balanceScore - baseMetrics.balanceScore,
  };
}

/**
 * 判断是否需要温和提示用户进行深度正念复盘校准
 * 触发条件：自上次 'deep' 评估以来已累计 >= 5 次快速评估，或距离上次 'deep' 已超过 90 天
 */
export function shouldPromptDeepRecalibration(
  assessments: AssessmentRecord[],
  nowMs = Date.now(),
): boolean {
  if (assessments.length === 0) {
    return false;
  }

  // 按创建时间倒序排列（最新的排在最前面）
  const sorted = [...assessments].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const deepIndex = sorted.findIndex((a) => a.type === 'deep');

  // 若从未进行过深度评估
  if (deepIndex === -1) {
    if (sorted.length >= 5) {
      return true;
    }
    const oldestTime = new Date(sorted[sorted.length - 1]!.createdAt).getTime();
    const daysSinceOldest = (nowMs - oldestTime) / (1000 * 60 * 60 * 24);
    return daysSinceOldest > 90;
  }

  // 若在最新的 deep 评估前已有 >= 5 次 quick 评估
  if (deepIndex >= 5) {
    return true;
  }

  // 检查距离上次 deep 评估是否已超过 90 天
  const lastDeepTime = new Date(sorted[deepIndex]!.createdAt).getTime();
  const daysSinceDeep = (nowMs - lastDeepTime) / (1000 * 60 * 60 * 24);
  return daysSinceDeep > 90;
}
