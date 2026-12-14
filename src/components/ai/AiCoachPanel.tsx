import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  KeyRound,
  MessageCircleHeart,
  RefreshCw,
  Save,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  AbilityId,
  AssessmentRecord,
  MicroPact,
  ParsedAiCoachOutput,
} from '../../types/domain';
import { ABILITIES, ABILITY_MAP } from '../../constants/abilities';
import { createTranslator } from '../../constants/i18n';
import { useApp } from '../../context/AppContext';
import { parseAiCoachOutput } from '../../lib/aiParser';
import { IncrementalMarkdown } from '../../lib/lightMarkdown';
import {
  requestSocraticFollowUp,
  streamAiCoachAnalysis,
} from '../../services/aiCoachService';

/**
 * 流式阶段极轻量首行判词探测（仅在首行换行到达后截取第一行，避免流式期间反复执行完整正则解析）
 */
function extractStreamingFirstLineVerdict(markdown: string): string {
  const newlineIdx = markdown.indexOf('\n');
  if (newlineIdx === -1) {
    return '';
  }
  const firstLine = markdown.slice(0, newlineIdx).trim();
  const match =
    /^(?:>\s*)?(?:\*\*)?(?:【判词】|判词)[：:]\s*(.+?)(?:\*\*)?$/.exec(
      firstLine,
    );
  if (!match?.[1]) {
    return '';
  }
  return match[1]
    .trim()
    .replace(/^[“"「『《]+|[”"」』》]+$/g, '')
    .trim()
    .slice(0, 35);
}

export interface AiCoachPanelProps {
  /** 当前评估记录 */
  assessment: AssessmentRecord;
  /** 可选上一次基准评估记录（供历史对比洞察使用） */
  comparisonAssessment?: AssessmentRecord | null;
}

/**
 * AI 飞盘正念教练面板组件（v3 苏格拉底全上下文版）
 * 支持：
 * 1. 全上下文注入（场上角色、当前篇章、10分+当前档双锚点、近 3 次趋势、上周期微契约与草地脉冲）；
 * 2. 一句判词（<=35字）行内点击润色并同步至分享海报；
 * 3. 苏格拉底「教练灵魂一问」独立文楷引言卡片，支持纯本地离线保存玩家自省回应，或在线请求教练 1 轮温暖回响；
 * 4. 结构化微契约提案展示与一键采纳（连同具体场景触发微动作落入主页）。
 */
export function AiCoachPanel({
  assessment,
  comparisonAssessment = null,
}: AiCoachPanelProps) {
  const {
    assessments,
    preferences,
    goalSettings,
    aiSettings,
    playerProfile,
    currentChapter,
    activeMicroFocusIds,
    activeMicroPacts,
    fieldPulses,
    setActiveMicroFocusIds,
    saveMicroPacts,
    updateAssessmentVerdict,
    saveAssessmentReflection,
    patchAssessmentRecord,
    navigate,
  } = useApp();

  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);

  const [isEditingVerdict, setIsEditingVerdict] = useState<boolean>(false);
  const [verdictDraft, setVerdictDraft] = useState<string>(
    assessment.aiVerdict ?? '',
  );
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [streamMarkdown, setStreamMarkdown] = useState<string>(
    assessment.aiAnalysisContent ?? '',
  );
  const [isExpanded, setIsExpanded] = useState<boolean>(
    Boolean(assessment.aiAnalysisContent),
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isMissingKeyError, setIsMissingKeyError] = useState<boolean>(false);
  const [adoptedFeedback, setAdoptedFeedback] = useState<boolean>(false);

  // 苏格拉底灵魂一问：玩家内心回应与教练单轮回响状态
  const [socraticReplyDraft, setSocraticReplyDraft] = useState<string>(
    assessment.socraticReply ?? '',
  );
  const [localCoachFollowUp, setLocalCoachFollowUp] = useState<string>(
    assessment.coachFollowUp ?? '',
  );
  const [replySavedFeedback, setReplySavedFeedback] = useState<boolean>(false);
  const [isFollowingUp, setIsFollowingUp] = useState<boolean>(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const followUpAbortRef = useRef<AbortController | null>(null);
  // 帧级节流缓冲：将高频 SSE token 合并为每帧至多一次 React 状态提交
  const pendingStreamTextRef = useRef<string | null>(null);
  const streamRafIdRef = useRef<number>(0);
  const pendingFollowUpTextRef = useRef<string | null>(null);
  const followUpRafIdRef = useRef<number>(0);

  // 当外部切换评估记录时同步全部本地草稿状态
  useEffect(() => {
    setVerdictDraft(assessment.aiVerdict ?? '');
    setStreamMarkdown(assessment.aiAnalysisContent ?? '');
    setSocraticReplyDraft(assessment.socraticReply ?? '');
    setLocalCoachFollowUp(assessment.coachFollowUp ?? '');
    setIsEditingVerdict(false);
    setErrorMsg(null);
    setIsMissingKeyError(false);
    setAdoptedFeedback(false);
    setReplySavedFeedback(false);
    setFollowUpError(null);
  }, [
    assessment.id,
    assessment.aiVerdict,
    assessment.aiAnalysisContent,
    assessment.socraticReply,
    assessment.coachFollowUp,
  ]);

  // 组件卸载时清理进行中的流式请求与挂起的帧回调
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      followUpAbortRef.current?.abort();
      if (streamRafIdRef.current !== 0 && typeof window !== 'undefined') {
        window.cancelAnimationFrame(streamRafIdRef.current);
        streamRafIdRef.current = 0;
      }
      if (followUpRafIdRef.current !== 0 && typeof window !== 'undefined') {
        window.cancelAnimationFrame(followUpRafIdRef.current);
        followUpRafIdRef.current = 0;
      }
    };
  }, []);

  // 流式输出期间延迟完整解析，仅做 O(1) 首行判词探测；流式完成后执行一次完整结构化解析
  const parsedOutput = useMemo<ParsedAiCoachOutput>(() => {
    if (isGenerating) {
      return {
        verdict: extractStreamingFirstLineVerdict(streamMarkdown),
        summary: '',
        suggestedMicroFocusIds: [],
        socraticQuestion: '',
        suggestedMicroPacts: [],
        markdown: streamMarkdown,
      };
    }
    return parseAiCoachOutput(streamMarkdown);
  }, [isGenerating, streamMarkdown]);

  // 解析有效的苏格拉底灵魂一问（优先取当前 Markdown 解析结果，回退取已持久化字段）
  const effectiveSocraticQuestion = useMemo(() => {
    return (
      parsedOutput.socraticQuestion.trim() ||
      (assessment.socraticQuestion ?? '').trim()
    );
  }, [assessment.socraticQuestion, parsedOutput.socraticQuestion]);

  // 若 AI 尚未输出推荐能力，回退提取当前得分最低的 2 项短板能力作为温和建议
  const recommendedFocusIds = useMemo<AbilityId[]>(() => {
    if (parsedOutput.suggestedMicroPacts.length > 0) {
      return parsedOutput.suggestedMicroPacts.map((item) => item.abilityId);
    }
    if (parsedOutput.suggestedMicroFocusIds.length > 0) {
      return parsedOutput.suggestedMicroFocusIds;
    }
    if (assessment.microFocusIds && assessment.microFocusIds.length > 0) {
      const valid = assessment.microFocusIds.filter(
        (id): id is AbilityId => id in ABILITY_MAP,
      );
      if (valid.length > 0) {
        return valid.slice(0, 3);
      }
    }
    return [...ABILITIES]
      .sort(
        (a, b) =>
          (assessment.scores[a.id] ?? 0) - (assessment.scores[b.id] ?? 0),
      )
      .slice(0, 2)
      .map((item) => item.id);
  }, [
    assessment.microFocusIds,
    assessment.scores,
    parsedOutput.suggestedMicroFocusIds,
    parsedOutput.suggestedMicroPacts,
  ]);

  const effectiveVerdict =
    assessment.aiVerdict?.trim() ||
    parsedOutput.verdict ||
    (lang === 'zh'
      ? '看见当下的轮廓，是为了更从容地走向圆融。'
      : 'Seeing your present contour clearly is the quiet path toward balance.');

  // 保存手动编辑的判词
  const handleSaveVerdict = async (): Promise<void> => {
    const trimmed = verdictDraft.trim().slice(0, 35);
    await updateAssessmentVerdict(assessment.id, trimmed);
    setVerdictDraft(trimmed);
    setIsEditingVerdict(false);
  };

  // 触发或重新触发流式全上下文 AI 教练复盘
  const handleRunAnalysis = async (forceRefresh = false): Promise<void> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (streamRafIdRef.current !== 0 && typeof window !== 'undefined') {
      window.cancelAnimationFrame(streamRafIdRef.current);
      streamRafIdRef.current = 0;
    }
    pendingStreamTextRef.current = null;

    setIsGenerating(true);
    setIsExpanded(true);
    setErrorMsg(null);
    setIsMissingKeyError(false);
    if (forceRefresh || !streamMarkdown) {
      setStreamMarkdown('');
    }

    try {
      const result = await streamAiCoachAnalysis({
        assessment,
        goalSettings,
        comparisonAssessment,
        userSettings: aiSettings,
        playerProfile,
        currentChapter,
        recentAssessments: assessments.slice(0, 3),
        activeMicroPacts,
        recentFieldPulses: fieldPulses.slice(0, 8),
        forceRefresh,
        signal: controller.signal,
        onChunk: (accumulatedText) => {
          pendingStreamTextRef.current = accumulatedText;
          if (streamRafIdRef.current === 0) {
            if (
              typeof window !== 'undefined' &&
              typeof window.requestAnimationFrame === 'function'
            ) {
              streamRafIdRef.current = window.requestAnimationFrame(() => {
                streamRafIdRef.current = 0;
                const latest = pendingStreamTextRef.current;
                if (latest !== null) {
                  setStreamMarkdown(latest);
                }
              });
            } else {
              setStreamMarkdown(accumulatedText);
            }
          }
        },
      });

      // 流式结束后立即取消未执行帧回调并直刷完整终稿，避免尾部字符丢失
      if (streamRafIdRef.current !== 0 && typeof window !== 'undefined') {
        window.cancelAnimationFrame(streamRafIdRef.current);
        streamRafIdRef.current = 0;
      }
      pendingStreamTextRef.current = null;

      setStreamMarkdown(result.report.content);
      if (result.parsed.verdict) {
        setVerdictDraft(result.parsed.verdict);
      }
      // 仅对单条评估记录做内存级局部 patch，彻底消除全库重读开销
      patchAssessmentRecord(result.updatedAssessment);
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      const errorObj = err instanceof Error ? err : new Error(String(err));
      const missingKey =
        errorObj.name === 'MISSING_FREE_GLM_KEY' ||
        errorObj.message.includes('API Key') ||
        errorObj.message.includes('VITE_GLM_FREE_KEY');
      setIsMissingKeyError(missingKey);
      setErrorMsg(errorObj.message || t('aiCoachError'));
    } finally {
      if (abortRef.current === controller) {
        if (streamRafIdRef.current !== 0 && typeof window !== 'undefined') {
          window.cancelAnimationFrame(streamRafIdRef.current);
          streamRafIdRef.current = 0;
        }
        setIsGenerating(false);
        abortRef.current = null;
      }
    }
  };

  const handleStopGeneration = (): void => {
    abortRef.current?.abort();
    abortRef.current = null;
    if (streamRafIdRef.current !== 0 && typeof window !== 'undefined') {
      window.cancelAnimationFrame(streamRafIdRef.current);
      streamRafIdRef.current = 0;
    }
    if (pendingStreamTextRef.current !== null) {
      setStreamMarkdown(pendingStreamTextRef.current);
      pendingStreamTextRef.current = null;
    }
    setIsGenerating(false);
  };

  // 纯本地保存玩家对「灵魂一问」的内心自省回应（零网络/零密钥永久可用）
  const handleSaveSocraticReply = async (): Promise<void> => {
    const cleanReply = socraticReplyDraft.trim();
    await saveAssessmentReflection(assessment.id, {
      socraticQuestion: effectiveSocraticQuestion || undefined,
      socraticReply: cleanReply,
    });
    setReplySavedFeedback(true);
    setTimeout(() => {
      setReplySavedFeedback(false);
    }, 2400);
  };

  // 请求 AI 教练对玩家的自省回应做一轮温暖回响点拨
  const handleAskCoachFollowUp = async (): Promise<void> => {
    const cleanReply = socraticReplyDraft.trim();
    if (!cleanReply || !effectiveSocraticQuestion || isFollowingUp) {
      return;
    }

    followUpAbortRef.current?.abort();
    const controller = new AbortController();
    followUpAbortRef.current = controller;

    if (followUpRafIdRef.current !== 0 && typeof window !== 'undefined') {
      window.cancelAnimationFrame(followUpRafIdRef.current);
      followUpRafIdRef.current = 0;
    }
    pendingFollowUpTextRef.current = null;

    setIsFollowingUp(true);
    setFollowUpError(null);

    try {
      // 先将玩家自省内容本地落盘，确保即便无密钥或断网亦绝不丢失
      await saveAssessmentReflection(assessment.id, {
        socraticQuestion: effectiveSocraticQuestion,
        socraticReply: cleanReply,
      });

      const followUpText = await requestSocraticFollowUp({
        assessment,
        question: effectiveSocraticQuestion,
        playerReply: cleanReply,
        playerProfile,
        userSettings: aiSettings,
        signal: controller.signal,
        onChunk: (accumulatedText) => {
          pendingFollowUpTextRef.current = accumulatedText;
          if (followUpRafIdRef.current === 0) {
            if (
              typeof window !== 'undefined' &&
              typeof window.requestAnimationFrame === 'function'
            ) {
              followUpRafIdRef.current = window.requestAnimationFrame(() => {
                followUpRafIdRef.current = 0;
                const latest = pendingFollowUpTextRef.current;
                if (latest !== null) {
                  setLocalCoachFollowUp(latest);
                }
              });
            } else {
              setLocalCoachFollowUp(accumulatedText);
            }
          }
        },
      });

      if (followUpRafIdRef.current !== 0 && typeof window !== 'undefined') {
        window.cancelAnimationFrame(followUpRafIdRef.current);
        followUpRafIdRef.current = 0;
      }
      pendingFollowUpTextRef.current = null;

      setLocalCoachFollowUp(followUpText);
      await saveAssessmentReflection(assessment.id, {
        socraticQuestion: effectiveSocraticQuestion,
        socraticReply: cleanReply,
        coachFollowUp: followUpText,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        return;
      }
      const errorObj = err instanceof Error ? err : new Error(String(err));
      setFollowUpError(errorObj.message || t('aiCoachError'));
    } finally {
      if (followUpAbortRef.current === controller) {
        if (followUpRafIdRef.current !== 0 && typeof window !== 'undefined') {
          window.cancelAnimationFrame(followUpRafIdRef.current);
          followUpRafIdRef.current = 0;
        }
        setIsFollowingUp(false);
        followUpAbortRef.current = null;
      }
    }
  };

  // 一键采纳推荐项为本周期场上微契约（若有结构化微动作则连同 cueAndAction 一并持久化）
  const handleAdoptMicroPacts = async (): Promise<void> => {
    if (parsedOutput.suggestedMicroPacts.length > 0) {
      const nowIso = new Date().toISOString();
      const nextPacts: MicroPact[] = parsedOutput.suggestedMicroPacts
        .slice(0, 3)
        .map((item) => ({
          abilityId: item.abilityId,
          cueAndAction: item.cueAndAction,
          createdAt: nowIso,
        }));
      await saveMicroPacts(nextPacts);
    } else if (recommendedFocusIds.length > 0) {
      await setActiveMicroFocusIds(recommendedFocusIds);
    } else {
      return;
    }

    setAdoptedFeedback(true);
    setTimeout(() => {
      setAdoptedFeedback(false);
    }, 2400);
  };

  // 判断当前主页激活的微契约是否已与推荐提案完全一致
  const isAlreadyMatchingPacts = useMemo(() => {
    if (parsedOutput.suggestedMicroPacts.length > 0) {
      const target = parsedOutput.suggestedMicroPacts.slice(0, 3);
      if (target.length !== activeMicroPacts.length) {
        return false;
      }
      return target.every((proposal) =>
        activeMicroPacts.some(
          (active) =>
            active.abilityId === proposal.abilityId &&
            active.cueAndAction === proposal.cueAndAction,
        ),
      );
    }
    return (
      recommendedFocusIds.length > 0 &&
      recommendedFocusIds.length === activeMicroFocusIds.length &&
      recommendedFocusIds.every((id) => activeMicroFocusIds.includes(id))
    );
  }, [
    activeMicroFocusIds,
    activeMicroPacts,
    parsedOutput.suggestedMicroPacts,
    recommendedFocusIds,
  ]);

  return (
    <section
      className="surface-card p-5 sm:p-6 space-y-5"
      aria-label={t('aiCoachTitle')}
    >
      {/* 顶部标题栏与生成/重算操作按钮 */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              color: 'var(--brand-accent)',
            }}
          >
            <Sparkles size={17} strokeWidth={1.75} />
          </span>
          <div>
            <h3 className="text-base font-semibold tracking-tight text-[var(--text-primary)]">
              {t('aiCoachTitle')}
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              {lang === 'zh'
                ? `当前模型：${aiSettings.model} · 纯本地缓存与隐私保护`
                : `Model: ${aiSettings.model} · Local IndexedDB privacy`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isGenerating ? (
            <button
              type="button"
              onClick={handleStopGeneration}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
              style={{
                borderColor: 'var(--border-strong)',
                backgroundColor: 'var(--bg-subtle)',
                color: 'var(--text-primary)',
              }}
            >
              <Square size={13} strokeWidth={1.75} />
              <span>{lang === 'zh' ? '停止生成' : 'Stop'}</span>
            </button>
          ) : streamMarkdown ? (
            <>
              <button
                type="button"
                onClick={() => {
                  void handleRunAnalysis(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors hover:opacity-90"
                style={{
                  borderColor: 'var(--border-subtle)',
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <RefreshCw size={13} strokeWidth={1.75} />
                <span>{t('aiCoachRegenerate')}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsExpanded((prev) => !prev)}
                className="inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              >
                <span>
                  {isExpanded
                    ? lang === 'zh'
                      ? '收起报告'
                      : 'Collapse'
                    : lang === 'zh'
                      ? '展开完整复盘'
                      : 'Read Full Review'}
                </span>
                {isExpanded ? (
                  <ChevronUp size={14} strokeWidth={1.75} />
                ) : (
                  <ChevronDown size={14} strokeWidth={1.75} />
                )}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                void handleRunAnalysis(false);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-92"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--bg-surface)',
              }}
            >
              <Sparkles size={14} strokeWidth={1.75} />
              <span>{t('aiCoachGenerate')}</span>
            </button>
          )}
        </div>
      </div>

      {/* 专属一句判词条（霞鹜文楷排版，支持行内点击修改并同步至球员卡） */}
      <div
        className="rounded-xl p-4 transition-colors"
        style={{
          backgroundColor: 'var(--bg-subtle)',
          borderLeft: '3px solid var(--brand-accent)',
        }}
      >
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            {lang === 'zh'
              ? '球员专属一句判词（同步至分享海报 · ≤35字）'
              : 'Player Verdict Maxim (Synced to Share Card · ≤35 chars)'}
          </span>
          {!isEditingVerdict && (
            <button
              type="button"
              onClick={() => {
                setVerdictDraft(
                  assessment.aiVerdict ?? parsedOutput.verdict ?? '',
                );
                setIsEditingVerdict(true);
              }}
              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Edit3 size={12} strokeWidth={1.75} />
              <span>{lang === 'zh' ? '润色判词' : 'Edit'}</span>
            </button>
          )}
        </div>

        {isEditingVerdict ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                maxLength={35}
                value={verdictDraft}
                onChange={(e) => setVerdictDraft(e.target.value.slice(0, 35))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    void handleSaveVerdict();
                  } else if (e.key === 'Escape') {
                    setIsEditingVerdict(false);
                  }
                }}
                placeholder={t('shareVerdictPlaceholder')}
                className="font-editorial w-full rounded-lg border px-3 py-2 pr-14 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-strong)',
                  color: 'var(--text-primary)',
                }}
                autoFocus
              />
              <span className="font-mono-tabular pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[var(--text-muted)]">
                {verdictDraft.length}/35
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  void handleSaveVerdict();
                }}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-medium"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--bg-surface)',
                }}
              >
                <Check size={13} strokeWidth={1.75} />
                <span>{t('save')}</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEditingVerdict(false)}
                className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-2 text-xs"
                style={{
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)',
                }}
              >
                <X size={13} strokeWidth={1.75} />
                <span>{t('cancel')}</span>
              </button>
            </div>
          </div>
        ) : (
          <p
            onClick={() => {
              setVerdictDraft(
                assessment.aiVerdict ?? parsedOutput.verdict ?? '',
              );
              setIsEditingVerdict(true);
            }}
            title={lang === 'zh' ? '点击编辑专属判词' : 'Click to edit verdict'}
            className="font-editorial cursor-pointer text-base sm:text-lg leading-relaxed text-[var(--text-primary)]"
          >
            “{effectiveVerdict}”
          </p>
        )}
      </div>

      {/* 缺失 API Key 或请求错误温和引导提示 */}
      {errorMsg && (
        <div
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 text-sm"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="space-y-1">
            <p className="font-medium text-[var(--text-primary)]">
              {isMissingKeyError ? t('aiCoachMissingKey') : t('aiCoachError')}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{errorMsg}</p>
          </div>
          {isMissingKeyError && (
            <button
              type="button"
              onClick={() => navigate('settings')}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--brand-accent)',
                color: 'var(--bg-surface)',
              }}
            >
              <KeyRound size={14} strokeWidth={1.75} />
              <span>
                {lang === 'zh' ? '前往设置 API Key' : 'Configure API Key'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* 流式生成进度与完整 Markdown 教练复盘阅读器 */}
      {isGenerating && !streamMarkdown && (
        <div className="flex items-center gap-2.5 py-4 text-sm text-[var(--text-secondary)]">
          <RefreshCw size={15} strokeWidth={1.75} className="animate-spin" />
          <span>{t('aiCoachGenerating')}</span>
        </div>
      )}

      {isExpanded && streamMarkdown && (
        <div
          className="rounded-xl border p-4 sm:p-5 text-sm leading-7 text-[var(--text-primary)] space-y-3"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <IncrementalMarkdown
            content={streamMarkdown}
            variant="coach"
            className="space-y-3"
          />
          {isGenerating && (
            <div className="flex items-center gap-2 pt-2 text-xs text-[var(--text-muted)]">
              <span
                className="inline-block h-2 w-2 animate-pulse rounded-full"
                style={{ backgroundColor: 'var(--brand-accent)' }}
              />
              <span>
                {lang === 'zh' ? '正在流式撰写...' : 'Streaming insights...'}
              </span>
            </div>
          )}
        </div>
      )}

      {/* 苏格拉底「教练灵魂一问（Socratic Mirror）」文楷引言与自省对话闭环 */}
      {effectiveSocraticQuestion && (
        <div
          className="rounded-xl border p-4 sm:p-5 space-y-4"
          style={{
            backgroundColor: 'var(--bg-subtle)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--brand-accent)]">
              <MessageCircleHeart size={15} strokeWidth={1.75} />
              <span>{t('socraticCardTitle')}</span>
            </div>
            <blockquote
              className="font-editorial border-l-2 pl-3.5 text-base sm:text-lg leading-relaxed text-[var(--text-primary)]"
              style={{ borderColor: 'var(--brand-accent)' }}
            >
              “{effectiveSocraticQuestion}”
            </blockquote>
          </div>

          {/* 玩家本地自省回应框（离线永久可存） */}
          <div className="space-y-2.5">
            <label
              htmlFor={`socratic-reply-${assessment.id}`}
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              {t('socraticReplyLabel')}
            </label>
            <textarea
              id={`socratic-reply-${assessment.id}`}
              rows={3}
              value={socraticReplyDraft}
              onChange={(e) => setSocraticReplyDraft(e.target.value)}
              placeholder={t('socraticReplyPlaceholder')}
              className="font-editorial w-full rounded-xl border p-3 text-sm outline-none transition-colors"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)',
              }}
            />

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    void handleSaveSocraticReply();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {replySavedFeedback ? (
                    <Check size={13} strokeWidth={2} />
                  ) : (
                    <Save size={13} strokeWidth={1.75} />
                  )}
                  <span>
                    {replySavedFeedback
                      ? t('socraticReplySaved')
                      : t('socraticSaveReply')}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!socraticReplyDraft.trim() || isFollowingUp}
                  onClick={() => {
                    void handleAskCoachFollowUp();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-opacity disabled:opacity-45"
                  style={{
                    backgroundColor: 'var(--brand-accent)',
                    color: 'var(--bg-surface)',
                  }}
                >
                  {isFollowingUp ? (
                    <RefreshCw
                      size={13}
                      strokeWidth={1.75}
                      className="animate-spin"
                    />
                  ) : (
                    <Sparkles size={13} strokeWidth={1.75} />
                  )}
                  <span>
                    {isFollowingUp
                      ? t('socraticCoachFollowingUp')
                      : t('socraticAskCoachFollowUp')}
                  </span>
                </button>
              </div>
            </div>

            {followUpError && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs text-[var(--text-secondary)]" style={{ borderColor: 'var(--border-subtle)', backgroundColor: 'var(--bg-surface)' }}>
                <span>{followUpError}</span>
                <button
                  type="button"
                  onClick={() => navigate('settings')}
                  className="font-semibold underline"
                  style={{ color: 'var(--brand-accent)' }}
                >
                  {lang === 'zh' ? '配置 API Key' : 'API Settings'}
                </button>
              </div>
            )}
          </div>

          {/* 教练单轮温暖点拨回响 */}
          {(localCoachFollowUp || assessment.coachFollowUp) && (
            <div
              className="rounded-xl border p-3.5 space-y-1.5"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="text-[11px] font-semibold text-[var(--brand-accent)]">
                {t('socraticCoachFollowUpTitle')}
              </div>
              <p className="font-editorial text-sm leading-relaxed text-[var(--text-primary)]">
                {localCoachFollowUp || assessment.coachFollowUp}
              </p>
            </div>
          )}
        </div>
      )}

      {/* 本周期微契约提案展示与一键采纳栏 */}
      {recommendedFocusIds.length > 0 && (
        <div
          className="rounded-xl border p-4 space-y-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--text-secondary)]">
                <Compass size={14} strokeWidth={1.75} />
                <span>
                  {parsedOutput.suggestedMicroPacts.length > 0 ||
                  parsedOutput.suggestedMicroFocusIds.length > 0
                    ? lang === 'zh'
                      ? '教练微契约提案：'
                      : 'Coach Micro-Pact Proposals:'
                    : lang === 'zh'
                      ? '当前短板建议：'
                      : 'Suggested Focus:'}
                </span>
              </span>

              {recommendedFocusIds.map((abilityId) => {
                const meta = ABILITY_MAP[abilityId];
                return (
                  <span
                    key={abilityId}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <span>{lang === 'zh' ? meta.nameZh : meta.nameEn}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                      {(assessment.scores[abilityId] ?? 0).toFixed(1)}
                    </span>
                  </span>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                void handleAdoptMicroPacts();
              }}
              disabled={isAlreadyMatchingPacts && !adoptedFeedback}
              className="inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-65"
              style={{
                borderColor: 'var(--brand-accent)',
                color: 'var(--brand-accent)',
              }}
            >
              <Check size={13} strokeWidth={1.75} />
              <span>
                {adoptedFeedback || isAlreadyMatchingPacts
                  ? t('aiCoachAdoptedNotice')
                  : t('aiCoachAdoptMicroPacts')}
              </span>
            </button>
          </div>

          {/* 若解析出了具体场景触发微动作，清晰列出预览 */}
          {parsedOutput.suggestedMicroPacts.length > 0 && (
            <div className="space-y-1.5 pt-0.5">
              {parsedOutput.suggestedMicroPacts.slice(0, 3).map((pact) => {
                const meta = ABILITY_MAP[pact.abilityId];
                return (
                  <div
                    key={pact.abilityId}
                    className="rounded-lg px-3 py-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <span className="font-semibold text-[var(--text-primary)]">
                      {lang === 'zh' ? meta.nameZh : meta.nameEn}：
                    </span>
                    <span className="font-editorial text-[var(--text-secondary)]">
                      {pact.cueAndAction}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
