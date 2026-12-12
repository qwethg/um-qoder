# Ultimate Wheel v2（现代 Web 重制版）分步实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `/swarm` multi-model parallel orchestration or `superpowers:subagent-driven-development` / `superpowers:executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在保留 `legacy-flutter-v1` 分支的前提下，于 `UW-qoder` 主线从零构建一套兼具「昼省 · 夜芒」编辑级视觉质感、正十二边形 10 阶梯形 OKLCH 雷达图、实时生长互动评估台、3 款超清「飞盘选手能力卡」分享工坊、AI 教练金句与微焦点闭环、且 100% 兼容导入旧版 v1 备份 JSON 的 React + TypeScript + Vite + PWA 现代 Web 应用。

**Architecture:** 采用无后端纯浏览器本地架构（`Dexie / IndexedDB`），通过纯函数核心层（`src/lib/`：数学指标、OKLCH 色彩空间转换、正十二边形梯形几何、v1/v2 备份迁移、AI 报告解析）驱动高内聚的 React 视图层与独立确定性的 `1080×1440` HTML5 Canvas 海报渲染引擎，确保屏幕渲染与导出图片几何色彩完全一致，并通过 Vitest 单元测试锁定全部核心算法。

**Tech Stack:** React 19, TypeScript 5 (strict), Vite 6, Tailwind CSS v4, Framer Motion (`motion`), Lucide React, Dexie.js (IndexedDB), React Markdown, vite-plugin-pwa, Vitest, Testing Library, ESLint 9.

---

## 多模型 Swarm 并行编排拓扑（供 Coordinator 直接采用）

为充分发挥不同模型的性价比与专长，并彻底避免文件合并冲突，全工程划分为 **3 个阶段（地界零重叠）**：

```mermaid
flowchart TD
    T1["阶段一 · 基座立项 (Coordinator 或 Pro 模型)<br/>Task 1: 迁移字体、清理旧 Flutter 文件、初始化 Vite+TS+Tailwind+Vitest<br/>Task 2: 冻结全局接口契约 src/types/domain.ts"]
    T1 --> W1
    T1 --> W2
    T1 --> W3
    W1["阶段二 Worker A · 核心图形与色彩引擎 (Pro / 高推理模型)<br/>地界: src/lib/colorEngine.ts, src/lib/wheelGeometry.ts,<br/>src/components/wheel/*, src/services/cardCanvasRenderer.ts,<br/>tests/colorAndGeometry.test.ts, tests/wheelChart.test.tsx"]
    W2["阶段二 Worker B · 领域常量、存储与迁移算法 (Flash / 高速模型)<br/>地界: src/constants/*, src/lib/metrics.ts, src/lib/backupMigration.ts,<br/>src/lib/aiParser.ts, src/db/*, src/services/aiCoachService.ts,<br/>tests/metrics.test.ts, tests/backupMigration.test.ts, tests/aiParser.test.ts"]
    W3["阶段二 Worker C · 主题令牌与响应式壳层骨架 (Flash / 高速模型)<br/>地界: src/styles/index.css, src/components/layout/*, public/favicon.svg"]
    W1 --> T3
    W2 --> T3
    W3 --> T3
    T3["阶段三 · 页面组装、海报工坊联调与全套门禁验收<br/>Worker D (Pro): DashboardPage + AssessStudioPage + ShareStudioPage + AppContext<br/>Worker E (Flash): WelcomeGuidePage + HistoryPage + GoalsAndSettingsPage + CI 部署配置<br/>Coordinator: 汇总合并 → typecheck / lint / test / build 全绿验收"]
```

> **并行铁律**：
> 1. `package.json`、`package-lock.json`、`tsconfig.json`、`src/types/domain.ts` 仅允许在 **阶段一** 一次性安装并冻结，阶段二各 Worker **严禁私自改依赖或契约类型**；
> 2. 每个 Worker 只允许读写分配给自己的路径白名单，使用 `workspace: "share"` 独立工作副本开发，自测通过后交由 Coordinator 合并与全量回归。

---

## 文件目录职责总图

- `public/fonts/LXGWWenKaiGBLite-Regular.ttf`：从旧版 `assets/fonts/` 迁移保留的人文衬线/楷体字库
- `public/favicon.svg`：正十二边形飞盘之轮矢量品牌图标
- `src/types/domain.ts`：全应用唯一领域数据结构与接口契约（冻结）
- `src/constants/abilities.ts`：4 大维度 × 12 项飞盘能力定义 + 48 条（3/5/7/10 分）默认标准双语文案
- `src/constants/themes.ts`：完整继承旧版的 13 套预设艺术色板（保持 `preset_1`..`preset_16` 原 ID）
- `src/constants/aiProviders.ts`：内置智谱 GLM 免费通道 + 8 大模型服务商配置与结构化教练 System Prompt
- `src/constants/guideContent.ts`：《Off-Beat Ultimate-02 Ultimate Wheel》完整原文 Markdown
- `src/constants/i18n.ts`：中英双语词典与轻量翻译函数 `t()`
- `src/lib/metrics.ts`：总分、均分、四维均分、`0-100 OVR` 竞技评分、圆融度（`Balance %`）、分差及深度校准触发判定
- `src/lib/colorEngine.ts`：sRGB ↔ OKLCH 色彩空间转换与 10 阶感知均匀阶梯色生成
- `src/lib/wheelGeometry.ts`：正十二边形蛛网坐标、带微缝的 10 阶等腰梯形路径（含 `0.5` 半阶）、经典多边形坐标、外圈象限自适应标签锚点
- `src/lib/backupMigration.ts`：旧版 Flutter `version: 1` JSON 无损解析转换 + 新版 `version: 2` JSON 导入导出
- `src/lib/aiParser.ts`：从流式 Markdown 中提取 `≤35` 字球员判词、摘要与推荐微焦点能力 ID
- `src/db/database.ts`：Dexie IndexedDB 数据库定义与类型安全的数据读写仓储
- `src/services/aiCoachService.ts`：SSE 流式大模型客户端（含 SHA-256 缓存、取消控制、429 指数退避重试、`VITE_GLM_FREE_KEY` 环境变量读取）
- `src/services/cardCanvasRenderer.ts`：`1080×1440` 高分屏 Canvas 2D 海报绘制引擎（暗夜竞技球员卡、纸本典藏画报卡、时光叠影成长卡）
- `src/styles/index.css`：Tailwind CSS v4 + 「昼省 · 夜芒」双态 CSS 变量 + 三层字体与静态噪点肌理
- `src/context/AppContext.tsx`：全局状态中心（评估记录、目标设定、玩家名片、微焦点、主题与语言设置）
- `src/components/layout/AppShell.tsx`：桌面侧栏工作台 + 移动端悬浮胶囊底栏响应式壳层
- `src/components/wheel/UltimateWheelChart.tsx`：交互式正十二边形 10 阶梯形 SVG 雷达图（支持悬停/点击单瓣聚焦、平滑过渡、双轮灰阶虚线叠影对比、多边形模式切换）
- `src/components/ai/AiCoachPanel.tsx`：专属判词条（支持行内手动编辑）、流式报告折叠阅读器与一键锁定微焦点交互
- `src/pages/WelcomeGuidePage.tsx`：4 幕首次理念导览 + 《Off-Beat》原文阅读页
- `src/pages/DashboardPage.tsx`：图腾仪表盘主页（主轮、均分/圆融度/总分三联卡、微焦点追踪、四维明细舱、AI 教练面板、深度校准提醒）
- `src/pages/AssessStudioPage.tsx`：实时生长互动评估台（同屏联动飞盘之轮、Ghost 虚影滑块 + `±0.5` 微调键、动态 `3/5/7/10` 锚点浮现、折叠随笔、可选 4 步沉浸分幕仪式模式）
- `src/pages/HistoryPage.tsx`：时光回溯（时间轴列表 + 双轮叠影对比与进退步 Top 3 + 修正量程的多维趋势折线图）
- `src/pages/ShareStudioPage.tsx`：飞盘选手能力卡工坊（纯本地玩家名片编辑含头像正方形裁切、3 款模板实时高清预览、PNG 下载与系统分享）
- `src/pages/GoalsAndSettingsPage.tsx`：12×4 个人目标锚点编辑器 + 雷达主题画廊与自定义配色器 + 8 服务商 AI 配置 + v1/v2 JSON 备份恢复

---

## 阶段一：基座清理、脚手架初始化与全局类型契约冻结

### Task 1: 验证旧版封存分支、迁移字体资产并初始化现代 Web 工程

**Files:**
- Preserve: `public/fonts/LXGWWenKaiGBLite-Regular.ttf`（从 `assets/fonts/LXGWWenKaiGBLite-Regular.ttf` 复制）
- Remove: 旧 Flutter 目录（`lib/`, `test/`, `android/`, `ios/`, `linux/`, `macos/`, `windows/`, `web/`, `build/`, `UltimateWheel_Release/`, `.dart_tool/`, `.idea/`, `.qoder/`, `.trae/`）及根目录遗留文件（`pubspec.yaml`, `pubspec.lock`, `analysis_options.yaml`, `devtools_options.yaml`, `ultimate_wheel.iml`, `.metadata`, `.flutter-plugins-dependencies`, `find_untranslated.dart`, `strings.json`, `strings.txt`, `analyze.txt`, `flutter_01.log`, `flutter_02.log`, `flutter_03.log`, `nul`, `*.hive`, `*.lock`）
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`, `index.html`, `.env.example`, `src/vite-env.d.ts`
- Modify: `.gitignore`

- [ ] **Step 1: 核验 `legacy-flutter-v1` 分支已完好指向旧版提交 `6ae49da`**

Run (in `UW-qoder`):
```powershell
git rev-parse --verify legacy-flutter-v1
git show legacy-flutter-v1:pubspec.yaml | Select-Object -First 5
```
Expected: 返回有效 commit hash 且能读取旧版 `pubspec.yaml`，证明封存无损。

- [ ] **Step 2: 抢先迁移霞鹜文楷字体至 `public/fonts/`，随后清理旧 Flutter 目录与运行垃圾**

Run (in `UW-qoder`):
```powershell
New-Item -ItemType Directory -Force -Path "public/fonts" | Out-Null
Copy-Item -LiteralPath "assets/fonts/LXGWWenKaiGBLite-Regular.ttf" -Destination "public/fonts/LXGWWenKaiGBLite-Regular.ttf" -Force
$dirsToRemove = @("lib","test","android","ios","linux","macos","windows","web","build","UltimateWheel_Release","assets",".dart_tool",".idea",".qoder",".trae")
foreach ($d in $dirsToRemove) { if (Test-Path -LiteralPath $d) { Remove-Item -LiteralPath $d -Recurse -Force } }
Get-ChildItem -File -Force | Where-Object { $_.Name -match '\.(hive|lock|iml|log)$' -or $_.Name -in @('pubspec.yaml','analysis_options.yaml','devtools_options.yaml','.metadata','.flutter-plugins-dependencies','find_untranslated.dart','strings.json','strings.txt','analyze.txt','nul') } | Remove-Item -Force
```
Expected: `public/fonts/LXGWWenKaiGBLite-Regular.ttf` 存在（文件大小 > 1MB），根目录清爽保留 `docs/`, `.github/`, `.gitignore`, `AGENTS.md`, `CLAUDE.md`, `README.md`, `Ultimate Wheel project Rule.md`。

- [ ] **Step 3: 写入 `package.json`、`tsconfig.json`、`vite.config.ts`、`eslint.config.js`、`index.html` 与 `.env.example`**

Create `package.json`:
```json
{
  "name": "ultimate-wheel-web",
  "private": true,
  "version": "2.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "typecheck": "tsc --noEmit",
    "lint": "eslint .",
    "test": "vitest run",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "dexie": "^4.0.11",
    "dexie-react-hooks": "^1.1.7",
    "lucide-react": "^0.475.0",
    "motion": "^12.4.7",
    "react": "^19.0.0",
    "react-dom": "^19.0.0",
    "react-markdown": "^9.0.3"
  },
  "devDependencies": {
    "@eslint/js": "^9.20.0",
    "@tailwindcss/vite": "^4.0.6",
    "@testing-library/jest-dom": "^6.6.3",
    "@testing-library/react": "^16.2.0",
    "@types/react": "^19.0.8",
    "@types/react-dom": "^19.0.3",
    "eslint": "^9.20.0",
    "eslint-plugin-react-hooks": "^5.1.0",
    "fake-indexeddb": "^6.0.0",
    "globals": "^15.14.0",
    "jsdom": "^26.0.0",
    "tailwindcss": "^4.0.6",
    "typescript": "~5.7.3",
    "typescript-eslint": "^8.24.0",
    "vite": "^6.1.0",
    "vite-plugin-pwa": "^0.21.1",
    "vitest": "^3.0.5"
  }
}
```

Create `tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "isolatedModules": true,
    "moduleDetection": "force",
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUncheckedIndexedAccess": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["vitest/globals", "vite/client"]
  },
  "include": ["src", "tests"]
}
```

Create `vite.config.ts`:
```typescript
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

// 注意：若未安装 @vitejs/plugin-react，可一并加入 devDependencies；保持 esbuild/react-jsx 构建与 PWA 离线清单
export default defineConfig({
  base: '/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'fonts/LXGWWenKaiGBLite-Regular.ttf'],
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
```
*(注：`package.json` 的 `devDependencies` 中同步包含 `"@vitejs/plugin-react": "^4.3.4"`。)*

Create `.env.example`:
```dotenv
# 可选：智谱 GLM 内置免费通道 API Key（请配置在本地 .env.local 或 GitHub Actions Secrets，切勿提交真实密钥）
VITE_GLM_FREE_KEY=
```

Update `.gitignore` to ensure `node_modules/`, `dist/`, `.env`, `.env.local`, `.env.*.local`, `.agent-tmp/` are ignored.

- [ ] **Step 4: 安装依赖并验证空壳构建/测试命令畅通**

Run: `npm install` (如遇沙盒网络限制按规范切 `BypassSandbox: true` 仅执行 `npm install`)，随后在沙盒内验证 `npx tsc --version` 与 `npx vitest --version`。

---

### Task 2: 冻结全局领域类型契约 `src/types/domain.ts` 与测试初始化 `tests/setup.ts`

**Files:**
- Create: `src/types/domain.ts`
- Create: `tests/setup.ts`

- [ ] **Step 1: 创建 `src/types/domain.ts` 完整定义所有跨模块接口（中文注释）**

必须完整包含：
- `AbilityCategory = 'athleticism' | 'awareness' | 'technique' | 'mind'`
- `PillarCode = 'ATH' | 'AWR' | 'TEC' | 'MNT'`
- `AbilityDefinition`（`id`, `order`, `category`, `pillar`, `nameZh`, `nameEn`, `descZh`, `descEn`）
- `GoalTier = 3 | 5 | 7 | 10` 及 `GoalDescriptions = Partial<Record<GoalTier, string>>`
- `AssessmentType = 'deep' | 'quick'`
- `AssessmentRecord`（含 `id`, `createdAt`, `type`, `scores`, `notes`, `overallNote`, `aiAnalysisContent`, `aiAnalysisGeneratedAt`, `aiAnalysisSummary`, `aiVerdict`, `microFocusIds`）
- `GoalSettingRecord`（`abilityId`, `scoreDescriptions`）
- `PlayerRole = 'Handler' | 'Cutter' | 'Hybrid' | ''`
- `PlayerProfile`（`nickname`, `jerseyNumber`, `role`, `teamName`, `avatarDataUrl`）
- `RadarThemeConfig`（`id`, `name`, `nameEn`, `isCustom`, `isDefault`, `athleticismColor`, `awarenessColor`, `techniqueColor`, `mindColor`）
- `RadarChartStyle = 'stepped' | 'polygon'`
- `ShareCardTemplate = 'obsidian-pro' | 'editorial-paper' | 'growth-overlay'`
- `ScoreScaleMode = 'ovr-100' | 'classic-10'`
- `AiProviderId = 'glmFree' | 'siliconflow' | 'deepseek' | 'kimi' | 'glm' | 'aliyun' | 'openai' | 'gemini'`
- `AiProviderConfig`、`AiUserSettings`、`AppPreferences`
- `AssessmentMetrics`（`totalScore`, `averageScore`, `ovrScore`, `balanceScore`, `categoryScores`, `pillarRatings`）
- `BackupPayloadV1` 与 `BackupPayloadV2`

- [ ] **Step 2: 创建 `tests/setup.ts` 注入 `@testing-library/jest-dom` 与 `fake-indexeddb/auto`**

- [ ] **Step 3: 运行 `npm run typecheck` 确认零错误并提交基座 Commit**

```powershell
npm run typecheck
git add .
git commit -m "chore: scaffold Ultimate Wheel v2 web base and freeze domain types"
```

---

## 阶段二：三大无重叠并行开发轨道（Swarm Parallel Tracks）

### Track A（推荐 Pro / 高推理模型）：OKLCH 色彩引擎、正十二边形阶梯几何、SVG 雷达图与超清球员卡 Canvas 引擎

#### Task A1: 实现 OKLCH 感知均匀阶梯色彩引擎 (`src/lib/colorEngine.ts`)

**Files:**
- Create: `src/lib/colorEngine.ts`
- Test: `tests/colorAndGeometry.test.ts`

- [ ] **Step 1: 先编写失败测试（验证 Hex ↔ OKLCH 往返精度与 10 阶色带明度单调性）**
- 验证输入 `#E68E46` 转 OKLCH 再转回 Hex 的各通道误差 `<= 1`；
- 验证 `generatePetalStepColors(baseHex, siblingIndex, siblingTotal, isDark)` 返回长度为 `10` 的有效 RGBA/Hex 数组，且同维度不同子项色相偏移不超过 `±4°`（绝不出现旧版 `±45°` 脏色），从第 1 阶到第 10 阶不透明度单调递增。

- [ ] **Step 2: 实现 sRGB ↔ Linear RGB ↔ OKLab ↔ OKLCH 纯数学转换与 10 阶色彩生成函数**

- [ ] **Step 3: 运行 `npx vitest run tests/colorAndGeometry.test.ts` 验证通过**

#### Task A2: 实现正十二边形蛛网与等腰梯形色阶几何引擎 (`src/lib/wheelGeometry.ts`)

**Files:**
- Create: `src/lib/wheelGeometry.ts`
- Modify: `tests/colorAndGeometry.test.ts`

- [ ] **Step 1: 补充几何单元测试**
- 验证 12 个扇区中心角依次为 `-90°, -60°, ..., 240°`；
- 验证当分数为 `7.5` 时，`computePetalTrapezoids` 精确产出 `8` 个多边形（7 个全阶 + 1 个半径停在 `0.75 * R` 的半高阶），每个梯形的四顶点严格位于左右边界射线（带法向微缝内缩）与同心十二边形直线弦上（而非圆弧！）；
- 验证分数为 `0` 时产出 `0` 个梯形；
- 验证外圈 12 个标签锚点的水平对齐属性（顶部/底部 `middle`，右侧 `start`，左侧 `end`）无碰撞。

- [ ] **Step 2: 实现完整几何计算函数（同时输出 SVG `points` 字符串与原始 `{x, y}[]` 数组供 Canvas 海报渲染直接复用）**

- [ ] **Step 3: 运行 `npx vitest run tests/colorAndGeometry.test.ts` 全绿通过**

#### Task A3: 构建交互式 `<UltimateWheelChart />` SVG 组件 (`src/components/wheel/UltimateWheelChart.tsx`)

**Files:**
- Create: `src/components/wheel/UltimateWheelChart.tsx`
- Test: `tests/wheelChart.test.tsx`

- [ ] **Step 1: 编写组件交互与渲染测试**
- 验证传入 12 项评分时，正确渲染 10 层十二边形蛛网、对应数量的阶梯梯形 `polygon` 以及外圈 12 项能力名称与分数文本；
- 验证传入 `comparisonScores` 时，正确叠加底层灰阶虚线历史轮廓层；
- 验证点击某个扇区触发 `onSelectAbility(abilityId)` 回调并进入高亮聚焦态；
- 验证 `styleMode="polygon"` 时切换渲染为闭合十二边形连线路径。

- [ ] **Step 2: 实现 `<UltimateWheelChart />`**
- 支持 `scores`、`comparisonScores`、`theme`、`styleMode`、`selectedAbilityId`、`onSelectAbility`、`microFocusIds`、`compact`（用于移动端顶部吸顶迷你实时轮与历史列表缩略轮）与 `animated` 属性；
- 使用平滑过渡动画使评估台拖动滑块时每一阶梯形自然呼吸点亮。

- [ ] **Step 3: 运行 `npx vitest run tests/wheelChart.test.tsx` 验证全绿**

#### Task A4: 实现 `1080×1440` 高分屏球员卡 Canvas 2D 渲染引擎 (`src/services/cardCanvasRenderer.ts`)

**Files:**
- Create: `src/services/cardCanvasRenderer.ts`

- [ ] **Step 1: 使用同一套 `wheelGeometry.ts` 与 `colorEngine.ts` 实现三大高定海报模板**
1. **`obsidian-pro`（暗夜竞技球员卡）**：
   - `1080×1440` 深海黑曜径向底色 + 右上角几何六边形微网格肌理；
   - 顶部左区：圆形金属细边头像（无头像时绘制带首字母或飞盘几何徽章的高质感占位头像）+ 昵称 + 队名与场上角色胶囊（`HANDLER / CUTTER / HYBRID`）；
   - 顶部右区：超醒目等宽竞技大字（若填了背号则并列展示 `#25` 与 `OVR 86`，未填背号则主显巨幅 `86 OVR`）；
   - 中央主视觉：带柔和微光外沿的正十二边形 10 阶梯形飞盘之轮（高分花瓣 `>=5.0` 在 `0.68` 半径处精致内嵌分值，外圈清晰排布 12 项能力名与外移低分）；
   - 下方四栏竞技数据舱：`ATH | AWR | TEC | MNT`（支持 `0-99` 竞技整数分与 `0-10` 经典小数分）；
   - 金句舱：使用霞鹜文楷居中排版 `“<35字以内球员判词>”`；
   - 底栏：十二边形飞盘之轮矢量徽标 + `Ultimate Wheel · 与理想中的自己对话` + 评估日期戳。
2. **`editorial-paper`（纸本典藏画报卡）**：
   - 暖宣纸米白底色 + 细黑线画报边框 + 杂志刊头式日期与圆融度指标 + 彩色十二边形阶梯轮 + 四维极简横条 + 文楷手记签注。
3. **`growth-overlay`（时光叠影成长卡）**：
   - 展示两次评估的日期跨度、双轮叠影图（历史灰阶虚线 + 当前彩色阶梯）、总评/圆融度净增减徽章、以及进步最大的 Top 3 能力高光条。

- [ ] **Step 2: 封装 PNG Blob 导出、一键文件下载与 `navigator.share` 系统级图片分享辅助函数**

---

### Track B（推荐 Flash / 高速模型）：领域常量提取、数学指标、v1/v2 备份无损迁移、IndexedDB 与 AI 流式服务

#### Task B1: 完整迁移 12 项能力、48 条默认目标文案、13 套预设主题、《Off-Beat》原文与双语词典

**Files:**
- Create: `src/constants/abilities.ts`
- Create: `src/constants/themes.ts`
- Create: `src/constants/aiProviders.ts`
- Create: `src/constants/guideContent.ts`
- Create: `src/constants/i18n.ts`

- [ ] **Step 1: 从 `legacy-flutter-v1` 分支精确提取全部领域文本与色值**
- `abilities.ts`：完整包含 `running_jumping` 到 `mentality` 12 项能力的顺序、中英文名、描述及全部 `12 × 4 = 48` 条 `3/5/7/10` 默认标准文本；
- `themes.ts`：完整保留旧版 13 套预设主题（`preset_1` 古雅石庭 ~ `preset_16` 律动霓虹）的原 ID 与四维 Hex 颜色；
- `guideContent.ts`：一字不差保留原 `guide_content.dart` 中的《Off-Beat Ultimate-02 Ultimate Wheel》长文；
- `aiProviders.ts`：配置 `glmFree`（读取 `import.meta.env.VITE_GLM_FREE_KEY`）及 `siliconflow`, `deepseek`, `kimi`, `glm`, `aliyun`, `openai`, `gemini` 共 8 个选项，内置结构化温和教练 System Prompt（首行产出 `> 【判词】：...`）。

#### Task B2: 实现核心数学指标计算 (`src/lib/metrics.ts`) 与单元测试 (`tests/metrics.test.ts`)

**Files:**
- Create: `src/lib/metrics.ts`
- Test: `tests/metrics.test.ts`

- [ ] **Step 1: 编写全面边界测试**
- 全 `0` 分时：`totalScore = 0`, `averageScore = 0`, `ovrScore = 0`, `balanceScore = 0`；
- 全 `8.5` 分时：`totalScore = 102.0`, `averageScore = 8.5`, `ovrScore = 85`, `balanceScore = 100`，四维 `ATH/AWR/TEC/MNT` 均为 `85`；
- 极端偏科（6 项 `10` 分、6 项 `0` 分，标准差 `5.0 >= 3.5`）时：`balanceScore = 0`；
- 验证 `shouldPromptDeepRecalibration`：距上次 `'deep'` 评估连续 `>= 5` 次 `'quick'` 或间隔 `> 90` 天返回 `true`，否则 `false`。

- [ ] **Step 2: 实现 `src/lib/metrics.ts` 并跑通 `npx vitest run tests/metrics.test.ts`**

#### Task B3: 实现旧版 Flutter `version: 1` 与新版 `version: 2` 备份无损导入导出 (`src/lib/backupMigration.ts`)

**Files:**
- Create: `src/lib/backupMigration.ts`
- Test: `tests/backupMigration.test.ts`

- [ ] **Step 1: 编写针对真实 Flutter v1 JSON 样本的迁移测试**
- 构造与旧版 `BackupService` 完全一致的 `version: 1` JSON（`type: 0` 和 `type: 1` 整数枚举、`goalSettings` 字符串数字键 `"3","5","7","10"`、带 `aiAnalysisSummary` 的历史记录），断言解析后：
  - `type` 精确映射为 `'deep'` / `'quick'`；
  - 12 项分数全部保留且钳制为合法 `0.5` 刻度；
  - 目标描述无损还原；
  - 自动从旧版 `aiAnalysisSummary` 提取出首句 `<=35` 字 `aiVerdict`；
- 同时测试 `version: 2` 导出再导入的完整幂等往返（包含 `playerProfile`、`customThemes`、`microFocusIds`），以及非法 JSON 抛出明确中文可读错误。

- [ ] **Step 2: 实现 `src/lib/backupMigration.ts` 并跑通 `npx vitest run tests/backupMigration.test.ts`**

#### Task B4: 实现 AI 判词解析器、IndexedDB 本地数据库与流式 AI 教练客户端

**Files:**
- Create: `src/lib/aiParser.ts`
- Create: `src/db/database.ts`
- Create: `src/services/aiCoachService.ts`
- Test: `tests/aiParser.test.ts`

- [ ] **Step 1: 测试并实现 `aiParser.ts`**
- 解析 `> 【判词】：风起于青萍之末，稳健的传接正在托起你更广阔的场上视野。` 提取纯文本判词（自动去除首尾书名号/引号并截断在 35 字安全上限内）；当模型未按固定前缀输出时，优雅降级提取总体评价第一句。

- [ ] **Step 2: 实现 `src/db/database.ts`（Dexie IndexedDB）**
- 建表 `assessments`、`goalSettings`、`customThemes`、`aiCache`、`kv`（存储 `playerProfile`、`preferences`、`aiSettings`、`activeMicroFocusIds`），提供完整的增删改查与事务级批量导入覆盖/合并方法。

- [ ] **Step 3: 实现 `src/services/aiCoachService.ts`**
- 支持 OpenAI 兼容 `/chat/completions` SSE `data:` 流式增量回调、SHA-256 输入指纹本地缓存命中、`AbortController` 随时取消、`429` 限流最多 2 次指数退避自动重试；
- **安全红线**：`glmFree` 仅从 `import.meta.env.VITE_GLM_FREE_KEY` 读取密钥；当该环境变量为空时，明确返回友好提示引导用户在设置页配置自有 API Key 或本地 `.env.local`，源码中**零硬编码密钥**。

---

### Track C（推荐 Flash / 高速模型）：「昼省 · 夜芒」设计令牌样式与响应式工作室壳层

#### Task C1: 编写全局样式、三层字体加载与双态主题令牌 (`src/styles/index.css`)

**Files:**
- Create: `src/styles/index.css`
- Create: `public/favicon.svg`

- [ ] **Step 1: 配置 `@font-face` 加载 `/fonts/LXGWWenKaiGBLite-Regular.ttf`，定义 `:root`（昼 · 宣纸编辑态）与 `[data-theme="dark"]`（夜 · 黑曜实验室）全部语义颜色变量、自定义平滑滑轨样式、微噪点背景层与 `tabular-nums` 工具类**

- [ ] **Step 2: 绘制正十二边形飞盘之轮几何矢量 `public/favicon.svg`**

#### Task C2: 构建响应式导航壳层 (`src/components/layout/AppShell.tsx`)

**Files:**
- Create: `src/components/layout/AppShell.tsx`

- [ ] **Step 1: 实现桌面端左侧极简工作室导航栏（`>=1024px`）与移动端悬浮胶囊底栏（`<1024px`），集成一键昼夜主题切换、中英语言切换与当前玩家名片微徽章**

---

## 阶段三：状态合龙、五大核心页面构建、部署流水线更新与全门禁验收

### Task 3: 构建全局响应式状态中心 (`src/context/AppContext.tsx`) 与 AI 教练面板 (`src/components/ai/AiCoachPanel.tsx`)

**Files:**
- Create: `src/context/AppContext.tsx`
- Create: `src/components/ai/AiCoachPanel.tsx`

- [ ] **Step 1: 连接 Dexie 仓储与 React 状态，同步 `<html data-theme="...">` 主题属性，提供评估保存、目标读写、玩家名片更新、微焦点锁定、备份导入导出的统一 Action**
- [ ] **Step 2: 实现 `<AiCoachPanel />`，支持一键流式生成、实时滚动阅读、行内直接点击修改「一句判词」（自动写回 `AssessmentRecord.aiVerdict`）以及一键将薄弱项加入本周期微焦点**

### Task 4: 构建核心重头戏页面——图腾主页、实时生长评估台与球员卡分享工坊（推荐 Pro 模型）

**Files:**
- Create: `src/pages/DashboardPage.tsx`
- Create: `src/pages/AssessStudioPage.tsx`
- Create: `src/pages/ShareStudioPage.tsx`

- [ ] **Step 1: 实现 `DashboardPage.tsx`（图腾仪表盘）**
- 空状态优雅引导首次评估；
- 有数据态采用非对称 Bento 布局：交互式正十二边形飞盘之轮（含扇区点击详情抽屉 + 快捷换肤 + 生成球员卡按钮）+ `总均分 / 圆融度 Balance % / 总分` 三联指标卡（带上次增减角标）+ 本周期 `1~3` 项微焦点追踪卡 + 四维能力进度舱 + `<AiCoachPanel />` + 深度校准温和提醒条。

- [ ] **Step 2: 实现 `AssessStudioPage.tsx`（「实时生长之轮」互动评估台）**
- 桌面端左轮右评双栏固定联动，移动端顶部吸顶迷你实时轮（点击可放大）+ 四维锚点导航；
- 支持「单页流式评估」与「4 幕沉浸仪式评估」一键切换；
- 每项能力配备：底层上次 **Ghost 虚影锚点** + `0.5` 刻度顺滑滑轨 + `-0.5 / +0.5` 精准微调按钮 + 右侧等宽实时分值与 `±` 差值 + 当前分值段自动浮现的 `3/5/7/10` 理想标准提示 + 可按需点开的「✎ 随笔」抽屉；
- 保存后展示温润的完成仪式反馈卡，直通 AI 分析与球员卡分享工坊。

- [ ] **Step 3: 实现 `ShareStudioPage.tsx`（「飞盘选手能力卡」分享工坊）**
- 左侧/下方提供：纯本地玩家名片编辑（昵称、背号 `#`、位置 `Handler/Cutter/Hybrid`、队名、本地头像上传与正方形居中压缩裁切）、3 款海报模板切换（`暗夜竞技球员卡` / `纸本典藏画报卡` / `时光叠影成长卡`）、雷达配色主题选择器、`0-99 竞技分 / 0-10 经典分` 切换开关、以及 `≤35` 字一句判词实时输入框；
- 右侧/上方实时渲染 `1080×1440` 高清 Canvas 预览，提供「下载超清 PNG」与「系统分享」双按钮。

### Task 5: 构建导览指南页、时光回溯（对比+趋势）页、目标与设置页及路由入口（推荐 Flash 模型）

**Files:**
- Create: `src/pages/WelcomeGuidePage.tsx`
- Create: `src/pages/HistoryPage.tsx`
- Create: `src/pages/GoalsAndSettingsPage.tsx`
- Create: `src/App.tsx`
- Create: `src/main.tsx`
- Modify: `.github/workflows/deploy.yml`, `vercel.json`, `netlify.toml`, `README.md`

- [ ] **Step 1: 实现 `WelcomeGuidePage.tsx`（4 幕首次理念导览 + 《Off-Beat Ultimate-02》文楷排版阅读器）**
- [ ] **Step 2: 实现 `HistoryPage.tsx`（时间轴 + 双轮叠影对比含进退步 Top 3 + 修正 `0~10` 四维量程的自研高颜值 SVG 趋势曲线图）**
- [ ] **Step 3: 实现 `GoalsAndSettingsPage.tsx`（12×4 目标标准编辑器 + 13 套预设与自定义主题管理器 + 8 服务商 AI 设置面板 + v1/v2 JSON 导入导出与清空保护）**
- [ ] **Step 4: 组装 `src/App.tsx` 与 `src/main.tsx`，并更新部署配置**
- 更新 `.github/workflows/deploy.yml`：改用 `actions/setup-node@v4`（Node 22）执行 `npm ci` → `npm run test` → `npm run build`（通过 `env: VITE_GLM_FREE_KEY: ${{ secrets.VITE_GLM_FREE_KEY }}` 注入可选免费通道密钥），将 `./dist` 发布至 `gh-pages` 分支并保持 `cname: um-wheel.off-beat.cn`；
- 更新 `vercel.json` 与 `netlify.toml` 输出目录为 `dist`。

### Task 6: 全量门禁验证、安全扫描与视觉实测（Coordinator 终验）

- [ ] **Step 1: 运行类型、代码规范、单元测试与生产构建四道硬门禁**

Run:
```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```
Expected: 全部退出码为 `0`；Vitest 测试用例全部通过且 `skipped = 0`；`dist/` 正常生成 `index.html`、JS/CSS bundle、PWA `sw.js`/`manifest.webmanifest` 与 `fonts/LXGWWenKaiGBLite-Regular.ttf`。

- [ ] **Step 2: 安全与工作区卫生扫描**
- 扫描 `src/` 确保不存在硬编码 API Key（无 `sk-` 或旧版 XOR 密钥数组）；
- 运行 `git branch --list legacy-flutter-v1` 确认旧版分支毫发无损；
- 运行 `git status --short` 确认无任何未跟踪临时脚本或垃圾文件残留，按规范提交最终 Commit。
