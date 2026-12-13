import { Suspense, lazy, useEffect, type FC, type ReactElement } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import type { AppRoute } from './types/domain';

/**
 * 各子页面按需动态加载工厂（配合 Vite 路由级代码分片降低首包体积）
 */
const loadDashboardPage = () => import('./pages/DashboardPage');
const loadAssessStudioPage = () => import('./pages/AssessStudioPage');
const loadHistoryPage = () => import('./pages/HistoryPage');
const loadShareStudioPage = () => import('./pages/ShareStudioPage');
const loadTeamStudioPage = () => import('./pages/TeamStudioPage');
const loadWelcomeGuidePage = () => import('./pages/WelcomeGuidePage');
const loadGoalsAndSettingsPage = () => import('./pages/GoalsAndSettingsPage');

/** 7 个懒加载页面组件定义 */
const DashboardPage = lazy(() =>
  loadDashboardPage().then((m) => ({ default: m.DashboardPage })),
);
const AssessStudioPage = lazy(() =>
  loadAssessStudioPage().then((m) => ({ default: m.AssessStudioPage })),
);
const HistoryPage = lazy(() =>
  loadHistoryPage().then((m) => ({ default: m.HistoryPage })),
);
const ShareStudioPage = lazy(() =>
  loadShareStudioPage().then((m) => ({ default: m.ShareStudioPage })),
);
const TeamStudioPage = lazy(() =>
  loadTeamStudioPage().then((m) => ({ default: m.TeamStudioPage })),
);
const WelcomeGuidePage = lazy(() =>
  loadWelcomeGuidePage().then((m) => ({ default: m.WelcomeGuidePage })),
);
const GoalsAndSettingsPage = lazy(() =>
  loadGoalsAndSettingsPage().then((m) => ({ default: m.GoalsAndSettingsPage })),
);

/** 路由至动态模块加载器的映射表 */
const ROUTE_LOADERS: Record<AppRoute, () => Promise<unknown>> = {
  dashboard: loadDashboardPage,
  assess: loadAssessStudioPage,
  history: loadHistoryPage,
  share: loadShareStudioPage,
  team: loadTeamStudioPage,
  welcome: loadWelcomeGuidePage,
  guide: loadWelcomeGuidePage,
  goals: loadGoalsAndSettingsPage,
  settings: loadGoalsAndSettingsPage,
};

/** 已触发预加载的路由与底层加载器记忆集合，确保每个分片至多预取一次 */
const prefetchedRoutes = new Set<AppRoute>();
const prefetchedLoaders = new WeakSet<() => Promise<unknown>>();

/**
 * 悬停/聚焦/空闲态按需预加载目标路由代码分片（按路由与分片双层去重，至多触发一次）
 */
export function prefetchRoute(route: AppRoute): void {
  if (prefetchedRoutes.has(route)) {
    return;
  }
  prefetchedRoutes.add(route);

  const loader = ROUTE_LOADERS[route];
  if (!loader || prefetchedLoaders.has(loader)) {
    return;
  }
  prefetchedLoaders.add(loader);
  void loader().catch(() => {
    // 弱网或离线切换时静默失败并允许后续重试
    prefetchedRoutes.delete(route);
    prefetchedLoaders.delete(loader);
  });
}

/**
 * 数据就绪前的极简十二边形呼吸动效徽标（仅用于尚无启动快照的全新访客首屏探测）
 */
const LoadingDodecagon: FC = () => {
  return (
    <svg
      viewBox="0 0 32 32"
      className="w-12 h-12 text-[var(--brand-accent)] animate-pulse"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Loading Ultimate Wheel"
    >
      {/* 外轮正十二边形 */}
      <polygon
        points="19.62,2.48 25.90,6.10 29.52,12.38 29.52,19.62 25.90,25.90 19.62,29.52 12.38,29.52 6.10,25.90 2.48,19.62 2.48,12.38 6.10,6.10 12.38,2.48"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        fill="var(--bg-subtle)"
      />
      {/* 内层正十二边形刻痕 */}
      <polygon
        points="18.07,8.28 21.66,10.34 23.73,13.93 23.73,18.07 21.66,21.66 18.07,23.72 13.93,23.72 10.34,21.66 8.27,18.07 8.27,13.93 10.34,10.34 13.93,8.28"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.45"
        strokeLinejoin="round"
        fill="transparent"
      />
      {/* 中心圆点 */}
      <circle cx="16" cy="16" r="3.2" fill="currentColor" />
    </svg>
  );
};

/**
 * 路由分片加载期间的沉静轻量骨架屏（贴合 --bg-canvas 避免布局抖动）
 */
const PageSkeleton: FC = () => {
  return (
    <div
      className="min-h-[60vh] w-full bg-[var(--bg-canvas)] flex flex-col gap-6 animate-pulse select-none"
      aria-busy="true"
      aria-label="正在加载视图"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-7 w-44 rounded-lg bg-[var(--bg-subtle)]" />
          <div className="h-4 w-64 rounded-md bg-[var(--bg-subtle)]/75" />
        </div>
        <div className="h-9 w-28 rounded-xl bg-[var(--bg-subtle)]" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 h-[360px] rounded-2xl bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)]" />
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="h-36 rounded-2xl bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)]" />
          <div className="h-52 rounded-2xl bg-[var(--bg-subtle)]/60 border border-[var(--border-subtle)]" />
        </div>
      </div>
    </div>
  );
};

/**
 * 全屏导览分片加载期间的沉静占位
 */
const WelcomeSkeleton: FC = () => {
  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 select-none">
      <LoadingDodecagon />
    </div>
  );
};

/**
 * 核心路由与顶层页面装配组件
 */
const AppRouter: FC = () => {
  const {
    isReady,
    activeRoute,
    navigate,
    resolvedTheme,
    preferences,
    toggleTheme,
    toggleLanguage,
    playerProfile,
  } = useApp();

  // 首屏就绪后利用浏览器空闲时间温和预取高频相邻路由，零首屏带宽占用
  useEffect(() => {
    if (!isReady || typeof window === 'undefined') {
      return undefined;
    }

    const targets: AppRoute[] =
      activeRoute === 'welcome'
        ? ['dashboard', 'assess']
        : ['assess', 'history'];

    const triggerPrefetch = (): void => {
      for (const target of targets) {
        if (target !== activeRoute) {
          prefetchRoute(target);
        }
      }
    };

    const idleWindow = window as Window & {
      requestIdleCallback?: (
        callback: () => void,
        options?: { timeout: number },
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof idleWindow.requestIdleCallback === 'function') {
      const idleId = idleWindow.requestIdleCallback(triggerPrefetch, {
        timeout: 2500,
      });
      return () => {
        idleWindow.cancelIdleCallback?.(idleId);
      };
    }

    const timerId = window.setTimeout(triggerPrefetch, 1500);
    return () => {
      window.clearTimeout(timerId);
    };
  }, [activeRoute, isReady]);

  // 仅当全新访客尚无启动壳层快照时，在首次单事务探测期间渲染静谧等待画面
  if (!isReady) {
    return (
      <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)] flex flex-col items-center justify-center p-6 select-none">
        <LoadingDodecagon />
        <p className="mt-4 text-xs font-editorial tracking-widest text-[var(--text-muted)]">
          与理想中的自己对话 · 飞盘之轮
        </p>
      </div>
    );
  }

  // 首次理念导览视图：全屏沉浸沉静阅读，不受工作台侧栏干扰
  if (activeRoute === 'welcome') {
    return (
      <Suspense fallback={<WelcomeSkeleton />}>
        <WelcomeGuidePage mode="welcome" />
      </Suspense>
    );
  }

  // 匹配各子路由内容并挂载于标准 AppShell 壳层中
  const renderCurrentPage = (): ReactElement => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'assess':
        return <AssessStudioPage />;
      case 'history':
        return <HistoryPage />;
      case 'share':
        return <ShareStudioPage />;
      case 'team':
        return <TeamStudioPage />;
      case 'guide':
        return <WelcomeGuidePage mode="guide" />;
      case 'goals':
        return <GoalsAndSettingsPage initialSection="goals" />;
      case 'settings':
        return <GoalsAndSettingsPage initialSection="settings" />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <AppShell
      activeRoute={activeRoute}
      onNavigate={navigate}
      onPrefetchRoute={prefetchRoute}
      resolvedTheme={resolvedTheme}
      themeMode={preferences.themeMode}
      onToggleTheme={() => {
        void toggleTheme();
      }}
      language={preferences.language}
      onToggleLanguage={() => {
        void toggleLanguage();
      }}
      playerProfile={playerProfile}
    >
      <Suspense fallback={<PageSkeleton />}>{renderCurrentPage()}</Suspense>
    </AppShell>
  );
};

/**
 * 根应用入口组件：以全局状态提供者 AppProvider 包裹路由体系
 */
export const App: FC = () => {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
};
