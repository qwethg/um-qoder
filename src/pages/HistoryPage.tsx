import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
} from 'react';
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
import { ABILITIES, ABILITY_MAP } from '../constants/abilities';
import {
  compareAssessments,
  getCachedAssessmentMetrics,
} from '../lib/metrics';
import { createTranslator } from '../constants/i18n';
import type {
  AbilityId,
  AssessmentMetrics,
  AssessmentRecord,
  PlayerRole,
  RadarThemeConfig,
} from '../types/domain';

type HistoryTab = 'timeline' | 'compare' | 'trends';
type TimeRange = '30d' | '90d' | '365d' | 'all';
type TrendDimension = 'overall' | 'balance' | 'categories' | 'custom';

/** 时间轴虚拟窗口化参数：超过 15 条记录时启用视口切片，防止百条记录挂载上万 SVG 节点 */
const VIRTUAL_THRESHOLD = 15;
const TIMELINE_ITEM_STRIDE = 188;
const TIMELINE_OVERSCAN = 2;
const FALLBACK_VIEWPORT_HEIGHT = 900;

/** 趋势图固定画布几何常量 */
const TREND_CHART_WIDTH = 720;
const TREND_CHART_HEIGHT = 280;
const TREND_PAD_LEFT = 40;
const TREND_PAD_RIGHT = 24;
const TREND_PAD_TOP = 20;
const TREND_PAD_BOTTOM = 40;
const TREND_PLOT_W = TREND_CHART_WIDTH - TREND_PAD_LEFT - TREND_PAD_RIGHT;
const TREND_PLOT_H = TREND_CHART_HEIGHT - TREND_PAD_TOP - TREND_PAD_BOTTOM;
const TREND_Y_RATIOS = [0, 0.25, 0.5, 0.75, 1.0] as const;

interface PreparedTrendSeries {
  key: string;
  label: string;
  color: string;
  values: number[];
  pointsStr: string;
  dots: Array<{
    cx: number;
    cy: number;
    val: number;
    dateStr: string;
  }>;
}

interface PreparedTrendXTick {
  id: string;
  xPos: number;
  dateText: string;
  isChapterStart: boolean;
  chapterNumber?: number;
}

/**
 * 独立时间轴卡片组件（React.memo 隔离，单卡展开/删除确认不重绘兄弟卡片的迷你雷达图）
 */
interface TimelineCardProps {
  record: AssessmentRecord;
  metrics: AssessmentMetrics;
  dateStr: string;
  currentRadarTheme: RadarThemeConfig;
  isDark: boolean;
  isZh: boolean;
  isExpanded: boolean;
  isConfirming: boolean;
  labelMetricAvg: string;
  labelMetricBalance: string;
  labelGenerateCard: string;
  labelDelete: string;
  onOpenShare: (assessmentId: string) => void;
  onToggleExpand: (assessmentId: string) => void;
  onRequestDelete: (assessmentId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (assessmentId: string) => void;
}

const TimelineCard = memo(function TimelineCard({
  record,
  metrics,
  dateStr,
  currentRadarTheme,
  isDark,
  isZh,
  isExpanded,
  isConfirming,
  labelMetricAvg,
  labelMetricBalance,
  labelGenerateCard,
  labelDelete,
  onOpenShare,
  onToggleExpand,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: TimelineCardProps) {
  return (
    <div
      data-testid="timeline-card"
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
              animated={false}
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
                  ? isZh
                    ? '深度复盘'
                    : 'Deep'
                  : isZh
                    ? '快速校准'
                    : 'Quick'}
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
                  : isZh
                    ? '未记录专属判词'
                    : 'No verdict recorded'}
            </div>

            {/* 三联核心指标胶囊 */}
            <div className="flex items-center space-x-3 mt-2 text-xs font-mono">
              <span className="text-[var(--text-secondary)]">
                {labelMetricAvg}:{' '}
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
                {labelMetricBalance}:{' '}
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
            onClick={() => onOpenShare(record.id)}
            className="flex items-center space-x-1 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-subtle)] hover:border-[var(--brand-accent)] text-[var(--text-primary)] transition-colors"
            title={labelGenerateCard}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isZh ? '球员卡' : 'Card'}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleExpand(record.id)}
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
                onClick={() => onConfirmDelete(record.id)}
                className="px-2.5 py-1 text-xs rounded bg-red-600 text-white font-medium hover:bg-red-700 transition-colors"
              >
                {isZh ? '确认删' : 'Confirm'}
              </button>
              <button
                type="button"
                onClick={onCancelDelete}
                className="px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
              >
                {isZh ? '取消' : 'Cancel'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onRequestDelete(record.id)}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors"
              title={labelDelete}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 展开的 12 项能力得分与随笔手记 */}
      {isExpanded && (
        <div className="mt-4 pt-4 border-t border-[var(--border-subtle)] space-y-4">
          {(record.socraticQuestion ||
            record.socraticReply ||
            record.coachFollowUp) && (
            <div className="p-3 bg-amber-50/50 dark:bg-amber-950/20 border border-amber-500/20 rounded-xl space-y-2">
              {record.socraticQuestion && (
                <div className="text-xs">
                  <span className="font-bold text-amber-700 dark:text-amber-500">
                    教练追问：
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {record.socraticQuestion}
                  </span>
                </div>
              )}
              {record.socraticReply && (
                <div className="text-xs pl-3 border-l-2 border-amber-500/30 text-[var(--text-secondary)] italic">
                  &ldquo;{record.socraticReply}&rdquo;
                </div>
              )}
              {record.coachFollowUp && (
                <div className="text-xs">
                  <span className="font-bold text-emerald-600 dark:text-emerald-500">
                    教练回响：
                  </span>
                  <span className="text-[var(--text-primary)]">
                    {record.coachFollowUp}
                  </span>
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
                      &ldquo;{note}&rdquo;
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
});

/**
 * 零依赖视口窗口化时间轴容器
 * 当评估数量 > 15 条时，仅挂载可视视口 + 上下 overscan 切片，以首尾占位垫片保持滚动条高度与流畅展开
 */
interface VirtualizedTimelineProps {
  assessments: AssessmentRecord[];
  role: PlayerRole;
  dateFormatter: Intl.DateTimeFormat;
  currentRadarTheme: RadarThemeConfig;
  isDark: boolean;
  isZh: boolean;
  expandedId: string | null;
  confirmDeleteId: string | null;
  labelMetricAvg: string;
  labelMetricBalance: string;
  labelGenerateCard: string;
  labelDelete: string;
  onOpenShare: (assessmentId: string) => void;
  onToggleExpand: (assessmentId: string) => void;
  onRequestDelete: (assessmentId: string) => void;
  onCancelDelete: () => void;
  onConfirmDelete: (assessmentId: string) => void;
}

const VirtualizedTimeline = memo(function VirtualizedTimeline({
  assessments,
  role,
  dateFormatter,
  currentRadarTheme,
  isDark,
  isZh,
  expandedId,
  confirmDeleteId,
  labelMetricAvg,
  labelMetricBalance,
  labelGenerateCard,
  labelDelete,
  onOpenShare,
  onToggleExpand,
  onRequestDelete,
  onCancelDelete,
  onConfirmDelete,
}: VirtualizedTimelineProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const useVirtual = assessments.length > VIRTUAL_THRESHOLD;

  // 计算初始可见切片（兼容 jsdom 中 innerHeight 为 0 或默认值场景）
  const [windowRange, setWindowRange] = useState<{ start: number; end: number }>(
    () => {
      const vpHeight =
        typeof window !== 'undefined' && window.innerHeight > 0
          ? window.innerHeight
          : FALLBACK_VIEWPORT_HEIGHT;
      const initialCount =
        Math.ceil(vpHeight / TIMELINE_ITEM_STRIDE) + TIMELINE_OVERSCAN;
      return { start: 0, end: Math.max(6, initialCount) };
    },
  );

  // 监听 window 与最近的滚动主容器（AppShell <main>）滚动事件并按帧节流更新视口切片
  useEffect(() => {
    if (!useVirtual || typeof window === 'undefined') {
      return undefined;
    }

    let rafId = 0;

    const recomputeWindow = (): void => {
      rafId = 0;
      const el = containerRef.current;
      const viewportH =
        window.innerHeight > 0 ? window.innerHeight : FALLBACK_VIEWPORT_HEIGHT;
      const rectTop = el ? el.getBoundingClientRect().top : 0;
      const scrolledPastTop = Math.max(0, -rectTop);
      const nextStart = Math.max(
        0,
        Math.floor(scrolledPastTop / TIMELINE_ITEM_STRIDE) - TIMELINE_OVERSCAN,
      );
      const visibleCount =
        Math.ceil(viewportH / TIMELINE_ITEM_STRIDE) + TIMELINE_OVERSCAN * 2;
      const nextEnd = Math.min(assessments.length, nextStart + visibleCount);

      setWindowRange((prev) =>
        prev.start === nextStart && prev.end === nextEnd
          ? prev
          : { start: nextStart, end: nextEnd },
      );
    };

    const scheduleRecompute = (): void => {
      if (rafId === 0) {
        rafId = window.requestAnimationFrame(recomputeWindow);
      }
    };

    const scrollParent = containerRef.current?.closest('main') ?? null;
    window.addEventListener('scroll', scheduleRecompute, { passive: true });
    window.addEventListener('resize', scheduleRecompute, { passive: true });
    scrollParent?.addEventListener('scroll', scheduleRecompute, {
      passive: true,
    });

    return () => {
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
      }
      window.removeEventListener('scroll', scheduleRecompute);
      window.removeEventListener('resize', scheduleRecompute);
      scrollParent?.removeEventListener('scroll', scheduleRecompute);
    };
  }, [assessments.length, useVirtual]);

  const clampedStart = useVirtual
    ? Math.min(windowRange.start, Math.max(0, assessments.length - 1))
    : 0;
  const clampedEnd = useVirtual
    ? Math.min(assessments.length, Math.max(clampedStart + 1, windowRange.end))
    : assessments.length;

  const visibleRecords = useMemo(
    () =>
      useVirtual
        ? assessments.slice(clampedStart, clampedEnd)
        : assessments,
    [assessments, clampedEnd, clampedStart, useVirtual],
  );

  const topSpacerHeight = useVirtual ? clampedStart * TIMELINE_ITEM_STRIDE : 0;
  const bottomSpacerHeight = useVirtual
    ? Math.max(0, assessments.length - clampedEnd) * TIMELINE_ITEM_STRIDE
    : 0;

  return (
    <div ref={containerRef} className="max-w-4xl mx-auto">
      {topSpacerHeight > 0 && (
        <div style={{ height: topSpacerHeight }} aria-hidden="true" />
      )}
      <div className="space-y-4">
        {visibleRecords.map((record) => {
          const metrics = getCachedAssessmentMetrics(record, role);
          const dateStr = dateFormatter.format(new Date(record.createdAt));
          return (
            <TimelineCard
              key={record.id}
              record={record}
              metrics={metrics}
              dateStr={dateStr}
              currentRadarTheme={currentRadarTheme}
              isDark={isDark}
              isZh={isZh}
              isExpanded={expandedId === record.id}
              isConfirming={confirmDeleteId === record.id}
              labelMetricAvg={labelMetricAvg}
              labelMetricBalance={labelMetricBalance}
              labelGenerateCard={labelGenerateCard}
              labelDelete={labelDelete}
              onOpenShare={onOpenShare}
              onToggleExpand={onToggleExpand}
              onRequestDelete={onRequestDelete}
              onCancelDelete={onCancelDelete}
              onConfirmDelete={onConfirmDelete}
            />
          );
        })}
      </div>
      {bottomSpacerHeight > 0 && (
        <div style={{ height: bottomSpacerHeight }} aria-hidden="true" />
      )}
    </div>
  );
});

/**
 * 静态记忆化 SVG 趋势曲线层（通过事件委托驱动 Tooltip，消除 800+ 圆点闭包分配与悬停重渲染）
 */
interface TrendsSvgCanvasProps {
  trendDim: TrendDimension;
  maxY: number;
  xTicks: PreparedTrendXTick[];
  seriesList: PreparedTrendSeries[];
  onSvgMouseOver: (event: ReactMouseEvent<SVGSVGElement>) => void;
  onSvgMouseOut: (event: ReactMouseEvent<SVGSVGElement>) => void;
}

const TrendsSvgCanvas = memo(function TrendsSvgCanvas({
  trendDim,
  maxY,
  xTicks,
  seriesList,
  onSvgMouseOver,
  onSvgMouseOut,
}: TrendsSvgCanvasProps) {
  return (
    <svg
      viewBox={`0 0 ${TREND_CHART_WIDTH} ${TREND_CHART_HEIGHT}`}
      className="w-full h-auto min-w-[560px] overflow-visible font-mono text-[11px]"
      onMouseOver={onSvgMouseOver}
      onMouseOut={onSvgMouseOut}
    >
      {/* Y 轴网格线与刻度 */}
      {TREND_Y_RATIOS.map((ratio) => {
        const yVal = ratio * maxY;
        const yPos = TREND_PAD_TOP + (1 - ratio) * TREND_PLOT_H;
        return (
          <g key={ratio}>
            <line
              x1={TREND_PAD_LEFT}
              y1={yPos}
              x2={TREND_CHART_WIDTH - TREND_PAD_RIGHT}
              y2={yPos}
              stroke="var(--border-subtle)"
              strokeDasharray="2 3"
              strokeWidth="1"
            />
            <text
              x={TREND_PAD_LEFT - 8}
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
      {xTicks.map((tick) => (
        <g key={tick.id}>
          {tick.isChapterStart && (
            <>
              <line
                x1={tick.xPos}
                y1={TREND_PAD_TOP}
                x2={tick.xPos}
                y2={TREND_CHART_HEIGHT - TREND_PAD_BOTTOM}
                stroke="var(--brand-accent)"
                strokeDasharray="4 4"
                strokeWidth="1.5"
                opacity="0.5"
              />
              <text
                x={tick.xPos}
                y={TREND_PAD_TOP - 6}
                textAnchor="middle"
                fill="var(--brand-accent)"
                fontSize="10"
                fontWeight="bold"
              >
                Ch.{tick.chapterNumber}
              </text>
            </>
          )}
          <text
            x={tick.xPos}
            y={TREND_CHART_HEIGHT - 12}
            textAnchor="middle"
            fill="var(--text-muted)"
            fontSize="10"
          >
            {tick.dateText}
          </text>
        </g>
      ))}

      {/* 绘制各条折线与数据点（采用 data-si/data-di 属性委托悬停事件，零闭包分配） */}
      {seriesList.map((series, sIdx) => (
        <g key={series.key}>
          <polyline
            fill="none"
            stroke={series.color}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={series.pointsStr}
          />
          {series.dots.map((dot, dIdx) => (
            <circle
              key={dIdx}
              cx={dot.cx}
              cy={dot.cy}
              r="4.5"
              fill="var(--bg-surface)"
              stroke={series.color}
              strokeWidth="2"
              data-si={sIdx}
              data-di={dIdx}
              className="cursor-pointer transition-transform hover:scale-150"
            />
          ))}
        </g>
      ))}
    </svg>
  );
});

/**
 * 隔离悬停 Tooltip 的趋势图表容器
 * 鼠标掠过数据点时经由 SVG 事件委托直接更新轻量 Tooltip DOM，实现 0 次 React 重渲染与 0 次指标重算
 */
interface TrendsChartProps {
  trendDim: TrendDimension;
  maxY: number;
  xTicks: PreparedTrendXTick[];
  seriesList: PreparedTrendSeries[];
}

const TrendsChart = memo(function TrendsChart({
  trendDim,
  maxY,
  xTicks,
  seriesList,
}: TrendsChartProps) {
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const dateRef = useRef<HTMLDivElement | null>(null);
  const valueRef = useRef<HTMLDivElement | null>(null);
  const seriesRef = useRef<PreparedTrendSeries[]>(seriesList);
  seriesRef.current = seriesList;

  // 切换时间跨度或维度时自动收起旧悬浮提示
  useEffect(() => {
    tooltipRef.current?.classList.add('hidden');
  }, [seriesList]);

  const handleSvgMouseOver = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      const target = event.target as Element | null;
      const sAttr = target?.getAttribute('data-si');
      const dAttr = target?.getAttribute('data-di');
      if (sAttr === null || dAttr === null || !sAttr || !dAttr) {
        return;
      }
      const series = seriesRef.current[Number(sAttr)];
      const dot = series?.dots[Number(dAttr)];
      const tooltipEl = tooltipRef.current;
      if (!series || !dot || !tooltipEl) {
        return;
      }
      tooltipEl.style.left = `${dot.cx}px`;
      tooltipEl.style.top = `${dot.cy - 10}px`;
      if (dateRef.current) {
        dateRef.current.textContent = dot.dateStr;
      }
      if (valueRef.current) {
        valueRef.current.textContent = `${series.label}: ${dot.val.toFixed(1)}`;
      }
      tooltipEl.classList.remove('hidden');
    },
    [],
  );

  const handleSvgMouseOut = useCallback(
    (event: ReactMouseEvent<SVGSVGElement>) => {
      const target = event.target as Element | null;
      if (target?.getAttribute('data-si') !== null) {
        tooltipRef.current?.classList.add('hidden');
      }
    },
    [],
  );

  return (
    <div className="relative p-6 rounded-3xl bg-[var(--bg-surface)] border border-[var(--border-subtle)] overflow-x-auto">
      <TrendsSvgCanvas
        trendDim={trendDim}
        maxY={maxY}
        xTicks={xTicks}
        seriesList={seriesList}
        onSvgMouseOver={handleSvgMouseOver}
        onSvgMouseOut={handleSvgMouseOut}
      />

      {/* 悬浮 Tooltip 气泡（常驻挂载 + 直接 DOM 定位更新，悬停零 React 重渲染） */}
      <div
        ref={tooltipRef}
        role="tooltip"
        className="hidden absolute pointer-events-none px-3 py-1.5 rounded-lg shadow-md bg-[var(--text-primary)] text-[var(--bg-canvas)] text-xs font-mono z-10 transition-all -translate-x-1/2 -translate-y-full"
      >
        <div ref={dateRef} />
        <div ref={valueRef} className="font-bold" />
      </div>
    </div>
  );
});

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
  const t = useMemo(
    () => createTranslator(preferences.language),
    [preferences.language],
  );
  const isDark = resolvedTheme === 'dark';

  // 按语言记忆化 4 个 Intl.DateTimeFormat 实例，避免列表和悬停期间反复创建本地化格式化器
  const dateFormatters = useMemo(() => {
    const locale = isZh ? 'zh-CN' : 'en-US';
    return {
      timeline: new Intl.DateTimeFormat(locale, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      short: new Intl.DateTimeFormat(locale),
      axis: new Intl.DateTimeFormat(locale, {
        month: 'numeric',
        day: 'numeric',
      }),
      tooltip: new Intl.DateTimeFormat(locale, {
        month: 'short',
        day: 'numeric',
      }),
    };
  }, [isZh]);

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

  // 稳定的时间轴交互回调（保持 React.memo(TimelineCard) 有效）
  const handleOpenShareForRecord = useCallback(
    (assessmentId: string) => {
      openShareStudio({ assessmentId });
    },
    [openShareStudio],
  );

  const handleToggleExpand = useCallback((assessmentId: string) => {
    setExpandedId((prev) => (prev === assessmentId ? null : assessmentId));
  }, []);

  const handleRequestDelete = useCallback((assessmentId: string) => {
    setConfirmDeleteId(assessmentId);
  }, []);

  const handleCancelDelete = useCallback(() => {
    setConfirmDeleteId(null);
  }, []);

  const handleConfirmDelete = useCallback(
    (assessmentId: string) => {
      void deleteAssessment(assessmentId);
      setConfirmDeleteId(null);
    },
    [deleteAssessment],
  );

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
        const diffDays =
          (now - Date.parse(a.createdAt)) / (1000 * 60 * 60 * 24);
        return diffDays <= daysLimit;
      })
      .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
  }, [assessments, timeRange]);

  // 一次性预计算趋势点指标（WeakMap 缓存，消除 categories 视图 4x 重复计算）
  const trendMetrics = useMemo(
    () =>
      trendPoints.map((p) =>
        getCachedAssessmentMetrics(p, playerProfile.role),
      ),
    [trendPoints, playerProfile.role],
  );

  // 一次性预格式化 X 轴与 Tooltip 日期文案（消除每次悬停 5xN 次 toLocaleDateString 调用）
  const trendFormattedDates = useMemo(
    () =>
      trendPoints.map((p) => {
        const date = new Date(p.createdAt);
        return {
          axis: dateFormatters.axis.format(date),
          tooltip: dateFormatters.tooltip.format(date),
        };
      }),
    [trendPoints, dateFormatters.axis, dateFormatters.tooltip],
  );

  // 预计算趋势图 X 轴刻度、折线几何点串与统计摘要
  const trendChartData = useMemo(() => {
    // CRITICAL SPEC §4.2: 四大维度均分固定为 0 ~ 10（彻底修复旧版误设为 30 的缺陷！）
    const maxY = trendDim === 'balance' ? 100 : 10;
    const minY = 0;
    const count = trendPoints.length;

    const getX = (idx: number): number => {
      if (count <= 1) return TREND_PAD_LEFT + TREND_PLOT_W / 2;
      return TREND_PAD_LEFT + (idx / (count - 1)) * TREND_PLOT_W;
    };

    const getY = (val: number): number => {
      const clamped = Math.max(minY, Math.min(maxY, val));
      return TREND_PAD_TOP + (1 - (clamped - minY) / (maxY - minY)) * TREND_PLOT_H;
    };

    const xPositions = new Array<number>(count);
    const xTicks: PreparedTrendXTick[] = new Array<PreparedTrendXTick>(count);
    for (let idx = 0; idx < count; idx += 1) {
      const point = trendPoints[idx]!;
      const xPos = getX(idx);
      xPositions[idx] = xPos;
      xTicks[idx] = {
        id: point.id,
        xPos,
        dateText: trendFormattedDates[idx]!.axis,
        isChapterStart:
          idx > 0 && point.chapterNumber !== trendPoints[idx - 1]!.chapterNumber,
        chapterNumber: point.chapterNumber,
      };
    }

    const rawSeries: Array<{
      key: string;
      label: string;
      color: string;
      values: number[];
    }> = [];

    if (trendDim === 'overall') {
      rawSeries.push({
        key: 'overall',
        label: isZh ? '总均分 (0-10)' : 'Overall Avg',
        color: isDark ? '#58B8AC' : '#2F504C',
        values: trendMetrics.map((m) => m.averageScore),
      });
    } else if (trendDim === 'balance') {
      rawSeries.push({
        key: 'balance',
        label: isZh ? '圆融度 Balance % (0-100)' : 'Balance %',
        color: '#4CC39A',
        values: trendMetrics.map((m) => m.balanceScore),
      });
    } else if (trendDim === 'categories') {
      rawSeries.push(
        {
          key: 'ath',
          label: isZh ? '身体 ATH' : 'Athleticism',
          color: currentRadarTheme.athleticismColor,
          values: trendMetrics.map((m) => m.categoryScores.athleticism),
        },
        {
          key: 'awr',
          label: isZh ? '意识 AWR' : 'Awareness',
          color: currentRadarTheme.awarenessColor,
          values: trendMetrics.map((m) => m.categoryScores.awareness),
        },
        {
          key: 'tec',
          label: isZh ? '技术 TEC' : 'Technique',
          color: currentRadarTheme.techniqueColor,
          values: trendMetrics.map((m) => m.categoryScores.technique),
        },
        {
          key: 'mnt',
          label: isZh ? '心灵 MNT' : 'Mind',
          color: currentRadarTheme.mindColor,
          values: trendMetrics.map((m) => m.categoryScores.mind),
        },
      );
    } else if (trendDim === 'custom') {
      const palette = [
        '#58B8AC',
        '#E07A68',
        '#4CC39A',
        '#9B82BD',
        '#E68E46',
        '#2E89B6',
      ];
      selectedAbilityIds.forEach((id, i) => {
        const ab = ABILITY_MAP[id];
        if (ab) {
          rawSeries.push({
            key: id,
            label: isZh ? ab.nameZh : ab.nameEn,
            color: palette[i % palette.length]!,
            values: trendPoints.map((p) => p.scores[id] ?? 0),
          });
        }
      });
    }

    const seriesList: PreparedTrendSeries[] = rawSeries.map((series) => {
      const pointCoords: string[] = new Array<string>(series.values.length);
      const dots = series.values.map((val, idx) => {
        const cx = xPositions[idx]!;
        const cy = getY(val);
        pointCoords[idx] = `${cx.toFixed(1)},${cy.toFixed(1)}`;
        return {
          cx,
          cy,
          val,
          dateStr: trendFormattedDates[idx]!.tooltip,
        };
      });

      return {
        ...series,
        pointsStr: pointCoords.join(' '),
        dots,
      };
    });

    const allVals = seriesList[0]?.values ?? [];
    const maxVal = allVals.length > 0 ? Math.max(...allVals) : 0;
    const minVal = allVals.length > 0 ? Math.min(...allVals) : 0;
    const avgVal =
      allVals.length > 0
        ? allVals.reduce((sum, v) => sum + v, 0) / allVals.length
        : 0;
    const netDelta =
      allVals.length >= 2 ? allVals[allVals.length - 1]! - allVals[0]! : 0;

    return {
      maxY,
      xTicks,
      seriesList,
      maxVal,
      minVal,
      avgVal,
      netDelta,
    };
  }, [
    currentRadarTheme.athleticismColor,
    currentRadarTheme.awarenessColor,
    currentRadarTheme.mindColor,
    currentRadarTheme.techniqueColor,
    isDark,
    isZh,
    selectedAbilityIds,
    trendDim,
    trendFormattedDates,
    trendMetrics,
    trendPoints,
  ]);

  // 预计算双轮对比下拉选项文案（消除两个 <select> 2xN 次重复指标与日期计算）
  const compareOptionItems = useMemo(
    () =>
      assessments.map((a) => {
        const metrics = getCachedAssessmentMetrics(a, playerProfile.role);
        const formatted = dateFormatters.short.format(new Date(a.createdAt));
        return {
          id: a.id,
          label: `${formatted} (${a.type === 'deep' ? 'Deep' : 'Quick'} - OVR ${metrics.ovrScore})`,
        };
      }),
    [assessments, dateFormatters.short, playerProfile.role],
  );

  // 预计算双轮对比对象
  const compareSelection = useMemo(() => {
    if (assessments.length === 0) {
      return null;
    }
    const current =
      assessments.find((a) => a.id === currentId) ?? assessments[0]!;
    const baseline =
      assessments.find((a) => a.id === baselineId) ??
      assessments[1] ??
      assessments[0]!;
    const comparison = compareAssessments(
      current,
      baseline,
      playerProfile.role,
    );
    return { current, baseline, comparison };
  }, [assessments, baselineId, currentId, playerProfile.role]);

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

  // ==================== 2. 双轮叠影对比视图 ====================
  const renderCompare = () => {
    if (!compareSelection) {
      return null;
    }
    const { current, baseline, comparison } = compareSelection;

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
              {compareOptionItems.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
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
              {compareOptionItems.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {comparison.isHorizonShift && (
          <div className="p-4 bg-amber-50 dark:bg-amber-950/20 border border-amber-500/30 rounded-2xl flex items-start gap-3">
            <Sparkles className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-bold text-amber-800 dark:text-amber-500">
                标尺升维 · 篇章跃迁
              </h4>
              <p className="text-xs text-amber-700/80 dark:text-amber-400/80 mt-1 leading-relaxed">
                当前评估与基准评估跨越了不同的理想篇章。部分能力的得分下降可能并非实力退步，而是因为你采用了更高标准的
                10 分理想态进行自我校准。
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
                  {comparison.netOvrDelta > 0
                    ? `+${comparison.netOvrDelta}`
                    : comparison.netOvrDelta}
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
                    const ab = ABILITY_MAP[g.abilityId];
                    return (
                      <div
                        key={g.abilityId}
                        className="flex items-center justify-between"
                      >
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
                    const ab = ABILITY_MAP[d.abilityId];
                    return (
                      <div
                        key={d.abilityId}
                        className="flex items-center justify-between"
                      >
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
              <span>
                {isZh ? '生成「时光叠影成长卡」海报' : 'Generate Growth Card'}
              </span>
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
              const ab = ABILITY_MAP[item.abilityId];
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
    if (trendPoints.length === 0) {
      return (
        <div className="p-8 text-center text-sm text-[var(--text-muted)] rounded-2xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]">
          {isZh ? '选定时间区间内无评估数据' : 'No data in selected range'}
        </div>
      );
    }

    const { maxY, xTicks, seriesList, maxVal, minVal, avgVal, netDelta } =
      trendChartData;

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
              {isZh
                ? '选择 1~4 项能力同屏对比观察：'
                : 'Select 1-4 abilities to plot:'}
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
                        setSelectedAbilityIds(
                          selectedAbilityIds.filter((id) => id !== ab.id),
                        );
                      } else if (selectedAbilityIds.length < 4) {
                        setSelectedAbilityIds([...selectedAbilityIds, ab.id]);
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

        {/* 独立状态隔离的 SVG 趋势画布与悬浮提示层 */}
        <TrendsChart
          trendDim={trendDim}
          maxY={maxY}
          xTicks={xTicks}
          seriesList={seriesList}
        />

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
              <strong className="text-[var(--text-primary)]">
                {maxVal.toFixed(1)}
              </strong>
            </span>
            <span>
              {isZh ? '最低' : 'Min'}:{' '}
              <strong className="text-[var(--text-primary)]">
                {minVal.toFixed(1)}
              </strong>
            </span>
            <span>
              {isZh ? '均值' : 'Mean'}:{' '}
              <strong className="text-[var(--text-primary)]">
                {avgVal.toFixed(1)}
              </strong>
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
      {activeTab === 'timeline' && (
        <VirtualizedTimeline
          assessments={assessments}
          role={playerProfile.role}
          dateFormatter={dateFormatters.timeline}
          currentRadarTheme={currentRadarTheme}
          isDark={isDark}
          isZh={isZh}
          expandedId={expandedId}
          confirmDeleteId={confirmDeleteId}
          labelMetricAvg={t('dashboardMetricAvg', '均分')}
          labelMetricBalance={t('dashboardMetricBalance', '圆融度')}
          labelGenerateCard={t('dashboardGenerateCard', '生成球员卡')}
          labelDelete={t('delete', '删除此条记录')}
          onOpenShare={handleOpenShareForRecord}
          onToggleExpand={handleToggleExpand}
          onRequestDelete={handleRequestDelete}
          onCancelDelete={handleCancelDelete}
          onConfirmDelete={handleConfirmDelete}
        />
      )}
      {activeTab === 'compare' && renderCompare()}
      {activeTab === 'trends' && renderTrends()}
    </div>
  );
}
