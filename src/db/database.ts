import type {
  AiReportRecord,
  AiUserSettings,
  AppPreferences,
  AssessmentRecord,
  BackupPayloadV2,
  FieldPulseNote,
  GoalSettingRecord,
  HorizonChapter,
  MicroPact,
  PlayerProfile,
  RadarThemeConfig,
} from '../types/domain';
import { ABILITIES, DEFAULT_GOAL_DESCRIPTIONS } from '../constants/abilities';
import { DEFAULT_AI_USER_SETTINGS } from '../constants/aiProviders';

/**
 * 默认应用偏好配置
 */
export const DEFAULT_PREFERENCES: AppPreferences = {
  themeMode: 'system',
  language: 'zh',
  radarThemeId: 'preset_1',
  radarStyle: 'stepped',
  hasCompletedOnboarding: false,
  defaultScoreScale: 'classic-10',
};

/**
 * 默认空白玩家名片
 */
export const DEFAULT_PLAYER_PROFILE: PlayerProfile = {
  nickname: '',
  jerseyNumber: '',
  role: '',
  teamName: '',
};

/**
 * KV 键名常量
 */
export const KV_KEYS = {
  PLAYER_PROFILE: 'player_profile',
  PREFERENCES: 'app_preferences',
  AI_USER_SETTINGS: 'ai_user_settings',
  ACTIVE_MICRO_FOCUS: 'active_micro_focus_ids',
  CHAPTERS: 'horizon_chapters',
  ACTIVE_MICRO_PACTS: 'active_micro_pacts',
  FIELD_PULSES: 'field_pulse_notes',
  TEAM_CAPSULES: 'team_capsules_sandbox',
} as const;

/**
 * 默认初始理想篇章
 */
export const DEFAULT_INITIAL_CHAPTER: HorizonChapter = {
  id: 'chapter_1',
  chapterNumber: 1,
  title: '第一篇章 · 初心校准',
  archetypeId: 'club_contender',
  createdAt: '2026-01-01T00:00:00.000Z',
};

/**
 * KV 表通用条目
 */
export interface KvEntry<T = unknown> {
  key: string;
  value: T;
}

/**
 * 批量解码 KV 表后的强类型配置集合
 */
interface DecodedKvSnapshot {
  playerProfile: PlayerProfile;
  preferences: AppPreferences;
  aiSettings: AiUserSettings;
  activeMicroFocusIds: string[];
  chapters: HorizonChapter[];
  activeMicroPacts: MicroPact[];
  fieldPulses: FieldPulseNote[];
  teamCapsuleCodes: string[];
}

/**
 * 首屏单事务启动快照数据结构
 */
export interface BootstrapSnapshot extends DecodedKvSnapshot {
  assessments: AssessmentRecord[];
  goalSettings: GoalSettingRecord[];
  customThemes: RadarThemeConfig[];
}

/** 五张核心对象仓库名称常量（与历史 Dexie v1 Schema 100% 二进制兼容） */
const STORES = {
  ASSESSMENTS: 'assessments',
  GOAL_SETTINGS: 'goalSettings',
  CUSTOM_THEMES: 'customThemes',
  AI_REPORTS: 'aiReports',
  KV: 'kv',
} as const;

const ALL_STORE_NAMES: readonly string[] = [
  STORES.ASSESSMENTS,
  STORES.GOAL_SETTINGS,
  STORES.CUSTOM_THEMES,
  STORES.AI_REPORTS,
  STORES.KV,
];

/**
 * 将一次性读取的 KV 数组解码为与各单独 Getter 语义完全一致的强类型集合
 */
function decodeKvEntries(entries: readonly KvEntry[]): DecodedKvSnapshot {
  const kvMap = new Map<string, unknown>();
  for (const entry of entries) {
    if (entry && entry.value !== undefined) {
      kvMap.set(entry.key, entry.value);
    }
  }

  const rawProfile = kvMap.get(KV_KEYS.PLAYER_PROFILE) as
    | PlayerProfile
    | undefined;
  const rawPrefs = kvMap.get(KV_KEYS.PREFERENCES) as
    | Partial<AppPreferences>
    | undefined;
  const rawAiSettings = kvMap.get(KV_KEYS.AI_USER_SETTINGS) as
    | AiUserSettings
    | undefined;
  const rawMicroFocus = kvMap.get(KV_KEYS.ACTIVE_MICRO_FOCUS);
  const rawChapters = kvMap.get(KV_KEYS.CHAPTERS) as
    | HorizonChapter[]
    | undefined;
  const rawMicroPacts = kvMap.get(KV_KEYS.ACTIVE_MICRO_PACTS);
  const rawFieldPulses = kvMap.get(KV_KEYS.FIELD_PULSES);
  const rawTeamCapsules = kvMap.get(KV_KEYS.TEAM_CAPSULES);

  return {
    playerProfile: rawProfile
      ? { ...DEFAULT_PLAYER_PROFILE, ...rawProfile }
      : DEFAULT_PLAYER_PROFILE,
    preferences: rawPrefs
      ? { ...DEFAULT_PREFERENCES, ...rawPrefs }
      : DEFAULT_PREFERENCES,
    aiSettings: rawAiSettings
      ? { ...DEFAULT_AI_USER_SETTINGS, ...rawAiSettings }
      : DEFAULT_AI_USER_SETTINGS,
    activeMicroFocusIds: Array.isArray(rawMicroFocus)
      ? (rawMicroFocus as string[])
      : [],
    chapters:
      Array.isArray(rawChapters) && rawChapters.length > 0
        ? rawChapters
        : [DEFAULT_INITIAL_CHAPTER],
    activeMicroPacts: Array.isArray(rawMicroPacts)
      ? (rawMicroPacts as MicroPact[])
      : [],
    fieldPulses: Array.isArray(rawFieldPulses)
      ? (rawFieldPulses as FieldPulseNote[])
      : [],
    teamCapsuleCodes: Array.isArray(rawTeamCapsules)
      ? (rawTeamCapsules as string[])
      : [],
  };
}

/** 将原生 IDBRequest 包装为标准 Promise */
function requestToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error('IndexedDB 请求执行失败'));
  });
}

/** 确保指定对象仓库及其索引完整就位（幂等升级，兼容已有数据库结构） */
function ensureDatabaseSchema(
  idb: IDBDatabase,
  upgradeTx: IDBTransaction | null,
): void {
  const ensureStore = (
    name: string,
    keyPath: string,
    indexes: readonly string[] = [],
  ): void => {
    let store: IDBObjectStore;
    if (!idb.objectStoreNames.contains(name)) {
      store = idb.createObjectStore(name, { keyPath });
    } else if (upgradeTx) {
      store = upgradeTx.objectStore(name);
    } else {
      return;
    }

    for (const indexName of indexes) {
      if (!store.indexNames.contains(indexName)) {
        store.createIndex(indexName, indexName, {
          unique: false,
          multiEntry: false,
        });
      }
    }
  };

  ensureStore(STORES.ASSESSMENTS, 'id', ['createdAt', 'type']);
  ensureStore(STORES.GOAL_SETTINGS, 'abilityId');
  ensureStore(STORES.CUSTOM_THEMES, 'id');
  ensureStore(STORES.AI_REPORTS, 'id', [
    'assessmentId',
    'inputHash',
    'createdAt',
  ]);
  ensureStore(STORES.KV, 'key');
}

/**
 * Ultimate Wheel 零第三方依赖原生强类型 IndexedDB 引擎
 * 100% 二进制兼容原生的 UltimateWheelDB (v1) 及旧版 Dexie 创建的本地库（含内部版本号 v10 自适应打开）
 */
export class UltimateWheelDatabase {
  private readonly dbName: string;
  private dbInstance: IDBDatabase | null = null;
  private openPromise: Promise<IDBDatabase> | null = null;

  constructor(dbName = 'UltimateWheelDB') {
    this.dbName = dbName;
  }

  /**
   * 获取或复用底层 IDBDatabase 连接（妥善处理并发打开、版本升级及旧版 Dexie v10 版本号回退）
   */
  private openConnection(): Promise<IDBDatabase> {
    if (this.dbInstance) {
      return Promise.resolve(this.dbInstance);
    }
    if (this.openPromise) {
      return this.openPromise;
    }

    const attemptOpen = (explicitVersion?: number): Promise<IDBDatabase> =>
      new Promise<IDBDatabase>((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new Error('当前运行环境不支持 IndexedDB'));
          return;
        }

        const req =
          explicitVersion !== undefined
            ? indexedDB.open(this.dbName, explicitVersion)
            : indexedDB.open(this.dbName);

        req.onupgradeneeded = () => {
          ensureDatabaseSchema(req.result, req.transaction);
        };

        req.onsuccess = () => {
          const connection = req.result;
          connection.onversionchange = () => {
            connection.close();
            if (this.dbInstance === connection) {
              this.dbInstance = null;
              this.openPromise = null;
            }
          };
          connection.onclose = () => {
            if (this.dbInstance === connection) {
              this.dbInstance = null;
              this.openPromise = null;
            }
          };
          this.dbInstance = connection;
          resolve(connection);
        };

        req.onerror = () => {
          const err = req.error;
          // 兼容历史 Dexie v4 在浏览器中以内部版本号 10 创建的同构数据库
          if (explicitVersion !== undefined && err?.name === 'VersionError') {
            attemptOpen(undefined).then(resolve, reject);
            return;
          }
          reject(err ?? new Error(`无法打开本地数据库 ${this.dbName}`));
        };

        req.onblocked = () => {
          reject(new Error(`本地数据库 ${this.dbName} 连接被阻塞`));
        };
      });

    this.openPromise = attemptOpen(1).catch((err: unknown) => {
      this.openPromise = null;
      throw err;
    });

    return this.openPromise;
  }

  /**
   * 在单个原生 IDBTransaction 中同步编排请求，并在事务完全提交后返回结果
   */
  private async runTransaction<T>(
    storeNames: string | readonly string[],
    mode: IDBTransactionMode,
    executor: (tx: IDBTransaction) => Promise<T> | T,
  ): Promise<T> {
    const idb = await this.openConnection();
    return new Promise<T>((resolve, reject) => {
      const tx = idb.transaction(
        storeNames as string | string[],
        mode,
      );
      let settledResult: T;
      let hasResult = false;
      let txCompleted = false;
      let rejected = false;

      const tryResolve = (): void => {
        if (!rejected && txCompleted && hasResult) {
          resolve(settledResult);
        }
      };

      const fail = (err: unknown): void => {
        if (!rejected) {
          rejected = true;
          reject(
            err instanceof Error ? err : new Error(String(err ?? '事务失败')),
          );
        }
      };

      tx.oncomplete = () => {
        txCompleted = true;
        tryResolve();
      };
      tx.onerror = () =>
        fail(tx.error ?? new Error('IndexedDB 事务执行出错'));
      tx.onabort = () =>
        fail(tx.error ?? new Error('IndexedDB 事务被中止'));

      try {
        Promise.resolve(executor(tx)).then(
          (res) => {
            settledResult = res;
            hasResult = true;
            tryResolve();
          },
          (err) => {
            try {
              tx.abort();
            } catch {
              /* 事务已结束时忽略 abort 异常 */
            }
            fail(err);
          },
        );
      } catch (syncErr) {
        try {
          tx.abort();
        } catch {
          /* 事务已结束时忽略 abort 异常 */
        }
        fail(syncErr);
      }
    });
  }

  /**
   * 主动关闭当前数据库连接
   */
  close(): void {
    if (this.dbInstance) {
      this.dbInstance.close();
      this.dbInstance = null;
    }
    this.openPromise = null;
  }

  /**
   * 关闭连接并彻底删除整个本地 IndexedDB 数据库（供测试清理或全量物理重置使用）
   */
  async delete(): Promise<void> {
    if (this.openPromise) {
      try {
        const conn = await this.openPromise;
        conn.close();
      } catch {
        /* 忽略关闭前连接失败 */
      }
    }
    this.close();
    if (typeof indexedDB === 'undefined') {
      return;
    }
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(this.dbName);
      req.onsuccess = () => resolve();
      req.onerror = () =>
        reject(req.error ?? new Error(`删除数据库 ${this.dbName} 失败`));
      req.onblocked = () => resolve();
    });
  }

  // ==================== 评估记录操作 ====================

  async getAssessment(id: string): Promise<AssessmentRecord | undefined> {
    return this.runTransaction(STORES.ASSESSMENTS, 'readonly', (tx) =>
      requestToPromise<AssessmentRecord | undefined>(
        tx.objectStore(STORES.ASSESSMENTS).get(id),
      ),
    );
  }

  async getAllAssessments(): Promise<AssessmentRecord[]> {
    return this.runTransaction(STORES.ASSESSMENTS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.ASSESSMENTS);
      if (store.indexNames.contains('createdAt')) {
        const asc = await requestToPromise<AssessmentRecord[]>(
          store.index('createdAt').getAll(),
        );
        return asc.reverse();
      }
      const all = await requestToPromise<AssessmentRecord[]>(store.getAll());
      return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    });
  }

  async saveAssessment(record: AssessmentRecord): Promise<string> {
    await this.runTransaction(STORES.ASSESSMENTS, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.ASSESSMENTS).put(record)),
    );
    return record.id;
  }

  /**
   * 单次读写双表事务级联删除评估记录及其关联的所有 AI 教练报告
   */
  async deleteAssessment(id: string): Promise<void> {
    await this.runTransaction(
      [STORES.ASSESSMENTS, STORES.AI_REPORTS],
      'readwrite',
      (tx) =>
        new Promise<void>((resolve, reject) => {
          const assessStore = tx.objectStore(STORES.ASSESSMENTS);
          const reportStore = tx.objectStore(STORES.AI_REPORTS);

          assessStore.delete(id);

          if (reportStore.indexNames.contains('assessmentId')) {
            const keysReq = reportStore
              .index('assessmentId')
              .getAllKeys(IDBKeyRange.only(id));
            keysReq.onsuccess = () => {
              for (const reportKey of keysReq.result) {
                reportStore.delete(reportKey);
              }
              resolve();
            };
            keysReq.onerror = () =>
              reject(keysReq.error ?? new Error('查询关联 AI 报告主键失败'));
          } else {
            const allReq = reportStore.getAll();
            allReq.onsuccess = () => {
              for (const item of allReq.result as AiReportRecord[]) {
                if (item.assessmentId === id) {
                  reportStore.delete(item.id);
                }
              }
              resolve();
            };
            allReq.onerror = () =>
              reject(allReq.error ?? new Error('扫描关联 AI 报告失败'));
          }
        }),
    );
  }

  // ==================== 目标锚点设定操作 ====================

  async getAllGoalSettings(): Promise<GoalSettingRecord[]> {
    return this.runTransaction(STORES.GOAL_SETTINGS, 'readonly', (tx) =>
      requestToPromise<GoalSettingRecord[]>(
        tx.objectStore(STORES.GOAL_SETTINGS).getAll(),
      ),
    );
  }

  async getGoalSetting(
    abilityId: string,
  ): Promise<GoalSettingRecord | undefined> {
    return this.runTransaction(STORES.GOAL_SETTINGS, 'readonly', (tx) =>
      requestToPromise<GoalSettingRecord | undefined>(
        tx.objectStore(STORES.GOAL_SETTINGS).get(abilityId),
      ),
    );
  }

  async saveGoalSetting(record: GoalSettingRecord): Promise<string> {
    await this.runTransaction(STORES.GOAL_SETTINGS, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.GOAL_SETTINGS).put(record)),
    );
    return record.abilityId;
  }

  async saveAllGoalSettings(records: GoalSettingRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }
    await this.runTransaction(STORES.GOAL_SETTINGS, 'readwrite', (tx) => {
      const store = tx.objectStore(STORES.GOAL_SETTINGS);
      for (const rec of records) {
        store.put(rec);
      }
    });
  }

  /**
   * 将 12 项能力的目标设定重置为官方 48 条默认标准
   */
  async resetGoalSettings(): Promise<void> {
    const defaults: GoalSettingRecord[] = ABILITIES.map((ability) => ({
      abilityId: ability.id,
      scoreDescriptions: { ...DEFAULT_GOAL_DESCRIPTIONS[ability.id] },
    }));
    await this.runTransaction(STORES.GOAL_SETTINGS, 'readwrite', (tx) => {
      const store = tx.objectStore(STORES.GOAL_SETTINGS);
      store.clear();
      for (const rec of defaults) {
        store.put(rec);
      }
    });
  }

  // ==================== 自定义主题操作 ====================

  async getAllCustomThemes(): Promise<RadarThemeConfig[]> {
    return this.runTransaction(STORES.CUSTOM_THEMES, 'readonly', (tx) =>
      requestToPromise<RadarThemeConfig[]>(
        tx.objectStore(STORES.CUSTOM_THEMES).getAll(),
      ),
    );
  }

  async saveCustomTheme(theme: RadarThemeConfig): Promise<string> {
    await this.runTransaction(STORES.CUSTOM_THEMES, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.CUSTOM_THEMES).put(theme)),
    );
    return theme.id;
  }

  async deleteCustomTheme(id: string): Promise<void> {
    await this.runTransaction(STORES.CUSTOM_THEMES, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.CUSTOM_THEMES).delete(id)),
    );
  }

  // ==================== AI 报告记录操作 ====================

  async getAiReport(id: string): Promise<AiReportRecord | undefined> {
    return this.runTransaction(STORES.AI_REPORTS, 'readonly', (tx) =>
      requestToPromise<AiReportRecord | undefined>(
        tx.objectStore(STORES.AI_REPORTS).get(id),
      ),
    );
  }

  async getAiReportByHash(
    inputHash: string,
  ): Promise<AiReportRecord | undefined> {
    if (!inputHash) {
      return undefined;
    }
    return this.runTransaction(STORES.AI_REPORTS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.AI_REPORTS);
      if (store.indexNames.contains('inputHash')) {
        return requestToPromise<AiReportRecord | undefined>(
          store.index('inputHash').get(IDBKeyRange.only(inputHash)),
        );
      }
      const all = await requestToPromise<AiReportRecord[]>(store.getAll());
      return all.find((item) => item.inputHash === inputHash);
    });
  }

  async getAiReportsByAssessmentId(
    assessmentId: string,
  ): Promise<AiReportRecord[]> {
    return this.runTransaction(STORES.AI_REPORTS, 'readonly', async (tx) => {
      const store = tx.objectStore(STORES.AI_REPORTS);
      if (store.indexNames.contains('assessmentId')) {
        return requestToPromise<AiReportRecord[]>(
          store.index('assessmentId').getAll(IDBKeyRange.only(assessmentId)),
        );
      }
      const all = await requestToPromise<AiReportRecord[]>(store.getAll());
      return all.filter((item) => item.assessmentId === assessmentId);
    });
  }

  async saveAiReport(report: AiReportRecord): Promise<string> {
    await this.runTransaction(STORES.AI_REPORTS, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.AI_REPORTS).put(report)),
    );
    return report.id;
  }

  async deleteAiReport(id: string): Promise<void> {
    await this.runTransaction(STORES.AI_REPORTS, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.AI_REPORTS).delete(id)),
    );
  }

  // ==================== KV 键值与应用状态操作 ====================

  async getKv<T>(key: string, defaultValue?: T): Promise<T | undefined> {
    const entry = await this.runTransaction(STORES.KV, 'readonly', (tx) =>
      requestToPromise<KvEntry<T> | undefined>(
        tx.objectStore(STORES.KV).get(key),
      ),
    );
    if (entry && entry.value !== undefined) {
      return entry.value;
    }
    return defaultValue;
  }

  async setKv<T>(key: string, value: T): Promise<void> {
    await this.runTransaction(STORES.KV, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.KV).put({ key, value })),
    );
  }

  async deleteKv(key: string): Promise<void> {
    await this.runTransaction(STORES.KV, 'readwrite', (tx) =>
      requestToPromise(tx.objectStore(STORES.KV).delete(key)),
    );
  }

  async getPlayerProfile(): Promise<PlayerProfile> {
    const profile = await this.getKv<PlayerProfile>(KV_KEYS.PLAYER_PROFILE);
    return profile
      ? { ...DEFAULT_PLAYER_PROFILE, ...profile }
      : DEFAULT_PLAYER_PROFILE;
  }

  async savePlayerProfile(profile: PlayerProfile): Promise<void> {
    await this.setKv(KV_KEYS.PLAYER_PROFILE, profile);
  }

  async getPreferences(): Promise<AppPreferences> {
    const prefs = await this.getKv<Partial<AppPreferences>>(
      KV_KEYS.PREFERENCES,
    );
    return prefs ? { ...DEFAULT_PREFERENCES, ...prefs } : DEFAULT_PREFERENCES;
  }

  async savePreferences(prefs: Partial<AppPreferences>): Promise<void> {
    await this.runTransaction(
      STORES.KV,
      'readwrite',
      (tx) =>
        new Promise<void>((resolve, reject) => {
          const kvStore = tx.objectStore(STORES.KV);
          const getReq = kvStore.get(KV_KEYS.PREFERENCES);
          getReq.onsuccess = () => {
            const existing = (
              getReq.result as KvEntry<Partial<AppPreferences>> | undefined
            )?.value;
            const merged: AppPreferences = {
              ...DEFAULT_PREFERENCES,
              ...(existing ?? {}),
              ...prefs,
            };
            kvStore.put({ key: KV_KEYS.PREFERENCES, value: merged });
            resolve();
          };
          getReq.onerror = () =>
            reject(getReq.error ?? new Error('读取偏好配置失败'));
        }),
    );
  }

  async getAiUserSettings(): Promise<AiUserSettings> {
    const settings = await this.getKv<AiUserSettings>(KV_KEYS.AI_USER_SETTINGS);
    return settings
      ? { ...DEFAULT_AI_USER_SETTINGS, ...settings }
      : DEFAULT_AI_USER_SETTINGS;
  }

  async saveAiUserSettings(settings: AiUserSettings): Promise<void> {
    await this.setKv(KV_KEYS.AI_USER_SETTINGS, settings);
  }

  async getActiveMicroFocusIds(): Promise<string[]> {
    const ids = await this.getKv<string[]>(KV_KEYS.ACTIVE_MICRO_FOCUS);
    return Array.isArray(ids) ? ids : [];
  }

  async saveActiveMicroFocusIds(ids: string[]): Promise<void> {
    await this.setKv(KV_KEYS.ACTIVE_MICRO_FOCUS, ids);
  }

  async getChapters(): Promise<HorizonChapter[]> {
    const chapters = await this.getKv<HorizonChapter[]>(KV_KEYS.CHAPTERS);
    return chapters && chapters.length > 0
      ? chapters
      : [DEFAULT_INITIAL_CHAPTER];
  }

  async saveChapters(chapters: HorizonChapter[]): Promise<void> {
    await this.setKv(KV_KEYS.CHAPTERS, chapters);
  }

  async getActiveMicroPacts(): Promise<MicroPact[]> {
    const pacts = await this.getKv<MicroPact[]>(KV_KEYS.ACTIVE_MICRO_PACTS);
    return Array.isArray(pacts) ? pacts : [];
  }

  async saveActiveMicroPacts(pacts: MicroPact[]): Promise<void> {
    await this.setKv(KV_KEYS.ACTIVE_MICRO_PACTS, pacts);
  }

  async getFieldPulses(): Promise<FieldPulseNote[]> {
    const pulses = await this.getKv<FieldPulseNote[]>(KV_KEYS.FIELD_PULSES);
    return Array.isArray(pulses) ? pulses : [];
  }

  async saveFieldPulses(pulses: FieldPulseNote[]): Promise<void> {
    await this.setKv(KV_KEYS.FIELD_PULSES, pulses);
  }

  async getTeamCapsules(): Promise<string[]> {
    const capsules = await this.getKv<string[]>(KV_KEYS.TEAM_CAPSULES);
    return Array.isArray(capsules) ? capsules : [];
  }

  async saveTeamCapsules(codes: string[]): Promise<void> {
    await this.setKv(KV_KEYS.TEAM_CAPSULES, codes);
  }

  // ==================== 原子级启动快照、导入导出与清理 ====================

  /**
   * 使用单次只读多表事务原子拉取首屏所需的全部数据，将 11 次并发事务收敛为 1 次
   */
  async loadBootstrapSnapshot(): Promise<BootstrapSnapshot> {
    return this.runTransaction(
      [
        STORES.ASSESSMENTS,
        STORES.GOAL_SETTINGS,
        STORES.CUSTOM_THEMES,
        STORES.KV,
      ],
      'readonly',
      async (tx) => {
        const assessStore = tx.objectStore(STORES.ASSESSMENTS);
        const assessPromise = assessStore.indexNames.contains('createdAt')
          ? requestToPromise<AssessmentRecord[]>(
              assessStore.index('createdAt').getAll(),
            ).then((asc) => asc.reverse())
          : requestToPromise<AssessmentRecord[]>(assessStore.getAll()).then(
              (all) => all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
            );

        const [assessments, goalSettings, customThemes, kvEntries] =
          await Promise.all([
            assessPromise,
            requestToPromise<GoalSettingRecord[]>(
              tx.objectStore(STORES.GOAL_SETTINGS).getAll(),
            ),
            requestToPromise<RadarThemeConfig[]>(
              tx.objectStore(STORES.CUSTOM_THEMES).getAll(),
            ),
            requestToPromise<KvEntry[]>(tx.objectStore(STORES.KV).getAll()),
          ]);

        const kvData = decodeKvEntries(kvEntries);

        return {
          assessments,
          goalSettings,
          customThemes,
          ...kvData,
        };
      },
    );
  }

  /**
   * 单次读写多表事务原子导入备份载荷（全程无跨微任务空闲断层，保障原生 IDB 事务不提前自动提交）
   * @param payload 已经规范化为 v2 的备份载荷
   * @param mode 'replace' 清空本地覆盖导入，'merge' 增量合并导入
   */
  async importBackupPayload(
    payload: BackupPayloadV2,
    mode: 'merge' | 'replace' = 'replace',
  ): Promise<void> {
    await this.runTransaction(
      ALL_STORE_NAMES,
      'readwrite',
      (tx) =>
        new Promise<void>((resolve, reject) => {
          const assessStore = tx.objectStore(STORES.ASSESSMENTS);
          const goalStore = tx.objectStore(STORES.GOAL_SETTINGS);
          const themeStore = tx.objectStore(STORES.CUSTOM_THEMES);
          const reportStore = tx.objectStore(STORES.AI_REPORTS);
          const kvStore = tx.objectStore(STORES.KV);

          if (mode === 'replace') {
            assessStore.clear();
            goalStore.clear();
            themeStore.clear();
            reportStore.clear();
            kvStore.clear();
          }

          for (const rec of payload.assessments) {
            assessStore.put(rec);
          }
          for (const goal of payload.goalSettings) {
            goalStore.put(goal);
          }
          for (const theme of payload.customThemes) {
            themeStore.put(theme);
          }
          for (const report of payload.aiReports) {
            reportStore.put(report);
          }

          if (payload.playerProfile) {
            kvStore.put({
              key: KV_KEYS.PLAYER_PROFILE,
              value: payload.playerProfile,
            });
          }
          if (payload.activeMicroFocusIds) {
            kvStore.put({
              key: KV_KEYS.ACTIVE_MICRO_FOCUS,
              value: payload.activeMicroFocusIds,
            });
          }
          if (payload.chapters) {
            kvStore.put({ key: KV_KEYS.CHAPTERS, value: payload.chapters });
          }
          if (payload.activeMicroPacts) {
            kvStore.put({
              key: KV_KEYS.ACTIVE_MICRO_PACTS,
              value: payload.activeMicroPacts,
            });
          }
          if (payload.fieldPulses) {
            kvStore.put({
              key: KV_KEYS.FIELD_PULSES,
              value: payload.fieldPulses,
            });
          }
          if (payload.teamCapsules) {
            kvStore.put({
              key: KV_KEYS.TEAM_CAPSULES,
              value: payload.teamCapsules,
            });
          }

          if (payload.preferences) {
            if (mode === 'merge') {
              const prefReq = kvStore.get(KV_KEYS.PREFERENCES);
              prefReq.onsuccess = () => {
                const existing = (
                  prefReq.result as KvEntry<Partial<AppPreferences>> | undefined
                )?.value;
                kvStore.put({
                  key: KV_KEYS.PREFERENCES,
                  value: {
                    ...DEFAULT_PREFERENCES,
                    ...(existing ?? {}),
                    ...payload.preferences,
                  },
                });
                resolve();
              };
              prefReq.onerror = () =>
                reject(prefReq.error ?? new Error('合并读取偏好配置失败'));
              return;
            }

            kvStore.put({
              key: KV_KEYS.PREFERENCES,
              value: { ...DEFAULT_PREFERENCES, ...payload.preferences },
            });
          }

          resolve();
        }),
    );
  }

  /**
   * 使用单次只读多表事务提取当前数据库全部本地数据并组装为标准的 version: 2 备份载荷
   */
  async buildExportPayload(): Promise<BackupPayloadV2> {
    return this.runTransaction(ALL_STORE_NAMES, 'readonly', async (tx) => {
      const assessStore = tx.objectStore(STORES.ASSESSMENTS);
      const assessPromise = assessStore.indexNames.contains('createdAt')
        ? requestToPromise<AssessmentRecord[]>(
            assessStore.index('createdAt').getAll(),
          ).then((asc) => asc.reverse())
        : requestToPromise<AssessmentRecord[]>(assessStore.getAll()).then(
            (all) => all.sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
          );

      const [assessments, goalSettings, customThemes, aiReports, kvEntries] =
        await Promise.all([
          assessPromise,
          requestToPromise<GoalSettingRecord[]>(
            tx.objectStore(STORES.GOAL_SETTINGS).getAll(),
          ),
          requestToPromise<RadarThemeConfig[]>(
            tx.objectStore(STORES.CUSTOM_THEMES).getAll(),
          ),
          requestToPromise<AiReportRecord[]>(
            tx.objectStore(STORES.AI_REPORTS).getAll(),
          ),
          requestToPromise<KvEntry[]>(tx.objectStore(STORES.KV).getAll()),
        ]);

      const kvData = decodeKvEntries(kvEntries);

      return {
        version: 2,
        exportDate: new Date().toISOString(),
        assessments,
        goalSettings,
        customThemes,
        aiReports,
        playerProfile: kvData.playerProfile,
        activeMicroFocusIds: kvData.activeMicroFocusIds,
        preferences: kvData.preferences,
        chapters: kvData.chapters,
        activeMicroPacts: kvData.activeMicroPacts,
        fieldPulses: kvData.fieldPulses,
        teamCapsules: kvData.teamCapsuleCodes,
      };
    });
  }

  /**
   * 单次读写多表事务彻底清空所有本地数据表
   */
  async clearAllLocalData(): Promise<void> {
    await this.runTransaction(ALL_STORE_NAMES, 'readwrite', (tx) => {
      for (const storeName of ALL_STORE_NAMES) {
        tx.objectStore(storeName).clear();
      }
    });
  }
}

/**
 * 全局默认单例数据库实例
 */
export const db = new UltimateWheelDatabase();
