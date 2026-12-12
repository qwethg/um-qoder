import '@testing-library/jest-dom';
import 'fake-indexeddb/auto';

// 为 jsdom 测试环境补齐浏览器 matchMedia 与 ResizeObserver 基础实现
if (typeof window !== 'undefined' && typeof window.matchMedia !== 'function') {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string): MediaQueryList => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: () => undefined,
      removeListener: () => undefined,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      dispatchEvent: () => false,
    }),
  });
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  class MockResizeObserver implements ResizeObserver {
    observe(): void {
      // 测试环境空实现
    }
    unobserve(): void {
      // 测试环境空实现
    }
    disconnect(): void {
      // 测试环境空实现
    }
  }
  globalThis.ResizeObserver = MockResizeObserver;
}
