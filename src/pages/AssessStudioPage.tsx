import { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Home,
  Maximize2,
  Minus,
  PenLine,
  Plus,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  AbilityCategory,
  AbilityId,
  AssessmentRecord,
  GoalTier,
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
  calculateAssessmentMetrics,
  clampAbilityScore,
  createEmptyScores,
  normalizeScores,
} from '../lib/metrics';

/** 四大维度评估分幕顺序 */
const STAGE_CATEGORIES: readonly AbilityCategory[] = [
  'athleticism',
  'awareness',
  'technique',
  'mind',
];

const ALL_GOAL_TIERS: readonly GoalTier[] = [3, 5, 7, 10];

/**
 * 「实时生长之轮」互动评估台（AssessStudioPage）
 * 支持单页流式评估与 4 幕正念沉浸评估一键切换；配备上次 Ghost 虚影滑轨、
 * ±0.5 微调键、动态 3/5/7/10 理想锚点浮现、轻量随笔抽屉与保存完成仪式视图。
 */
export function AssessStudioPage() {
  const {
    assessments,
    latestAssessment,
    assessInitMode,
    preferences,
    resolvedTheme,
    currentRadarTheme,
    activeMicroFocusIds,
    toggleMicroFocusId,
    getGoalDescriptions,
    saveAssessment,
    openShareStudio,
    navigate,
  } = useApp();

  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);
  const isDark = resolvedTheme === 'dark';

  // 首次无历史记录或外部显式指定深度校准时，默认开启 4 幕沉浸仪式模式
  const [isStageMode, setIsStageMode] = useState<boolean>(
    () => assessments.length === 0 || Boolean(assessInitMode?.forceStages),
  );
  const [stageIndex, setStageIndex] = useState<number>(0);

  // 草稿评分（默认继承上一次评估分值便于增量校准，首次评估默认 5.0 中值）
  const [draftScores, setDraftScores] = useState<Record<AbilityId, number>>(
    () =>
      latestAssessment
        ? normalizeScores(latestAssessment.scores)
        : createEmptyScores(5),
  );
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [overallNote, setOverallNote] = useState<string>('');

  // 当前交互聚焦的能力项、展开了全部 4 档锚点的能力集合、展开了随笔抽屉的能力集合
  const [activeAbilityId, setActiveAbilityId] = useState<AbilityId | null>(
    'running_jumping',
  );
  const [expandedAllTiers, setExpandedAllTiers] = useState<
    Record<string, boolean>
  >({});
  const [openNoteDrawers, setOpenNoteDrawers] = useState<
    Record<string, boolean>
  >({});
  const [isMobileWheelModalOpen, setIsMobileWheelModalOpen] =
    useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // 保存完成后的仪式态快照与保存前的历史基准快照
  const [savedCeremonyRecord, setSavedCeremonyRecord] =
    useState<AssessmentRecord | null>(null);
  const [ceremonyBaseline, setCeremonyBaseline] =
    useState<AssessmentRecord | null>(null);

  // 响应外部带 forceStages 参数重新打开评估台
  useEffect(() => {
    if (assessInitMode?.forceStages !== undefined) {
      setIsStageMode(Boolean(assessInitMode.forceStages));
      setStageIndex(0);
    }
  }, [assessInitMode]);

  const draftMetrics = useMemo(
    () => calculateAssessmentMetrics(draftScores),
    [draftScores],
  );
  const baselineMetrics = useMemo(
    () =>
      latestAssessment
        ? calculateAssessmentMetrics(latestAssessment.scores)
        : null,
    [latestAssessment],
  );

  // 更新单项能力得分（严格 0.5 步长钳制）
  const handleScoreChange = (abilityId: AbilityId, nextVal: number): void => {
    const clamped = clampAbilityScore(nextVal);
    setActiveAbilityId(abilityId);
    setDraftScores((prev) => ({
      ...prev,
      [abilityId]: clamped,
    }));
  };

  const handleStepScore = (abilityId: AbilityId, delta: number): void => {
    const current = draftScores[abilityId] ?? 5;
    handleScoreChange(abilityId, current + delta);
  };

  const toggleNoteDrawer = (abilityId: AbilityId): void => {
    setActiveAbilityId(abilityId);
    setOpenNoteDrawers((prev) => ({
      ...prev,
      [abilityId]: !prev[abilityId],
    }));
  };

  const toggleAllTiersView = (abilityId: AbilityId): void => {
    setExpandedAllTiers((prev) => ({
      ...prev,
      [abilityId]: !prev[abilityId],
    }));
  };

  const scrollToCategorySection = (category: AbilityCategory): void => {
    if (isStageMode) {
      const idx = STAGE_CATEGORIES.indexOf(category);
      if (idx >= 0) {
        setStageIndex(idx);
      }
      return;
    }
    if (typeof document !== 'undefined') {
      const el = document.getElementById(`assess-section-${category}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // 保存本次评估记录并进入完成仪式视图
  const handleSaveAssessment = async (): Promise<void> => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const cleanedNotes: Record<string, string> = {};
      let filledCount = 0;
      for (const ability of ABILITIES) {
        const text = draftNotes[ability.id]?.trim();
        if (text) {
          cleanedNotes[ability.id] = text;
          filledCount += 1;
        }
      }

      // Spec §6.4: 开启分幕模式或全部写有随笔记为 'deep'，否则记为 'quick'
      const assessmentType =
        isStageMode || filledCount >= ABILITIES.length ? 'deep' : 'quick';

      const newRecord: AssessmentRecord = {
        id: `assess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        type: assessmentType,
        scores: { ...draftScores },
        notes: cleanedNotes,
        overallNote: overallNote.trim() || undefined,
        microFocusIds: [...activeMicroFocusIds],
      };

      const prevSnapshot = latestAssessment;
      await saveAssessment(newRecord);
      setCeremonyBaseline(prevSnapshot);
      setSavedCeremonyRecord(newRecord);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } finally {
      setIsSaving(false);
    }
  };

  // ==================== 评估完成仪式视图 ====================
  if (savedCeremonyRecord) {
    const savedMetrics = calculateAssessmentMetrics(savedCeremonyRecord.scores);
    const prevCeremonyMetrics = ceremonyBaseline
      ? calculateAssessmentMetrics(ceremonyBaseline.scores)
      : null;

    const avgDelta = prevCeremonyMetrics
      ? Number(
          (savedMetrics.averageScore - prevCeremonyMetrics.averageScore).toFixed(
            1,
          ),
        )
      : 0;
    const balDelta = prevCeremonyMetrics
      ? savedMetrics.balanceScore - prevCeremonyMetrics.balanceScore
      : 0;

    return (
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto max-w-4xl space-y-6 pb-12"
      >
        {/* 仪式横幅与新旧双轮对比 */}
        <div className="surface-card p-6 sm:p-8">
          <div className="text-center">
            <span
              className="mb-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--brand-accent)',
              }}
            >
              <CheckCircle2 size={14} strokeWidth={1.75} />
              <span>
                {savedCeremonyRecord.type === 'deep'
                  ? t('dashboardDeepAssess')
                  : t('dashboardQuickAssess')}
              </span>
            </span>

            <h1 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)]">
              {t('assessCeremonyTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {t('assessCeremonySubtitle')}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
            <div className="mx-auto w-full max-w-[380px] md:col-span-7">
              <UltimateWheelChart
                scores={savedCeremonyRecord.scores}
                comparisonScores={ceremonyBaseline?.scores}
                theme={currentRadarTheme}
                styleMode={preferences.radarStyle}
                isDark={isDark}
                microFocusIds={activeMicroFocusIds}
                language={lang}
              />
            </div>

            <div className="space-y-4 md:col-span-5">
              <div
                className="rounded-xl p-4"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="text-xs text-[var(--text-secondary)]">
                  {t('dashboardMetricAvg')} · OVR {savedMetrics.ovrScore}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="font-mono-tabular text-3xl font-bold text-[var(--text-primary)]">
                    {savedMetrics.averageScore.toFixed(1)}
                  </span>
                  {prevCeremonyMetrics && (
                    <span
                      className="font-mono-tabular text-xs font-semibold"
                      style={{
                        color:
                          avgDelta > 0
                            ? 'var(--delta-up)'
                            : avgDelta < 0
                              ? 'var(--delta-down)'
                              : 'var(--text-muted)',
                      }}
                    >
                      ({avgDelta > 0 ? `+${avgDelta}` : avgDelta})
                    </span>
                  )}
                </div>
              </div>

              <div
                className="rounded-xl p-4"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="text-xs text-[var(--text-secondary)]">
                  {t('dashboardMetricBalance')}
                </div>
                <div className="mt-1 flex items-baseline gap-2">
                  <span
                    className="font-mono-tabular text-3xl font-bold"
                    style={{ color: 'var(--brand-accent)' }}
                  >
                    {savedMetrics.balanceScore}%
                  </span>
                  {prevCeremonyMetrics && (
                    <span
                      className="font-mono-tabular text-xs font-semibold"
                      style={{
                        color:
                          balDelta > 0
                            ? 'var(--delta-up)'
                            : balDelta < 0
                              ? 'var(--delta-down)'
                              : 'var(--text-muted)',
                      }}
                    >
                      ({balDelta > 0 ? `+${balDelta}%` : `${balDelta}%`})
                    </span>
                  )}
                </div>
              </div>

              {/* 快捷跳转操作 */}
              <div className="flex flex-col gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openShareStudio({ assessmentId: savedCeremonyRecord.id })
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold"
                  style={{
                    backgroundColor: 'var(--brand-accent)',
                    color: 'var(--bg-surface)',
                  }}
                >
                  <Share2 size={16} strokeWidth={1.75} />
                  <span>{t('assessCeremonyViewCard')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('dashboard')}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium"
                  style={{
                    borderColor: 'var(--border-strong)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Home size={15} strokeWidth={1.75} />
                  <span>{t('assessCeremonyBackHome')}</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* 本周期微焦点勾选器（1~3 项） */}
        <div className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Compass
                size={16}
                strokeWidth={1.75}
                style={{ color: 'var(--brand-accent)' }}
              />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('dashboardMicroFocusTitle')} ({activeMicroFocusIds.length}/3)
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {lang === 'zh'
                ? '点击选择 1~3 项下一阶段专注打磨的能力'
                : 'Pick 1 to 3 abilities for your next training cycle'}
            </span>
          </div>

          <div className="flex flex-wrap gap-2">
            {ABILITIES.map((ability) => {
              const checked = activeMicroFocusIds.includes(ability.id);
              const val = savedCeremonyRecord.scores[ability.id] ?? 0;
              return (
                <button
                  key={ability.id}
                  type="button"
                  onClick={() => {
                    void toggleMicroFocusId(ability.id);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors"
                  style={{
                    borderColor: checked
                      ? 'var(--brand-accent)'
                      : 'var(--border-subtle)',
                    backgroundColor: checked
                      ? 'var(--brand-accent)'
                      : 'var(--bg-subtle)',
                    color: checked
                      ? 'var(--bg-surface)'
                      : 'var(--text-primary)',
                  }}
                >
                  {checked && <Check size={12} strokeWidth={2} />}
                  <span>
                    {lang === 'zh' ? ability.nameZh : ability.nameEn}
                  </span>
                  <span className="font-mono-tabular opacity-80">
                    {val.toFixed(1)}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* AI 教练即时流式复盘 */}
        <AiCoachPanel
          assessment={savedCeremonyRecord}
          comparisonAssessment={ceremonyBaseline}
        />
      </motion.div>
    );
  }

  // ==================== 评估进行中视图 ====================
  const visibleCategories = isStageMode
    ? [STAGE_CATEGORIES[stageIndex] ?? 'athleticism']
    : STAGE_CATEGORIES;

  return (
    <div className="space-y-6 pb-14">
      {/* 顶部标题与流式/分幕双模式切换栏 */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('assessStudioTitle')}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {lang === 'zh'
              ? '相对于你心中可预见的未来理想状态（10分），倾听此刻的真实位置'
              : 'Measure your present satisfaction relative to your personal 10-point ideal self'}
          </p>
        </div>

        {/* 单页流式 vs 4幕沉浸切换胶囊 */}
        <div
          className="inline-flex self-start rounded-xl p-1"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            border: '1px solid var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setIsStageMode(false)}
            className="rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: !isStageMode
                ? 'var(--bg-surface)'
                : 'transparent',
              color: !isStageMode
                ? 'var(--text-primary)'
                : 'var(--text-secondary)',
            }}
          >
            {t('assessModeStream')}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsStageMode(true);
              setStageIndex(0);
            }}
            className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: isStageMode
                ? 'var(--bg-surface)'
                : 'transparent',
              color: isStageMode
                ? 'var(--brand-accent)'
                : 'var(--text-secondary)',
            }}
          >
            <Sparkles size={12} strokeWidth={1.75} />
            <span>
              {t('assessModeStages')}{' '}
              {isStageMode ? `(${stageIndex + 1}/4)` : ''}
            </span>
          </button>
        </div>
      </header>

      {/* 移动端顶部吸顶迷你实时轮 + 四维跳转胶囊（< 1024px 展示） */}
      <div className="surface-elevated sticky top-14 z-20 rounded-2xl p-3 lg:hidden">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIsMobileWheelModalOpen(true)}
            className="flex items-center gap-3 text-left"
          >
            <div className="h-16 w-16 shrink-0">
              <UltimateWheelChart
                scores={draftScores}
                comparisonScores={latestAssessment?.scores}
                theme={currentRadarTheme}
                styleMode={preferences.radarStyle}
                isDark={isDark}
                compact
                size={96}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono-tabular text-base font-bold text-[var(--text-primary)]">
                  AVG {draftMetrics.averageScore.toFixed(1)}
                </span>
                <span
                  className="font-mono-tabular text-xs font-semibold"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  BAL {draftMetrics.balanceScore}%
                </span>
              </div>
              <span className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                <Maximize2 size={11} strokeWidth={1.75} />
                <span>
                  {lang === 'zh' ? '点击展开大图预览' : 'Tap to expand wheel'}
                </span>
              </span>
            </div>
          </button>

          {/* 四维锚点快速跳转胶囊 */}
          <div className="flex flex-wrap justify-end gap-1">
            {STAGE_CATEGORIES.map((cat, idx) => {
              const meta = CATEGORY_META[cat];
              const isCurrentStage = isStageMode && stageIndex === idx;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => scrollToCategorySection(cat)}
                  className="font-mono-tabular rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: isCurrentStage
                      ? 'var(--brand-accent)'
                      : 'var(--bg-subtle)',
                    color: isCurrentStage
                      ? 'var(--bg-surface)'
                      : 'var(--text-secondary)',
                  }}
                >
                  {meta.pillar}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 移动端点击展开大图弹窗 */}
      {isMobileWheelModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 lg:hidden"
          style={{ backgroundColor: 'rgba(11, 14, 20, 0.72)' }}
          onClick={() => setIsMobileWheelModalOpen(false)}
        >
          <div
            className="surface-card w-full max-w-md p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'zh' ? '实时生长之轮预览' : 'Live Wheel Preview'}
              </span>
              <button
                type="button"
                onClick={() => setIsMobileWheelModalOpen(false)}
                className="rounded-lg p-1 text-[var(--text-secondary)]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <UltimateWheelChart
              scores={draftScores}
              comparisonScores={latestAssessment?.scores}
              theme={currentRadarTheme}
              styleMode={preferences.radarStyle}
              isDark={isDark}
              selectedAbilityId={activeAbilityId}
              onSelectAbility={setActiveAbilityId}
              language={lang}
            />
          </div>
        </div>
      )}

      {/* 桌面双栏联动主舞台（左常驻生长之轮 + 右四维滑轨评分行） */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* 左侧桌面端常驻实时飞盘之轮（5 列） */}
        <aside className="surface-card sticky top-6 hidden p-5 lg:col-span-5 lg:block">
          <div className="mx-auto w-full max-w-[420px]">
            <UltimateWheelChart
              scores={draftScores}
              comparisonScores={latestAssessment?.scores}
              theme={currentRadarTheme}
              styleMode={preferences.radarStyle}
              isDark={isDark}
              selectedAbilityId={activeAbilityId}
              onSelectAbility={(id) => setActiveAbilityId(id)}
              microFocusIds={activeMicroFocusIds}
              language={lang}
            />
          </div>

          {/* 实时联动指标读数条 */}
          <div
            className="mt-3 grid grid-cols-3 divide-x rounded-xl py-3 text-center"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
            }}
          >
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t('dashboardMetricAvg')}
              </div>
              <div className="font-mono-tabular mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                {draftMetrics.averageScore.toFixed(1)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t('dashboardMetricBalance')}
              </div>
              <div
                className="font-mono-tabular mt-0.5 text-lg font-bold"
                style={{ color: 'var(--brand-accent)' }}
              >
                {draftMetrics.balanceScore}%
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[var(--text-muted)]">
                {t('dashboardMetricTotal')}
              </div>
              <div className="font-mono-tabular mt-0.5 text-lg font-bold text-[var(--text-primary)]">
                {draftMetrics.totalScore.toFixed(1)}
              </div>
            </div>
          </div>

          {latestAssessment && baselineMetrics && (
            <p className="mt-2.5 text-center text-[11px] text-[var(--text-muted)]">
              {lang === 'zh'
                ? `底层灰阶虚线为上次评估 (${baselineMetrics.averageScore.toFixed(1)} 均分)`
                : `Dashed underlay shows last session (Avg ${baselineMetrics.averageScore.toFixed(1)})`}
            </p>
          )}
        </aside>

        {/* 右侧四维能力评分列表（7 列） */}
        <div className="space-y-6 lg:col-span-7">
          {/* 4 幕模式顶部步骤进度条 */}
          {isStageMode && (
            <div className="surface-card flex items-center justify-between gap-2 p-3.5">
              {STAGE_CATEGORIES.map((cat, idx) => {
                const meta = CATEGORY_META[cat];
                const isCurrent = idx === stageIndex;
                const isDone = idx < stageIndex;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setStageIndex(idx)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor: isCurrent
                        ? 'var(--brand-accent)'
                        : isDone
                          ? 'var(--bg-subtle)'
                          : 'transparent',
                      color: isCurrent
                        ? 'var(--bg-surface)'
                        : 'var(--text-primary)',
                    }}
                  >
                    <span className="font-mono-tabular">
                      {idx + 1}/4
                    </span>
                    <span>
                      {lang === 'zh' ? meta.nameZh : meta.nameEn}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 按维度分组渲染每条能力评分行 */}
          {visibleCategories.map((category) => {
            const catMeta = CATEGORY_META[category];
            const catColor = getCategoryColorFromTheme(
              currentRadarTheme,
              category,
            );
            const catAvg = draftMetrics.categoryScores[category];

            return (
              <section
                key={category}
                id={`assess-section-${category}`}
                className="surface-card p-5 sm:p-6 space-y-5"
              >
                {/* 维度栏头 */}
                <div
                  className="flex items-center justify-between border-b pb-3"
                  style={{ borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="font-mono-tabular rounded-md px-2 py-0.5 text-xs font-bold text-white"
                      style={{ backgroundColor: catColor }}
                    >
                      {catMeta.pillar}
                    </span>
                    <h2 className="text-base font-bold text-[var(--text-primary)]">
                      {lang === 'zh' ? catMeta.nameZh : catMeta.nameEn}
                    </h2>
                  </div>
                  <div className="font-mono-tabular text-sm font-semibold text-[var(--text-secondary)]">
                    AVG {catAvg.toFixed(1)}
                  </div>
                </div>

                {/* 该维度下属能力行 */}
                <div className="space-y-5">
                  {catMeta.abilityIds.map((abilityId) => {
                    const ability = ABILITY_MAP[abilityId];
                    const score = draftScores[abilityId] ?? 5;
                    const ghostScore = latestAssessment
                      ? clampAbilityScore(latestAssessment.scores[abilityId])
                      : null;
                    const delta =
                      ghostScore !== null
                        ? Number((score - ghostScore).toFixed(1))
                        : null;

                    const isRowActive = activeAbilityId === abilityId;
                    const currentTier = getGoalTierForScore(score);
                    const goalDescs = getGoalDescriptions(abilityId);
                    const isAllTiersOpen = Boolean(expandedAllTiers[abilityId]);
                    const isNoteOpen = Boolean(openNoteDrawers[abilityId]);
                    const noteValue = draftNotes[abilityId] ?? '';
                    const hasNote = noteValue.trim().length > 0;

                    return (
                      <div
                        key={abilityId}
                        onClick={() => setActiveAbilityId(abilityId)}
                        className="rounded-xl border p-4 transition-colors"
                        style={{
                          borderColor: isRowActive
                            ? 'var(--border-strong)'
                            : 'var(--border-subtle)',
                          backgroundColor: isRowActive
                            ? 'var(--bg-canvas)'
                            : 'var(--bg-surface)',
                        }}
                      >
                        {/* 第一行：能力名 + 说明 + 等宽分值 + 分差 + 随笔按钮 */}
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-2">
                              <h3 className="text-sm font-semibold text-[var(--text-primary)]">
                                {lang === 'zh'
                                  ? ability.nameZh
                                  : ability.nameEn}
                              </h3>
                              <span className="text-xs text-[var(--text-muted)]">
                                {lang === 'zh'
                                  ? ability.descZh
                                  : ability.descEn}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2.5">
                            {/* 当前分值与较上次差值 */}
                            <div className="flex items-baseline gap-1.5">
                              <span
                                className="font-mono-tabular text-xl font-bold"
                                style={{ color: catColor }}
                              >
                                {score.toFixed(1)}
                              </span>
                              {delta !== null && (
                                <span
                                  className="font-mono-tabular text-xs font-semibold"
                                  style={{
                                    color:
                                      delta > 0
                                        ? 'var(--delta-up)'
                                        : delta < 0
                                          ? 'var(--delta-down)'
                                          : 'var(--text-muted)',
                                  }}
                                >
                                  {delta > 0
                                    ? `+${delta.toFixed(1)}`
                                    : delta < 0
                                      ? delta.toFixed(1)
                                      : '='}
                                </span>
                              )}
                            </div>

                            {/* 随笔抽屉开关（有内容时高亮标记） */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleNoteDrawer(abilityId);
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
                              style={{
                                borderColor:
                                  hasNote || isNoteOpen
                                    ? 'var(--brand-accent)'
                                    : 'var(--border-subtle)',
                                backgroundColor: hasNote
                                  ? 'var(--bg-subtle)'
                                  : 'transparent',
                                color:
                                  hasNote || isNoteOpen
                                    ? 'var(--brand-accent)'
                                    : 'var(--text-secondary)',
                              }}
                            >
                              <PenLine size={12} strokeWidth={1.75} />
                              <span>{t('assessNoteDrawer')}</span>
                              {hasNote && (
                                <span
                                  className="inline-block h-1.5 w-1.5 rounded-full"
                                  style={{
                                    backgroundColor: 'var(--brand-accent)',
                                  }}
                                />
                              )}
                            </button>
                          </div>
                        </div>

                        {/* 第二行：-0.5 微调按钮 + 双层 Ghost 虚影滑轨 + +0.5 微调按钮 */}
                        <div className="mt-3.5 flex items-center gap-3">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStepScore(abilityId, -0.5);
                            }}
                            disabled={score <= 0}
                            aria-label={`${ability.nameZh} -0.5`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-35"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Minus size={14} strokeWidth={2} />
                          </button>

                          <div className="relative flex-1 py-2">
                            {/* 底层彩色已填进度条 */}
                            <div
                              className="pointer-events-none absolute left-0 top-1/2 h-2 -translate-y-1/2 rounded-full transition-all duration-150"
                              style={{
                                width: `${(score / 10) * 100}%`,
                                backgroundColor: catColor,
                                opacity: 0.45,
                              }}
                            />

                            {/* 底层上次评估 Ghost 虚影锚点圆环 */}
                            {ghostScore !== null && (
                              <div
                                title={`${t('assessGhostAnchor')}: ${ghostScore.toFixed(1)}`}
                                className="pointer-events-none absolute top-1/2 z-0 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed"
                                style={{
                                  left: `${(ghostScore / 10) * 100}%`,
                                  borderColor: 'var(--text-secondary)',
                                  backgroundColor: 'var(--bg-canvas)',
                                }}
                              />
                            )}

                            <input
                              type="range"
                              min={0}
                              max={10}
                              step={0.5}
                              value={score}
                              aria-label={
                                lang === 'zh' ? ability.nameZh : ability.nameEn
                              }
                              onFocus={() => setActiveAbilityId(abilityId)}
                              onChange={(e) =>
                                handleScoreChange(
                                  abilityId,
                                  Number.parseFloat(e.target.value),
                                )
                              }
                              className="uw-slider relative z-10 block"
                            />
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleStepScore(abilityId, 0.5);
                            }}
                            disabled={score >= 10}
                            aria-label={`${ability.nameZh} +0.5`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors disabled:opacity-35"
                            style={{
                              borderColor: 'var(--border-strong)',
                              backgroundColor: 'var(--bg-surface)',
                              color: 'var(--text-primary)',
                            }}
                          >
                            <Plus size={14} strokeWidth={2} />
                          </button>
                        </div>

                        {/* 第三行：动态浮现当前分值段对应的理想锚点（活跃行或展开态展示） */}
                        {(isRowActive || isAllTiersOpen) && (
                          <div
                            className="mt-3 rounded-lg px-3 py-2.5 text-xs"
                            style={{ backgroundColor: 'var(--bg-subtle)' }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono-tabular font-semibold text-[var(--brand-accent)]">
                                {t('assessTierHint')} · {currentTier}{' '}
                                {lang === 'zh' ? '分档' : 'pts'}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleAllTiersView(abilityId);
                                }}
                                className="inline-flex items-center gap-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                              >
                                <span>
                                  {isAllTiersOpen
                                    ? lang === 'zh'
                                      ? '收起全部档位'
                                      : 'Hide all tiers'
                                    : lang === 'zh'
                                      ? '查看全部 4 档'
                                      : 'All 4 tiers'}
                                </span>
                                {isAllTiersOpen ? (
                                  <ChevronUp size={12} strokeWidth={1.75} />
                                ) : (
                                  <ChevronDown size={12} strokeWidth={1.75} />
                                )}
                              </button>
                            </div>

                            {!isAllTiersOpen ? (
                              <p className="mt-1 leading-relaxed text-[var(--text-primary)]">
                                {goalDescs[currentTier]}
                              </p>
                            ) : (
                              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                                {ALL_GOAL_TIERS.map((tier) => (
                                  <div
                                    key={tier}
                                    className="rounded-md border p-2"
                                    style={{
                                      backgroundColor: 'var(--bg-surface)',
                                      borderColor:
                                        tier === currentTier
                                          ? 'var(--brand-accent)'
                                          : 'var(--border-subtle)',
                                    }}
                                  >
                                    <span className="font-mono-tabular font-bold text-[var(--brand-accent)]">
                                      {tier} {lang === 'zh' ? '分' : 'pts'}：
                                    </span>
                                    <span className="text-[var(--text-primary)]">
                                      {goalDescs[tier]}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* 第四行：按需展开的个人随笔抽屉 */}
                        {isNoteOpen && (
                          <div className="mt-3">
                            <textarea
                              rows={2}
                              value={noteValue}
                              onChange={(e) =>
                                setDraftNotes((prev) => ({
                                  ...prev,
                                  [abilityId]: e.target.value,
                                }))
                              }
                              placeholder={t('assessNotePlaceholder')}
                              className="font-editorial w-full rounded-lg border p-3 text-sm outline-none transition-colors"
                              style={{
                                backgroundColor: 'var(--bg-surface)',
                                borderColor: 'var(--border-strong)',
                                color: 'var(--text-primary)',
                              }}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* 整体感受随笔（单页流式模式常驻底部，4幕模式在第 4 幕展示） */}
          {(!isStageMode || stageIndex === STAGE_CATEGORIES.length - 1) && (
            <section className="surface-card p-5 sm:p-6 space-y-2.5">
              <label
                htmlFor="assess-overall-note"
                className="block text-sm font-semibold text-[var(--text-primary)]"
              >
                {t('assessOverallNoteTitle')}
              </label>
              <textarea
                id="assess-overall-note"
                rows={3}
                value={overallNote}
                onChange={(e) => setOverallNote(e.target.value)}
                placeholder={t('assessOverallNotePlaceholder')}
                className="font-editorial w-full rounded-xl border p-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </section>
          )}

          {/* 底部前进/后退或保存按钮栏 */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            {isStageMode && stageIndex > 0 ? (
              <button
                type="button"
                onClick={() => setStageIndex((prev) => Math.max(0, prev - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border px-5 py-3 text-sm font-medium"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                <ArrowLeft size={16} strokeWidth={1.75} />
                <span>{lang === 'zh' ? '上一幕维度' : 'Previous Stage'}</span>
              </button>
            ) : (
              <div />
            )}

            {isStageMode && stageIndex < STAGE_CATEGORIES.length - 1 ? (
              <button
                type="button"
                onClick={() =>
                  setStageIndex((prev) =>
                    Math.min(STAGE_CATEGORIES.length - 1, prev + 1),
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-xl px-6 py-3 text-sm font-semibold"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--bg-surface)',
                }}
              >
                <span>
                  {lang === 'zh'
                    ? `下一幕 (${stageIndex + 2}/4)`
                    : `Next Stage (${stageIndex + 2}/4)`}
                </span>
                <ArrowRight size={16} strokeWidth={1.75} />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => {
                  void handleSaveAssessment();
                }}
                className="inline-flex items-center gap-2 rounded-xl px-7 py-3.5 text-sm font-semibold shadow-sm transition-transform active:scale-[0.98] disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--bg-surface)',
                }}
              >
                <Check size={17} strokeWidth={2} />
                <span>
                  {isSaving ? t('assessSaving') : t('assessSaveButton')}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
