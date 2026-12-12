import { describe, expect, it } from 'vitest';
import type { BackupPayloadV2 } from '../src/types/domain';
import {
  exportToBackupV2Json,
  parseBackupJson,
} from '../src/lib/backupMigration';

describe('备份迁移与无损导入导出 (backupMigration.ts)', () => {
  describe('旧版 Flutter version: 1 备份无损迁移', () => {
    it('正确映射 type 枚举、补齐 12 项能力分值并推导初始判词', () => {
      const flutterV1Json = JSON.stringify({
        version: 1,
        exportDate: '2026-01-15T10:00:00.000Z',
        assessments: [
          {
            id: 'legacy_deep_01',
            createdAt: '2026-01-15T10:00:00.000Z',
            type: 0, // 0 对应 deep
            scores: {
              running_jumping: 8.2, // 应当钳制为 8.0
              agility: 7.6, // 应当钳制为 7.5
              throwing: 9.0,
            },
            notes: {
              running_jumping: '爆发力还可以，下半场稍微有些降速',
            },
            overallNote: '本赛季第一次认真评估',
            aiAnalysisSummary: '你是一名传接稳健的控盘手。在关键时刻能带动全队进攻节奏。',
          },
          {
            id: 'legacy_quick_02',
            createdAt: '2026-01-20T12:00:00.000Z',
            type: 1, // 1 对应 quick
            scores: {
              running_jumping: 8.5,
            },
            notes: {},
          },
        ],
        goalSettings: [
          {
            abilityId: 'throwing',
            scoreDescriptions: {
              '3': '能完成基础传盘',
              '5': '传盘稳定，掌握2-3种方式',
              '7': '精准多样化传盘',
              '10': '出盘如艺术般完美无瑕',
            },
          },
        ],
        aiReports: [
          {
            id: 'report_01',
            createdAt: '2026-01-15T10:05:00.000Z',
            updatedAt: '2026-01-15T10:05:00.000Z',
            version: 1,
            assessmentId: 'legacy_deep_01',
            inputHash: 'hash_test_123',
            content: '> 【判词】：稳如泰山，传盘有道。\n\n## 总体评价\n整体发挥稳健。',
            status: 1, // 1 对应 completed
            aiModel: 'glm-4.7-flash',
          },
        ],
      });

      const migrated = parseBackupJson(flutterV1Json);

      // 验证顶层规范化
      expect(migrated.version).toBe(2);
      expect(migrated.exportDate).toBe('2026-01-15T10:00:00.000Z');
      expect(migrated.assessments).toHaveLength(2);

      // 验证第 1 条评估记录
      const a1 = migrated.assessments[0]!;
      expect(a1.id).toBe('legacy_deep_01');
      expect(a1.type).toBe('deep');
      expect(a1.scores.running_jumping).toBe(8.0);
      expect(a1.scores.agility).toBe(7.5);
      expect(a1.scores.throwing).toBe(9.0);
      expect(a1.scores.endurance).toBe(0); // 缺失项自动补 0
      expect(a1.notes.running_jumping).toBe('爆发力还可以，下半场稍微有些降速');
      expect(a1.overallNote).toBe('本赛季第一次认真评估');
      // 验证自动从 aiAnalysisSummary 提取 <= 35 字判词
      expect(a1.aiVerdict).toBe('你是一名传接稳健的控盘手。');

      // 验证第 2 条记录
      const a2 = migrated.assessments[1]!;
      expect(a2.id).toBe('legacy_quick_02');
      expect(a2.type).toBe('quick');

      // 验证目标锚点映射（字符串键 "3","5","7","10" 映射为数值）
      expect(migrated.goalSettings).toHaveLength(1);
      const g1 = migrated.goalSettings[0]!;
      expect(g1.abilityId).toBe('throwing');
      expect(g1.scoreDescriptions[3]).toBe('能完成基础传盘');
      expect(g1.scoreDescriptions[5]).toBe('传盘稳定，掌握2-3种方式');
      expect(g1.scoreDescriptions[7]).toBe('精准多样化传盘');
      expect(g1.scoreDescriptions[10]).toBe('出盘如艺术般完美无瑕');

      // 验证 AI 报告映射
      expect(migrated.aiReports).toHaveLength(1);
      const r1 = migrated.aiReports[0]!;
      expect(r1.status).toBe('completed');
      expect(r1.verdict).toBe('稳如泰山，传盘有道。');
    });
  });

  describe('新版 Web version: 2 完整双向往返幂等性', () => {
    it('导出并再次解析保持数据完全一致（支持 v3 扩展字段）', () => {
      const v2Payload: BackupPayloadV2 = {
        version: 2,
        exportDate: '2026-12-12T12:00:00.000Z',
        assessments: [
          {
            id: 'assess_v2_1',
            createdAt: '2026-12-12T12:00:00.000Z',
            type: 'deep',
            scores: {
              running_jumping: 8.5,
              agility: 9.0,
              endurance: 7.5,
              spatial_awareness: 8.0,
              timing: 7.0,
              game_iq: 8.5,
              throwing: 9.0,
              catching: 8.5,
              marking: 8.0,
              defending: 7.5,
              teamwork: 9.5,
              mentality: 9.0,
            },
            notes: {
              throwing: '反手反角出盘稳定性较好',
            },
            aiVerdict: '风起青萍，稳健致远',
            microFocusIds: ['timing', 'endurance'],
            chapterId: 'chapter_2',
            chapterNumber: 2,
            isBlindAssessed: true,
            socraticQuestion: '如何破局？',
            socraticReply: '冷静',
            coachFollowUp: '很好',
          },
        ],
        goalSettings: [
          {
            abilityId: 'agility',
            scoreDescriptions: {
              7: '变向敏捷果断',
              10: '芭蕾般的身体控制',
            },
          },
        ],
        aiReports: [],
        customThemes: [
          {
            id: 'custom_theme_1',
            name: '松烟冷曜',
            isCustom: true,
            athleticismColor: '#2F504C',
            awarenessColor: '#58B8AC',
            techniqueColor: '#77796F',
            mindColor: '#B45253',
          },
        ],
        playerProfile: {
          nickname: '盘锋老友',
          jerseyNumber: '25',
          role: 'Handler',
          teamName: 'Off-Beat Ultimate',
          avatarDataUrl: 'data:image/png;base64,...',
        },
        activeMicroFocusIds: ['timing', 'endurance'],
        preferences: {
          themeMode: 'dark',
          language: 'zh',
          radarStyle: 'stepped',
          radarThemeId: 'custom_theme_1',
        },
        chapters: [{ id: 'chapter_2', chapterNumber: 2, title: '第二篇章', archetypeId: 'elite_competitor', createdAt: '2026-12-12T12:00:00.000Z' }],
        activeMicroPacts: [{ abilityId: 'throwing', cueAndAction: '出盘前深呼吸', createdAt: '2026-12-12T12:00:00.000Z' }],
        fieldPulses: [{ id: 'pulse_1', abilityId: 'throwing', note: '今天手感很好', createdAt: '2026-12-12T12:00:00.000Z' }],
        teamCapsules: ['UW3.XXX'],
      };

      const exportedJson = exportToBackupV2Json(v2Payload);
      const parsedAgain = parseBackupJson(exportedJson);

      expect(parsedAgain.version).toBe(2);
      expect(parsedAgain.assessments).toHaveLength(1);
      expect(parsedAgain.assessments[0]?.aiVerdict).toBe('风起青萍，稳健致远');
      expect(parsedAgain.assessments[0]?.chapterId).toBe('chapter_2');
      expect(parsedAgain.assessments[0]?.socraticQuestion).toBe('如何破局？');
      expect(parsedAgain.assessments[0]?.microFocusIds).toEqual(['timing', 'endurance']);
      expect(parsedAgain.playerProfile.nickname).toBe('盘锋老友');
      expect(parsedAgain.playerProfile.jerseyNumber).toBe('25');
      expect(parsedAgain.playerProfile.role).toBe('Handler');
      expect(parsedAgain.customThemes).toHaveLength(1);
      expect(parsedAgain.customThemes[0]?.name).toBe('松烟冷曜');
      expect(parsedAgain.activeMicroFocusIds).toEqual(['timing', 'endurance']);
      expect(parsedAgain.preferences.themeMode).toBe('dark');
      expect(parsedAgain.chapters).toHaveLength(1);
      expect(parsedAgain.activeMicroPacts).toHaveLength(1);
      expect(parsedAgain.fieldPulses).toHaveLength(1);
      expect(parsedAgain.teamCapsules).toEqual(['UW3.XXX']);
    });
  });

  describe('非法输入与错误防御', () => {
    it('空字符串或空白文本抛出明确中文错误', () => {
      expect(() => parseBackupJson('')).toThrow('导入失败：备份文件内容为空');
      expect(() => parseBackupJson('   \n  ')).toThrow('导入失败：备份文件内容为空');
    });

    it('非法 JSON 格式抛出明确语法解析错误', () => {
      expect(() => parseBackupJson('{ broken json')).toThrow('导入失败：JSON 语法解析错误');
    });

    it('不支持的版本号抛出友好中文提示', () => {
      expect(() =>
        parseBackupJson(JSON.stringify({ version: 99, assessments: [] })),
      ).toThrow('导入失败：无法识别的备份版本 version = 99');
    });
  });
});
