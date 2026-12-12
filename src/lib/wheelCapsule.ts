import type {
  AbilityId,
  AssessmentRecord,
  PlayerProfile,
  PlayerRole,
  SynergyPair,
  TeamConstellationReport,
  TeamMemberCapsule,
  WheelCapsulePayload,
} from '../types/domain';
import { ABILITY_IDS } from '../types/domain';
import { ABILITY_MAP } from '../constants/abilities';
import {
  calculateAssessmentMetrics,
  clampAbilityScore,
  createEmptyScores,
} from './metrics';

/**
 * 胶囊编码参数接口
 */
export interface EncodeWheelCapsuleOptions {
  /** 评估记录（可选） */
  assessment?: Partial<AssessmentRecord>;
  /** 球员名片（可选） */
  playerProfile?: Partial<PlayerProfile>;
  /** 理想篇章序号 */
  chapterNumber?: number;
  /** 本周期锁定的 1~3 项微焦点能力 ID 列表 */
  activeMicroFocusIds?: string[];
  /** 球员昵称直接覆盖项 */
  nickname?: string;
  /** 背号直接覆盖项 */
  jerseyNumber?: string;
  /** 场上角色直接覆盖项 */
  role?: PlayerRole;
  /** 12 项得分映射直接覆盖项 */
  scores?: Record<string, number>;
  /** 评估日期 YYYY-MM-DD */
  dateStr?: string;
}

/**
 * UTF-8 安全的 Base64URL 编码（同时兼容浏览器与 Node.js / jsdom 环境）
 */
function utf8ToBase64Url(str: string): string {
  const maybeBuffer = (
    globalThis as unknown as {
      Buffer?: {
        from: (
          text: string,
          encoding: string,
        ) => { toString: (enc: string) => string };
      };
    }
  ).Buffer;
  if (typeof maybeBuffer !== 'undefined') {
    return maybeBuffer
      .from(str, 'utf8')
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
  }
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]!);
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
}

/**
 * UTF-8 安全的 Base64URL 解码（同时兼容浏览器与 Node.js / jsdom 环境）
 */
function base64UrlToUtf8(base64Url: string): string {
  let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const maybeBuffer = (
    globalThis as unknown as {
      Buffer?: {
        from: (
          text: string,
          encoding: string,
        ) => { toString: (enc: string) => string };
      };
    }
  ).Buffer;
  if (typeof maybeBuffer !== 'undefined') {
    return maybeBuffer.from(base64, 'base64').toString('utf8');
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * 将评估记录与球员名片编码为紧凑无状态的 UW3.<base64url> 胶囊字符串（Spec §4.5）
 */
export function encodeWheelCapsule(options: EncodeWheelCapsuleOptions): string {
  const nickname =
    (options.playerProfile?.nickname || options.nickname || '').trim() || '匿名盘友';
  const jerseyNumber = (
    options.playerProfile?.jerseyNumber ??
    options.jerseyNumber ??
    ''
  ).trim();
  const role = options.playerProfile?.role ?? options.role ?? '';
  const chapterNumber =
    options.chapterNumber ?? options.assessment?.chapterNumber;

  let dateStr = options.dateStr;
  if (!dateStr) {
    if (options.assessment?.createdAt) {
      dateStr = options.assessment.createdAt.slice(0, 10);
    } else {
      dateStr = new Date().toISOString().slice(0, 10);
    }
  }

  const rawScores = options.assessment?.scores ?? options.scores ?? {};
  const scoresArray = ABILITY_IDS.map((id) => clampAbilityScore(rawScores[id] ?? 0));

  const focusIds = (
    options.activeMicroFocusIds ??
    (options.assessment?.microFocusIds as AbilityId[] | undefined) ??
    []
  );
  const focusIndices = focusIds
    .map((id) => ABILITY_IDS.indexOf(id as AbilityId))
    .filter((idx) => idx >= 0);

  const payload: WheelCapsulePayload = {
    v: 3,
    n: nickname,
    d: dateStr,
    s: scoresArray,
  };

  if (jerseyNumber) {
    payload.j = jerseyNumber;
  }
  if (role) {
    payload.r = role;
  }
  if (chapterNumber !== undefined && chapterNumber > 0) {
    payload.c = chapterNumber;
  }
  if (focusIndices.length > 0) {
    payload.f = focusIndices;
  }

  const jsonStr = JSON.stringify(payload);
  const base64Url = utf8ToBase64Url(jsonStr);
  return `UW3.${base64Url}`;
}

/**
 * 将 UW3.<base64url> 胶囊码反序列化为完整的单名队员实体 TeamMemberCapsule（Spec §4.5）
 */
export function decodeWheelCapsule(code: string): TeamMemberCapsule {
  const cleanCode = code.trim();
  if (!cleanCode.startsWith('UW3.')) {
    throw new Error('胶囊格式错误：前缀必须为 UW3.');
  }

  const base64Url = cleanCode.slice(4);
  if (!base64Url) {
    throw new Error('胶囊载荷为空');
  }

  const jsonStr = base64UrlToUtf8(base64Url);
  let payload: WheelCapsulePayload;
  try {
    payload = JSON.parse(jsonStr) as WheelCapsulePayload;
  } catch {
    throw new Error('胶囊 JSON 解析失败');
  }

  if (
    !payload ||
    payload.v !== 3 ||
    !Array.isArray(payload.s) ||
    payload.s.length !== 12
  ) {
    throw new Error('胶囊载荷结构不符合 v3 规范');
  }

  const scores: Partial<Record<AbilityId, number>> = {};
  for (let i = 0; i < ABILITY_IDS.length; i++) {
    const id = ABILITY_IDS[i]!;
    scores[id] = clampAbilityScore(payload.s[i]);
  }

  const microFocusIds: AbilityId[] = (payload.f ?? [])
    .map((idx) => ABILITY_IDS[idx])
    .filter((id): id is AbilityId => Boolean(id));

  const nickname = (payload.n || '').trim() || '匿名盘友';
  const jerseyNumber = (payload.j || '').trim();
  const role: PlayerRole = payload.r || '';
  const chapterNumber = payload.c ?? 1;
  const dateStr = payload.d || new Date().toISOString().slice(0, 10);

  const metrics = calculateAssessmentMetrics(
    scores as Record<AbilityId, number>,
    role,
  );

  return {
    id: `${nickname}#${jerseyNumber}`,
    rawCode: cleanCode,
    nickname,
    jerseyNumber,
    role,
    chapterNumber,
    dateStr,
    scores: scores as Record<AbilityId, number>,
    microFocusIds,
    metrics,
  };
}

/**
 * 从混杂聊天记录的多行文本中自动批量提取轮子胶囊（Spec §4.5 微信群接龙提取器）
 * 按 `nickname#jerseyNumber` 去重（保留较新一条），并统计无效跳过数
 */
export function extractCapsulesFromText(text: string): {
  members: TeamMemberCapsule[];
  invalidCount: number;
} {
  const regex = /UW3\.[A-Za-z0-9_-]+/g;
  const matches = text.match(regex);

  if (!matches || matches.length === 0) {
    return { members: [], invalidCount: 0 };
  }

  let invalidCount = 0;
  const memberMap = new Map<string, TeamMemberCapsule>();

  for (const token of matches) {
    try {
      const member = decodeWheelCapsule(token);
      // 接龙去重：同一人（昵称+背号）以最新出现的有效记录为准
      memberMap.set(member.id, member);
    } catch {
      invalidCount++;
    }
  }

  return {
    members: Array.from(memberMap.values()),
    invalidCount,
  };
}

/**
 * 计算全队生态星盘合盘分析报告（Spec §4.5 球队星盘分析引擎）
 * 包含全队均分、位置细分均分、冬训共性待补强 Top 3 与无排行榜互补镜像搭档推荐
 */
export function computeTeamConstellation(
  members: TeamMemberCapsule[],
): TeamConstellationReport {
  if (members.length === 0) {
    const emptyScores = createEmptyScores(0);
    return {
      memberCount: 0,
      teamMeanScores: emptyScores,
      teamMetrics: calculateAssessmentMetrics(emptyScores),
      roleCounts: { Handler: 0, Cutter: 0, Hybrid: 0, Unset: 0 },
      roleMeanScores: {},
      collectiveStrengths: [],
      trainingPriorities: [],
      synergyPairs: [],
    };
  }

  const memberCount = members.length;

  // 1. 全队 12 项算术均分
  const teamMeanScores: Partial<Record<AbilityId, number>> = {};
  for (const id of ABILITY_IDS) {
    const sum = members.reduce((acc, m) => acc + (m.scores[id] ?? 0), 0);
    teamMeanScores[id] = Number((sum / memberCount).toFixed(1));
  }
  const resolvedTeamMean = teamMeanScores as Record<AbilityId, number>;
  const teamMetrics = calculateAssessmentMetrics(resolvedTeamMean);

  // 2. 位置角色分布统计
  const roleCounts: Record<'Handler' | 'Cutter' | 'Hybrid' | 'Unset', number> = {
    Handler: 0,
    Cutter: 0,
    Hybrid: 0,
    Unset: 0,
  };
  for (const m of members) {
    if (m.role === 'Handler') {
      roleCounts.Handler++;
    } else if (m.role === 'Cutter') {
      roleCounts.Cutter++;
    } else if (m.role === 'Hybrid') {
      roleCounts.Hybrid++;
    } else {
      roleCounts.Unset++;
    }
  }

  // 3. 各位置角色子群的 12 项均分
  const roleMeanScores: Partial<
    Record<'Handler' | 'Cutter' | 'Hybrid', Record<AbilityId, number>>
  > = {};
  const standardRoles: Array<'Handler' | 'Cutter' | 'Hybrid'> = [
    'Handler',
    'Cutter',
    'Hybrid',
  ];

  for (const role of standardRoles) {
    const roleMembers = members.filter((m) => m.role === role);
    if (roleMembers.length > 0) {
      const means: Partial<Record<AbilityId, number>> = {};
      for (const id of ABILITY_IDS) {
        const sum = roleMembers.reduce((acc, m) => acc + (m.scores[id] ?? 0), 0);
        means[id] = Number((sum / roleMembers.length).toFixed(1));
      }
      roleMeanScores[role] = means as Record<AbilityId, number>;
    }
  }

  // 4. 团队集体优势长板 Top 3 与冬训优先补强项 Top 3
  const sortedByStrength = [...ABILITY_IDS].sort(
    (a, b) => resolvedTeamMean[b] - resolvedTeamMean[a],
  );
  const collectiveStrengths = sortedByStrength.slice(0, 3);
  const trainingPriorities = [...sortedByStrength].reverse().slice(0, 3);

  // 5. 无排行榜互补镜像搭档推荐（Synergy Pairs）
  // 规则：若队员 A 在能力 k 上稳健（>= 7.0）且 k 属于 B 的微契约需求；若双方互补则优先评为双向镜像互助
  const synergyPairs: SynergyPair[] = [];

  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const a = members[i]!;
      const b = members[j]!;

      // A 可赋能 B 的能力项：A 得分 >= 7.0 且落在 B 的 microFocusIds 中
      const aHelpsBOn = (b.microFocusIds ?? []).filter(
        (id) => (a.scores[id] ?? 0) >= 7.0,
      );

      // B 可赋能 A 的能力项：B 得分 >= 7.0 且落在 A 的 microFocusIds 中
      const bHelpsAOn = (a.microFocusIds ?? []).filter(
        (id) => (b.scores[id] ?? 0) >= 7.0,
      );

      if (aHelpsBOn.length > 0 || bHelpsAOn.length > 0) {
        const isMutual = aHelpsBOn.length > 0 && bHelpsAOn.length > 0;
        const pairId = `${a.id}__${b.id}`;

        const aDisplayName = a.nickname + (a.jerseyNumber ? ` #${a.jerseyNumber}` : '');
        const bDisplayName = b.nickname + (b.jerseyNumber ? ` #${b.jerseyNumber}` : '');

        const aHelpNamesZh = aHelpsBOn.map((id) => ABILITY_MAP[id]?.nameZh ?? id).join('、');
        const bHelpNamesZh = bHelpsAOn.map((id) => ABILITY_MAP[id]?.nameZh ?? id).join('、');
        const aHelpNamesEn = aHelpsBOn.map((id) => ABILITY_MAP[id]?.nameEn ?? id).join(', ');
        const bHelpNamesEn = bHelpsAOn.map((id) => ABILITY_MAP[id]?.nameEn ?? id).join(', ');

        let summaryZh = '';
        let summaryEn = '';

        if (isMutual) {
          summaryZh = `${aDisplayName}（擅长 ${aHelpNamesZh}）与 ${bDisplayName}（擅长 ${bHelpNamesZh}）构成双向镜像互助搭档，热身与训练中可针对性相互带练。`;
          summaryEn = `${aDisplayName} (strong in ${aHelpNamesEn}) and ${bDisplayName} (strong in ${bHelpNamesEn}) form a mutual synergy pair for partner warm-ups.`;
        } else if (aHelpsBOn.length > 0) {
          summaryZh = `${aDisplayName} 可在 ${aHelpNamesZh} 上带动 ${bDisplayName} 热身结对，协助其攻克本周期微契约。`;
          summaryEn = `${aDisplayName} can mentor ${bDisplayName} on ${aHelpNamesEn} during partner drills to fulfill micro-pacts.`;
        } else {
          summaryZh = `${bDisplayName} 可在 ${bHelpNamesZh} 上带动 ${aDisplayName} 热身结对，协助其攻克本周期微契约。`;
          summaryEn = `${bDisplayName} can mentor ${aDisplayName} on ${bHelpNamesEn} during partner drills to fulfill micro-pacts.`;
        }

        synergyPairs.push({
          id: pairId,
          memberA: aDisplayName,
          memberB: bDisplayName,
          isMutual,
          aHelpsBOn,
          bHelpsAOn,
          summaryZh,
          summaryEn,
        });
      }
    }
  }

  // 排序：双向互助 (isMutual) 优先排前，其次按互助能力项总数从多到少排列
  synergyPairs.sort((p1, p2) => {
    if (p1.isMutual !== p2.isMutual) {
      return p1.isMutual ? -1 : 1;
    }
    const count1 = p1.aHelpsBOn.length + p1.bHelpsAOn.length;
    const count2 = p2.aHelpsBOn.length + p2.bHelpsAOn.length;
    return count2 - count1;
  });

  return {
    memberCount,
    teamMeanScores: resolvedTeamMean,
    teamMetrics,
    roleCounts,
    roleMeanScores,
    collectiveStrengths,
    trainingPriorities,
    synergyPairs,
  };
}

/**
 * 6 名具有鲜明极限飞盘战术定位的预设样本队员胶囊码（Spec §4.5，供球队星盘一键体验）
 * 包含 2 名 Handler、3 名 Cutter 与 1 名 Hybrid
 */
export const SAMPLE_TEAM_CAPSULES: readonly string[] = [
  // 1. 阿飞 (#25 Handler)
  encodeWheelCapsule({
    nickname: '阿飞',
    jerseyNumber: '25',
    role: 'Handler',
    chapterNumber: 2,
    dateStr: '2026-12-10',
    scores: {
      running_jumping: 5.5,
      agility: 7.0,
      endurance: 6.5,
      spatial_awareness: 8.0,
      timing: 8.0,
      game_iq: 8.5,
      throwing: 9.0,
      catching: 7.5,
      marking: 7.5,
      defending: 6.0,
      teamwork: 8.5,
      mentality: 8.0,
    },
    activeMicroFocusIds: ['marking', 'defending'],
  }),

  // 2. 小风 (#11 Cutter)
  encodeWheelCapsule({
    nickname: '小风',
    jerseyNumber: '11',
    role: 'Cutter',
    chapterNumber: 2,
    dateStr: '2026-12-11',
    scores: {
      running_jumping: 9.0,
      agility: 8.5,
      endurance: 8.0,
      spatial_awareness: 8.0,
      timing: 8.0,
      game_iq: 7.0,
      throwing: 5.5,
      catching: 8.5,
      marking: 6.5,
      defending: 8.0,
      teamwork: 8.0,
      mentality: 7.5,
    },
    activeMicroFocusIds: ['throwing', 'marking'],
  }),

  // 3. 老K (#7 Handler)
  encodeWheelCapsule({
    nickname: '老K',
    jerseyNumber: '7',
    role: 'Handler',
    chapterNumber: 3,
    dateStr: '2026-12-09',
    scores: {
      running_jumping: 5.0,
      agility: 6.5,
      endurance: 6.0,
      spatial_awareness: 8.5,
      timing: 8.5,
      game_iq: 9.0,
      throwing: 9.5,
      catching: 7.0,
      marking: 8.0,
      defending: 5.5,
      teamwork: 9.0,
      mentality: 9.0,
    },
    activeMicroFocusIds: ['defending', 'endurance'],
  }),

  // 4. 木木 (#88 Cutter)
  encodeWheelCapsule({
    nickname: '木木',
    jerseyNumber: '88',
    role: 'Cutter',
    chapterNumber: 1,
    dateStr: '2026-12-08',
    scores: {
      running_jumping: 8.5,
      agility: 8.0,
      endurance: 7.5,
      spatial_awareness: 7.5,
      timing: 7.5,
      game_iq: 6.5,
      throwing: 6.0,
      catching: 8.0,
      marking: 7.0,
      defending: 8.5,
      teamwork: 7.5,
      mentality: 7.0,
    },
    activeMicroFocusIds: ['spatial_awareness', 'timing'],
  }),

  // 5. 晨晨 (#33 Cutter)
  encodeWheelCapsule({
    nickname: '晨晨',
    jerseyNumber: '33',
    role: 'Cutter',
    chapterNumber: 2,
    dateStr: '2026-12-10',
    scores: {
      running_jumping: 8.0,
      agility: 7.5,
      endurance: 8.5,
      spatial_awareness: 8.5,
      timing: 8.0,
      game_iq: 7.5,
      throwing: 6.5,
      catching: 7.5,
      marking: 6.5,
      defending: 7.5,
      teamwork: 8.5,
      mentality: 8.0,
    },
    activeMicroFocusIds: ['catching', 'throwing'],
  }),

  // 6. 远航 (#00 Hybrid)
  encodeWheelCapsule({
    nickname: '远航',
    jerseyNumber: '00',
    role: 'Hybrid',
    chapterNumber: 2,
    dateStr: '2026-12-12',
    scores: {
      running_jumping: 7.5,
      agility: 7.5,
      endurance: 7.5,
      spatial_awareness: 8.0,
      timing: 8.0,
      game_iq: 8.0,
      throwing: 8.0,
      catching: 8.0,
      marking: 7.5,
      defending: 7.5,
      teamwork: 8.5,
      mentality: 8.0,
    },
    activeMicroFocusIds: ['game_iq', 'timing'],
  }),
];
