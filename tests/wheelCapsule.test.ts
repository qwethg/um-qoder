import { describe, expect, it } from 'vitest';
import { createEmptyScores } from '../src/lib/metrics';
import {
  SAMPLE_TEAM_CAPSULES,
  computeTeamConstellation,
  decodeWheelCapsule,
  encodeWheelCapsule,
  extractCapsulesFromText,
} from '../src/lib/wheelCapsule';

describe('wheelCapsule 无状态胶囊协议与球队星盘引擎 (wheelCapsule.ts)', () => {
  it('往返编码与解码 UW3. 胶囊保持中文昵称、12项0.5精度分值、角色与微焦点完全一致', () => {
    const scores = { ...createEmptyScores(6.5), throwing: 9.0, marking: 4.5 };
    const code = encodeWheelCapsule({
      assessment: {
        id: 'rec_1',
        createdAt: '2026-12-12T10:00:00.000Z',
        type: 'deep',
        scores,
        notes: {},
      },
      playerProfile: {
        nickname: '阿飞',
        jerseyNumber: '25',
        role: 'Handler',
        teamName: 'OffBeat',
      },
      chapterNumber: 2,
      activeMicroFocusIds: ['marking', 'endurance'],
    });

    expect(code.startsWith('UW3.')).toBe(true);

    const decoded = decodeWheelCapsule(code);
    expect(decoded.nickname).toBe('阿飞');
    expect(decoded.jerseyNumber).toBe('25');
    expect(decoded.role).toBe('Handler');
    expect(decoded.chapterNumber).toBe(2);
    expect(decoded.scores.throwing).toBe(9.0);
    expect(decoded.scores.marking).toBe(4.5);
    expect(decoded.scores.agility).toBe(6.5);
    expect(decoded.microFocusIds).toEqual(['marking', 'endurance']);
    expect(decoded.metrics.balanceScore).toBeGreaterThan(0);
    expect(decoded.metrics.medianScore).toBe(6.5);
  });

  it('从混杂微信群接龙聊天记录中精准提取多枚胶囊并生成双向镜像搭档', () => {
    const codeA = encodeWheelCapsule({
      assessment: {
        id: 'a',
        createdAt: '2026-12-12T10:00:00.000Z',
        type: 'deep',
        scores: { ...createEmptyScores(6), throwing: 9.0, defending: 4.5 },
        notes: {},
      },
      playerProfile: { nickname: '老K', jerseyNumber: '7', role: 'Handler', teamName: 'OB' },
      activeMicroFocusIds: ['defending'],
    });

    const codeB = encodeWheelCapsule({
      assessment: {
        id: 'b',
        createdAt: '2026-12-12T11:00:00.000Z',
        type: 'deep',
        scores: { ...createEmptyScores(6), defending: 8.5, throwing: 4.5 },
        notes: {},
      },
      playerProfile: { nickname: '小风', jerseyNumber: '11', role: 'Cutter', teamName: 'OB' },
      activeMicroFocusIds: ['throwing'],
    });

    const chatText = `大家接龙冬训飞盘之轮！\n1. 老K：${codeA}\n2. 小风 来啦 ${codeB}\n3. 损坏码 UW3.bad_payload_not_json`;
    const { members, invalidCount } = extractCapsulesFromText(chatText);

    expect(members).toHaveLength(2);
    expect(invalidCount).toBe(1);

    const report = computeTeamConstellation(members);
    expect(report.memberCount).toBe(2);
    expect(report.synergyPairs.length).toBeGreaterThanOrEqual(1);

    const mutualPair = report.synergyPairs[0];
    expect(mutualPair?.isMutual).toBe(true);
    expect(mutualPair?.aHelpsBOn).toContain('throwing');
    expect(mutualPair?.bHelpsAOn).toContain('defending');
    expect(mutualPair?.summaryZh).toContain('双向镜像互助搭档');
  });

  it('接龙去重：同一人（相同昵称与背号）重复提交时保留较新一条', () => {
    const codeFirst = encodeWheelCapsule({
      nickname: '木木',
      jerseyNumber: '88',
      role: 'Cutter',
      scores: { ...createEmptyScores(5) },
      activeMicroFocusIds: ['timing'],
    });

    const codeSecond = encodeWheelCapsule({
      nickname: '木木',
      jerseyNumber: '88',
      role: 'Cutter',
      scores: { ...createEmptyScores(8), catching: 9.5 },
      activeMicroFocusIds: ['timing', 'spatial_awareness'],
    });

    const text = `接龙：\n第一次：${codeFirst}\n更新后：${codeSecond}`;
    const { members, invalidCount } = extractCapsulesFromText(text);

    expect(members).toHaveLength(1);
    expect(invalidCount).toBe(0);
    expect(members[0]?.scores.catching).toBe(9.5);
    expect(members[0]?.microFocusIds).toEqual(['timing', 'spatial_awareness']);
  });

  it('单向结对建议：仅单方强项能辅导对方微契约时生成单向建议', () => {
    const codeA = encodeWheelCapsule({
      nickname: '老手',
      jerseyNumber: '1',
      role: 'Handler',
      scores: { ...createEmptyScores(8), throwing: 9.0 },
      activeMicroFocusIds: [],
    });

    const codeB = encodeWheelCapsule({
      nickname: '萌新',
      jerseyNumber: '2',
      role: 'Cutter',
      scores: { ...createEmptyScores(4), throwing: 3.0 },
      activeMicroFocusIds: ['throwing'],
    });

    const { members } = extractCapsulesFromText(`${codeA} ${codeB}`);
    const report = computeTeamConstellation(members);

    expect(report.synergyPairs).toHaveLength(1);
    const pair = report.synergyPairs[0]!;
    expect(pair.isMutual).toBe(false);
    expect(pair.aHelpsBOn).toContain('throwing');
    expect(pair.bHelpsAOn).toHaveLength(0);
    expect(pair.summaryZh).toContain('协助其攻克本周期微契约');
  });

  it('SAMPLE_TEAM_CAPSULES 预设队员全量解析与星盘统计', () => {
    expect(SAMPLE_TEAM_CAPSULES).toHaveLength(6);

    const text = SAMPLE_TEAM_CAPSULES.join('\n');
    const { members, invalidCount } = extractCapsulesFromText(text);

    expect(invalidCount).toBe(0);
    expect(members).toHaveLength(6);

    const report = computeTeamConstellation(members);
    expect(report.memberCount).toBe(6);
    expect(report.roleCounts.Handler).toBe(2);
    expect(report.roleCounts.Cutter).toBe(3);
    expect(report.roleCounts.Hybrid).toBe(1);
    expect(report.roleCounts.Unset).toBe(0);

    // 团队集体长板与冬训补强项各取 Top 3
    expect(report.collectiveStrengths).toHaveLength(3);
    expect(report.trainingPriorities).toHaveLength(3);

    // 存在有效的互补搭档且第一条优先为双向互助
    expect(report.synergyPairs.length).toBeGreaterThan(0);
    expect(report.synergyPairs[0]?.isMutual).toBe(true);
  });

  it('空输入与空队伍边界测试', () => {
    const emptyExtract = extractCapsulesFromText('没有任何胶囊的纯聊天文本');
    expect(emptyExtract.members).toHaveLength(0);
    expect(emptyExtract.invalidCount).toBe(0);

    const emptyReport = computeTeamConstellation([]);
    expect(emptyReport.memberCount).toBe(0);
    expect(emptyReport.collectiveStrengths).toHaveLength(0);
    expect(emptyReport.trainingPriorities).toHaveLength(0);
    expect(emptyReport.synergyPairs).toHaveLength(0);
  });

  it('单名队员入池时星盘数值稳定性与无搭档自洽表现', () => {
    const singleCode = encodeWheelCapsule({
      nickname: '独行飞盘手',
      jerseyNumber: '99',
      role: 'Hybrid',
      scores: { ...createEmptyScores(7.0), throwing: 10.0 },
      activeMicroFocusIds: ['marking'],
    });

    const { members } = extractCapsulesFromText(singleCode);
    const report = computeTeamConstellation(members);

    expect(report.memberCount).toBe(1);
    expect(report.teamMeanScores.throwing).toBe(10.0);
    expect(report.teamMeanScores.agility).toBe(7.0);
    expect(report.teamMetrics.totalScore).toBe(87.0);
    expect(report.roleCounts.Hybrid).toBe(1);
    expect(report.synergyPairs).toHaveLength(0);
  });

  it('位置角色子群均分计算精准度 (Handlers vs Cutters)', () => {
    const h1 = encodeWheelCapsule({
      nickname: 'H1',
      jerseyNumber: '1',
      role: 'Handler',
      scores: { ...createEmptyScores(5.0), throwing: 9.0 },
    });
    const h2 = encodeWheelCapsule({
      nickname: 'H2',
      jerseyNumber: '2',
      role: 'Handler',
      scores: { ...createEmptyScores(5.0), throwing: 8.0 },
    });
    const c1 = encodeWheelCapsule({
      nickname: 'C1',
      jerseyNumber: '3',
      role: 'Cutter',
      scores: { ...createEmptyScores(5.0), running_jumping: 9.0 },
    });

    const { members } = extractCapsulesFromText(`${h1}\n${h2}\n${c1}`);
    const report = computeTeamConstellation(members);

    expect(report.roleCounts.Handler).toBe(2);
    expect(report.roleCounts.Cutter).toBe(1);
    expect(report.roleMeanScores.Handler?.throwing).toBe(8.5);
    expect(report.roleMeanScores.Cutter?.running_jumping).toBe(9.0);
    expect(report.roleMeanScores.Hybrid).toBeUndefined();
  });

  it('破损与非规范胶囊代码鲁棒性处理：错误前缀、非法 Base64 与异常数据结构优雅跳过', () => {
    // 1. 无前缀
    expect(() => decodeWheelCapsule('UW2.ey...')).toThrow();
    // 2. 空载荷
    expect(() => decodeWheelCapsule('UW3.')).toThrow();
    // 3. 非 JSON
    expect(() => decodeWheelCapsule('UW3.not_json_string')).toThrow();

    // 4. 批量混杂异常提取
    const messyChat = `
      1. 正常：${SAMPLE_TEAM_CAPSULES[0]}
      2. 前缀错误：UW2.abcde
      3. 破损字符：UW3.????--
      4. 伪装词：UW3.dGVzdA (解出非合规对象)
    `;
    const { members, invalidCount } = extractCapsulesFromText(messyChat);
    expect(members).toHaveLength(1);
    expect(invalidCount).toBeGreaterThanOrEqual(1);
  });

  it('大规模群接龙多队员互补搭档排序：双向镜像互助优先排于前列', () => {
    // 构造 4 名队员：A 与 B 构成双向互助，C 与 D 仅构成单向结对
    const a = encodeWheelCapsule({
      nickname: 'A',
      jerseyNumber: '1',
      role: 'Handler',
      scores: { ...createEmptyScores(6), throwing: 9.0, catching: 5.0 },
      activeMicroFocusIds: ['catching'],
    });
    const b = encodeWheelCapsule({
      nickname: 'B',
      jerseyNumber: '2',
      role: 'Cutter',
      scores: { ...createEmptyScores(6), catching: 9.0, throwing: 5.0 },
      activeMicroFocusIds: ['throwing'],
    });
    const c = encodeWheelCapsule({
      nickname: 'C',
      jerseyNumber: '3',
      role: 'Handler',
      scores: { ...createEmptyScores(6), marking: 8.5 },
      activeMicroFocusIds: [],
    });
    const d = encodeWheelCapsule({
      nickname: 'D',
      jerseyNumber: '4',
      role: 'Cutter',
      scores: { ...createEmptyScores(6), marking: 4.5 },
      activeMicroFocusIds: ['marking'],
    });

    const { members } = extractCapsulesFromText(`${a} ${b} ${c} ${d}`);
    const report = computeTeamConstellation(members);

    expect(report.synergyPairs.length).toBeGreaterThanOrEqual(2);
    // 第一条必须为双向互助 (A 与 B)
    expect(report.synergyPairs[0]?.isMutual).toBe(true);
    // 随后的单向结对 (C 辅导 D)
    const oneWayPair = report.synergyPairs.find((p) => !p.isMutual);
    expect(oneWayPair).toBeDefined();
    expect(oneWayPair?.aHelpsBOn).toContain('marking');
  });

  it('自定义日期、空背号与未填角色胶囊编解码向后兼容性', () => {
    const code = encodeWheelCapsule({
      nickname: '流浪盘手',
      jerseyNumber: '',
      role: '',
      dateStr: '2026-08-15',
      scores: createEmptyScores(6),
    });

    const decoded = decodeWheelCapsule(code);
    expect(decoded.nickname).toBe('流浪盘手');
    expect(decoded.jerseyNumber).toBe('');
    expect(decoded.role).toBe('');
    expect(decoded.dateStr).toBe('2026-08-15');
    expect(decoded.id).toBe('流浪盘手#');
  });

  it('胶囊非规范步长数值在反序列化时自动钳制对齐 0.5 步长', () => {
    const code = encodeWheelCapsule({
      nickname: '步长测试',
      scores: {
        ...createEmptyScores(5),
        throwing: 7.24, // 应钳制为 7.0
        catching: 7.26, // 应钳制为 7.5
      },
    });

    const decoded = decodeWheelCapsule(code);
    expect(decoded.scores.throwing).toBe(7.0);
    expect(decoded.scores.catching).toBe(7.5);
  });

  it('纯空白或符号文本提取时不产生假阳性记录', () => {
    const empty1 = extractCapsulesFromText('   \n\t  \r\n  ');
    const empty2 = extractCapsulesFromText('### === --- @@@ !!!');
    expect(empty1.members).toHaveLength(0);
    expect(empty1.invalidCount).toBe(0);
    expect(empty2.members).toHaveLength(0);
    expect(empty2.invalidCount).toBe(0);
  });
});
