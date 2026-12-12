import { useEffect, useMemo, useRef, useState } from 'react';
import Markdown from 'react-markdown';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Edit3,
  KeyRound,
  RefreshCw,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type { AbilityId, AssessmentRecord } from '../../types/domain';
import { ABILITIES, ABILITY_MAP } from '../../constants/abilities';
import { createTranslator } from '../../constants/i18n';
import { useApp } from '../../context/AppContext';
import { parseAiCoachOutput } from '../../lib/aiParser';
import { streamAiCoachAnalysis } from '../../services/aiCoachService';

export interface AiCoachPanelProps {
  /** 当前评估记录 */
  assessment: AssessmentRecord;
  /** 可选上一次基准评估记录（供历史对比洞察使用） */
  comparisonAssessment?: AssessmentRecord | null;
}

/**
 * AI 飞盘正念教练面板组件
 * 支持：一句判词（<=35字）行内点击润色、SSE 流式 Markdown 教练复盘阅读、
 * 随时中断与强制重算、缺失密钥友好引导设置，以及一键锁定 1~3 项本周期微焦点能力。
 */
export function AiCoachPanel({
  assessment,
  comparisonAssessment = null,
}: AiCoachPanelProps) {
  const {
    preferences,
    goalSettings,
    aiSettings,
    activeMicroFocusIds,
    setActiveMicroFocusIds,
    updateAssessmentVerdict,
    reloadAllData,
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

  const abortRef = useRef<AbortController | null>(null);

  // 当外部切换评估记录时同步本地状态
  useEffect(() => {
    setVerdictDraft(assessment.aiVerdict ?? '');
    setStreamMarkdown(assessment.aiAnalysisContent ?? '');
    setIsEditingVerdict(false);
    setErrorMsg(null);
    setIsMissingKeyError(false);
    setAdoptedFeedback(false);
  }, [
    assessment.id,
    assessment.aiVerdict,
    assessment.aiAnalysisContent,
  ]);

  // 组件卸载时清理进行中的流式请求
  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  // 从当前完整或流式 Markdown 中提取结构化判词与推荐微焦点
  const parsedOutput = useMemo(
    () => parseAiCoachOutput(streamMarkdown),
    [streamMarkdown],
  );

  // 若 AI 尚未输出推荐能力，回退提取当前得分最低的 2 项短板能力作为温和建议
  const recommendedFocusIds = useMemo<AbilityId[]>(() => {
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

  // 触发或重新触发流式 AI 教练复盘
  const handleRunAnalysis = async (forceRefresh = false): Promise<void> => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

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
        forceRefresh,
        signal: controller.signal,
        onChunk: (accumulatedText) => {
          setStreamMarkdown(accumulatedText);
        },
      });

      setStreamMarkdown(result.report.content);
      if (result.parsed.verdict) {
        setVerdictDraft(result.parsed.verdict);
      }
      await reloadAllData();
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
        setIsGenerating(false);
        abortRef.current = null;
      }
    }
  };

  const handleStopGeneration = (): void => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsGenerating(false);
  };

  const handleAdoptMicroFocus = async (): Promise<void> => {
    if (recommendedFocusIds.length === 0) {
      return;
    }
    await setActiveMicroFocusIds(recommendedFocusIds);
    setAdoptedFeedback(true);
    setTimeout(() => {
      setAdoptedFeedback(false);
    }, 2400);
  };

  const isAlreadyMatchingFocus =
    recommendedFocusIds.length > 0 &&
    recommendedFocusIds.length === activeMicroFocusIds.length &&
    recommendedFocusIds.every((id) => activeMicroFocusIds.includes(id));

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
                setVerdictDraft(assessment.aiVerdict ?? parsedOutput.verdict ?? '');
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
              setVerdictDraft(assessment.aiVerdict ?? parsedOutput.verdict ?? '');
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
              {isMissingKeyError
                ? t('aiCoachMissingKey')
                : t('aiCoachError')}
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
              <span>{lang === 'zh' ? '前往设置 API Key' : 'Configure API Key'}</span>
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
          className="rounded-xl border p-4 sm:p-5 text-sm leading-7 text-[var(--text-primary)] space-y-3 [&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-base [&_h2]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1 [&_h3]:text-sm [&_h3]:font-semibold [&_ul]:list-disc [&_ul]:pl-5 [&_li]:my-1 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:italic [&_blockquote]:text-[var(--text-secondary)]"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <Markdown>{streamMarkdown}</Markdown>
          {isGenerating && (
            <div className="flex items-center gap-2 pt-2 text-xs text-[var(--text-muted)]">
              <span
                className="inline-block h-2 w-2 animate-pulse rounded-full"
                style={{ backgroundColor: 'var(--brand-accent)' }}
              />
              <span>{lang === 'zh' ? '正在流式撰写...' : 'Streaming insights...'}</span>
            </div>
          )}
        </div>
      )}

      {/* 推荐微焦点一键锁定栏 */}
      {recommendedFocusIds.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
          style={{
            borderColor: 'var(--border-subtle)',
            backgroundColor: 'var(--bg-surface)',
          }}
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)]">
              <Compass size={14} strokeWidth={1.75} />
              <span>
                {parsedOutput.suggestedMicroFocusIds.length > 0
                  ? lang === 'zh'
                    ? '教练建议聚焦：'
                    : 'Coach Focus:'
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
              void handleAdoptMicroFocus();
            }}
            disabled={isAlreadyMatchingFocus && !adoptedFeedback}
            className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors disabled:opacity-65"
            style={{
              borderColor: 'var(--brand-accent)',
              color: 'var(--brand-accent)',
            }}
          >
            <Check size={13} strokeWidth={1.75} />
            <span>
              {adoptedFeedback || isAlreadyMatchingFocus
                ? lang === 'zh'
                  ? '已锁定为本周期微焦点'
                  : 'Locked as Active Focus'
                : t('aiCoachAdoptMicroFocus')}
            </span>
          </button>
        </div>
      )}
    </section>
  );
}
