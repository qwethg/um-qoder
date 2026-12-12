import type {
  AiReportRecord,
  AssessmentRecord,
  AssessmentType,
  BackupPayloadV1,
  BackupPayloadV2,
  GoalDescriptions,
  GoalSettingRecord,
  GoalTier,
  LegacyV1AiReportJson,
  LegacyV1AssessmentJson,
  LegacyV1GoalSettingJson,
  PlayerProfile,
} from '../types/domain';
import { extractVerdictFromText } from './aiParser';
import { normalizeScores } from './metrics';

/**
 * 迁移单条旧版 v1 Assessment 记录为 v2 结构
 */
function migrateV1Assessment(raw: LegacyV1AssessmentJson, index: number): AssessmentRecord {
  // 1. 映射评估模式枚举：0 -> 'deep', 1 -> 'quick'；亦兼容字符串
  let type: AssessmentType = 'quick';
  if (raw.type === 0 || raw.type === 'deep' || raw.type === '0') {
    type = 'deep';
  } else if (raw.type === 1 || raw.type === 'quick' || raw.type === '1') {
    type = 'quick';
  }

  // 2. 规范化 12 项能力得分映射（缺失补 0，合法化 0.5 刻度）
  const scores = normalizeScores(raw.scores);

  // 3. 规范化随笔手记映射
  const notes: Record<string, string> = {};
  if (raw.notes && typeof raw.notes === 'object') {
    for (const [key, noteVal] of Object.entries(raw.notes)) {
      if (typeof noteVal === 'string') {
        notes[key] = noteVal;
      }
    }
  }

  // 4. 判词回退推导
  const derivedVerdict = extractVerdictFromText(raw.aiAnalysisSummary ?? raw.aiAnalysisContent ?? '');

  return {
    id: raw.id && typeof raw.id === 'string' ? raw.id : `assessment_migrated_${Date.now()}_${index}`,
    createdAt: raw.createdAt && typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    type,
    scores,
    notes,
    overallNote: typeof raw.overallNote === 'string' ? raw.overallNote : undefined,
    aiAnalysisContent: typeof raw.aiAnalysisContent === 'string' ? raw.aiAnalysisContent : undefined,
    aiAnalysisGeneratedAt:
      typeof raw.aiAnalysisGeneratedAt === 'string' ? raw.aiAnalysisGeneratedAt : undefined,
    aiAnalysisSummary: typeof raw.aiAnalysisSummary === 'string' ? raw.aiAnalysisSummary : undefined,
    aiVerdict: derivedVerdict || undefined,
    microFocusIds: [],
  };
}

/**
 * 迁移单条旧版 v1 GoalSetting 记录
 */
function migrateV1GoalSetting(raw: LegacyV1GoalSettingJson): GoalSettingRecord {
  const scoreDescriptions: GoalDescriptions = {};

  if (raw.scoreDescriptions && typeof raw.scoreDescriptions === 'object') {
    for (const [key, desc] of Object.entries(raw.scoreDescriptions)) {
      const numKey = Number(key);
      if (numKey === 3 || numKey === 5 || numKey === 7 || numKey === 10) {
        if (typeof desc === 'string') {
          scoreDescriptions[numKey as GoalTier] = desc;
        }
      }
    }
  }

  return {
    abilityId: typeof raw.abilityId === 'string' ? raw.abilityId : '',
    scoreDescriptions,
  };
}

/**
 * 迁移单条旧版 v1 AiReport 记录
 */
function migrateV1AiReport(raw: LegacyV1AiReportJson, index: number): AiReportRecord {
  // 旧版枚举索引：0 -> generating, 1 -> completed, 2 -> failed
  let status: 'generating' | 'completed' | 'failed' = 'completed';
  if (raw.status === 0 || raw.status === '0' || raw.status === 'generating') {
    status = 'generating';
  } else if (raw.status === 2 || raw.status === '2' || raw.status === 'failed') {
    status = 'failed';
  }

  const content = typeof raw.content === 'string' ? raw.content : '';
  const verdict = extractVerdictFromText(content);

  const apiParameters: Record<string, string | number | boolean> = {};
  if (raw.apiParameters && typeof raw.apiParameters === 'object') {
    for (const [k, v] of Object.entries(raw.apiParameters)) {
      if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') {
        apiParameters[k] = v;
      }
    }
  }

  return {
    id: raw.id && typeof raw.id === 'string' ? raw.id : `report_migrated_${Date.now()}_${index}`,
    createdAt: raw.createdAt && typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: raw.updatedAt && typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
    version: typeof raw.version === 'number' ? raw.version : 1,
    assessmentId: typeof raw.assessmentId === 'string' ? raw.assessmentId : '',
    inputHash: typeof raw.inputHash === 'string' ? raw.inputHash : '',
    content,
    status,
    aiModel: typeof raw.aiModel === 'string' ? raw.aiModel : 'glm-4.7-flash',
    verdict: verdict || undefined,
    error: typeof raw.error === 'string' ? raw.error : undefined,
    generationTimeMs: typeof raw.generationTimeMs === 'number' ? raw.generationTimeMs : undefined,
    apiParameters,
    tags: Array.isArray(raw.tags) ? raw.tags.map((t) => String(t)) : [],
  };
}

/**
 * 解析并无损迁移备份 JSON 文本
 * 自动识别 Flutter 旧版 version: 1 与 Web 新版 version: 2
 * 若遇到非法 JSON 或不支持的版本，抛出明确中文可读错误
 */
export function parseBackupJson(rawJson: string): BackupPayloadV2 {
  if (!rawJson || typeof rawJson !== 'string' || !rawJson.trim()) {
    throw new Error('导入失败：备份文件内容为空');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    throw new Error(`导入失败：JSON 语法解析错误 (${(err as Error).message})`);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('导入失败：备份文件根节点必须为合法 JSON 对象');
  }

  const rawObj = parsed as Record<string, unknown>;
  const version = rawObj.version;

  // 1. 处理旧版 Flutter version: 1 备份
  if (version === 1) {
    const v1Data = parsed as BackupPayloadV1;
    const rawAssessments = Array.isArray(v1Data.assessments) ? v1Data.assessments : [];
    const rawGoals = Array.isArray(v1Data.goalSettings) ? v1Data.goalSettings : [];
    const rawReports = Array.isArray(v1Data.aiReports) ? v1Data.aiReports : [];

    const assessments: AssessmentRecord[] = rawAssessments.map((a, i) =>
      migrateV1Assessment(a, i),
    );
    const goalSettings: GoalSettingRecord[] = rawGoals
      .map((g) => migrateV1GoalSetting(g))
      .filter((g) => Boolean(g.abilityId));
    const aiReports: AiReportRecord[] = rawReports.map((r, i) =>
      migrateV1AiReport(r, i),
    );

    const defaultProfile: PlayerProfile = {
      nickname: '',
      jerseyNumber: '',
      role: '',
      teamName: '',
    };

    return {
      version: 2,
      exportDate: typeof v1Data.exportDate === 'string' ? v1Data.exportDate : new Date().toISOString(),
      assessments,
      goalSettings,
      aiReports,
      customThemes: [],
      playerProfile: defaultProfile,
      activeMicroFocusIds: [],
      preferences: {},
    };
  }

  // 2. 处理新版 Web version: 2 或 3 备份
  if (version === 2 || version === 3) {
    const v2Data = parsed as BackupPayloadV2;

    const assessments: AssessmentRecord[] = Array.isArray(v2Data.assessments)
      ? v2Data.assessments.map((a, i) => {
          const scores = normalizeScores(a.scores);
          return {
            id: a.id && typeof a.id === 'string' ? a.id : `assessment_v2_${Date.now()}_${i}`,
            createdAt: a.createdAt && typeof a.createdAt === 'string' ? a.createdAt : new Date().toISOString(),
            type: a.type === 'deep' ? 'deep' : 'quick',
            scores,
            notes: a.notes && typeof a.notes === 'object' ? a.notes : {},
            overallNote: typeof a.overallNote === 'string' ? a.overallNote : undefined,
            aiAnalysisContent: typeof a.aiAnalysisContent === 'string' ? a.aiAnalysisContent : undefined,
            aiAnalysisGeneratedAt:
              typeof a.aiAnalysisGeneratedAt === 'string' ? a.aiAnalysisGeneratedAt : undefined,
            aiAnalysisSummary: typeof a.aiAnalysisSummary === 'string' ? a.aiAnalysisSummary : undefined,
            aiVerdict: typeof a.aiVerdict === 'string' ? a.aiVerdict : undefined,
            microFocusIds: Array.isArray(a.microFocusIds) ? a.microFocusIds.map(String) : [],
            chapterId: typeof a.chapterId === 'string' ? a.chapterId : undefined,
            chapterNumber: typeof a.chapterNumber === 'number' ? a.chapterNumber : undefined,
            isBlindAssessed: typeof a.isBlindAssessed === 'boolean' ? a.isBlindAssessed : undefined,
            socraticQuestion: typeof a.socraticQuestion === 'string' ? a.socraticQuestion : undefined,
            socraticReply: typeof a.socraticReply === 'string' ? a.socraticReply : undefined,
            coachFollowUp: typeof a.coachFollowUp === 'string' ? a.coachFollowUp : undefined,
          };
        })
      : [];

    const goalSettings: GoalSettingRecord[] = Array.isArray(v2Data.goalSettings)
      ? v2Data.goalSettings
          .map((g) => {
            const scoreDescriptions: GoalDescriptions = {};
            if (g.scoreDescriptions && typeof g.scoreDescriptions === 'object') {
              for (const [k, v] of Object.entries(g.scoreDescriptions)) {
                const numKey = Number(k);
                if ((numKey === 3 || numKey === 5 || numKey === 7 || numKey === 10) && typeof v === 'string') {
                  scoreDescriptions[numKey as GoalTier] = v;
                }
              }
            }
            return {
              abilityId: typeof g.abilityId === 'string' ? g.abilityId : '',
              scoreDescriptions,
            };
          })
          .filter((g) => Boolean(g.abilityId))
      : [];

    const aiReports: AiReportRecord[] = Array.isArray(v2Data.aiReports)
      ? v2Data.aiReports.map((r, i) => ({
          id: r.id && typeof r.id === 'string' ? r.id : `report_v2_${Date.now()}_${i}`,
          createdAt: r.createdAt && typeof r.createdAt === 'string' ? r.createdAt : new Date().toISOString(),
          updatedAt: r.updatedAt && typeof r.updatedAt === 'string' ? r.updatedAt : new Date().toISOString(),
          version: typeof r.version === 'number' ? r.version : 2,
          assessmentId: typeof r.assessmentId === 'string' ? r.assessmentId : '',
          inputHash: typeof r.inputHash === 'string' ? r.inputHash : '',
          content: typeof r.content === 'string' ? r.content : '',
          status:
            r.status === 'completed' || r.status === 'failed' || r.status === 'generating'
              ? r.status
              : 'completed',
          aiModel: typeof r.aiModel === 'string' ? r.aiModel : 'glm-4.7-flash',
          verdict: typeof r.verdict === 'string' ? r.verdict : undefined,
          summary: typeof r.summary === 'string' ? r.summary : undefined,
          suggestedMicroFocusIds: Array.isArray(r.suggestedMicroFocusIds)
            ? r.suggestedMicroFocusIds.map(String)
            : [],
          error: typeof r.error === 'string' ? r.error : undefined,
          generationTimeMs: typeof r.generationTimeMs === 'number' ? r.generationTimeMs : undefined,
          apiParameters: r.apiParameters && typeof r.apiParameters === 'object' ? r.apiParameters : {},
          tags: Array.isArray(r.tags) ? r.tags.map(String) : [],
        }))
      : [];

    const playerProfile: PlayerProfile = {
      nickname: typeof v2Data.playerProfile?.nickname === 'string' ? v2Data.playerProfile.nickname : '',
      jerseyNumber:
        typeof v2Data.playerProfile?.jerseyNumber === 'string' ? v2Data.playerProfile.jerseyNumber : '',
      role:
        v2Data.playerProfile?.role === 'Handler' ||
        v2Data.playerProfile?.role === 'Cutter' ||
        v2Data.playerProfile?.role === 'Hybrid'
          ? v2Data.playerProfile.role
          : '',
      teamName: typeof v2Data.playerProfile?.teamName === 'string' ? v2Data.playerProfile.teamName : '',
      avatarDataUrl:
        typeof v2Data.playerProfile?.avatarDataUrl === 'string'
          ? v2Data.playerProfile.avatarDataUrl
          : undefined,
    };

    return {
      version: 2,
      exportDate: typeof v2Data.exportDate === 'string' ? v2Data.exportDate : new Date().toISOString(),
      assessments,
      goalSettings,
      aiReports,
      customThemes: Array.isArray(v2Data.customThemes) ? v2Data.customThemes : [],
      playerProfile,
      activeMicroFocusIds: Array.isArray(v2Data.activeMicroFocusIds)
        ? v2Data.activeMicroFocusIds.map(String)
        : [],
      preferences: v2Data.preferences && typeof v2Data.preferences === 'object' ? v2Data.preferences : {},
      chapters: Array.isArray(v2Data.chapters) ? v2Data.chapters : undefined,
      activeMicroPacts: Array.isArray(v2Data.activeMicroPacts) ? v2Data.activeMicroPacts : undefined,
      fieldPulses: Array.isArray(v2Data.fieldPulses) ? v2Data.fieldPulses : undefined,
      teamCapsules: Array.isArray(v2Data.teamCapsules) ? v2Data.teamCapsules : undefined,
    };
  }

  throw new Error(`导入失败：无法识别的备份版本 version = ${String(version)}，当前仅支持 Flutter v1 与 Web v2/v3`);
}

/**
 * 将数据序列化为标准的 version: 2 备份 JSON 文本
 */
export function exportToBackupV2Json(
  data: Omit<BackupPayloadV2, 'version' | 'exportDate'> & { exportDate?: string },
): string {
  const payload: BackupPayloadV2 = {
    version: 2,
    exportDate: data.exportDate ?? new Date().toISOString(),
    assessments: data.assessments ?? [],
    goalSettings: data.goalSettings ?? [],
    aiReports: data.aiReports ?? [],
    customThemes: data.customThemes ?? [],
    playerProfile: data.playerProfile ?? {
      nickname: '',
      jerseyNumber: '',
      role: '',
      teamName: '',
    },
    activeMicroFocusIds: data.activeMicroFocusIds ?? [],
    preferences: data.preferences ?? {},
    chapters: data.chapters,
    activeMicroPacts: data.activeMicroPacts,
    fieldPulses: data.fieldPulses,
    teamCapsules: data.teamCapsules,
  };

  return JSON.stringify(payload, null, 2);
}
