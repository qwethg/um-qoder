import { memo, useCallback, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  Check,
  Compass,
  Edit3,
  Eye,
  EyeOff,
  Flag,
  Hexagon,
  Layers,
  Palette,
  Plus,
  PlusCircle,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AbilityCategory,
  AbilityId,
  FieldPulseNote,
  GoalTier,
  LanguageCode,
  MicroPact,
  RadarThemeConfig,
} from '../types/domain';
import { AiCoachPanel } from '../components/ai/AiCoachPanel';
import { UltimateWheelChart } from '../components/wheel/UltimateWheelChart';
import {
  ABILITIES,
  ABILITY_MAP,
  CATEGORY_META,
  getGoalTierForScore,
} from '../constants/abilities';
import { createTranslator } from '../constants/i18n';
import { getCategoryColorFromTheme } from '../constants/themes';
import { useApp } from '../context/AppContext';
import {
  createEmptyScores,
  getCachedAssessmentMetrics,
  shouldPromptDeepRecalibration,
} from '../lib/metrics';

/** 四大维度固定展示顺序 */
const CATEGORY_ORDER: readonly AbilityCategory[] = [
  'athleticism',
  'awareness',
  'technique',
  'mind',
];

/** 格式化增减徽章文本与温和色彩令牌 */
function renderDeltaBadge(delta: number, suffix = '') {
  if (Math.abs(delta) < 0.05) {
    return (
      <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
        = 0{suffix}
      </span>
    );
  }
  const isUp = delta > 0;
  const formatted = Number.isInteger(delta)
    ? String(delta)
    : delta.toFixed(1);
  return (
    <span
      className="font-mono-tabular inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold"
      style={{
        color: isUp ? 'var(--delta-up)' : 'var(--delta-down)',
        backgroundColor: 'var(--bg-subtle)',
      }}
    >
      {isUp ? `+${formatted}` : formatted}
      {suffix}
    </span>
  );
}

/** 独立微契约与 10 秒草地脉冲卡片入参契约 */
interface DashboardMicroPactsCardProps {
  lang: LanguageCode;
  latestScores: Record<string, number>;
  currentRadarTheme: RadarThemeConfig;
  activeMicroFocusIds: AbilityId[];
  activeMicroPacts: MicroPact[];
  fieldPulses: FieldPulseNote[];
  getGoalDescriptions: (abilityId: AbilityId) => Record<GoalTier, string>;
  toggleMicroFocusId: (id: AbilityId) => Promise<void>;
  updateMicroPactCue: (abilityId: AbilityId, cueAndAction: string) => Promise<void>;
  addFieldPulse: (abilityId: AbilityId, note: string) => Promise<void>;
  deleteFieldPulse: (pulseId: string) => Promise<void>;
  onSelectAbility: (id: AbilityId) => void;
}

/**
 * 独立的「本周期场上微契约与 10 秒草地脉冲」状态隔离卡片
 * 将高频键入的微契约草稿与脉冲随记输入框状态收敛在子组件内部，
 * 避免键入时触发 DashboardPage、UltimateWheelChart 与 AiCoachPanel 的无效重渲染。
 */
const DashboardMicroPactsCard = memo(function DashboardMicroPactsCard({
  lang,
  latestScores,
  currentRadarTheme,
  activeMicroFocusIds,
  activeMicroPacts,
  fieldPulses,
  getGoalDescriptions,
  toggleMicroFocusId,
  updateMicroPactCue,
  addFieldPulse,
  deleteFieldPulse,
  onSelectAbility,
}: DashboardMicroPactsCardProps) {
  const t = useMemo(() => createTranslator(lang), [lang]);
  const pulseDateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
        month: 'short',
        day: 'numeric',
      }),
    [lang],
  );

  const [isPickingMicroFocus, setIsPickingMicroFocus] =
    useState<boolean>(false);

  // 微契约行内编辑状态（隔离在本组件内）
  const [editingPactId, setEditingPactId] = useState<AbilityId | null>(null);
  const [pactCueDraft, setPactCueDraft] = useState<string>('');

  // 10 秒草地脉冲折叠输入框状态（隔离在本组件内）
  const [openPulseAbilityId, setOpenPulseAbilityId] =
    useState<AbilityId | null>(null);
  const [pulseDraftMap, setPulseDraftMap] = useState<Record<string, string>>(
    {},
  );

  // 按能力 ID 预分组最近 2 条草地脉冲随记，避免渲染循环重复过滤
  const pulsesByAbility = useMemo(() => {
    const map = new Map<AbilityId, FieldPulseNote[]>();
    for (const pulse of fieldPulses) {
      const list = map.get(pulse.abilityId);
      if (!list) {
        map.set(pulse.abilityId, [pulse]);
      } else if (list.length < 2) {
        list.push(pulse);
      }
    }
    return map;
  }, [fieldPulses]);

  // 保存微契约动作编辑
  const handleSavePactCue = async (abilityId: AbilityId): Promise<void> => {
    await updateMicroPactCue(abilityId, pactCueDraft);
    setEditingPactId(null);
    setPactCueDraft('');
  };

  // 快速提交一条 10 秒草地脉冲体感随记
  const handleSubmitFieldPulse = async (
    abilityId: AbilityId,
  ): Promise<void> => {
    const rawText = pulseDraftMap[abilityId]?.trim() ?? '';
    if (!rawText) {
      return;
    }
    await addFieldPulse(abilityId, rawText);
    setPulseDraftMap((prev) => ({ ...prev, [abilityId]: '' }));
    setOpenPulseAbilityId(null);
  };

  return (
    <div className="surface-card p-5 space-y-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Compass
              size={16}
              strokeWidth={1.75}
              style={{ color: 'var(--brand-accent)' }}
            />
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('dashboardMicroPactTitle')}
            </h2>
            <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
              ({activeMicroPacts.length}/3)
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-muted)]">
            {t('dashboardMicroPactDesc')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setIsPickingMicroFocus((prev) => !prev)}
          className="shrink-0 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: isPickingMicroFocus
              ? 'var(--bg-subtle)'
              : 'transparent',
            color: 'var(--text-primary)',
          }}
        >
          {isPickingMicroFocus
            ? t('close')
            : lang === 'zh'
              ? '调整契约'
              : 'Customize'}
        </button>
      </div>

      {isPickingMicroFocus && (
        <div
          className="flex flex-wrap gap-1.5 rounded-xl p-3"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          {ABILITIES.map((ability) => {
            const checked = activeMicroFocusIds.includes(ability.id);
            return (
              <button
                key={ability.id}
                type="button"
                onClick={() => {
                  void toggleMicroFocusId(ability.id);
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors"
                style={{
                  borderColor: checked
                    ? 'var(--brand-accent)'
                    : 'var(--border-subtle)',
                  backgroundColor: checked
                    ? 'var(--brand-accent)'
                    : 'var(--bg-surface)',
                  color: checked
                    ? 'var(--bg-surface)'
                    : 'var(--text-primary)',
                }}
              >
                <span>
                  {lang === 'zh' ? ability.nameZh : ability.nameEn}
                </span>
                <span className="font-mono-tabular opacity-80">
                  {(latestScores[ability.id] ?? 0).toFixed(1)}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {activeMicroPacts.length === 0 ? (
        <div
          className="rounded-xl border border-dashed p-4 text-center text-xs text-[var(--text-muted)]"
          style={{ borderColor: 'var(--border-strong)' }}
        >
          {t('dashboardMicroPactEmpty')}
        </div>
      ) : (
        <div className="space-y-3">
          {activeMicroPacts.map((pact) => {
            const id = pact.abilityId;
            const ability = ABILITY_MAP[id];
            const score = latestScores[id] ?? 0;
            const idealText = getGoalDescriptions(id)[10];
            const isEditingCue = editingPactId === id;
            const isPulseOpen = openPulseAbilityId === id;
            const pulseDraft = pulseDraftMap[id] ?? '';
            const abilityPulses = pulsesByAbility.get(id) ?? [];

            return (
              <div
                key={id}
                className="rounded-xl border p-3.5 space-y-2.5 transition-colors"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                {/* 能力标题行与当前分 → 10分理想态 */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectAbility(id)}
                    className="inline-flex items-center gap-1.5 text-left text-xs font-semibold text-[var(--text-primary)] hover:opacity-85"
                  >
                    <span
                      className="font-mono-tabular rounded px-1.5 py-0.5 text-[10px] font-bold text-white"
                      style={{
                        backgroundColor: getCategoryColorFromTheme(
                          currentRadarTheme,
                          ability.category,
                        ),
                      }}
                    >
                      {ability.pillar}
                    </span>
                    <span>
                      {lang === 'zh' ? ability.nameZh : ability.nameEn}
                    </span>
                  </button>

                  <span className="font-mono-tabular text-xs font-semibold text-[var(--brand-accent)]">
                    {score.toFixed(1)} → 10.0
                  </span>
                </div>

                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {idealText}
                </p>

                {/* 场景触发微动作（点击即可行内编辑） */}
                {isEditingCue ? (
                  <div className="space-y-2">
                    <textarea
                      rows={2}
                      value={pactCueDraft}
                      onChange={(e) => setPactCueDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault();
                          void handleSavePactCue(id);
                        } else if (e.key === 'Escape') {
                          setEditingPactId(null);
                        }
                      }}
                      placeholder={t('microPactCuePlaceholder')}
                      className="font-editorial w-full rounded-lg border p-2.5 text-xs sm:text-sm outline-none"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--brand-accent)',
                        color: 'var(--text-primary)',
                      }}
                      autoFocus
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          void handleSavePactCue(id);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium"
                        style={{
                          backgroundColor: 'var(--brand-accent)',
                          color: 'var(--bg-surface)',
                        }}
                      >
                        <Check size={12} strokeWidth={2} />
                        <span>{t('save')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPactId(null)}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs"
                        style={{
                          borderColor: 'var(--border-subtle)',
                          color: 'var(--text-secondary)',
                        }}
                      >
                        <X size={12} strokeWidth={1.75} />
                        <span>{t('cancel')}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      setEditingPactId(id);
                      setPactCueDraft(pact.cueAndAction);
                    }}
                    title={t('edit')}
                    className="group cursor-pointer rounded-lg border p-2.5 transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  >
                    <div className="mb-1 flex items-center justify-between text-[10px] font-medium text-[var(--text-muted)]">
                      <span>{t('microPactCueLabel')}</span>
                      <span className="inline-flex items-center gap-0.5 opacity-80 group-hover:text-[var(--brand-accent)]">
                        <Edit3 size={11} strokeWidth={1.75} />
                        <span>{t('edit')}</span>
                      </span>
                    </div>
                    <p className="font-editorial text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                      {pact.cueAndAction}
                    </p>
                  </div>
                )}

                {/* 10 秒草地脉冲体感随记列表与快捷折叠输入条 */}
                <div className="space-y-1.5 pt-0.5">
                  {abilityPulses.length > 0 && (
                    <div className="space-y-1">
                      {abilityPulses.map((pulse) => (
                        <div
                          key={pulse.id}
                          className="flex items-start justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs"
                          style={{ backgroundColor: 'var(--bg-canvas)' }}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="font-mono-tabular mr-1.5 text-[10px] text-[var(--text-muted)]">
                              {pulseDateFormatter.format(
                                new Date(pulse.createdAt),
                              )}
                            </span>
                            <span className="text-[var(--text-secondary)] break-words">
                              {pulse.note}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              void deleteFieldPulse(pulse.id);
                            }}
                            aria-label={t('delete')}
                            className="shrink-0 p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                          >
                            <X size={12} strokeWidth={1.75} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {isPulseOpen ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={pulseDraft}
                        onChange={(e) =>
                          setPulseDraftMap((prev) => ({
                            ...prev,
                            [id]: e.target.value,
                          }))
                        }
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            void handleSubmitFieldPulse(id);
                          } else if (e.key === 'Escape') {
                            setOpenPulseAbilityId(null);
                          }
                        }}
                        placeholder={t('fieldPulseInputPlaceholder')}
                        className="min-w-0 flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-strong)',
                          color: 'var(--text-primary)',
                        }}
                        autoFocus
                      />
                      <button
                        type="button"
                        disabled={!pulseDraft.trim()}
                        onClick={() => {
                          void handleSubmitFieldPulse(id);
                        }}
                        className="shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-semibold disabled:opacity-45"
                        style={{
                          backgroundColor: 'var(--brand-accent)',
                          color: 'var(--bg-surface)',
                        }}
                      >
                        {t('fieldPulseSaveButton')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenPulseAbilityId(null)}
                        className="shrink-0 rounded-lg p-1.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      >
                        <X size={13} strokeWidth={1.75} />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setOpenPulseAbilityId(id)}
                      className="inline-flex items-center gap-1 text-xs font-medium transition-opacity hover:opacity-85"
                      style={{ color: 'var(--brand-accent)' }}
                    >
                      <Plus size={12} strokeWidth={2} />
                      <span>
                        {t('fieldPulseAddTrigger').replace(/^\+\s*/, '')}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
});

/**
 * 图腾仪表盘主页（DashboardPage）
 * v3 升级特性：
 * 1. 顶部当前理想篇章（Chapter N）快捷胶囊（点击前往 /goals）与净心盲评印记；
 * 2. 传入 playerProfile.role 计算非对称角色感知圆融度，并温和浮现结构性待补强项（不制造焦虑）；
 * 3. 「本周期场上微契约（Micro-Pacts）」支持行内编辑场景触发微动作 + 10 秒草地脉冲随记闭环。
 */
export function DashboardPage() {
  const {
    assessments,
    latestAssessment,
    previousAssessment,
    preferences,
    resolvedTheme,
    updatePreferences,
    allRadarThemes,
    currentRadarTheme,
    selectRadarTheme,
    playerProfile,
    currentChapter,
    activeMicroFocusIds,
    activeMicroPacts,
    toggleMicroFocusId,
    updateMicroPactCue,
    fieldPulses,
    addFieldPulse,
    deleteFieldPulse,
    getGoalDescriptions,
    openAssessStudio,
    openShareStudio,
    navigate,
    dismissRecalibrationPrompt,
  } = useApp();

  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);
  const isDark = resolvedTheme === 'dark';

  const dateFormatter = useMemo(
    () =>
      new Intl.DateTimeFormat(lang === 'zh' ? 'zh-CN' : 'en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }),
    [lang],
  );

  const [selectedAbilityId, setSelectedAbilityId] =
    useState<AbilityId | null>(null);
  const [showGhostOverlay, setShowGhostOverlay] = useState<boolean>(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState<boolean>(false);

  const emptyZeroScores = useMemo(() => createEmptyScores(0), []);

  // 保持稳定的扇区点击回调引用，确保 React.memo(UltimateWheelChart) 不因父组件渲染失效
  const handleToggleAbility = useCallback((id: AbilityId) => {
    setSelectedAbilityId((prev) => (prev === id ? null : id));
  }, []);

  const handleSelectAbilityDirect = useCallback((id: AbilityId) => {
    setSelectedAbilityId(id);
  }, []);

  // 借助 WeakMap 缓存计算最新与上一次评估的角色感知核心指标
  const latestMetrics = useMemo(
    () =>
      latestAssessment
        ? getCachedAssessmentMetrics(latestAssessment, playerProfile.role)
        : null,
    [latestAssessment, playerProfile.role],
  );
  const prevMetrics = useMemo(
    () =>
      previousAssessment
        ? getCachedAssessmentMetrics(previousAssessment, playerProfile.role)
        : null,
    [previousAssessment, playerProfile.role],
  );

  // 缓存顶部日期字符串，避免每次状态切换重建 Intl 格式化器
  const formattedDate = useMemo(
    () =>
      latestAssessment
        ? dateFormatter.format(new Date(latestAssessment.createdAt))
        : '',
    [dateFormatter, latestAssessment],
  );

  // 判断是否需要浮现深度正念复盘温和提醒卡片
  const showRecalibrationBanner = useMemo(() => {
    if (!latestAssessment) {
      return false;
    }
    if (
      preferences.dismissedRecalibrationAssessmentId === latestAssessment.id
    ) {
      return false;
    }
    return shouldPromptDeepRecalibration(assessments);
  }, [
    assessments,
    latestAssessment,
    preferences.dismissedRecalibrationAssessmentId,
  ]);

  // ==================== 1. 空状态：呼吸微动的正十二边形空轮 ====================
  if (!latestAssessment || !latestMetrics) {
    return (
      <div className="mx-auto flex min-h-[76vh] max-w-2xl flex-col items-center justify-center px-4 py-12 text-center">
        <motion.div
          animate={{ scale: [0.985, 1.015, 0.985], opacity: [0.85, 1, 0.85] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="mb-8 w-64 sm:w-72"
        >
          <UltimateWheelChart
            scores={emptyZeroScores}
            theme={currentRadarTheme}
            isDark={isDark}
            compact
            size={280}
          />
        </motion.div>

        <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--brand-accent)',
            }}
          >
            <Hexagon size={13} strokeWidth={1.75} />
            <span>{t('brandSlogan')}</span>
          </span>

          <button
            type="button"
            onClick={() => navigate('goals')}
            className="inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors"
            style={{
              borderColor: 'var(--border-subtle)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-secondary)',
            }}
          >
            <Flag size={12} strokeWidth={1.75} />
            <span>
              Chapter {currentChapter.chapterNumber} · {currentChapter.title}
            </span>
          </button>
        </div>

        <h1 className="font-editorial mb-4 text-2xl sm:text-3xl font-normal leading-snug text-[var(--text-primary)]">
          {t('dashboardEmptyTitle')}
        </h1>

        <p className="mb-8 max-w-lg text-sm sm:text-base leading-relaxed text-[var(--text-secondary)]">
          {t('dashboardEmptyDesc')}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAssessStudio({ forceStages: true })}
            className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98]"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--bg-surface)',
            }}
          >
            <PlusCircle size={17} strokeWidth={1.75} />
            <span>{t('dashboardStartFirstAssess')}</span>
          </button>

          <button
            type="button"
            onClick={() => navigate('guide')}
            className="inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-medium transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <BookOpen size={16} strokeWidth={1.75} />
            <span>
              {lang === 'zh'
                ? '阅读《Off-Beat》哲学指南'
                : 'Read Off-Beat Philosophy'}
            </span>
          </button>
        </div>
      </div>
    );
  }

  // ==================== 2. 有数据态：非对称 Bento 工作台 ====================
  const selectedAbility = selectedAbilityId
    ? ABILITY_MAP[selectedAbilityId]
    : null;
  const selectedScore = selectedAbilityId
    ? (latestAssessment.scores[selectedAbilityId] ?? 0)
    : 0;
  const selectedPrevScore =
    selectedAbilityId && previousAssessment
      ? (previousAssessment.scores[selectedAbilityId] ?? 0)
      : null;
  const selectedTier = getGoalTierForScore(selectedScore);
  const selectedGoals = selectedAbilityId
    ? getGoalDescriptions(selectedAbilityId)
    : null;
  const selectedNote = selectedAbilityId
    ? latestAssessment.notes[selectedAbilityId]?.trim()
    : '';

  return (
    <div className="space-y-6 pb-10">
      {/* 深度正念校准温和提醒条 */}
      {showRecalibrationBanner && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          className="surface-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:px-5"
          style={{ borderLeft: '3px solid var(--brand-accent)' }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
              <Sparkles
                size={15}
                strokeWidth={1.75}
                style={{ color: 'var(--brand-accent)' }}
              />
              <span>{t('dashboardRecalibrationTitle')}</span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
              {t('dashboardRecalibrationDesc')}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => openAssessStudio({ forceStages: true })}
              className="rounded-lg px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--bg-surface)',
              }}
            >
              {t('dashboardRecalibrationAction')}
            </button>
            <button
              type="button"
              onClick={() => {
                void dismissRecalibrationPrompt();
              }}
              className="rounded-lg border px-3 py-2 text-xs text-[var(--text-secondary)]"
              style={{ borderColor: 'var(--border-subtle)' }}
            >
              {t('dashboardRecalibrationDismiss')}
            </button>
          </div>
        </motion.div>
      )}

      {/* 顶部工作室标题、当前篇章徽章、盲评印记与快捷评估/分享动作栏 */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="mb-1.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1">
              <Calendar size={13} strokeWidth={1.75} />
              <span className="font-mono-tabular">{formattedDate}</span>
            </span>
            <span>·</span>
            <span
              className="rounded-full px-2 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-secondary)',
              }}
            >
              {latestAssessment.type === 'deep'
                ? t('dashboardDeepAssess')
                : t('dashboardQuickAssess')}
            </span>

            {/* 当前理想篇章胶囊按钮（点击前往 /goals 管理篇章与预设） */}
            <button
              type="button"
              onClick={() => navigate('goals')}
              title={t('chapterCurrentTitle')}
              className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors hover:opacity-90"
              style={{
                borderColor: 'var(--brand-accent)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--brand-accent)',
              }}
            >
              <Flag size={11} strokeWidth={1.75} />
              <span>
                Chapter {currentChapter.chapterNumber} · {currentChapter.title}
              </span>
            </button>

            {/* 净心盲评完成印记 */}
            {latestAssessment.isBlindAssessed && (
              <span
                className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-secondary)',
                }}
              >
                <EyeOff size={11} strokeWidth={1.75} />
                <span>{t('assessBlindBadge')}</span>
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('appTitle')}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => openAssessStudio({ forceStages: false })}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-semibold transition-opacity hover:opacity-92"
            style={{
              backgroundColor: 'var(--brand-accent)',
              color: 'var(--bg-surface)',
            }}
          >
            <SlidersHorizontal size={15} strokeWidth={1.75} />
            <span>{t('dashboardQuickAssess')}</span>
          </button>

          <button
            type="button"
            onClick={() => openAssessStudio({ forceStages: true })}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <Sparkles size={14} strokeWidth={1.75} />
            <span>{t('dashboardDeepAssess')}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              openShareStudio({ assessmentId: latestAssessment.id })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-medium transition-colors"
            style={{
              borderColor: 'var(--border-strong)',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-primary)',
            }}
          >
            <Share2 size={15} strokeWidth={1.75} />
            <span>{t('dashboardGenerateCard')}</span>
          </button>
        </div>
      </header>

      {/* 核心非对称 Bento 网格 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 左栏主图腾卡（7 列）：交互式十二边形飞盘之轮 + 快捷换肤 + 花瓣聚焦详情条 */}
        <div className="surface-card flex flex-col justify-between p-5 sm:p-6 lg:col-span-7">
          {/* 图腾区顶部微型控制舱 */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            {/* 快捷雷达配色切换胶囊 */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setIsThemeMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <Palette size={13} strokeWidth={1.75} />
                <span>
                  {lang === 'zh'
                    ? currentRadarTheme.name
                    : (currentRadarTheme.nameEn ?? currentRadarTheme.name)}
                </span>
                <span className="flex items-center gap-0.5">
                  {[
                    currentRadarTheme.athleticismColor,
                    currentRadarTheme.awarenessColor,
                    currentRadarTheme.techniqueColor,
                    currentRadarTheme.mindColor,
                  ].map((hex, i) => (
                    <span
                      key={i}
                      className="inline-block h-2.5 w-2.5 rounded-full"
                      style={{
                        backgroundColor: hex,
                        boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                      }}
                    />
                  ))}
                </span>
              </button>

              {isThemeMenuOpen && (
                <div className="surface-elevated absolute left-0 top-10 z-30 max-h-72 w-64 overflow-y-auto rounded-xl p-2 shadow-lg">
                  {allRadarThemes.map((th) => {
                    const active = th.id === currentRadarTheme.id;
                    return (
                      <button
                        key={th.id}
                        type="button"
                        onClick={() => {
                          void selectRadarTheme(th.id);
                          setIsThemeMenuOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors"
                        style={{
                          backgroundColor: active
                            ? 'var(--bg-subtle)'
                            : 'transparent',
                          color: 'var(--text-primary)',
                          fontWeight: active ? 600 : 400,
                        }}
                      >
                        <span className="truncate">
                          {lang === 'zh' ? th.name : (th.nameEn ?? th.name)}
                        </span>
                        <span className="flex shrink-0 items-center gap-1">
                          {[
                            th.athleticismColor,
                            th.awarenessColor,
                            th.techniqueColor,
                            th.mindColor,
                          ].map((hex, idx) => (
                            <span
                              key={idx}
                              className="inline-block h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor: hex,
                                boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                              }}
                            />
                          ))}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 阶梯/多边形几何切换 & 上次叠影对比开关 */}
            <div className="flex items-center gap-1.5">
              {previousAssessment && (
                <button
                  type="button"
                  onClick={() => setShowGhostOverlay((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs transition-colors"
                  style={{
                    borderColor: showGhostOverlay
                      ? 'var(--brand-accent)'
                      : 'var(--border-subtle)',
                    color: showGhostOverlay
                      ? 'var(--brand-accent)'
                      : 'var(--text-secondary)',
                    backgroundColor: showGhostOverlay
                      ? 'var(--bg-subtle)'
                      : 'transparent',
                  }}
                >
                  <Eye size={12} strokeWidth={1.75} />
                  <span>{lang === 'zh' ? '上次叠影' : 'Last Ghost'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const nextStyle =
                    preferences.radarStyle === 'stepped'
                      ? 'polygon'
                      : 'stepped';
                  void updatePreferences({ radarStyle: nextStyle });
                }}
                className="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
                style={{ borderColor: 'var(--border-subtle)' }}
              >
                <Layers size={12} strokeWidth={1.75} />
                <span>
                  {preferences.radarStyle === 'stepped'
                    ? lang === 'zh'
                      ? '阶梯切面'
                      : 'Stepped'
                    : lang === 'zh'
                      ? '经典连线'
                      : 'Polygon'}
                </span>
              </button>
            </div>
          </div>

          {/* 中央大尺寸正十二边形飞盘之轮 */}
          <div className="mx-auto my-2 w-full max-w-[500px]">
            <UltimateWheelChart
              scores={latestAssessment.scores}
              comparisonScores={
                showGhostOverlay && previousAssessment
                  ? previousAssessment.scores
                  : undefined
              }
              theme={currentRadarTheme}
              styleMode={preferences.radarStyle}
              isDark={isDark}
              selectedAbilityId={selectedAbilityId}
              onSelectAbility={handleToggleAbility}
              microFocusIds={activeMicroFocusIds}
              language={lang}
            />
          </div>

          {/* 底部花瓣点击聚焦信息带 */}
          {selectedAbility && selectedGoals ? (
            <div
              className="mt-3 rounded-xl border p-4 transition-all"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
                    style={{
                      backgroundColor: getCategoryColorFromTheme(
                        currentRadarTheme,
                        selectedAbility.category,
                      ),
                    }}
                  >
                    {selectedAbility.pillar}
                  </span>
                  <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                    {lang === 'zh'
                      ? selectedAbility.nameZh
                      : selectedAbility.nameEn}
                  </h3>
                  <span className="font-mono-tabular text-sm font-bold text-[var(--brand-accent)]">
                    {selectedScore.toFixed(1)} / 10
                  </span>
                  {selectedPrevScore !== null &&
                    renderDeltaBadge(selectedScore - selectedPrevScore)}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedAbilityId(null)}
                  className="text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  aria-label={t('close')}
                >
                  <X size={15} strokeWidth={1.75} />
                </button>
              </div>

              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                {lang === 'zh'
                  ? selectedAbility.descZh
                  : selectedAbility.descEn}
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 text-xs">
                <div
                  className="rounded-lg p-2.5"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                >
                  <span className="font-mono-tabular block text-[11px] font-semibold text-[var(--text-muted)]">
                    {lang === 'zh'
                      ? `当前区间锚点 (${selectedTier} 分标准)`
                      : `Current Benchmark (${selectedTier} pts)`}
                  </span>
                  <span className="mt-0.5 block text-[var(--text-primary)]">
                    {selectedGoals[selectedTier]}
                  </span>
                </div>

                <div
                  className="rounded-lg p-2.5"
                  style={{ backgroundColor: 'var(--bg-surface)' }}
                >
                  <span className="font-mono-tabular block text-[11px] font-semibold text-[var(--brand-accent)]">
                    {lang === 'zh' ? '10 分理想心境态' : '10-Pt Chapter Horizon'}
                  </span>
                  <span className="mt-0.5 block text-[var(--text-primary)]">
                    {selectedGoals[10]}
                  </span>
                </div>
              </div>

              {selectedNote && (
                <p
                  className="font-editorial mt-2.5 border-t pt-2 text-xs sm:text-sm text-[var(--text-primary)]"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  “{selectedNote}”
                </p>
              )}
            </div>
          ) : (
            <p className="mt-2 text-center text-xs text-[var(--text-muted)]">
              {lang === 'zh'
                ? '点击轮上任意花瓣或能力名，审视对应的理想锚点与当期随笔'
                : 'Click any petal or ability label to inspect your goal benchmark and notes'}
            </p>
          )}
        </div>

        {/* 右栏（5 列）：核心指标三联卡 + 结构性短板温和提示 + 本周期场上微契约与草地脉冲 + 四维能力舱 */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* 1. 核心指标三联卡 */}
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              {/* 总均分 & SYNC */}
              <div className="surface-card p-4">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('dashboardMetricAvg')}
                </div>
                <div className="font-mono-tabular mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                  {latestMetrics.averageScore.toFixed(1)}
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    SYNC {latestMetrics.ovrScore}
                  </span>
                  {prevMetrics &&
                    renderDeltaBadge(
                      latestMetrics.averageScore - prevMetrics.averageScore,
                    )}
                </div>
              </div>

              {/* 非对称角色感知圆融度 Balance % */}
              <div className="surface-card p-4">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('dashboardMetricBalance')}
                </div>
                <div
                  className="font-mono-tabular mt-1.5 text-2xl font-bold"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  {latestMetrics.balanceScore}%
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="truncate text-[11px] text-[var(--text-muted)]">
                    {playerProfile.role
                      ? playerProfile.role
                      : lang === 'zh'
                        ? '均衡指数'
                        : 'Harmony'}
                  </span>
                  {prevMetrics &&
                    renderDeltaBadge(
                      latestMetrics.balanceScore - prevMetrics.balanceScore,
                      '%',
                    )}
                </div>
              </div>

              {/* 12 项总分 */}
              <div className="surface-card p-4">
                <div className="text-xs font-medium text-[var(--text-secondary)]">
                  {t('dashboardMetricTotal')}
                </div>
                <div className="font-mono-tabular mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                  {latestMetrics.totalScore.toFixed(1)}
                </div>
                <div className="mt-1.5 flex items-center justify-between gap-1">
                  <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    / 120
                  </span>
                  {prevMetrics &&
                    renderDeltaBadge(
                      latestMetrics.totalScore - prevMetrics.totalScore,
                    )}
                </div>
              </div>
            </div>

            {/* 结构性凹陷温和留意条（无焦虑红警，练出长板绝不扣分） */}
            {latestMetrics.structuralDents.length > 0 && (
              <div
                className="surface-card rounded-xl px-4 py-3 space-y-1.5"
                style={{ borderLeft: '2px solid var(--brand-accent)' }}
              >
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-medium text-[var(--text-secondary)]">
                    {t('dashboardStructuralDentHint')}：
                  </span>
                  {latestMetrics.structuralDents.map((dentId) => {
                    const dentMeta = ABILITY_MAP[dentId];
                    const dentScore = latestAssessment.scores[dentId] ?? 0;
                    return (
                      <button
                        key={dentId}
                        type="button"
                        onClick={() => setSelectedAbilityId(dentId)}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors"
                        style={{
                          backgroundColor: 'var(--bg-subtle)',
                          color: 'var(--text-primary)',
                        }}
                      >
                        <span>
                          {lang === 'zh' ? dentMeta.nameZh : dentMeta.nameEn}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          {dentScore.toFixed(1)}
                        </span>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[11px] leading-relaxed text-[var(--text-muted)]">
                  {t('dashboardBalanceRoleHint')}
                </p>
              </div>
            )}
          </div>

          {/* 2. 本周期场上微契约（Micro-Pacts）与 10 秒草地脉冲独立隔离组件 */}
          <DashboardMicroPactsCard
            lang={lang}
            latestScores={latestAssessment.scores}
            currentRadarTheme={currentRadarTheme}
            activeMicroFocusIds={activeMicroFocusIds}
            activeMicroPacts={activeMicroPacts}
            fieldPulses={fieldPulses}
            getGoalDescriptions={getGoalDescriptions}
            toggleMicroFocusId={toggleMicroFocusId}
            updateMicroPactCue={updateMicroPactCue}
            addFieldPulse={addFieldPulse}
            deleteFieldPulse={deleteFieldPulse}
            onSelectAbility={handleSelectAbilityDirect}
          />

          {/* 3. 四维能力分布舱（身体 ATH · 意识 AWR · 技术 TEC · 心灵 MNT） */}
          <div className="surface-card p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">
              {t('dashboardCategoriesTitle')}
            </h2>

            <div className="space-y-4">
              {CATEGORY_ORDER.map((category) => {
                const meta = CATEGORY_META[category];
                const catAvg = latestMetrics.categoryScores[category];
                const catColor = getCategoryColorFromTheme(
                  currentRadarTheme,
                  category,
                );

                return (
                  <div key={category} className="space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <span
                          className="font-mono-tabular rounded px-1.5 py-0.5 text-[11px] font-bold text-white"
                          style={{ backgroundColor: catColor }}
                        >
                          {meta.pillar}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)]">
                          {lang === 'zh' ? meta.nameZh : meta.nameEn}
                        </span>
                      </div>
                      <span className="font-mono-tabular font-bold text-[var(--text-primary)]">
                        {catAvg.toFixed(1)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-2">
                      {meta.abilityIds.map((abilityId) => {
                        const ability = ABILITY_MAP[abilityId];
                        const val = latestAssessment.scores[abilityId] ?? 0;
                        const isSelected = selectedAbilityId === abilityId;
                        return (
                          <button
                            key={abilityId}
                            type="button"
                            onClick={() => handleToggleAbility(abilityId)}
                            className="flex flex-col gap-1 rounded-lg border px-2.5 py-2 text-left transition-colors"
                            style={{
                              borderColor: isSelected
                                ? 'var(--brand-accent)'
                                : 'var(--border-subtle)',
                              backgroundColor: isSelected
                                ? 'var(--bg-subtle)'
                                : 'transparent',
                            }}
                          >
                            <div className="flex w-full items-center justify-between text-xs">
                              <span className="truncate text-[var(--text-secondary)]">
                                {lang === 'zh'
                                  ? ability.nameZh
                                  : ability.nameEn}
                              </span>
                              <span className="font-mono-tabular font-semibold text-[var(--text-primary)]">
                                {val.toFixed(1)}
                              </span>
                            </div>
                            <div
                              className="h-1.5 w-full overflow-hidden rounded-full"
                              style={{ backgroundColor: 'var(--bg-subtle)' }}
                            >
                              <div
                                className="h-full rounded-full transition-all duration-300"
                                style={{
                                  width: `${Math.min(100, Math.max(0, val * 10))}%`,
                                  backgroundColor: catColor,
                                }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 本次整体心境随笔（若有） */}
      {latestAssessment.overallNote?.trim() && (
        <div className="surface-card p-5">
          <div className="mb-1.5 text-xs font-medium text-[var(--text-muted)]">
            {lang === 'zh' ? '当期评估整体心境随笔' : 'Session Reflection'}
          </div>
          <p className="font-editorial text-sm sm:text-base leading-relaxed text-[var(--text-primary)]">
            {latestAssessment.overallNote}
          </p>
        </div>
      )}

      {/* AI 教练复盘、苏格拉底灵魂一问与微契约提案闭环区 */}
      <AiCoachPanel
        assessment={latestAssessment}
        comparisonAssessment={previousAssessment}
      />
    </div>
  );
}
