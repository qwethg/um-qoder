import { describe, expect, it } from 'vitest';
import {
  extractVerdictFromText,
  parseAiCoachOutput,
} from '../src/lib/aiParser';

describe('AI 判词与流式教练结果解析器 (aiParser.ts)', () => {
  describe('extractVerdictFromText 判词提取', () => {
    it('正确解析标准行首前缀引用格式 (> 【判词】：...) 并剔除外层引号', () => {
      const input = `> 【判词】：“风起于青萍之末，稳健的传接正在托起你更广阔的场上视野。”\n\n## 总体洞察\n你在比赛中表现优异。`;
      const verdict = extractVerdictFromText(input);
      expect(verdict).toBe('风起于青萍之末，稳健的传接正在托起你更广阔的场上视野。');
    });

    it('兼容多种前缀格式（【判词】:、判词：、> 判词:）', () => {
      expect(extractVerdictFromText('【判词】：心怀炽热，步履不停。')).toBe('心怀炽热，步履不停。');
      expect(extractVerdictFromText('> 判词: 静水流深，大巧不工。')).toBe('静水流深，大巧不工。');
      expect(extractVerdictFromText('## 金句：破风向前，自有乾坤。')).toBe('破风向前，自有乾坤。');
    });

    it('剥离多样化中文标点修饰符号（书名号、直角引号等）', () => {
      expect(extractVerdictFromText('> 【判词】：『破风之刃，坚不可摧』')).toBe('破风之刃，坚不可摧');
      expect(extractVerdictFromText('> 【判词】：《飞盘之魂，长空万里》')).toBe('飞盘之魂，长空万里');
      expect(extractVerdictFromText('> 【判词】：【沉稳破界，全能生长】')).toBe('沉稳破界，全能生长');
      expect(extractVerdictFromText('> 【判词】：「心若磐石」')).toBe('心若磐石');
    });

    it('超出 35 字上限时执行安全截断', () => {
      const longText =
        '> 【判词】：这是一个非常非常非常非常长长长长长长长长长长长长长长长长长长长长长长长长的球员专属金句评语，远远超过了三十五个汉字的安全展示上限。';
      const verdict = extractVerdictFromText(longText);
      expect(verdict.length).toBe(35);
      expect(verdict).toBe('这是一个非常非常非常非常长长长长长长长长长长长长长长长长长长长长长长长');
    });

    it('未输出标准判词前缀时，优雅降级提取正文首句', () => {
      const fallbackMarkdown = `
# 飞盘之轮复盘
你是一名传接极其沉稳的核心控盘手。在比赛的关键局点，你总能送出撕裂防线的精准出盘。

## 分项对话
...
`;
      const verdict = extractVerdictFromText(fallbackMarkdown);
      expect(verdict).toBe('你是一名传接极其沉稳的核心控盘手。');
    });

    it('空字符串或无有效文本返回空串', () => {
      expect(extractVerdictFromText('')).toBe('');
      expect(extractVerdictFromText('   \n  ')).toBe('');
    });
  });

  describe('parseAiCoachOutput 完整报告结构化提取', () => {
    it('正确解析 Markdown 中的判词、总体洞察与推荐微焦点能力', () => {
      const fullAiResponse = `> 【判词】：风起于青萍之末，稳健的传接正在托起你更广阔的场上视野。

## 总体洞察
你在传盘和防守端展现出了坚实的基础，特别是在中短距离传盘上非常从容。然而在高强度防守和多轮比赛后，体能和空间观察力略显疲态。

## 分项对话

### 身体 (Athleticism)
跑动积极，但多场次续航需要加强。

### 意识 (Awareness)
时机感良好，空间感在受到压迫时偶有受限。

## 微焦点行动建议
基于本次复盘，建议你在接下来的训练周期重点聚焦以下领域：
1. **体力** (Endurance)：每周加入 2 次飞盘专项变速折返跑。
2. **空间感** (Spatial Awareness)：在进攻停滞时多向弱侧回望，寻找大空间。
3. **时机感** (Timing)：配合跑位队员的起跑点预判出盘。
`;

      const result = parseAiCoachOutput(fullAiResponse);

      expect(result.verdict).toBe(
        '风起于青萍之末，稳健的传接正在托起你更广阔的场上视野。',
      );
      expect(result.summary).toContain(
        '你在传盘和防守端展现出了坚实的基础，特别是在中短距离传盘上非常从容。',
      );

      // 微焦点能力应成功识别出 endurance, spatial_awareness, timing
      expect(result.suggestedMicroFocusIds).toContain('endurance');
      expect(result.suggestedMicroFocusIds).toContain('spatial_awareness');
      expect(result.suggestedMicroFocusIds).toContain('timing');
      expect(result.suggestedMicroFocusIds.length).toBeLessThanOrEqual(3);

      expect(result.markdown).toBe(fullAiResponse);
    });

    it('正确解析 [PACT: xxx | yyy] 微契约与苏格拉底提问', () => {
      const markdown = `
> 【判词】：稳如泰山。

## 灵魂一问
> 【追问】：在比分落后时，你是如何保持专注的？

## 本周期微契约提案
- [PACT: spatial_awareness | 比赛切入未拿到盘 → 默数2秒内果断加速清出正面走廊]
- [PACT: 传盘 | 面对高强盯防或风况干扰时 → 尝试降低出盘高度]
- [PACT: 接盘与读盘 | 飞盘出手瞬间 → 读准飞行轨迹与最高点]
`;
      const result = parseAiCoachOutput(markdown);
      expect(result.suggestedMicroPacts).toHaveLength(3);
      expect(result.suggestedMicroPacts[0]?.abilityId).toBe('spatial_awareness');
      expect(result.suggestedMicroPacts[1]?.abilityId).toBe('throwing');
      expect(result.suggestedMicroPacts[2]?.abilityId).toBe('catching');
      expect(result.suggestedMicroFocusIds).toEqual(['spatial_awareness', 'throwing', 'catching']);
      expect(result.socraticQuestion).toBe('在比分落后时，你是如何保持专注的？');
    });

    it('无 [PACT] 时 fallback 到 indexOf，且忽略否定前缀（防误判跑跳/灵敏）', () => {
      const markdown = `
> 【判词】：稳如泰山。

## 微焦点
跑跳已经很出色，无需太多关注。
我建议你这周可以练一下灵敏。
同时，防守时的空间感也值得注意。
`;
      const result = parseAiCoachOutput(markdown);
      expect(result.suggestedMicroFocusIds).toEqual(['agility', 'spatial_awareness']); // 跑跳被忽略
      expect(result.suggestedMicroPacts).toHaveLength(0);
    });

    it('当微焦点提及斜杠变体（如“接盘”）时能准确识别', () => {
      const markdown = `
> 【判词】：稳如泰山。

## 总体洞察
整体发挥良好。

## 微焦点行动建议
- 重点提升 **接盘** 的抗干扰能力与阅读深度。
- 加强 **跟防** 时的横移脚步。
`;
      const result = parseAiCoachOutput(markdown);
      expect(result.suggestedMicroFocusIds).toContain('catching');
      expect(result.suggestedMicroFocusIds).toContain('defending');
    });
  });
});
