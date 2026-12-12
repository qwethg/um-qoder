import { useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  ChevronDown,
  ChevronUp,
  History,
  Layers,
  Share2,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { UltimateWheelChart } from '../components/wheel/UltimateWheelChart';
import { ABILITIES } from '../constants/abilities';
import {
  calculateAssessmentMetrics,
  compareAssessments,
} from '../lib/metrics';
import { createTranslator } from '../constants/i18n';
import type { AbilityId } from '../types/domain';

type HistoryTab = 'timeline' | 'compare' | 'trends';
type TimeRange = '30d' | '90d' | '365d' | 'all';
type TrendDimension = 'overall' | 'balance' | 'categories' | 'custom';

/**
 * 时光回溯（时间轴、双轮对比、趋势演进）页面组件
 */
export function HistoryPage() {
  const {
    assessments,
    currentRadarTheme,
    resolvedTheme,
    preferences,
    openShareStudio,
    openAssessStudio,
    deleteAssessment,
    playerProfile,
  } = useApp();

  const isZh = preferences.language === 'zh';
  const t = createTranslator(preferences.language);
  const isDark = resolvedTheme === 'dark';

  // 顶层三段式子导航切换
  const [activeTab, setActiveTab] = useState<HistoryTab>('timeline');

  // 时间轴展开的单项详情 ID 字典
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // 删除确认二次弹窗 ID
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // 对比视图中选中的较新与较老评估 ID
  const [currentId, setCurrentId] = useState<string>(assessments[0]?.id ?? '');
  const [baselineId, setBaselineId] = useState<string>(
    assessments[1]?.id ?? assessments[0]?.id ?? '',
  );

  // 趋势演进状态
  const [timeRange, setTimeRange] = useState<TimeRange>('90d');
  const [trendDim, setTrendDim] = useState<TrendDimension>('overall');
  const [selectedAbilityIds, setSelectedAbilityIds] = useState<AbilityId[]>([
    'throwing',
    'catching',
  ]);
  const [hoveredPoint, setHoveredPoint] = useState<{
    dateStr: string;
    label: string;
    value: number;
    x: number;
    y: number;
  } | null>(null);

  // 按时间正序过滤计算趋势序列 (放在顶层无条件执行)
  const trendPoints = useMemo(() => {
    const now = Date.now();
    const daysLimit =
      timeRange === '30d'
        ? 30
        : timeRange === '90d'
          ? 90
          : timeRange === '365d'
            ? 365
            : Infinity;

    return [...assessments]
      .filter((a) => {
        const diffDays = (now - new Date(a.createdAt).getTime()) / (1000 * 60 * 60 * 24);
        return diffDays <= daysLimit;
      })
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }, [assessments, timeRange]);

  // 空状态处理
  if (assessments.length === 0) {
    return (
      <div className="max-w-2xl mx-auto py-16 px-4 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-[var(--bg-subtle)] flex items-center justify-center text-[var(--text-muted)]">
          <History className="w-8 h-8 opacity-60" />
        </div>
        <h2 className="text-xl font-semibold text-[var(--text-primary)] mb-2">
          {t('historyEmpty', '暂无评估历史记录')}
        </h2>
        <p className="text-sm text-[var(--text-secondary)] mb-6 max-w-sm mx-auto">
          {isZh
            ? '每一次打分与随笔，都是与理想自我的珍贵对话。开始你的第一次评估吧。'
            : 'Every rating and note is a valuable dialogue with your ideal self.'}
        </p>
        <button
          type="button"
          onClick={() => openAssessStudio()}
          className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl font-medium bg-[var(--brand-accent)] text-white shadow-sm hover:opacity-90 transition-all"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t('dashboardStartFirstAssess', '开启正念评估')}</span>
        </button>
      </div>
    );
  }

  // ==================== 1. 时间轴视图 ====================
  const renderTimeline = () => {
    return (
      <div className="space-y-4 max-w-4xl mx-auto">
        {assessments.map((record) => {
          const metrics = calculateAssessmentMetrics(record.scores, playerProfile.role);
          const isExpanded = expandedId === record.id;
          const isConfirming = confirmDeleteId === record.id;
          const dateStr = new Date(record.createdAt).toLocaleDateString(
            isZh ? 'zh-CN' : 'en-US',
            { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
          );

          return (
            <div
              key={record.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 transition-all hover:border-[var(--border-strong)]"
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                {/* 左区：迷你缩略雷达图 + 基础信息 */}
                <div className="flex items-center space-x-4">
                  <div className="shrink-0 p-1 rounded-xl bg-[var(--bg-subtle)]/50">
                    <UltimateWheelChart
                      scores={record.scores}
                      theme={currentRadarTheme}
                      isDark={isDark}
                      compact
                      size={110}
                    />
                  </div>

                  <div>
                    <div className="flex items-center space-x-2 mb-1.5">
                      <span className="flex items-center text-xs text-[var(--text-muted)] font-mono">
                        <Calendar className="w-3.5 h-3.5 mr-1 inline" />
                        {dateStr}
                      </span>
                      <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                        Ch.{record.chapterNumber ?? 1}
                      </span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-mono font-medium ${
                          record.type === 'deep'
                            ? 'bg-[var(--brand-accent)]/15 text-[var(--brand-accent)]'
                            : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {record.type === 'deep'
                          ? isZh ? '深度复盘' : 'Deep'
                          : isZh ? '快速校准' : 'Quick'}
                      </span>
                      {record.isBlindAssessed && (
                        <span className="text-xs px-2 py-0.5 rounded-full font-mono font-medium bg-amber-500/15 text-amber-700 dark:text-amber-400">
                          净心盲评
                        </span>
                      )}
                    </div>

                    {/* 判词或总体感受摘要 */}
                    <div className="font-editorial text-sm sm:text-base text-[var(--text-primary)] line-clamp-1 italic">
                      {record.aiVerdict
                        ? `“${record.aiVerdict}”`
                        : record.overallNote
                          ? `“${record.overallNote}”`
                          : isZh ? '未记录专属判词' : 'No verdict recorded'}
                    </div>

                    {/* 三联核心指标胶囊 */}
                    <div className="flex items-center space-x-3 mt-2 text-xs font-mono">
                      <span className="text-[var(--text-secondary)]">
                        {t('dashboardMetricAvg', '均分')}:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {metrics.averageScore.toFixed(1)}
                        </strong>
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-secondary)]">
                        OVR:{' '}
                        <strong className="text-[var(--text-primary)]">
                          {metrics.ovrScore}
                        </strong>
                      </span>
                      <span className="text-[var(--text-muted)]">·</span>
                      <span className="text-[var(--text-secondary)]">
                        {t('dashboardMetricBalance', '圆融度')}:{' '}
                        <strong className="text-[var(--brand-accent)]">
                          {metrics.balanceScore}%
                        </strong>
                      </span>
                    </div>
                  </div>
                </div>

                {/* 右区：操作按钮 */}
                <div className="flex items-center space-x-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => openShareStudio({ assessmentId: record.id })}
                    className="flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] hover:border-[var(--brand-accent)] text-[var(--text-primary)] transition-colors"
                    title={t('dashboardGenerateCard', '生成球员卡')}
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">{isZh ? '球员卡' : 'Card'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : record.id)}
                    className="p-1.5 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent hover:border-[var(--border-subtle)] transition-colors"
                    title={isExpanded ? '收起详情' : '展开 12 项得分与随笔'}
                  >
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4" />
                    ) : (
                      <ChevronDown className="w-4 h-4" />
                    )}
                  </button>

                  {/* 删除二次确认按钮 */}
                  {isConfirming ? (
                    <div className="flex items-center space-x-1 pl-1">
                      <button
                        type="button"
                        onClick={() => {
                          void deleteAssessment(record.id);
                          setConfirmDeleteId(null);
                        }}
                        className="px-2.5 py-1 text-xs rounded bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
                      >
                        {isZh ? '确认删' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      >
                        {isZh ? '取消' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(record.id)}
                      className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
                      title={t('delete', '删除此条记录')}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {/* 展开的 12 项能力得分与随笔手记 */}
              {isExpanded && (
                <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-4">
                  {(record.socraticQuestion || record.socraticReply || record.coachFollowUp) && (
                    <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-500/20 rounded-xl space-y-2">
                      {record.socraticQuestion && (
                        <div className="text-xs">
                          <span className="font-bold text-amber-700 dark:text-amber-500">教练追问：</span>
                          <span className="text-[var(--text-primary)]">{record.socraticQuestion}</span>
                        </div>
                      )}
                      {record.socraticReply && (
                        <div className="text-xs pl-3 border-l-2 border-amber-500/30 text-[var(--text-secondary)] italic">
                          "{record.socraticReply}"
                        </div>
                      )}
                      {record.coachFollowUp && (
                        <div className="text-xs">
                          <span className="font-bold text-emerald-600 dark:text-emerald-500">教练回响：</span>
                          <span className="text-[var(--text-primary)]">{record.coachFollowUp}</span>
                        </div>
                      )}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2.5 text-xs">
                    {ABILITIES.map((ability) => {
                    const score = record.scores[ability.id] ?? 0;
                    const note = record.notes[ability.id];

                    return (
                      <div
                        key={ability.id}
                        className="p-2.5 rounded-xl bg-[var(--bg-subtle)]/40 flex flex-col justify-between"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium text-[var(--text-primary)]">
                            {isZh ? ability.nameZh : ability.nameEn}
                          </span>
                          <span className="font-mono font-semibold text-[var(--text-primary)]">
                            {score.toFixed(1)}
                          </span>
                        </div>
                        {note ? (
                          <p className="text-[11px] text-[var(--text-secondary)] italic line-clamp-2">
                            "{note}"
                          </p>
                        ) : (
                          <span className="text-[11px] text-[var(--text-muted)] opacity-50">
                            -
                          </span>
                        )}
                      </div>
                    );
                  })}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  // ==================== 2. 双轮叠影对比视图 ====================
  const renderCompare = () => {
    const current = assessments.find((a) => a.id === currentId) ?? assessments[0]!;
    const baseline =
      assessments.find((a) => a.id === baselineId) ??
      (assessments[1] ?? assessments[0]!);

    const comparison = compareAssessments(current, baseline, playerProfile.role);

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 对比选择器 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          <div className="w-full sm:w-1/2">
            <label className="block text-xs text-[var(--text-muted)] mb-1 font-mono">
              {t('historyCompareSelectCurrent', '当前评估 (彩色主轮)')}
            </label>
            <select
              value={current.id}
              onChange={(e) => setCurrentId(e.target.value)}
              className="w-full p-2 text-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {new Date(a.createdAt).toLocaleDateString(isZh ? 'zh-CN' : 'en-US')} (
                  {a.type === 'deep' ? 'Deep' : 'Quick'} - OVR{' '}
                  {calculateAssessmentMetrics(a.scores, playerProfile.role).ovrScore})
                </option>
              ))}
            </select>
          </div>

          <div className="w-full sm:w-1/2">
            <label className="block text-xs text-[var(--text-muted)] mb-1 font-mono">
              {t('historyCompareSelectBaseline', '基准评估 (灰阶虚影)')}
            </label>
            <select
              value={baseline.id}
              onChange={(e) => setBaselineId(e.target.value)}
              className="w-full p-2 text-sm rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]"
            >
              {assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {new Date(a.createdAt).toLocaleDateString(isZh ? 'zh-CN' : 'en-US')} (
                  {a.type === 'deep' ? 'Deep' : 'Quick'} - OVR{' '}
                  {calculateAssessmentMetrics(a.scores, playerProfile.role).ovrScore})
                </option>
              ))}
            </select>
          </div>
        </div>

        {comparison.isHorizonShift && (
          <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-500/30 rounded-2xl flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-800 dark:text-amber-500">标尺升维 · 篇章跃迁</h4>
              <p className="text-xs text-amber-700/80 dark:text-amber-400/80 mt-1 leading-relaxed">
                当前评估与基准评估跨越了不同的理想篇章。部分能力的得分下降可能并非实力退步，而是因为你采用了更高标准的 10 分理想态进行自我校准。
              </p>
            </div>
          </div>
        )}

        {/* 双轮同盘叠影主渲染区 */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-7 flex justify-center p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <UltimateWheelChart
              scores={current.scores}
              comparisonScores={baseline.scores}
              theme={currentRadarTheme}
              isDark={isDark}
              size={420}
            />
          </div>

          {/* 右侧净变化三联卡与成长海报入口 */}
          <div className="lg:col-span-5 space-y-4">
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)] block mb-1">
                  {t('historyNetOvrChange', '净 OVR')}
                </span>
                <span
                  className={`text-lg font-mono font-bold ${
                    comparison.netOvrDelta > 0
                      ? 'text-[var(--delta-up)]'
                      : comparison.netOvrDelta < 0
                        ? 'text-[var(--delta-down)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {comparison.netOvrDelta > 0 ? `+${comparison.netOvrDelta}` : comparison.netOvrDelta}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)] block mb-1">
                  {isZh ? '净均分' : 'Net Avg'}
                </span>
                <span
                  className={`text-lg font-mono font-bold ${
                    comparison.netAverageDelta > 0
                      ? 'text-[var(--delta-up)]'
                      : comparison.netAverageDelta < 0
                        ? 'text-[var(--delta-down)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {comparison.netAverageDelta > 0
                    ? `+${comparison.netAverageDelta.toFixed(1)}`
                    : comparison.netAverageDelta.toFixed(1)}
                </span>
              </div>

              <div className="p-3 rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
                <span className="text-xs text-[var(--text-muted)] block mb-1">
                  {t('historyNetBalanceChange', '圆融度净变')}
                </span>
                <span
                  className={`text-lg font-mono font-bold ${
                    comparison.netBalanceDelta > 0
                      ? 'text-[var(--delta-up)]'
                      : comparison.netBalanceDelta < 0
                        ? 'text-[var(--delta-down)]'
                        : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {comparison.netBalanceDelta > 0
                    ? `+${comparison.netBalanceDelta}%`
                    : `${comparison.netBalanceDelta}%`}
                </span>
              </div>
            </div>

            {/* Top 3 进步显著项 */}
            <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <h4 className="text-xs font-semibold text-[var(--delta-up)] uppercase tracking-wider mb-2 flex items-center">
                <ArrowUpRight className="w-3.5 h-3.5 mr-1" />
                {t('historyTopGains', '生长显著 Top 3')}
              </h4>
              {comparison.topGains.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isZh ? '暂无明显正向增量项' : 'No significant gains'}
                </p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {comparison.topGains.map((g) => {
                    const ab = ABILITIES.find((a) => a.id === g.abilityId);
                    return (
                      <div key={g.abilityId} className="flex items-center justify-between">
                        <span className="text-[var(--text-primary)]">
                          {isZh ? ab?.nameZh : ab?.nameEn}
                        </span>
                        <span className="font-mono font-bold text-[var(--delta-up)]">
                          +{g.delta.toFixed(1)} ({g.baselineScore.toFixed(1)} →{' '}
                          {g.currentScore.toFixed(1)})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Top 3 值得留意项 */}
            <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
              <h4 className="text-xs font-semibold text-[var(--delta-down)] uppercase tracking-wider mb-2 flex items-center">
                <ArrowDownRight className="w-3.5 h-3.5 mr-1" />
                {t('historyTopDrops', '值得留意 Top 3')}
              </h4>
              {comparison.topDrops.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">
                  {isZh ? '各项能力保持稳定或均有进步' : 'All abilities maintained'}
                </p>
              ) : (
                <div className="space-y-1.5 text-xs">
                  {comparison.topDrops.map((d) => {
                    const ab = ABILITIES.find((a) => a.id === d.abilityId);
                    return (
                      <div key={d.abilityId} className="flex items-center justify-between">
                        <span className="text-[var(--text-primary)]">
                          {isZh ? ab?.nameZh : ab?.nameEn}
                        </span>
                        <span className="font-mono font-bold text-[var(--delta-down)]">
                          {d.delta.toFixed(1)} ({d.baselineScore.toFixed(1)} →{' '}
                          {d.currentScore.toFixed(1)})
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* 一键生成时光叠影成长海报 CTA */}
            <button
              type="button"
              onClick={() =>
                openShareStudio({
                  assessmentId: current.id,
                  comparisonAssessmentId: baseline.id,
                  template: 'growth-overlay',
                })
              }
              className="w-full py-3 rounded-xl font-medium text-sm flex items-center justify-center space-x-2 bg-[var(--brand-accent)] text-white shadow-sm hover:opacity-90 active:scale-98 transition-all"
            >
              <Share2 className="w-4 h-4" />
              <span>{isZh ? '生成「时光叠影成长卡」海报' : 'Generate Growth Card'}</span>
            </button>
          </div>
        </div>

        {/* 12 项能力明细顺时针差值表 */}
        <div className="rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-hidden">
          <div className="px-5 py-3 border-b border-[var(--border-subtle)] font-semibold text-xs tracking-wider uppercase text-[var(--text-muted)]">
            {isZh ? '12 项核心能力完整差值表' : 'Full 12 Abilities Comparison'}
          </div>
          <div className="divide-y divide-[var(--border-subtle)]">
            {comparison.abilityDeltas.map((item) => {
              const ab = ABILITIES.find((a) => a.id === item.abilityId)!;
              return (
                <div
                  key={item.abilityId}
                  className="px-5 py-3 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center space-x-2">
                    <span className="font-mono text-[var(--text-muted)]">
                      {ab.pillar}
                    </span>
                    <span className="font-medium text-[var(--text-primary)]">
                      {isZh ? ab.nameZh : ab.nameEn}
                    </span>
                  </div>

                  <div className="flex items-center space-x-6 font-mono">
                    <span className="text-[var(--text-muted)]">
                      基准: {item.baselineScore.toFixed(1)}
                    </span>
                    <span className="text-[var(--text-primary)] font-semibold">
                      当前: {item.currentScore.toFixed(1)}
                    </span>
                    <span
                      className={`w-14 text-right font-bold ${
                        item.delta > 0
                          ? 'text-[var(--delta-up)]'
                          : item.delta < 0
                            ? 'text-[var(--delta-down)]'
                            : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {item.delta > 0
                        ? `+${item.delta.toFixed(1)}`
                        : item.delta.toFixed(1)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  // ==================== 3. 趋势演进 SVG 曲线视图 ====================
  const renderTrends = () => {
    const chartWidth = 720;
    const chartHeight = 280;
    const paddingLeft = 40;
    const paddingRight = 24;
    const paddingTop = 20;
    const paddingBottom = 40;

    const plotW = chartWidth - paddingLeft - paddingRight;
    const plotH = chartHeight - paddingTop - paddingBottom;

    // Y 轴范围判定：
    // CRITICAL SPEC §4.2: 四大维度均分固定为 0 ~ 10（彻底修复旧版误设为 30 的缺陷！）
    const maxY = trendDim === 'balance' ? 100 : 10;
    const minY = 0;

    // 若数据点太少提示
    if (trendPoints.length === 0) {
      return (
        <div className="p-8 text-center text-sm text-[var(--text-muted)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          {isZh ? '选定时间区间内无评估数据' : 'No data in selected range'}
        </div>
      );
    }

    // 计算各条线的坐标点
    const getX = (idx: number) => {
      if (trendPoints.length <= 1) return paddingLeft + plotW / 2;
      return paddingLeft + (idx / (trendPoints.length - 1)) * plotW;
    };

    const getY = (val: number) => {
      const clamped = Math.max(minY, Math.min(maxY, val));
      return paddingTop + (1 - (clamped - minY) / (maxY - minY)) * plotH;
    };

    // 组织要绘制的 series 曲线列表
    const seriesList: {
      key: string;
      label: string;
      color: string;
      values: number[];
    }[] = [];

    if (trendDim === 'overall') {
      seriesList.push({
        key: 'overall',
        label: isZh ? '总均分 (0-10)' : 'Overall Avg',
        color: isDark ? '#58B8AC' : '#2F504C',
        values: trendPoints.map((p) => calculateAssessmentMetrics(p.scores, playerProfile.role).averageScore),
      });
    } else if (trendDim === 'balance') {
      seriesList.push({
        key: 'balance',
        label: isZh ? '圆融度 Balance % (0-100)' : 'Balance %',
        color: '#4CC39A',
        values: trendPoints.map((p) => calculateAssessmentMetrics(p.scores, playerProfile.role).balanceScore),
      });
    } else if (trendDim === 'categories') {
      // 身体、意识、技术、心灵四大维度均分（严格 0~10）
      seriesList.push(
        {
          key: 'ath',
          label: isZh ? '身体 ATH' : 'Athleticism',
          color: currentRadarTheme.athleticismColor,
          values: trendPoints.map(
            (p) => calculateAssessmentMetrics(p.scores, playerProfile.role).categoryScores.athleticism,
          ),
        },
        {
          key: 'awr',
          label: isZh ? '意识 AWR' : 'Awareness',
          color: currentRadarTheme.awarenessColor,
          values: trendPoints.map(
            (p) => calculateAssessmentMetrics(p.scores, playerProfile.role).categoryScores.awareness,
          ),
        },
        {
          key: 'tec',
          label: isZh ? '技术 TEC' : 'Technique',
          color: currentRadarTheme.techniqueColor,
          values: trendPoints.map(
            (p) => calculateAssessmentMetrics(p.scores, playerProfile.role).categoryScores.technique,
          ),
        },
        {
          key: 'mnt',
          label: isZh ? '心灵 MNT' : 'Mind',
          color: currentRadarTheme.mindColor,
          values: trendPoints.map(
            (p) => calculateAssessmentMetrics(p.scores, playerProfile.role).categoryScores.mind,
          ),
        },
      );
    } else if (trendDim === 'custom') {
      // 自选能力子项
      const palette = ['#58B8AC', '#E07A68', '#4CC39A', '#9B82BD', '#E68E46', '#2E89B6'];
      selectedAbilityIds.forEach((id, i) => {
        const ab = ABILITIES.find((a) => a.id === id);
        if (ab) {
          seriesList.push({
            key: id,
            label: isZh ? ab.nameZh : ab.nameEn,
            color: palette[i % palette.length]!,
            values: trendPoints.map((p) => p.scores[id] ?? 0),
          });
        }
      });
    }

    // 统计数据
    const allVals = seriesList[0]?.values ?? [];
    const maxVal = allVals.length > 0 ? Math.max(...allVals) : 0;
    const minVal = allVals.length > 0 ? Math.min(...allVals) : 0;
    const avgVal =
      allVals.length > 0
        ? allVals.reduce((sum, v) => sum + v, 0) / allVals.length
        : 0;
    const netDelta =
      allVals.length >= 2
        ? (allVals[allVals.length - 1]! - allVals[0]!)
        : 0;

    return (
      <div className="max-w-4xl mx-auto space-y-6">
        {/* 控制排：时间跨度 × 统计维度 */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          {/* 时间跨度 */}
          <div className="flex items-center space-x-1.5 p-1 rounded-xl bg-[var(--bg-subtle)] text-xs font-mono">
            {(
              [
                ['30d', t('historyTrendRangeMonth', '近 1 月')],
                ['90d', t('historyTrendRangeQuarter', '近 3 月')],
                ['365d', t('historyTrendRangeYear', '近 1 年')],
                ['all', t('historyTrendRangeAll', '全部')],
              ] as const
            ).map(([rangeKey, label]) => (
              <button
                key={rangeKey}
                type="button"
                onClick={() => setTimeRange(rangeKey)}
                className={`px-3 py-1.5 rounded-lg transition-all ${
                  timeRange === rangeKey
                    ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* 指标维度切换 */}
          <div className="flex items-center space-x-1.5 text-xs">
            {(
              [
                ['overall', t('historyTrendDimOverall', '总均分')],
                ['balance', t('historyTrendDimBalance', '圆融度')],
                ['categories', t('historyTrendDimCategories', '四大维度')],
                ['custom', t('historyTrendDimCustom', '自选子能力')],
              ] as const
            ).map(([dimKey, label]) => (
              <button
                key={dimKey}
                type="button"
                onClick={() => setTrendDim(dimKey)}
                className={`px-3 py-1.5 rounded-xl border transition-all ${
                  trendDim === dimKey
                    ? 'border-[var(--brand-accent)] bg-[var(--brand-accent)]/10 text-[var(--brand-accent)] font-medium'
                    : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* 自选子能力交互胶囊选择器 */}
        {trendDim === 'custom' && (
          <div className="p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
            <span className="text-xs text-[var(--text-muted)] block mb-2 font-mono">
              {isZh ? '选择 1~4 项能力同屏对比观察：' : 'Select 1-4 abilities to plot:'}
            </span>
            <div className="flex flex-wrap gap-2">
              {ABILITIES.map((ab) => {
                const isSelected = selectedAbilityIds.includes(ab.id);
                return (
                  <button
                    key={ab.id}
                    type="button"
                    onClick={() => {
                      if (isSelected) {
                        setSelectedAbilityIds(selectedAbilityIds.filter((id) => id !== ab.id));
                      } else {
                        if (selectedAbilityIds.length < 4) {
                          setSelectedAbilityIds([...selectedAbilityIds, ab.id]);
                        }
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                      isSelected
                        ? 'bg-[var(--brand-accent)] text-white shadow-xs'
                        : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {isZh ? ab.nameZh : ab.nameEn}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* SVG 趋势图画布 */}
        <div className="relative p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-auto min-w-[560px] overflow-visible font-mono text-[11px]"
          >
            {/* Y 轴网格线与刻度 */}
            {[0, 0.25, 0.5, 0.75, 1.0].map((ratio) => {
              const yVal = minY + ratio * (maxY - minY);
              const yPos = getY(yVal);
              return (
                <g key={ratio}>
                  <line
                    x1={paddingLeft}
                    y1={yPos}
                    x2={chartWidth - paddingRight}
                    y2={yPos}
                    stroke="var(--border-subtle)"
                    strokeDasharray="2 3"
                    strokeWidth="1"
                  />
                  <text
                    x={paddingLeft - 8}
                    y={yPos + 4}
                    textAnchor="end"
                    fill="var(--text-muted)"
                    fontSize="10"
                  >
                    {trendDim === 'balance' ? Math.round(yVal) : yVal.toFixed(1)}
                  </text>
                </g>
              );
            })}

            {/* X 轴日期刻度与篇章虚线 */}
            {trendPoints.map((point, idx) => {
              const xPos = getX(idx);
              const dateText = new Date(point.createdAt).toLocaleDateString(
                isZh ? 'zh-CN' : 'en-US',
                { month: 'numeric', day: 'numeric' },
              );
              const isChapterStart = idx > 0 && point.chapterNumber !== trendPoints[idx - 1]!.chapterNumber;
              return (
                <g key={point.id}>
                  {isChapterStart && (
                    <>
                      <line
                        x1={xPos}
                        y1={paddingTop}
                        x2={xPos}
                        y2={chartHeight - paddingBottom}
                        stroke="var(--brand-accent)"
                        strokeDasharray="4 4"
                        strokeWidth="1.5"
                        opacity="0.5"
                      />
                      <text
                        x={xPos}
                        y={paddingTop - 6}
                        textAnchor="middle"
                        fill="var(--brand-accent)"
                        fontSize="10"
                        fontWeight="bold"
                      >
                        Ch.{point.chapterNumber}
                      </text>
                    </>
                  )}
                  <text
                    x={xPos}
                    y={chartHeight - 12}
                    textAnchor="middle"
                    fill="var(--text-muted)"
                    fontSize="10"
                  >
                    {dateText}
                  </text>
                </g>
              );
            })}

            {/* 绘制各条折线 */}
            {seriesList.map((series) => {
              const pointsStr = series.values
                .map((val, idx) => `${getX(idx).toFixed(1)},${getY(val).toFixed(1)}`)
                .join(' ');

              return (
                <g key={series.key}>
                  <polyline
                    fill="none"
                    stroke={series.color}
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={pointsStr}
                  />

                  {/* 数据点圆圈 */}
                  {series.values.map((val, idx) => {
                    const cx = getX(idx);
                    const cy = getY(val);
                    const dateStr = new Date(trendPoints[idx]!.createdAt).toLocaleDateString(
                      isZh ? 'zh-CN' : 'en-US',
                      { month: 'short', day: 'numeric' },
                    );

                    return (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r="4.5"
                        fill="var(--bg-surface)"
                        stroke={series.color}
                        strokeWidth="2"
                        className="cursor-pointer transition-transform hover:scale-150"
                        onMouseEnter={() =>
                          setHoveredPoint({
                            dateStr,
                            label: series.label,
                            value: val,
                            x: cx,
                            y: cy,
                          })
                        }
                        onMouseLeave={() => setHoveredPoint(null)}
                      />
                    );
                  })}
                </g>
              );
            })}
          </svg>

          {/* 悬浮 Tooltip 气泡 */}
          {hoveredPoint && (
            <div
              className="absolute pointer-events-none px-3 py-1.5 rounded-lg shadow-md bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-mono z-10 transition-all -translate-x-1/2 -translate-y-full"
              style={{
                left: hoveredPoint.x,
                top: hoveredPoint.y - 10,
              }}
            >
              <div>{hoveredPoint.dateStr}</div>
              <div className="font-bold">
                {hoveredPoint.label}: {hoveredPoint.value.toFixed(1)}
              </div>
            </div>
          )}
        </div>

        {/* 图例条与统计指标条 */}
        <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-xs">
          {/* 系列图例 */}
          <div className="flex flex-wrap items-center gap-3">
            {seriesList.map((s) => (
              <div key={s.key} className="flex items-center space-x-1.5">
                <span
                  className="w-3 h-3 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                <span className="text-[var(--text-primary)] font-medium">
                  {s.label}
                </span>
              </div>
            ))}
          </div>

          {/* 极值与均值统计胶囊 */}
          <div className="flex items-center space-x-4 font-mono text-[var(--text-secondary)]">
            <span>
              {isZh ? '最高' : 'Max'}:{' '}
              <strong className="text-[var(--text-primary)]">{maxVal.toFixed(1)}</strong>
            </span>
            <span>
              {isZh ? '最低' : 'Min'}:{' '}
              <strong className="text-[var(--text-primary)]">{minVal.toFixed(1)}</strong>
            </span>
            <span>
              {isZh ? '均值' : 'Mean'}:{' '}
              <strong className="text-[var(--text-primary)]">{avgVal.toFixed(1)}</strong>
            </span>
            <span>
              {isZh ? '净变化' : 'Net'}:{' '}
              <strong
                className={
                  netDelta > 0
                    ? 'text-[var(--delta-up)]'
                    : netDelta < 0
                      ? 'text-[var(--delta-down)]'
                      : 'text-[var(--text-primary)]'
                }
              >
                {netDelta > 0 ? `+${netDelta.toFixed(1)}` : netDelta.toFixed(1)}
              </strong>
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen py-8 px-4 sm:px-8 space-y-6">
      {/* 顶栏标题与三段式切换器 */}
      <div className="max-w-4xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] flex items-center space-x-2">
            <History className="w-6 h-6 text-[var(--brand-accent)]" />
            <span>{t('historyTitle', '时光回溯与成长演进')}</span>
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 font-editorial">
            {isZh
              ? '每一次记录，都是飞盘成长旅途中沉淀的足印与图腾。'
              : 'Every record is a footprint etched along your Ultimate journey.'}
          </p>
        </div>

        {/* 三段式切换胶囊 */}
        <div className="flex items-center p-1 rounded-xl bg-[var(--bg-subtle)] border border-[var(--border-subtle)] text-xs font-medium">
          <button
            type="button"
            onClick={() => setActiveTab('timeline')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === 'timeline'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>{t('historyTabTimeline', '时间轴')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('compare')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === 'compare'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t('historyTabCompare', '双轮叠影')}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('trends')}
            className={`flex items-center space-x-1.5 px-3.5 py-1.5 rounded-lg transition-all ${
              activeTab === 'trends'
                ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] font-semibold shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>{t('historyTabTrends', '趋势演进')}</span>
          </button>
        </div>
      </div>

      {/* 视图内容切换渲染 */}
      {activeTab === 'timeline' && renderTimeline()}
      {activeTab === 'compare' && renderCompare()}
      {activeTab === 'trends' && renderTrends()}
    </div>
  );
}
