import { useId, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Check,
  Download,
  Eye,
  EyeOff,
  Palette,
  Plus,
  RotateCcw,
  Shield,
  Target,
  Trash2,
  Upload,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ABILITIES, CATEGORY_META, HORIZON_ARCHETYPE_PRESETS } from '../constants/abilities';
import type { HorizonArchetypeId } from '../types/domain';
import {
  PRESET_RADAR_THEMES,
  RADAR_THEME_SERIES_META,
  RADAR_THEME_SERIES_ORDER,
} from '../constants/themes';
import {
  AI_PROVIDERS,
  DEFAULT_COACH_SYSTEM_PROMPT,
  getFreeGlmApiKey,
} from '../constants/aiProviders';
import { createTranslator } from '../constants/i18n';
import type {
  AbilityCategory,
  AbilityId,
  AiProviderId,
  AiUserSettings,
  GoalTier,
  RadarChartStyle,
  RadarThemeConfig,
  ScoreScaleMode,
  ThemeMode,
} from '../types/domain';

interface GoalsAndSettingsPageProps {
  /** 初始激活子分区 */
  initialSection?: 'goals' | 'settings';
}

type SettingsSection = 'goals' | 'appearance' | 'ai' | 'backup';

/**
 * 个人目标锚点与系统设置页面组件
 */
export function GoalsAndSettingsPage({
  initialSection = 'goals',
}: GoalsAndSettingsPageProps) {
  const {
    preferences,
    updatePreferences,
    getGoalDescriptions,
    updateGoalSetting,
    resetSingleGoalSetting,
    resetAllGoalSettings,
    allRadarThemes,
    currentRadarTheme,
    selectRadarTheme,
    saveCustomRadarTheme,
    deleteCustomRadarTheme,
    aiSettings,
    updateAiSettings,
    exportBackupJson,
    importBackupJson,
    clearAllData,
    currentChapter,
    elevateHorizonChapter,
    applyHorizonArchetype,
  } = useApp();

  const isZh = preferences.language === 'zh';
  const t = createTranslator(preferences.language);

  // 当前激活子导航分区
  const [activeSection, setActiveSection] = useState<SettingsSection>(
    initialSection === 'goals' ? 'goals' : 'appearance',
  );

  // 1. 目标设定状态
  const [selectedAbilityId, setSelectedAbilityId] = useState<AbilityId>(
    ABILITIES[0]!.id,
  );
  const currentGoalTexts = getGoalDescriptions(selectedAbilityId);
  const [localGoals, setLocalGoals] = useState<Record<GoalTier, string>>({
    ...currentGoalTexts,
  });
  const [goalSaveNotice, setGoalSaveNotice] = useState(false);
  const [showResetAllConfirm, setShowResetAllConfirm] = useState(false);

  // 切换目标能力时同步本地草稿
  const handleSelectAbility = (id: AbilityId) => {
    setSelectedAbilityId(id);
    setLocalGoals({ ...getGoalDescriptions(id) });
  };

  const handleSaveGoal = async () => {
    await updateGoalSetting(selectedAbilityId, localGoals);
    setGoalSaveNotice(true);
    setTimeout(() => setGoalSaveNotice(false), 2000);
  };

  // 2. 自定义主题创建器状态
  const [isCreatingTheme, setIsCreatingTheme] = useState(false);
  const [customThemeName, setCustomThemeName] = useState('');
  const [customAthColor, setCustomAthColor] = useState('#3E8E82');
  const [customAwrColor, setCustomAwrColor] = useState('#C8954D');
  const [customTecColor, setCustomTecColor] = useState('#4E769E');
  const [customMntColor, setCustomMntColor] = useState('#C96552');

  const handleCreateCustomTheme = async () => {
    if (!customThemeName.trim()) return;
    const newTheme: RadarThemeConfig = {
      id: `custom_${Date.now()}`,
      name: customThemeName.trim(),
      isCustom: true,
      athleticismColor: customAthColor,
      awarenessColor: customAwrColor,
      techniqueColor: customTecColor,
      mindColor: customMntColor,
    };
    await saveCustomRadarTheme(newTheme);
    await selectRadarTheme(newTheme.id);
    setIsCreatingTheme(false);
    setCustomThemeName('');
  };

  // 3. AI 设置状态
  const [localAiSettings, setLocalAiSettings] = useState<AiUserSettings>({
    ...aiSettings,
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [aiSaveNotice, setAiSaveNotice] = useState(false);

  const handleSelectProvider = (providerId: AiProviderId) => {
    const providerConfig = AI_PROVIDERS.find((p) => p.id === providerId)!;
    const existingKey =
      localAiSettings.customApiKeys?.[providerId] ?? localAiSettings.apiKey;

    setLocalAiSettings({
      ...localAiSettings,
      providerId,
      apiKey: existingKey,
      baseUrl: providerConfig.baseUrl,
      endpointPath: providerConfig.endpointPath,
      model: providerConfig.defaultModel,
    });
  };

  const handleSaveAiSettings = async () => {
    const updatedCustomKeys = {
      ...(localAiSettings.customApiKeys ?? {}),
      [localAiSettings.providerId]: localAiSettings.apiKey,
    };
    const payload: AiUserSettings = {
      ...localAiSettings,
      customApiKeys: updatedCustomKeys,
    };
    await updateAiSettings(payload);
    setAiSaveNotice(true);
    setTimeout(() => setAiSaveNotice(false), 2000);
  };

  // 4. 备份与安全状态
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importMode, setImportMode] = useState<'replace' | 'merge'>('merge');
  const [backupMessage, setBackupMessage] = useState<{
    text: string;
    isError: boolean;
  } | null>(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // 导出 JSON
  const handleExportJson = async () => {
    try {
      const jsonStr = await exportBackupJson();
      const blob = new Blob([jsonStr], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const nowStr = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      a.href = url;
      a.download = `ultimate_wheel_backup_v2_${nowStr}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setBackupMessage({
        text: isZh ? '备份文件已成功生成并开始下载' : 'Backup JSON exported successfully',
        isError: false,
      });
    } catch (err) {
      setBackupMessage({
        text: `导出失败：${(err as Error).message}`,
        isError: true,
      });
    }
  };

  // 导入文件读取
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const payload = await importBackupJson(text, importMode);
      setBackupMessage({
        text: isZh
          ? `导入成功：已载入 ${payload.assessments.length} 条评估记录与 ${payload.goalSettings.length} 项目标设定。`
          : `Import succeeded: loaded ${payload.assessments.length} assessments.`,
        isError: false,
      });
    } catch (err) {
      setBackupMessage({
        text: `导入遇到问题：${(err as Error).message}`,
        isError: true,
      });
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // 5. 理想篇章状态
  const [showElevateForm, setShowElevateForm] = useState(false);
  const [newChapterTitle, setNewChapterTitle] = useState('');
  const [newChapterVision, setNewChapterVision] = useState('');
  const [newChapterArchetype, setNewChapterArchetype] = useState<Exclude<HorizonArchetypeId, 'custom'> | 'custom'>('custom');

  const handleElevateChapter = async () => {
    if (!newChapterTitle.trim()) return;
    await elevateHorizonChapter({
      title: newChapterTitle.trim(),
      visionNote: newChapterVision.trim() || undefined,
      archetypeId: newChapterArchetype,
    });
    setShowElevateForm(false);
    setNewChapterTitle('');
    setNewChapterVision('');
    setNewChapterArchetype('custom');
    setLocalGoals({ ...getGoalDescriptions(selectedAbilityId) });
  };

  // ==================== 1. 目标设定编辑器 ====================
  const renderGoals = () => {
    const selectedAbility = ABILITIES.find((a) => a.id === selectedAbilityId)!;

    return (
      <div className="space-y-6">
        {/* 当前理想篇章控制卡 */}
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-2">
                <Target className="w-4 h-4 text-[var(--brand-accent)]" />
                <span>当前理想篇章（Horizon Chapter）</span>
              </h3>
              <div className="mt-2 text-base font-semibold text-[var(--text-primary)]">
                第 {currentChapter.chapterNumber} 篇章 · {currentChapter.title}
              </div>
              {currentChapter.visionNote && (
                <p className="mt-1 text-xs text-[var(--text-secondary)] italic font-editorial">
                  "{currentChapter.visionNote}"
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowElevateForm(!showElevateForm)}
              className="shrink-0 px-3 py-1.5 text-xs font-medium rounded-lg bg-[var(--brand-accent)] text-white hover:opacity-90 transition-all"
            >
              开启新篇章（标尺升维）
            </button>
          </div>

          {showElevateForm && (
            <div className="pt-4 border-t border-[var(--border-subtle)] space-y-3 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1">新篇章标题</label>
                <input
                  type="text"
                  placeholder="如：第二篇章 · 进阶突破"
                  value={newChapterTitle}
                  onChange={(e) => setNewChapterTitle(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">愿景寄语 (可选)</label>
                <input
                  type="text"
                  placeholder="这一阶段想成为怎样的自己"
                  value={newChapterVision}
                  onChange={(e) => setNewChapterVision(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>
              <div>
                <label className="block text-[var(--text-muted)] mb-1">顺带应用心境原型</label>
                <select
                  value={newChapterArchetype}
                  onChange={(e) => setNewChapterArchetype(e.target.value as Exclude<HorizonArchetypeId, 'custom'> | 'custom')}
                  className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                >
                  <option value="custom">不应用预设 (保留当前 10 分定义)</option>
                  <option value="pickup_joy">草地享乐</option>
                  <option value="club_contender">进阶突破</option>
                  <option value="elite_competitor">竞技巅峰</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowElevateForm(false)}
                  className="px-4 py-1.5 rounded-lg text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={() => void handleElevateChapter()}
                  className="px-4 py-1.5 rounded-lg bg-[var(--brand-accent)] text-white font-medium"
                >
                  确认升维
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 一键载入心境原型预设包 */}
        <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-3">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            一键载入心境原型预设包
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {HORIZON_ARCHETYPE_PRESETS.map((preset) => (
              <div key={preset.id} className="p-3 border border-[var(--border-subtle)] rounded-xl bg-[var(--bg-canvas)]">
                <div className="font-semibold text-xs text-[var(--text-primary)]">
                  {preset.nameZh}
                </div>
                <div className="text-[10px] text-[var(--text-muted)] mt-1 mb-2 h-8">
                  {preset.descZh}
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    if (window.confirm(`确定载入「${preset.nameZh}」预设吗？这将覆盖你当前的目标设定。`)) {
                      await applyHorizonArchetype(preset.id as Exclude<HorizonArchetypeId, 'custom'>);
                      setLocalGoals({ ...getGoalDescriptions(selectedAbilityId) });
                    }
                  }}
                  className="w-full py-1.5 text-[11px] font-medium rounded-lg bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:bg-[var(--brand-accent)] hover:text-white transition-colors"
                >
                  应用预设
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-lg font-bold text-[var(--text-primary)]">
              {t('goalsEditorTitle', '12 项核心能力个人 10 分理想定义器')}
            </h2>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5 font-editorial">
              {t(
                'goalsEditorDesc',
                '自定义每一项能力在 3 / 5 / 7 / 10 分时在你心中的具体场景化标准。',
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowResetAllConfirm(true)}
            className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] hover:border-red-500 text-[var(--text-secondary)] hover:text-red-500 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t('goalsResetAll', '恢复全部 48 项默认')}</span>
          </button>
        </div>

        {/* 四大维度与 12 项能力分类选择胶囊 */}
        <div className="space-y-3">
          {(
            [
              'athleticism',
              'awareness',
              'technique',
              'mind',
            ] as AbilityCategory[]
          ).map((cat) => {
            const meta = CATEGORY_META[cat];
            const abilitiesInCat = ABILITIES.filter((a) => a.category === cat);

            return (
              <div key={cat} className="flex flex-wrap items-center gap-2">
                <span className="w-16 font-mono text-xs font-semibold text-[var(--text-muted)]">
                  {meta.pillar} · {isZh ? meta.nameZh : meta.nameEn}
                </span>

                {abilitiesInCat.map((ab) => (
                  <button
                    key={ab.id}
                    type="button"
                    onClick={() => handleSelectAbility(ab.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all ${
                      selectedAbilityId === ab.id
                        ? 'bg-[var(--brand-accent)] text-white shadow-xs scale-102'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isZh ? ab.nameZh : ab.nameEn}
                  </button>
                ))}
              </div>
            );
          })}
        </div>

        {/* 当前选中能力的 4 个档位场景化文本编辑器 */}
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <div>
              <span className="font-mono text-xs text-[var(--brand-accent)] font-semibold">
                {selectedAbility.pillar} · #{selectedAbility.order}
              </span>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                {isZh ? selectedAbility.nameZh : selectedAbility.nameEn}
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                {isZh ? selectedAbility.descZh : selectedAbility.descEn}
              </p>
            </div>

            <button
              type="button"
              onClick={async () => {
                await resetSingleGoalSetting(selectedAbilityId);
                setLocalGoals({ ...getGoalDescriptions(selectedAbilityId) });
              }}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--brand-accent)] transition-colors flex items-center space-x-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('goalsResetCurrent', '重置本项')}</span>
            </button>
          </div>

          {/* 4 档位文本框 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(
              [
                [10, isZh ? '10 分 · 理想巅峰态' : '10 Pts · Peak Ideal'],
                [7, isZh ? '7 分 · 娴熟突破态' : '7 Pts · Strong Standard'],
                [5, isZh ? '5 分 · 稳定基准态' : '5 Pts · Baseline Stable'],
                [3, isZh ? '3 分 · 初步起步态' : '3 Pts · Beginner Level'],
              ] as const
            ).map(([tier, label]) => (
              <div key={tier} className="space-y-1.5">
                <label className="block text-xs font-semibold text-[var(--text-primary)] font-mono">
                  {label}
                </label>
                <textarea
                  rows={3}
                  value={localGoals[tier] ?? ''}
                  onChange={(e) =>
                    setLocalGoals({ ...localGoals, [tier]: e.target.value })
                  }
                  className="w-full p-2.5 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] leading-relaxed focus:border-[var(--brand-accent)] outline-hidden transition-colors"
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-end space-x-3 pt-3">
            {goalSaveNotice && (
              <span className="text-xs text-[var(--delta-up)] flex items-center space-x-1 font-mono">
                <Check className="w-3.5 h-3.5" />
                <span>{t('goalsSaved', '已保存至本地')}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleSaveGoal()}
              className="px-5 py-2 rounded-xl text-xs font-medium bg-[var(--brand-accent)] text-white hover:opacity-90 active:scale-98 transition-all"
            >
              {t('save', '保存本项目标设定')}
            </button>
          </div>
        </div>

        {/* 恢复全部默认确认弹窗 */}
        {showResetAllConfirm && (
          <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-between gap-4">
            <div className="flex items-center space-x-2 text-xs text-amber-700 dark:text-amber-400">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                {isZh
                  ? '确定要将全部 12 项能力（共 48 条描述）恢复为官方默认理想锚点吗？此操作无法撤销。'
                  : 'Restore all 48 benchmark descriptions to system defaults?'}
              </span>
            </div>
            <div className="flex items-center space-x-2 shrink-0">
              <button
                type="button"
                onClick={async () => {
                  await resetAllGoalSettings();
                  setLocalGoals({ ...getGoalDescriptions(selectedAbilityId) });
                  setShowResetAllConfirm(false);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg bg-red-600 text-white hover:bg-red-700"
              >
                {t('confirm', '确认恢复')}
              </button>
              <button
                type="button"
                onClick={() => setShowResetAllConfirm(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                {t('cancel', '取消')}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ==================== 2. 外观与雷达配色画廊 ====================
  const renderAppearance = () => {
    return (
      <div className="space-y-6">
        {/* 界面外观、语言与雷达风格 */}
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            {isZh ? '全局外观与界面参数' : 'Global Interface & Appearance'}
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4 text-xs">
            {/* 昼夜主题 */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1.5 font-mono">
                {t('themeDay', '主题模式')}
              </label>
              <select
                value={preferences.themeMode}
                onChange={(e) =>
                  void updatePreferences({ themeMode: e.target.value as ThemeMode })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <option value="system">{t('themeSystem', '跟随系统 (System)')}</option>
                <option value="light">{t('themeDay', '昼省 · 宣纸编辑 (Light)')}</option>
                <option value="dark">{t('themeNight', '夜芒 · 黑曜实验 (Dark)')}</option>
              </select>
            </div>

            {/* 界面语言 */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1.5 font-mono">
                {isZh ? '界面双语' : 'Language'}
              </label>
              <select
                value={preferences.language}
                onChange={(e) =>
                  void updatePreferences({
                    language: e.target.value as 'zh' | 'en',
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <option value="zh">简体中文 (Chinese)</option>
                <option value="en">English (US)</option>
              </select>
            </div>

            {/* 雷达图几何渲染风格 */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1.5 font-mono">
                {isZh ? '飞盘之轮几何风格' : 'Wheel Geometry Style'}
              </label>
              <select
                value={preferences.radarStyle}
                onChange={(e) =>
                  void updatePreferences({
                    radarStyle: e.target.value as RadarChartStyle,
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <option value="stepped">
                  {isZh ? '十二边形阶梯花瓣 (Stepped)' : 'Stepped Petals'}
                </option>
                <option value="polygon">
                  {isZh ? '经典连线多边形 (Polygon)' : 'Classic Polygon'}
                </option>
              </select>
            </div>

            {/* 球员卡默认分制 */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1.5 font-mono">
                {isZh ? '球员卡海报分制' : 'Default Score Scale'}
              </label>
              <select
                value={preferences.defaultScoreScale}
                onChange={(e) =>
                  void updatePreferences({
                    defaultScoreScale: e.target.value as ScoreScaleMode,
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
              >
                <option value="sync-100">
                  {t('shareScaleSync', 'SYNC 理想契合分 (0-99)')}
                </option>
                <option value="classic-10">
                  {t('shareScaleClassic', '0-10 经典十分制')}
                </option>
                <option value="ovr-100">
                  {t('shareScaleOvr', '0-99 竞技百分制')}
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* 12 套高定预设主题画廊（四大美学系列分组） */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isZh ? '预设 12 套高定雷达配色画廊' : '12 Curated Radar Palettes'}
            </h3>
            <button
              type="button"
              onClick={() => setIsCreatingTheme(true)}
              className="flex items-center space-x-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] hover:border-[var(--brand-accent)] text-[var(--text-primary)]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isZh ? '新建自定义配色' : 'Create Custom Theme'}</span>
            </button>
          </div>

          <div className="space-y-4">
            {RADAR_THEME_SERIES_ORDER.map((seriesKey) => {
              const seriesMeta = RADAR_THEME_SERIES_META[seriesKey];
              const seriesThemes = PRESET_RADAR_THEMES.filter(
                (th) => th.series === seriesKey,
              );

              return (
                <div key={seriesKey} className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span className="text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
                      {isZh ? seriesMeta.nameZh : seriesMeta.nameEn}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {seriesThemes.map((theme) => {
                      const isActive = currentRadarTheme.id === theme.id;
                      const subtitle = isZh
                        ? (theme.descZh ?? theme.nameEn)
                        : theme.nameEn;

                      return (
                        <div
                          key={theme.id}
                          onClick={() => void selectRadarTheme(theme.id)}
                          className={`p-3.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                            isActive
                              ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/8 shadow-xs ring-1 ring-[var(--brand-accent)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center space-x-1.5">
                              <span className="font-semibold text-xs text-[var(--text-primary)] truncate">
                                {isZh ? theme.name : (theme.nameEn ?? theme.name)}
                              </span>
                              {theme.isDefault && (
                                <span className="text-[10px] px-1.5 py-0.2 rounded bg-[var(--bg-subtle)] text-[var(--text-muted)] font-mono shrink-0">
                                  {isZh ? '默认' : 'Default'}
                                </span>
                              )}
                            </div>
                            {subtitle && (
                              <span className="text-[11px] text-[var(--text-muted)] font-editorial block truncate mt-0.5">
                                {subtitle}
                              </span>
                            )}
                          </div>

                          {/* 四维色块预览条（内嵌昼夜自适应微描边） */}
                          <div className="flex items-center space-x-1 shrink-0">
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{
                                backgroundColor: theme.athleticismColor,
                                boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                              }}
                              title={isZh ? '身体' : 'Athleticism'}
                            />
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{
                                backgroundColor: theme.awarenessColor,
                                boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                              }}
                              title={isZh ? '意识' : 'Awareness'}
                            />
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{
                                backgroundColor: theme.techniqueColor,
                                boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                              }}
                              title={isZh ? '技术' : 'Technique'}
                            />
                            <span
                              className="w-4 h-4 rounded-full"
                              style={{
                                backgroundColor: theme.mindColor,
                                boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                              }}
                              title={isZh ? '心灵' : 'Mind'}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 自定义主题列表与创建弹窗 */}
        {allRadarThemes.some((t) => t.isCustom) && (
          <div className="space-y-3 pt-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              {isZh ? '用户自定义主题' : 'Custom User Themes'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {allRadarThemes
                .filter((t) => t.isCustom)
                .map((theme) => {
                  const isActive = currentRadarTheme.id === theme.id;
                  return (
                    <div
                      key={theme.id}
                      className={`p-3.5 rounded-2xl border transition-all flex items-center justify-between ${
                        isActive
                          ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/8 ring-1 ring-[var(--brand-accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                      }`}
                    >
                      <div
                        onClick={() => void selectRadarTheme(theme.id)}
                        className="cursor-pointer flex-1"
                      >
                        <span className="font-semibold text-xs text-[var(--text-primary)] block">
                          {theme.name}
                        </span>
                        <div className="flex items-center space-x-1 mt-1.5">
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: theme.athleticismColor }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: theme.awarenessColor }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: theme.techniqueColor }}
                          />
                          <span
                            className="w-3.5 h-3.5 rounded-full"
                            style={{ backgroundColor: theme.mindColor }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => void deleteCustomRadarTheme(theme.id)}
                        className="p-1.5 text-[var(--text-muted)] hover:text-red-500 rounded"
                        title="删除主题"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* 自定义配色新建卡片 */}
        {isCreatingTheme && (
          <div className="p-5 rounded-2xl bg-[var(--bg-surface)] border border-[var(--brand-accent)] space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--brand-accent)]">
              {isZh ? '创建专属四维配色主题' : 'New 4-Pillar Theme'}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-[var(--text-muted)] mb-1">
                  {isZh ? '主题名称' : 'Theme Name'}
                </label>
                <input
                  type="text"
                  placeholder="如：松烟冷曜"
                  value={customThemeName}
                  onChange={(e) => setCustomThemeName(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
                />
              </div>

              {/* 四维取色器 */}
              <div className="grid grid-cols-4 gap-2">
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">
                    身体
                  </label>
                  <input
                    type="color"
                    value={customAthColor}
                    onChange={(e) => setCustomAthColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">
                    意识
                  </label>
                  <input
                    type="color"
                    value={customAwrColor}
                    onChange={(e) => setCustomAwrColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">
                    技术
                  </label>
                  <input
                    type="color"
                    value={customTecColor}
                    onChange={(e) => setCustomTecColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[var(--text-muted)] mb-1">
                    心灵
                  </label>
                  <input
                    type="color"
                    value={customMntColor}
                    onChange={(e) => setCustomMntColor(e.target.value)}
                    className="w-full h-9 rounded-lg border border-[var(--border-subtle)] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsCreatingTheme(false)}
                className="px-3 py-1.5 text-xs rounded-lg border border-[var(--border-subtle)] text-[var(--text-secondary)]"
              >
                取消
              </button>
              <button
                type="button"
                onClick={() => void handleCreateCustomTheme()}
                className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[var(--brand-accent)] text-white"
              >
                保存并应用
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ==================== 3. AI 教练服务设置 ====================
  const renderAi = () => {
    const isGlmFree = localAiSettings.providerId === 'glmFree';
    const freeKey = getFreeGlmApiKey();
    const hasFreeKey = Boolean(freeKey && freeKey.trim().length > 0);

    return (
      <div className="space-y-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-[var(--border-subtle)]">
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center space-x-2">
              <Bot className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{t('aiSettingsTitle', 'AI 飞盘教练连接配置')}</span>
            </h3>

            <button
              type="button"
              onClick={() => {
                const defPrompt = DEFAULT_COACH_SYSTEM_PROMPT;
                setLocalAiSettings({
                  ...localAiSettings,
                  customSystemPrompt: defPrompt,
                  temperature: 0.7,
                  maxTokens: 2048,
                });
              }}
              className="text-xs text-[var(--text-muted)] hover:text-[var(--brand-accent)] flex items-center space-x-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>{t('aiRestoreDefaults', '恢复默认参数')}</span>
            </button>
          </div>

          {/* 8 大服务商快速选择胶囊 */}
          <div className="space-y-2">
            <label className="block text-xs font-mono text-[var(--text-muted)]">
              {t('aiProviderSelect', '选择 AI 服务商')}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {AI_PROVIDERS.map((provider) => {
                const isSelected = localAiSettings.providerId === provider.id;
                return (
                  <button
                    key={provider.id}
                    type="button"
                    onClick={() => handleSelectProvider(provider.id)}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10 text-[var(--brand-accent)] font-semibold'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="text-xs leading-tight">
                      {isZh ? provider.nameZh : provider.nameEn}
                    </div>
                    {provider.isBuiltInFree && (
                      <span className="text-[10px] text-[var(--delta-up)] font-mono block mt-0.5">
                        内置免费
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 若选择内置免费通道但环境变量为空，提供温和引导 */}
          {isGlmFree && !hasFreeKey && (
            <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs space-y-1 text-amber-700 dark:text-amber-400">
              <div className="font-semibold flex items-center space-x-1">
                <AlertTriangle className="w-4 h-4" />
                <span>未检测到部署环境内置免费密钥 (VITE_GLM_FREE_KEY)</span>
              </div>
              <p className="leading-relaxed">
                当前站点构建时未注入免费密钥。您可以切换至上方任一商业服务商（如硅基流动、DeepSeek、智谱
                GLM 自有 Key 等）填入您个人的 API Key，即可不受限制地体验流式教练复盘。
              </p>
            </div>
          )}

          {/* 表单输入组 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            {/* API Key */}
            {!isGlmFree && (
              <div className="sm:col-span-2">
                <label className="block text-[var(--text-muted)] mb-1 font-mono">
                  {t('aiApiKey', '服务商 API Key (纯本地保存，严禁外传)')}
                </label>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    placeholder="sk-..."
                    value={localAiSettings.apiKey}
                    onChange={(e) =>
                      setLocalAiSettings({
                        ...localAiSettings,
                        apiKey: e.target.value,
                      })
                    }
                    className="w-full p-2.5 pr-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey(!showApiKey)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    {showApiKey ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* 模型名称 */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1 font-mono">
                {t('aiModel', '模型名称')}
              </label>
              <input
                type="text"
                value={localAiSettings.model}
                onChange={(e) =>
                  setLocalAiSettings({ ...localAiSettings, model: e.target.value })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono"
              />
            </div>

            {/* Base URL */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1 font-mono">
                {t('aiBaseUrl', 'API 基础路径 (Base URL)')}
              </label>
              <input
                type="text"
                value={localAiSettings.baseUrl}
                onChange={(e) =>
                  setLocalAiSettings({
                    ...localAiSettings,
                    baseUrl: e.target.value,
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono"
              />
            </div>

            {/* Temperature 滑块 */}
            <div>
              <div className="flex justify-between text-[var(--text-muted)] mb-1 font-mono">
                <span>{t('aiTemperature', '采样温度')}</span>
                <span className="font-bold text-[var(--text-primary)]">
                  {localAiSettings.temperature.toFixed(2)}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="1.5"
                step="0.05"
                value={localAiSettings.temperature}
                onChange={(e) =>
                  setLocalAiSettings({
                    ...localAiSettings,
                    temperature: parseFloat(e.target.value),
                  })
                }
                className="w-full h-2 rounded-lg bg-[var(--bg-subtle)] cursor-pointer accent-[var(--brand-accent)]"
              />
            </div>

            {/* Max Tokens */}
            <div>
              <label className="block text-[var(--text-muted)] mb-1 font-mono">
                {t('aiMaxTokens', '最大输出 Token')}
              </label>
              <input
                type="number"
                min="512"
                max="8192"
                step="256"
                value={localAiSettings.maxTokens}
                onChange={(e) =>
                  setLocalAiSettings({
                    ...localAiSettings,
                    maxTokens: parseInt(e.target.value, 10) || 2048,
                  })
                }
                className="w-full p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] font-mono"
              />
            </div>

            {/* 自定义教练 System Prompt */}
            <div className="sm:col-span-2">
              <label className="block text-[var(--text-muted)] mb-1 font-mono">
                {t('aiCustomPrompt', '自定义教练 System Prompt')}
              </label>
              <textarea
                rows={5}
                placeholder="留空则使用默认温和资深教练协议..."
                value={localAiSettings.customSystemPrompt ?? ''}
                onChange={(e) =>
                  setLocalAiSettings({
                    ...localAiSettings,
                    customSystemPrompt: e.target.value,
                  })
                }
                className="w-full p-2.5 text-xs rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] leading-relaxed font-mono"
              />
            </div>
          </div>

          <div className="flex items-center justify-end space-x-3 pt-3 border-t border-[var(--border-subtle)]">
            {aiSaveNotice && (
              <span className="text-xs text-[var(--delta-up)] flex items-center space-x-1 font-mono">
                <Check className="w-3.5 h-3.5" />
                <span>{t('aiSavedNotice', 'AI 设置已在本地生效')}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => void handleSaveAiSettings()}
              className="px-5 py-2.5 rounded-xl text-xs font-medium bg-[var(--brand-accent)] text-white hover:opacity-90 active:scale-98 transition-all"
            >
              {t('save', '保存 AI 连接设置')}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // ==================== 4. 数据备份与安全 ====================
  const backupInputId = useId();

  const renderBackup = () => {
    return (
      <div className="space-y-6">
        <div className="p-6 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] space-y-5">
          <div>
            <h3 className="text-sm font-bold text-[var(--text-primary)] flex items-center space-x-2">
              <Shield className="w-4 h-4 text-[var(--brand-accent)]" />
              <span>{t('backupTitle', '纯本地数据安全与备份迁移')}</span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1 font-editorial">
              {t(
                'backupDesc',
                '所有评估记录、个人目标、玩家名片均存放在浏览器本地 IndexedDB，零云端上传。建议定期备份导出 JSON 文件。',
              )}
            </p>
          </div>

          {backupMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs leading-relaxed flex items-center space-x-2 ${
                backupMessage.isError
                  ? 'bg-red-500/10 text-red-600 border border-red-500/20'
                  : 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20'
              }`}
            >
              <Check className="w-4 h-4 shrink-0" />
              <span>{backupMessage.text}</span>
            </div>
          )}

          {/* 导入与导出操作网格 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* 导出卡片 */}
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3 flex flex-col justify-between">
              <div>
                <h4 className="font-semibold text-xs text-[var(--text-primary)]">
                  {t('backupExportV2', '导出完整备份 JSON (v2.0)')}
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                  导出包含历次评估、个人 10
                  分锚点、玩家名片与自定义主题的标准化文件。
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleExportJson()}
                className="w-full py-2.5 rounded-lg text-xs font-medium flex items-center justify-center space-x-1.5 bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 transition-all"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isZh ? '导出备份文件' : 'Export JSON'}</span>
              </button>
            </div>

            {/* 导入卡片 */}
            <div className="p-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] space-y-3 flex flex-col justify-between">
              <div>
                <h4 className="font-semibold text-xs text-[var(--text-primary)]">
                  {t(
                    'backupImport',
                    '导入备份（兼容旧版 Flutter v1 与新版 v2）',
                  )}
                </h4>
                <p className="text-[11px] text-[var(--text-secondary)] mt-1">
                  自动无损解析历史版本数据。
                </p>

                {/* 导入策略 */}
                <div className="flex items-center space-x-3 mt-2 text-[11px]">
                  <label className="flex items-center space-x-1 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'merge'}
                      onChange={() => setImportMode('merge')}
                      className="accent-[var(--brand-accent)]"
                    />
                    <span>{isZh ? '增量合并' : 'Merge'}</span>
                  </label>
                  <label className="flex items-center space-x-1 cursor-pointer">
                    <input
                      type="radio"
                      name="importMode"
                      checked={importMode === 'replace'}
                      onChange={() => setImportMode('replace')}
                      className="accent-[var(--brand-accent)]"
                    />
                    <span>{isZh ? '覆盖本地' : 'Replace'}</span>
                  </label>
                </div>
              </div>

              <div>
                <input
                  id={backupInputId}
                  ref={fileInputRef}
                  type="file"
                  accept=".json,application/json"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-2.5 rounded-lg text-xs font-medium flex items-center justify-center space-x-1.5 border border-[var(--border-subtle)] hover:border-[var(--brand-accent)] text-[var(--text-primary)] transition-all"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{isZh ? '选择 JSON 导入' : 'Select File'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 危险区：清空全部本地数据 */}
          <div className="pt-4 border-t border-[var(--border-subtle)]">
            <h4 className="text-xs font-bold text-red-500 uppercase tracking-wider mb-2">
              {isZh ? '危险操作区域' : 'Danger Zone'}
            </h4>

            {showClearConfirm ? (
              <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/30 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                <span className="text-red-600 dark:text-red-400">
                  {t(
                    'backupClearConfirm',
                    '确定彻底清除本地所有评估记录、名片和自定义主题吗？此操作无法撤销！',
                  )}
                </span>
                <div className="flex items-center space-x-2 shrink-0">
                  <button
                    type="button"
                    onClick={async () => {
                      await clearAllData();
                      setShowClearConfirm(false);
                      setBackupMessage({
                        text: isZh
                          ? '本地所有数据已清空'
                          : 'All local data cleared',
                        isError: false,
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-red-600 text-white font-medium hover:bg-red-700"
                  >
                    {t('confirm', '彻底清空')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowClearConfirm(false)}
                    className="px-3 py-1.5 rounded-lg border border-[var(--border-subtle)]"
                  >
                    {t('cancel', '取消')}
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowClearConfirm(true)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-950/20 border border-red-200 dark:border-red-900/40 transition-colors"
              >
                {t('backupClearAll', '清空本地全部数据')}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen py-8 px-4 sm:px-8 space-y-6">
      {/* 顶栏标题与四子分区导航切换 */}
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('settingsTitle', '个人目标锚点与系统设置')}
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 font-editorial">
            {isZh
              ? '设定你的 10 分理想基准，微调雷达画廊与纯本地数据安全。'
              : 'Define your 10-point vision, radar aesthetics, and local data security.'}
          </p>
        </div>

        {/* 四分区切换胶囊 */}
        <div className="flex items-center p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveSection('goals')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeSection === 'goals'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Target className="w-3.5 h-3.5" />
            <span>{t('navGoals', '目标锚点')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('appearance')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeSection === 'appearance'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            <span>{isZh ? '外观与配色' : 'Themes'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('ai')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeSection === 'ai'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>{isZh ? 'AI 教练' : 'AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('backup')}
            className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-lg transition-all ${
              activeSection === 'backup'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>{isZh ? '备份安全' : 'Backup'}</span>
          </button>
        </div>
      </div>

      {/* 子分区内容切换渲染 */}
      <div className="max-w-4xl mx-auto">
        {activeSection === 'goals' && renderGoals()}
        {activeSection === 'appearance' && renderAppearance()}
        {activeSection === 'ai' && renderAi()}
        {activeSection === 'backup' && renderBackup()}
      </div>
    </div>
  );
}
