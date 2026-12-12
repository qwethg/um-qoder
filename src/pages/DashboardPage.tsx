import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  BookOpen,
  Calendar,
  Compass,
  Eye,
  Hexagon,
  Layers,
  Palette,
  PlusCircle,
  Share2,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import type { AbilityCategory, AbilityId } from '../types/domain';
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
  createEmptyScores,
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

/**
 * 图腾仪表盘主页（DashboardPage）
 * 空状态温和邀请首次正念评估；有数据态采用「昼省 · 夜芒」非对称 Bento 布局：
 * 主图腾十二边形轮 + 核心指标三联卡 + 本周期微焦点追踪 + 四维能力舱 + AI 教练复盘。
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
    activeMicroFocusIds,
    toggleMicroFocusId,
    getGoalDescriptions,
    openAssessStudio,
    openShareStudio,
    navigate,
    dismissRecalibrationPrompt,
  } = useApp();

  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);
  const isDark = resolvedTheme === 'dark';

  const [selectedAbilityId, setSelectedAbilityId] =
    useState<AbilityId | null>(null);
  const [showGhostOverlay, setShowGhostOverlay] = useState<boolean>(false);
  const [isPickingMicroFocus, setIsPickingMicroFocus] =
    useState<boolean>(false);
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState<boolean>(false);

  const emptyZeroScores = useMemo(() => createEmptyScores(0), []);

  // 计算最新与上一次评估的派生数学指标
  const latestMetrics = useMemo(
    () =>
      latestAssessment
        ? calculateAssessmentMetrics(latestAssessment.scores)
        : null,
    [latestAssessment],
  );
  const prevMetrics = useMemo(
    () =>
      previousAssessment
        ? calculateAssessmentMetrics(previousAssessment.scores)
        : null,
    [previousAssessment],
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

        <span
          className="mb-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            color: 'var(--brand-accent)',
          }}
        >
          <Hexagon size={13} strokeWidth={1.75} />
          <span>{t('brandSlogan')}</span>
        </span>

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

  const formattedDate = new Date(latestAssessment.createdAt).toLocaleDateString(
    lang === 'zh' ? 'zh-CN' : 'en-US',
    { year: 'numeric', month: 'short', day: 'numeric' },
  );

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

      {/* 顶部工作室标题与快捷评估/分享动作栏 */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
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
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
              </button>

              {isThemeMenuOpen && (
                <div
                  className="surface-elevated absolute left-0 top-10 z-30 max-h-72 w-64 overflow-y-auto rounded-xl p-2 shadow-lg"
                >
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
                              style={{ backgroundColor: hex }}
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
              onSelectAbility={(id) =>
                setSelectedAbilityId((prev) => (prev === id ? null : id))
              }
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
                    {lang === 'zh' ? '10 分理想巅峰态' : '10-Pt Ideal Vision'}
                  </span>
                  <span className="mt-0.5 block text-[var(--text-primary)]">
                    {selectedGoals[10]}
                  </span>
                </div>
              </div>

              {selectedNote && (
                <p className="font-editorial mt-2.5 border-t pt-2 text-xs sm:text-sm text-[var(--text-primary)]" style={{ borderColor: 'var(--border-subtle)' }}>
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

        {/* 右栏（5 列）：核心指标三联卡 + 本周期微焦点 + 四维能力舱 */}
        <div className="flex flex-col gap-6 lg:col-span-5">
          {/* 1. 核心指标三联卡 */}
          <div className="grid grid-cols-3 gap-3">
            {/* 总均分 & OVR */}
            <div className="surface-card p-4">
              <div className="text-xs font-medium text-[var(--text-secondary)]">
                {t('dashboardMetricAvg')}
              </div>
              <div className="font-mono-tabular mt-1.5 text-2xl font-bold text-[var(--text-primary)]">
                {latestMetrics.averageScore.toFixed(1)}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1">
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  OVR {latestMetrics.ovrScore}
                </span>
                {prevMetrics &&
                  renderDeltaBadge(
                    latestMetrics.averageScore - prevMetrics.averageScore,
                  )}
              </div>
            </div>

            {/* 圆融度 Balance % */}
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
                <span className="text-[11px] text-[var(--text-muted)]">
                  {lang === 'zh' ? '均衡指数' : 'Harmony'}
                </span>
                {prevMetrics &&
                  renderDeltaBadge(
                    latestMetrics.balanceScore - prevMetrics.balanceScore,
                    '%',
                  )}
              </div>
            </div>

            {/* 12项总分 */}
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

          {/* 2. 本周期微焦点追踪卡（1~3 项） */}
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
                    {t('dashboardMicroFocusTitle')}
                  </h2>
                  <span className="font-mono-tabular text-xs text-[var(--text-muted)]">
                    ({activeMicroFocusIds.length}/3)
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  {t('dashboardMicroFocusDesc')}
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
                    ? '调整焦点'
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
                        {(latestAssessment.scores[ability.id] ?? 0).toFixed(1)}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {activeMicroFocusIds.length === 0 ? (
              <div
                className="rounded-xl border border-dashed p-4 text-center text-xs text-[var(--text-muted)]"
                style={{ borderColor: 'var(--border-strong)' }}
              >
                {t('dashboardMicroFocusEmpty')}
              </div>
            ) : (
              <div className="space-y-2.5">
                {activeMicroFocusIds.map((id) => {
                  const ability = ABILITY_MAP[id];
                  const score = latestAssessment.scores[id] ?? 0;
                  const idealText = getGoalDescriptions(id)[10];
                  return (
                    <div
                      key={id}
                      onClick={() => setSelectedAbilityId(id)}
                      className="cursor-pointer rounded-xl p-3 transition-colors"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-primary)]">
                        <span>
                          ◆ {lang === 'zh' ? ability.nameZh : ability.nameEn}
                        </span>
                        <span className="font-mono-tabular text-[var(--brand-accent)]">
                          {score.toFixed(1)} → 10.0
                        </span>
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                        {idealText}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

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
                            onClick={() =>
                              setSelectedAbilityId((prev) =>
                                prev === abilityId ? null : abilityId,
                              )
                            }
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

      {/* AI 教练复盘与一句判词闭环区 */}
      <AiCoachPanel
        assessment={latestAssessment}
        comparisonAssessment={previousAssessment}
      />
    </div>
  );
}
