import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Compass,
  Globe,
  Moon,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  GUIDE_ARTICLE_MARKDOWN,
  GUIDE_ARTICLE_MARKDOWN_EN,
  ONBOARDING_SLIDES,
  getCachedGuideBlocks,
} from '../constants/guideContent';
import { createTranslator } from '../constants/i18n';
import { IncrementalMarkdown } from '../lib/lightMarkdown';

interface WelcomeGuidePageProps {
  /** 模式：4 幕导览或《Off-Beat》长文哲学指南 */
  mode?: 'welcome' | 'guide';
}

/** 预计算欢迎页 12 瓣正十二边形等腰梯形固定顶点串，避免每次切幕重复三角函数运算 */
const ONBOARDING_SVG_SIZE = 260;
const ONBOARDING_SVG_CENTER = ONBOARDING_SVG_SIZE / 2;
const ONBOARDING_OUTER_R = 96;
const ONBOARDING_INNER_R = 24;

const ONBOARDING_PETAL_POINTS: readonly string[] = Array.from(
  { length: 12 },
  (_, i) => {
    const angleDeg = -90 + i * 30;
    const angleRad = (angleDeg * Math.PI) / 180;
    const halfAngle = (15 * Math.PI) / 180;

    const leftRad = angleRad - halfAngle;
    const rightRad = angleRad + halfAngle;

    const p1x = ONBOARDING_SVG_CENTER + ONBOARDING_INNER_R * Math.cos(leftRad);
    const p1y = ONBOARDING_SVG_CENTER + ONBOARDING_INNER_R * Math.sin(leftRad);
    const p2x = ONBOARDING_SVG_CENTER + ONBOARDING_OUTER_R * Math.cos(leftRad);
    const p2y = ONBOARDING_SVG_CENTER + ONBOARDING_OUTER_R * Math.sin(leftRad);
    const p3x = ONBOARDING_SVG_CENTER + ONBOARDING_OUTER_R * Math.cos(rightRad);
    const p3y = ONBOARDING_SVG_CENTER + ONBOARDING_OUTER_R * Math.sin(rightRad);
    const p4x = ONBOARDING_SVG_CENTER + ONBOARDING_INNER_R * Math.cos(rightRad);
    const p4y = ONBOARDING_SVG_CENTER + ONBOARDING_INNER_R * Math.sin(rightRad);

    return `${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)} ${p4x.toFixed(1)},${p4y.toFixed(1)}`;
  },
);

/**
 * 欢迎导览与《Off-Beat》哲学指南页面组件
 */
export function WelcomeGuidePage({ mode = 'welcome' }: WelcomeGuidePageProps) {
  const {
    navigate,
    openAssessStudio,
    completeOnboarding,
    resolvedTheme,
    toggleTheme,
    preferences,
    toggleLanguage,
  } = useApp();

  const isZh = preferences.language === 'zh';
  const t = useMemo(
    () => createTranslator(preferences.language),
    [preferences.language],
  );

  // 导览卡片当前处于第几步 (0..3 对应 1..4 幕)
  const [currentStep, setCurrentStep] = useState(0);
  // 指南模式下是否强制切换查看中文原文
  const [showOriginalChinese, setShowOriginalChinese] = useState(false);

  // 渲染正十二边形等腰梯形纯 CSS 过渡几何微动效图腾（零 motion 依赖）
  const renderDodecagonGraphic = (activePetals: number) => {
    const isDark = resolvedTheme === 'dark';

    return (
      <div className="relative flex items-center justify-center py-6">
        <svg
          width={ONBOARDING_SVG_SIZE}
          height={ONBOARDING_SVG_SIZE}
          viewBox={`0 0 ${ONBOARDING_SVG_SIZE} ${ONBOARDING_SVG_SIZE}`}
          className="overflow-visible filter drop-shadow-sm"
        >
          {/* 同心正十二边形背景刻度 */}
          <circle
            cx={ONBOARDING_SVG_CENTER}
            cy={ONBOARDING_SVG_CENTER}
            r={ONBOARDING_OUTER_R}
            fill="none"
            stroke="var(--border-subtle)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <circle
            cx={ONBOARDING_SVG_CENTER}
            cy={ONBOARDING_SVG_CENTER}
            r={ONBOARDING_OUTER_R * 0.5}
            fill="none"
            stroke="var(--border-subtle)"
            strokeDasharray="2 2"
            strokeWidth="0.75"
          />
          {ONBOARDING_PETAL_POINTS.map((points, i) => {
            const isActive = i < activePetals;
            const fill = isActive
              ? isDark
                ? 'rgba(88, 184, 172, 0.72)'
                : 'rgba(47, 80, 76, 0.76)'
              : isDark
                ? 'rgba(237, 241, 247, 0.05)'
                : 'rgba(23, 24, 26, 0.05)';
            const stroke = isActive
              ? isDark
                ? '#58B8AC'
                : '#2F504C'
              : isDark
                ? 'rgba(237, 241, 247, 0.12)'
                : 'rgba(23, 24, 26, 0.12)';

            return (
              <polygon
                key={i}
                points={points}
                fill={fill}
                stroke={stroke}
                strokeWidth={isActive ? 1.5 : 1}
                style={{
                  transition:
                    'fill 450ms ease-out, stroke 450ms ease-out, transform 450ms ease-out',
                  transformOrigin: `${ONBOARDING_SVG_CENTER}px ${ONBOARDING_SVG_CENTER}px`,
                  transform: isActive ? 'scale(1.02)' : 'scale(1)',
                }}
              />
            );
          })}
          {/* 轴心点 */}
          <circle
            cx={ONBOARDING_SVG_CENTER}
            cy={ONBOARDING_SVG_CENTER}
            r={ONBOARDING_INNER_R - 4}
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <circle
            cx={ONBOARDING_SVG_CENTER}
            cy={ONBOARDING_SVG_CENTER}
            r={4}
            fill={isDark ? '#58B8AC' : '#2F504C'}
          />
        </svg>
      </div>
    );
  };

  // ==================== 模式一：4 幕哲学理念导览 (/welcome) ====================
  if (mode === 'welcome') {
    const slide = ONBOARDING_SLIDES[currentStep] ?? ONBOARDING_SLIDES[0]!;
    const isLastStep = currentStep === ONBOARDING_SLIDES.length - 1;

    return (
      <div
        className="min-h-screen flex flex-col justify-between p-6 sm:p-10 select-none"
        style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
      >
        {/* 顶栏操作区 */}
        <header className="max-w-4xl w-full mx-auto flex items-center justify-between">
          <div className="flex items-center space-x-2 text-sm font-medium tracking-wider uppercase opacity-80">
            <Compass className="w-4 h-4 text-[var(--brand-accent)]" />
            <span className="font-mono">
              STAGE {currentStep + 1} / {ONBOARDING_SLIDES.length}
            </span>
          </div>

          <div className="flex items-center space-x-3">
            {/* 昼夜主题切换 */}
            <button
              type="button"
              onClick={() => void toggleTheme()}
              className="p-2 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
              title={isZh ? '切换主题' : 'Toggle theme'}
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {/* 中英双语切换 */}
            <button
              type="button"
              onClick={() => void toggleLanguage()}
              className="flex items-center space-x-1 px-2.5 py-1 text-xs font-mono rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
              title="Language"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{isZh ? 'EN' : '中'}</span>
            </button>

            {/* 跳过导览直达主页 */}
            <button
              type="button"
              onClick={() => void completeOnboarding('dashboard')}
              className="text-xs sm:text-sm text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors px-2 py-1"
            >
              {isZh ? '跳过导览' : 'Skip'}
            </button>
          </div>
        </header>

        {/* 主导览卡片内容（纯 CSS 关键帧切幕动效 uw-slide-in） */}
        <main className="max-w-xl w-full mx-auto my-auto py-8">
          <div
            key={currentStep}
            className="uw-slide-in flex flex-col items-center text-center"
          >
            {/* 几何飞盘之轮微图腾 */}
            {renderDodecagonGraphic(slide.petalCount)}

            {/* 标题与副标题 */}
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)] mt-2 mb-2">
              {isZh ? slide.titleZh : slide.titleEn}
            </h1>
            <p className="text-sm sm:text-base font-medium text-[var(--brand-accent)] mb-5">
              {isZh ? slide.subtitleZh : slide.subtitleEn}
            </p>

            {/* 理念正文 */}
            <p className="text-sm sm:text-base leading-relaxed text-[var(--text-secondary)] max-w-md mx-auto mb-6">
              {isZh ? slide.bodyZh : slide.bodyEn}
            </p>

            {/* 人文金句引语 */}
            <blockquote className="font-editorial text-base sm:text-lg italic text-[var(--text-primary)] px-6 py-2.5 rounded-lg border-l-2 border-[var(--brand-accent)] bg-[var(--bg-subtle)]/60 my-2 max-w-md">
              {isZh ? slide.quoteZh : slide.quoteEn}
            </blockquote>
          </div>
        </main>

        {/* 底栏步骤导航与操作 CTA */}
        <footer className="max-w-xl w-full mx-auto flex flex-col items-center space-y-5 pt-4">
          {/* 4 幕小圆点步进指示 */}
          <div className="flex items-center space-x-2.5">
            {ONBOARDING_SLIDES.map((_, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setCurrentStep(idx)}
                className={`transition-all duration-300 rounded-full ${
                  idx === currentStep
                    ? 'w-7 h-2 bg-[var(--brand-accent)]'
                    : 'w-2 h-2 bg-[var(--text-muted)] opacity-30 hover:opacity-75'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>

          {/* 前进/后退/直达评估按钮组 */}
          <div className="w-full flex items-center justify-between gap-3 pt-2">
            <button
              type="button"
              disabled={currentStep === 0}
              onClick={() => setCurrentStep((prev) => Math.max(0, prev - 1))}
              className={`flex items-center space-x-1.5 px-4 py-2.5 rounded-lg text-sm border border-[var(--border-subtle)] transition-all ${
                currentStep === 0
                  ? 'opacity-30 cursor-not-allowed'
                  : 'hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{isZh ? '上一幕' : 'Back'}</span>
            </button>

            {isLastStep ? (
              <button
                type="button"
                onClick={() => void completeOnboarding('assess')}
                className="flex items-center space-x-2 px-6 py-2.5 rounded-lg text-sm font-medium bg-[var(--brand-accent)] text-white shadow-sm hover:opacity-90 active:scale-98 transition-all"
              >
                <Sparkles className="w-4 h-4" />
                <span>{isZh ? '开启第一次正念评估' : 'Begin First Assessment'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setCurrentStep((prev) =>
                    Math.min(ONBOARDING_SLIDES.length - 1, prev + 1),
                  )
                }
                className="flex items-center space-x-2 px-6 py-2.5 rounded-lg text-sm font-medium bg-[var(--text-primary)] text-[var(--bg-canvas)] hover:opacity-90 active:scale-98 transition-all"
              >
                <span>{isZh ? '下一幕' : 'Next'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* 底部副链接直达长文指南 */}
          <button
            type="button"
            onClick={() => navigate('guide')}
            className="flex items-center space-x-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--brand-accent)] transition-colors pt-1"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>
              {isZh
                ? '了解更多：阅读《Off-Beat Ultimate-02》哲学使用指南'
                : 'Read Philosophy Guide: Off-Beat Ultimate-02'}
            </span>
          </button>
        </footer>
      </div>
    );
  }

  // ==================== 模式二：《Off-Beat Ultimate-02》长文阅读器 (/guide) ====================
  const guideLang = isZh || showOriginalChinese ? 'zh' : 'en';
  const markdownText =
    guideLang === 'zh' ? GUIDE_ARTICLE_MARKDOWN : GUIDE_ARTICLE_MARKDOWN_EN;
  const parsedGuideBlocks = getCachedGuideBlocks(guideLang);

  return (
    <div
      className="min-h-screen py-10 px-4 sm:px-8"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="max-w-3xl mx-auto">
        {/* 顶栏控制条 */}
        <div className="flex items-center justify-between pb-6 mb-8 border-b border-[var(--border-subtle)]">
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="flex items-center space-x-2 text-sm text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{isZh ? '返回主页' : 'Back to Dashboard'}</span>
          </button>

          <div className="flex items-center space-x-3">
            {/* 英文环境下提供随时查看中文原文的切换按钮 */}
            {!isZh && (
              <button
                type="button"
                onClick={() => setShowOriginalChinese(!showOriginalChinese)}
                className="text-xs px-3 py-1.5 rounded-full border border-[var(--border-subtle)] hover:border-[var(--brand-accent)] text-[var(--text-secondary)] transition-colors"
              >
                {showOriginalChinese
                  ? 'View English Translation'
                  : '查看中文原文 (Original Chinese)'}
              </button>
            )}

            <button
              type="button"
              onClick={() => void toggleTheme()}
              className="p-2 rounded-full border border-[var(--border-subtle)] hover:border-[var(--border-strong)] transition-colors"
              title="Theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-300" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>
          </div>
        </div>

        {/* 杂志级排版正文区（命中模块级预解析缓存，零运行时语法树开销） */}
        <article className="prose prose-neutral dark:prose-invert max-w-none font-editorial leading-relaxed tracking-normal">
          <IncrementalMarkdown
            content={markdownText}
            preParsedBlocks={parsedGuideBlocks}
            variant="guide"
          />
        </article>

        {/* 底部行动号召 CTA */}
        <div className="mt-14 pt-8 border-t border-[var(--border-subtle)] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h3 className="font-sans font-semibold text-lg text-[var(--text-primary)]">
              {isZh ? '准备好开启你的对话了吗？' : 'Ready for your dialogue?'}
            </h3>
            <p className="text-sm text-[var(--text-secondary)]">
              {isZh
                ? '花 15 分钟，在 12 项能力中倾听并接纳真实的自己。'
                : 'Take 15 minutes to listen and align with your honest self.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => openAssessStudio()}
            className="flex items-center space-x-2 px-6 py-3 rounded-xl font-medium bg-[var(--brand-accent)] text-white shadow hover:opacity-95 active:scale-98 transition-all shrink-0"
          >
            <Sparkles className="w-4 h-4" />
            <span>{t('dashboardStartFirstAssess', '开启正念评估')}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
