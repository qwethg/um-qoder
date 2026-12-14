import type {
  AbilityId,
  AssessmentMetrics,
  AssessmentRecord,
  PlayerRole,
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
 * 冻结的模块级角色敏感度权重常量表（零运行时对象分配）
 */
const HANDLER_WEIGHTS: Readonly<Record<AbilityId, number>> = Object.freeze({
  // 核心支柱 (1.15)
  throwing: 1.15,
  game_iq: 1.15,
  spatial_awareness: 1.15,
  timing: 1.15,
  marking: 1.15,
  teamwork: 1.15,
  mentality: 1.15,
  // 次级支撑 (0.90)
  catching: 0.9,
  agility: 0.9,
  endurance: 0.9,
  // 角色弹性宽容项 (0.65)
  running_jumping: 0.65,
  defending: 0.65,
});

const CUTTER_WEIGHTS: Readonly<Record<AbilityId, number>> = Object.freeze({
  // 核心支柱 (1.10)
  running_jumping: 1.1,
  agility: 1.1,
  endurance: 1.1,
  spatial_awareness: 1.1,
  timing: 1.1,
  catching: 1.1,
  defending: 1.1,
  teamwork: 1.1,
  mentality: 1.1,
  // 次级支撑 (0.95)
  game_iq: 0.95,
  marking: 0.95,
  // 角色弹性宽容项 (0.75)
  throwing: 0.75,
});

const EQUAL_WEIGHTS: Readonly<Record<AbilityId, number>> = Object.freeze({
  running_jumping: 1.0,
  agility: 1.0,
  endurance: 1.0,
  spatial_awareness: 1.0,
  timing: 1.0,
  game_iq: 1.0,
  throwing: 1.0,
  catching: 1.0,
  marking: 1.0,
  defending: 1.0,
  teamwork: 1.0,
  mentality: 1.0,
});

/**
 * 获取特定角色下的 12 项能力敏感度权重 w_i(r)（Spec §2.3）
 * 仅用于低于中位数 M 的下行凹陷惩罚计算，长板进化绝不被扣减圆融度
 */
export function getRoleSensitivityWeights(role: PlayerRole = ''): Record<AbilityId, number> {
  if (role === 'Handler') {
    return HANDLER_WEIGHTS;
  }

  if (role === 'Cutter') {
    return CUTTER_WEIGHTS;
  }

  // Hybrid 或未指定角色：12 项均等权重 1.0
  return EQUAL_WEIGHTS;
}

/**
 * 按评估记录对象引用与场上角色缓存派生指标（WeakMap 自动随记录回收，零内存泄漏）
 */
const assessmentMetricsCache = new WeakMap<
  AssessmentRecord,
  Map<PlayerRole, AssessmentMetrics>
>();

/**
 * 读取或计算单条评估记录的缓存核心指标（O(1) 命中，避免列表、趋势图与选择器反复重算）
 */
export function getCachedAssessmentMetrics(
  record: AssessmentRecord,
  role: PlayerRole = '',
): AssessmentMetrics {
  let roleMap = assessmentMetricsCache.get(record);
  if (roleMap) {
    const cached = roleMap.get(role);
    if (cached) {
      return cached;
    }
  } else {
    roleMap = new Map<PlayerRole, AssessmentMetrics>();
    assessmentMetricsCache.set(record, roleMap);
  }

  const computed = calculateAssessmentMetrics(record.scores, role);
  roleMap.set(role, computed);
  return computed;
}

/**
 * 计算单次评估派生的全部核心数学指标（Spec §2.3 非对称与角色感知圆融度升级版）
 * 包含总分、均分、OVR 百分制评分、四维十分制均分、四维百分制竞技分、中位数、非对称圆融度与结构性凹陷
 */
export function calculateAssessmentMetrics(
  scores: Record<string, number>,
  role: PlayerRole = '',
): AssessmentMetrics {
  const normalized = normalizeScores(scores);
  const values = ABILITY_IDS.map((id) => normalized[id]);

  // 1. 12 项总分与算术均分
  const rawTotal = values.reduce((sum, v) => sum + v, 0);
  const totalScore = Number(rawTotal.toFixed(1));
  const rawMean = rawTotal / 12;
  const averageScore = Number(rawMean.toFixed(1));

  // 2. 球员卡总评 OVR / SYNC (0 ~ 100 整数)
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

  // 4. 非对称与角色感知圆融度 (Spec §2.3)
  // 当全部未评分 (rawTotal === 0) 时圆融度直接返回 0，中位数为 0，结构性凹陷为空
  if (rawTotal === 0) {
    return {
      totalScore: 0,
      averageScore: 0,
      ovrScore: 0,
      balanceScore: 0,
      medianScore: 0,
      structuralDents: [],
      categoryScores,
      pillarRatings,
    };
  }

  // 4.1 中位数基准 M：将 12 项标准化得分升序排列，取中间两项均值
  const sortedValues = [...values].sort((a, b) => a - b);
  const medianVal = (sortedValues[5]! + sortedValues[6]!) / 2;
  const medianScore = Number(medianVal.toFixed(2));

  // 4.2 角色敏感度权重与非对称下行凹陷均方根 D_down
  const weights = getRoleSensitivityWeights(role);
  let weightedDownsideVarianceSum = 0;
  let totalWeight = 0;

  for (const id of ABILITY_IDS) {
    const s_i = normalized[id];
    const w_i = weights[id];
    // 单调性铁律：高过中位数 M 的长板进化 (M - s_i <= 0) 截断为 0，绝不扣减圆融度
    const dent = Math.max(0, medianVal - s_i);
    weightedDownsideVarianceSum += w_i * Math.pow(dent, 2);
    totalWeight += w_i;
  }

  const dDown = Math.sqrt(weightedDownsideVarianceSum / totalWeight);

  // 4.3 基础活力阻尼因子 eta(mu)：防止全员打 1.0 低分躺平却获得 100% 圆融度
  const eta = Math.min(1.0, Math.max(0.45, 0.45 + 0.55 * (rawMean / 4.5)));

  // 4.4 最终圆融度 Balance %
  const balanceFraction = Math.min(1.0, Math.max(0, 1.0 - dDown / 2.6));
  const balanceScore = Math.round(eta * balanceFraction * 100);

  // 4.5 结构性凹陷识别 structuralDents (最多取前 3 项)
  // 阈值：若角色权重 w_i < 0.8 则放宽至 M - s_i >= 2.0，否则 M - s_i >= 1.5
  const dentCandidates: Array<{ id: AbilityId; weightedDent: number }> = [];
  for (const id of ABILITY_IDS) {
    const s_i = normalized[id];
    const w_i = weights[id];
    const diff = medianVal - s_i;
    const threshold = w_i < 0.8 ? 2.0 : 1.5;
    if (diff >= threshold) {
      dentCandidates.push({
        id,
        weightedDent: w_i * diff,
      });
    }
  }

  // 按加权凹陷严重程度从大到小降序排列
  dentCandidates.sort((a, b) => b.weightedDent - a.weightedDent);
  const structuralDents = dentCandidates.slice(0, 3).map((item) => item.id);

  return {
    totalScore,
    averageScore,
    ovrScore,
    balanceScore,
    medianScore,
    structuralDents,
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
 * 两次评估对比的完整分析报告（v3 增量支持角色感知与跨篇章标尺跃迁识别）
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
  /** 是否发生理想标尺升维（当前篇章序号大于基线篇章序号） */
  isHorizonShift: boolean;
}

/**
 * 对比两次评估，计算各项分差与 Top 3 变化能力
 */
export function compareAssessments(
  current: AssessmentRecord,
  baseline: AssessmentRecord,
  role: PlayerRole = '',
): AssessmentComparison {
  const currScores = normalizeScores(current.scores);
  const baseScores = normalizeScores(baseline.scores);

  const currMetrics = calculateAssessmentMetrics(currScores, role);
  const baseMetrics = calculateAssessmentMetrics(baseScores, role);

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

  // 跨篇章标尺升维识别：当前 chapterNumber 大于基线 chapterNumber
  const currChapter = current.chapterNumber ?? 1;
  const baseChapter = baseline.chapterNumber ?? 1;
  const isHorizonShift = currChapter > baseChapter;

  return {
    deltas: deltas as Record<AbilityId, number>,
    abilityDeltas,
    topGains,
    topDrops,
    netTotalDelta: Number((currMetrics.totalScore - baseMetrics.totalScore).toFixed(1)),
    netAverageDelta: Number((currMetrics.averageScore - baseMetrics.averageScore).toFixed(1)),
    netOvrDelta: currMetrics.ovrScore - baseMetrics.ovrScore,
    netBalanceDelta: currMetrics.balanceScore - baseMetrics.balanceScore,
    isHorizonShift,
  };
}

/** 单日毫秒数常量 */
const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * 判断是否需要温和提示用户进行深度正念复盘校准
 * 触发条件：自上次 'deep' 评估以来已累计 >= 5 次快速评估，或距离上次 'deep' 已超过 90 天
 * 采用 O(N) 线性扫描替代全量排序，兼容任意乱序输入且零拷贝分配
 */
export function shouldPromptDeepRecalibration(
  assessments: AssessmentRecord[],
  nowMs = Date.now(),
): boolean {
  const count = assessments.length;
  if (count === 0) {
    return false;
  }

  let latestDeepTs = -Infinity;
  let latestDeepFirstIndex = -1;
  let oldestTs = Infinity;

  // 第一趟：单次时间戳解析并定位最新一次 deep 评估及全量最早评估时间
  const timestamps = new Array<number>(count);
  for (let i = 0; i < count; i += 1) {
    const item = assessments[i]!;
    const ts = Date.parse(item.createdAt);
    timestamps[i] = ts;

    if (ts < oldestTs) {
      oldestTs = ts;
    }
    if (item.type === 'deep' && ts > latestDeepTs) {
      latestDeepTs = ts;
      latestDeepFirstIndex = i;
    }
  }

  // 若从未进行过深度评估
  if (latestDeepFirstIndex === -1) {
    if (count >= 5) {
      return true;
    }
    return (nowMs - oldestTs) / MS_PER_DAY > 90;
  }

  // 检查距离最新 deep 评估是否已超过 90 天
  if ((nowMs - latestDeepTs) / MS_PER_DAY > 90) {
    return true;
  }

  // 第二趟：统计排在最新 deep 之前的 quick 记录数（与稳定降序排序下的 deepIndex 语义严格一致）
  let newerQuickCount = 0;
  for (let i = 0; i < count; i += 1) {
    const ts = timestamps[i]!;
    if (ts > latestDeepTs || (ts === latestDeepTs && i < latestDeepFirstIndex)) {
      newerQuickCount += 1;
      if (newerQuickCount >= 5) {
        return true;
      }
    }
  }

  return false;
}
