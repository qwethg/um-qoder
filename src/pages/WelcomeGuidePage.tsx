import { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { AnimatePresence, motion } from 'motion/react';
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
} from '../constants/guideContent';
import { createTranslator } from '../constants/i18n';

interface WelcomeGuidePageProps {
  /** 模式：4 幕导览或《Off-Beat》长文哲学指南 */
  mode?: 'welcome' | 'guide';
}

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
  const t = createTranslator(preferences.language);

  // 导览卡片当前处于第几步 (0..3 对应 1..4 幕)
  const [currentStep, setCurrentStep] = useState(0);
  // 指南模式下是否强制切换查看中文原文
  const [showOriginalChinese, setShowOriginalChinese] = useState(false);

  // 渲染正十二边形等腰梯形几何微动效图腾
  const renderDodecagonGraphic = (activePetals: number) => {
    const size = 260;
    const center = size / 2;
    const radius = 96;
    const innerRadius = 24;

    const petals = [];
    for (let i = 0; i < 12; i++) {
      const angleDeg = -90 + i * 30;
      const angleRad = (angleDeg * Math.PI) / 180;
      const halfAngle = (15 * Math.PI) / 180;

      const leftRad = angleRad - halfAngle;
      const rightRad = angleRad + halfAngle;

      const p1x = center + innerRadius * Math.cos(leftRad);
      const p1y = center + innerRadius * Math.sin(leftRad);
      const p2x = center + radius * Math.cos(leftRad);
      const p2y = center + radius * Math.sin(leftRad);
      const p3x = center + radius * Math.cos(rightRad);
      const p3y = center + radius * Math.sin(rightRad);
      const p4x = center + innerRadius * Math.cos(rightRad);
      const p4y = center + innerRadius * Math.sin(rightRad);

      const isActive = i < activePetals;
      const points = `${p1x.toFixed(1)},${p1y.toFixed(1)} ${p2x.toFixed(1)},${p2y.toFixed(1)} ${p3x.toFixed(1)},${p3y.toFixed(1)} ${p4x.toFixed(1)},${p4y.toFixed(1)}`;

      petals.push(
        <motion.polygon
          key={i}
          points={points}
          initial={false}
          animate={{
            fill: isActive
              ? resolvedTheme === 'dark'
                ? 'rgba(88, 184, 172, 0.72)'
                : 'rgba(47, 80, 76, 0.76)'
              : resolvedTheme === 'dark'
                ? 'rgba(237, 241, 247, 0.05)'
                : 'rgba(23, 24, 26, 0.05)',
            stroke: isActive
              ? resolvedTheme === 'dark'
                ? '#58B8AC'
                : '#2F504C'
              : resolvedTheme === 'dark'
                ? 'rgba(237, 241, 247, 0.12)'
                : 'rgba(23, 24, 26, 0.12)',
            strokeWidth: isActive ? 1.5 : 1,
            scale: isActive ? 1.02 : 1,
          }}
          transition={{ duration: 0.45, ease: 'easeOut' }}
        />,
      );
    }

    return (
      <div className="relative flex items-center justify-center py-6">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="overflow-visible filter drop-shadow-sm"
        >
          {/* 同心正十二边形背景刻度 */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="none"
            stroke="var(--border-subtle)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <circle
            cx={center}
            cy={center}
            r={radius * 0.5}
            fill="none"
            stroke="var(--border-subtle)"
            strokeDasharray="2 2"
            strokeWidth="0.75"
          />
          {petals}
          {/* 轴心点 */}
          <circle
            cx={center}
            cy={center}
            r={innerRadius - 4}
            fill="var(--bg-surface)"
            stroke="var(--border-strong)"
            strokeWidth="1.5"
          />
          <circle
            cx={center}
            cy={center}
            r={4}
            fill={resolvedTheme === 'dark' ? '#58B8AC' : '#2F504C'}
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

        {/* 主导览卡片内容 */}
        <main className="max-w-xl w-full mx-auto my-auto py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentStep}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -14 }}
              transition={{ duration: 0.35, ease: 'easeOut' }}
              className="flex flex-col items-center text-center"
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
            </motion.div>
          </AnimatePresence>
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
                onClick={() => setCurrentStep((prev) => Math.min(ONBOARDING_SLIDES.length - 1, prev + 1))}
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
  const markdownText =
    isZh || showOriginalChinese
      ? GUIDE_ARTICLE_MARKDOWN
      : GUIDE_ARTICLE_MARKDOWN_EN;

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
                {showOriginalChinese ? 'View English Translation' : '查看中文原文 (Original Chinese)'}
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

        {/* 杂志级排版正文区 */}
        <article className="prose prose-neutral dark:prose-invert max-w-none font-editorial leading-relaxed tracking-normal">
          <ReactMarkdown
            components={{
              h1: ({ children }) => (
                <h1 className="font-sans text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] mt-6 mb-4">
                  {children}
                </h1>
              ),
              h2: ({ children }) => (
                <h2 className="font-sans text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] mt-10 mb-3 border-b border-[var(--border-subtle)] pb-2">
                  {children}
                </h2>
              ),
              p: ({ children }) => (
                <p className="text-base sm:text-lg leading-relaxed text-[var(--text-secondary)] mb-5">
                  {children}
                </p>
              ),
              li: ({ children }) => (
                <li className="text-base sm:text-lg leading-relaxed text-[var(--text-secondary)] mb-2">
                  {children}
                </li>
              ),
              strong: ({ children }) => (
                <strong className="font-semibold text-[var(--text-primary)] font-sans">
                  {children}
                </strong>
              ),
              blockquote: ({ children }) => (
                <blockquote className="border-l-4 border-[var(--brand-accent)] pl-4 italic text-[var(--text-primary)] my-6 bg-[var(--bg-subtle)]/50 py-2 rounded-r">
                  {children}
                </blockquote>
              ),
              img: ({ src, alt }) => (
                <div className="my-6 flex flex-col items-center">
                  <img
                    src={src}
                    alt={alt || 'Guide illustration'}
                    className="rounded-xl border border-[var(--border-subtle)] max-h-96 object-contain shadow-sm"
                    loading="lazy"
                  />
                  {alt && (
                    <span className="text-xs text-[var(--text-muted)] mt-2 font-mono">
                      {alt}
                    </span>
                  )}
                </div>
              ),
            }}
          >
            {markdownText}
          </ReactMarkdown>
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
