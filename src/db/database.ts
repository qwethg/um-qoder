import Dexie, { type Table } from 'dexie';
import type {
  AiReportRecord,
  AiUserSettings,
  AppPreferences,
  AssessmentRecord,
  BackupPayloadV2,
  GoalSettingRecord,
  PlayerProfile,
  RadarThemeConfig,
  HorizonChapter,
  MicroPact,
  FieldPulseNote,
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

export const DEFAULT_INITIAL_CHAPTER: HorizonChapter = { id: 'chapter_1', chapterNumber: 1, title: '第一篇章 · 初心校准', archetypeId: 'club_contender', createdAt: '2026-01-01T00:00:00.000Z' };

/**
 * KV 表通用条目
 */
export interface KvEntry<T = unknown> {
  key: string;
  value: T;
}

/**
 * Ultimate Wheel 核心本地数据库（基于 Dexie IndexedDB，纯本地离线运行）
 */
export class UltimateWheelDatabase extends Dexie {
  assessments!: Table<AssessmentRecord, string>;
  goalSettings!: Table<GoalSettingRecord, string>;
  customThemes!: Table<RadarThemeConfig, string>;
  aiReports!: Table<AiReportRecord, string>;
  kv!: Table<KvEntry, string>;

  constructor() {
    super('UltimateWheelDB');
    this.version(1).stores({
      assessments: 'id, createdAt, type',
      goalSettings: 'abilityId',
      customThemes: 'id',
      aiReports: 'id, assessmentId, inputHash, createdAt',
      kv: 'key',
    });
  }

  // ==================== 评估记录操作 ====================

  async getAssessment(id: string): Promise<AssessmentRecord | undefined> {
    return this.assessments.get(id);
  }

  async getAllAssessments(): Promise<AssessmentRecord[]> {
    return this.assessments.orderBy('createdAt').reverse().toArray();
  }

  async saveAssessment(record: AssessmentRecord): Promise<string> {
    await this.assessments.put(record);
    return record.id;
  }

  async deleteAssessment(id: string): Promise<void> {
    await this.transaction('rw', [this.assessments, this.aiReports], async () => {
      await this.assessments.delete(id);
      await this.aiReports.where('assessmentId').equals(id).delete();
    });
  }

  // ==================== 目标锚点设定操作 ====================

  async getAllGoalSettings(): Promise<GoalSettingRecord[]> {
    return this.goalSettings.toArray();
  }

  async getGoalSetting(abilityId: string): Promise<GoalSettingRecord | undefined> {
    return this.goalSettings.get(abilityId);
  }

  async saveGoalSetting(record: GoalSettingRecord): Promise<string> {
    await this.goalSettings.put(record);
    return record.abilityId;
  }

  async saveAllGoalSettings(records: GoalSettingRecord[]): Promise<void> {
    await this.goalSettings.bulkPut(records);
  }

  /**
   * 将 12 项能力的目标设定重置为官方 48 条默认标准
   */
  async resetGoalSettings(): Promise<void> {
    const defaults: GoalSettingRecord[] = ABILITIES.map((ability) => ({
      abilityId: ability.id,
      scoreDescriptions: { ...DEFAULT_GOAL_DESCRIPTIONS[ability.id] },
    }));
    await this.transaction('rw', this.goalSettings, async () => {
      await this.goalSettings.clear();
      await this.goalSettings.bulkPut(defaults);
    });
  }

  // ==================== 自定义主题操作 ====================

  async getAllCustomThemes(): Promise<RadarThemeConfig[]> {
    return this.customThemes.toArray();
  }

  async saveCustomTheme(theme: RadarThemeConfig): Promise<string> {
    await this.customThemes.put(theme);
    return theme.id;
  }

  async deleteCustomTheme(id: string): Promise<void> {
    await this.customThemes.delete(id);
  }

  // ==================== AI 报告记录操作 ====================

  async getAiReport(id: string): Promise<AiReportRecord | undefined> {
    return this.aiReports.get(id);
  }

  async getAiReportByHash(inputHash: string): Promise<AiReportRecord | undefined> {
    if (!inputHash) return undefined;
    return this.aiReports.where('inputHash').equals(inputHash).first();
  }

  async getAiReportsByAssessmentId(assessmentId: string): Promise<AiReportRecord[]> {
    return this.aiReports.where('assessmentId').equals(assessmentId).toArray();
  }

  async saveAiReport(report: AiReportRecord): Promise<string> {
    await this.aiReports.put(report);
    return report.id;
  }

  async deleteAiReport(id: string): Promise<void> {
    await this.aiReports.delete(id);
  }

  // ==================== KV 键值与应用状态操作 ====================

  async getKv<T>(key: string, defaultValue?: T): Promise<T | undefined> {
    const entry = await this.kv.get(key);
    if (entry && entry.value !== undefined) {
      return entry.value as T;
    }
    return defaultValue;
  }

  async setKv<T>(key: string, value: T): Promise<void> {
    await this.kv.put({ key, value });
  }

  async deleteKv(key: string): Promise<void> {
    await this.kv.delete(key);
  }

  async getPlayerProfile(): Promise<PlayerProfile> {
    const profile = await this.getKv<PlayerProfile>(KV_KEYS.PLAYER_PROFILE);
    return profile ? { ...DEFAULT_PLAYER_PROFILE, ...profile } : DEFAULT_PLAYER_PROFILE;
  }

  async savePlayerProfile(profile: PlayerProfile): Promise<void> {
    await this.setKv(KV_KEYS.PLAYER_PROFILE, profile);
  }

  async getPreferences(): Promise<AppPreferences> {
    const prefs = await this.getKv<Partial<AppPreferences>>(KV_KEYS.PREFERENCES);
    return prefs ? { ...DEFAULT_PREFERENCES, ...prefs } : DEFAULT_PREFERENCES;
  }

  async savePreferences(prefs: Partial<AppPreferences>): Promise<void> {
    const current = await this.getPreferences();
    await this.setKv(KV_KEYS.PREFERENCES, { ...current, ...prefs });
  }

  async getAiUserSettings(): Promise<AiUserSettings> {
    const settings = await this.getKv<AiUserSettings>(KV_KEYS.AI_USER_SETTINGS);
    return settings ? { ...DEFAULT_AI_USER_SETTINGS, ...settings } : DEFAULT_AI_USER_SETTINGS;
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
    return chapters && chapters.length > 0 ? chapters : [DEFAULT_INITIAL_CHAPTER];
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

  // ==================== 原子级导入导出与清理 ====================

  /**
   * 事务性导入备份载荷
   * @param payload 已经规范化为 v2 的备份载荷
   * @param mode 'replace' 清空本地覆盖导入，'merge' 增量合并导入
   */
  async importBackupPayload(
    payload: BackupPayloadV2,
    mode: 'merge' | 'replace' = 'replace',
  ): Promise<void> {
    await this.transaction(
      'rw',
      [this.assessments, this.goalSettings, this.customThemes, this.aiReports, this.kv],
      async () => {
        if (mode === 'replace') {
          await this.assessments.clear();
          await this.goalSettings.clear();
          await this.customThemes.clear();
          await this.aiReports.clear();
          await this.kv.clear();
        }

        if (payload.assessments.length > 0) {
          await this.assessments.bulkPut(payload.assessments);
        }
        if (payload.goalSettings.length > 0) {
          await this.goalSettings.bulkPut(payload.goalSettings);
        }
        if (payload.customThemes.length > 0) {
          await this.customThemes.bulkPut(payload.customThemes);
        }
        if (payload.aiReports.length > 0) {
          await this.aiReports.bulkPut(payload.aiReports);
        }

        if (payload.playerProfile) {
          await this.setKv(KV_KEYS.PLAYER_PROFILE, payload.playerProfile);
        }
        if (payload.activeMicroFocusIds) {
          await this.setKv(KV_KEYS.ACTIVE_MICRO_FOCUS, payload.activeMicroFocusIds);
        }
        if (payload.preferences) {
          const currentPrefs = mode === 'merge' ? await this.getPreferences() : DEFAULT_PREFERENCES;
          await this.setKv(KV_KEYS.PREFERENCES, { ...currentPrefs, ...payload.preferences });
        }
        if (payload.chapters) {
          await this.setKv(KV_KEYS.CHAPTERS, payload.chapters);
        }
        if (payload.activeMicroPacts) {
          await this.setKv(KV_KEYS.ACTIVE_MICRO_PACTS, payload.activeMicroPacts);
        }
        if (payload.fieldPulses) {
          await this.setKv(KV_KEYS.FIELD_PULSES, payload.fieldPulses);
        }
        if (payload.teamCapsules) {
          await this.setKv(KV_KEYS.TEAM_CAPSULES, payload.teamCapsules);
        }
      },
    );
  }

  /**
   * 提取当前数据库全部本地数据并组装为标准的 version: 2 备份载荷
   */
  async buildExportPayload(): Promise<BackupPayloadV2> {
    const assessments = await this.getAllAssessments();
    const goalSettings = await this.getAllGoalSettings();
    const customThemes = await this.getAllCustomThemes();
    const aiReports = await this.aiReports.toArray();
    const playerProfile = await this.getPlayerProfile();
    const activeMicroFocusIds = await this.getActiveMicroFocusIds();
    const preferences = await this.getPreferences();
    const chapters = await this.getChapters();
    const activeMicroPacts = await this.getActiveMicroPacts();
    const fieldPulses = await this.getFieldPulses();
    const teamCapsules = await this.getTeamCapsules();

    return {
      version: 2,
      exportDate: new Date().toISOString(),
      assessments,
      goalSettings,
      customThemes,
      aiReports,
      playerProfile,
      activeMicroFocusIds,
      preferences,
      chapters,
      activeMicroPacts,
      fieldPulses,
      teamCapsules,
    };
  }

  /**
   * 彻底清空所有本地数据表
   */
  async clearAllLocalData(): Promise<void> {
    await this.transaction(
      'rw',
      [this.assessments, this.goalSettings, this.customThemes, this.aiReports, this.kv],
      async () => {
        await this.assessments.clear();
        await this.goalSettings.clear();
        await this.customThemes.clear();
        await this.aiReports.clear();
        await this.kv.clear();
      },
    );
  }
}

/**
 * 全局默认单例数据库实例
 */
export const db = new UltimateWheelDatabase();
