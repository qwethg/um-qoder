# Ultimate Wheel v2 重制进度记录 (PROGRESS)

## 任务 0 开工回执
- **基线核验**：Node `v22.19.0` / npm `11.2.0`；`legacy-flutter-v1`=`6ae49da`；`HEAD`=`d201f71`；霞鹜文楷字体 `11924540` 字节，四项全过。
- **核心目标**：不动 `legacy-flutter-v1`，重制「昼省·夜芒」双态现代 Web 应用（正十二边形 10 阶梯形 OKLCH 雷达图、实时生长评估台、3 款 `1080×1440` 球员卡工坊、100% 兼容 v1 JSON 备份）。
- **分工顺序**：主控完成任务 1（清理旧 Flutter、建 Vite6+React19+TS+Tailwind4+PWA、冻结 `domain.ts`）→ `/swarm` 并行派发阶段二（Track A Carbon 高推理 / Track B&C Flash 高速）与反向验证 → 阶段三五大页面合龙（Task 3/4 Carbon + Task 5 Flash）→ `browser` 巡检与全门禁验收。
- **最大风险与对策**：① `UW-qoder` 为子目录 Git 仓，`share` 工作区合并须严守无重叠路径白名单并核对产物；② 十二边形直线弦等腰梯形与 v1 备份字段须用严苛单测（含红→绿反向验证）锁死。

## 阶段进展
- [x] **任务 0**：四项基线核验通过，精读 `specs` 与 `plans` 两份冻结文档。
- [x] **任务 1**：霞鹜文楷字库迁入 `public/fonts/LXGWWenKaiGBLite-Regular.ttf`（`11924540` 字节）；清理主线旧 Flutter 目录与 `.hive/.lock/.log/nul`；完成 Vite 6 + React 19 + TS strict + Tailwind v4 + Vitest + PWA 初始化与依赖安装；冻结 `src/types/domain.ts`，`npm --prefix UW-qoder run typecheck` 与 `lint` 均退出码 `0`（提交 `a7ace29`）。
- [x] **任务 2**：三条并行轨道全部完成并通过门禁（`typecheck` / `lint` / `test` 全退出码 `0`，5 套测试共 **42 项通过，`skipped/todo = 0`**），完成 `tests/backupMigration.test.ts` 红（1 failed）→ 绿（42 passed）反向验证。
- [ ] **任务 3（进行中）**：启动阶段三多模型协同合龙：`track-a`（Gemini 4 Carbon High）实现 `AppContext`、`AiCoachPanel`、`DashboardPage`、`AssessStudioPage`、`ShareStudioPage`；`track-b`（Gemini 3.8 Flash High）实现 `WelcomeGuidePage`、`HistoryPage`、`GoalsAndSettingsPage`；`track-c`（Gemini 3.8 Flash High）实现 `App.tsx`、`main.tsx` 及 `deploy.yml`（保 `cname: um-wheel.off-beat.cn`）、`vercel.json`、`netlify.toml`、`README.md`。
