import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// Ultimate Wheel v2 构建、分包策略、PWA 按需离线清单与 Vitest 单元测试配置
export default defineConfig({
  base: '/',
  esbuild: {
    // 剔除第三方库内联许可注释以减小构建体积
    legalComments: 'none',
  },
  build: {
    rollupOptions: {
      output: {
        // 将核心运行时依赖拆分为独立长效缓存分包，消除 >500kB 单包体积告警
        manualChunks(id) {
          if (!id.includes('node_modules')) {
            return undefined;
          }
          if (
            id.includes('react-markdown') ||
            id.includes('remark-') ||
            id.includes('rehype-') ||
            id.includes('micromark') ||
            id.includes('mdast-') ||
            id.includes('unist-') ||
            id.includes('hast-') ||
            id.includes('unified') ||
            id.includes('vfile')
          ) {
            return 'vendor-markdown';
          }
          if (id.includes('motion') || id.includes('framer-motion')) {
            return 'vendor-motion';
          }
          if (id.includes('dexie')) {
            return 'vendor-dexie';
          }
          if (
            id.includes('/react/') ||
            id.includes('\\react\\') ||
            id.includes('react-dom') ||
            id.includes('scheduler')
          ) {
            return 'vendor-react';
          }
          return undefined;
        },
      },
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      // 全量预缓存核心壳层与所有 JS/CSS 分包（保障首次离线完整可用），对实际命中的 WOFF2 字体分片与扩展字库样式执行运行时永久离线缓存
      workbox: {
        globIgnores: ['fonts/**'],
        runtimeCaching: [
          {
            urlPattern: /\/fonts\/.*\.woff2$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'uw-woff2-fonts',
              expiration: {
                maxEntries: 200,
                maxAgeSeconds: 365 * 24 * 60 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
          {
            urlPattern: /\/fonts\/.*\.css$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'uw-font-styles',
              expiration: {
                maxEntries: 10,
                maxAgeSeconds: 365 * 24 * 60 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
      manifest: {
        name: 'Ultimate Wheel · 飞盘之轮',
        short_name: '飞盘之轮',
        description: '与理想中的自己对话 · 极限飞盘能力自我评估与成长追踪',
        theme_color: '#0B0E14',
        background_color: '#0B0E14',
        display: 'standalone',
        icons: [
          {
            src: 'favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./tests/setup.ts'],
  },
});
