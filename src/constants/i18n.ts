import type { LanguageCode } from '../types/domain';

/**
 * 完整多语言词条键值字典
 */
export const I18N = {
  zh: {
    // 品牌与全局
    appTitle: 'Ultimate Wheel · 飞盘之轮',
    appSubtitle: '与理想中的自己对话 · 极限飞盘个人能力评估与成长追踪',
    brandSlogan: '认识自己 · 理解自己 · 放过自己',

    // 导航
    navDashboard: '轮子主页',
    navAssess: '互动评估',
    navHistory: '时光回溯',
    navShare: '球员卡工坊',
    navGoals: '目标锚点',
    navSettings: '系统设置',
    navGuide: '哲学指南',
    navWelcome: '导览',
    themeDay: '昼省 · 宣纸编辑',
    themeNight: '夜芒 · 黑曜实验',
    themeSystem: '跟随系统',
    langZh: '简体中文',
    langEn: 'English',

    // 仪表盘
    dashboardEmptyTitle: '花 15 分钟，与理想中的自己进行第一次对话',
    dashboardEmptyDesc: '在 12 瓣飞盘之轮中倾听当下的状态，看见优势与短板，找寻属于你的圆融平衡。',
    dashboardStartFirstAssess: '开启初次正念评估',
    dashboardQuickAssess: '日常快速更新',
    dashboardDeepAssess: '深度正念复盘',
    dashboardGenerateCard: '生成球员卡',
    dashboardMetricAvg: '总均分',
    dashboardMetricBalance: '圆融度',
    dashboardMetricTotal: '总分',
    dashboardMicroFocusTitle: '本周期微焦点',
    dashboardMicroFocusDesc: '贪多嚼不烂，聚焦 1~3 项能力，让生长在日常中自然发生',
    dashboardMicroFocusEmpty: '当前尚未锁定微焦点，点击右侧或完成评估后一键选定',
    dashboardCategoriesTitle: '四维竞技能力分布',
    dashboardLastChange: '较上次',
    dashboardNoChange: '持平',
    dashboardDaysAgo: '天前',
    dashboardRecalibrationTitle: '深度正念复盘提醒',
    dashboardRecalibrationDesc: '距离上次深度评估已过去较长时间或累计了多次快评，建议花 15 分钟重新校准个人理想锚点。',
    dashboardRecalibrationAction: '前往深度评估',
    dashboardRecalibrationDismiss: '稍后再说',

    // 评估台
    assessStudioTitle: '「实时生长之轮」互动评估台',
    assessModeStream: '单页流式评估',
    assessModeStages: '4 幕沉浸评估',
    assessStage: '幕',
    assessGhostAnchor: '上次分值虚影',
    assessCurrentScore: '当前得分',
    assessDeltaFromLast: '较上次变化',
    assessNoteDrawer: '随笔手记',
    assessNotePlaceholder: '我还欠缺什么？与理想态的具体差距在哪里？写下当下的心境与思考...',
    assessOverallNoteTitle: '本次评估整体感受随笔 (可选)',
    assessOverallNotePlaceholder: '记录此时此刻的比赛状态、体能心境或生活背景...',
    assessSaveButton: '保存本次评估记录',
    assessSaving: '正在保存记录...',
    assessSaveSuccess: '评估记录保存成功',
    assessCeremonyTitle: '生长之轮已记录',
    assessCeremonySubtitle: '看见短板，也接纳当下；顺其自然，步步前行。',
    assessCeremonyViewCard: '前往球员卡工坊分享',
    assessCeremonyBackHome: '返回主页',
    assessTierHint: '理想锚点参考',

    // 时光回溯
    historyTitle: '时光回溯与成长演进',
    historyTabTimeline: '时间轴记录',
    historyTabCompare: '双轮叠影对比',
    historyTabTrends: '能力演进趋势',
    historyEmpty: '暂无评估历史记录',
    historyCompareSelectBaseline: '基准评估 (历史)',
    historyCompareSelectCurrent: '当前评估 (较新)',
    historyTopGains: '生长显著 Top 3',
    historyTopDrops: '值得留意 Top 3',
    historyNetOvrChange: '总评净变化',
    historyNetBalanceChange: '圆融度净变化',
    historyTrendRangeMonth: '近 1 月',
    historyTrendRangeQuarter: '近 3 月',
    historyTrendRangeYear: '近 1 年',
    historyTrendRangeAll: '全部',
    historyTrendDimOverall: '总均分 (0-10)',
    historyTrendDimBalance: '圆融度 (0-100%)',
    historyTrendDimCategories: '四大维度 (0-10)',
    historyTrendDimCustom: '自选子能力 (0-10)',

    // 球员卡工坊
    shareStudioTitle: '飞盘选手能力卡工坊',
    shareTemplateObsidian: '暗夜竞技球员卡',
    shareTemplateEditorial: '纸本典藏画报卡',
    shareTemplateGrowth: '时光叠影成长卡',
    shareProfileSection: '玩家名片设定 (仅本地保存)',
    shareNickname: '选手昵称',
    shareJerseyNumber: '背号 (如 25)',
    shareRole: '场上位置',
    shareRoleHandler: '控盘手 (Handler)',
    shareRoleCutter: '接盘手 (Cutter)',
    shareRoleHybrid: '全能手 (Hybrid)',
    shareTeamName: '所属球队/俱乐部',
    shareAvatarUpload: '上传选手头像',
    shareScaleMode: '分制显示模式',
    shareScaleOvr: '0-99 竞技百分制',
    shareScaleClassic: '0-10 经典十分制',
    shareVerdictLabel: '专属球员判词 (≤35字)',
    shareVerdictPlaceholder: '输入一句凝练风骨的个人金句判词...',
    shareDownloadPng: '下载超清海报 PNG (1080×1440)',
    shareWebShare: '系统一键分享',
    shareGenerating: '正在排版渲染...',

    // 目标与设置
    settingsTitle: '个人目标锚点与系统设置',
    goalsEditorTitle: '12 项核心能力个人 10 分理想定义器',
    goalsEditorDesc: '自定义每一项能力在 3 / 5 / 7 / 10 分时在你心中的具体场景化标准。',
    goalsResetCurrent: '重置此项为默认',
    goalsResetAll: '恢复全部 48 项默认标准',
    goalsSaved: '个人目标设定已保存',

    // AI 设置
    aiSettingsTitle: 'AI 飞盘教练连接配置',
    aiProviderSelect: '选择 AI 服务商',
    aiApiKey: 'API Key (自有密钥纯本地存储)',
    aiModel: '模型名称',
    aiBaseUrl: 'API 基础路径 (Base URL)',
    aiEndpointPath: '接口路径 (Endpoint)',
    aiTemperature: '采样温度 (Temperature)',
    aiMaxTokens: '最大输出 Token',
    aiCustomPrompt: '自定义教练 System Prompt (留空使用默认协议)',
    aiRestoreDefaults: '恢复默认 AI 参数',
    aiSavedNotice: 'AI 设置已在本地生效',

    // AI 教练面板
    aiCoachTitle: 'AI 飞盘正念教练复盘',
    aiCoachGenerate: '召唤 AI 教练复盘',
    aiCoachRegenerate: '重新分析',
    aiCoachGenerating: '教练正在通读你的评估数据...',
    aiCoachMissingKey: '未检测到免费密钥，请在「设置」中配置自有 API Key 或本地 .env.local',
    aiCoachError: 'AI 生成遇到阻碍，请检查网络或 API Key 状态',
    aiCoachAdoptMicroFocus: '一键将推荐项设为本周期微焦点',

    // 备份与迁移
    backupTitle: '纯本地数据安全与备份迁移',
    backupDesc: '所有评估记录、个人目标、玩家名片均存放在浏览器本地 IndexedDB，零云端上传。建议定期备份导出 JSON 文件。',
    backupExportV2: '导出完整备份 JSON (v2.0)',
    backupImport: '导入备份文件 (自动兼容 Flutter v1 与 v2)',
    backupImportSuccess: '备份数据导入成功，已无损同步',
    backupImportFailed: '备份导入失败，请检查文件是否为合法 JSON',
    backupClearAll: '清空本地全部数据',
    backupClearConfirm: '危险操作：确定要彻底清除本地所有评估记录、名片和自定义主题吗？此操作无法撤销！',
    backupClearedNotice: '本地所有数据已清空',

    // 通用操作与提示
    confirm: '确认',
    cancel: '取消',
    delete: '删除',
    edit: '编辑',
    save: '保存',
    reset: '重置',
    close: '关闭',
    copied: '已复制到剪贴板',
  },
  en: {
    // Brand & Global
    appTitle: 'Ultimate Wheel',
    appSubtitle: 'Dialogue with Your Ideal Self · Ultimate Frisbee Self-Assessment & Growth Tracking',
    brandSlogan: 'Know Yourself · Understand Yourself · Let It Flow',

    // Navigation
    navDashboard: 'Wheel Home',
    navAssess: 'Assess Studio',
    navHistory: 'Timeline',
    navShare: 'Player Card',
    navGoals: 'Goals',
    navSettings: 'Settings',
    navGuide: 'Philosophy',
    navWelcome: 'Welcome',
    themeDay: 'Day · Xuan Paper',
    themeNight: 'Night · Obsidian Lab',
    themeSystem: 'System',
    langZh: '简体中文',
    langEn: 'English',

    // Dashboard
    dashboardEmptyTitle: 'Take 15 minutes for your first dialogue with yourself',
    dashboardEmptyDesc: 'Listen to your current game across the 12-petal wheel, embrace strengths and growth areas, and discover circular harmony.',
    dashboardStartFirstAssess: 'Begin Mindfulness Assessment',
    dashboardQuickAssess: 'Quick Calibration',
    dashboardDeepAssess: 'Deep Review',
    dashboardGenerateCard: 'Create Player Card',
    dashboardMetricAvg: 'Avg Score',
    dashboardMetricBalance: 'Balance %',
    dashboardMetricTotal: 'Total',
    dashboardMicroFocusTitle: 'Active Micro-Focus',
    dashboardMicroFocusDesc: 'Stay agile by picking 1 to 3 priorities; let growth unfold naturally',
    dashboardMicroFocusEmpty: 'No micro-focus active yet. Pick from the right or complete an assessment to lock in',
    dashboardCategoriesTitle: 'Four Pillars Distribution',
    dashboardLastChange: 'vs Last',
    dashboardNoChange: 'Equal',
    dashboardDaysAgo: 'days ago',
    dashboardRecalibrationTitle: 'Deep Recalibration Reminder',
    dashboardRecalibrationDesc: 'It has been quite a while or several quick updates since your last deep review. Consider taking 15 minutes to recalibrate your standards.',
    dashboardRecalibrationAction: 'Start Deep Review',
    dashboardRecalibrationDismiss: 'Later',

    // Assess Studio
    assessStudioTitle: 'Live Growing Wheel Assess Studio',
    assessModeStream: 'Single Page Stream',
    assessModeStages: '4-Stage Immersion',
    assessStage: 'Stage',
    assessGhostAnchor: 'Last Score Ghost',
    assessCurrentScore: 'Current Score',
    assessDeltaFromLast: 'Delta vs Last',
    assessNoteDrawer: 'Notes & Reflections',
    assessNotePlaceholder: 'What is the gap? Where does it show on the field? Jot down your thoughts...',
    assessOverallNoteTitle: 'Overall Session Reflections (Optional)',
    assessOverallNotePlaceholder: 'Notes on tournament intensity, physical state, or life context...',
    assessSaveButton: 'Save Assessment',
    assessSaving: 'Saving assessment...',
    assessSaveSuccess: 'Assessment saved successfully',
    assessCeremonyTitle: 'Growth Wheel Recorded',
    assessCeremonySubtitle: 'Accept where you stand, embrace your growth areas, and move forward with peace.',
    assessCeremonyViewCard: 'Share in Player Card Studio',
    assessCeremonyBackHome: 'Return to Home',
    assessTierHint: 'Standard Benchmark Reference',

    // History
    historyTitle: 'Timeline & Growth Trends',
    historyTabTimeline: 'Timeline',
    historyTabCompare: 'Dual-Wheel Overlay',
    historyTabTrends: 'Long-term Trends',
    historyEmpty: 'No assessment records found',
    historyCompareSelectBaseline: 'Baseline (Older)',
    historyCompareSelectCurrent: 'Current (Newer)',
    historyTopGains: 'Top 3 Gains',
    historyTopDrops: 'Top 3 Areas to Watch',
    historyNetOvrChange: 'Net OVR Change',
    historyNetBalanceChange: 'Net Balance % Change',
    historyTrendRangeMonth: 'Past Month',
    historyTrendRangeQuarter: 'Past Quarter',
    historyTrendRangeYear: 'Past Year',
    historyTrendRangeAll: 'All Time',
    historyTrendDimOverall: 'Overall Avg (0-10)',
    historyTrendDimBalance: 'Balance % (0-100%)',
    historyTrendDimCategories: 'Four Pillars (0-10)',
    historyTrendDimCustom: 'Selected Abilities (0-10)',

    // Player Card
    shareStudioTitle: 'Ultimate Player Card Studio',
    shareTemplateObsidian: 'Obsidian Pro',
    shareTemplateEditorial: 'Editorial Paper',
    shareTemplateGrowth: 'Growth Overlay',
    shareProfileSection: 'Player Profile (Stored Locally Only)',
    shareNickname: 'Player Name',
    shareJerseyNumber: 'Jersey # (e.g. 25)',
    shareRole: 'Position Role',
    shareRoleHandler: 'Handler',
    shareRoleCutter: 'Cutter',
    shareRoleHybrid: 'Hybrid',
    shareTeamName: 'Club / Team Name',
    shareAvatarUpload: 'Upload Avatar',
    shareScaleMode: 'Score Scale Mode',
    shareScaleOvr: '0-99 Athletic OVR',
    shareScaleClassic: '0-10 Classic Decimal',
    shareVerdictLabel: 'Player Verdict Quote (≤35 chars)',
    shareVerdictPlaceholder: 'Enter a concise personal maxim...',
    shareDownloadPng: 'Download Ultra-HD PNG (1080×1440)',
    shareWebShare: 'Share via System',
    shareGenerating: 'Rendering canvas poster...',

    // Goals & Settings
    settingsTitle: 'Goals & App Settings',
    goalsEditorTitle: '12 Abilities 10-Point Ideal Definer',
    goalsEditorDesc: 'Define what 3 / 5 / 7 / 10 points specifically look like in your personal vision.',
    goalsResetCurrent: 'Reset to Default',
    goalsResetAll: 'Restore All 48 Defaults',
    goalsSaved: 'Goals saved successfully',

    // AI Settings
    aiSettingsTitle: 'AI Coach Configuration',
    aiProviderSelect: 'Select AI Provider',
    aiApiKey: 'API Key (Stored locally in IndexedDB only)',
    aiModel: 'Model Name',
    aiBaseUrl: 'Base URL',
    aiEndpointPath: 'Endpoint Path',
    aiTemperature: 'Temperature',
    aiMaxTokens: 'Max Tokens',
    aiCustomPrompt: 'Custom System Prompt (Leave blank for default)',
    aiRestoreDefaults: 'Restore Default AI Settings',
    aiSavedNotice: 'AI settings updated locally',

    // AI Coach Panel
    aiCoachTitle: 'AI Mindful Coach Review',
    aiCoachGenerate: 'Summon AI Coach Review',
    aiCoachRegenerate: 'Re-analyze',
    aiCoachGenerating: 'Coach is reading your assessment details...',
    aiCoachMissingKey: 'Free tier key not configured. Please add your own API Key in Settings or set .env.local',
    aiCoachError: 'AI request encountered an issue. Check connection or API key status.',
    aiCoachAdoptMicroFocus: 'Set recommendations as active micro-focus',

    // Backup & Migration
    backupTitle: 'Local Data Security & Backup Migration',
    backupDesc: 'All assessment records, personal goals, and player profile are stored purely in browser IndexedDB with zero server tracking. Back up regularly.',
    backupExportV2: 'Export Full Backup JSON (v2.0)',
    backupImport: 'Import Backup (v1.0 & v2.0 Lossless)',
    backupImportSuccess: 'Backup imported and merged successfully',
    backupImportFailed: 'Failed to import backup. Please check JSON format',
    backupClearAll: 'Clear All Local Data',
    backupClearConfirm: 'Danger: Are you sure you want to completely erase all local records, profiles, and custom themes? This cannot be undone!',
    backupClearedNotice: 'All local data has been cleared',

    // Common
    confirm: 'Confirm',
    cancel: 'Cancel',
    delete: 'Delete',
    edit: 'Edit',
    save: 'Save',
    reset: 'Reset',
    close: 'Close',
    copied: 'Copied to clipboard',
  },
} as const;

/**
 * 翻译键联合类型
 */
export type I18nKey = keyof (typeof I18N)['zh'];

/**
 * 针对指定语言环境创建翻译求值函数
 */
export function createTranslator(lang: LanguageCode) {
  const dictionary = I18N[lang] ?? I18N.zh;
  const fallbackDict = I18N.zh;

  return function t(key: I18nKey | string, fallbackText?: string): string {
    if (key in dictionary) {
      return (dictionary as Record<string, string>)[key] ?? '';
    }
    if (key in fallbackDict) {
      return (fallbackDict as Record<string, string>)[key] ?? '';
    }
    return fallbackText ?? key;
  };
}
