import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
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
  type GoalDescriptions,
  type GoalSettingRecord,
  type GoalTier,
  type PlayerProfile,
  type RadarThemeConfig,
  type ResolvedThemeMode,
  type ShareCardTemplate,
} from '../types/domain';
import {
  ABILITIES,
  DEFAULT_GOAL_DESCRIPTIONS,
  DEFAULT_GOAL_DESCRIPTIONS_EN,
} from '../constants/abilities';
import { DEFAULT_AI_USER_SETTINGS } from '../constants/aiProviders';
import {
  DEFAULT_RADAR_THEME,
  PRESET_RADAR_THEMES,
  getRadarThemeById,
} from '../constants/themes';
import {
  DEFAULT_PLAYER_PROFILE,
  DEFAULT_PREFERENCES,
  db,
} from '../db/database';
import {
  exportToBackupV2Json,
  parseBackupJson,
} from '../lib/backupMigration';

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
  updateAssessmentVerdict: (assessmentId: string, verdict: string) => Promise<void>;
  deleteAssessment: (assessmentId: string) => Promise<void>;

  goalSettings: GoalSettingRecord[];
  getGoalDescriptions: (abilityId: AbilityId) => Record<GoalTier, string>;
  updateGoalSetting: (
    abilityId: AbilityId,
    descriptions: GoalDescriptions,
  ) => Promise<void>;
  resetSingleGoalSetting: (abilityId: AbilityId) => Promise<void>;
  resetAllGoalSettings: () => Promise<void>;

  playerProfile: PlayerProfile;
  updatePlayerProfile: (profile: PlayerProfile) => Promise<void>;
  activeMicroFocusIds: AbilityId[];
  setActiveMicroFocusIds: (ids: AbilityId[]) => Promise<void>;
  toggleMicroFocusId: (id: AbilityId) => Promise<void>;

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

/** 合法顶层路由集合 */
const VALID_ROUTES: ReadonlySet<AppRoute> = new Set<AppRoute>([
  'welcome',
  'guide',
  'dashboard',
  'assess',
  'history',
  'share',
  'goals',
  'settings',
]);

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

/** 按时间倒序排列评估记录（最新在前） */
function sortAssessmentsDesc(records: AssessmentRecord[]): AssessmentRecord[] {
  return [...records].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

/** 从浏览器 location.hash 解析当前路由及是否显式指定了非默认子路由 */
function parseRouteFromHash(): { route: AppRoute; isExplicitNonDashboard: boolean } {
  if (typeof window === 'undefined') {
    return { route: 'dashboard', isExplicitNonDashboard: false };
  }
  const cleaned = window.location.hash.replace(/^#\/?/, '').trim().toLowerCase();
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
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

const AppContext = createContext<AppContextValue | null>(null);

/**
 * 全局响应式应用状态提供者：连接 Dexie 本地数据库、主题同步与 Hash 路由
 */
export function AppProvider({ children }: { children: ReactNode }): ReactElement {
  const [isReady, setIsReady] = useState<boolean>(false);
  const [activeRoute, setActiveRoute] = useState<AppRoute>(
    () => parseRouteFromHash().route,
  );
  const [sharePreselect, setSharePreselect] =
    useState<ShareStudioPreselect | null>(null);
  const [assessInitMode, setAssessInitMode] =
    useState<AssessStudioInitMode | null>(null);

  const [assessments, setAssessments] = useState<AssessmentRecord[]>([]);
  const [goalSettings, setGoalSettings] = useState<GoalSettingRecord[]>([]);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile>(
    DEFAULT_PLAYER_PROFILE,
  );
  const [activeMicroFocusIds, setActiveMicroFocusIdsState] = useState<
    AbilityId[]
  >([]);
  const [preferences, setPreferences] =
    useState<AppPreferences>(DEFAULT_PREFERENCES);
  const [customThemes, setCustomThemes] = useState<RadarThemeConfig[]>([]);
  const [aiSettings, setAiSettings] = useState<AiUserSettings>(
    DEFAULT_AI_USER_SETTINGS,
  );
  const [systemDark, setSystemDark] = useState<boolean>(getSystemPrefersDark);

  // 监听操作系统级深浅色切换
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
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

  // 从 IndexedDB 全量读取本地数据并填充状态
  const reloadAllData = useCallback(async (): Promise<void> => {
    const [
      loadedAssessments,
      loadedGoals,
      loadedProfile,
      loadedMicroFocus,
      loadedPrefs,
      loadedCustomThemes,
      loadedAiSettings,
    ] = await Promise.all([
      db.getAllAssessments(),
      db.getAllGoalSettings(),
      db.getPlayerProfile(),
      db.getActiveMicroFocusIds(),
      db.getPreferences(),
      db.getAllCustomThemes(),
      db.getAiUserSettings(),
    ]);

    const sorted = sortAssessmentsDesc(loadedAssessments);
    setAssessments(sorted);
    setGoalSettings(loadedGoals);
    setPlayerProfile(loadedProfile);
    setActiveMicroFocusIdsState(sanitizeMicroFocusIds(loadedMicroFocus));
    setPreferences(loadedPrefs);
    setCustomThemes(loadedCustomThemes);
    setAiSettings(loadedAiSettings);
  }, []);

  // 首次挂载初始化数据库，并在无历史记录且未完成导览时自动引导至 /welcome
  useEffect(() => {
    let cancelled = false;
    const bootstrap = async (): Promise<void> => {
      try {
        const [
          loadedAssessments,
          loadedGoals,
          loadedProfile,
          loadedMicroFocus,
          loadedPrefs,
          loadedCustomThemes,
          loadedAiSettings,
        ] = await Promise.all([
          db.getAllAssessments(),
          db.getAllGoalSettings(),
          db.getPlayerProfile(),
          db.getActiveMicroFocusIds(),
          db.getPreferences(),
          db.getAllCustomThemes(),
          db.getAiUserSettings(),
        ]);

        if (cancelled) {
          return;
        }

        const sorted = sortAssessmentsDesc(loadedAssessments);
        setAssessments(sorted);
        setGoalSettings(loadedGoals);
        setPlayerProfile(loadedProfile);
        setActiveMicroFocusIdsState(sanitizeMicroFocusIds(loadedMicroFocus));
        setPreferences(loadedPrefs);
        setCustomThemes(loadedCustomThemes);
        setAiSettings(loadedAiSettings);

        const { isExplicitNonDashboard } = parseRouteFromHash();
        if (
          !isExplicitNonDashboard &&
          sorted.length === 0 &&
          !loadedPrefs.hasCompletedOnboarding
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

  // ==================== 评估记录操作 ====================

  const latestAssessment = useMemo(
    () => assessments[0] ?? null,
    [assessments],
  );
  const previousAssessment = useMemo(
    () => assessments[1] ?? null,
    [assessments],
  );

  const saveAssessment = useCallback(
    async (record: AssessmentRecord): Promise<void> => {
      await db.saveAssessment(record);
      setAssessments((prev) => {
        const filtered = prev.filter((item) => item.id !== record.id);
        return sortAssessmentsDesc([record, ...filtered]);
      });
      if (record.microFocusIds && record.microFocusIds.length > 0) {
        const cleanFocus = sanitizeMicroFocusIds(record.microFocusIds);
        await db.saveActiveMicroFocusIds(cleanFocus);
        setActiveMicroFocusIdsState(cleanFocus);
      }
    },
    [],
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
      setAssessments((prev) =>
        prev.map((item) => (item.id === assessmentId ? updated : item)),
      );
    },
    [],
  );

  const deleteAssessment = useCallback(
    async (assessmentId: string): Promise<void> => {
      await db.deleteAssessment(assessmentId);
      setAssessments((prev) => prev.filter((item) => item.id !== assessmentId));
    },
    [],
  );

  // ==================== 目标锚点设定操作 ====================

  const goalSettingsMap = useMemo(() => {
    const map = new Map<string, GoalSettingRecord>();
    for (const item of goalSettings) {
      map.set(item.abilityId, item);
    }
    return map;
  }, [goalSettings]);

  const getGoalDescriptions = useCallback(
    (abilityId: AbilityId): Record<GoalTier, string> => {
      const langDefaults =
        preferences.language === 'en'
          ? DEFAULT_GOAL_DESCRIPTIONS_EN[abilityId]
          : DEFAULT_GOAL_DESCRIPTIONS[abilityId];
      const zhDefaults = DEFAULT_GOAL_DESCRIPTIONS[abilityId];
      const customRecord = goalSettingsMap.get(abilityId);

      if (!customRecord) {
        return { ...langDefaults };
      }

      const tiers: readonly GoalTier[] = [3, 5, 7, 10];
      const merged: Record<GoalTier, string> = { ...langDefaults };

      for (const tier of tiers) {
        const customText = customRecord.scoreDescriptions[tier]?.trim();
        if (!customText) {
          continue;
        }
        // 若当前为英文界面且存储文本恰好是未改动的官方中文默认句，则展示官方英文翻译
        if (preferences.language === 'en' && customText === zhDefaults[tier]) {
          merged[tier] = DEFAULT_GOAL_DESCRIPTIONS_EN[abilityId][tier];
        } else {
          merged[tier] = customText;
        }
      }

      return merged;
    },
    [goalSettingsMap, preferences.language],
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
          ...(existing?.scoreDescriptions ?? DEFAULT_GOAL_DESCRIPTIONS[abilityId]),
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
      const defaultRecord: GoalSettingRecord = {
        abilityId,
        scoreDescriptions: { ...DEFAULT_GOAL_DESCRIPTIONS[abilityId] },
      };
      await db.saveGoalSetting(defaultRecord);
      setGoalSettings((prev) => {
        const rest = prev.filter((g) => g.abilityId !== abilityId);
        return [...rest, defaultRecord];
      });
    },
    [],
  );

  const resetAllGoalSettings = useCallback(async (): Promise<void> => {
    await db.resetGoalSettings();
    const defaults: GoalSettingRecord[] = ABILITIES.map((ability) => ({
      abilityId: ability.id,
      scoreDescriptions: { ...DEFAULT_GOAL_DESCRIPTIONS[ability.id] },
    }));
    setGoalSettings(defaults);
  }, []);

  // ==================== 玩家名片与微焦点操作 ====================

  const updatePlayerProfile = useCallback(
    async (profile: PlayerProfile): Promise<void> => {
      await db.savePlayerProfile(profile);
      setPlayerProfile(profile);
    },
    [],
  );

  const setActiveMicroFocusIds = useCallback(
    async (ids: AbilityId[]): Promise<void> => {
      const sanitized = sanitizeMicroFocusIds(ids);
      await db.saveActiveMicroFocusIds(sanitized);
      setActiveMicroFocusIdsState(sanitized);
    },
    [],
  );

  const toggleMicroFocusId = useCallback(
    async (id: AbilityId): Promise<void> => {
      const exists = activeMicroFocusIds.includes(id);
      const nextIds = exists
        ? activeMicroFocusIds.filter((item) => item !== id)
        : [...activeMicroFocusIds, id].slice(-3);
      await db.saveActiveMicroFocusIds(nextIds);
      setActiveMicroFocusIdsState(nextIds);
    },
    [activeMicroFocusIds],
  );

  // ==================== 外观偏好、主题与语言操作 ====================

  const updatePreferences = useCallback(
    async (patch: Partial<AppPreferences>): Promise<void> => {
      await db.savePreferences(patch);
      setPreferences((prev) => ({ ...prev, ...patch }));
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
      updateAssessmentVerdict,
      deleteAssessment,

      goalSettings,
      getGoalDescriptions,
      updateGoalSetting,
      resetSingleGoalSetting,
      resetAllGoalSettings,

      playerProfile,
      updatePlayerProfile,
      activeMicroFocusIds,
      setActiveMicroFocusIds,
      toggleMicroFocusId,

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
      activeRoute,
      aiSettings,
      allRadarThemes,
      assessInitMode,
      assessments,
      clearAllData,
      completeOnboarding,
      currentRadarTheme,
      customThemes,
      deleteAssessment,
      deleteCustomRadarTheme,
      dismissRecalibrationPrompt,
      exportBackupJson,
      getGoalDescriptions,
      goalSettings,
      importBackupJson,
      isReady,
      latestAssessment,
      navigate,
      openAssessStudio,
      openShareStudio,
      playerProfile,
      preferences,
      previousAssessment,
      reloadAllData,
      resetAllGoalSettings,
      resetSingleGoalSetting,
      resolvedTheme,
      saveAssessment,
      saveCustomRadarTheme,
      selectRadarTheme,
      setActiveMicroFocusIds,
      sharePreselect,
      toggleLanguage,
      toggleMicroFocusId,
      toggleTheme,
      updateAiSettings,
      updateAssessmentVerdict,
      updateGoalSetting,
      updatePlayerProfile,
      updatePreferences,
    ],
  );

  return (
    <AppContext.Provider value={contextValue}>{children}</AppContext.Provider>
  );
}

/**
 * 读取全局应用状态中心的自定义 Hook
 */
export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp 必须在 <AppProvider> 内部调用');
  }
  return ctx;
}
