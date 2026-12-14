import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  ABILITY_IDS,
  type AbilityId,
  type AiUserSettings,
  type AppPreferences,
  type AppRoute,
  type AssessmentRecord,
  type BackupPayloadV2,
  type FieldPulseNote,
  type GoalDescriptions,
  type GoalSettingRecord,
  type GoalTier,
  type HorizonArchetypeId,
  type HorizonChapter,
  type LanguageCode,
  type MicroPact,
  type PlayerProfile,
  type RadarThemeConfig,
  type ResolvedThemeMode,
  type ShareCardTemplate,
} from '../types/domain';
import {
  ABILITIES,
  DEFAULT_GOAL_DESCRIPTIONS,
  DEFAULT_GOAL_DESCRIPTIONS_EN,
  DEFAULT_MICRO_PACT_TEMPLATES,
  HORIZON_ARCHETYPE_PRESETS,
  getHorizonArchetypePresetById,
} from '../constants/abilities';
import { DEFAULT_AI_USER_SETTINGS } from '../constants/aiProviders';
import {
  DEFAULT_RADAR_THEME,
  PRESET_RADAR_THEMES,
  getRadarThemeById,
} from '../constants/themes';
import {
  DEFAULT_INITIAL_CHAPTER,
  DEFAULT_PLAYER_PROFILE,
  DEFAULT_PREFERENCES,
  db,
} from '../db/database';
import {
  exportToBackupV2Json,
  parseBackupJson,
} from '../lib/backupMigration';
import { readBootShell, writeBootShell } from '../lib/bootShell';

/**
 * 分享工坊打开时的预选参数（支持从主页、评估完成仪式或历史对比一键带参直达）
 */
export interface ShareStudioPreselect {
  assessmentId?: string;
  comparisonAssessmentId?: string;
  template?: ShareCardTemplate;
}

/**
 * 互动评估台打开时的初始化模式参数
 */
export interface AssessStudioInitMode {
  forceStages?: boolean;
}

/**
 * 开启全新理想篇章（标尺升维）的入参契约
 */
export interface ElevateHorizonChapterParams {
  title: string;
  visionNote?: string;
  archetypeId?: Exclude<HorizonArchetypeId, 'custom'> | 'custom';
}

/**
 * 苏格拉底灵魂一问与玩家自省回应局部更新契约
 */
export interface AssessmentReflectionPatch {
  socraticQuestion?: string;
  socraticReply?: string;
  coachFollowUp?: string;
}

/**
 * 全局应用状态中心契约
 */
export interface AppContextValue {
  isReady: boolean;
  activeRoute: AppRoute;
  navigate: (route: AppRoute) => void;
  openShareStudio: (preselect?: ShareStudioPreselect) => void;
  openAssessStudio: (options?: AssessStudioInitMode) => void;
  sharePreselect: ShareStudioPreselect | null;
  assessInitMode: AssessStudioInitMode | null;

  assessments: AssessmentRecord[];
  latestAssessment: AssessmentRecord | null;
  previousAssessment: AssessmentRecord | null;
  saveAssessment: (record: AssessmentRecord) => Promise<void>;
  patchAssessmentRecord: (record: AssessmentRecord) => void;
  updateAssessmentVerdict: (
    assessmentId: string,
    verdict: string,
  ) => Promise<void>;
  saveAssessmentReflection: (
    assessmentId: string,
    patch: AssessmentReflectionPatch,
  ) => Promise<void>;
  deleteAssessment: (assessmentId: string) => Promise<void>;

  goalSettings: GoalSettingRecord[];
  getGoalDescriptions: (abilityId: AbilityId) => Record<GoalTier, string>;
  updateGoalSetting: (
    abilityId: AbilityId,
    descriptions: GoalDescriptions,
  ) => Promise<void>;
  resetSingleGoalSetting: (abilityId: AbilityId) => Promise<void>;
  resetAllGoalSettings: () => Promise<void>;

  chapters: HorizonChapter[];
  currentChapter: HorizonChapter;
  applyHorizonArchetype: (
    archetypeId: Exclude<HorizonArchetypeId, 'custom'>,
  ) => Promise<void>;
  elevateHorizonChapter: (
    params: ElevateHorizonChapterParams,
  ) => Promise<HorizonChapter>;

  playerProfile: PlayerProfile;
  updatePlayerProfile: (profile: PlayerProfile) => Promise<void>;
  activeMicroFocusIds: AbilityId[];
  setActiveMicroFocusIds: (ids: AbilityId[]) => Promise<void>;
  toggleMicroFocusId: (id: AbilityId) => Promise<void>;

  activeMicroPacts: MicroPact[];
  saveMicroPacts: (pacts: MicroPact[]) => Promise<void>;
  updateMicroPactCue: (
    abilityId: AbilityId,
    cueAndAction: string,
  ) => Promise<void>;

  fieldPulses: FieldPulseNote[];
  addFieldPulse: (abilityId: AbilityId, note: string) => Promise<void>;
  deleteFieldPulse: (pulseId: string) => Promise<void>;

  teamCapsuleCodes: string[];
  saveTeamCapsuleCodes: (codes: string[]) => Promise<void>;

  preferences: AppPreferences;
  resolvedTheme: ResolvedThemeMode;
  updatePreferences: (patch: Partial<AppPreferences>) => Promise<void>;
  toggleTheme: () => Promise<void>;
  toggleLanguage: () => Promise<void>;
  completeOnboarding: (nextRoute?: AppRoute) => Promise<void>;
  dismissRecalibrationPrompt: () => Promise<void>;

  allRadarThemes: RadarThemeConfig[];
  customThemes: RadarThemeConfig[];
  currentRadarTheme: RadarThemeConfig;
  selectRadarTheme: (themeId: string) => Promise<void>;
  saveCustomRadarTheme: (theme: RadarThemeConfig) => Promise<void>;
  deleteCustomRadarTheme: (themeId: string) => Promise<void>;

  aiSettings: AiUserSettings;
  updateAiSettings: (settings: AiUserSettings) => Promise<void>;

  exportBackupJson: () => Promise<string>;
  importBackupJson: (
    rawJson: string,
    mode?: 'merge' | 'replace',
  ) => Promise<BackupPayloadV2>;
  clearAllData: () => Promise<void>;
  reloadAllData: () => Promise<void>;
}

/**
 * 零第三方依赖外部订阅存储容器（配合 React 19 useSyncExternalStore 实现细粒度切片订阅）
 */
interface AppExternalStore {
  getSnapshot: () => AppContextValue;
  setSnapshot: (next: AppContextValue) => void;
  subscribe: (listener: () => void) => () => void;
}

/** 创建轻量级外部状态广播源 */
function createAppExternalStore(initialValue: AppContextValue): AppExternalStore {
  let current = initialValue;
  const listeners = new Set<() => void>();

  return {
    getSnapshot: () => current,
    setSnapshot: (next: AppContextValue) => {
      if (Object.is(current, next)) {
        return;
      }
      current = next;
      for (const listener of listeners) {
        listener();
      }
    },
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** 合法顶层路由集合（v3 新增 'team' 球队星盘工坊） */
const VALID_ROUTES: ReadonlySet<AppRoute> = new Set<AppRoute>([
  'welcome',
  'guide',
  'dashboard',
  'assess',
  'history',
  'share',
  'team',
  'goals',
  'settings',
]);

/** 目标档位固定序列 */
const GOAL_TIERS: readonly GoalTier[] = [3, 5, 7, 10];

/**
 * 模块初始化时一次性预构建官方原型预设双语反查哈希表
 * 将原本每次渲染 48 次线性 .find() 扫描收敛为 O(1) Map 查表
 */
const PRESET_ZH_TO_EN_MAP = new Map<string, string>();
const PRESET_EN_TO_ZH_MAP = new Map<string, string>();

for (const preset of HORIZON_ARCHETYPE_PRESETS) {
  for (const abilityId of ABILITY_IDS) {
    for (const tier of GOAL_TIERS) {
      const zhText = preset.goalsZh[abilityId][tier];
      const enText = preset.goalsEn[abilityId][tier];
      const zhKey = `${abilityId}\0${tier}\0${zhText}`;
      const enKey = `${abilityId}\0${tier}\0${enText}`;
      // 保留首次命中语义，与原先数组 .find() 顺序严格一致
      if (!PRESET_ZH_TO_EN_MAP.has(zhKey)) {
        PRESET_ZH_TO_EN_MAP.set(zhKey, enText);
      }
      if (!PRESET_EN_TO_ZH_MAP.has(enKey)) {
        PRESET_EN_TO_ZH_MAP.set(enKey, zhText);
      }
    }
  }
}

/** 校验并收窄能力 ID */
function isValidAbilityId(id: string): id is AbilityId {
  return (ABILITY_IDS as readonly string[]).includes(id);
}

/** 规范化微焦点能力列表（去重、校验合法性并限制最多 3 项） */
function sanitizeMicroFocusIds(rawIds: readonly string[]): AbilityId[] {
  const unique: AbilityId[] = [];
  for (const id of rawIds) {
    if (isValidAbilityId(id) && !unique.includes(id)) {
      unique.push(id);
      if (unique.length >= 3) {
        break;
      }
    }
  }
  return unique;
}

/** 规范化场上微契约列表（去重、补齐默认微动作并限制最多 3 项） */
function sanitizeMicroPacts(
  rawPacts: readonly MicroPact[],
  lang: LanguageCode,
): MicroPact[] {
  const unique: MicroPact[] = [];
  const seen = new Set<AbilityId>();
  const nowIso = new Date().toISOString();

  for (const pact of rawPacts) {
    if (!pact || typeof pact.abilityId !== 'string') {
      continue;
    }
    if (!isValidAbilityId(pact.abilityId) || seen.has(pact.abilityId)) {
      continue;
    }
    seen.add(pact.abilityId);
    const trimmedCue =
      typeof pact.cueAndAction === 'string' ? pact.cueAndAction.trim() : '';
    const fallbackCue = DEFAULT_MICRO_PACT_TEMPLATES[pact.abilityId][lang];
    unique.push({
      abilityId: pact.abilityId,
      cueAndAction: trimmedCue || fallbackCue,
      createdAt:
        typeof pact.createdAt === 'string' && pact.createdAt
          ? pact.createdAt
          : nowIso,
    });
    if (unique.length >= 3) {
      break;
    }
  }
  return unique;
}

/**
 * 双向对齐 activeMicroFocusIds 与 activeMicroPacts
 * 兼容旧版仅存 focusIds 的数据与新版带微动作契约的数据
 */
function reconcileMicroFocusAndPacts(
  rawFocusIds: readonly string[],
  rawPacts: readonly MicroPact[],
  lang: LanguageCode,
): { focusIds: AbilityId[]; pacts: MicroPact[] } {
  const cleanFocus = sanitizeMicroFocusIds(rawFocusIds);
  const cleanPacts = sanitizeMicroPacts(rawPacts, lang);

  if (cleanPacts.length > 0 && cleanFocus.length === 0) {
    return {
      focusIds: cleanPacts.map((item) => item.abilityId),
      pacts: cleanPacts,
    };
  }

  if (cleanFocus.length > 0) {
    const pactMap = new Map<AbilityId, MicroPact>(
      cleanPacts.map((item) => [item.abilityId, item]),
    );
    const nowIso = new Date().toISOString();
    const syncedPacts: MicroPact[] = cleanFocus.map(
      (id) =>
        pactMap.get(id) ?? {
          abilityId: id,
          cueAndAction: DEFAULT_MICRO_PACT_TEMPLATES[id][lang],
          createdAt: nowIso,
        },
    );
    return {
      focusIds: cleanFocus,
      pacts: syncedPacts,
    };
  }

  return { focusIds: [], pacts: [] };
}

/** 按篇章序号升序排列理想篇章，若为空则回退至初始第 1 篇章 */
function normalizeChapters(
  rawChapters: readonly HorizonChapter[],
): HorizonChapter[] {
  if (!Array.isArray(rawChapters) || rawChapters.length === 0) {
    return [DEFAULT_INITIAL_CHAPTER];
  }
  return [...rawChapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
}

/** 按创建时间倒序排列草地脉冲随记（最新在前） */
function sortFieldPulsesDesc(
  notes: readonly FieldPulseNote[],
): FieldPulseNote[] {
  return [...notes].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/** 按时间倒序排列评估记录（最新在前） */
function sortAssessmentsDesc(records: AssessmentRecord[]): AssessmentRecord[] {
  return [...records].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/** 从浏览器 location.hash 解析当前路由及是否显式指定了非默认子路由 */
function parseRouteFromHash(): {
  route: AppRoute;
  isExplicitNonDashboard: boolean;
} {
  if (typeof window === 'undefined') {
    return { route: 'dashboard', isExplicitNonDashboard: false };
  }
  const cleaned = window.location.hash
    .replace(/^#\/?/, '')
    .trim()
    .toLowerCase();
  if (VALID_ROUTES.has(cleaned as AppRoute)) {
    const matched = cleaned as AppRoute;
    return {
      route: matched,
      isExplicitNonDashboard: matched !== 'dashboard',
    };
  }
  return { route: 'dashboard', isExplicitNonDashboard: false };
}

/** 检测系统级深色模式偏好 */
function getSystemPrefersDark(): boolean {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function'
  ) {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** 恒等选择器常量，供兼容全量读取的 useApp() 复用 */
const IDENTITY_SELECTOR = (state: AppContextValue): AppContextValue => state;

/** 仅传递恒定引用 Store 容器的顶层 Context，避免 Context 树级联广播无效重渲染 */
const AppStoreContext = createContext<AppExternalStore | null>(null);

/**
 * 全局响应式应用状态提供者：连接原生 IndexedDB 引擎、外部切片订阅 Store、主题同步与 Hash 路由
 */
export function AppProvider({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  // 老用户具备有效启动壳层快照时直接零阻塞进入壳层，后台单事务静默水合 IndexedDB
  const [isReady, setIsReady] = useState<boolean>(
    () => readBootShell()?.hasCompletedOnboarding === true,
  );
  const [activeRoute, setActiveRoute] = useState<AppRoute>(
    () => parseRouteFromHash().route,
  );
  const [sharePreselect, setSharePreselect] =
    useState<ShareStudioPreselect | null>(null);
  const [assessInitMode, setAssessInitMode] =
    useState<AssessStudioInitMode | null>(null);

  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [goalSettings, setGoalSettings] = useState<GoalSettingRecord[]>([]);
  const [chapters, setChapters] = useState<HorizonChapter[]>([
    DEFAULT_INITIAL_CHAPTER,
  ]);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    DEFAULT_PLAYER_PROFILE,
  );
  const [activeMicroFocusIds, setActiveMicroFocusIdsState] = useState<
    AbilityId[]
  >([]);
  const [activeMicroPacts, setActiveMicroPactsState] = useState<MicroPact[]>(
    [],
  );
  const [fieldPulses, setFieldPulses] = useState<FieldPulseNote[]>([]);
  const [teamCapsuleCodes, setTeamCapsuleCodes] = useState<string[]>([]);
  // 首帧直接合并启动壳层快照，确保主题、语言与雷达风格第 0 帧即准确无闪烁
  const [preferences, setPreferences] = useState<AppPreferences>(() => {
    const bootShell = readBootShell();
    return bootShell
      ? { ...DEFAULT_PREFERENCES, ...bootShell }
      : DEFAULT_PREFERENCES;
  });
  const [customThemes, setCustomThemes] = useState<RadarThemeConfig[]>([]);
  const [aiSettings, setAiSettings] = useState<AiUserSettings>(
    DEFAULT_AI_USER_SETTINGS,
  );
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  // 监听操作系统级深浅色切换
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return undefined;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = (event: MediaQueryListEvent): void => {
      setSystemDark(event.matches);
    };
    media.addEventListener('change', handleChange);
    return () => {
      media.removeEventListener('change', handleChange);
    };
  }, []);

  // 解析后的实际亮暗主题
  const resolvedTheme: ResolvedThemeMode = useMemo(() => {
    if (preferences.themeMode === 'system') {
      return systemDark ? 'dark' : 'light';
    }
    return preferences.themeMode;
  }, [preferences.themeMode, systemDark]);

  // 同步 <html data-theme="..." lang="..."> 与移动端状态栏 <meta name="theme-color">
  useEffect(() => {
    if (typeof document === 'undefined') {
      return;
    }
    const root = document.documentElement;
    root.setAttribute('data-theme', resolvedTheme);
    root.setAttribute('lang', preferences.language === 'zh' ? 'zh-CN' : 'en');

    const themeColorValue = resolvedTheme === 'dark' ? '#0B0E14' : '#F8F6F1';
    let metaTag = document.querySelector('meta[name="theme-color"]');
    if (!metaTag) {
      metaTag = document.createElement('meta');
      metaTag.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTag);
    }
    metaTag.setAttribute('content', themeColorValue);
  }, [preferences.language, resolvedTheme]);

  // 路由导航并同步 URL Hash
  const navigate = useCallback((route: AppRoute): void => {
    setActiveRoute(route);
    if (typeof window !== 'undefined') {
      const targetHash = `#/${route}`;
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
    }
  }, []);

  const openShareStudio = useCallback(
    (preselect?: ShareStudioPreselect): void => {
      setSharePreselect(preselect ?? null);
      navigate('share');
    },
    [navigate],
  );

  const openAssessStudio = useCallback(
    (options?: AssessStudioInitMode): void => {
      setAssessInitMode(options ?? null);
      navigate('assess');
    },
    [navigate],
  );

  // 监听浏览器前进/后退 hashchange 事件
  useEffect(() => {
    if (typeof window === 'undefined') {
      return undefined;
    }
    const handleHashChange = (): void => {
      const { route } = parseRouteFromHash();
      setActiveRoute(route);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => {
      window.removeEventListener('hashchange', handleHashChange);
    };
  }, []);

  // 从 IndexedDB 单次只读多表事务全量读取本地数据并填充状态
  const reloadAllData = useCallback(async (): Promise<void> => {
    const snapshot = await db.loadBootstrapSnapshot();

    const sorted = sortAssessmentsDesc(snapshot.assessments);
    const reconciled = reconcileMicroFocusAndPacts(
      snapshot.activeMicroFocusIds,
      snapshot.activeMicroPacts,
      snapshot.preferences.language,
    );

    setAssessments(sorted);
    setGoalSettings(snapshot.goalSettings);
    setPlayerProfile(snapshot.playerProfile);
    setActiveMicroFocusIdsState(reconciled.focusIds);
    setActiveMicroPactsState(reconciled.pacts);
    setChapters(normalizeChapters(snapshot.chapters));
    setFieldPulses(sortFieldPulsesDesc(snapshot.fieldPulses));
    setTeamCapsuleCodes(snapshot.teamCapsuleCodes);
    setPreferences(snapshot.preferences);
    setCustomThemes(snapshot.customThemes);
    setAiSettings(snapshot.aiSettings);
    writeBootShell(snapshot.preferences);
  }, []);

  // 首次挂载单事务水合数据库，并在无历史记录且未完成导览时自动引导至 /welcome
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async (): Promise<void> => {
      try {
        const snapshot = await db.loadBootstrapSnapshot();

        if (cancelled) {
          return;
        }

        const sorted = sortAssessmentsDesc(snapshot.assessments);
        const reconciled = reconcileMicroFocusAndPacts(
          snapshot.activeMicroFocusIds,
          snapshot.activeMicroPacts,
          snapshot.preferences.language,
        );

        setAssessments(sorted);
        setGoalSettings(snapshot.goalSettings);
        setPlayerProfile(snapshot.playerProfile);
        setActiveMicroFocusIdsState(reconciled.focusIds);
        setActiveMicroPactsState(reconciled.pacts);
        setChapters(normalizeChapters(snapshot.chapters));
        setFieldPulses(sortFieldPulsesDesc(snapshot.fieldPulses));
        setTeamCapsuleCodes(snapshot.teamCapsuleCodes);
        setPreferences(snapshot.preferences);
        setCustomThemes(snapshot.customThemes);
        setAiSettings(snapshot.aiSettings);
        writeBootShell(snapshot.preferences);

        const { isExplicitNonDashboard } = parseRouteFromHash();
        if (
          !isExplicitNonDashboard &&
          sorted.length === 0 &&
          !snapshot.preferences.hasCompletedOnboarding
        ) {
          setActiveRoute('welcome');
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', '#/welcome');
          }
        }
      } finally {
        if (!cancelled) {
          setIsReady(true);
        }
      }
    };

    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  // ==================== 微焦点与场上微契约双向同步操作 ====================

  const saveMicroPacts = useCallback(
    async (pacts: MicroPact[]): Promise<void> => {
      const sanitizedPacts = sanitizeMicroPacts(pacts, preferences.language);
      const syncedFocusIds = sanitizedPacts.map((item) => item.abilityId);
      await Promise.all([
        db.saveActiveMicroPacts(sanitizedPacts),
        db.saveActiveMicroFocusIds(syncedFocusIds),
      ]);
      setActiveMicroPactsState(sanitizedPacts);
      setActiveMicroFocusIdsState(syncedFocusIds);
    },
    [preferences.language],
  );

  const setActiveMicroFocusIds = useCallback(
    async (ids: AbilityId[]): Promise<void> => {
      const sanitizedIds = sanitizeMicroFocusIds(ids);
      const existingMap = new Map<AbilityId, MicroPact>(
        activeMicroPacts.map((item) => [item.abilityId, item]),
      );
      const nowIso = new Date().toISOString();
      const nextPacts: MicroPact[] = sanitizedIds.map(
        (id) =>
          existingMap.get(id) ?? {
            abilityId: id,
            cueAndAction:
              DEFAULT_MICRO_PACT_TEMPLATES[id][preferences.language],
            createdAt: nowIso,
          },
      );
      await Promise.all([
        db.saveActiveMicroFocusIds(sanitizedIds),
        db.saveActiveMicroPacts(nextPacts),
      ]);
      setActiveMicroFocusIdsState(sanitizedIds);
      setActiveMicroPactsState(nextPacts);
    },
    [activeMicroPacts, preferences.language],
  );

  const toggleMicroFocusId = useCallback(
    async (id: AbilityId): Promise<void> => {
      const exists = activeMicroFocusIds.includes(id);
      const nextIds = exists
        ? activeMicroFocusIds.filter((item) => item !== id)
        : [...activeMicroFocusIds, id].slice(-3);
      await setActiveMicroFocusIds(nextIds);
    },
    [activeMicroFocusIds, setActiveMicroFocusIds],
  );

  const updateMicroPactCue = useCallback(
    async (abilityId: AbilityId, cueAndAction: string): Promise<void> => {
      const cleanCue =
        cueAndAction.trim() ||
        DEFAULT_MICRO_PACT_TEMPLATES[abilityId][preferences.language];
      const exists = activeMicroPacts.some(
        (item) => item.abilityId === abilityId,
      );
      const nowIso = new Date().toISOString();
      const nextPacts: MicroPact[] = exists
        ? activeMicroPacts.map((item) =>
            item.abilityId === abilityId
              ? { ...item, cueAndAction: cleanCue }
              : item,
          )
        : [
            ...activeMicroPacts,
            { abilityId, cueAndAction: cleanCue, createdAt: nowIso },
          ].slice(-3);
      await saveMicroPacts(nextPacts);
    },
    [activeMicroPacts, preferences.language, saveMicroPacts],
  );

  // ==================== 评估记录操作 ====================

  const latestAssessment = useMemo(
    () => assessments[0] ?? null,
    [assessments],
  );
  const previousAssessment = useMemo(
    () => assessments[1] ?? null,
    [assessments],
  );

  /**
   * 在内存中局部更新或插入单条评估记录（保持按 createdAt 倒序），无需重跑全量 IndexedDB 查询
   */
  const patchAssessmentRecord = useCallback(
    (record: AssessmentRecord): void => {
      setAssessments((prev) => {
        const idx = prev.findIndex((item) => item.id === record.id);
        if (idx >= 0) {
          const existing = prev[idx]!;
          if (existing.createdAt === record.createdAt) {
            const copy = prev.slice();
            copy[idx] = record;
            return copy;
          }
          const filtered = prev.filter((item) => item.id !== record.id);
          return sortAssessmentsDesc([record, ...filtered]);
        }
        return sortAssessmentsDesc([record, ...prev]);
      });
    },
    [],
  );

  const saveAssessment = useCallback(
    async (record: AssessmentRecord): Promise<void> => {
      await db.saveAssessment(record);
      patchAssessmentRecord(record);
      if (record.microFocusIds && record.microFocusIds.length > 0) {
        const cleanFocus = sanitizeMicroFocusIds(record.microFocusIds);
        await setActiveMicroFocusIds(cleanFocus);
      }
    },
    [patchAssessmentRecord, setActiveMicroFocusIds],
  );

  const updateAssessmentVerdict = useCallback(
    async (assessmentId: string, verdict: string): Promise<void> => {
      const cleanVerdict = verdict.trim().slice(0, 35);
      const existing = await db.getAssessment(assessmentId);
      if (!existing) {
        return;
      }
      const updated: AssessmentRecord = {
        ...existing,
        aiVerdict: cleanVerdict || undefined,
      };
      await db.saveAssessment(updated);
      patchAssessmentRecord(updated);
    },
    [patchAssessmentRecord],
  );

  const saveAssessmentReflection = useCallback(
    async (
      assessmentId: string,
      patch: AssessmentReflectionPatch,
    ): Promise<void> => {
      const existing = await db.getAssessment(assessmentId);
      if (!existing) {
        return;
      }
      const updated: AssessmentRecord = {
        ...existing,
        ...(patch.socraticQuestion !== undefined
          ? { socraticQuestion: patch.socraticQuestion }
          : {}),
        ...(patch.socraticReply !== undefined
          ? { socraticReply: patch.socraticReply }
          : {}),
        ...(patch.coachFollowUp !== undefined
          ? { coachFollowUp: patch.coachFollowUp }
          : {}),
      };
      await db.saveAssessment(updated);
      patchAssessmentRecord(updated);
    },
    [patchAssessmentRecord],
  );

  const deleteAssessment = useCallback(
    async (assessmentId: string): Promise<void> => {
      await db.deleteAssessment(assessmentId);
      setAssessments((prev) => prev.filter((item) => item.id !== assessmentId));
    },
    [],
  );

  // ==================== 目标锚点设定与理想篇章操作 ====================

  const goalSettingsMap = useMemo(() => {
    const map = new Map<string, GoalSettingRecord>();
    for (const item of goalSettings) {
      map.set(item.abilityId, item);
    }
    return map;
  }, [goalSettings]);

  const currentChapter: HorizonChapter = useMemo(() => {
    if (chapters.length === 0) {
      return DEFAULT_INITIAL_CHAPTER;
    }
    return chapters[chapters.length - 1] ?? DEFAULT_INITIAL_CHAPTER;
  }, [chapters]);

  // 预计算当前语言下 12 项能力的完整目标锚点字典，getGoalDescriptions 退化为 O(1) 直接索引
  const resolvedGoalMap = useMemo<
    Record<AbilityId, Record<GoalTier, string>>
  >(() => {
    const isEn = preferences.language === 'en';
    const langDefaultSource = isEn
      ? DEFAULT_GOAL_DESCRIPTIONS_EN
      : DEFAULT_GOAL_DESCRIPTIONS;
    const reverseMap = isEn ? PRESET_ZH_TO_EN_MAP : PRESET_EN_TO_ZH_MAP;
    const result: Partial<Record<AbilityId, Record<GoalTier, string>>> = {};

    for (const abilityId of ABILITY_IDS) {
      const langDefaults = langDefaultSource[abilityId];
      const customRecord = goalSettingsMap.get(abilityId);

      if (!customRecord) {
        result[abilityId] = { ...langDefaults };
        continue;
      }

      const merged: Record<GoalTier, string> = { ...langDefaults };
      for (const tier of GOAL_TIERS) {
        const customText = customRecord.scoreDescriptions[tier]?.trim();
        if (!customText) {
          continue;
        }
        // 若存储文本恰好匹配任一官方预设包的另一语种默认句，则 O(1) 无损切换显示
        const mapped = reverseMap.get(`${abilityId}\0${tier}\0${customText}`);
        merged[tier] = mapped ?? customText;
      }
      result[abilityId] = merged;
    }

    return result as Record<AbilityId, Record<GoalTier, string>>;
  }, [goalSettingsMap, preferences.language]);

  const getGoalDescriptions = useCallback(
    (abilityId: AbilityId): Record<GoalTier, string> =>
      resolvedGoalMap[abilityId],
    [resolvedGoalMap],
  );

  const updateGoalSetting = useCallback(
    async (
      abilityId: AbilityId,
      descriptions: GoalDescriptions,
    ): Promise<void> => {
      const existing = goalSettingsMap.get(abilityId);
      const nextRecord: GoalSettingRecord = {
        abilityId,
        scoreDescriptions: {
          ...(existing?.scoreDescriptions ??
            DEFAULT_GOAL_DESCRIPTIONS[abilityId]),
          ...descriptions,
        },
      };
      await db.saveGoalSetting(nextRecord);
      setGoalSettings((prev) => {
        const rest = prev.filter((g) => g.abilityId !== abilityId);
        return [...rest, nextRecord];
      });
    },
    [goalSettingsMap],
  );

  const resetSingleGoalSetting = useCallback(
    async (abilityId: AbilityId): Promise<void> => {
      const defaultSource =
        preferences.language === 'en'
          ? DEFAULT_GOAL_DESCRIPTIONS_EN[abilityId]
          : DEFAULT_GOAL_DESCRIPTIONS[abilityId];
      const defaultRecord: GoalSettingRecord = {
        abilityId,
        scoreDescriptions: { ...defaultSource },
      };
      await db.saveGoalSetting(defaultRecord);
      setGoalSettings((prev) => {
        const rest = prev.filter((g) => g.abilityId !== abilityId);
        return [...rest, defaultRecord];
      });
    },
    [preferences.language],
  );

  const resetAllGoalSettings = useCallback(async (): Promise<void> => {
    await db.resetGoalSettings();
    const defaults: GoalSettingRecord[] = ABILITIES.map((ability) => ({
      abilityId: ability.id,
      scoreDescriptions: { ...DEFAULT_GOAL_DESCRIPTIONS[ability.id] },
    }));
    setGoalSettings(defaults);
  }, []);

  const applyHorizonArchetype = useCallback(
    async (
      archetypeId: Exclude<HorizonArchetypeId, 'custom'>,
    ): Promise<void> => {
      const preset = getHorizonArchetypePresetById(archetypeId);
      if (!preset) {
        return;
      }
      const sourceGoals =
        preferences.language === 'en' ? preset.goalsEn : preset.goalsZh;
      const nextRecords: GoalSettingRecord[] = ABILITIES.map((ability) => ({
        abilityId: ability.id,
        scoreDescriptions: { ...sourceGoals[ability.id] },
      }));

      const nextChapters = chapters.map((ch) =>
        ch.id === currentChapter.id ? { ...ch, archetypeId } : ch,
      );

      await Promise.all([
        db.saveAllGoalSettings(nextRecords),
        db.saveChapters(nextChapters),
      ]);
      setGoalSettings(nextRecords);
      setChapters(nextChapters);
    },
    [chapters, currentChapter.id, preferences.language],
  );

  const elevateHorizonChapter = useCallback(
    async (params: ElevateHorizonChapterParams): Promise<HorizonChapter> => {
      const nextChapterNumber = currentChapter.chapterNumber + 1;
      const resolvedArchetype: HorizonArchetypeId =
        params.archetypeId ?? currentChapter.archetypeId;

      let presetGoalsForSnapshot:
        | Record<AbilityId, Record<GoalTier, string>>
        | null = null;

      if (params.archetypeId && params.archetypeId !== 'custom') {
        const preset = getHorizonArchetypePresetById(params.archetypeId);
        if (preset) {
          const sourceGoals =
            preferences.language === 'en' ? preset.goalsEn : preset.goalsZh;
          presetGoalsForSnapshot = sourceGoals;
          const nextRecords: GoalSettingRecord[] = ABILITIES.map((ability) => ({
            abilityId: ability.id,
            scoreDescriptions: { ...sourceGoals[ability.id] },
          }));
          await db.saveAllGoalSettings(nextRecords);
          setGoalSettings(nextRecords);
        }
      }

      const tenPointSnapshot: Partial<Record<AbilityId, string>> = {};
      for (const ability of ABILITIES) {
        tenPointSnapshot[ability.id] = presetGoalsForSnapshot
          ? presetGoalsForSnapshot[ability.id][10]
          : getGoalDescriptions(ability.id)[10];
      }

      const fallbackTitle =
        preferences.language === 'en'
          ? `Chapter ${nextChapterNumber}`
          : `第 ${nextChapterNumber} 篇章`;
      const cleanTitle = params.title.trim() || fallbackTitle;
      const cleanVision = params.visionNote?.trim() || undefined;

      const newChapter: HorizonChapter = {
        id: `chapter_${nextChapterNumber}_${Date.now()}`,
        chapterNumber: nextChapterNumber,
        title: cleanTitle,
        archetypeId: resolvedArchetype,
        createdAt: new Date().toISOString(),
        visionNote: cleanVision,
        tenPointSnapshot,
      };

      const nextChapters = normalizeChapters([...chapters, newChapter]);
      await db.saveChapters(nextChapters);
      setChapters(nextChapters);
      return newChapter;
    },
    [
      chapters,
      currentChapter.archetypeId,
      currentChapter.chapterNumber,
      getGoalDescriptions,
      preferences.language,
    ],
  );

  // ==================== 草地脉冲随记与球队星盘沙盒操作 ====================

  const addFieldPulse = useCallback(
    async (abilityId: AbilityId, note: string): Promise<void> => {
      const cleanNote = note.trim();
      if (!cleanNote) {
        return;
      }
      const newPulse: FieldPulseNote = {
        id: `pulse_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        abilityId,
        createdAt: new Date().toISOString(),
        note: cleanNote,
        chapterNumber: currentChapter.chapterNumber,
      };
      const nextPulses = sortFieldPulsesDesc([newPulse, ...fieldPulses]);
      await db.saveFieldPulses(nextPulses);
      setFieldPulses(nextPulses);
    },
    [currentChapter.chapterNumber, fieldPulses],
  );

  const deleteFieldPulse = useCallback(
    async (pulseId: string): Promise<void> => {
      const nextPulses = fieldPulses.filter((item) => item.id !== pulseId);
      await db.saveFieldPulses(nextPulses);
      setFieldPulses(nextPulses);
    },
    [fieldPulses],
  );

  const saveTeamCapsuleCodes = useCallback(
    async (codes: string[]): Promise<void> => {
      const cleanCodes = Array.from(
        new Set(codes.map((code) => code.trim()).filter(Boolean)),
      );
      await db.saveTeamCapsules(cleanCodes);
      setTeamCapsuleCodes(cleanCodes);
    },
    [],
  );

  // ==================== 玩家名片操作 ====================

  const updatePlayerProfile = useCallback(
    async (profile: PlayerProfile): Promise<void> => {
      await db.savePlayerProfile(profile);
      setPlayerProfile(profile);
    },
    [],
  );

  // ==================== 外观偏好、主题与语言操作 ====================

  const updatePreferences = useCallback(
    async (patch: Partial<AppPreferences>): Promise<void> => {
      await db.savePreferences(patch);
      setPreferences((prev) => {
        const next = { ...prev, ...patch };
        writeBootShell(next);
        return next;
      });
    },
    [],
  );

  const toggleTheme = useCallback(async (): Promise<void> => {
    const nextMode: ResolvedThemeMode =
      resolvedTheme === 'dark' ? 'light' : 'dark';
    await updatePreferences({ themeMode: nextMode });
  }, [resolvedTheme, updatePreferences]);

  const toggleLanguage = useCallback(async (): Promise<void> => {
    const nextLang = preferences.language === 'zh' ? 'en' : 'zh';
    await updatePreferences({ language: nextLang });
  }, [preferences.language, updatePreferences]);

  const completeOnboarding = useCallback(
    async (nextRoute: AppRoute = 'dashboard'): Promise<void> => {
      await updatePreferences({ hasCompletedOnboarding: true });
      if (nextRoute === 'assess') {
        openAssessStudio({ forceStages: assessments.length === 0 });
      } else {
        navigate(nextRoute);
      }
    },
    [assessments.length, navigate, openAssessStudio, updatePreferences],
  );

  const dismissRecalibrationPrompt = useCallback(async (): Promise<void> => {
    if (!latestAssessment) {
      return;
    }
    await updatePreferences({
      dismissedRecalibrationAssessmentId: latestAssessment.id,
    });
  }, [latestAssessment, updatePreferences]);

  // ==================== 雷达图配色主题管理 ====================

  const allRadarThemes = useMemo(
    () => [...PRESET_RADAR_THEMES, ...customThemes],
    [customThemes],
  );

  const currentRadarTheme = useMemo(
    () => getRadarThemeById(preferences.radarThemeId, customThemes),
    [customThemes, preferences.radarThemeId],
  );

  const selectRadarTheme = useCallback(
    async (themeId: string): Promise<void> => {
      await updatePreferences({ radarThemeId: themeId });
    },
    [updatePreferences],
  );

  const saveCustomRadarTheme = useCallback(
    async (theme: RadarThemeConfig): Promise<void> => {
      const normalizedTheme: RadarThemeConfig = {
        ...theme,
        isCustom: true,
      };
      await db.saveCustomTheme(normalizedTheme);
      setCustomThemes((prev) => {
        const rest = prev.filter((item) => item.id !== normalizedTheme.id);
        return [...rest, normalizedTheme];
      });
      await updatePreferences({ radarThemeId: normalizedTheme.id });
    },
    [updatePreferences],
  );

  const deleteCustomRadarTheme = useCallback(
    async (themeId: string): Promise<void> => {
      await db.deleteCustomTheme(themeId);
      setCustomThemes((prev) => prev.filter((item) => item.id !== themeId));
      if (preferences.radarThemeId === themeId) {
        await updatePreferences({ radarThemeId: DEFAULT_RADAR_THEME.id });
      }
    },
    [preferences.radarThemeId, updatePreferences],
  );

  // ==================== AI 服务商连接参数操作 ====================

  const updateAiSettings = useCallback(
    async (settings: AiUserSettings): Promise<void> => {
      await db.saveAiUserSettings(settings);
      setAiSettings(settings);
    },
    [],
  );

  // ==================== 本地备份导入导出与重置 ====================

  const exportBackupJson = useCallback(async (): Promise<string> => {
    const payload = await db.buildExportPayload();
    return exportToBackupV2Json(payload);
  }, []);

  const importBackupJson = useCallback(
    async (
      rawJson: string,
      mode: 'merge' | 'replace' = 'replace',
    ): Promise<BackupPayloadV2> => {
      const normalizedPayload = parseBackupJson(rawJson);
      await db.importBackupPayload(normalizedPayload, mode);
      await reloadAllData();
      return normalizedPayload;
    },
    [reloadAllData],
  );

  const clearAllData = useCallback(async (): Promise<void> => {
    await db.clearAllLocalData();
    await reloadAllData();
  }, [reloadAllData]);

  const contextValue: AppContextValue = useMemo(
    () => ({
      isReady,
      activeRoute,
      navigate,
      openShareStudio,
      openAssessStudio,
      sharePreselect,
      assessInitMode,

      assessments,
      latestAssessment,
      previousAssessment,
      saveAssessment,
      patchAssessmentRecord,
      updateAssessmentVerdict,
      saveAssessmentReflection,
      deleteAssessment,

      goalSettings,
      getGoalDescriptions,
      updateGoalSetting,
      resetSingleGoalSetting,
      resetAllGoalSettings,

      chapters,
      currentChapter,
      applyHorizonArchetype,
      elevateHorizonChapter,

      playerProfile,
      updatePlayerProfile,
      activeMicroFocusIds,
      setActiveMicroFocusIds,
      toggleMicroFocusId,

      activeMicroPacts,
      saveMicroPacts,
      updateMicroPactCue,

      fieldPulses,
      addFieldPulse,
      deleteFieldPulse,

      teamCapsuleCodes,
      saveTeamCapsuleCodes,

      preferences,
      resolvedTheme,
      updatePreferences,
      toggleTheme,
      toggleLanguage,
      completeOnboarding,
      dismissRecalibrationPrompt,

      allRadarThemes,
      customThemes,
      currentRadarTheme,
      selectRadarTheme,
      saveCustomRadarTheme,
      deleteCustomRadarTheme,

      aiSettings,
      updateAiSettings,

      exportBackupJson,
      importBackupJson,
      clearAllData,
      reloadAllData,
    }),
    [
      activeMicroFocusIds,
      activeMicroPacts,
      activeRoute,
      addFieldPulse,
      aiSettings,
      allRadarThemes,
      applyHorizonArchetype,
      assessInitMode,
      assessments,
      chapters,
      clearAllData,
      completeOnboarding,
      currentChapter,
      currentRadarTheme,
      customThemes,
      deleteAssessment,
      deleteCustomRadarTheme,
      deleteFieldPulse,
      dismissRecalibrationPrompt,
      elevateHorizonChapter,
      exportBackupJson,
      fieldPulses,
      getGoalDescriptions,
      goalSettings,
      importBackupJson,
      isReady,
      latestAssessment,
      navigate,
      openAssessStudio,
      openShareStudio,
      patchAssessmentRecord,
      playerProfile,
      preferences,
      previousAssessment,
      reloadAllData,
      resetAllGoalSettings,
      resetSingleGoalSetting,
      resolvedTheme,
      saveAssessment,
      saveAssessmentReflection,
      saveCustomRadarTheme,
      saveMicroPacts,
      saveTeamCapsuleCodes,
      selectRadarTheme,
      setActiveMicroFocusIds,
      sharePreselect,
      teamCapsuleCodes,
      toggleLanguage,
      toggleMicroFocusId,
      toggleTheme,
      updateAiSettings,
      updateAssessmentVerdict,
      updateGoalSetting,
      updateMicroPactCue,
      updatePlayerProfile,
      updatePreferences,
    ],
  );

  // 初始化恒定引用的外部 Store 实例，并通过 useLayoutEffect 在每次提交阶段同步通知切片订阅者
  const [store] = useState<AppExternalStore>(() =>
    createAppExternalStore(contextValue),
  );

  useLayoutEffect(() => {
    store.setSnapshot(contextValue);
  }, [store, contextValue]);

  return (
    <AppStoreContext.Provider value={store}>
      {children}
    </AppStoreContext.Provider>
  );
}

/**
 * 基于 React 19 useSyncExternalStore 按需订阅全局状态切片（仅在所选字段变化时触发组件重渲染）
 */
export function useAppSelector<T>(
  selector: (state: AppContextValue) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const store = useContext(AppStoreContext);
  if (!store) {
    throw new Error('useAppSelector 必须在 <AppProvider> 内部调用');
  }

  const selectorRef = useRef(selector);
  const isEqualRef = useRef(isEqual);
  const cacheRef = useRef<{
    hasValue: boolean;
    rawState: AppContextValue | null;
    selected: T | undefined;
  }>({
    hasValue: false,
    rawState: null,
    selected: undefined,
  });

  useLayoutEffect(() => {
    selectorRef.current = selector;
    isEqualRef.current = isEqual;
  });

  const getSelectedSnapshot = useCallback((): T => {
    const raw = store.getSnapshot();
    const cached = cacheRef.current;
    if (cached.hasValue && Object.is(cached.rawState, raw)) {
      return cached.selected as T;
    }
    const nextSelected = selectorRef.current(raw);
    if (
      cached.hasValue &&
      isEqualRef.current(cached.selected as T, nextSelected)
    ) {
      cached.rawState = raw;
      return cached.selected as T;
    }
    cached.hasValue = true;
    cached.rawState = raw;
    cached.selected = nextSelected;
    return nextSelected;
  }, [store]);

  return useSyncExternalStore(
    store.subscribe,
    getSelectedSnapshot,
    getSelectedSnapshot,
  );
}

/**
 * 读取全局应用状态中心的自定义 Hook（100% 向后兼容）
 */
export function useApp(): AppContextValue {
  const store = useContext(AppStoreContext);
  if (!store) {
    throw new Error('useApp 必须在 <AppProvider> 内部调用');
  }
  return useAppSelector(IDENTITY_SELECTOR);
}
