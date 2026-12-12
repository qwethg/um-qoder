import type {
  AbilityCategory,
  AbilityDefinition,
  AbilityId,
  GoalTier,
  HorizonArchetypeId,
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
 * 12 项核心飞盘能力完整定义（顺时针排布序号 0..11，Spec §2.1）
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
    descZh: '启动爆发、直线冲刺速度与高空争盘弹跳表现',
    descEn: 'Top speed, explosive acceleration, and vertical leap in aerial contests',
    diagnosticZh: '近期全速冲刺与高点起跳争盘时，我的身体爆发是否果断且充满信心？',
    diagnosticEn:
      'When sprinting at top speed or leaping for high discs, is my physical explosion decisive and confident?',
  },
  {
    id: 'agility',
    order: 1,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '灵敏',
    nameEn: 'Agility',
    descZh: '急停变向、步频转换、对抗重心控制与飞扑保护',
    descEn:
      'Change of direction, deceleration, core balance through contact, and safe layout bids',
    diagnosticZh:
      '在连续急停变向或贴身卡位时，我能丝滑控制重心而不脚软失衡吗？',
    diagnosticEn:
      'Can I smoothly control my center of gravity without losing balance during rapid cuts or tight physical positioning?',
  },
  {
    id: 'endurance',
    order: 2,
    category: 'athleticism',
    pillar: 'ATH',
    nameZh: '体力',
    nameEn: 'Endurance',
    descZh: '长回合拉锯续航、分间回血速度与多日赛会体能维持',
    descEn:
      'Stamina during extended points, rapid recovery between points, and multi-day tournament durability',
    diagnosticZh:
      '打到长回合拉锯分或赛会后半段时，我的跑动意愿与动作还能保持不变形吗？',
    diagnosticEn:
      'In grueling long points or the latter half of tournaments, do my movement quality and running willingness remain sharp?',
  },

  // 意识维度（3项）
  {
    id: 'spatial_awareness',
    order: 3,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '空间与跑位',
    nameEn: 'Space & Cutting',
    descZh:
      '场上空间视野、无球切入创造分离（Cutting）及未接盘果断清空间（Clearing）',
    descEn:
      'Field vision, creating separation through dynamic cutting, and decisive clearing out of lanes',
    diagnosticZh:
      '我是否极少与队友跑重线？切入未获盘后，我有在 2 秒内果断清出正面走廊吗？',
    diagnosticEn:
      'Do I avoid clogging lanes with teammates, and clear out within 2 seconds if a cut is not targeted?',
  },
  {
    id: 'timing',
    order: 4,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '时机与预判',
    nameEn: 'Timing',
    descZh: '人与盘飞行时间差协同、切入启动窗口与攻防先机捕捉',
    descEn:
      'Synchronizing disc flight time with cut initiation, striking passing windows, and anticipating play development',
    diagnosticZh:
      '我是在持盘人转头就绪的黄金窗口启动切入，还是常切得太早停在原地等盘？',
    diagnosticEn:
      'Do I initiate cuts right as the thrower looks up, or do I cut too early and stall out waiting?',
  },
  {
    id: 'game_iq',
    order: 5,
    category: 'awareness',
    pillar: 'AWR',
    nameZh: '明智与决策',
    nameEn: 'Game IQ',
    descZh: '战术体系原理理解、风险收益权衡与冷静破局选位',
    descEn:
      'Tactical comprehension, risk-reward calculation, and composed positional choices',
    diagnosticZh:
      '持盘或协防瞬间，我清楚场上战术优先级，并能做出高价值、低无谓风险的选择吗？',
    diagnosticEn:
      'With the disc or on defense, am I clear on tactical priorities and making high-value, calculated choices?',
  },

  // 技术维度（4项）
  {
    id: 'throwing',
    order: 6,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '传盘',
    nameEn: 'Throwing',
    descZh:
      '正反手及突破盘精准度、弧线转速控制、逆侧风适应与破防（Break Mark）',
    descEn:
      'Forehand, backhand, and break-mark accuracy, release angles, spin control, and wind adaptability',
    diagnosticZh:
      '面对高强盯防或风况干扰时，我能把盘稳稳送到接盘手最舒服的提前量空间吗？',
    diagnosticEn:
      'Against aggressive marks and challenging winds, do I reliably put the disc into the receiver’s leading space?',
  },
  {
    id: 'catching',
    order: 7,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '接盘与读盘',
    nameEn: 'Catching & Reading',
    descZh: '高远盘与旋转弧线早读、高速及对抗下双手稳接、极限飞扑终结',
    descEn:
      'Early trajectory and read of hucks, two-handed secure catches through contact, and layout finishes',
    diagnosticZh:
      '飞盘出手瞬间我能一眼读准飞行轨迹与最高点，并用最稳妥的手法坚决拿下吗？',
    diagnosticEn:
      'As soon as the disc is released, do I accurately read its flight path and apex, securing it with certainty?',
  },
  {
    id: 'marking',
    order: 8,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '盯防',
    nameEn: 'Marking',
    descZh: 'Force 防线纪律、碎步封堵、手位干扰与限制内线突破压迫力',
    descEn:
      'Force discipline, balanced footwork, hand positioning, and disruptive mark pressure shutting down inside lanes',
    diagnosticZh:
      '盯防持盘人时，我能稳住重心不被假动作晃飞，守住 Force 底线并封死内线突破吗？',
    diagnosticEn:
      'When marking, do I stay balanced against fakes, hold the force line, and prevent uncontested inside breaks?',
  },
  {
    id: 'defending',
    order: 9,
    category: 'technique',
    pillar: 'TEC',
    nameZh: '跟防',
    nameEn: 'Defending',
    descZh: '无球卡位选边、步法紧贴、协防判断与果断起跳/飞扑断盘（Block）',
    descEn:
      'Positioning and leverage off the disc, trailing footwork, help awareness, and aggressive bids for blocks',
    diagnosticZh:
      '跟防无球切入者时，我能主动卡住有利身位迫使其接难盘，并在窗口期果断拿 D 吗？',
    diagnosticEn:
      'When trailing a cutter, do I leverage positioning to force difficult catches and bid decisively for the D?',
  },

  // 心灵维度（2项）
  {
    id: 'teamwork',
    order: 10,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '团队与场边',
    nameEn: 'Team & Sideline',
    descZh:
      '场上呼应连接、Sideline 场边第八人持续报点赋能（Up/Force/Poach）、体系化学反应',
    descEn:
      'On-field vocal connection, continuous 8th-player sideline talk (Up/Force/Poach), and team chemistry',
    diagnosticZh:
      '无论在场上还是 Sideline 场边，我的声音都在持续给队友提供清晰报点和正向支持吗？',
    diagnosticEn:
      'Whether on the pitch or on the sideline, does my voice consistently offer clear calls and positive energy?',
  },
  {
    id: 'mentality',
    order: 11,
    category: 'mind',
    pillar: 'MNT',
    nameZh: '心态与精神',
    nameEn: 'Composure & Spirit',
    descZh:
      '关键分抗压专注、失误后呼吸重置、自我判罚规则熟稔度与飞盘精神（SOTG）',
    descEn:
      'Clutch composure, breath-reset after turnovers, self-officiated rules mastery, and Spirit of the Game',
    diagnosticZh:
      '遭遇失误、逆风局或争议 Call 时，我能在一次深呼吸内放下情绪，依规真诚沟通并投入下一盘吗？',
    diagnosticEn:
      'Facing turnovers, adverse scores, or contested calls, can I reset with a deep breath, talk truthfully, and engage fully?',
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
 * 48 条经典默认目标描述（中文去排位化内省体感版，Spec §2.2）
 */
export const DEFAULT_GOAL_DESCRIPTIONS: Record<AbilityId, Record<GoalTier, string>> = {
  // 身体
  running_jumping: {
    3: '能够完成基础起动与直线跑动，有基本的跳跃争盘意识',
    5: '冲刺与起跳动作稳定协调，在攻防转换中保持正常跑动节奏',
    7: '拥有果断的起动爆发力，在高空争盘或长距离追盘时动作舒展充分',
    10: '起动与起跳爆发力随心调用，高点抓盘与全速折返动作纯熟自如',
  },
  agility: {
    3: '能完成基础的变向和急停动作，身体协调性尚可',
    5: '急停变向较为流畅，在快速转换动作时较少失去重心',
    7: '具备优秀的重心转换与步频控制，对抗及变向时脚下稳定扎实',
    10: '身体姿态控制极具弹性与韧性，急停折返与贴身对抗丝滑从容',
  },
  endurance: {
    3: '能坚持完成常规训练或单场比赛，后程易出现体能下降',
    5: '可以稳定打完比赛全程，分间心率与体力恢复节奏正常',
    7: '能适应连续高强度回合拉锯，在赛程后半段跑动动作依然不变形',
    10: '充沛耐力支持全场专注奔跑，赛会多场高对抗下始终体能充沛自洽',
  },

  // 意识
  spatial_awareness: {
    3: '对场上基本走廊与站位有初步认知，偶尔会与队友跑位重叠',
    5: '具备良好的空间感，切入未果后能有意识地主动清出正面走廊',
    7: '敏锐识别防守空当与走廊深度，切入与清空间果断干脆，保持体系流动',
    10: '精准感知全场攻防几何流动，跑位极具牵制力，始终为全队创造最优空间',
  },
  timing: {
    3: '切入启动时机有时过早或过晚，停在原地等盘情况偶有发生',
    5: '时机感良好，多数情况下能在持盘人就绪时恰当启动切入',
    7: '精准把握持盘人视线窗口与飞行提前量，攻防预判果断准确',
    10: '人盘协同直觉化，总在传盘路线展开的黄金瞬间达到最佳接盘身位',
  },
  game_iq: {
    3: '了解基础攻防战术站位，能依指令执行常规战术',
    5: '理解当前战术体系原理，持盘与防守时能做出合理的常规决策',
    7: '大局观清晰，能根据场上风况与防守阵型动态调整策略，兼顾价值与风险',
    10: '战术洞察深刻冷静，高压下能一眼识别破局解法，以清晰抉择赋能团队',
  },

  // 技术
  throwing: {
    3: '掌握基础正手与反手平盘出盘，在静态或弱干扰下能完成传递',
    5: '正反手出盘稳定，具备基本的破防（Break Mark）与变向出盘能力',
    7: '出盘精准且手法丰富，能自如控制转速、弧线与提前量，适应一般风况',
    10: '多角度出盘如臂使指，在高强度贴身盯防下仍能精准把盘送到最舒展空间',
  },
  catching: {
    3: '能稳定接住胸前常规平盘，面对高速或轻微对抗盘偶尔掉盘',
    5: '接盘手型稳定，能准确预判大部分飞行弧线并双手稳健终结',
    7: '读盘早且准，在高速奔跑、起跳对抗或低空救盘时能坚决拿下',
    10: '极佳的手眼协同与飞扑读盘，无论极端风向或强对抗都能极致稳妥化解',
  },
  marking: {
    3: '理解 Force 原则并努力封堵一侧，偶尔被假动作晃动失去重心',
    5: '盯防积极，重心保持稳定，能有效限制持盘人的主要出盘线路',
    7: '脚步紧凑且手位干扰多变，坚决守住 Force 底线并封死内线快速突破',
    10: '盯防压迫极具纪律性与威慑力，手脚协同完全阻断持盘人预谋线路',
  },
  defending: {
    3: '能跟随进攻队员跑动，在视线范围内形成基本干扰',
    5: '跟防身位合理，具备无球卡位与协防补位意识',
    7: '步法贴身紧密，对切入路线预判准确，能在窗口期果断起跳或飞扑争 D',
    10: '无球跟防卡位极具压迫感，洞察进攻意图，起跳与飞扑断盘干净果断',
  },

  // 心灵
  teamwork: {
    3: '能与队友正常呼应配合，场边交流相对被动',
    5: '场上场下沟通积极，失误后主动鼓励队友，融入团队体系',
    7: '持续用清晰声音报点（Up/Force/Poach），场边第八人赋能意识强烈',
    10: '无论场上核心串联还是场边观赛，始终以清晰报点与正向能量让整支队伍更有凝聚力',
  },
  mentality: {
    3: '能专注投入比赛，在落后或失误时偶有情绪波动',
    5: '心态平稳，失误后能较快调整专注，遵守飞盘自我判罚规则',
    7: '关键分抗压专注，争议 Call 时真诚冷静沟通，践行飞盘精神（SOTG）',
    10: '心境澄澈而坚韧，一次呼吸即能重置失误情绪，在任何胜负局势下皆展现卓越飞盘风范',
  },
};

/**
 * 48 条经典默认目标描述（英文翻译版本）
 */
export const DEFAULT_GOAL_DESCRIPTIONS_EN: Record<AbilityId, Record<GoalTier, string>> = {
  running_jumping: {
    3: 'Can execute basic starts and linear sprints, possessing fundamental leaping awareness',
    5: 'Stable and coordinated sprinting and jumping, maintaining consistent tempo in transition',
    7: 'Decisive explosive acceleration, fully extending on deep tracking and high-disc contests',
    10: 'Effortless command of burst and vertical leap, mastering high-point catches and full-speed transitions',
  },
  agility: {
    3: 'Can execute basic cuts and deceleration with adequate body control',
    5: 'Smooth cuts and stops, maintaining balance during rapid directional shifts',
    7: 'Sharp center-of-gravity shifts and footwork control, remaining solid through contact and cuts',
    10: 'Elastic and resilient posture control, executing rapid redirections with effortless poise',
  },
  endurance: {
    3: 'Completes regular practices or single games, with noticeable late-game fatigue',
    5: 'Sustains energy through entire games with steady heart rate and point-to-point recovery',
    7: 'Handles continuous high-intensity grinds without technical breakdown late in tournaments',
    10: 'Abundant energy supporting focused running throughout multi-game competitions',
  },
  spatial_awareness: {
    3: 'Understands basic field corridors, with occasional lane overlap with teammates',
    5: 'Good spatial vision, consciously clearing active lanes when cuts are not targeted',
    7: 'Sharply identifies defensive voids and corridor depth, cutting and clearing decisively',
    10: 'Intuitively orchestrates spatial geometry, moving with gravity that unlocks optimal team spacing',
  },
  timing: {
    3: 'Cut timing can be premature or delayed, occasionally waiting flat-footed',
    5: 'Solid timing, initiating cuts consistently as throwers square up and look',
    7: 'Precise timing aligning with thrower vision windows and disc flight, with sharp anticipation',
    10: 'Seamless instinct for disc-player synchronization, arriving at ideal positioning at the golden moment',
  },
  game_iq: {
    3: 'Familiar with basic offensive/defensive sets, executing standard tactical directives',
    5: 'Understands tactical principles, making sensible decisions on offense and defense',
    7: 'Clear tactical vision, adjusting to wind and defensive looks with calculated risk-reward balance',
    10: 'Profound tactical clarity under pressure, identifying optimal solutions and lifting the team',
  },
  throwing: {
    3: 'Commands basic flat forehand and backhand throws in static, uncontested settings',
    5: 'Consistent forehand and backhand, with reliable break-mark releases and release angles',
    7: 'Accurate and versatile releases, controlling spin, trajectory, and lead space in wind',
    10: 'Total mastery over release angles and spin, delivering discs into optimal pockets under heavy mark pressure',
  },
  catching: {
    3: 'Reliably catches routine chest-high discs, with occasional drops on high-speed throws',
    5: 'Solid catching mechanics, reading disc curves and securing finishes with two hands',
    7: 'Early trajectory recognition, hauling in contested discs, high grabs, and low scoops',
    10: 'Flawless hand-eye coordination and layout reading, securing every catch through wind and contact',
  },
  marking: {
    3: 'Understands force principles, occasionally losing balance on aggressive fakes',
    5: 'Active mark maintaining balance, effectively restricting primary throwing angles',
    7: 'Disciplined footwork and disruptive hands, firmly holding the force and taking away inside breaks',
    10: 'Suffocating and disciplined mark presence, completely shutting down intended throwing lanes',
  },
  defending: {
    3: 'Follows offensive assignments, generating basic defensive contest within line of sight',
    5: 'Maintains solid defensive positioning, with good off-ball leverage and help awareness',
    7: 'Tight trailing footwork and sharp cutting anticipation, decisively bidding for blocks in contest windows',
    10: 'Dominant positioning leverage off the disc, anticipating cuts and executing clean, decisive blocks',
  },
  teamwork: {
    3: 'Coordinates routinely with teammates, communication on sidelines is somewhat passive',
    5: 'Active communication on and off the field, offering encouragement and fitting into sets',
    7: 'Continual clear vocal calls (Up/Force/Poach), bringing strong 8th-player sideline energy',
    10: 'Vocal anchor on pitch and sideline, continuously elevating team connectivity and positive culture',
  },
  mentality: {
    3: 'Engaged in play, with occasional emotional dips during deficits or turnovers',
    5: 'Composed mindset, resetting focus quickly after turnovers, upholding self-officiated rules',
    7: 'Clutch focus under pressure, communicating calmly on contested calls, living the Spirit of the Game',
    10: 'Profound inner composure, resetting instantly after miscues and embodying exemplary Spirit of the Game',
  },
};

/**
 * 理想心境原型预设完整元数据结构
 */
export interface HorizonArchetypePreset {
  id: HorizonArchetypeId;
  nameZh: string;
  nameEn: string;
  badgeZh: string;
  badgeEn: string;
  descZh: string;
  descEn: string;
  goalsZh: Record<AbilityId, Record<GoalTier, string>>;
  goalsEn: Record<AbilityId, Record<GoalTier, string>>;
}

/**
 * 生成预设目标描述的辅助函数
 */
function createPresetGoals(
  tier10ZhModifier: (base: string) => string,
  tier10EnModifier: (base: string) => string,
): {
  zh: Record<AbilityId, Record<GoalTier, string>>;
  en: Record<AbilityId, Record<GoalTier, string>>;
} {
  const zh: Partial<Record<AbilityId, Record<GoalTier, string>>> = {};
  const en: Partial<Record<AbilityId, Record<GoalTier, string>>> = {};

  for (const id of ABILITY_IDS) {
    zh[id] = {
      3: DEFAULT_GOAL_DESCRIPTIONS[id][3],
      5: DEFAULT_GOAL_DESCRIPTIONS[id][5],
      7: DEFAULT_GOAL_DESCRIPTIONS[id][7],
      10: tier10ZhModifier(DEFAULT_GOAL_DESCRIPTIONS[id][10]),
    };
    en[id] = {
      3: DEFAULT_GOAL_DESCRIPTIONS_EN[id][3],
      5: DEFAULT_GOAL_DESCRIPTIONS_EN[id][5],
      7: DEFAULT_GOAL_DESCRIPTIONS_EN[id][7],
      10: tier10EnModifier(DEFAULT_GOAL_DESCRIPTIONS_EN[id][10]),
    };
  }

  return {
    zh: zh as Record<AbilityId, Record<GoalTier, string>>,
    en: en as Record<AbilityId, Record<GoalTier, string>>,
  };
}

const pickupGoals = createPresetGoals(
  (base) => `【Pickup 纯粹享乐】${base}，以无伤畅快与快乐为归宿`,
  (base) => `[Pickup Joy] ${base}, prioritizing injury-free fun and connection`,
);

const eliteGoals = createPresetGoals(
  (base) => `【赛会竞技统治】${base}，并在高压决赛决胜分具备极高执行力`,
  (base) => `[Elite Competition] ${base}, with championship-level execution under peak pressure`,
);

/**
 * 3 套理想心境原型预设包（Spec §2.2）
 */
export const HORIZON_ARCHETYPE_PRESETS: readonly HorizonArchetypePreset[] = [
  {
    id: 'pickup_joy',
    nameZh: '草地享乐',
    nameEn: 'Pickup Joy',
    badgeZh: '🌱 Pickup 初心',
    badgeEn: '🌱 Pickup Joy',
    descZh: '锚定在无伤畅快奔跑、传接舒展从容、真诚沟通、充分享受草地与飞盘快乐',
    descEn:
      'Anchored in injury-free joyful movement, smooth throws, sincere connection, and pure field fun',
    goalsZh: pickupGoals.zh,
    goalsEn: pickupGoals.en,
  },
  {
    id: 'club_contender',
    nameZh: '进阶突破',
    nameEn: 'Club Contender',
    badgeZh: '⚡ Club 选拔',
    badgeEn: '⚡ Club Contender',
    descZh: '锚定在对抗下技术动作扎实稳定、切入与清空间干脆利落、攻防战术执行清晰、场边呼应积极',
    descEn:
      'Anchored in solid technique under contact, crisp cutting & clearing, clear tactical execution, and active sideline talk',
    goalsZh: DEFAULT_GOAL_DESCRIPTIONS,
    goalsEn: DEFAULT_GOAL_DESCRIPTIONS_EN,
  },
  {
    id: 'elite_competitor',
    nameZh: '竞技巅峰',
    nameEn: 'Elite Competitor',
    badgeZh: '🏆 赛会主力',
    badgeEn: '🏆 Elite Competitor',
    descZh: '锚定在高强度赛会多场次稳定统治力、高压破防与大局阅读、关键分大心脏及卓越飞盘精神典范',
    descEn:
      'Anchored in multi-game tournament dominance, high-pressure break-marks, clutch composure, and exemplary SOTG leadership',
    goalsZh: eliteGoals.zh,
    goalsEn: eliteGoals.en,
  },
] as const;

/**
 * 12 项能力默认场上微契约动作模板（If-Then Cue，Spec §2.2）
 */
export const DEFAULT_MICRO_PACT_TEMPLATES: Record<AbilityId, { zh: string; en: string }> = {
  running_jumping: {
    zh: '每次发起深远端冲刺追盘时 → 保持第一步全力蹬地爆发并紧盯最高争盘点',
    en: 'Whenever launching into a deep sprint chase → Drive hard with the first explosive stride and track the disc apex',
  },
  agility: {
    zh: '每次急停变向或贴身防守时 → 降低重心两步内完成制动并保持躯干直立',
    en: 'Whenever executing a sharp cut or tight mark → Lower center of gravity to decelerate within 2 steps while keeping torso upright',
  },
  endurance: {
    zh: '每个长回合防守或分间走回落位时 → 连续三次鼻吸口呼腹式呼吸快速重置心率',
    en: 'Whenever walking back after a long grueling point → Take 3 deep diaphragmatic reset breaths to swiftly restore heart rate',
  },
  spatial_awareness: {
    zh: '每次切入未获盘后 → 默数 2 秒内果断加速清出持盘人正面走廊',
    en: 'Whenever a cut is not targeted → Decisively accelerate out within 2 seconds to clear the active throwing lane',
  },
  timing: {
    zh: '每次准备空切启动前 → 确认持盘人转头面向自己并建立眼神连接的瞬间再全速启动',
    en: 'Whenever preparing an active cut → Launch at top speed only the moment the thrower turns and makes eye contact',
  },
  game_iq: {
    zh: '每次接盘后数 Stall 3 前 → 先扫一眼深远端与突破侧最安全空当，不盲目强行出长盘',
    en: 'Whenever receiving the disc before stall 3 → Scan open deep and break lanes first, never forcing low-percentage hucks',
  },
  throwing: {
    zh: '每次遭遇高压盯防或侧逆风时 → 压低重心加大转速，优先用低平突破盘找接盘手胸前提前量',
    en: 'Whenever facing tight mark pressure or gusty wind → Drop posture to amplify spin, releasing low break throws into leading chest pockets',
  },
  catching: {
    zh: '每次面对对抗盘或落地盘时 → 只要条件允许一律双手合抱（Clap Catch）坚决收盘至胸口',
    en: 'Whenever contesting discs or catching through contact → Attack with two-handed clap catches and tuck securely into the chest',
  },
  marking: {
    zh: '每次对持盘人报 Stall 计数时 → 碎步保持半步距离，双臂动态张开绝不被第一次虚晃晃跳',
    en: 'Whenever marking and counting stall → Maintain half-step spacing with choppy feet and dynamic arms, never biting on first fakes',
  },
  defending: {
    zh: '每次无球跟防切入者时 → 侧身半步卡住外线有利身位，留出余光兼顾持盘人出盘动作',
    en: 'Whenever trailing an off-ball cutter → Leverage outside positioning by half a step while keeping peripheral vision on the thrower',
  },
  teamwork: {
    zh: '无论场上还是场边观赛时 → 见盘升空必喊 "UP"，见 Force 漂移必连续提醒防线方向',
    en: 'Whenever on field or sideline → Shout "UP" on every deep launch and continuously reinforce the active Force call',
  },
  mentality: {
    zh: '每次出现失误、争议 Call 或丢分瞬间 → 先做一次深长呼气，向队友比个鼓励手势再专注投入下一防',
    en: 'Whenever encountering a turnover, call, or scored point → Take one long exhale, flash an encouraging sign to teammates, and lock into defense',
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

/**
 * 根据 ID 获取心境原型预设
 */
export function getHorizonArchetypePresetById(
  id: HorizonArchetypeId,
): HorizonArchetypePreset | undefined {
  return HORIZON_ARCHETYPE_PRESETS.find((preset) => preset.id === id);
}
