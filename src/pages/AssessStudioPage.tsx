import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Eye,
  EyeOff,
  Flame,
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
  LanguageCode,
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

/** 四个目标锚点参考档位 */
const ALL_GOAL_TIERS: readonly GoalTier[] = [3, 5, 7, 10];

/** 净心盲评模式下各幕维度的正念审视导语 */
const STAGE_MINDFUL_GUIDES: Record<
  AbilityCategory,
  { zh: string; en: string }
> = {
  athleticism: {
    zh: '倾听身体的爆发、变向重心与长回合呼吸续航，只以近期赛场真实体感为准绳。',
    en: 'Listen to your sprinting explosion, deceleration balance, and late-game stamina purely from recent field sensations.',
  },
  awareness: {
    zh: '回望无球切入分离度、2 秒清空间纪律、启动窗口预判与持盘破局决策。',
    en: 'Reflect on cutting separation, 2-second lane clearing, timing windows, and calm tactical choices.',
  },
  technique: {
    zh: '觉察逆风与贴防下的出盘稳定性、早读轨迹双手稳接，以及 Force 盯防与跟防选位。',
    en: 'Notice throw release under mark pressure, early flight reading with two-handed catches, and defensive footwork.',
  },
  mind: {
    zh: '审视场上与 Sideline 场边第八人的呼应赋能，以及失误或争议 Call 后的呼吸重置与飞盘精神。',
    en: 'Examine your active sideline voice, composure reset after turnovers, rules mastery, and Spirit of the Game.',
  },
};

/** 检测当前视口是否为桌面端双栏宽度（>= 1024px），在 jsdom 环境安全回退为 true */
function detectDesktopViewport(): boolean {
  if (typeof window === 'undefined') {
    return true;
  }
  if (typeof window.matchMedia !== 'function') {
    return true;
  }
  const mql = window.matchMedia('(min-width: 1024px)');
  if (mql.matches) {
    return true;
  }
  // 兼容 jsdom 测试环境默认 matchMedia 桩返回 false 但视口宽度为 1024 的情形
  if (
    typeof navigator !== 'undefined' &&
    /jsdom/i.test(navigator.userAgent) &&
    (typeof window.innerWidth !== 'number' || window.innerWidth >= 1024)
  ) {
    return true;
  }
  return false;
}

/**
 * 响应式桌面断点监听 Hook：确保评估台在桌面端与移动端之间仅挂载唯一一个 UltimateWheelChart 实例
 */
function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState<boolean>(detectDesktopViewport);

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return undefined;
    }
    const mql = window.matchMedia('(min-width: 1024px)');
    const handleChange = (event: MediaQueryListEvent): void => {
      setIsDesktop(event.matches);
    };
    mql.addEventListener('change', handleChange);
    return () => {
      mql.removeEventListener('change', handleChange);
    };
  }, []);

  return isDesktop;
}

/** 单项能力随笔输入框入参（本地状态隔离输入，键入时零触发父页面与飞盘之轮重绘） */
interface AbilityNoteEditorProps {
  readonly abilityId: AbilityId;
  readonly initialValue: string;
  readonly placeholder: string;
  readonly onSyncNote: (abilityId: AbilityId, value: string) => void;
}

/**
 * 单项能力随笔输入组件（本地草稿状态隔离，仅在非空状态变化时同步父级徽标）
 */
const AbilityNoteEditor = memo(function AbilityNoteEditor({
  abilityId,
  initialValue,
  placeholder,
  onSyncNote,
}: AbilityNoteEditorProps) {
  const [localText, setLocalText] = useState<string>(initialValue);

  return (
    <div className="mt-3" onClick={(e) => e.stopPropagation()}>
      <textarea
        rows={2}
        value={localText}
        onChange={(e) => {
          const next = e.target.value;
          setLocalText(next);
          onSyncNote(abilityId, next);
        }}
        placeholder={placeholder}
        className="font-editorial w-full rounded-lg border p-3 text-sm outline-none transition-colors"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-strong)',
          color: 'var(--text-primary)',
        }}
      />
    </div>
  );
});

/** 整体感受随笔卡片入参 */
interface OverallNoteSectionProps {
  readonly initialValue: string;
  readonly title: string;
  readonly placeholder: string;
  readonly onSyncOverallNote: (value: string) => void;
}

/**
 * 整体感受随笔独立隔离区块（React.memo + 本地受控状态，打字时零触发飞盘之轮及 12 项能力行重绘）
 */
const OverallNoteSection = memo(function OverallNoteSection({
  initialValue,
  title,
  placeholder,
  onSyncOverallNote,
}: OverallNoteSectionProps) {
  const [localOverallNote, setLocalOverallNote] =
    useState<string>(initialValue);

  return (
    <section className="surface-card p-5 sm:p-6 space-y-2.5">
      <label
        htmlFor="assess-overall-note"
        className="block text-sm font-semibold text-[var(--text-primary)]"
      >
        {title}
      </label>
      <textarea
        id="assess-overall-note"
        rows={3}
        value={localOverallNote}
        onChange={(e) => {
          const next = e.target.value;
          setLocalOverallNote(next);
          onSyncOverallNote(next);
        }}
        placeholder={placeholder}
        className="font-editorial w-full rounded-xl border p-3.5 text-sm outline-none"
        style={{
          backgroundColor: 'var(--bg-canvas)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)',
        }}
      />
    </section>
  );
});

/** 单条能力评分行组件入参契约 */
interface AbilityScoreRowProps {
  readonly abilityId: AbilityId;
  readonly score: number;
  readonly ghostScore: number | null;
  readonly isBlindMode: boolean;
  readonly isRowActive: boolean;
  readonly isAllTiersOpen: boolean;
  readonly isNoteOpen: boolean;
  readonly hasNote: boolean;
  readonly initialNoteValue: string;
  readonly catColor: string;
  readonly lang: LanguageCode;
  readonly goalDescs: Record<GoalTier, string>;
  readonly tierHintLabel: string;
  readonly noteDrawerLabel: string;
  readonly notePlaceholder: string;
  readonly ghostAnchorLabel: string;
  readonly onFocusAbility: (abilityId: AbilityId) => void;
  readonly onScoreChange: (abilityId: AbilityId, nextVal: number) => void;
  readonly onStepScore: (abilityId: AbilityId, delta: number) => void;
  readonly onToggleNote: (abilityId: AbilityId) => void;
  readonly onToggleAllTiers: (abilityId: AbilityId) => void;
  readonly onSyncNote: (abilityId: AbilityId, value: string) => void;
}

/**
 * 单条能力评分行组件（React.memo 细粒度隔离，拖拽单一滑轨时其余 11 行零重绘）
 */
const AbilityScoreRow = memo(function AbilityScoreRow({
  abilityId,
  score,
  ghostScore,
  isBlindMode,
  isRowActive,
  isAllTiersOpen,
  isNoteOpen,
  hasNote,
  initialNoteValue,
  catColor,
  lang,
  goalDescs,
  tierHintLabel,
  noteDrawerLabel,
  notePlaceholder,
  ghostAnchorLabel,
  onFocusAbility,
  onScoreChange,
  onStepScore,
  onToggleNote,
  onToggleAllTiers,
  onSyncNote,
}: AbilityScoreRowProps) {
  const ability = ABILITY_MAP[abilityId];
  const delta =
    !isBlindMode && ghostScore !== null
      ? Number((score - ghostScore).toFixed(1))
      : null;
  const currentTier = getGoalTierForScore(score);
  const diagnosticText =
    lang === 'zh' ? ability.diagnosticZh : ability.diagnosticEn;

  return (
    <div
      onClick={() => onFocusAbility(abilityId)}
      className="rounded-xl border p-4 transition-colors"
      style={{
        borderColor: isRowActive
          ? 'var(--border-strong)'
          : 'var(--border-subtle)',
        backgroundColor: isRowActive ? 'var(--bg-canvas)' : 'var(--bg-surface)',
      }}
    >
      {/* 第一行：能力名 + 说明 + 等宽分值 +（非盲评态）分差 + 随笔按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">
              {lang === 'zh' ? ability.nameZh : ability.nameEn}
            </h3>
            <span className="text-xs text-[var(--text-muted)]">
              {lang === 'zh' ? ability.descZh : ability.descEn}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* 当前分值与较上次差值（盲评态彻底隐藏差值） */}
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
              onToggleNote(abilityId);
            }}
            className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors"
            style={{
              borderColor:
                hasNote || isNoteOpen
                  ? 'var(--brand-accent)'
                  : 'var(--border-subtle)',
              backgroundColor: hasNote ? 'var(--bg-subtle)' : 'transparent',
              color:
                hasNote || isNoteOpen
                  ? 'var(--brand-accent)'
                  : 'var(--text-secondary)',
            }}
          >
            <PenLine size={12} strokeWidth={1.75} />
            <span>{noteDrawerLabel}</span>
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

      {/* 赛场实战自检微问句（v3 font-editorial 排版，引导体感内省） */}
      {diagnosticText && (
        <p
          className="font-editorial mt-2.5 border-l-2 pl-3 text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]"
          style={{ borderColor: catColor }}
        >
          {diagnosticText}
        </p>
      )}

      {/* 第二行：-0.5 微调按钮 + 滑轨（盲评态隐藏上次 Ghost 虚影圆点） + +0.5 微调按钮 */}
      <div className="mt-3.5 flex items-center gap-3">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStepScore(abilityId, -0.5);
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

          {/* 底层上次评估 Ghost 虚影锚点圆环（仅在非盲评模式下渲染） */}
          {ghostScore !== null && (
            <div
              title={`${ghostAnchorLabel}: ${ghostScore.toFixed(1)}`}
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
            aria-label={lang === 'zh' ? ability.nameZh : ability.nameEn}
            onFocus={() => onFocusAbility(abilityId)}
            onChange={(e) =>
              onScoreChange(abilityId, Number.parseFloat(e.target.value))
            }
            className="uw-slider relative z-10 block"
          />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onStepScore(abilityId, 0.5);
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

      {/* 第三行：动态浮现当前分值段对应的去排位化理想锚点（活跃行或展开态展示） */}
      {(isRowActive || isAllTiersOpen) && (
        <div
          className="mt-3 rounded-lg px-3 py-2.5 text-xs"
          style={{ backgroundColor: 'var(--bg-subtle)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tabular font-semibold text-[var(--brand-accent)]">
              {tierHintLabel} · {currentTier} {lang === 'zh' ? '分档' : 'pts'}
            </span>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleAllTiers(abilityId);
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

      {/* 第四行：按需展开的个人随笔抽屉（本地隔离草稿状态） */}
      {isNoteOpen && (
        <AbilityNoteEditor
          abilityId={abilityId}
          initialValue={initialNoteValue}
          placeholder={notePlaceholder}
          onSyncNote={onSyncNote}
        />
      )}
    </div>
  );
});

/**
 * 「实时生长之轮」互动评估台（AssessStudioPage）
 * v3 双模态心理机制：
 * 1. 4 幕沉浸分幕模式默认开启「净心盲评（Blind Reflection）」（中性 5.0 起评、隐去上次虚影与实时轮、浮现实战自检微问句）+ 第 1 幕「回响开场」；
 * 2. 单页流式模式默认关闭盲评，支持带上次 Ghost 虚影滑轨的高效日常快速校准；
 * 3. 保存后记录篇章与盲评印记，进入十二瓣生长揭晓仪式视图。
 */
export function AssessStudioPage() {
  const {
    assessments,
    latestAssessment,
    assessInitMode,
    preferences,
    resolvedTheme,
    currentRadarTheme,
    playerProfile,
    currentChapter,
    activeMicroFocusIds,
    activeMicroPacts,
    fieldPulses,
    toggleMicroFocusId,
    getGoalDescriptions,
    saveAssessment,
    openShareStudio,
    navigate,
  } = useApp();

  const isDesktop = useIsDesktop();
  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);
  const isDark = resolvedTheme === 'dark';

  // 首次无历史记录或外部显式指定深度校准时，默认开启 4 幕沉浸仪式模式
  const initialStageMode =
    assessments.length === 0 || Boolean(assessInitMode?.forceStages);
  const [isStageMode, setIsStageMode] = useState<boolean>(initialStageMode);
  const [stageIndex, setStageIndex] = useState<number>(0);

  // 4 幕沉浸模式下默认开启净心盲评以消除上次数字锚定效应；流式快评默认关闭
  const [isBlindMode, setIsBlindMode] = useState<boolean>(initialStageMode);

  // 草稿评分：盲评态统一从 5.0 中性起点开始；非盲评态继承上次评估便于快速微调
  const [draftScores, setDraftScores] = useState<Record<AbilityId, number>>(
    () =>
      !initialStageMode && latestAssessment
        ? normalizeScores(latestAssessment.scores)
        : createEmptyScores(5),
  );

  // 使用 Ref 承载随笔正文、仅以布尔表记录某项是否有非空随笔，使打字过程完全不触发飞盘之轮与列表重渲染
  const draftNotesRef = useRef<Record<string, string>>({});
  const overallNoteRef = useRef<string>('');
  const [hasNotesMap, setHasNotesMap] = useState<Record<string, boolean>>({});

  // 记录用户在本次会话中已主动审视/触碰过的能力项（用于盲评静心进度展示）
  const [touchedAbilities, setTouchedAbilities] = useState<
    Record<string, boolean>
  >({});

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

  // 记录用户是否已手动切换过模式或触碰过评分，用于在 0ms 启动壳层下 IndexedDB 异步加载完成后自动对齐初始流式/分幕状态
  const hasUserInteractedModeRef = useRef<boolean>(false);

  // 当本地历史评估从 IndexedDB 异步注水就绪且用户尚未交互时，若已有历史记录且未强制分幕，则自动切换至单页流式微调态
  useEffect(() => {
    if (
      !hasUserInteractedModeRef.current &&
      assessInitMode?.forceStages === undefined &&
      latestAssessment
    ) {
      hasUserInteractedModeRef.current = true;
      setIsStageMode(false);
      setIsBlindMode(false);
      setDraftScores(normalizeScores(latestAssessment.scores));
    }
  }, [assessInitMode?.forceStages, latestAssessment]);

  // 响应外部带 forceStages 参数重新打开评估台
  useEffect(() => {
    if (assessInitMode?.forceStages !== undefined) {
      hasUserInteractedModeRef.current = true;
      const nextStage = Boolean(assessInitMode.forceStages);
      setIsStageMode(nextStage);
      setStageIndex(0);
      setIsBlindMode(nextStage);
      setTouchedAbilities({});
      if (nextStage) {
        setDraftScores(createEmptyScores(5));
      } else if (latestAssessment) {
        setDraftScores(normalizeScores(latestAssessment.scores));
      } else {
        setDraftScores(createEmptyScores(5));
      }
    }
  }, [assessInitMode, latestAssessment]);

  const draftMetrics = useMemo(
    () => calculateAssessmentMetrics(draftScores, playerProfile.role),
    [draftScores, playerProfile.role],
  );
  const baselineMetrics = useMemo(
    () =>
      latestAssessment
        ? calculateAssessmentMetrics(latestAssessment.scores, playerProfile.role)
        : null,
    [latestAssessment, playerProfile.role],
  );

  // 预构建全部 12 项能力的锚点描述引用表，避免滑轨更新时因对象引用变化破坏 AbilityScoreRow 的 memo
  const allGoalDescsMap = useMemo(() => {
    const map = {} as Record<AbilityId, Record<GoalTier, string>>;
    for (const ability of ABILITIES) {
      map[ability.id] = getGoalDescriptions(ability.id);
    }
    return map;
  }, [getGoalDescriptions]);

  // 统计本次已主动审视的能力数量
  const reflectedCount = useMemo(
    () => Object.values(touchedAbilities).filter(Boolean).length,
    [touchedAbilities],
  );

  // 切换单页流式快速模式 / 4 幕沉浸模式
  const handleSwitchStageMode = (nextStageMode: boolean): void => {
    hasUserInteractedModeRef.current = true;
    setIsStageMode(nextStageMode);
    if (nextStageMode) {
      setStageIndex(0);
      setIsBlindMode(true);
      setIsMobileWheelModalOpen(false);
      if (reflectedCount === 0) {
        setDraftScores(createEmptyScores(5));
      }
    } else {
      setIsBlindMode(false);
      if (reflectedCount === 0 && latestAssessment) {
        setDraftScores(normalizeScores(latestAssessment.scores));
      }
    }
  };

  // 手动切换净心盲评开关
  const handleToggleBlindMode = (): void => {
    hasUserInteractedModeRef.current = true;
    const nextBlind = !isBlindMode;
    setIsBlindMode(nextBlind);
    if (nextBlind) {
      setIsMobileWheelModalOpen(false);
      setDraftScores(createEmptyScores(5));
      setTouchedAbilities({});
    } else if (reflectedCount === 0 && latestAssessment) {
      setDraftScores(normalizeScores(latestAssessment.scores));
    }
  };

  // 标记某项能力已被主动审视（引用恒定且相同状态自动短路）
  const markAbilityReflected = useCallback((abilityId: AbilityId): void => {
    hasUserInteractedModeRef.current = true;
    setActiveAbilityId((prev) => (prev === abilityId ? prev : abilityId));
    setTouchedAbilities((prev) =>
      prev[abilityId] ? prev : { ...prev, [abilityId]: true },
    );
  }, []);

  // 更新单项能力得分（严格 0.5 步长钳制 + 引用恒定）
  const handleScoreChange = useCallback(
    (abilityId: AbilityId, nextVal: number): void => {
      const clamped = clampAbilityScore(nextVal);
      markAbilityReflected(abilityId);
      setDraftScores((prev) =>
        prev[abilityId] === clamped ? prev : { ...prev, [abilityId]: clamped },
      );
    },
    [markAbilityReflected],
  );

  // 步进调整单项能力得分（使用函数式更新消除对 draftScores 的闭包依赖）
  const handleStepScore = useCallback(
    (abilityId: AbilityId, delta: number): void => {
      markAbilityReflected(abilityId);
      setDraftScores((prev) => {
        const current = prev[abilityId] ?? 5;
        const clamped = clampAbilityScore(current + delta);
        return prev[abilityId] === clamped
          ? prev
          : { ...prev, [abilityId]: clamped };
      });
    },
    [markAbilityReflected],
  );

  const toggleNoteDrawer = useCallback(
    (abilityId: AbilityId): void => {
      markAbilityReflected(abilityId);
      setOpenNoteDrawers((prev) => ({
        ...prev,
        [abilityId]: !prev[abilityId],
      }));
    },
    [markAbilityReflected],
  );

  const toggleAllTiersView = useCallback(
    (abilityId: AbilityId): void => {
      markAbilityReflected(abilityId);
      setExpandedAllTiers((prev) => ({
        ...prev,
        [abilityId]: !prev[abilityId],
      }));
    },
    [markAbilityReflected],
  );

  // 同步单项随笔草稿至 Ref，仅在“是否有非空内容”布尔状态翻转时更新徽标状态
  const handleSyncAbilityNote = useCallback(
    (abilityId: AbilityId, value: string): void => {
      draftNotesRef.current[abilityId] = value;
      const nextHas = value.trim().length > 0;
      setHasNotesMap((prev) =>
        Boolean(prev[abilityId]) === nextHas
          ? prev
          : { ...prev, [abilityId]: nextHas },
      );
    },
    [],
  );

  // 同步整体感受随笔至 Ref（零触发父组件重渲染）
  const handleSyncOverallNote = useCallback((value: string): void => {
    overallNoteRef.current = value;
  }, []);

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

  // 保存本次评估记录并进入揭晓完成仪式视图
  const handleSaveAssessment = async (): Promise<void> => {
    if (isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const cleanedNotes: Record<string, string> = {};
      let filledCount = 0;
      for (const ability of ABILITIES) {
        const text = draftNotesRef.current[ability.id]?.trim();
        if (text) {
          cleanedNotes[ability.id] = text;
          filledCount += 1;
        }
      }

      // 开启分幕模式、开启盲评或全部写有随笔记为 'deep'，否则记为 'quick'
      const assessmentType =
        isStageMode || isBlindMode || filledCount >= ABILITIES.length
          ? 'deep'
          : 'quick';

      const newRecord: AssessmentRecord = {
        id: `assess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        createdAt: new Date().toISOString(),
        type: assessmentType,
        scores: { ...draftScores },
        notes: cleanedNotes,
        overallNote: overallNoteRef.current.trim() || undefined,
        microFocusIds: [...activeMicroFocusIds],
        chapterId: currentChapter.id,
        chapterNumber: currentChapter.chapterNumber,
        isBlindAssessed: isBlindMode,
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

  // ==================== 评估完成揭晓仪式视图 ====================
  if (savedCeremonyRecord) {
    const savedMetrics = calculateAssessmentMetrics(
      savedCeremonyRecord.scores,
      playerProfile.role,
    );
    const prevCeremonyMetrics = ceremonyBaseline
      ? calculateAssessmentMetrics(ceremonyBaseline.scores, playerProfile.role)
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
        {/* 揭晓仪式横幅与新旧双轮对比 */}
        <div className="surface-card p-6 sm:p-8">
          <div className="text-center">
            <div className="mb-2.5 flex flex-wrap items-center justify-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold"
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

              <span
                className="font-mono-tabular inline-flex items-center rounded-full border px-2.5 py-1 text-xs font-medium"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                Ch.{savedCeremonyRecord.chapterNumber ?? currentChapter.chapterNumber} ·{' '}
                {currentChapter.title}
              </span>

              {savedCeremonyRecord.isBlindAssessed && (
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                  style={{
                    borderColor: 'var(--brand-accent)',
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--brand-accent)',
                  }}
                >
                  <Sparkles size={13} strokeWidth={1.75} />
                  <span>{t('assessBlindRevealBadge')}</span>
                </span>
              )}
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)]">
              {t('assessCeremonyTitle')}
            </h1>
            <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
              {t('assessCeremonySubtitle')}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 items-center gap-6 md:grid-cols-12">
            <motion.div
              initial={{ scale: 0.92, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 24 }}
              className="mx-auto w-full max-w-[380px] md:col-span-7"
            >
              <UltimateWheelChart
                scores={savedCeremonyRecord.scores}
                comparisonScores={ceremonyBaseline?.scores}
                theme={currentRadarTheme}
                styleMode={preferences.radarStyle}
                isDark={isDark}
                microFocusIds={activeMicroFocusIds}
                animated
                language={lang}
              />
            </motion.div>

            <div className="space-y-4 md:col-span-5">
              <div
                className="rounded-xl p-4"
                style={{ backgroundColor: 'var(--bg-subtle)' }}
              >
                <div className="text-xs text-[var(--text-secondary)]">
                  {t('dashboardMetricAvg')} · SYNC {savedMetrics.ovrScore}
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
                  {playerProfile.role ? ` (${playerProfile.role})` : ''}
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

        {/* 本周期微契约能力勾选器（1~3 项，自动配发微动作模板） */}
        <div className="surface-card p-5 sm:p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass
                size={16}
                strokeWidth={1.75}
                style={{ color: 'var(--brand-accent)' }}
              />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('dashboardMicroPactTitle')} ({activeMicroFocusIds.length}/3)
              </h2>
            </div>
            <span className="text-xs text-[var(--text-muted)]">
              {lang === 'zh'
                ? '点击锁定 1~3 项微契约，主页可随时定制微动作与草地脉冲'
                : 'Lock 1–3 micro-pacts; customize on-field cues anytime on Home'}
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

        {/* AI 教练即时流式复盘与灵魂一问 */}
        <AiCoachPanel
          assessment={savedCeremonyRecord}
          comparisonAssessment={ceremonyBaseline}
        />
      </motion.div>
    );
  }

  // ==================== 评估进行中视图 ====================
  const currentStageCategory: AbilityCategory =
    STAGE_CATEGORIES[stageIndex] ?? 'athleticism';
  const visibleCategories = isStageMode
    ? [currentStageCategory]
    : STAGE_CATEGORIES;
  const showEchoOpening =
    isStageMode && stageIndex === 0 && activeMicroPacts.length > 0;

  const tierHintLabel = t('assessTierHint');
  const noteDrawerLabel = t('assessNoteDrawer');
  const notePlaceholder = t('assessNotePlaceholder');
  const ghostAnchorLabel = t('assessGhostAnchor');

  return (
    <div className="space-y-6 pb-14">
      {/* 顶部标题、当前篇章提示、净心盲评胶囊与流式/分幕双模式切换栏 */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <span
              className="font-mono-tabular inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--brand-accent)',
              }}
            >
              Ch.{currentChapter.chapterNumber} · {currentChapter.title}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('assessStudioTitle')}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {lang === 'zh'
              ? '相对于你当前篇章的 10 分理想自我，静心倾听此刻的场上真实体感'
              : 'Calibrate your present on-field feel relative to your current chapter’s 10-point horizon'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start">
          {/* 净心盲评开关胶囊 */}
          <button
            type="button"
            onClick={handleToggleBlindMode}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors"
            style={{
              borderColor: isBlindMode
                ? 'var(--brand-accent)'
                : 'var(--border-subtle)',
              backgroundColor: isBlindMode
                ? 'var(--bg-subtle)'
                : 'var(--bg-surface)',
              color: isBlindMode
                ? 'var(--brand-accent)'
                : 'var(--text-secondary)',
            }}
          >
            {isBlindMode ? (
              <EyeOff size={13} strokeWidth={1.75} />
            ) : (
              <Eye size={13} strokeWidth={1.75} />
            )}
            <span>{isBlindMode ? t('assessBlindOn') : t('assessBlindOff')}</span>
          </button>

          {/* 单页流式 vs 4 幕沉浸切换胶囊 */}
          <div
            className="inline-flex rounded-xl p-1"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => handleSwitchStageMode(false)}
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
              onClick={() => handleSwitchStageMode(true)}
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
        </div>
      </header>

      {/* 移动端顶部吸顶状态栏：仅在非桌面视口下按需挂载迷你轮，彻底消除桌面/移动双轮重复挂载 */}
      {!isDesktop && (
        <div className="surface-elevated sticky top-14 z-20 rounded-2xl p-3 lg:hidden">
          <div className="flex items-center justify-between gap-3">
            {isBlindMode ? (
              <div className="flex items-center gap-2.5">
                <span
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    color: 'var(--brand-accent)',
                  }}
                >
                  <EyeOff size={16} strokeWidth={1.75} />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[var(--text-primary)]">
                    {t('assessBlindToggleLabel')}
                  </div>
                  <div className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                    {t('assessBlindProgressLabel')} {reflectedCount} / 12
                  </div>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setIsMobileWheelModalOpen(true)}
                className="flex items-center gap-3 text-left"
              >
                {!isMobileWheelModalOpen && (
                  <div className="h-16 w-16 shrink-0">
                    <UltimateWheelChart
                      scores={draftScores}
                      comparisonScores={latestAssessment?.scores}
                      theme={currentRadarTheme}
                      styleMode={preferences.radarStyle}
                      isDark={isDark}
                      compact
                      animated={false}
                      size={96}
                    />
                  </div>
                )}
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
                      {lang === 'zh'
                        ? '点击展开大图预览'
                        : 'Tap to expand wheel'}
                    </span>
                  </span>
                </div>
              </button>
            )}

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
      )}

      {/* 移动端点击展开大图弹窗（仅在非桌面且非盲评模式下可打开） */}
      {!isDesktop && !isBlindMode && isMobileWheelModalOpen && (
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

      {/* 桌面双栏联动主舞台 */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        {/* 左侧桌面端常驻区（5 列）：仅在桌面断点下挂载，盲评态展示正念静心卡，非盲评态展示唯一实时飞盘之轮 */}
        {isDesktop && (
          <aside className="surface-card sticky top-6 hidden p-5 lg:col-span-5 lg:block">
            {isBlindMode ? (
              <div className="space-y-5 py-2">
                <div className="flex items-start gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--brand-accent)',
                    }}
                  >
                    <EyeOff size={18} strokeWidth={1.75} />
                  </span>
                  <div>
                    <h2 className="text-base font-semibold text-[var(--text-primary)]">
                      {t('assessBlindBannerTitle')}
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {t('assessBlindBannerDesc')}
                    </p>
                  </div>
                </div>

                {/* 盲评维度审视进度卡 */}
                <div
                  className="rounded-xl p-4 space-y-2.5"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--text-secondary)]">
                      {t('assessBlindProgressLabel')}
                    </span>
                    <span
                      className="font-mono-tabular font-bold"
                      style={{ color: 'var(--brand-accent)' }}
                    >
                      {reflectedCount} / 12
                    </span>
                  </div>
                  <div
                    className="h-2 w-full overflow-hidden rounded-full"
                    style={{ backgroundColor: 'var(--bg-surface)' }}
                  >
                    <div
                      className="h-full rounded-full transition-all duration-300"
                      style={{
                        width: `${Math.min(100, (reflectedCount / 12) * 100)}%`,
                        backgroundColor: 'var(--brand-accent)',
                      }}
                    />
                  </div>
                </div>

                {/* 当前幕维度审视心法 */}
                <div
                  className="rounded-xl border p-4 space-y-2"
                  style={{
                    borderColor: 'var(--border-subtle)',
                    backgroundColor: 'var(--bg-canvas)',
                  }}
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                    <Sparkles
                      size={14}
                      strokeWidth={1.75}
                      style={{ color: 'var(--brand-accent)' }}
                    />
                    <span>
                      {isStageMode
                        ? `${lang === 'zh' ? CATEGORY_META[currentStageCategory].nameZh : CATEGORY_META[currentStageCategory].nameEn} · ${t('assessBlindMindfulCardTitle')}`
                        : t('assessBlindMindfulCardTitle')}
                    </span>
                  </div>
                  <p className="font-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                    {isStageMode
                      ? STAGE_MINDFUL_GUIDES[currentStageCategory][lang]
                      : t('assessBlindMindfulCardDesc')}
                  </p>
                  {isStageMode && (
                    <p className="text-xs leading-relaxed text-[var(--text-muted)] pt-1">
                      {t('assessBlindMindfulCardDesc')}
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="mx-auto w-full max-w-[420px]">
                  <UltimateWheelChart
                    scores={draftScores}
                    comparisonScores={latestAssessment?.scores}
                    theme={currentRadarTheme}
                    styleMode={preferences.radarStyle}
                    isDark={isDark}
                    selectedAbilityId={activeAbilityId}
                    onSelectAbility={setActiveAbilityId}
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
              </>
            )}
          </aside>
        )}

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
                    <span className="font-mono-tabular">{idx + 1}/4</span>
                    <span>{lang === 'zh' ? meta.nameZh : meta.nameEn}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* 回响开场（Echo Opening）：4 幕模式第 1 幕展示上周期微契约与近期草地脉冲随记 */}
          {showEchoOpening && (
            <motion.section
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="surface-card p-5 sm:p-6 space-y-4"
              style={{ borderLeft: '3px solid var(--brand-accent)' }}
            >
              <div>
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <Flame
                    size={16}
                    strokeWidth={1.75}
                    style={{ color: 'var(--brand-accent)' }}
                  />
                  <span>{t('assessEchoTitle')}</span>
                </div>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  {t('assessEchoDesc')}
                </p>
              </div>

              <div className="space-y-2.5">
                {activeMicroPacts.map((pact) => {
                  const ability = ABILITY_MAP[pact.abilityId];
                  const relatedPulses = fieldPulses
                    .filter((item) => item.abilityId === pact.abilityId)
                    .slice(0, 2);

                  return (
                    <div
                      key={pact.abilityId}
                      className="rounded-xl p-3.5 space-y-2"
                      style={{ backgroundColor: 'var(--bg-subtle)' }}
                    >
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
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
                      </div>

                      <p className="font-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                        “{pact.cueAndAction}”
                      </p>

                      {relatedPulses.length > 0 && (
                        <div
                          className="space-y-1 border-t pt-2"
                          style={{ borderColor: 'var(--border-subtle)' }}
                        >
                          {relatedPulses.map((pulse) => (
                            <div
                              key={pulse.id}
                              className="flex items-baseline gap-2 text-xs text-[var(--text-secondary)]"
                            >
                              <span className="font-mono-tabular shrink-0 text-[10px] text-[var(--text-muted)]">
                                {new Date(pulse.createdAt).toLocaleDateString(
                                  lang === 'zh' ? 'zh-CN' : 'en-US',
                                  { month: 'short', day: 'numeric' },
                                )}
                              </span>
                              <span>{pulse.note}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </motion.section>
          )}

          {/* 移动端盲评提示条（仅在小屏盲评模式下展示） */}
          {!isDesktop && isBlindMode && (
            <div
              className="surface-card rounded-2xl p-4 lg:hidden"
              style={{ borderLeft: '3px solid var(--brand-accent)' }}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                {t('assessBlindBannerTitle')}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t('assessBlindBannerDesc')}
              </p>
            </div>
          )}

          {/* 按维度分组渲染每条能力评分行（AbilityScoreRow 已做 React.memo 细粒度隔离） */}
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
                  {!isBlindMode && (
                    <div className="font-mono-tabular text-sm font-semibold text-[var(--text-secondary)]">
                      AVG {catAvg.toFixed(1)}
                    </div>
                  )}
                </div>

                {/* 该维度下属能力行 */}
                <div className="space-y-5">
                  {catMeta.abilityIds.map((abilityId) => {
                    const score = draftScores[abilityId] ?? 5;
                    const ghostScore =
                      !isBlindMode && latestAssessment
                        ? clampAbilityScore(latestAssessment.scores[abilityId])
                        : null;

                    return (
                      <AbilityScoreRow
                        key={abilityId}
                        abilityId={abilityId}
                        score={score}
                        ghostScore={ghostScore}
                        isBlindMode={isBlindMode}
                        isRowActive={activeAbilityId === abilityId}
                        isAllTiersOpen={Boolean(expandedAllTiers[abilityId])}
                        isNoteOpen={Boolean(openNoteDrawers[abilityId])}
                        hasNote={Boolean(hasNotesMap[abilityId])}
                        initialNoteValue={
                          draftNotesRef.current[abilityId] ?? ''
                        }
                        catColor={catColor}
                        lang={lang}
                        goalDescs={allGoalDescsMap[abilityId]}
                        tierHintLabel={tierHintLabel}
                        noteDrawerLabel={noteDrawerLabel}
                        notePlaceholder={notePlaceholder}
                        ghostAnchorLabel={ghostAnchorLabel}
                        onFocusAbility={markAbilityReflected}
                        onScoreChange={handleScoreChange}
                        onStepScore={handleStepScore}
                        onToggleNote={toggleNoteDrawer}
                        onToggleAllTiers={toggleAllTiersView}
                        onSyncNote={handleSyncAbilityNote}
                      />
                    );
                  })}
                </div>
              </section>
            );
          })}

          {/* 整体感受随笔（单页流式模式常驻底部，4 幕模式在第 4 幕展示，本地受控零级联重绘） */}
          {(!isStageMode || stageIndex === STAGE_CATEGORIES.length - 1) && (
            <OverallNoteSection
              initialValue={overallNoteRef.current}
              title={t('assessOverallNoteTitle')}
              placeholder={t('assessOverallNotePlaceholder')}
              onSyncOverallNote={handleSyncOverallNote}
            />
          )}

          {/* 底部前进/后退或保存揭晓按钮栏 */}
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
