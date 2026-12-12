import { describe, expect, it } from 'vitest';
import type { AssessmentRecord } from '../src/types/domain';
import { ABILITY_IDS } from '../src/types/domain';
import {
  calculateAssessmentMetrics,
  clampAbilityScore,
  compareAssessments,
  createEmptyScores,
  normalizeScores,
  shouldPromptDeepRecalibration,
} from '../src/lib/metrics';

describe('核心数学指标计算 (metrics.ts)', () => {
  describe('clampAbilityScore', () => {
    it('正确钳制负数与超界数值至 [0, 10]', () => {
      expect(clampAbilityScore(-5)).toBe(0);
      expect(clampAbilityScore(15)).toBe(10);
      expect(clampAbilityScore(0)).toBe(0);
      expect(clampAbilityScore(10)).toBe(10);
    });

    it('严格对齐 0.5 步长数值刻度', () => {
      expect(clampAbilityScore(7.1)).toBe(7.0);
      expect(clampAbilityScore(7.24)).toBe(7.0);
      expect(clampAbilityScore(7.26)).toBe(7.5);
      expect(clampAbilityScore(7.6)).toBe(7.5);
      expect(clampAbilityScore(7.8)).toBe(8.0);
    });

    it('非法输入优雅回退为 0', () => {
      expect(clampAbilityScore(NaN)).toBe(0);
      expect(clampAbilityScore(Infinity)).toBe(0);
      expect(clampAbilityScore(undefined)).toBe(0);
      expect(clampAbilityScore('invalid')).toBe(0);
    });
  });

  describe('createEmptyScores 与 normalizeScores', () => {
    it('创建包含完整 12 项顺时针能力的初始分值映射', () => {
      const scores = createEmptyScores(5);
      expect(Object.keys(scores)).toHaveLength(12);
      for (const id of ABILITY_IDS) {
        expect(scores[id]).toBe(5);
      }
    });

    it('规范化缺失键并补齐为 0', () => {
      const normalized = normalizeScores({
        running_jumping: 8.5,
        throwing: 7.2,
      });
      expect(normalized.running_jumping).toBe(8.5);
      expect(normalized.throwing).toBe(7.0);
      expect(normalized.agility).toBe(0);
      expect(normalized.mentality).toBe(0);
    });
  });

  describe('calculateAssessmentMetrics 边界计算', () => {
    it('全 0 分状态：总分、均分、OVR 与圆融度均为 0', () => {
      const scores: Record<string, number> = {};
      for (const id of ABILITY_IDS) {
        scores[id] = 0;
      }
      const metrics = calculateAssessmentMetrics(scores);
      expect(metrics.totalScore).toBe(0);
      expect(metrics.averageScore).toBe(0);
      expect(metrics.ovrScore).toBe(0);
      expect(metrics.balanceScore).toBe(0);
      expect(metrics.categoryScores.athleticism).toBe(0);
      expect(metrics.pillarRatings.ATH).toBe(0);
    });

    it('全 8.5 分状态：总分 102.0，均分 8.5，OVR 85，圆融度 100%，四维均为 85', () => {
      const scores: Record<string, number> = {};
      for (const id of ABILITY_IDS) {
        scores[id] = 8.5;
      }
      const metrics = calculateAssessmentMetrics(scores);
      expect(metrics.totalScore).toBe(102.0);
      expect(metrics.averageScore).toBe(8.5);
      expect(metrics.ovrScore).toBe(85);
      expect(metrics.balanceScore).toBe(100);
      expect(metrics.categoryScores.athleticism).toBe(8.5);
      expect(metrics.categoryScores.awareness).toBe(8.5);
      expect(metrics.categoryScores.technique).toBe(8.5);
      expect(metrics.categoryScores.mind).toBe(8.5);
      expect(metrics.pillarRatings.ATH).toBe(85);
      expect(metrics.pillarRatings.AWR).toBe(85);
      expect(metrics.pillarRatings.TEC).toBe(85);
      expect(metrics.pillarRatings.MNT).toBe(85);
    });

    it('极端偏科状态 (6项 10分、6项 0分)：标准差 5.0 >= 3.5，圆融度精确归 0', () => {
      const scores: Record<string, number> = {};
      for (let i = 0; i < ABILITY_IDS.length; i++) {
        const id = ABILITY_IDS[i]!;
        scores[id] = i < 6 ? 10 : 0;
      }
      const metrics = calculateAssessmentMetrics(scores);
      expect(metrics.totalScore).toBe(60.0);
      expect(metrics.averageScore).toBe(5.0);
      expect(metrics.ovrScore).toBe(50);
      expect(metrics.balanceScore).toBe(0);
    });

    it('四维均分根据子项数量准确加权平均 (ATH:3, AWR:3, TEC:4, MNT:2)', () => {
      const scores = createEmptyScores(0);
      // 身体 ATH (3项): 6, 7, 8 -> 均分 7.0
      scores.running_jumping = 6;
      scores.agility = 7;
      scores.endurance = 8;

      // 意识 AWR (3项): 8, 9, 8 -> 均分 8.3
      scores.spatial_awareness = 8;
      scores.timing = 9;
      scores.game_iq = 8;

      // 技术 TEC (4项): 8, 8, 9, 9 -> 均分 8.5
      scores.throwing = 8;
      scores.catching = 8;
      scores.marking = 9;
      scores.defending = 9;

      // 心灵 MNT (2项): 9, 10 -> 均分 9.5
      scores.teamwork = 9;
      scores.mentality = 10;

      const metrics = calculateAssessmentMetrics(scores);
      expect(metrics.categoryScores.athleticism).toBe(7.0);
      expect(metrics.pillarRatings.ATH).toBe(70);

      expect(metrics.categoryScores.awareness).toBe(8.3);
      expect(metrics.pillarRatings.AWR).toBe(83);

      expect(metrics.categoryScores.technique).toBe(8.5);
      expect(metrics.pillarRatings.TEC).toBe(85);

      expect(metrics.categoryScores.mind).toBe(9.5);
      expect(metrics.pillarRatings.MNT).toBe(95);
    });
  });

  describe('compareAssessments 两次评估对比', () => {
    it('正确计算单项分差、Top 3 进步项与 Top 3 退步项', () => {
      const base: AssessmentRecord = {
        id: 'base_1',
        createdAt: '2026-01-01T00:00:00Z',
        type: 'deep',
        scores: {
          running_jumping: 6.0,
          agility: 5.0,
          endurance: 7.0,
          throwing: 8.0,
          catching: 7.5,
          marking: 6.5,
        },
        notes: {},
      };

      const curr: AssessmentRecord = {
        id: 'curr_1',
        createdAt: '2026-02-01T00:00:00Z',
        type: 'quick',
        scores: {
          running_jumping: 8.0, // +2.0
          agility: 7.5, // +2.5
          endurance: 6.0, // -1.0
          throwing: 9.0, // +1.0
          catching: 6.5, // -1.0
          marking: 4.5, // -2.0
        },
        notes: {},
      };

      const result = compareAssessments(curr, base);

      // Top 3 Gains 应为: agility (+2.5), running_jumping (+2.0), throwing (+1.0)
      expect(result.topGains).toHaveLength(3);
      expect(result.topGains[0]?.abilityId).toBe('agility');
      expect(result.topGains[0]?.delta).toBe(2.5);
      expect(result.topGains[1]?.abilityId).toBe('running_jumping');
      expect(result.topGains[1]?.delta).toBe(2.0);
      expect(result.topGains[2]?.abilityId).toBe('throwing');
      expect(result.topGains[2]?.delta).toBe(1.0);

      // Top 3 Drops 应为: marking (-2.0), endurance (-1.0), catching (-1.0)
      expect(result.topDrops).toHaveLength(3);
      expect(result.topDrops[0]?.abilityId).toBe('marking');
      expect(result.topDrops[0]?.delta).toBe(-2.0);
    });
  });

  describe('shouldPromptDeepRecalibration 校准提醒判定', () => {
    const now = new Date('2026-06-01T00:00:00Z').getTime();

    it('无任何历史评估记录时返回 false', () => {
      expect(shouldPromptDeepRecalibration([], now)).toBe(false);
    });

    it('连续 5 次 quick 评估后触发深度复盘提醒', () => {
      const list: AssessmentRecord[] = [
        { id: '1', createdAt: '2026-05-20T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '2', createdAt: '2026-05-18T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '3', createdAt: '2026-05-15T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '4', createdAt: '2026-05-10T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '5', createdAt: '2026-05-05T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '6', createdAt: '2026-05-01T00:00:00Z', type: 'deep', scores: {}, notes: {} },
      ];
      expect(shouldPromptDeepRecalibration(list, now)).toBe(true);
    });

    it('距上次 deep 评估不足 5 次且未满 90 天时不触发', () => {
      const list: AssessmentRecord[] = [
        { id: '1', createdAt: '2026-05-20T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '2', createdAt: '2026-05-18T00:00:00Z', type: 'quick', scores: {}, notes: {} },
        { id: '3', createdAt: '2026-05-01T00:00:00Z', type: 'deep', scores: {}, notes: {} },
      ];
      expect(shouldPromptDeepRecalibration(list, now)).toBe(false);
    });

    it('距上次 deep 评估超过 90 天时触发提醒', () => {
      const list: AssessmentRecord[] = [
        { id: '1', createdAt: '2026-01-01T00:00:00Z', type: 'deep', scores: {}, notes: {} },
      ];
      expect(shouldPromptDeepRecalibration(list, now)).toBe(true);
    });
  });
});
