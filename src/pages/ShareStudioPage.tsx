import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import {
  Download,
  ImagePlus,
  Layers,
  PlusCircle,
  Share2,
  Sparkles,
  Trash2,
  UserCircle2,
} from 'lucide-react';
import type {
  PlayerProfile,
  PlayerRole,
  RadarChartStyle,
  ScoreScaleMode,
  ShareCardRenderOptions,
  ShareCardTemplate,
} from '../types/domain';
import { ABILITIES } from '../constants/abilities';
import { createTranslator } from '../constants/i18n';
import { getRadarThemeById } from '../constants/themes';
import { useApp } from '../context/AppContext';
import {
  SHARE_CARD_HEIGHT,
  SHARE_CARD_WIDTH,
  downloadShareCardPng,
  renderShareCardToCanvas,
  shareCardViaSystem,
} from '../services/cardCanvasRenderer';

import { encodeWheelCapsule } from '../lib/wheelCapsule';

/**
 * 将用户本地上传的图片居中正方形裁切并压缩为 256×256 Base64 DataURL（纯本地离线处理）
 */
async function cropAndCompressAvatarFile(file: File): Promise<string> {
  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('无法读取头像文件'));
      }
    };
    reader.onerror = () => reject(new Error('读取头像文件失败'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('解析图片格式失败'));
    el.src = rawDataUrl;
  });

  const targetSize = 256;
  const canvas = document.createElement('canvas');
  canvas.width = targetSize;
  canvas.height = targetSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;
  ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);

  return canvas.toDataURL('image/jpeg', 0.86);
}

/**
 * 「飞盘选手能力卡」分享工坊页面（ShareStudioPage）
 * 提供纯本地玩家名片编辑（含头像正方形居中裁切压缩）、三大高定海报模板切换、
 * 实时 1080×1440 Canvas 2D 确定性预览、超清 PNG 下载与 Web Share API 系统分享。
 */
export function ShareStudioPage() {
  const {
    assessments,
    latestAssessment,
    previousAssessment,
    sharePreselect,
    playerProfile,
    updatePlayerProfile,
    updateAssessmentVerdict,
    preferences,
    allRadarThemes,
    currentRadarTheme,
    selectRadarTheme,
    customThemes,
    openAssessStudio,
    currentChapter,
    navigate,
    activeMicroFocusIds,
  } = useApp();

  const lang = preferences.language;
  const t = useMemo(() => createTranslator(lang), [lang]);

  // 选中的主评估、对比基准评估与海报模板
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>(
    () => sharePreselect?.assessmentId ?? latestAssessment?.id ?? '',
  );
  const [comparisonId, setComparisonId] = useState<string>(
    () =>
      sharePreselect?.comparisonAssessmentId ??
      previousAssessment?.id ??
      '',
  );
  const [template, setTemplate] = useState<ShareCardTemplate>(
    () => sharePreselect?.template ?? 'obsidian-pro',
  );
  const [previewThemeId, setPreviewThemeId] = useState<string>(
    () => currentRadarTheme.id,
  );
  const [styleMode, setStyleMode] = useState<RadarChartStyle>(
    () => preferences.radarStyle,
  );
  const [scoreScale, setScoreScale] = useState<ScoreScaleMode>(
    () => preferences.defaultScoreScale,
  );

  // 响应外部带预选参数跳转进入分享工坊
  useEffect(() => {
    if (!sharePreselect) {
      return;
    }
    if (sharePreselect.assessmentId) {
      setSelectedAssessmentId(sharePreselect.assessmentId);
    }
    if (sharePreselect.comparisonAssessmentId) {
      setComparisonId(sharePreselect.comparisonAssessmentId);
    }
    if (sharePreselect.template) {
      setTemplate(sharePreselect.template);
    }
  }, [sharePreselect]);

  // 当评估列表变化且当前未指向有效记录时，自动对齐至最新记录
  useEffect(() => {
    if (
      assessments.length > 0 &&
      !assessments.some((a) => a.id === selectedAssessmentId)
    ) {
      setSelectedAssessmentId(assessments[0]?.id ?? '');
    }
  }, [assessments, selectedAssessmentId]);

  const activeAssessment = useMemo(
    () =>
      assessments.find((item) => item.id === selectedAssessmentId) ??
      latestAssessment ??
      null,
    [assessments, latestAssessment, selectedAssessmentId],
  );

  const comparisonAssessment = useMemo(() => {
    if (!activeAssessment) {
      return null;
    }
    const explicit = assessments.find(
      (item) => item.id === comparisonId && item.id !== activeAssessment.id,
    );
    if (explicit) {
      return explicit;
    }
    return (
      assessments.find((item) => item.id !== activeAssessment.id) ?? null
    );
  }, [activeAssessment, assessments, comparisonId]);

  const [verdictInput, setVerdictInput] = useState<string>(
    () => activeAssessment?.aiVerdict ?? '',
  );

  useEffect(() => {
    setVerdictInput(activeAssessment?.aiVerdict ?? '');
  }, [activeAssessment?.id, activeAssessment?.aiVerdict]);

  const previewTheme = useMemo(
    () => getRadarThemeById(previewThemeId, customThemes),
    [customThemes, previewThemeId],
  );

  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  // 记录预览画布最近一次完整绘制对应的参数指纹，导出时若匹配则直出零重绘
  const renderedKeyRef = useRef<string>('');

  // 本地名片草稿状态 + 300ms 防抖落盘，避免每次键入都触发 IndexedDB 写事务与全局状态广播
  const [profileDraft, setProfileDraft] = useState<PlayerProfile>(
    () => playerProfile,
  );
  const profileDraftRef = useRef<PlayerProfile>(playerProfile);
  const dirtyProfileRef = useRef<boolean>(false);
  const profileSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const updatePlayerProfileRef = useRef(updatePlayerProfile);
  updatePlayerProfileRef.current = updatePlayerProfile;

  // 外部名片同步（仅在无未落盘草稿时同步，防止覆盖用户正在输入的内容）
  useEffect(() => {
    if (!dirtyProfileRef.current) {
      setProfileDraft(playerProfile);
      profileDraftRef.current = playerProfile;
    }
  }, [playerProfile]);

  const flushProfileDraft = useCallback((): void => {
    if (profileSaveTimerRef.current !== null) {
      clearTimeout(profileSaveTimerRef.current);
      profileSaveTimerRef.current = null;
    }
    if (!dirtyProfileRef.current) {
      return;
    }
    dirtyProfileRef.current = false;
    void updatePlayerProfileRef.current(profileDraftRef.current);
  }, []);

  const scheduleProfileDraftUpdate = useCallback(
    (patch: Partial<PlayerProfile>): void => {
      const next: PlayerProfile = { ...profileDraftRef.current, ...patch };
      profileDraftRef.current = next;
      dirtyProfileRef.current = true;
      setProfileDraft(next);

      if (profileSaveTimerRef.current !== null) {
        clearTimeout(profileSaveTimerRef.current);
      }
      profileSaveTimerRef.current = setTimeout(() => {
        profileSaveTimerRef.current = null;
        if (dirtyProfileRef.current) {
          dirtyProfileRef.current = false;
          void updatePlayerProfileRef.current(profileDraftRef.current);
        }
      }, 300);
    },
    [],
  );

  // 组件卸载时立刻落盘尚未提交的名片草稿，并清理定时器
  useEffect(() => {
    return () => {
      if (profileSaveTimerRef.current !== null) {
        clearTimeout(profileSaveTimerRef.current);
        profileSaveTimerRef.current = null;
      }
      if (dirtyProfileRef.current) {
        dirtyProfileRef.current = false;
        void updatePlayerProfileRef.current(profileDraftRef.current);
      }
    };
  }, []);

  const [isRendering, setIsRendering] = useState<boolean>(false);
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string): void => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // 组装传给 Canvas 2D 海报引擎的完整渲染配置（直连本地 profileDraft，键入预览零延迟）
  const renderOptions = useMemo<ShareCardRenderOptions | null>(() => {
    if (!activeAssessment) {
      return null;
    }
    return {
      template,
      assessment: activeAssessment,
      comparisonAssessment:
        template === 'growth-overlay' ? comparisonAssessment : null,
      playerProfile: profileDraft,
      theme: previewTheme,
      styleMode,
      scoreScale,
      verdictText: verdictInput.trim() || undefined,
      chapterBadgeText: `CH.${activeAssessment.chapterNumber ?? currentChapter.chapterNumber} · ${currentChapter.title}`,
      language: lang,
      abilities: ABILITIES,
    };
  }, [
    activeAssessment,
    comparisonAssessment,
    lang,
    profileDraft,
    previewTheme,
    scoreScale,
    styleMode,
    template,
    verdictInput,
    currentChapter,
  ]);

  // 当前渲染配置指纹（用于安全判定预览 Canvas 是否已与最新状态严格一致）
  const currentRenderKey = useMemo(() => {
    if (!renderOptions) {
      return '';
    }
    return JSON.stringify([
      renderOptions.template,
      renderOptions.assessment.id,
      renderOptions.assessment.aiVerdict ?? '',
      renderOptions.comparisonAssessment?.id ?? '',
      renderOptions.playerProfile.nickname,
      renderOptions.playerProfile.jerseyNumber,
      renderOptions.playerProfile.teamName,
      renderOptions.playerProfile.role,
      renderOptions.playerProfile.avatarDataUrl ?? '',
      renderOptions.theme.id,
      renderOptions.theme.athleticismColor,
      renderOptions.theme.awarenessColor,
      renderOptions.theme.techniqueColor,
      renderOptions.theme.mindColor,
      renderOptions.styleMode,
      renderOptions.scoreScale,
      renderOptions.verdictText ?? '',
      renderOptions.chapterBadgeText ?? '',
      renderOptions.language,
    ]);
  }, [renderOptions]);

  // 经 requestAnimationFrame 合并高频变化并绘制 1080×1440 Canvas 海报预览
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas || !renderOptions) {
      return undefined;
    }
    let cancelled = false;
    let rafId = 0;

    const runDraw = (): void => {
      rafId = 0;
      if (cancelled) {
        return;
      }
      setIsRendering(true);
      void renderShareCardToCanvas(canvas, renderOptions)
        .then(() => {
          if (!cancelled) {
            renderedKeyRef.current = currentRenderKey;
          }
        })
        .catch(() => {
          // 忽略极端无头环境错误
        })
        .finally(() => {
          if (!cancelled) {
            setIsRendering(false);
          }
        });
    };

    if (
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function'
    ) {
      rafId = window.requestAnimationFrame(runDraw);
    } else {
      runDraw();
    }

    return () => {
      cancelled = true;
      if (rafId !== 0 && typeof window !== 'undefined') {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [currentRenderKey, renderOptions]);

  // 本地头像上传与正方形裁切
  const handleAvatarFileChange = async (
    event: ChangeEvent<HTMLInputElement>,
  ): Promise<void> => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    try {
      const dataUrl = await cropAndCompressAvatarFile(file);
      const nextProfile: PlayerProfile = {
        ...profileDraftRef.current,
        avatarDataUrl: dataUrl,
      };
      if (profileSaveTimerRef.current !== null) {
        clearTimeout(profileSaveTimerRef.current);
        profileSaveTimerRef.current = null;
      }
      dirtyProfileRef.current = false;
      profileDraftRef.current = nextProfile;
      setProfileDraft(nextProfile);
      await updatePlayerProfile(nextProfile);
      showToast(
        lang === 'zh'
          ? '头像已在本地完成居中裁切与更新'
          : 'Avatar cropped and saved locally',
      );
    } catch {
      showToast(
        lang === 'zh'
          ? '头像图片解析失败，请更换常见 JPG/PNG 图片'
          : 'Failed to process image file',
      );
    } finally {
      event.target.value = '';
    }
  };

  const handleDownloadPng = async (): Promise<void> => {
    if (!renderOptions || isExporting) {
      return;
    }
    flushProfileDraft();
    setIsExporting(true);
    try {
      const reusableCanvas =
        renderedKeyRef.current === currentRenderKey
          ? previewCanvasRef.current
          : null;
      await downloadShareCardPng(renderOptions, undefined, reusableCanvas);
      showToast(
        lang === 'zh'
          ? '1080×1440 超清 PNG 球员卡已开始下载'
          : '1080×1440 Ultra-HD PNG download started',
      );
    } catch {
      showToast(
        lang === 'zh' ? '导出 PNG 失败，请重试' : 'Failed to export PNG',
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handleSystemShare = async (): Promise<void> => {
    if (!renderOptions || isExporting) {
      return;
    }
    flushProfileDraft();
    setIsExporting(true);
    try {
      const reusableCanvas =
        renderedKeyRef.current === currentRenderKey
          ? previewCanvasRef.current
          : null;
      const shared = await shareCardViaSystem(renderOptions, reusableCanvas);
      if (!shared) {
        showToast(
          lang === 'zh'
            ? '当前浏览器不支持系统图片直享，请点击「下载超清海报 PNG」保存后分享'
            : 'System image sharing is unsupported in this browser; please download the PNG instead',
        );
      }
    } finally {
      setIsExporting(false);
    }
  };

  // 空状态：尚未创建任何评估记录
  if (!activeAssessment || !renderOptions) {
    return (
      <div className="mx-auto flex min-h-[70vh] max-w-xl flex-col items-center justify-center px-4 text-center">
        <h1 className="font-editorial mb-3 text-2xl text-[var(--text-primary)]">
          {t('shareStudioTitle')}
        </h1>
        <p className="mb-6 text-sm text-[var(--text-secondary)]">
          {lang === 'zh'
            ? '完成第一次自我评估后，即可在此生成媲美职业球星卡与独立杂志画报的超清飞盘选手能力卡。'
            : 'Complete your first assessment to mint an ultra-HD 1080×1440 Ultimate Player Card.'}
        </p>
        <button
          type="button"
          onClick={() => openAssessStudio({ forceStages: true })}
          className="inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold"
          style={{
            backgroundColor: 'var(--brand-accent)',
            color: 'var(--bg-surface)',
          }}
        >
          <PlusCircle size={16} strokeWidth={1.75} />
          <span>{t('dashboardStartFirstAssess')}</span>
        </button>
      </div>
    );
  }

  const templateCards: ReadonlyArray<{
    id: ShareCardTemplate;
    label: string;
    desc: string;
  }> = [
    {
      id: 'obsidian-pro',
      label: t('shareTemplateObsidian'),
      desc: lang === 'zh' ? '黑曜微光竞技卡' : 'Dark Athletic Card',
    },
    {
      id: 'editorial-paper',
      label: t('shareTemplateEditorial'),
      desc: lang === 'zh' ? '宣纸杂志典藏版' : 'Xuan-Paper Magazine',
    },
    {
      id: 'growth-overlay',
      label: t('shareTemplateGrowth'),
      desc: lang === 'zh' ? '双轮对比演进卡' : 'Dual-Wheel Growth',
    },
  ];

  const roles: ReadonlyArray<{ value: PlayerRole; label: string }> = [
    { value: '', label: lang === 'zh' ? '不限 / 未选' : 'Unspecified' },
    { value: 'Handler', label: 'Handler' },
    { value: 'Cutter', label: 'Cutter' },
    { value: 'Hybrid', label: 'Hybrid' },
  ];

  return (
    <div className="space-y-6 pb-12">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text-primary)]">
            {t('shareStudioTitle')}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-[var(--text-secondary)]">
            {lang === 'zh'
              ? '1080 × 1440 像素确定性 Canvas 排版引擎 · 名片信息 100% 仅保存在浏览器本地'
              : '1080 × 1440 deterministic Canvas engine · Profile stored 100% locally'}
          </p>
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        {/* 右侧/上方（移动端置顶预览，桌面端占右 6 列 sticky）：1080×1440 实时高清预览与导出 */}
        <div className="order-1 lg:order-2 lg:col-span-6 lg:sticky lg:top-6 space-y-4">
          <div className="surface-card p-4 sm:p-6">
            <div className="mx-auto w-full max-w-[410px]">
              <div
                className="relative overflow-hidden rounded-2xl border shadow-lg"
                style={{
                  aspectRatio: '3 / 4',
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                <canvas
                  ref={previewCanvasRef}
                  width={SHARE_CARD_WIDTH}
                  height={SHARE_CARD_HEIGHT}
                  className="block h-full w-full object-contain"
                />
                {isRendering && (
                  <div
                    className="absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-medium"
                    style={{
                      backgroundColor: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {t('shareGenerating')}
                  </div>
                )}
              </div>
            </div>

            {/* 下载 PNG 与系统分享双按钮 */}
            <div className="mx-auto mt-5 flex max-w-[410px] flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  void handleDownloadPng();
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs sm:text-sm font-semibold shadow-sm transition-opacity hover:opacity-92 disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--brand-accent)',
                  color: 'var(--bg-surface)',
                }}
              >
                <Download size={16} strokeWidth={1.75} />
                <span>{t('shareDownloadPng')}</span>
              </button>

              <button
                type="button"
                disabled={isExporting}
                onClick={() => {
                  void handleSystemShare();
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm font-medium transition-colors disabled:opacity-60"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                }}
              >
                <Share2 size={16} strokeWidth={1.75} />
                <span>{t('shareWebShare')}</span>
              </button>
            </div>

            {toastMessage && (
              <p
                className="mx-auto mt-3 max-w-[410px] rounded-xl px-3.5 py-2 text-center text-xs font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  color: 'var(--brand-accent)',
                }}
              >
                {toastMessage}
              </p>
            )}
          </div>
        </div>

        {/* 左侧/下方（占左 6 列）：海报模板、评估选择、本地玩家名片与判词控制舱 */}
        <div className="order-2 lg:order-1 lg:col-span-6 space-y-5">
          {/* 1. 海报模板与视觉参数控制 */}
          <section className="surface-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles
                size={16}
                strokeWidth={1.75}
                style={{ color: 'var(--brand-accent)' }}
              />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'zh'
                  ? '海报模板与视觉规格'
                  : 'Poster Template & Visual Style'}
              </h2>
            </div>

            {/* 三大高定模板切换器 */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {templateCards.map((item) => {
                const active = template === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTemplate(item.id)}
                    className="rounded-xl border p-3 text-left transition-colors"
                    style={{
                      borderColor: active
                        ? 'var(--brand-accent)'
                        : 'var(--border-subtle)',
                      backgroundColor: active
                        ? 'var(--bg-subtle)'
                        : 'var(--bg-surface)',
                    }}
                  >
                    <div className="text-xs font-semibold text-[var(--text-primary)]">
                      {item.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 评估记录选择（及叠影成长卡的基准记录选择） */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'zh' ? '主展示评估记录' : 'Primary Assessment'}
                </label>
                <select
                  value={activeAssessment.id}
                  onChange={(e) => setSelectedAssessmentId(e.target.value)}
                  className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {assessments.map((rec) => (
                    <option key={rec.id} value={rec.id}>
                      {new Date(rec.createdAt).toLocaleDateString(
                        lang === 'zh' ? 'zh-CN' : 'en-US',
                      )}{' '}
                      · {rec.type === 'deep' ? 'Deep' : 'Quick'}
                    </option>
                  ))}
                </select>
              </div>

              {template === 'growth-overlay' && assessments.length > 1 && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                    {t('historyCompareSelectBaseline')}
                  </label>
                  <select
                    value={comparisonAssessment?.id ?? ''}
                    onChange={(e) => setComparisonId(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-canvas)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {assessments
                      .filter((rec) => rec.id !== activeAssessment.id)
                      .map((rec) => (
                        <option key={rec.id} value={rec.id}>
                          {new Date(rec.createdAt).toLocaleDateString(
                            lang === 'zh' ? 'zh-CN' : 'en-US',
                          )}{' '}
                          · {rec.type === 'deep' ? 'Deep' : 'Quick'}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>

            {/* 分制切换（SYNC / OVR / 0-10）与 几何风格切换 */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {t('shareScaleMode')}
                </span>
                <div
                  className="grid grid-cols-3 rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => setScoreScale('sync-100')}
                    className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        scoreScale === 'sync-100'
                          ? 'var(--bg-surface)'
                          : 'transparent',
                      color:
                        scoreScale === 'sync-100'
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    SYNC 理想契合分
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoreScale('ovr-100')}
                    className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        scoreScale === 'ovr-100'
                          ? 'var(--bg-surface)'
                          : 'transparent',
                      color:
                        scoreScale === 'ovr-100'
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    OVR 竞技百分制
                  </button>
                  <button
                    type="button"
                    onClick={() => setScoreScale('classic-10')}
                    className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        scoreScale === 'classic-10'
                          ? 'var(--bg-surface)'
                          : 'transparent',
                      color:
                        scoreScale === 'classic-10'
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    0-10 经典十分制
                  </button>
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'zh' ? '轮体几何风格' : 'Wheel Geometry'}
                </span>
                <div
                  className="grid grid-cols-2 rounded-xl p-1"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => setStyleMode('stepped')}
                    className="inline-flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        styleMode === 'stepped'
                          ? 'var(--bg-surface)'
                          : 'transparent',
                      color:
                        styleMode === 'stepped'
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    <Layers size={12} strokeWidth={1.75} />
                    <span>{lang === 'zh' ? '阶梯花瓣' : 'Stepped'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStyleMode('polygon')}
                    className="rounded-lg py-1.5 text-xs font-semibold transition-colors"
                    style={{
                      backgroundColor:
                        styleMode === 'polygon'
                          ? 'var(--bg-surface)'
                          : 'transparent',
                      color:
                        styleMode === 'polygon'
                          ? 'var(--text-primary)'
                          : 'var(--text-secondary)',
                    }}
                  >
                    {lang === 'zh' ? '经典多边形' : 'Polygon'}
                  </button>
                </div>
              </div>
            </div>

            {/* 雷达色板临时预览选择器（支持一键同步为全站默认配色） */}
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  {lang === 'zh' ? '海报雷达配色预览' : 'Radar Palette Preview'}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[11px] text-[var(--text-muted)] font-editorial">
                    {lang === 'zh'
                      ? (previewTheme.descZh ?? '自定义专属四维色板')
                      : (previewTheme.descEn ?? 'Custom 4-pillar palette')}
                  </span>
                  {previewTheme.id !== currentRadarTheme.id && (
                    <button
                      type="button"
                      onClick={() => {
                        void selectRadarTheme(previewTheme.id);
                        showToast(
                          lang === 'zh'
                            ? `已将「${previewTheme.name}」设为全站默认雷达配色`
                            : `Applied "${previewTheme.nameEn ?? previewTheme.name}" as global palette`,
                        );
                      }}
                      className="rounded-full border px-2 py-0.5 text-[11px] font-medium transition-colors hover:opacity-85"
                      style={{
                        borderColor: 'var(--brand-accent)',
                        color: 'var(--brand-accent)',
                        backgroundColor: 'var(--bg-subtle)',
                      }}
                    >
                      {lang === 'zh' ? '设为全局默认' : 'Apply Globally'}
                    </button>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 gap-2">
                {allRadarThemes.map((th) => {
                  const active = th.id === previewTheme.id;
                  return (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setPreviewThemeId(th.id)}
                      title={
                        lang === 'zh'
                          ? (th.descZh ?? th.name)
                          : (th.descEn ?? th.nameEn ?? th.name)
                      }
                      className="flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition-all"
                      style={{
                        borderColor: active
                          ? 'var(--brand-accent)'
                          : 'var(--border-subtle)',
                        backgroundColor: active
                          ? 'var(--bg-subtle)'
                          : 'var(--bg-canvas)',
                        boxShadow: active
                          ? '0 0 0 1px var(--brand-accent)'
                          : 'none',
                        color: 'var(--text-primary)',
                        fontWeight: active ? 600 : 500,
                      }}
                    >
                      <span className="truncate">
                        {lang === 'zh' ? th.name : (th.nameEn ?? th.name)}
                      </span>
                      <span className="flex shrink-0 items-center gap-1">
                        {[
                          th.athleticismColor,
                          th.awarenessColor,
                          th.techniqueColor,
                          th.mindColor,
                        ].map((hex, i) => (
                          <span
                            key={i}
                            className="inline-block h-2.5 w-2.5 rounded-full"
                            style={{
                              backgroundColor: hex,
                              boxShadow: 'inset 0 0 0 1px var(--border-strong)',
                            }}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* <=35字一句判词实时编辑框 */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="share-verdict-input"
                  className="text-xs font-medium text-[var(--text-secondary)]"
                >
                  {t('shareVerdictLabel')}
                </label>
                <span className="font-mono-tabular text-[11px] text-[var(--text-muted)]">
                  {verdictInput.length}/35
                </span>
              </div>
              <input
                id="share-verdict-input"
                type="text"
                maxLength={35}
                value={verdictInput}
                onChange={(e) => setVerdictInput(e.target.value.slice(0, 35))}
                onBlur={() => {
                  void updateAssessmentVerdict(
                    activeAssessment.id,
                    verdictInput,
                  );
                }}
                placeholder={t('shareVerdictPlaceholder')}
                className="font-editorial w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-canvas)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          </section>

          {/* 球队合盘 · 轮子胶囊码 */}
          <section className="surface-card p-5 space-y-4 border border-brand-accent/20 bg-brand-accent/5 dark:bg-brand-accent/10">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles size={16} strokeWidth={1.75} className="text-[var(--brand-accent)]" />
                <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                  {lang === 'zh' ? '球队合盘 · 轮子胶囊码' : 'Team Constellation Capsule'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => navigate('team')}
                className="text-xs font-medium text-[var(--brand-accent)] hover:underline"
              >
                {lang === 'zh' ? '前往星盘工坊 →' : 'Go to Team Hub →'}
              </button>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {lang === 'zh' 
                ? '复制下方微信接龙文本发送至球队群，即可在「球队星盘」工坊中零后端本地生成全队生态合盘与互补搭档推荐。'
                : 'Copy the WeChat solitaire text below to generate a zero-backend team constellation locally.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  if (activeAssessment) {
                    flushProfileDraft();
                    const activeProfile = profileDraftRef.current;
                    const capsule = encodeWheelCapsule({
                      nickname: activeProfile.nickname || '神秘飞盘手',
                      jerseyNumber: activeProfile.jerseyNumber || '',
                      role: activeProfile.role || '',
                      scores: activeAssessment.scores,
                      activeMicroFocusIds: activeMicroFocusIds || [],
                      chapterNumber: activeAssessment.chapterNumber ?? currentChapter.chapterNumber
                    });
                    const text = `🥏 ${activeProfile.nickname || '神秘飞盘手'} 的飞盘之轮\n${capsule}`;
                    await navigator.clipboard.writeText(text);
                    showToast(lang === 'zh' ? '✅ 已复制轮子胶囊接龙文本' : '✅ Copied capsule text');
                  }
                }}
                className="flex-1 py-2 text-xs font-medium rounded-xl border border-[var(--brand-accent)] text-[var(--brand-accent)] bg-transparent hover:bg-[var(--brand-accent)] hover:text-white transition-colors"
              >
                {lang === 'zh' ? '一键复制微信接龙文本' : 'Copy Solitaire Text'}
              </button>
            </div>
          </section>

          {/* 2. 纯本地玩家名片快捷编辑舱 */}
          <section className="surface-card p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCircle2
                size={16}
                strokeWidth={1.75}
                style={{ color: 'var(--brand-accent)' }}
              />
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t('shareProfileSection')}
              </h2>
            </div>

            {/* 本地头像上传预览与移除 */}
            <div className="flex items-center gap-4">
              <div
                className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border"
                style={{
                  borderColor: 'var(--border-strong)',
                  backgroundColor: 'var(--bg-subtle)',
                }}
              >
                {profileDraft.avatarDataUrl ? (
                  <img
                    src={profileDraft.avatarDataUrl}
                    alt="Player avatar"
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-lg font-bold text-[var(--brand-accent)]">
                    {Array.from(profileDraft.nickname.trim())[0]?.toUpperCase() ??
                      'U'}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    void handleAvatarFileChange(e);
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors"
                  style={{
                    borderColor: 'var(--border-strong)',
                    backgroundColor: 'var(--bg-surface)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <ImagePlus size={14} strokeWidth={1.75} />
                  <span>{t('shareAvatarUpload')}</span>
                </button>

                {profileDraft.avatarDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      const nextProfile: PlayerProfile = {
                        ...profileDraftRef.current,
                        avatarDataUrl: undefined,
                      };
                      if (profileSaveTimerRef.current !== null) {
                        clearTimeout(profileSaveTimerRef.current);
                        profileSaveTimerRef.current = null;
                      }
                      dirtyProfileRef.current = false;
                      profileDraftRef.current = nextProfile;
                      setProfileDraft(nextProfile);
                      void updatePlayerProfile(nextProfile);
                    }}
                    className="inline-flex items-center gap-1 rounded-xl border px-2.5 py-2 text-xs text-[var(--text-secondary)]"
                    style={{ borderColor: 'var(--border-subtle)' }}
                  >
                    <Trash2 size={13} strokeWidth={1.75} />
                    <span>{lang === 'zh' ? '移除头像' : 'Remove'}</span>
                  </button>
                )}
              </div>
            </div>

            {/* 昵称、背号、球队名与位置角色（文本输入 300ms 防抖 + 失焦立即落盘） */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {t('shareNickname')}
                </label>
                <input
                  type="text"
                  maxLength={20}
                  value={profileDraft.nickname}
                  onChange={(e) => {
                    scheduleProfileDraftUpdate({ nickname: e.target.value });
                  }}
                  onBlur={flushProfileDraft}
                  placeholder={lang === 'zh' ? '例如：阿飞 / YY' : 'e.g. Alex'}
                  className="w-full rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {t('shareJerseyNumber')}
                </label>
                <input
                  type="text"
                  maxLength={4}
                  value={profileDraft.jerseyNumber}
                  onChange={(e) => {
                    const cleaned = e.target.value.replace(/[^0-9A-Za-z]/g, '');
                    scheduleProfileDraftUpdate({ jerseyNumber: cleaned });
                  }}
                  onBlur={flushProfileDraft}
                  placeholder="25"
                  className="font-mono-tabular w-full rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {t('shareTeamName')}
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={profileDraft.teamName}
                  onChange={(e) => {
                    scheduleProfileDraftUpdate({ teamName: e.target.value });
                  }}
                  onBlur={flushProfileDraft}
                  placeholder={
                    lang === 'zh' ? '例如：Off-Beat Club' : 'e.g. Off-Beat'
                  }
                  className="w-full rounded-xl border px-3 py-2 text-xs sm:text-sm outline-none"
                  style={{
                    backgroundColor: 'var(--bg-canvas)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              <div>
                <span className="mb-1 block text-xs font-medium text-[var(--text-secondary)]">
                  {t('shareRole')}
                </span>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {roles.map((r) => {
                    const active = profileDraft.role === r.value;
                    return (
                      <button
                        key={r.value || 'none'}
                        type="button"
                        onClick={() => {
                          const nextProfile: PlayerProfile = {
                            ...profileDraftRef.current,
                            role: r.value,
                          };
                          if (profileSaveTimerRef.current !== null) {
                            clearTimeout(profileSaveTimerRef.current);
                            profileSaveTimerRef.current = null;
                          }
                          dirtyProfileRef.current = false;
                          profileDraftRef.current = nextProfile;
                          setProfileDraft(nextProfile);
                          void updatePlayerProfile(nextProfile);
                        }}
                        className="rounded-lg border px-2 py-2 text-[11px] font-semibold transition-colors"
                        style={{
                          borderColor: active
                            ? 'var(--brand-accent)'
                            : 'var(--border-subtle)',
                          backgroundColor: active
                            ? 'var(--bg-subtle)'
                            : 'var(--bg-canvas)',
                          color: active
                            ? 'var(--brand-accent)'
                            : 'var(--text-secondary)',
                        }}
                      >
                        {r.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
