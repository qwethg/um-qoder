# Ultimate Wheel v2 重制进度记录 (PROGRESS)

## 任务 0 开工回执
- **基线核验**：Node `v22.19.0` / npm `11.2.0`；`legacy-flutter-v1`=`6ae49da`；`HEAD`=`d201f71`；霞鹜文楷字体 `11924540` 字节，四项全过。
- **核心目标**：不动 `legacy-flutter-v1`，重制「昼省·夜芒」双态现代 Web 应用（正十二边形 10 阶梯形 OKLCH 雷达图、实时生长评估台、3 款 `1080×1440` 球员卡工坊、100% 兼容 v1 JSON 备份）。
- **分工顺序**：主控完成任务 1（清理旧 Flutter、建 Vite6+React19+TS+Tailwind4+PWA、冻结 `domain.ts`）→ `/swarm` 并行派发阶段二（Track A Carbon 高推理 / Track B&C Flash 高速）与反向验证 → 阶段三五大页面合龙（Task 3/4 Carbon + Task 5 Flash）→ `browser` 巡检与全门禁验收。
- **最大风险与对策**：① `UW-qoder` 为子目录 Git 仓，`share` 工作区合并须严守无重叠路径白名单并核对产物；② 十二边形直线弦等腰梯形与 v1 备份字段须用严苛单测（含红→绿反向验证）锁死。

## 阶段进展
- [x] **任务 0**：四项基线核验通过，精读 `specs` 与 `plans` 两份冻结文档。
- [x] **任务 1**：霞鹜文楷字库迁入 `public/fonts/LXGWWenKaiGBLite-Regular.ttf`（`11924540` 字节）；清理主线旧 Flutter 目录与 `.hive/.lock/.log/nul`；完成 Vite 6 + React 19 + TS strict + Tailwind v4 + Vitest + PWA 初始化与依赖安装；冻结 `src/types/domain.ts`，`typecheck` 与 `lint` 均退出码 `0`（提交 `a7ace29`）。
- [x] **任务 2**：`/swarm` 三条并行轨道完成（因父目录 `d:\code\y12_ultimatewheel` 非 Git 根目录，`workspace="share"` 返回 `VCS type Unknown`，改以严格零重叠文件白名单在 `inherit` 工作区并行开发），`typecheck` / `lint` / `test` 全退出码 `0`（5 套测试共 **42 项通过，`skipped/todo = 0`**），完成 `tests/backupMigration.test.ts` 红（1 failed）→ 绿（42 passed）反向验证（提交 `8612bf0`）。
- [x] **任务 3**：多模型协同完成 `AppContext`、`AiCoachPanel`、五大页面（欢迎导览与《Off-Beat》原文阅读、图腾仪表盘主页、实时生长互动评估台、时光回溯含双轮叠影与 `0~10` 修正量程趋势图、3 模板 `1080×1440` 球员卡工坊、目标锚点与 8 服务商 AI / v1-v2 备份设置页）及 `deploy.yml`（保留 `cname: um-wheel.off-beat.cn`）、`vercel.json`、`netlify.toml`、`README.md`；`typecheck` / `lint` / `test` / `build` 全绿，`browser` 子智能体（`flash`）端到端实测各页交互、昼夜切换与 3 款球员卡 Canvas 渲染 `0` 报错。
