import type { FC } from 'react';
import {
  LayoutDashboard,
  SlidersHorizontal,
  History,
  Award,
  Users,
  Settings,
  BookOpen,
  Sun,
  Moon,
  Languages,
  ChevronRight,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AppRoute, AppShellProps } from '../../types/domain';

/**
 * 正十二边形飞盘之轮品牌矢量徽标
 * 严格按照正十二边形（12 条直线边）与同心阶梯几何切面绘制
 */
const DodecagonLogo: FC<{ className?: string }> = ({ className = 'w-9 h-9' }) => {
  return (
    <svg
      viewBox="0 0 32 32"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Ultimate Wheel Logo"
    >
      {/* 外轮正十二边形直线轮廓（12 个顶点由 30 度角平分线精确生成） */}
      <polygon
        points="19.62,2.48 25.90,6.10 29.52,12.38 29.52,19.62 25.90,25.90 19.62,29.52 12.38,29.52 6.10,25.90 2.48,19.62 2.48,12.38 6.10,6.10 12.38,2.48"
        stroke="var(--brand-accent)"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="var(--bg-subtle)"
      />
      {/* 内层同心正十二边形刻痕 */}
      <polygon
        points="18.07,8.28 21.66,10.34 23.73,13.93 23.73,18.07 21.66,21.66 18.07,23.72 13.93,23.72 10.34,21.66 8.27,18.07 8.27,13.93 10.34,10.34 13.93,8.28"
        stroke="var(--brand-accent)"
        strokeWidth="1"
        strokeOpacity="0.45"
        strokeLinejoin="round"
        fill="transparent"
      />
      {/* 4 条十字径向分割线象征四大维度（身体、意识、技术、心灵） */}
      <line x1="16" y1="2.48" x2="16" y2="29.52" stroke="var(--brand-accent)" strokeWidth="0.8" strokeOpacity="0.3" />
      <line x1="2.48" y1="16" x2="29.52" y2="16" stroke="var(--brand-accent)" strokeWidth="0.8" strokeOpacity="0.3" />
      {/* 中心飞盘枢轴圆盘 */}
      <circle cx="16" cy="16" r="3.6" fill="var(--brand-accent)" />
      <circle cx="16" cy="16" r="1.4" fill="var(--bg-surface)" />
    </svg>
  );
};

/** 单个桌面端主导航条目数据结构 */
interface NavItemConfig {
  route: AppRoute;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  icon: typeof LayoutDashboard;
}

/** 6 个核心桌面端侧栏主导航定义（严格自包含，不依赖外部 constants） */
const PRIMARY_NAV_ITEMS: readonly NavItemConfig[] = [
  {
    route: 'dashboard',
    nameZh: '轮子主页',
    nameEn: 'Wheel Home',
    descZh: '总览 · 图腾 · 微焦点',
    descEn: 'Overview & Focus',
    icon: LayoutDashboard,
  },
  {
    route: 'assess',
    nameZh: '互动评估',
    nameEn: 'Assess Studio',
    descZh: '实时生长 · 正念校准',
    descEn: 'Live Wheel & Scoring',
    icon: SlidersHorizontal,
  },
  {
    route: 'history',
    nameZh: '时光回溯',
    nameEn: 'Timeline',
    descZh: '时间轴 · 双轮叠影',
    descEn: 'History & Dual Wheel',
    icon: History,
  },
  {
    route: 'share',
    nameZh: '球员卡工坊',
    nameEn: 'Player Card',
    descZh: '3x 超清海报 · 竞技评分',
    descEn: 'Poster Workshop',
    icon: Award,
  },
  {
    route: 'team',
    nameZh: '球队星盘',
    nameEn: 'Team Hub',
    descZh: '零后端合盘 · 互补结对',
    descEn: 'Zero-Backend Synergy',
    icon: Users,
  },
  {
    route: 'settings',
    nameZh: '目标与设置',
    nameEn: 'Goals & Settings',
    descZh: '48条锚点 · 主题与AI',
    descEn: 'Anchors, Themes & AI',
    icon: Settings,
  },
];

/** 5 个移动端胶囊底栏核心入口（Spec §6.1） */
const MOBILE_CAPSULE_ITEMS: readonly {
  route: AppRoute;
  nameZh: string;
  nameEn: string;
  icon: typeof LayoutDashboard;
}[] = [
  { route: 'dashboard', nameZh: '主页', nameEn: 'Home', icon: LayoutDashboard },
  { route: 'assess', nameZh: '评估', nameEn: 'Assess', icon: SlidersHorizontal },
  { route: 'history', nameZh: '历史', nameEn: 'History', icon: History },
  { route: 'team', nameZh: '星盘', nameEn: 'Team', icon: Users },
  { route: 'settings', nameZh: '设置', nameEn: 'Settings', icon: Settings },
];

/**
 * Ultimate Wheel v2 响应式导航壳层（AppShell）
 * 包含桌面端左侧极简工作室侧栏（>=1024px）与移动端悬浮胶囊底栏（<1024px）
 */
export const AppShell: FC<AppShellProps> = ({
  activeRoute,
  onNavigate,
  onPrefetchRoute,
  resolvedTheme,
  onToggleTheme,
  language,
  onToggleLanguage,
  playerProfile,
  children,
}) => {
  const isZh = language === 'zh';

  /** 判断导航项是否处于激活状态（兼容 settings 与 goals 路由映射） */
  const isRouteActive = (route: AppRoute): boolean => {
    if (route === 'settings') {
      return activeRoute === 'settings' || activeRoute === 'goals';
    }
    return activeRoute === route;
  };

  /** 获取当前移动端顶部标题文案 */
  const getCurrentPageTitle = (): string => {
    switch (activeRoute) {
      case 'dashboard':
        return isZh ? '轮子主页' : 'Wheel Home';
      case 'assess':
        return isZh ? '互动评估' : 'Assess Studio';
      case 'history':
        return isZh ? '时光回溯' : 'Timeline';
      case 'share':
        return isZh ? '球员卡工坊' : 'Player Card';
      case 'team':
        return isZh ? '球队星盘' : 'Team Hub';
      case 'settings':
      case 'goals':
        return isZh ? '目标与设置' : 'Goals & Settings';
      case 'guide':
        return isZh ? '《Off-Beat》哲学指南' : 'Philosophy Guide';
      case 'welcome':
        return isZh ? '理念导览' : 'Welcome';
      default:
        return 'Ultimate Wheel';
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col lg:flex-row antialiased selection:bg-[var(--brand-accent)] selection:text-white">
      {/* ====================================================================
          1. 桌面与平板横屏固定侧栏（>= 1024px, lg:flex）
          ==================================================================== */}
      <aside className="hidden lg:flex w-64 flex-shrink-0 flex-col justify-between h-screen sticky top-0 bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] z-30 select-none">
        {/* 顶部品牌与主导航区 */}
        <div className="flex flex-col p-5 overflow-y-auto">
          {/* 品牌 Logo 与标题 */}
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            onMouseEnter={() => onPrefetchRoute?.('dashboard')}
            onFocus={() => onPrefetchRoute?.('dashboard')}
            className="flex items-center gap-3.5 mb-7 text-left group transition-transform active:scale-[0.98] outline-none"
          >
            <div className="transition-transform duration-300 group-hover:rotate-12 group-hover:scale-105">
              <DodecagonLogo className="w-10 h-10" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-semibold text-base tracking-tight text-[var(--text-primary)]">
                  Ultimate Wheel
                </span>
                <span className="font-mono-tabular text-[10px] px-1.5 py-0.5 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] font-medium border border-[var(--border-subtle)]">
                  v2
                </span>
              </div>
              <span className="text-xs text-[var(--text-secondary)] font-editorial tracking-wide">
                {isZh ? '飞盘之轮 · 认识自己' : 'Frisbee Wheel of Life'}
              </span>
            </div>
          </button>

          {/* 五大主导航项列表 */}
          <nav className="flex flex-col gap-1.5" aria-label={isZh ? '主导航' : 'Main Navigation'}>
            {PRIMARY_NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.route);
              const Icon = item.icon;

              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => onNavigate(item.route)}
                  onMouseEnter={() => onPrefetchRoute?.(item.route)}
                  onFocus={() => onPrefetchRoute?.(item.route)}
                  className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all duration-200 outline-none ${
                    active
                      ? 'text-[var(--brand-accent)] font-medium'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/60'
                  }`}
                >
                  {/* Framer Motion 物理弹簧活跃指示器背景 */}
                  {active && (
                    <motion.div
                      layoutId="desktop-sidebar-active-indicator"
                      className="absolute inset-0 rounded-xl bg-[var(--brand-accent)]/10 border border-[var(--brand-accent)]/20"
                      transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                    />
                  )}

                  <Icon
                    className={`w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                      active ? 'text-[var(--brand-accent)]' : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
                    }`}
                    strokeWidth={1.75}
                  />

                  <div className="relative z-10 flex flex-col min-w-0">
                    <span className="text-sm leading-tight font-medium truncate">
                      {isZh ? item.nameZh : item.nameEn}
                    </span>
                    <span className="text-[11px] leading-tight text-[var(--text-muted)] truncate mt-0.5">
                      {isZh ? item.descZh : item.descEn}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>

          {/* 哲学指南细线分割与入口 */}
          <div className="my-3 border-t border-[var(--border-subtle)]" />

          <button
            type="button"
            onClick={() => onNavigate('guide')}
            onMouseEnter={() => onPrefetchRoute?.('guide')}
            onFocus={() => onPrefetchRoute?.('guide')}
            className={`group relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all duration-200 outline-none ${
              activeRoute === 'guide'
                ? 'text-[var(--brand-accent)] font-medium'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]/60'
            }`}
          >
            {activeRoute === 'guide' && (
              <motion.div
                layoutId="desktop-sidebar-active-indicator"
                className="absolute inset-0 rounded-xl bg-[var(--brand-accent)]/10 border border-[var(--brand-accent)]/20"
                transition={{ type: 'spring', stiffness: 450, damping: 35 }}
              />
            )}
            <BookOpen
              className={`w-5 h-5 flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                activeRoute === 'guide'
                  ? 'text-[var(--brand-accent)]'
                  : 'text-[var(--text-secondary)] group-hover:text-[var(--text-primary)]'
              }`}
              strokeWidth={1.75}
            />
            <div className="relative z-10 flex flex-col min-w-0">
              <span className="text-sm leading-tight font-editorial">
                {isZh ? '《Off-Beat》哲学指南' : 'Philosophy Guide'}
              </span>
              <span className="text-[11px] leading-tight text-[var(--text-muted)] truncate mt-0.5">
                {isZh ? '向内对话 · 顺其自然' : 'Ultimate-02 Text'}
              </span>
            </div>
          </button>
        </div>

        {/* 底部玩家名片徽章与工具栏 */}
        <div className="p-4 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col gap-3">
          {/* 可选玩家名片微卡片（点击一键直达球员卡工坊） */}
          {playerProfile && (
            <button
              type="button"
              onClick={() => onNavigate('share')}
              onMouseEnter={() => onPrefetchRoute?.('share')}
              onFocus={() => onPrefetchRoute?.('share')}
              title={isZh ? '点击前往球员卡工坊' : 'Open Player Card Workshop'}
              className="group flex items-center justify-between p-2 rounded-xl bg-[var(--bg-subtle)]/70 hover:bg-[var(--bg-subtle)] border border-[var(--border-subtle)] transition-all outline-none text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {/* 玩家头像或首字母徽章 */}
                {playerProfile.avatarDataUrl ? (
                  <img
                    src={playerProfile.avatarDataUrl}
                    alt={playerProfile.nickname || 'Avatar'}
                    className="w-8 h-8 rounded-full object-cover border border-[var(--border-strong)] flex-shrink-0"
                  />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[var(--brand-accent)]/15 text-[var(--brand-accent)] font-semibold text-xs flex items-center justify-center border border-[var(--brand-accent)]/30 flex-shrink-0">
                    {playerProfile.nickname ? playerProfile.nickname.slice(0, 1).toUpperCase() : 'U'}
                  </div>
                )}
                <div className="flex flex-col min-w-0">
                  <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {playerProfile.nickname || (isZh ? '飞盘选手' : 'Player')}
                  </span>
                  <div className="flex items-center gap-1 text-[10px] text-[var(--text-secondary)] truncate">
                    {playerProfile.jerseyNumber && (
                      <span className="font-mono-tabular font-bold text-[var(--brand-accent)]">
                        #{playerProfile.jerseyNumber}
                      </span>
                    )}
                    {playerProfile.role && <span>{playerProfile.role}</span>}
                    {playerProfile.teamName && !playerProfile.role && <span>{playerProfile.teamName}</span>}
                  </div>
                </div>
              </div>
              <ChevronRight
                className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--text-primary)] group-hover:translate-x-0.5 transition-all flex-shrink-0"
                strokeWidth={1.75}
              />
            </button>
          )}

          {/* 昼夜主题与中英语言切换快捷栏 */}
          <div className="flex items-center justify-between gap-2 pt-1">
            {/* 昼省 / 夜芒切换按钮 */}
            <button
              type="button"
              onClick={onToggleTheme}
              title={isZh ? '切换昼夜主题（昼省 · 夜芒）' : 'Toggle Day/Night Theme'}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)] transition-all outline-none"
            >
              {resolvedTheme === 'dark' ? (
                <>
                  <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
                  <span>{isZh ? '夜芒' : 'Dark'}</span>
                </>
              ) : (
                <>
                  <Moon className="w-4 h-4 text-[var(--brand-accent)]" strokeWidth={1.75} />
                  <span>{isZh ? '昼省' : 'Light'}</span>
                </>
              )}
            </button>

            {/* 中英双语切换按钮 */}
            <button
              type="button"
              onClick={onToggleLanguage}
              title={isZh ? '切换语言（中 / EN）' : 'Switch Language'}
              className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] border border-transparent hover:border-[var(--border-subtle)] transition-all outline-none"
            >
              <Languages className="w-4 h-4 text-[var(--text-secondary)]" strokeWidth={1.75} />
              <span className="font-mono-tabular font-medium">{language === 'zh' ? '中文' : 'EN'}</span>
            </button>
          </div>
        </div>
      </aside>

      {/* ====================================================================
          2. 移动端竖屏吸顶轻量状态标题栏（< 1024px, lg:hidden）
          ==================================================================== */}
      <header className="lg:hidden sticky top-0 z-40 w-full bg-[var(--bg-elevated)] backdrop-blur-md border-b border-[var(--border-subtle)] px-4 py-2.5 flex items-center justify-between transition-colors">
        {/* 左侧 Logo 与当前视图标题 */}
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          onMouseEnter={() => onPrefetchRoute?.('dashboard')}
          onFocus={() => onPrefetchRoute?.('dashboard')}
          className="flex items-center gap-2.5 outline-none active:scale-95 transition-transform"
        >
          <DodecagonLogo className="w-7 h-7" />
          <div className="flex flex-col text-left">
            <span className="font-semibold text-sm leading-tight text-[var(--text-primary)]">
              {getCurrentPageTitle()}
            </span>
            <span className="text-[10px] text-[var(--text-muted)] font-editorial leading-tight">
              Ultimate Wheel
            </span>
          </div>
        </button>

        {/* 右侧快捷工具项（直达球员卡、中英切换、昼夜切换） */}
        <div className="flex items-center gap-1.5">
          {/* 直达球员卡工坊 */}
          <button
            type="button"
            onClick={() => onNavigate('share')}
            onMouseEnter={() => onPrefetchRoute?.('share')}
            onFocus={() => onPrefetchRoute?.('share')}
            title={isZh ? '球员卡工坊' : 'Player Card Workshop'}
            className={`p-2 rounded-lg border transition-all outline-none ${
              activeRoute === 'share'
                ? 'bg-[var(--brand-accent)] text-white border-[var(--brand-accent)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-subtle)]/80 border-[var(--border-subtle)]'
            }`}
          >
            <Award className="w-4 h-4" strokeWidth={1.75} />
          </button>

          {/* 语言切换 */}
          <button
            type="button"
            onClick={onToggleLanguage}
            title={isZh ? '切换语言' : 'Toggle Language'}
            className="px-2.5 py-1.5 rounded-lg text-xs font-mono-tabular font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)] transition-all outline-none"
          >
            {language === 'zh' ? '中' : 'EN'}
          </button>

          {/* 昼夜主题切换 */}
          <button
            type="button"
            onClick={onToggleTheme}
            title={isZh ? '切换昼夜主题' : 'Toggle Theme'}
            className="p-2 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-[var(--bg-subtle)]/80 border border-[var(--border-subtle)] transition-all outline-none"
          >
            {resolvedTheme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" strokeWidth={1.75} />
            ) : (
              <Moon className="w-4 h-4 text-[var(--brand-accent)]" strokeWidth={1.75} />
            )}
          </button>
        </div>
      </header>

      {/* ====================================================================
          3. 右侧中央主舞台（响应式自适应容器与安全边距）
          ==================================================================== */}
      <main className="flex-1 min-w-0 min-h-screen overflow-y-auto">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 lg:px-10 py-6 lg:py-10 pb-28 lg:pb-10">
          {children}
        </div>
      </main>

      {/* ====================================================================
          4. 移动端竖屏悬浮胶囊底栏（< 1024px, lg:hidden, Spec §6.1）
          ==================================================================== */}
      <nav
        className="lg:hidden fixed bottom-3 inset-x-3 max-w-sm mx-auto z-40 bg-[var(--bg-elevated)] backdrop-blur-md rounded-2xl shadow-xl border border-[var(--border-strong)] p-1.5 flex items-center justify-around select-none transition-colors"
        aria-label={isZh ? '移动端底栏导航' : 'Mobile Bottom Navigation'}
        style={{ paddingBottom: 'calc(0.375rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {MOBILE_CAPSULE_ITEMS.map((item) => {
          const active = isRouteActive(item.route);
          const Icon = item.icon;

          return (
            <button
              key={item.route}
              type="button"
              onClick={() => onNavigate(item.route)}
              onMouseEnter={() => onPrefetchRoute?.(item.route)}
              onFocus={() => onPrefetchRoute?.(item.route)}
              className={`relative flex-1 flex flex-col items-center justify-center py-1.5 px-0.5 rounded-xl text-xs transition-colors outline-none ${
                active ? 'text-white font-semibold' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {/* 移动端胶囊弹簧活跃指示背景 */}
              {active && (
                <motion.div
                  layoutId="mobile-capsule-active-pill"
                  className="absolute inset-0 rounded-xl bg-[var(--brand-accent)] shadow-sm"
                  transition={{ type: 'spring', stiffness: 450, damping: 35 }}
                />
              )}

              <div className="relative z-10 flex flex-col items-center gap-0.5">
                <Icon className="w-4 h-4" strokeWidth={active ? 2 : 1.75} />
                <span className="text-[10.5px] leading-tight tracking-tight whitespace-nowrap">
                  {isZh ? item.nameZh : item.nameEn}
                </span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
