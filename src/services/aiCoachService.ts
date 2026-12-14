import type {
  AiReportRecord,
  AiUserSettings,
  AssessmentRecord,
  GoalSettingRecord,
  ParsedAiCoachOutput,
  PlayerProfile,
  HorizonChapter,
  MicroPact,
  FieldPulseNote,
} from '../types/domain';
import { ABILITIES } from '../constants/abilities';
import {
  DEFAULT_COACH_SYSTEM_PROMPT,
  getFreeGlmApiKey,
} from '../constants/aiProviders';
import { db } from '../db/database';
import { parseAiCoachOutput } from '../lib/aiParser';
import { calculateAssessmentMetrics } from '../lib/metrics';

/**
 * 流式 AI 教练调用配置契约
 */
export interface StreamAiCoachOptions {
  /** 当前待分析的评估记录 */
  assessment: AssessmentRecord;
  /** 可选的用户个人目标设定列表 */
  goalSettings?: GoalSettingRecord[];
  /** 可选的历史基准评估（用于对比成长与进退步） */
  comparisonAssessment?: AssessmentRecord | null;
  /** AI 服务商与连接参数配置 */
  userSettings: AiUserSettings;
  /** 是否强制重新生成（忽略本地已存在的 SHA-256 缓存） */
  forceRefresh?: boolean;
  /** 可选外部的中断控制器信号 */
  signal?: AbortSignal;
  /** 流式增量内容回调 (accumulatedText: 累计全文, newChunk: 本次微切片) */
  onChunk?: (accumulatedText: string, newChunk: string) => void;
  playerProfile?: PlayerProfile;
  currentChapter?: HorizonChapter;
  recentAssessments?: AssessmentRecord[];
  activeMicroPacts?: MicroPact[];
  recentFieldPulses?: FieldPulseNote[];
}

/**
 * 流式 AI 教练返回结果契约
 */
export interface StreamAiCoachResult {
  /** 完整的 AI 报告数据记录 */
  report: AiReportRecord;
  /** 结构化提取出的判词、摘要与推荐微焦点 */
  parsed: ParsedAiCoachOutput;
  /** 是否命中了本地纯离线缓存 */
  fromCache: boolean;
  /** 回写判词、摘要与灵魂一问后的最新评估记录（供调用方局部内存 patch，避免全库重读） */
  updatedAssessment: AssessmentRecord;
}

/**
 * 计算输入参数特征字符串的 SHA-256 散列值
 */
export async function computeInputHash(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const buffer = encoder.encode(data);

  if (
    typeof crypto !== 'undefined' &&
    crypto.subtle &&
    typeof crypto.subtle.digest === 'function'
  ) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
  }

  // 兜底微散列算法
  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    hash = (hash << 5) - hash + data.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(16, '0');
}

/**
 * 组装发送给大模型教练的 Prompt 正文（导出以便单元测试精准校验提示词质量）
 */
export function buildCoachUserPrompt(
  assessment: AssessmentRecord,
  goalSettings: GoalSettingRecord[] = [],
  comparisonAssessment?: AssessmentRecord | null,
  playerProfile?: PlayerProfile,
  currentChapter?: HorizonChapter,
  recentAssessments?: AssessmentRecord[],
  activeMicroPacts?: MicroPact[],
  recentFieldPulses?: FieldPulseNote[],
): string {
  const metrics = calculateAssessmentMetrics(assessment.scores, playerProfile?.role);
  const goalMap = new Map<string, GoalSettingRecord>();
  for (const g of goalSettings) {
    goalMap.set(g.abilityId, g);
  }

  const lines: string[] = [
    '## 选手自我评估基础信息',
    `- 评估类型: ${assessment.type === 'deep' ? '深度正念复盘 (Deep)' : '日常快速校准 (Quick)'}`,
    `- 评估时间: ${assessment.createdAt}`,
  ];
  if (currentChapter) {
    lines.push(`- 理想篇章: Chapter ${currentChapter.chapterNumber} - ${currentChapter.title}`);
  }
  lines.push(
    `- 场上角色: ${playerProfile?.role || '无明确角色'}`,
    `- 12项总分: ${metrics.totalScore} / 120 (保留1位小数)`,
    `- 12项总均分: ${metrics.averageScore} / 10`,
    `- 球员卡竞技总评 OVR: ${metrics.ovrScore} / 100`,
    `- 圆融度 Balance %: ${metrics.balanceScore}%`,
    `- 结构性短板(凹陷): ${metrics.structuralDents?.join(', ') || '无'}`,
    `- 四大维度分布: 身体 ATH ${metrics.categoryScores.athleticism} · 意识 AWR ${metrics.categoryScores.awareness} · 技术 TEC ${metrics.categoryScores.technique} · 心灵 MNT ${metrics.categoryScores.mind}`,
    '',
    '## 12项能力明细与随笔',
  );

  for (const ability of ABILITIES) {
    const score = assessment.scores[ability.id] ?? 0;
    const note = assessment.notes[ability.id]?.trim();
    const goal = goalMap.get(ability.id);

    let currentTierDesc = '';
    let tenGoalDesc = '';
    if (goal?.scoreDescriptions) {
      if (score >= 9 && goal.scoreDescriptions[10]) {
        // 达到 9 分及以上时仅输出一次 10 分理想锚点，避免与下方 10 分理想态重复拼接
        currentTierDesc = ` [10分理想: ${goal.scoreDescriptions[10]}]`;
      } else {
        if (score >= 6.5 && goal.scoreDescriptions[7]) {
          currentTierDesc = ` [7分目标: ${goal.scoreDescriptions[7]}]`;
        } else if (score >= 4 && goal.scoreDescriptions[5]) {
          currentTierDesc = ` [5分基准: ${goal.scoreDescriptions[5]}]`;
        } else if (goal.scoreDescriptions[3]) {
          currentTierDesc = ` [3分起步: ${goal.scoreDescriptions[3]}]`;
        }

        if (goal.scoreDescriptions[10]) {
          tenGoalDesc = ` [心中10分理想态: ${goal.scoreDescriptions[10]}]`;
        }
      }
    }

    let line = `- ${ability.nameZh} (${ability.pillar}): ${score.toFixed(1)}分${currentTierDesc}${tenGoalDesc}`;
    if (note) {
      line += `\n  随笔思考: "${note}"`;
    }
    lines.push(line);
  }

  if (assessment.overallNote?.trim()) {
    lines.push('', '## 本次评估选手整体感受随笔', `"${assessment.overallNote.trim()}"`);
  }

  if (comparisonAssessment) {
    const prevMetrics = calculateAssessmentMetrics(comparisonAssessment.scores, playerProfile?.role);
    lines.push(
      '',
      '## 历史基准评估对比数据',
      `- 上次评估时间: ${comparisonAssessment.createdAt}`,
      `- 上次总均分: ${prevMetrics.averageScore} (变化: ${(metrics.averageScore - prevMetrics.averageScore).toFixed(1)})`,
      `- 上次圆融度: ${prevMetrics.balanceScore}% (变化: ${metrics.balanceScore - prevMetrics.balanceScore}%)`,
    );
  }

  if (recentAssessments && recentAssessments.length > 0) {
    lines.push('', `## 最近 ${Math.min(3, recentAssessments.length)} 次评估摘要`);
    recentAssessments.slice(0, 3).forEach(a => {
      const m = calculateAssessmentMetrics(a.scores, playerProfile?.role);
      lines.push(`- ${a.createdAt}: 均分 ${m.averageScore}, 圆融度 ${m.balanceScore}%`);
    });
  }

  if (activeMicroPacts && activeMicroPacts.length > 0) {
    lines.push('', '## 当前执行中的微契约');
    activeMicroPacts.forEach(p => {
      lines.push(`- [PACT: ${p.abilityId} | ${p.cueAndAction}]`);
    });
  }

  if (recentFieldPulses && recentFieldPulses.length > 0) {
    lines.push('', '## 近期草地脉冲随记');
    recentFieldPulses.forEach(p => {
      lines.push(`- ${p.createdAt}: ${p.note}`);
    });
  }

  lines.push(
    '',
    '请基于上述数据，按照系统设定的结构要求输出专业温和的 Markdown 教练报告。首行切记输出 `> 【判词】：...`。',
  );

  return lines.join('\n');
}

/**
 * 调用流式 AI 飞盘教练服务
 * 支持输入指纹本地 IndexedDB 缓存命中、AbortSignal 随时取消及 HTTP 429 指数退避重试
 */
export async function streamAiCoachAnalysis(
  options: StreamAiCoachOptions,
): Promise<StreamAiCoachResult> {
  const {
    assessment,
    goalSettings = [],
    comparisonAssessment,
    userSettings,
    forceRefresh = false,
    signal,
    onChunk,
    playerProfile,
    currentChapter,
    recentAssessments,
    activeMicroPacts,
    recentFieldPulses,
  } = options;

  // 1. 组装输入提示词并计算指纹
  const userPrompt = buildCoachUserPrompt(
    assessment,
    goalSettings,
    comparisonAssessment,
    playerProfile,
    currentChapter,
    recentAssessments,
    activeMicroPacts,
    recentFieldPulses,
  );
  const systemPrompt =
    userSettings.customSystemPrompt?.trim() || DEFAULT_COACH_SYSTEM_PROMPT;

  const rawFingerprint = JSON.stringify({
    scores: assessment.scores,
    notes: assessment.notes,
    overallNote: assessment.overallNote ?? '',
    goalSettings,
    role: playerProfile?.role ?? '',
    chapterId: currentChapter?.id ?? '',
    comparisonId: comparisonAssessment?.id ?? '',
    activeMicroPacts: activeMicroPacts ?? [],
    recentFieldPulses: recentFieldPulses ?? [],
    providerId: userSettings.providerId,
    model: userSettings.model,
    systemPrompt,
  });

  const inputHash = await computeInputHash(rawFingerprint);

  // 2. 检查本地数据库是否已存在完成态缓存
  if (!forceRefresh) {
    const cached = await db.getAiReportByHash(inputHash);
    if (cached && cached.status === 'completed' && cached.content) {
      const parsed = parseAiCoachOutput(cached.content);
      onChunk?.(cached.content, cached.content);
      const cachedUpdatedAssessment: AssessmentRecord = {
        ...assessment,
        aiVerdict: parsed.verdict || assessment.aiVerdict,
        aiAnalysisSummary: parsed.summary || assessment.aiAnalysisSummary,
        aiAnalysisContent: cached.content,
        aiAnalysisGeneratedAt: cached.createdAt,
        ...(parsed.socraticQuestion
          ? { socraticQuestion: parsed.socraticQuestion }
          : {}),
      };
      return {
        report: cached,
        parsed,
        fromCache: true,
        updatedAssessment: cachedUpdatedAssessment,
      };
    }
  }

  // 3. 获取 API 密钥（严格禁止硬编码密钥）
  let effectiveApiKey = '';
  if (userSettings.providerId === 'glmFree') {
    effectiveApiKey = getFreeGlmApiKey();
    if (!effectiveApiKey) {
      const err = new Error(
        '未检测到内置免费通道密钥：请在「系统设置」中配置您个人的 API Key，或在构建环境中注入 VITE_GLM_FREE_KEY。 (Missing VITE_GLM_FREE_KEY)',
      );
      err.name = 'MISSING_FREE_GLM_KEY';
      throw err;
    }
  } else {
    effectiveApiKey =
      userSettings.customApiKeys?.[userSettings.providerId] || userSettings.apiKey || '';
    if (!effectiveApiKey.trim()) {
      throw new Error(
        `未配置「${userSettings.providerId}」的 API Key，请前往「系统设置」填写对应服务商的访问密钥。`,
      );
    }
  }

  // 4. 组装请求地址与参数
  const baseUrl = userSettings.baseUrl.replace(/\/+$/, '');
  const endpoint = userSettings.endpointPath.startsWith('/')
    ? userSettings.endpointPath
    : `/${userSettings.endpointPath}`;
  const requestUrl = `${baseUrl}${endpoint}`;

  const requestBody = {
    model: userSettings.model,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
    temperature: userSettings.temperature,
    max_tokens: userSettings.maxTokens,
    stream: true,
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${effectiveApiKey}`,
  };

  const startTime = Date.now();

  // 5. 执行带 429 重试机制的 fetch 请求
  let response: Response | null = null;
  let attempts = 0;
  const maxAttempts = 3;

  while (attempts < maxAttempts) {
    if (signal?.aborted) {
      throw new Error('AI 分析请求已取消');
    }
    attempts++;

    try {
      response = await fetch(requestUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(requestBody),
        signal,
      });

      if (response.status === 429 && attempts < maxAttempts) {
        const backoffMs = Math.pow(2, attempts) * 1000;
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }

      if (!response.ok) {
        const errBody = await response.text().catch(() => '');
        throw new Error(
          `AI 服务请求失败 (HTTP ${response.status} ${response.statusText}): ${errBody || '无详细错误'}`,
        );
      }

      break;
    } catch (err) {
      if (signal?.aborted) {
        throw new Error('AI 分析请求已取消');
      }
      if (attempts >= maxAttempts) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }

  if (!response || !response.ok) {
    throw new Error('AI 服务在多次尝试后未能响应有效数据');
  }

  // 6. 流式解析 SSE 数据流 (data: ...)
  const reader = response.body?.getReader();
  let accumulated = '';

  if (reader) {
    const decoder = new TextDecoder('utf-8');
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() ?? '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith(':')) continue;

          if (trimmed.startsWith('data:')) {
            const dataStr = trimmed.slice(5).trim();
            if (dataStr === '[DONE]') continue;

            try {
              const json = JSON.parse(dataStr);
              const deltaContent = json.choices?.[0]?.delta?.content;
              if (deltaContent && typeof deltaContent === 'string') {
                accumulated += deltaContent;
                onChunk?.(accumulated, deltaContent);
              }
            } catch {
              // 忽略不完整的 JSON 分段
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  } else {
    // 若环境不支持 reader 流，回退为全量文本解析
    const fullText = await response.text();
    accumulated = fullText;
    onChunk?.(accumulated, accumulated);
  }

  if (!accumulated.trim()) {
    throw new Error('AI 服务返回的内容为空，请稍后重试或检查模型设置');
  }

  // 7. 结构化解析输出
  const parsed = parseAiCoachOutput(accumulated);
  const generationTimeMs = Date.now() - startTime;

  // 8. 存入本地数据库
  const reportId = `report_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const reportRecord: AiReportRecord = {
    id: reportId,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    version: 2,
    assessmentId: assessment.id,
    inputHash,
    content: accumulated,
    status: 'completed',
    aiModel: userSettings.model,
    verdict: parsed.verdict || undefined,
    summary: parsed.summary || undefined,
    suggestedMicroFocusIds: parsed.suggestedMicroFocusIds,
    generationTimeMs,
    apiParameters: {
      providerId: userSettings.providerId,
      temperature: userSettings.temperature,
      maxTokens: userSettings.maxTokens,
    },
    tags: [assessment.type],
  };

  await db.saveAiReport(reportRecord);

  // 9. 同时将解析出的判词与报告回写至评估记录
  const updatedAssessment: AssessmentRecord = {
    ...assessment,
    aiVerdict: parsed.verdict || assessment.aiVerdict,
    aiAnalysisSummary: parsed.summary || assessment.aiAnalysisSummary,
    aiAnalysisContent: accumulated,
    aiAnalysisGeneratedAt: reportRecord.createdAt,
  };
  if (parsed.socraticQuestion) {
    updatedAssessment.socraticQuestion = parsed.socraticQuestion || assessment.socraticQuestion;
  }

  await db.saveAssessment(updatedAssessment);

  return {
    report: reportRecord,
    parsed,
    fromCache: false,
    updatedAssessment,
  };
}

/**
 * 请求教练针对玩家自省回复的单轮温暖回响（支持 SSE 流式增量回调，并平滑兼容非流式 JSON 响应）
 */
export async function requestSocraticFollowUp(options: {
  assessment: AssessmentRecord;
  question: string;
  playerReply: string;
  playerProfile?: PlayerProfile;
  userSettings: AiUserSettings;
  signal?: AbortSignal;
  onChunk?: (accumulatedText: string) => void;
}): Promise<string> {
  const { question, playerReply, playerProfile, userSettings, signal, onChunk } =
    options;

  let effectiveApiKey = '';
  if (userSettings.providerId === 'glmFree') {
    effectiveApiKey = getFreeGlmApiKey();
    if (!effectiveApiKey) {
      throw new Error('未检测到内置免费通道密钥');
    }
  } else {
    effectiveApiKey =
      userSettings.customApiKeys?.[userSettings.providerId] ||
      userSettings.apiKey ||
      '';
    if (!effectiveApiKey.trim()) {
      throw new Error(`未配置「${userSettings.providerId}」的 API Key`);
    }
  }

  const baseUrl = userSettings.baseUrl.replace(/\/+$/, '');
  const endpoint = userSettings.endpointPath.startsWith('/')
    ? userSettings.endpointPath
    : `/${userSettings.endpointPath}`;
  const requestUrl = `${baseUrl}${endpoint}`;

  const requestBody = {
    model: userSettings.model,
    messages: [
      {
        role: 'system',
        content: `你是一名温暖且充满洞察的极限飞盘教练。玩家刚刚针对你的苏格拉底提问做出了内省回复。请给出一段不超过160字的简短教练回响（不要再次提问，只需共情、肯定其反思并给出精神力量）。`,
      },
      {
        role: 'user',
        content: `【场上角色】：${playerProfile?.role || '未知'}\n【教练原提问】：${question}\n【玩家的内省回复】：${playerReply}`,
      },
    ],
    temperature: userSettings.temperature,
    max_tokens: 200,
    stream: true,
  };

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${effectiveApiKey}`,
  };

  const response = await fetch(requestUrl, {
    method: 'POST',
    headers,
    body: JSON.stringify(requestBody),
    signal,
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => '');
    throw new Error(
      `AI 服务请求失败 (HTTP ${response.status}): ${errBody || '无详细错误'}`,
    );
  }

  const contentType = (response.headers?.get?.('content-type') ?? '').toLowerCase();

  // 若服务端未开启流式而直接返回 JSON 载荷，优雅回退至标准 JSON 解析
  if (contentType.includes('application/json') || !response.body?.getReader) {
    const json = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const replyContent = json.choices?.[0]?.message?.content;
    if (!replyContent || typeof replyContent !== 'string') {
      throw new Error('未能正确解析大模型的回响响应');
    }
    const cleanText = replyContent.trim();
    onChunk?.(cleanText);
    return cleanText;
  }

  // 解析 SSE 流式响应，同时兼容无 content-type 却返回纯 JSON 的网关实现
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let rawFallback = '';
  let accumulated = '';
  let sawSseEvent = false;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      const chunkText = decoder.decode(value, { stream: true });
      rawFallback += chunkText;
      buffer += chunkText;

      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith(':')) {
          continue;
        }
        if (trimmed.startsWith('data:')) {
          sawSseEvent = true;
          const dataStr = trimmed.slice(5).trim();
          if (dataStr === '[DONE]') {
            continue;
          }
          try {
            const json = JSON.parse(dataStr) as {
              choices?: Array<{
                delta?: { content?: string };
                message?: { content?: string };
              }>;
            };
            const deltaContent =
              json.choices?.[0]?.delta?.content ??
              json.choices?.[0]?.message?.content;
            if (deltaContent && typeof deltaContent === 'string') {
              accumulated += deltaContent;
              onChunk?.(accumulated);
            }
          } catch {
            // 忽略半截 JSON 分片
          }
        }
      }
    }
  } finally {
    reader.releaseLock();
  }

  if (accumulated.trim()) {
    return accumulated.trim();
  }

  // 未收到 SSE 帧时尝试将完整响应体按标准 JSON 回退解析
  if (!sawSseEvent && rawFallback.trim()) {
    try {
      const json = JSON.parse(rawFallback) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const replyContent = json.choices?.[0]?.message?.content;
      if (replyContent && typeof replyContent === 'string') {
        const cleanText = replyContent.trim();
        onChunk?.(cleanText);
        return cleanText;
      }
    } catch {
      // 交由下方统一报错处理
    }
  }

  throw new Error('未能正确解析大模型的回响响应');
}
