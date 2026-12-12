import type { FC, ReactElement } from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { DashboardPage } from './pages/DashboardPage';
import { AssessStudioPage } from './pages/AssessStudioPage';
import { HistoryPage } from './pages/HistoryPage';
import { ShareStudioPage } from './pages/ShareStudioPage';
import { TeamStudioPage } from './pages/TeamStudioPage';
import { WelcomeGuidePage } from './pages/WelcomeGuidePage';
import { GoalsAndSettingsPage } from './pages/GoalsAndSettingsPage';

/**
 * 数据就绪前的极简十二边形呼吸动效徽标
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

  // 本地 Dexie 数据仓库初始化中：渲染静谧极简呼吸等待画面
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
    return <WelcomeGuidePage mode="welcome" />;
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
      {renderCurrentPage()}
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
