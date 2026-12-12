# Ultimate Wheel v3（心智校准与微演进协议版）分步实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use native `swarm` multi-model parallel orchestration (following `native_swarm_coordination`) or `superpowers:subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 100% 兼容旧版 Flutter `v1` 与 Web `v2` 本地备份的前提下，完成 Ultimate Wheel v3 全套理论与功能升维：补完极限飞盘 12 项专业能力模型（含无球切入/清空间、Sideline 场边赋能、规则与飞盘精神及 12 句实战自检微问句），落地非对称角色感知圆融度算法、理想篇章（Horizon Chapter）与 3 套去排位化心境预设包、4 幕深度「净心盲评 + 回响开场 + 揭晓仪式」、场上微契约（Micro-Pact）与 10 秒草地脉冲随记（Field Pulse）、修复 4 处历史缺陷并支持苏格拉底「灵魂一问」的全上下文 AI 教练、分享卡 `SYNC` 理想契合度印章，以及纯前端零后端的『球队星盘（Team Constellation，`/team`）』微信接龙胶囊码合盘工坊。

**Architecture:** 延续纯浏览器离线优先架构（`React 19 + TypeScript 5.7 strict + Dexie IndexedDB`）。由 Coordinator 先行冻结 `src/types/domain.ts` 与 `src/constants/i18n.ts` 全局契约，随后分两波（Wave 1 核心纯函数/存储/AI/海报层、Wave 2 页面交互与球队星盘层）通过 `swarm` 按任务认知复杂度分摊至高推理模型（`gemini-4-carbon-high`、`gemini-3.1-pro-preview-customtools`）与高速确定性模型（`gemini-3.8-flash-high`），以严格零重叠文件白名单在 `workspace: "inherit"` 下并行推进，最终由独立 `verifier`（`gemini-4-argon-high`）与 `browser`（`flash`）完成全套契约回归与视觉巡检。

**Tech Stack:** React 19, TypeScript 5.7 (`strict: true`, `noUncheckedIndexedAccess: true`), Vite 6, Tailwind CSS v4, Framer Motion (`motion/react`), Lucide React, Dexie.js 4, React Markdown, HTML5 Canvas 2D (`1080×1440`), Vitest 3, Testing Library, ESLint 9.

---

## 多模型 Swarm 并行编排拓扑（实测验证无冲突版）

> [!IMPORTANT]
> **环境实测约束（必读）**：当前会话工作目录 `d:\code\y12_ultimatewheel` 并非 Git 根目录，真正的 Git 仓库位于子目录 `d:\code\y12_ultimatewheel\UW-qoder`。在此拓扑下对 `swarm` 传 `workspace: "share"` 会触发 `VCS type Unknown`。因此所有 `swarm` Worker **必须统一使用默认 `workspace: "inherit"`**，依靠 **严格零重叠文件写入白名单** 保证并发零冲突，且并行编码期间各 Worker 仅运行针对自身测试文件的单测命令（如 `npx vitest run tests/metrics.test.ts`），全量 `build` 由 Coordinator / Verifier 统一串行执行。

```mermaid
flowchart TD
    P1["阶段一 · 契约冻结 (Coordinator · gemini-4-carbon-high)<br/>Task 1: 扩展并冻结 src/types/domain.ts 与 src/constants/i18n.ts<br/>新增 src/pages/TeamStudioPage.tsx 最小编译桩"]
    P1 --> W1A
    P1 --> W1B
    P1 --> W1C
    W1A["Wave 1 Worker: domain-math (gemini-3.8-flash-high)<br/>地界: src/constants/abilities.ts, src/lib/wheelGeometry.ts,<br/>src/lib/metrics.ts, src/lib/wheelCapsule.ts,<br/>tests/metrics.test.ts, tests/wheelCapsule.test.ts"]
    W1B["Wave 1 Worker: storage-ai (gemini-3.1-pro-preview-customtools)<br/>地界: src/db/database.ts, src/lib/backupMigration.ts,<br/>src/constants/aiProviders.ts, src/lib/aiParser.ts,<br/>src/services/aiCoachService.ts, tests/aiParser.test.ts, tests/backupMigration.test.ts"]
    W1C["Wave 1 Worker: poster-shell (gemini-3.8-flash-high)<br/>地界: src/services/cardCanvasRenderer.ts,<br/>src/components/layout/AppShell.tsx"]
    W1A --> MID
    W1B --> MID
    W1C --> MID
    MID["中场锚点 · 全局状态合龙 (Coordinator · gemini-4-carbon-high)<br/>Task 5: 升级 src/context/AppContext.tsx 与 src/App.tsx<br/>串行跑通 npm run typecheck && npm run test"]
    MID --> W2A
    MID --> W2B
    MID --> W2C
    W2A["Wave 2 Worker: ritual-studio (gemini-4-carbon-high)<br/>地界: src/pages/AssessStudioPage.tsx, src/pages/DashboardPage.tsx,<br/>src/components/ai/AiCoachPanel.tsx"]
    W2B["Wave 2 Worker: chapters-share (gemini-3.1-pro-preview-customtools)<br/>地界: src/pages/GoalsAndSettingsPage.tsx, src/pages/HistoryPage.tsx,<br/>src/pages/ShareStudioPage.tsx"]
    W2C["Wave 2 Worker: team-constellation (gemini-3.8-flash-high)<br/>地界: src/pages/TeamStudioPage.tsx, README.md"]
    W2A --> VER
    W2B --> VER
    W2C --> VER
    VER["阶段四 · 独立铁面验收 (Verifier · gemini-4-argon-high + Browser · flash)<br/>Task 9: 全套 typecheck / lint / test (>=60 passed, 0 skip) / build<br/>红→绿反向验证 + 7 路由浏览器视觉实测"]
```

---

## 文件职责与变更全景表

| 文件路径（均相对于 `UW-qoder/`） | 动作 | 唯一归属角色 | 核心升级职责 |
| :--- | :---: | :--- | :--- |
| `src/types/domain.ts` | 修改 | Coordinator | 冻结 v3 全部增量类型（`HorizonChapter`、`MicroPact`、`FieldPulseNote`、`ScoreScaleMode` 含 `'sync-100'`、`AppRoute` 含 `'team'`、胶囊与星盘契约） |
| `src/constants/i18n.ts` | 修改 | Coordinator | 补齐篇章、盲评、微契约、草地脉冲、灵魂一问、`SYNC` 分制与球队星盘中英双语词条 |
| `src/constants/abilities.ts` | 修改 | `domain-math` | 升级 12 项飞盘能力名/阐释、12 句实战自检微问句、48 条去排位化内省标准、3 套心境原型预设包、12 条默认微契约模板 |
| `src/lib/wheelGeometry.ts` | 修改 | `domain-math` | `DEFAULT_WHEEL_ABILITIES` 直接复用 `ABILITIES` 单一权威源，消除新旧能力名称漂移 |
| `src/lib/metrics.ts` | 修改 | `domain-math` | 实现中位数非对称下行偏差 + 角色敏感度权重 + 低分活力阻尼圆融度算法、输出 `medianScore`、`structuralDents` 与跨篇章 `isHorizonShift` |
| `src/lib/wheelCapsule.ts` | **新建** | `domain-math` | `UW3.<Base64URL>` 无状态轮子胶囊编解码器、微信接龙多行提取去重器、球队星盘生态与无排行榜互补镜像搭档算法 |
| `tests/metrics.test.ts` | 修改 | `domain-math` | 验证长板单调不扣分定理、角色宽容权重、全 1 分阻尼与跨篇章对比识别 |
| `tests/wheelCapsule.test.ts` | **新建** | `domain-math` | 验证 `UW3.` 胶囊往返无损、微信群混杂文案批量提取与互补结对匹配 |
| `src/db/database.ts` | 修改 | `storage-ai` | 新增 `chapters`、`active_micro_pacts`、`field_pulse_notes`、`team_capsules_sandbox` 的 KV 持久化与备份聚合 |
| `src/lib/backupMigration.ts` | 修改 | `storage-ai` | 无损兼容 `version: 1`、`version: 2`、`version: 3` JSON 导入，保留并规范化篇章、微契约、草地脉冲与苏格拉底对话字段 |
| `src/constants/aiProviders.ts` | 修改 | `storage-ai` | 升级默认教练 System Prompt（`判词` + `形态与角色洞察` + `灵魂一问` + `[PACT: id \| 微动作]`） |
| `src/lib/aiParser.ts` | 修改 | `storage-ai` | 解析 `socraticQuestion` 与 `suggestedMicroPacts`，回退检索按正文首次出现 `indexOf` 排序，彻底消灭 `ABILITIES` 顺序误判 Bug |
| `src/services/aiCoachService.ts` | 修改 | `storage-ai` | 注入角色、篇章、10分+当前档双锚点、微契约与草地脉冲；补全 SHA-256 缓存指纹；移除静默覆盖 `microFocusIds`；新增 `requestSocraticFollowUp` |
| `tests/aiParser.test.ts` | 修改 | `storage-ai` | 新增否定提及跑跳/灵敏时的防误判回归单测、`[PACT]` 解析与 `灵魂一问` 提取单测 |
| `tests/backupMigration.test.ts` | 修改 | `storage-ai` | 新增 v2/v3 扩展字段（篇章、微契约、草地脉冲、盲评标记）导入导出往返单测 |
| `src/services/cardCanvasRenderer.ts` | 修改 | `poster-shell` | `computeCardAssessmentMetrics` 直接委托 `calculateAssessmentMetrics(scores, role)`；支持 `'sync-100'` 渲染 `SYNC` 印记与 `CHAPTER N` 副铭牌 |
| `src/components/layout/AppShell.tsx` | 修改 | `poster-shell` | 侧栏与移动端导航优雅接入 `'team'`（`球队星盘 / Team`）入口 |
| `src/context/AppContext.tsx` | 修改 | Coordinator | 暴露篇章切换/升维、原型预设一键套用、微契约 CRUD、草地脉冲记录、苏格拉底回应保存与球队沙盒列表状态 |
| `src/App.tsx` | 修改 | Coordinator | 接入 `activeRoute === 'team'` → `<TeamStudioPage />` |
| `src/pages/AssessStudioPage.tsx` | 修改 | `ritual-studio` | 4 幕深评「回响开场」+ 默认开启「净心盲评（隐藏上次分与实时轮、中性 5.0 起评、12 句自检微问句）」+ 保存后弹簧揭晓对比仪式 |
| `src/pages/DashboardPage.tsx` | 修改 | `ritual-studio` | 顶部当前篇章徽章、微契约 `cueAndAction` 行内编辑、`+ 记一笔草地体感` 10 秒脉冲输入与结构性短板温和提示 |
| `src/components/ai/AiCoachPanel.tsx` | 修改 | `ritual-studio` | 渲染文楷「灵魂一问」引言卡、本地保存玩家自省回应、可选触发教练 1 轮点拨、一键采纳结构化微契约 |
| `src/pages/GoalsAndSettingsPage.tsx` | 修改 | `chapters-share` | 顶部「当前理想篇章」状态卡 +「开启新篇章（标尺升维）」弹窗 + 3 套心境原型预设一键载入栏 |
| `src/pages/HistoryPage.tsx` | 修改 | `chapters-share` | 时间轴显示篇章与盲评徽章；跨篇章对比展示金色「标尺升维 · 篇章跃迁」横幅；趋势图绘制篇章跃迁竖向虚线标记 |
| `src/pages/ShareStudioPage.tsx` | 修改 | `chapters-share` | 分制三选一（`SYNC 理想契合分 / OVR 竞技分 / 0-10 经典分`）+ 一键复制微信接龙轮子胶囊码 `UW3...` |
| `src/pages/TeamStudioPage.tsx` | **新建** | `team-constellation` | 纯本地『球队星盘』工坊：微信接龙批量粘贴解析、一键加入本人轮子、全队 12 瓣生态轮、位置分组均值、冬训共性短板 Top 3 与无排行榜互补镜像搭档推荐 |
| `README.md` | 修改 | `team-constellation` | 更新 v3 理论架构、非对称圆融度数学公式、盲评微契约闭环与零后端球队星盘说明 |

---

## 阶段一：全局领域契约与双语词条冻结（Coordinator 独占执行）

### Task 1: 扩展 `src/types/domain.ts`、`src/constants/i18n.ts` 与 `TeamStudioPage` 编译桩

**Files:**
- Modify: `UW-qoder/src/types/domain.ts`
- Modify: `UW-qoder/src/constants/i18n.ts`
- Modify: `UW-qoder/src/db/database.ts` (仅若 `DEFAULT_PREFERENCES.defaultScoreScale` 保持 `'sync-100'` 或 `'classic-10'` 兼容，保持 `'classic-10'` 不破坏现有行为)
- Create: `UW-qoder/src/pages/TeamStudioPage.tsx` (最小可编译占位组件，供 Wave 2 `team-constellation` 完整接管实现)

- [ ] **Step 1: 在 `src/types/domain.ts` 中无损扩展 v3 类型契约**

确保保留全部原有导出名称不变，更新/新增如下关键类型定义：
```typescript
/** 单项飞盘能力元数据定义（v3 新增实战自检微问句） */
export interface AbilityDefinition {
  id: AbilityId;
  order: number;
  category: AbilityCategory;
  pillar: PillarCode;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
  /** 深度盲评时的飞盘实战场景自检微问句（中文） */
  diagnosticZh: string;
  /** 深度盲评时的飞盘实战场景自检微问句（英文） */
  diagnosticEn: string;
}

/** 理想心境原型预设 ID */
export type HorizonArchetypeId =
  | 'pickup_joy'
  | 'club_contender'
  | 'elite_competitor'
  | 'custom';

/** 理想篇章（Horizon Chapter）：版本化管理玩家阶段性的 10 分理想标尺 */
export interface HorizonChapter {
  id: string;
  chapterNumber: number;
  title: string;
  archetypeId: HorizonArchetypeId;
  createdAt: string;
  visionNote?: string;
  tenPointSnapshot?: Partial<Record<AbilityId, string>>;
}

/** 场上微契约（升级版微焦点：能力 + 场景触发微动作） */
export interface MicroPact {
  abilityId: AbilityId;
  cueAndAction: string;
  createdAt: string;
}

/** 10 秒草地脉冲体感随记 */
export interface FieldPulseNote {
  id: string;
  abilityId: AbilityId;
  createdAt: string;
  note: string;
  chapterNumber?: number;
}

/** 分值展示分制：SYNC 理想契合百分制 / OVR 竞技百分制 / 0-10 经典十分制 */
export type ScoreScaleMode = 'sync-100' | 'ovr-100' | 'classic-10';

/** 应用顶层视图路由标识（新增 'team' 球队星盘工坊） */
export type AppRoute =
  | 'welcome'
  | 'guide'
  | 'dashboard'
  | 'assess'
  | 'history'
  | 'share'
  | 'team'
  | 'goals'
  | 'settings';
```
并在 `AssessmentRecord` 中增加可选字段 `chapterId?: string; chapterNumber?: number; isBlindAssessed?: boolean; socraticQuestion?: string; socraticReply?: string; coachFollowUp?: string;`；
在 `AssessmentMetrics` 中增加 `medianScore: number; structuralDents: AbilityId[];`；
在 `ParsedAiCoachOutput` 中增加 `socraticQuestion: string; suggestedMicroPacts: Array<{ abilityId: AbilityId; cueAndAction: string }>;`；
在 `ShareCardRenderOptions` 中增加 `chapterBadgeText?: string;`；
在 `BackupPayloadV2` 中增加可选字段 `chapters?: HorizonChapter[]; activeMicroPacts?: MicroPact[]; fieldPulses?: FieldPulseNote[]; teamCapsules?: string[];`；
同时导出 `WheelCapsulePayload`、`TeamMemberCapsule`、`SynergyPair`、`TeamConstellationReport` 接口。

- [ ] **Step 2: 为临时保持 `tsc --noEmit` 在阶段一即刻兼容，同步在 `metrics.ts` / `aiParser.ts` / `abilities.ts` / `wheelGeometry.ts` 补齐新增必填属性的初始最小字段或交由 Wave 1 原子落地，并创建 `src/pages/TeamStudioPage.tsx` 最小编译桩**

Run (in `UW-qoder`):
```powershell
npm run typecheck
```
Expected: 若阶段一仅冻结 `domain.ts` 与 `i18n.ts`，立即在下一回合启动 Wave 1 三个并行 Worker 补齐 `abilities.ts`、`metrics.ts`、`aiParser.ts`、`cardCanvasRenderer.ts` 实现。

---

## 阶段二（Swarm Wave 1）：三大底层核心引擎跨模型并行开发

### Task 2 [Worker `domain-math` · Model `gemini-3.8-flash-high`]: 12 项专业飞盘模型、非对称圆融度数学引擎与 `UW3.` 球队胶囊算法

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/constants/abilities.ts`
- Modify: `UW-qoder/src/lib/wheelGeometry.ts`
- Modify: `UW-qoder/src/lib/metrics.ts`
- Create: `UW-qoder/src/lib/wheelCapsule.ts`
- Modify: `UW-qoder/tests/metrics.test.ts`
- Create: `UW-qoder/tests/wheelCapsule.test.ts`

- [ ] **Step 1: 先在 `tests/metrics.test.ts` 与 `tests/wheelCapsule.test.ts` 中编写失败测试（TDD Red）**

在 `tests/metrics.test.ts` 新增核心断言：
```typescript
it('长板进化单调性：11项7.0分时将传盘提升至10.0分，圆融度保持100%绝不扣分', () => {
  const base = createEmptyScores(7);
  const evolved = { ...base, throwing: 10 };
  const baseMetrics = calculateAssessmentMetrics(base);
  const evolvedMetrics = calculateAssessmentMetrics(evolved);
  expect(baseMetrics.balanceScore).toBe(100);
  expect(evolvedMetrics.balanceScore).toBe(100);
  expect(evolvedMetrics.structuralDents).toEqual([]);
});

it('角色弹性宽容度：跑跳4.0其余7.5时，Handler 的圆融度显著高于 Cutter', () => {
  const scores = { ...createEmptyScores(7.5), running_jumping: 4.0 };
  const handlerMetrics = calculateAssessmentMetrics(scores, 'Handler');
  const cutterMetrics = calculateAssessmentMetrics(scores, 'Cutter');
  expect(handlerMetrics.balanceScore).toBeGreaterThan(cutterMetrics.balanceScore);
  expect(cutterMetrics.structuralDents).toContain('running_jumping');
});

it('低分躺平阻尼：全员1.0分的圆融度低于65%，不会荒谬地拿到100%', () => {
  const lowMetrics = calculateAssessmentMetrics(createEmptyScores(1));
  expect(lowMetrics.balanceScore).toBeLessThan(65);
  expect(lowMetrics.balanceScore).toBeGreaterThan(45);
});

it('跨篇章标尺升维识别：chapterNumber 递增时 isHorizonShift 为 true', () => {
  const prev: AssessmentRecord = {
    id: 'a1',
    createdAt: '2026-06-01T00:00:00.000Z',
    type: 'deep',
    scores: createEmptyScores(8.5),
    notes: {},
    chapterNumber: 1,
  };
  const curr: AssessmentRecord = {
    id: 'a2',
    createdAt: '2026-12-01T00:00:00.000Z',
    type: 'deep',
    scores: createEmptyScores(6.5),
    notes: {},
    chapterNumber: 2,
  };
  const cmp = compareAssessments(curr, prev);
  expect(cmp.isHorizonShift).toBe(true);
});
```

在 `tests/wheelCapsule.test.ts` 编写胶囊编解码、微信接龙批量提取与互补搭档测试：
```typescript
import { describe, expect, it } from 'vitest';
import { createEmptyScores } from '../src/lib/metrics';
import {
  computeTeamConstellation,
  decodeWheelCapsule,
  encodeWheelCapsule,
  extractCapsulesFromText,
} from '../src/lib/wheelCapsule';

describe('wheelCapsule 无状态胶囊协议与球队星盘引擎', () => {
  it('往返编码与解码 UW3. 胶囊保持12项0.5精度分值、角色与微焦点完全一致', () => {
    const scores = { ...createEmptyScores(6.5), throwing: 9.0, marking: 4.5 };
    const code = encodeWheelCapsule({
      assessment: {
        id: 'rec_1',
        createdAt: '2026-12-12T10:00:00.000Z',
        type: 'deep',
        scores,
        notes: {},
      },
      playerProfile: {
        nickname: '阿飞',
        jerseyNumber: '25',
        role: 'Handler',
        teamName: 'OffBeat',
      },
      chapterNumber: 2,
      activeMicroFocusIds: ['marking', 'endurance'],
    });
    expect(code.startsWith('UW3.')).toBe(true);
    const decoded = decodeWheelCapsule(code);
    expect(decoded.nickname).toBe('阿飞');
    expect(decoded.jerseyNumber).toBe('25');
    expect(decoded.role).toBe('Handler');
    expect(decoded.chapterNumber).toBe(2);
    expect(decoded.scores.throwing).toBe(9.0);
    expect(decoded.scores.marking).toBe(4.5);
    expect(decoded.microFocusIds).toEqual(['marking', 'endurance']);
  });

  it('从混杂微信群接龙聊天记录中精准提取多枚胶囊并生成双向镜像搭档', () => {
    const codeA = encodeWheelCapsule({
      assessment: {
        id: 'a',
        createdAt: '2026-12-12T10:00:00.000Z',
        type: 'deep',
        scores: { ...createEmptyScores(6), throwing: 9.0, defending: 4.5 },
        notes: {},
      },
      playerProfile: { nickname: '老K', jerseyNumber: '7', role: 'Handler', teamName: 'OB' },
      activeMicroFocusIds: ['defending'],
    });
    const codeB = encodeWheelCapsule({
      assessment: {
        id: 'b',
        createdAt: '2026-12-12T11:00:00.000Z',
        type: 'deep',
        scores: { ...createEmptyScores(6), defending: 8.5, throwing: 4.5 },
        notes: {},
      },
      playerProfile: { nickname: '小风', jerseyNumber: '11', role: 'Cutter', teamName: 'OB' },
      activeMicroFocusIds: ['throwing'],
    });

    const chatText = `大家接龙冬训飞盘之轮！\n1. 老K：${codeA}\n2. 小风 来啦 ${codeB}\n3. 损坏码 UW3.bad_payload`;
    const { members, invalidCount } = extractCapsulesFromText(chatText);
    expect(members).toHaveLength(2);
    expect(invalidCount).toBe(1);

    const report = computeTeamConstellation(members);
    expect(report.memberCount).toBe(2);
    expect(report.synergyPairs.length).toBeGreaterThanOrEqual(1);
    expect(report.synergyPairs[0]?.isMutual).toBe(true);
  });
});
```

- [ ] **Step 2: 按 Spec §2.1 & §2.2 升级 `src/constants/abilities.ts` 与 `src/lib/wheelGeometry.ts`**

- 更新 `ABILITIES` 12 项名称（`空间与跑位`、`时机与预判`、`明智与决策`、`接盘与读盘`、`团队与场边`、`心态与精神` 等）、阐释与 `diagnosticZh / diagnosticEn`；
- 将 `DEFAULT_GOAL_DESCRIPTIONS` 与 `DEFAULT_GOAL_DESCRIPTIONS_EN` 全部 48 条文案清洗为去排位化的内省体感描述；
- 导出 `HORIZON_ARCHETYPE_PRESETS`（`pickup_joy`、`club_contender`、`elite_competitor` 三套完整中英双语 48 条目标集）与 `DEFAULT_MICRO_PACT_TEMPLATES`（12 项中英双语微契约默认动作）；
- 修改 `src/lib/wheelGeometry.ts`，删除硬编码的旧 `DEFAULT_WHEEL_ABILITIES` 副本，改为 `import { ABILITIES } from '../constants/abilities'; export const DEFAULT_WHEEL_ABILITIES = ABILITIES;`。

- [ ] **Step 3: 按 Spec §2.3 在 `src/lib/metrics.ts` 实现非对称角色感知圆融度，并在 `src/lib/wheelCapsule.ts` 实现胶囊与球队星盘引擎**

在 `src/lib/wheelCapsule.ts` 中使用兼容浏览器与 Node/jsdom 的 UTF-8 Base64URL 编解码（`TextEncoder` / `TextDecoder` + `btoa` / `atob` URL-safe 替换 `-` / `_` 去 `=` 填充），确保中文昵称 100% 无乱码。

- [ ] **Step 4: 运行切片单测验证全绿**

Run (in `UW-qoder`):
```powershell
npx vitest run tests/metrics.test.ts tests/wheelCapsule.test.ts tests/colorAndGeometry.test.ts tests/wheelChart.test.tsx
```
Expected: 全部 PASS，0 skipped。

---

### Task 3 [Worker `storage-ai` · Model `gemini-3.1-pro-preview-customtools`]: 本地存储扩展、v1/v2/v3 无损迁移与全上下文苏格拉底 AI 教练引擎

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/db/database.ts`
- Modify: `UW-qoder/src/lib/backupMigration.ts`
- Modify: `UW-qoder/src/constants/aiProviders.ts`
- Modify: `UW-qoder/src/lib/aiParser.ts`
- Modify: `UW-qoder/src/services/aiCoachService.ts`
- Modify: `UW-qoder/tests/aiParser.test.ts`
- Modify: `UW-qoder/tests/backupMigration.test.ts`

- [ ] **Step 1: 在 `tests/aiParser.test.ts` 与 `tests/backupMigration.test.ts` 中编写失败测试（TDD Red）**

在 `tests/aiParser.test.ts` 新增防顺序误抓与结构化微契约/灵魂一问测试：
```typescript
it('当正文否定提及跑跳与灵敏、实际推荐心态与传盘时，绝不按 ABILITIES 0..11 顺序误抓跑跳灵敏', () => {
  const md = `> 【判词】：静水流深，出盘如风。

## 形态与角色洞察
身体底子扎实。

## 灵魂一问
> 【追问】：当关键分比分胶着时，是什么念头让你不敢果断出手内线突破盘？

## 本周期微契约提案
虽然你的跑跳与灵敏已经非常出色无需额外加练，但建议聚焦以下两项：
- [PACT: mentality | 每次比赛失误后 → 原地深呼吸一次并主动向队友报下一个防守口令]
- [PACT: throwing | 每次热身最后5分钟 → 贴防干扰下专练15次反手小角度突破]`;

  const parsed = parseAiCoachOutput(md);
  expect(parsed.socraticQuestion).toContain('关键分比分胶着');
  expect(parsed.suggestedMicroFocusIds).toEqual(['mentality', 'throwing']);
  expect(parsed.suggestedMicroPacts).toHaveLength(2);
  expect(parsed.suggestedMicroPacts[0]?.abilityId).toBe('mentality');
  expect(parsed.suggestedMicroPacts[0]?.cueAndAction).toContain('原地深呼吸');
});

it('无 [PACT] 标签回退模式下，严格按章节内文本首次出现位置排序而非固定数组顺序', () => {
  const md = `## 本周期微契约提案\n第一优先级是打磨心态与精神，其次是精进传盘稳定性，最后留意跑跳恢复。`;
  const parsed = parseAiCoachOutput(md);
  expect(parsed.suggestedMicroFocusIds[0]).toBe('mentality');
  expect(parsed.suggestedMicroFocusIds[1]).toBe('throwing');
  expect(parsed.suggestedMicroFocusIds[2]).toBe('running_jumping');
});
```

在 `tests/backupMigration.test.ts` 新增 v3 扩展字段（`chapters`、`activeMicroPacts`、`fieldPulses`、`socraticQuestion/Reply`、`isBlindAssessed`）的导入导出往返无损单测，同时保留全部旧版 Flutter `version: 1` 测试 100% 通过。

- [ ] **Step 2: 扩展 `src/db/database.ts` 与 `src/lib/backupMigration.ts`**

- 在 `KV_KEYS` 中新增 `CHAPTERS: 'horizon_chapters'`、`ACTIVE_MICRO_PACTS: 'active_micro_pacts'`、`FIELD_PULSES: 'field_pulse_notes'`、`TEAM_CAPSULES: 'team_capsules_sandbox'`；
- 在 `UltimateWheelDatabase` 中补充 `getChapters()`（若为空自动返回默认第 1 篇章 `{ id: 'chapter_1', chapterNumber: 1, title: '第一篇章 · 初心校准', archetypeId: 'club_contender', createdAt: ... }`）、`saveChapters()`、`getActiveMicroPacts()`、`saveActiveMicroPacts()`、`getFieldPulses()`、`saveFieldPulses()`、`getTeamCapsules()`、`saveTeamCapsules()`；
- 在 `parseBackupJson` 中同时兼容 `version === 1`、`version === 2` 与 `version === 3`，完整保留 `chapters`、`activeMicroPacts`、`fieldPulses`、`teamCapsules` 及 `AssessmentRecord` 新增字段。

- [ ] **Step 3: 升级 `src/constants/aiProviders.ts`、`src/lib/aiParser.ts` 与 `src/services/aiCoachService.ts`**

- 更新 `DEFAULT_COACH_SYSTEM_PROMPT` 为 Spec §4.3 约定的四段高密度苏格拉底教练协议；
- 在 `aiParser.ts` 实现 `extractSocraticQuestionFromMarkdown`、`extractMicroPactsFromMarkdown`（支持 `[PACT: id_or_name | action]` 精确解析 + 按 `indexOf` 出现顺序回退）；
- 在 `aiCoachService.ts`：
  1. `buildCoachUserPrompt` 完整输出场上角色、当前篇章、每项能力的**当前档位描述 + 10 分终极理想态双锚点**、结构性短板、上周期微契约及近期草地脉冲；
  2. `rawFingerprint` 包含 `scores`, `notes`, `overallNote`, `goalSettings`, `role: playerProfile?.role ?? ''`, `chapterId: currentChapter?.id ?? ''`, `comparisonId: comparisonAssessment?.id ?? ''`, `providerId`, `model`, `systemPrompt`；
  3. **删除**自动篡改 `assessment.microFocusIds` 的逻辑，改为将 `socraticQuestion: parsed.socraticQuestion || assessment.socraticQuestion` 写回 `AssessmentRecord`；
  4. 新增 `requestSocraticFollowUp` 函数，支持玩家针对「灵魂一问」写下回应后请求教练做一句 150 字以内的温暖深聊回响。

- [ ] **Step 4: 运行切片单测验证全绿**

Run (in `UW-qoder`):
```powershell
npx vitest run tests/aiParser.test.ts tests/backupMigration.test.ts
```
Expected: 全部 PASS，0 skipped。

---

### Task 4 [Worker `poster-shell` · Model `gemini-3.8-flash-high`]: 球员卡 `SYNC` 语义印章同源渲染与导航壳层扩展

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/services/cardCanvasRenderer.ts`
- Modify: `UW-qoder/src/components/layout/AppShell.tsx`

- [ ] **Step 1: 统一 `cardCanvasRenderer.ts` 数学源并支持 `'sync-100'` 与篇章副铭牌**

- 将 `computeCardAssessmentMetrics(scores, abilities, role)` 内部改为直接调用 `calculateAssessmentMetrics(scores, role)`（从 `../lib/metrics` 导入），彻底消除海报与主页圆融度不一致隐患；
- 当 `options.scoreScale === 'sync-100'` 时，右上角主评分标题由 `OVR` 切换为 **`SYNC`**（中文小注 `理想契合` / 英文 `SELF-SYNC`），数值同样为 `0~100` 契合分；若传入 `options.chapterBadgeText`（如 `CHAPTER 1 · 进阶突破`），在玩家位置/队名胶囊旁精致渲染篇章铭牌。

- [ ] **Step 2: 在 `AppShell.tsx` 中优雅接入 `'team'`（球队星盘）导航项**

- 引入 `Users`（来自 `lucide-react`）；
- 在桌面侧栏 `PRIMARY_NAV_ITEMS` 中（紧随 `球员卡工坊` 之后、`目标与设置` 之前）新增：
  `{ route: 'team', nameZh: '球队星盘', nameEn: 'Team Hub', descZh: '零后端合盘 · 互补结对', descEn: 'Zero-Backend Synergy', icon: Users }`；
- 在移动端底栏 `MOBILE_CAPSULE_ITEMS` 中提供清晰的 5 胶囊紧凑布局（`主页 / 评估 / 历史 / 星盘 / 设置`），保持触控热区舒适不拥挤。

---

## 中场锚点：全局状态中心合龙（Coordinator 独占执行）

### Task 5: 升级 `src/context/AppContext.tsx` 与 `src/App.tsx` 并执行中场门禁

**Files:**
- Modify: `UW-qoder/src/context/AppContext.tsx`
- Modify: `UW-qoder/src/App.tsx`

- [ ] **Step 1: 在 `AppContext.tsx` 中接入篇章、微契约、草地脉冲、苏格拉底回应与球队沙盒状态**

- `VALID_ROUTES` 加入 `'team'`；
- 状态与方法扩展：
  - `chapters: HorizonChapter[]`、`currentChapter: HorizonChapter`；
  - `applyHorizonArchetype(archetypeId: Exclude<HorizonArchetypeId, 'custom'>): Promise<void>`（根据当前语言一键写入对应 12 项 4 档目标至 `goalSettings`，并更新当前篇章 `archetypeId`）；
  - `elevateHorizonChapter(params: { title: string; visionNote?: string; archetypeId?: HorizonArchetypeId }): Promise<HorizonChapter>`（创建 `chapterNumber + 1` 新篇章并快照当前 12 项 10 分目标）；
  - `activeMicroPacts: MicroPact[]`、`saveMicroPacts(pacts: MicroPact[]): Promise<void>`、`updateMicroPactCue(abilityId: AbilityId, cueAndAction: string): Promise<void>`（同时保持 `activeMicroFocusIds` 双向同步！当用户通过旧 `toggleMicroFocusId` 勾选时自动用 `DEFAULT_MICRO_PACT_TEMPLATES` 补齐默认微动作）；
  - `fieldPulses: FieldPulseNote[]`、`addFieldPulse(abilityId: AbilityId, note: string): Promise<void>`、`deleteFieldPulse(pulseId: string): Promise<void>`；
  - `saveAssessmentReflection(assessmentId: string, patch: { socraticReply?: string; coachFollowUp?: string }): Promise<void>`；
  - `teamCapsuleCodes: string[]`、`saveTeamCapsuleCodes(codes: string[]): Promise<void>`。
- 在 `App.tsx` 中挂载 `case 'team': return <TeamStudioPage />;`。

- [ ] **Step 2: 运行中场类型与单测合龙检查**

Run (in `UW-qoder`):
```powershell
npm run typecheck
npm run test
```
Expected: `typecheck` 零错误，Wave 1 全部单测 100% 通过。

---

## 阶段三（Swarm Wave 2）：三大工作室视图跨模型并行开发

### Task 6 [Worker `ritual-studio` · Model `gemini-4-carbon-high`]: 深度盲评仪式台、主页微契约草地脉冲与苏格拉底教练面板

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/pages/AssessStudioPage.tsx`
- Modify: `UW-qoder/src/pages/DashboardPage.tsx`
- Modify: `UW-qoder/src/components/ai/AiCoachPanel.tsx`

- [ ] **Step 1: 升级 `AssessStudioPage.tsx` 双模态心理机制**

- **回响开场（Echo Opening）**：在 4 幕模式第 1 幕顶部，若 `activeMicroPacts.length > 0`，展示温润宣纸边框卡片，列出上周期微契约动作与关联的最近 `fieldPulses` 随记；
- **净心盲评开关 (`isBlindMode`)**：当进入 4 幕分幕模式时默认 `isBlindMode = true`（切换至单页流式快评时默认 `false`，用户亦可随时手动点击顶部「净心盲评」胶囊开关）：
  - 开启盲评时，初始化草稿分值为中性 `createEmptyScores(5)`（不继承上次分数），隐藏左侧/吸顶实时变形轮（桌面左侧改为静谧的「正念盲评心法 · 已审视维度进度卡」），隐藏滑轨 Ghost 圆点与较上次 `±` 分差徽章；
  - 每项能力标题下方以 `font-editorial` 温和呈现 `ability.diagnosticZh` / `ability.diagnosticEn` 实战自检微问句；
- 保存记录时自动写入 `chapterId: currentChapter.id`、`chapterNumber: currentChapter.chapterNumber`、`isBlindAssessed: isBlindMode`，随即进入 **揭晓仪式视图**（播放十二瓣生长动画并叠加上次评估虚影轮，若开启了盲评则展示「净心盲评已揭晓 · 无锚定真实映照」专属印记）。

- [ ] **Step 2: 升级 `DashboardPage.tsx` 微契约、草地脉冲与角色感知指标**

- 计算指标时传入 `playerProfile.role`：`calculateAssessmentMetrics(latestAssessment.scores, playerProfile.role)`；
- 顶部展示当前 `Chapter N · <title>` 胶囊入口（点击前往 `/goals`）与盲评徽章；若 `latestMetrics.structuralDents.length > 0`，在圆融度说明处温和点出结构性待补强项（不制造焦虑）；
- 将「本周期微焦点」升级为 **「本周期场上微契约」**：每张卡片可直接点击编辑 `cueAndAction` 微动作，底部内置 `+ 记一笔草地体感` 快捷输入框，回车即调用 `addFieldPulse` 保存并展示最近 2 条带日期的草地脉冲印记。

- [ ] **Step 3: 升级 `AiCoachPanel.tsx` 苏格拉底灵魂一问与微契约一键采纳**

- 调用 `streamAiCoachAnalysis` 时完整传入 `playerProfile`、`currentChapter`、`recentAssessments: assessments.slice(0, 3)`、`activeMicroPacts`、`recentFieldPulses: fieldPulses.slice(0, 8)`；
- 报告区上方或末尾以文楷引言卡片独立高亮 `socraticQuestion`（「教练灵魂一问」），下方配备多行输入框：
  - 点击「保存我的自省回应」立即本地持久化至 `assessment.socraticReply`；
  - 点击「请教练回应一轮」调用 `requestSocraticFollowUp` 获取温暖点拨并持久化至 `assessment.coachFollowUp`；
- 点击「一键采纳为本周期微契约」时，若 `parsedOutput.suggestedMicroPacts.length > 0`，直接连同具体 `cueAndAction` 一起调用 `saveMicroPacts` 落入主页！

---

### Task 7 [Worker `chapters-share` · Model `gemini-3.1-pro-preview-customtools`]: 理想篇章管理、跨篇章时光回溯与 `SYNC` 分享卡工坊

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/pages/GoalsAndSettingsPage.tsx`
- Modify: `UW-qoder/src/pages/HistoryPage.tsx`
- Modify: `UW-qoder/src/pages/ShareStudioPage.tsx`

- [ ] **Step 1: 升级 `GoalsAndSettingsPage.tsx` 篇章管理与 3 套心境原型预设包**

- 在 `goals` 分区顶部新增 **「当前理想篇章（Horizon Chapter）」主控卡**：展示 `第 N 篇章 · <title>`、开启日期与愿景寄语，提供 **「开启新篇章（标尺升维）」** 按钮（展开轻量内嵌表单：输入新篇章名称如 `第二篇章 · Club 主力突破`、可选寄语与预设原型，确认后调用 `elevateHorizonChapter`）；
- 紧随其后提供 **「一键载入心境原型预设包」** 三联卡片（`🌱 草地享乐` / `⚡ 进阶突破` / `🏆 竞技主力`），点击二次确认后调用 `applyHorizonArchetype` 一键刷新 12 项 4 档去排位化标准（历史评估记录毫发无损！）。

- [ ] **Step 2: 升级 `HistoryPage.tsx` 篇章跃迁识别与角色感知圆融度**

- 所有 `calculateAssessmentMetrics` 与 `compareAssessments` 调用均传入 `playerProfile.role`；
- 时间轴每张卡片显示所属 `Chapter N` 标签与 `盲评` 印记，展开详情可查看当时保存的「灵魂一问与自省回应」；
- 在「双轮叠影对比」中，当 `comparison.isHorizonShift === true`（跨篇章对比）时，顶部显著展示温润的金色提示横幅：**「标尺升维 · 篇章跃迁：你在此期间开启了更高标准的理想篇章，分值变化反映的是新标尺下的新起点，而非能力回落」**；
- 在「能力演进趋势」折线图中，在发生篇章跃迁的数据点处绘制垂直虚线与 `Ch.N` 顶部小标。

- [ ] **Step 3: 升级 `ShareStudioPage.tsx` 支持 `SYNC` 理想契合分与轮子胶囊码复制**

- 分制选择器升级为三档：`SYNC 理想契合分 (0-99)`、`OVR 竞技百分制 (0-99)`、`0-10 经典十分制`，并将当前评估所属篇章组装为 `chapterBadgeText`（如 `CH.${chapterNumber} · ${chapterTitle}`）传给 Canvas 渲染器；
- 新增 **「球队合盘 · 轮子胶囊码」** 面板：实时调用 `encodeWheelCapsule` 生成当前评估的 `UW3.` 胶囊码，支持一键复制「带昵称位置的微信群接龙文案」及「直达球队星盘工坊 (`/team`)」快捷按钮。

---

### Task 8 [Worker `team-constellation` · Model `gemini-3.8-flash-high`]: 纯本地零后端『球队星盘』合盘工坊与文档更新

**Owned Whitelist Files (严禁触碰名单外任何文件):**
- Modify: `UW-qoder/src/pages/TeamStudioPage.tsx`
- Modify: `UW-qoder/README.md`

- [ ] **Step 1: 完整实现 `src/pages/TeamStudioPage.tsx`**

包含四大核心交互模块（完全遵循「昼省 · 夜芒」编辑级视觉与中英双语支持）：
1. **胶囊导入与微信群接龙解析舱**：
   - 多行粘贴文本框（占位提示支持直接粘贴整段微信群接龙消息），点击「解析并加入星盘」调用 `extractCapsulesFromText`，持久化至 `saveTeamCapsuleCodes` 并反馈「成功导入 X 名队员（忽略 Y 条无效码）」；
   - **「+ 将我自己的最新飞盘之轮加入星盘」** 一键快捷按钮（若有本地评估记录，无需手动复制粘贴直接编码并入池）+ **「载入 6 人示例球队体验」** 按钮（方便首次打开零门槛直观体验合盘效果，可一键清空）。
2. **全队十二边形生态轮与位置结构舱**：
   - 中央大尺寸 `<UltimateWheelChart />` 渲染全队 12 项均分轮廓；支持点击顶部筛选胶囊切换叠加 `全部队员 / Handlers / Cutters / Hybrids` 子群轮廓对比！
   - 右侧展示参评人数、位置构成（`Handler / Cutter / Hybrid`）、全队平均契合度与全队生态圆融度。
3. **赛季/冬训诊断舱（长板与共性凹陷）**：
   - 并列呈现「团队集体优势 Top 3」与「全队共性补强优先级 Top 3（冬训建议靶点）」。
4. **无排行榜 · 互补镜像搭档推荐（`Synergy Match`）**：
   - 明确声明 *“连接而非比较：这里没有个人总分高低排名，只有彼此照亮的训练伙伴”*；
   - 卡片化展示 `report.synergyPairs`（标明 `双向镜像互助 ⇄` 或 `热身结对赋能 →` 及具体互补能力项），并提供已入池队员紧凑名牌列表（仅展示昵称、背号、位置、本周期微契约标签与单人移除按钮，不按总分排序羞辱垫底队员）。

- [ ] **Step 2: 更新 `UW-qoder/README.md` 反映 v3 完整架构与核心协议**

补充 v3 五大理念升维、非对称角色感知圆融度数学公式、4 幕净心盲评与草地微契约闭环、苏格拉底 AI 教练以及 `UW3.` 零后端球队星盘用法。

---

## 阶段四：全契约独立验收、反向验证与浏览器实测

### Task 9 [Verifier · Model `gemini-4-argon-high` + Browser Subagent `flash`]: 铁面回归门禁

- [ ] **Step 1: 全套静态类型、代码规范、单元测试与生产构建门禁**

Run (in `UW-qoder`):
```powershell
npm run typecheck
npm run lint
npm run test
npm run build
```
Expected: 四条命令退出码全为 `0`；Vitest 测试文件数 `>= 6`，通过测试总数 **`>= 60`**，`skipped = 0`，`todo = 0`；`dist/` 构建成功。

- [ ] **Step 2: 红→绿反向验证（防假绿灯）**

在 `tests/aiParser.test.ts` 或 `tests/metrics.test.ts` 中临时注入一处必然失败的断言运行 `npm run test` 确认报错退出码非 `0`（贴出变红输出），随即还原代码再次运行 `npm run test` 确认全绿通过。

- [ ] **Step 3: 浏览器真实 UI 端到端巡检与工作区卫生自检**

- 启动本地静态预览服务并通过 `browser` 子智能体（`model: "flash"`）实测：
  1. `/goals` 篇章升维与 3 套心境原型一键切换；
  2. `/assess` 4 幕深度「净心盲评」+ 实战自检问句 + 保存揭晓仪式；
  3. `/` 主页微契约行内改写 + 10 秒草地脉冲记录 + `AiCoachPanel` 灵魂一问自省保存；
  4. `/share` `SYNC` 理想契合分海报渲染与复制 `UW3.` 胶囊码；
  5. `/team` 球队星盘一键载入示例/本人胶囊、渲染全队轮与互补镜像搭档；
- 校验安全与卫生：
  ```powershell
  git rev-parse --short legacy-flutter-v1
  git status --short
  ```
  确认 `legacy-flutter-v1` 仍为 `6ae49da`、无明文硬编码密钥、无任何残留临时脚本。
