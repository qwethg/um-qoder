import type {
  AbilityCategory,
  AbilityDefinition,
  AbilityId,
  GoalTier,
  PillarCode,
} from '../types/domain';
import { ABILITY_IDS } from '../types/domain';

/**
 * 维度元数据描述接口
 */
export interface CategoryMeta {
  /** 维度标识 */
  readonly category: AbilityCategory;
  /** 竞技代号三字码 */
  readonly pillar: PillarCode;
  /** 中文全称 */
  readonly nameZh: string;
  /** 英文全称 */
  readonly nameEn: string;
  /** 该维度包含的顺时针能力 ID 列表 */
  readonly abilityIds: readonly AbilityId[];
}

/**
 * 四大核心维度元数据常量
 */
export const CATEGORY_META: Record<AbilityCategory, CategoryMeta> = {
  athleticism: {
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '身体',
    nameEn: 'Athleticism',
    abilityIds: ['running_jumping', 'agility', 'endurance'],
  },
  awareness: {
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '意识',
    nameEn: 'Awareness',
    abilityIds: ['spatial_awareness', 'timing', 'game_iq'],
  },
  technique: {
    category: 'technique',
    pillar: 'TEC',
    nameZh: '技术',
    nameEn: 'Technique',
    abilityIds: ['throwing', 'catching', 'marking', 'defending'],
  },
  mind: {
    category: 'mind',
    pillar: 'MNT',
    nameZh: '心灵',
    nameEn: 'Mind',
    abilityIds: ['teamwork', 'mentality'],
  },
} as const;

/**
 * 12 项核心飞盘能力完整定义（顺时针排布序号 0..11）
 */
export const ABILITIES: readonly AbilityDefinition[] = [
  // 身体维度（3项）
  {
    id: 'running_jumping',
    order: 0,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '跑跳',
    nameEn: 'Running & Jumping',
    descZh: '绝对速度、爆发力、弹跳高度',
    descEn: 'Top speed, explosive acceleration, and vertical leap',
  },
  {
    id: 'agility',
    order: 1,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '灵敏',
    nameEn: 'Agility',
    descZh: '变向、急停、身体控制和协调能力',
    descEn: 'Change of direction, deceleration, body control, and coordination',
  },
  {
    id: 'endurance',
    order: 2,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '体力',
    nameEn: 'Endurance',
    descZh: '场上续航、恢复速度、多场次作战能力',
    descEn: 'On-field stamina, recovery rate, and multi-game durability',
  },

  // 意识维度（3项）
  {
    id: 'spatial_awareness',
    order: 3,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '空间感',
    nameEn: 'Spatial Awareness',
    descZh: '场上位置感，观察和利用空间的能力',
    descEn: 'Positional sense, field vision, and spatial exploitation',
  },
  {
    id: 'timing',
    order: 4,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '时机感',
    nameEn: 'Timing',
    descZh: '对盘的飞行、人的跑动时间的预判能力',
    descEn: 'Anticipation of disc flight duration and player cutting timing',
  },
  {
    id: 'game_iq',
    order: 5,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '明智',
    nameEn: 'Game IQ',
    descZh: '战术理解、场上决策能力',
    descEn: 'Tactical comprehension and sound on-field decision making',
  },

  // 技术维度（4项）
  {
    id: 'throwing',
    order: 6,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '传盘',
    nameEn: 'Throwing',
    descZh: '各式传盘的精准度、力度和旋转控制',
    descEn: 'Throwing accuracy, power, release angles, and spin control',
  },
  {
    id: 'catching',
    order: 7,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '接盘/读盘',
    nameEn: 'Catching/Reading',
    descZh: '阅读飞行轨迹、稳定接盘、极限接盘的能力',
    descEn: 'Flight trajectory reading, secure catching, and layout grabs',
  },
  {
    id: 'marking',
    order: 8,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '盯防',
    nameEn: 'Marking',
    descZh: '限制对手传盘的能力，包括站位、脚步、反应速度和有效的干扰',
    descEn: 'Force discipline, footwork, hand positioning, and throwing disruption',
  },
  {
    id: 'defending',
    order: 9,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '跟防',
    nameEn: 'Defending',
    descZh: '通过跑位、预判、起跳或飞扑（Layout）来获得防守得分（Block）的能力',
    descEn: 'Downfield positioning, anticipation, layout bids, and generating blocks',
  },

  // 心灵维度（2项）
  {
    id: 'teamwork',
    order: 10,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '团队',
    nameEn: 'Teamwork',
    descZh: '沟通、鼓励、融入体系、化学反应',
    descEn: 'Communication, proactive encouragement, system cohesion, and chemistry',
  },
  {
    id: 'mentality',
    order: 11,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '心态',
    nameEn: 'Mentality',
    descZh: '专注度、抗压能力、情绪控制、飞盘精神',
    descEn: 'Focus, composure under pressure, emotional regulation, and Spirit of the Game',
  },
] as const;

/**
 * 能力 ID 到能力元数据的快速索引映射表
 */
export const ABILITY_MAP: Record<AbilityId, AbilityDefinition> = ABILITIES.reduce(
  (acc, ability) => {
    acc[ability.id] = ability;
    return acc;
  },
  {} as Record<AbilityId, AbilityDefinition>,
);

/**
 * 48 条经典默认目标描述（中文，源自旧版 DefaultGoalTexts）
 */
export const DEFAULT_GOAL_DESCRIPTIONS: Record<AbilityId, Record<GoalTier, string>> = {
  // 身体
  running_jumping: {
    3: '能够跟上场上的节奏，有基本的速度和跳跃能力',
    5: '在跑动和起跳时表现稳定，速度中等偏上',
    7: '拥有出色的爆发力，能在关键时刻展现速度优势',
    10: '场上最快的选手之一，跳跃和冲刺能力顶尖',
  },
  agility: {
    3: '能够完成基本的变向动作，身体协调性尚可',
    5: '变向和急停比较流畅，很少失去平衡',
    7: '拥有出色的身体控制能力，变向敏捷且精准',
    10: '如同芭蕾舞者般的身体控制，任何动作都流畅自如',
  },
  endurance: {
    3: '能打完一场比赛，但后程明显体力下降',
    5: '可以完整打完比赛，恢复速度正常',
    7: '能打满全场高强度比赛，第二天依然精力充沛',
    10: '体力似乎永不枯竭，可以连续多场高强度作战',
  },

  // 意识
  spatial_awareness: {
    3: '对场上位置有基本认知，偶尔会站位不佳',
    5: '较好的空间感，能找到合理位置',
    7: '优秀的场上视野，总能出现在该出现的位置',
    10: '如同开了上帝视角，场上空间利用炉火纯青',
  },
  timing: {
    3: '对时机把握不够准确，偶尔会提前或延后',
    5: '时机感良好，大多数情况能准确预判',
    7: '出色的预判能力，时机把握精准',
    10: '仿佛能预见未来，时机把握完美无瑕',
  },
  game_iq: {
    3: '了解基本战术，能执行简单指令',
    5: '理解战术体系，能做出合理决策',
    7: '战术理解深刻，场上决策明智且果断',
    10: '战术大师，能洞察全局并引领团队',
  },

  // 技术
  throwing: {
    3: '能完成基本传盘，准确率有待提高',
    5: '传盘稳定，掌握2-3种常用传盘方式',
    7: '传盘精准且多样化，能应对各种场景',
    10: '传盘如同艺术，精准度、力度、旋转控制完美',
  },
  catching: {
    3: '能接住大部分常规传盘，偶尔掉盘',
    5: '接盘稳定，能读懂大部分飞行轨迹',
    7: '接盘能力出色，能完成一些高难度接盘',
    10: '仿佛飞盘有磁性，任何盘都能稳稳接住',
  },
  marking: {
    3: '了解盯防基本原则，能给予一定压力',
    5: '盯防积极，能有效限制对手部分传盘选择',
    7: '盯防技术精湛，站位和时机把握到位',
    10: '防守大师，让对手感到窒息般的压迫',
  },
  defending: {
    3: '跟防时能跟上对手，偶尔能形成干扰',
    5: '跟防稳定，有一定的预判和协防意识',
    7: '跟防能力强，经常能完成Block',
    10: '防守如影随形，Block率极高',
  },

  // 心灵
  teamwork: {
    3: '能与队友基本配合，沟通略显不足',
    5: '团队协作良好，沟通积极',
    7: '团队核心成员，善于鼓励和融合团队',
    10: '团队灵魂，化学反应完美，让队友变得更好',
  },
  mentality: {
    3: '比赛中偶尔情绪波动，专注度不稳定',
    5: '心态较稳定，能保持基本专注',
    7: '心态成熟，抗压能力强，飞盘精神良好',
    10: '心如止水，任何情况下都保持冷静和专注',
  },
};

/**
 * 48 条经典默认目标描述（英文翻译版本）
 */
export const DEFAULT_GOAL_DESCRIPTIONS_EN: Record<AbilityId, Record<GoalTier, string>> = {
  running_jumping: {
    3: 'Can keep up with the game pace, possessing basic speed and jumping ability',
    5: 'Consistent and stable in sprinting and jumping, above-average speed',
    7: 'Exceptional burst and acceleration, creating decisive speed advantages',
    10: 'Among the fastest on the field, elite sprinting speed and vertical leap',
  },
  agility: {
    3: 'Can execute basic directional changes with adequate body coordination',
    5: 'Smooth cuts and deceleration, rarely loses balance',
    7: 'Outstanding body control, sharp and agile direction changes',
    10: 'Ballet-like body control, effortless and fluid in every cut',
  },
  endurance: {
    3: 'Can finish a single game, but noticeable stamina drop in the second half',
    5: 'Completes full games with normal recovery rate',
    7: 'Plays full high-intensity games and stays energetic for the next day',
    10: 'Seemingly limitless engine, dominates multi-game tournaments back-to-back',
  },
  spatial_awareness: {
    3: 'Basic awareness of positioning, occasionally caught out of place',
    5: 'Solid spatial sense, consistently finds rational positioning',
    7: 'Great field vision, consistently occupies the right space at the right moment',
    10: 'God-tier perspective, masters and dictates field geometry effortlessly',
  },
  timing: {
    3: 'Timing can be inconsistent, occasionally cuts too early or late',
    5: 'Good sense of timing, accurately anticipates most situations',
    7: 'Outstanding anticipation, strikes windows with pinpoint timing',
    10: 'Foresees play development, flawless and instinctual timing',
  },
  game_iq: {
    3: 'Understands basic tactical concepts, executes simple directives',
    5: 'Understands playbook systems, makes sensible decisions under game flow',
    7: 'Deep tactical understanding, makes decisive and sharp choices',
    10: 'Tactical mastermind, reads schemes instantly and orchestrates the team',
  },
  throwing: {
    3: 'Completes routine throws, accuracy needs refinement',
    5: 'Reliable throwing, commands 2-3 standard release styles comfortably',
    7: 'Accurate and versatile releases, breaks marks and throws into space',
    10: 'Artistic throwing repertoire, flawless touch, distance, and spin control',
  },
  catching: {
    3: 'Catches routine throws, occasional drops under defensive pressure',
    5: 'Solid hands, reads most disc flight trajectories reliably',
    7: 'Excellent receiver, reliably hauls in contested and difficult discs',
    10: 'Magnetic hands, secures every catch regardless of wind or contest',
  },
  marking: {
    3: 'Understands force principles, applies baseline mark pressure',
    5: 'Active mark, effectively takes away primary throwing options',
    7: 'Elite marking technique, disciplined footwork and disruptive hand positioning',
    10: 'Suffocating defensive presence, completely shuts down throwing angles',
  },
  defending: {
    3: 'Keeps up with assignments, occasionally creates contest/pressure',
    5: 'Disciplined defender, reliable positioning and help-defense awareness',
    7: 'Tenacious defender, frequently generates defensive blocks and layout bids',
    10: 'Locks down match-ups, dominant block-generating machine',
  },
  teamwork: {
    3: 'Cooperates with teammates, communication could be more proactive',
    5: 'Great team player, communicates actively on and off the field',
    7: 'Core team leader, uplifts morale and enhances squad chemistry',
    10: 'Soul of the team, elevates every teammate and brings seamless synergy',
  },
  mentality: {
    3: 'Occasional emotional fluctuations during games, variable focus',
    5: 'Resilient mindset, maintains baseline focus throughout matches',
    7: 'Mature competitor, thrives under pressure, exemplary Spirit of the Game',
    10: 'Unshakable zen composure, laser-focused and gracious in any circumstance',
  },
};

/**
 * 根据分值自动推断对应的理想锚点档位（3, 5, 7, 10）
 * 规则：< 4 分 -> 3 档；<= 6 分 -> 5 档；<= 8.5 分 -> 7 档；>= 9 分 -> 10 档
 */
export function getGoalTierForScore(score: number): GoalTier {
  if (score < 4) {
    return 3;
  }
  if (score <= 6) {
    return 5;
  }
  if (score <= 8.5) {
    return 7;
  }
  return 10;
}

/**
 * 按所属维度筛选能力列表
 */
export function getAbilitiesByCategory(category: AbilityCategory): readonly AbilityDefinition[] {
  return ABILITIES.filter((a) => a.category === category);
}

/**
 * 根据 ID 获取单项能力元数据
 */
export function getAbilityById(id: string): AbilityDefinition | undefined {
  if (id in ABILITY_MAP) {
    return ABILITY_MAP[id as AbilityId];
  }
  return undefined;
}

/**
 * 获取所有合法的能力 ID 数组
 */
export function getAllAbilityIds(): readonly AbilityId[] {
  return ABILITY_IDS;
}
