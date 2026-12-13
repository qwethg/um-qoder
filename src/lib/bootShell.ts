import type {
  AppPreferences,
  LanguageCode,
  RadarChartStyle,
  ThemeMode,
} from '../types/domain';

/**
 * 零阻塞启动壳层本地快照键名（与 index.html 内联首屏防闪烁脚本保持 100% 一致）
 */
export const BOOT_SHELL_STORAGE_KEY = 'uw_boot_shell';

/**
 * 启动壳层轻量快照结构（序列化后约 150~180 字节）
 */
export interface BootShellSnapshot {
  themeMode: ThemeMode;
  language: LanguageCode;
  hasCompletedOnboarding: boolean;
  radarThemeId: string;
  radarStyle: RadarChartStyle;
}

/** 校验外观主题模式合法性 */
function isValidThemeMode(value: unknown): value is ThemeMode {
  return value === 'light' || value === 'dark' || value === 'system';
}

/** 校验界面语言合法性 */
function isValidLanguage(value: unknown): value is LanguageCode {
  return value === 'zh' || value === 'en';
}

/** 校验雷达图渲染几何风格合法性 */
function isValidRadarStyle(value: unknown): value is RadarChartStyle {
  return value === 'stepped' || value === 'polygon';
}

/**
 * 同步读取 localStorage 中的启动壳层轻量快照
 * 全面容错处理：无痕浏览、禁用存储、SSR、jsdom 或损坏 JSON 时均安全返回 null
 */
export function readBootShell(): Partial<AppPreferences> | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return null;
    }
    const raw = window.localStorage.getItem(BOOT_SHELL_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    const record = parsed as Record<string, unknown>;
    const result: Partial<AppPreferences> = {};

    if (isValidThemeMode(record.themeMode)) {
      result.themeMode = record.themeMode;
    }
    if (isValidLanguage(record.language)) {
      result.language = record.language;
    }
    if (typeof record.hasCompletedOnboarding === 'boolean') {
      result.hasCompletedOnboarding = record.hasCompletedOnboarding;
    }
    if (
      typeof record.radarThemeId === 'string' &&
      record.radarThemeId.trim().length > 0
    ) {
      result.radarThemeId = record.radarThemeId;
    }
    if (isValidRadarStyle(record.radarStyle)) {
      result.radarStyle = record.radarStyle;
    }

    return Object.keys(result).length > 0 ? result : null;
  } catch {
    return null;
  }
}

/**
 * 将核心启动偏好同步写入 localStorage 轻量快照，供下次首帧零阻塞渲染与主题防闪烁使用
 * 全面容错处理：配额满、隐私模式、SSR 或 jsdom 异常时静默降级
 */
export function writeBootShell(prefs: AppPreferences): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    const snapshot: BootShellSnapshot = {
      themeMode: prefs.themeMode,
      language: prefs.language,
      hasCompletedOnboarding: prefs.hasCompletedOnboarding,
      radarThemeId: prefs.radarThemeId,
      radarStyle: prefs.radarStyle,
    };
    window.localStorage.setItem(
      BOOT_SHELL_STORAGE_KEY,
      JSON.stringify(snapshot),
    );
  } catch {
    // 隐私模式或存储受限时静默忽略，不影响主流程运行
  }
}
