import type { ReactNode } from 'react';

/**
 * Ultimate Wheel v3 全局领域模型与跨模块冻结接口契约
 * 注意：本文件在阶段一冻结，保留 v2 全部导出向后兼容并增量扩展 v3 协议契约。
 */

/** 四大核心维度标识 */
export type AbilityCategory = 'athleticism' | 'awareness' | 'technique' | 'mind';

/** 四大核心维度竞技缩写代号 */
export type PillarCode = 'ATH' | 'AWR' | 'TEC' | 'MNT';

/** 12 项核心飞盘能力固定顺时针 ID 序列（12 点钟方向起） */
export const ABILITY_IDS = [
  'running_jumping',
  'agility',
  'endurance',
  'spatial_awareness',
  'timing',
  'game_iq',
  'throwing',
  'catching',
  'marking',
  'defending',
  'teamwork',
  'mentality',
] as const;

/** 单项能力 ID 字面量联合类型 */
export type AbilityId = (typeof ABILITY_IDS)[number];

/** 单项飞盘能力元数据定义 */
export interface AbilityDefinition {
  /** 与旧版完全一致的能力唯一标识 */
  id: AbilityId;
  /** 顺时针排布序号 0..11 */
  order: number;
  /** 所属维度 */
  category: AbilityCategory;
  /** 所属维度三位竞技代号 */
  pillar: PillarCode;
  /** 中文名称 */
  nameZh: string;
  /** 英文名称 */
  nameEn: string;
  /** 中文能力阐释 */
  descZh: string;
  /** 英文能力阐释 */
  descEn: string;
  /** 深度盲评时的飞盘实战场景自检微问句（中文） */
  diagnosticZh?: string;
  /** 深度盲评时的飞盘实战场景自检微问句（英文） */
  diagnosticEn?: string;
}

/** 理想心境原型预设 ID */
export type HorizonArchetypeId =
  | 'pickup_joy'
  | 'club_contender'
  | 'elite_competitor'
  | 'custom';

/** 理想篇章（Horizon Chapter）：锁定某一成长阶段的 10 分理想标尺 */
export interface HorizonChapter {
  /** 篇章唯一标识（如 "chapter_1"） */
  id: string;
  /** 递增篇章序号 1, 2, 3... */
  chapterNumber: number;
  /** 篇章标题（如 "第一篇章 · 初心校准"） */
  title: string;
  /** 关联的心境原型预设 ID */
  archetypeId: HorizonArchetypeId;
  /** ISO-8601 开启时间戳 */
  createdAt: string;
  /** 这一阶段想成为怎样的自己（愿景寄语） */
  visionNote?: string;
  /** 开启篇章时的 12 项 10 分理想定义快照 */
  tenPointSnapshot?: Partial<Record<AbilityId, string>>;
}

/** 场上微契约（升级版微焦点：能力 + 场景触发微动作 If-Then Cue） */
export interface MicroPact {
  /** 关联的核心飞盘能力 ID */
  abilityId: AbilityId;
  /** 场景触发与微动作承诺（如 "每次切入未获盘 → 2秒内果断加速清出正面走廊"） */
  cueAndAction: string;
  /** ISO-8601 创建或更新时间戳 */
  createdAt: string;
}

/** 10 秒草地脉冲体感随记 */
export interface FieldPulseNote {
  /** 脉冲随记唯一标识 */
  id: string;
  /** 关联的核心飞盘能力 ID */
  abilityId: AbilityId;
  /** ISO-8601 记录时间戳 */
  createdAt: string;
  /** 简短场上体感随记正文 */
  note: string;
  /** 记录时所属的理想篇章序号 */
  chapterNumber?: number;
}

/** 个人理想锚点四个关键分值档位 */
export type GoalTier = 3 | 5 | 7 | 10;

/** 四个关键分值档位对应的场景化描述 */
export type GoalDescriptions = Partial<Record<GoalTier, string>>;

/** 评估模式类型：深度正念复盘或日常快速校准 */
export type AssessmentType = 'deep' | 'quick';

/** 单次评估完整记录（对应 IndexedDB assessments 表） */
export interface AssessmentRecord {
  /** 唯一标识 */
  id: string;
  /** ISO-8601 创建时间戳 */
  createdAt: string;
  /** 评估类型 */
  type: AssessmentType;
  /** 12 项能力得分映射：abilityId -> 0..10（0.5 步长） */
  scores: Record<string, number>;
  /** 各能力随笔记录：abilityId -> 随笔文本 */
  notes: Record<string, string>;
  /** 本次整体感受随笔 */
  overallNote?: string;
  /** AI 教练完整 Markdown 报告 */
  aiAnalysisContent?: string;
  /** AI 报告生成时间戳（ISO-8601） */
  aiAnalysisGeneratedAt?: string;
  /** AI 报告摘要段落 */
  aiAnalysisSummary?: string;
  /** 35 字以内专属球员判词（可手动编辑，供分享卡使用） */
  aiVerdict?: string;
  /** 本次评估后锁定的 1~3 项微焦点能力 ID */
  microFocusIds?: string[];
  /** 评估所属理想篇章 ID */
  chapterId?: string;
  /** 评估所属理想篇章序号 */
  chapterNumber?: number;
  /** 是否在净心盲评（无锚定）模式下完成 */
  isBlindAssessed?: boolean;
  /** AI 教练提取的苏格拉底灵魂一问 */
  socraticQuestion?: string;
  /** 玩家针对灵魂一问写下的本地自省回应 */
  socraticReply?: string;
  /** AI 教练对玩家自省回应的单轮温暖回响 */
  coachFollowUp?: string;
}

/** 单项能力的个人目标锚点设定（对应 IndexedDB goalSettings 表） */
export interface GoalSettingRecord {
  /** 能力 ID */
  abilityId: string;
  /** 3 / 5 / 7 / 10 分档位的目标描述 */
  scoreDescriptions: GoalDescriptions;
}

/** 场上位置角色 */
export type PlayerRole = 'Handler' | 'Cutter' | 'Hybrid' | '';

/** 纯本地可选填玩家名片（供分享工坊与壳层徽章使用） */
export interface PlayerProfile {
  /** 玩家昵称 */
  nickname: string;
  /** 背号（如 "25"） */
  jerseyNumber: string;
  /** 场上角色 */
  role: PlayerRole;
  /** 所属球队或俱乐部名称 */
  teamName: string;
  /** 本地居中正方形裁切压缩后的头像 Base64 DataURL */
  avatarDataUrl?: string;
}

/** 雷达图预设配色四大美学系列标识 */
export type RadarThemeSeries = 'oriental' | 'nature' | 'editorial' | 'arena';

/** 雷达图配色主题配置（对应 12 套高定预设主题及用户自定义主题） */
export interface RadarThemeConfig {
  /** 主题 ID（预设为 preset_1..preset_12，兼容旧版 preset_13..preset_16） */
  id: string;
  /** 中文主题名 */
  name: string;
  /** 英文主题名 */
  nameEn?: string;
  /** 所属美学系列分组（仅系统高定预设包含） */
  series?: RadarThemeSeries;
  /** 中文色彩意境短笺 */
  descZh?: string;
  /** 英文色彩意境短笺 */
  descEn?: string;
  /** 是否为用户自定义主题 */
  isCustom: boolean;
  /** 是否为系统默认主题 */
  isDefault?: boolean;
  /** 身体维度基准 Hex 颜色 "#RRGGBB" */
  athleticismColor: string;
  /** 意识维度基准 Hex 颜色 "#RRGGBB" */
  awarenessColor: string;
  /** 技术维度基准 Hex 颜色 "#RRGGBB" */
  techniqueColor: string;
  /** 心灵维度基准 Hex 颜色 "#RRGGBB" */
  mindColor: string;
}

/** 飞盘之轮渲染几何风格：十二边形等腰梯形阶梯花瓣 vs 经典闭合多边形 */
export type RadarChartStyle = 'stepped' | 'polygon';

/** 飞盘选手能力卡三大高定海报模板 */
export type ShareCardTemplate = 'obsidian-pro' | 'editorial-paper' | 'growth-overlay';

/** 分值展示分制：SYNC 理想契合百分制 / OVR 竞技百分制 / 0-10 经典十分制 */
export type ScoreScaleMode = 'sync-100' | 'ovr-100' | 'classic-10';

/** 界面外观主题模式 */
export type ThemeMode = 'light' | 'dark' | 'system';

/** 解析后的实际界面亮暗态 */
export type ResolvedThemeMode = 'light' | 'dark';

/** 界面语言代码 */
export type LanguageCode = 'zh' | 'en';

/** 应用顶层视图路由标识（v3 新增 'team' 零后端球队星盘工坊） */
export type AppRoute =
  | 'welcome'
  | 'guide'
  | 'dashboard'
  | 'assess'
  | 'history'
  | 'share'
  | 'team'
  | 'goals'
  | 'settings';

/** 支持的 8 大 AI 服务商标识 */
export type AiProviderId =
  | 'glmFree'
  | 'siliconflow'
  | 'deepseek'
  | 'kimi'
  | 'glm'
  | 'aliyun'
  | 'openai'
  | 'gemini';

/** AI 服务商预设元数据配置 */
export interface AiProviderConfig {
  /** 服务商唯一标识 */
  id: AiProviderId;
  /** 中文名称 */
  nameZh: string;
  /** 英文名称 */
  nameEn: string;
  /** 默认 API 基础地址 */
  baseUrl: string;
  /** 默认接口路径（如 /chat/completions） */
  endpointPath: string;
  /** 默认推荐模型名 */
  defaultModel: string;
  /** 可选预设模型列表 */
  models: string[];
  /** 是否为依赖 VITE_GLM_FREE_KEY 的内置免费通道 */
  isBuiltInFree?: boolean;
  /** 获取 API Key 的官方指引链接 */
  apiKeyUrl?: string;
  /** 中文说明 */
  descriptionZh?: string;
  /** 英文说明 */
  descriptionEn?: string;
}

/** 用户本地保存的 AI 教练连接与生成参数 */
export interface AiUserSettings {
  /** 当前选中的服务商 */
  providerId: AiProviderId;
  /** 当前服务商自有 API Key（仅存本地 IndexedDB） */
  apiKey: string;
  /** 按服务商分别记忆的自有 API Key 字典 */
  customApiKeys?: Partial<Record<AiProviderId, string>>;
  /** 模型名称 */
  model: string;
  /** API Base URL */
  baseUrl: string;
  /** 接口路径 */
  endpointPath: string;
  /** 采样温度 0.0 ~ 1.5 */
  temperature: number;
  /** 最大生成 Token 数 */
  maxTokens: number;
  /** 自定义教练 System Prompt（留空则使用默认温和教练协议） */
  customSystemPrompt?: string;
}

/** 本地缓存与导出的 AI 分析报告记录 */
export interface AiReportRecord {
  /** 报告唯一 ID */
  id: string;
  /** 创建时间 ISO-8601 */
  createdAt: string;
  /** 更新时间 ISO-8601 */
  updatedAt: string;
  /** 结构版本号 */
  version: number;
  /** 关联评估记录 ID */
  assessmentId: string;
  /** 输入指纹 SHA-256 哈希 */
  inputHash: string;
  /** Markdown 正文 */
  content: string;
  /** 状态：generating | completed | failed */
  status: 'generating' | 'completed' | 'failed';
  /** 使用的模型名称 */
  aiModel: string;
  /** 解析出的 <=35 字判词 */
  verdict?: string;
  /** 解析出的摘要 */
  summary?: string;
  /** 推荐微焦点能力 ID 列表 */
  suggestedMicroFocusIds?: string[];
  /** 解析出的苏格拉底灵魂一问 */
  socraticQuestion?: string;
  /** 解析出的结构化微契约提案 */
  suggestedMicroPacts?: Array<{ abilityId: AbilityId; cueAndAction: string }>;
  /** 错误信息 */
  error?: string;
  /** 生成耗时（毫秒） */
  generationTimeMs?: number;
  /** API 参数快照 */
  apiParameters?: Record<string, string | number | boolean>;
  /** 标签列表 */
  tags?: string[];
}

/** 从 AI 流式或完整 Markdown 中结构化提取的教练结果 */
export interface ParsedAiCoachOutput {
  /** <=35 字凝练球员判词 */
  verdict: string;
  /** 总体洞察首段摘要 */
  summary: string;
  /** 识别出的 1~3 项推荐微焦点能力 ID */
  suggestedMicroFocusIds: AbilityId[];
  /** 针对分值反差或随笔提出的苏格拉底式灵魂一问 */
  socraticQuestion: string;
  /** 结构化微契约提案列表（能力 ID + 场景触发微动作） */
  suggestedMicroPacts: Array<{ abilityId: AbilityId; cueAndAction: string }>;
  /** 原始或清理后的完整 Markdown 内容 */
  markdown: string;
}

/** 应用全局偏好设置 */
export interface AppPreferences {
  /** 亮暗主题偏好 */
  themeMode: ThemeMode;
  /** 界面双语偏好 */
  language: LanguageCode;
  /** 当前选中的雷达图配色主题 ID */
  radarThemeId: string;
  /** 当前选中的雷达图几何渲染风格 */
  radarStyle: RadarChartStyle;
  /** 是否已完成首次 4 幕理念导览 */
  hasCompletedOnboarding: boolean;
  /** 海报工坊默认分制 */
  defaultScoreScale: ScoreScaleMode;
  /** 已关闭深度校准提醒对应的最新评估 ID */
  dismissedRecalibrationAssessmentId?: string;
}

/** 单次评估派生的全部核心数学指标 */
export interface AssessmentMetrics {
  /** 12 项总分 [0, 120]（保留 1 位小数） */
  totalScore: number;
  /** 12 项算术均分 [0, 10]（保留 1 位小数） */
  averageScore: number;
  /** 球员卡总评 OVR / SYNC = Math.round(averageScore * 10) [0, 100] */
  ovrScore: number;
  /** 非对称角色感知圆融度 / 均衡指数 Balance % [0, 100] */
  balanceScore: number;
  /** 12 项能力中位数基准 [0, 10] */
  medianScore: number;
  /** 相对中位数显著凹陷的结构性待补强能力列表（最多前 3 项） */
  structuralDents: AbilityId[];
  /** 四大维度十分制均分 [0, 10]（保留 1 位小数） */
  categoryScores: Record<AbilityCategory, number>;
  /** 四大维度百分制竞技分 [0, 100] */
  pillarRatings: Record<PillarCode, number>;
}

/** 二维平面坐标点 */
export interface Point2D {
  x: number;
  y: number;
}

/** 单个扇区某一阶等腰梯形几何描述 */
export interface PetalTrapezoid {
  /** 阶序号 1..10 */
  step: number;
  /** 是否为 0.5 分半高阶 */
  isHalf: boolean;
  /** 梯形四个顶点（严格位于十二边形直线弦与微缝内缩射线上） */
  vertices: [Point2D, Point2D, Point2D, Point2D];
  /** 可直接赋给 SVG <polygon points="..." /> 的坐标串 */
  svgPoints: string;
  /** 外侧直线弦两端点（供最外阶高亮描边使用） */
  outerChord: [Point2D, Point2D];
}

/** 外圈无遮挡能力标签与高分内嵌分值排版锚点 */
export interface WheelLabelAnchor {
  /** 顺时针序号 0..11 */
  index: number;
  /** 扇区中心角度（度，-90 起） */
  angleDeg: number;
  /** 外圈标签锚点 X（1.16 * R） */
  x: number;
  /** 外圈标签锚点 Y（1.16 * R） */
  y: number;
  /** SVG / Canvas 水平对齐语义 */
  textAnchor: 'start' | 'middle' | 'end';
  /** 垂直对齐基线参考 */
  verticalAlign: 'top' | 'middle' | 'bottom';
  /** 海报模式下高分花瓣（>=5.0）在 0.68 * R 处的内嵌分值坐标 */
  innerBadgePoint: Point2D;
}

/** 交互式正十二边形飞盘之轮组件属性契约 */
export interface UltimateWheelChartProps {
  /** 当前 12 项能力得分映射 */
  scores: Record<string, number>;
  /** 可选历史对比评估得分映射（绘制底层灰阶虚线叠影轮） */
  comparisonScores?: Record<string, number>;
  /** 雷达图配色主题 */
  theme: RadarThemeConfig;
  /** 渲染风格：阶梯梯形花瓣或经典多边形（默认 'stepped'） */
  styleMode?: RadarChartStyle;
  /** 当前界面亮暗态（决定 OKLCH 浅色/深色阶梯插值曲线，默认 'light'） */
  isDark?: boolean;
  /** 当前高亮选中的能力 ID */
  selectedAbilityId?: string | null;
  /** 点击或激活某一能力扇区的回调 */
  onSelectAbility?: (abilityId: AbilityId) => void;
  /** 本周期锁定的微焦点能力 ID 列表（外圈展示微焦点印记） */
  microFocusIds?: string[];
  /** 紧凑模式（用于手机吸顶迷你实时轮与时间轴缩略轮） */
  compact?: boolean;
  /** 是否启用平滑生长过渡动画（默认 true） */
  animated?: boolean;
  /** 显示语言（默认 'zh'） */
  language?: LanguageCode;
  /** 可选外部注入的 12 项能力定义（未传时使用内置标准顺时针定义） */
  abilities?: readonly AbilityDefinition[];
  /** 画布尺寸（SVG viewBox 基准像素，默认紧凑态 220 / 标准态 520） */
  size?: number;
  /** 自定义附加类名 */
  className?: string;
}

/** 1080×1440 高分屏球员卡 Canvas 2D 渲染参数契约 */
export interface ShareCardRenderOptions {
  /** 海报模板标识 */
  template: ShareCardTemplate;
  /** 主评估记录 */
  assessment: AssessmentRecord;
  /** 历史对比评估记录（growth-overlay 模板使用） */
  comparisonAssessment?: AssessmentRecord | null;
  /** 玩家名片信息 */
  playerProfile: PlayerProfile;
  /** 雷达图配色主题 */
  theme: RadarThemeConfig;
  /** 雷达图几何风格（默认 'stepped'） */
  styleMode?: RadarChartStyle;
  /** 分制模式：0-99 竞技百分制或 0-10 经典十分制 */
  scoreScale: ScoreScaleMode;
  /** 自定义覆盖的一句判词（<=35 字） */
  verdictText?: string;
  /** 可选理想篇章铭牌文案（如 "CH.1 · 初心校准"） */
  chapterBadgeText?: string;
  /** 海报界面语言（默认 'zh'） */
  language?: LanguageCode;
  /** 可选外部注入的 12 项能力定义 */
  abilities?: readonly AbilityDefinition[];
}

/** 响应式导航壳层属性契约 */
export interface AppShellProps {
  /** 当前激活路由 */
  activeRoute: AppRoute;
  /** 路由跳转回调 */
  onNavigate: (route: AppRoute) => void;
  /** 可选路由分片预加载回调（导航项悬停或聚焦时按需触发） */
  onPrefetchRoute?: (route: AppRoute) => void;
  /** 当前解析后的实际亮暗主题 */
  resolvedTheme: ResolvedThemeMode;
  /** 当前主题设置模式 */
  themeMode?: ThemeMode;
  /** 一键切换亮暗主题回调 */
  onToggleTheme: () => void;
  /** 当前界面语言 */
  language: LanguageCode;
  /** 一键切换中英语言回调 */
  onToggleLanguage: () => void;
  /** 可选当前玩家名片（展示侧栏/顶栏轻量玩家徽章） */
  playerProfile?: PlayerProfile;
  /** 主舞台子视图 */
  children: ReactNode;
}

/** 旧版 Flutter version: 1 备份 JSON 中的单条评估原始结构 */
export interface LegacyV1AssessmentJson {
  id?: string;
  createdAt?: string;
  /** 旧版枚举索引：0 -> 'deep', 1 -> 'quick'（亦兼容字符串） */
  type?: number | string;
  scores?: Record<string, number>;
  notes?: Record<string, string>;
  overallNote?: string | null;
  aiAnalysisContent?: string | null;
  aiAnalysisGeneratedAt?: string | null;
  aiAnalysisSummary?: string | null;
}

/** 旧版 Flutter version: 1 备份 JSON 中的目标设定原始结构 */
export interface LegacyV1GoalSettingJson {
  abilityId?: string;
  /** 旧版键为字符串 "3" | "5" | "7" | "10" */
  scoreDescriptions?: Record<string, string>;
}

/** 旧版 Flutter version: 1 备份 JSON 中的 AI 报告原始结构 */
export interface LegacyV1AiReportJson {
  id?: string;
  createdAt?: string;
  updatedAt?: string;
  version?: number;
  assessmentId?: string;
  inputHash?: string;
  content?: string | null;
  /** 旧版枚举索引：0 -> generating, 1 -> completed, 2 -> failed */
  status?: number | string;
  error?: string | null;
  aiModel?: string;
  apiParameters?: Record<string, unknown>;
  generationTimeMs?: number | null;
  tags?: string[];
  isCached?: boolean;
  cachedAt?: string | null;
}

/** 旧版 Flutter BackupService 导出的 version: 1 顶层 JSON 载荷 */
export interface BackupPayloadV1 {
  version: 1;
  exportDate?: string;
  assessments?: LegacyV1AssessmentJson[];
  goalSettings?: LegacyV1GoalSettingJson[];
  aiReports?: LegacyV1AiReportJson[];
}

/** 新版 Web 导出的向后兼容顶层 JSON 备份载荷（兼容 v2 / v3 扩展字段） */
export interface BackupPayloadV2 {
  version: 2;
  exportDate: string;
  assessments: AssessmentRecord[];
  goalSettings: GoalSettingRecord[];
  aiReports: AiReportRecord[];
  customThemes: RadarThemeConfig[];
  playerProfile: PlayerProfile;
  activeMicroFocusIds: string[];
  preferences: Partial<AppPreferences>;
  /** v3 增量：理想篇章历史列表 */
  chapters?: HorizonChapter[];
  /** v3 增量：当前激活的场上微契约列表 */
  activeMicroPacts?: MicroPact[];
  /** v3 增量：10 秒草地脉冲体感随记列表 */
  fieldPulses?: FieldPulseNote[];
  /** v3 增量：球队星盘本地沙盒胶囊码列表 */
  teamCapsules?: string[];
}

/** 无状态轮子胶囊紧凑载荷（UTF-8 JSON -> Base64URL 编码为 UW3.<payload>） */
export interface WheelCapsulePayload {
  /** 协议版本号（固定为 3） */
  v: 3;
  /** 玩家昵称（空则回退匿名盘友） */
  n: string;
  /** 可选背号 */
  j?: string;
  /** 可选场上角色 */
  r?: PlayerRole;
  /** 可选理想篇章序号 */
  c?: number;
  /** 评估日期字符串（YYYY-MM-DD） */
  d: string;
  /** 长度严格为 12 的 0..10 分值数组（对应 ABILITY_IDS 0..11） */
  s: number[];
  /** 可选 1~3 项微焦点在 ABILITY_IDS 中的索引 (0..11) */
  f?: number[];
}

/** 解析后的单名队员轮子胶囊实体 */
export interface TeamMemberCapsule {
  /** 队员去重标识（如 nickname#jersey） */
  id: string;
  /** 原始 UW3. 胶囊字符串 */
  rawCode: string;
  /** 队员昵称 */
  nickname: string;
  /** 背号 */
  jerseyNumber: string;
  /** 场上位置角色 */
  role: PlayerRole;
  /** 所属理想篇章序号 */
  chapterNumber: number;
  /** 评估日期 YYYY-MM-DD */
  dateStr: string;
  /** 12 项能力得分映射 */
  scores: Record<AbilityId, number>;
  /** 本周期微焦点能力 ID 列表 */
  microFocusIds: AbilityId[];
  /** 派生核心数学指标（含角色感知圆融度） */
  metrics: AssessmentMetrics;
}

/** 球队星盘无排行榜互补镜像搭档推荐对 */
export interface SynergyPair {
  /** 搭档组合唯一标识 */
  id: string;
  /** 队员 A 显示名 */
  memberA: string;
  /** 队员 B 显示名 */
  memberB: string;
  /** 是否为双向镜像互助（双方强项互哺对方微契约） */
  isMutual: boolean;
  /** 队员 A 可赋能队员 B 的能力项列表 */
  aHelpsBOn: AbilityId[];
  /** 队员 B 可赋能队员 A 的能力项列表 */
  bHelpsAOn: AbilityId[];
  /** 中文温和结对建议摘要 */
  summaryZh: string;
  /** 英文温和结对建议摘要 */
  summaryEn: string;
}

/** 零后端球队星盘合盘生态分析报告 */
export interface TeamConstellationReport {
  /** 入池参评队员人数 */
  memberCount: number;
  /** 全队 12 项算术均分映射 */
  teamMeanScores: Record<AbilityId, number>;
  /** 全队均值派生的核心指标 */
  teamMetrics: AssessmentMetrics;
  /** 各场上角色人数分布统计 */
  roleCounts: Record<'Handler' | 'Cutter' | 'Hybrid' | 'Unset', number>;
  /** 各场上角色子群的 12 项算术均分映射 */
  roleMeanScores: Partial<Record<'Handler' | 'Cutter' | 'Hybrid', Record<AbilityId, number>>>;
  /** 团队集体优势长板 Top 3 */
  collectiveStrengths: AbilityId[];
  /** 全队共性凹陷 / 冬训优先补强项 Top 3 */
  trainingPriorities: AbilityId[];
  /** 无排行榜互补镜像搭档推荐列表 */
  synergyPairs: SynergyPair[];
}
