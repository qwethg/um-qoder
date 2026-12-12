# Ultimate Wheel v3（飞盘之轮 · 心智校准与微演进协议版）正式设计规格说明书

- **文档版本**：v3.0
- **创建日期**：2026-12-12
- **前置基线**：v2.0 Web 重制版（提交 `558af75`）及历史封存分支 `legacy-flutter-v1`（提交 `6ae49da`）
- **目标生产域名**：`https://um-wheel.off-beat.cn`

---

## 1. 升级背景与第一性原理总纲

在 v2 完成现代 Web 视觉与交互重制后，基于第一性原理审视《Off-Beat Ultimate-02》精神内核与极限飞盘（Ultimate Frisbee）运动规律，v3 旨在彻底解开原体系中的 **五大深层结构性悖论**，将产品从「单维静态打分制图工具」升维为 **『面向自组织团队运动的个体心智校准与微演进协议（Self-Calibration & Micro-Evolution Protocol）』**，同时 100% 坚守 **纯本地零后端、零强制账号、100% 兼容旧备份、温和克制不内卷** 的人文底色：

1. **解开「测量学精神分裂与移动靶悖论」**：
   - 清洗全部 48 条默认锚点中的“外部排位比较词”，改为**内省体感与可控场上行为**；新增 3 套一键载入的**『理想心境原型预设包（Horizon Archetype Presets）』**；
   - 引入**『理想篇章（Horizon Chapter）』**版本化机制：标尺升维（开启新篇章）后分值回落将被识别为「标尺跃迁」而非「能力退步」；
   - 球员分享卡新增 **`SYNC`（理想契合度 / 自洽指数）** 语义分制与篇章铭牌，消除群聊分享时的跨人实力攀比错位。
2. **解开「飞盘手越圆越好」的隐喻陷阱**：
   - 将圆融度（`balanceScore`）从无权重对称标准差升级为 **『基于中位数的非对称下行偏差 + 角色弹性权重 + 低分躺平阻尼』**：**练出绝活长板绝不扣圆融分**，仅对结构性凹陷短板温和预警，并尊重 `Handler / Cutter / Hybrid` 的场上分工差异。
3. **补齐极限飞盘 12 项领域模型盲区（零 ID 破坏）**：
   - 保持 12 个底层 `AbilityId`（`0..11`）完全不变以确保 v1/v2 历史备份 100% 无损兼容，将 `wheelGeometry.ts` 与 `abilities.ts` 收敛为单一数据源；
   - 显式补齐进攻端核心技术 **「空间与跑位（含无球切入分离度 Cutting 与果断清空间 Clearing）」**，以及飞盘独有的 **「团队与场边（含 Sideline 第八人报点赋能）」** 与 **「心态与精神（含自我判罚规则熟稔度与 SOTG 飞盘精神）」**；每项新增一句**赛场实战自检微问句**。
4. **解开「锚定效应」与「89 天行动真空」**：
   - 赋予深度评估与快速校准真正不同的心理学机制：4 幕深度模式新增 **「回响开场（Echo Opening）」** 与默认开启的 **「净心盲评（Blind Reflection）」**（隐藏上次分值与实时雷达图，从 `5.0` 中性态凭体感与自检问句独立打分，保存瞬间才触发十二瓣生长揭晓与虚影对比）；单页快速校准保留同屏实时轮与 Ghost 滑轨；
   - 将纯标签式 `microFocusIds` 升级为 **『场上微契约（Micro-Pact：能力 + 场景触发微动作 If-Then Cue）』** + **『10 秒草地脉冲随记（Field Pulse）』**。
5. **修复 AI 教练 4 处逻辑硬伤 + 苏格拉底灵魂一问 + 零后端『球队星盘』**：
   - 修复 AI Prompt 漏传 `10 分理想态` 与 `场上角色`、SHA-256 缓存键漏项、自动静默篡改用户微焦点、以及按 `ABILITIES` 数组顺序子串误抓微焦点的 4 处缺陷；
   - AI 报告升级为高密度结构并附带 **『灵魂一问（Socratic Mirror）』**，支持玩家在面板内写下回应（离线本地存档，或在线触发 1 轮教练深聊回响）；
   - 新增纯前端无服务器的 **『球队星盘（Team Constellation，`/team`）』**：通过紧凑的 `UW3.` Base64URL **轮子胶囊码**（支持直接粘贴整段微信群接龙聊天文本自动批量提取），在队长浏览器本地生成**全队能力生态轮廓**与**无排行榜的互补镜像搭档推荐（Synergy Match）**，圆回《Off-Beat》“给队伍做总结与计划”的初心。

---

## 2. 领域模型升级规格

### 2.1 4 大维度 × 12 项飞盘能力专业升级表（固定顺时针 `0..11`，ID 100% 兼容）

`src/constants/abilities.ts` 为全局唯一能力元数据权威源，`src/lib/wheelGeometry.ts` 的 `DEFAULT_WHEEL_ABILITIES` 必须直接引用或复用 `ABILITIES`，严禁双份硬编码产生漂移。每项名称严格控制在 `2~5` 个汉字以确保外圈 `1.16 * R` 标签与海报排版优雅无遮挡：

| 序号 | 固定 `AbilityId` | v3 中文名 (`nameZh`) | v3 英文名 (`nameEn`) | 维度 | 核心飞盘能力阐释 (`descZh`) | 深度盲评实战自检微问句 (`diagnosticZh`) |
| :---: | :--- | :--- | :--- | :---: | :--- | :--- |
| 0 | `running_jumping` | 跑跳 | Running & Jumping | `ATH` | 启动爆发、直线冲刺速度与高空争盘弹跳表现 | 近期全速冲刺与高点起跳争盘时，我的身体爆发是否果断且充满信心？ |
| 1 | `agility` | 灵敏 | Agility | `ATH` | 急停变向、步频转换、对抗重心控制与飞扑保护 | 在连续急停变向或贴身卡位时，我能丝滑控制重心而不脚软失衡吗？ |
| 2 | `endurance` | 体力 | Endurance | `ATH` | 长回合拉锯续航、分间回血速度与多日赛会体能维持 | 打到长回合拉锯分或赛会后半段时，我的跑动意愿与动作还能保持不变形吗？ |
| 3 | `spatial_awareness` | 空间与跑位 | Space & Cutting | `AWR` | 场上空间视野、无球切入创造分离（Cutting）及未接盘果断清空间（Clearing） | 我是否极少与队友跑重线？切入未获盘后，我有在 2 秒内果断清出正面走廊吗？ |
| 4 | `timing` | 时机与预判 | Timing | `AWR` | 人与盘飞行时间差协同、切入启动窗口与攻防先机捕捉 | 我是在持盘人转头就绪的黄金窗口启动切入，还是常切得太早停在原地等盘？ |
| 5 | `game_iq` | 明智与决策 | Game IQ | `AWR` | 战术体系原理理解、风险收益权衡与冷静破局选位 | 持盘或协防瞬间，我清楚场上战术优先级，并能做出高价值、低无谓风险的选择吗？ |
| 6 | `throwing` | 传盘 | Throwing | `TEC` | 正反手及突破盘精准度、弧线转速控制、逆侧风适应与破防（Break Mark） | 面对高强盯防或风况干扰时，我能把盘稳稳送到接盘手最舒服的提前量空间吗？ |
| 7 | `catching` | 接盘与读盘 | Catching & Reading | `TEC` | 高远盘与旋转弧线早读、高速及对抗下双手稳接、极限飞扑终结 | 飞盘出手瞬间我能一眼读准飞行轨迹与最高点，并用最稳妥的手法坚决拿下吗？ |
| 8 | `marking` | 盯防 | Marking | `TEC` | Force 防线纪律、碎步封堵、手位干扰与限制内线突破压迫力 | 盯防持盘人时，我能稳住重心不被假动作晃飞，守住 Force 底线并封死内线突破吗？ |
| 9 | `defending` | 跟防 | Defending | `TEC` | 无球卡位选边、步法紧贴、协防判断与果断起跳/飞扑断盘（Block） | 跟防无球切入者时，我能主动卡住有利身位迫使其接难盘，并在窗口期果断拿 D 吗？ |
| 10 | `teamwork` | 团队与场边 | Team & Sideline | `MNT` | 场上呼应连接、Sideline 场边第八人持续报点赋能（Up/Force/Poach）、体系化学反应 | 无论在场上还是 Sideline 场边，我的声音都在持续给队友提供清晰报点和正向支持吗？ |
| 11 | `mentality` | 心态与精神 | Composure & Spirit | `MNT` | 关键分抗压专注、失误后呼吸重置、自我判罚规则熟稔度与飞盘精神（SOTG） | 遭遇失误、逆风局或争议 Call 时，我能在一次深呼吸内放下情绪，依规真诚沟通并投入下一盘吗？ |

### 2.2 去排位化内省锚点与 3 套『理想心境原型预设包』

1. **去排位化原则**：全部默认 `3 / 5 / 7 / 10` 分标准严禁出现“场上最快之一”、“顶尖高手”、“战术大师”、“上帝视角”等与他人比较的排位词汇，统一采用**自身动作完成度、场上决策稳定性与内在体感**描述。
2. **三套内置原型预设包 (`HORIZON_ARCHETYPE_PRESETS`)**：
   - `pickup_joy`（**🌱 草地享乐 · Pickup 初心**）：10 分锚定在“无伤畅快奔跑、传接舒展从容、真诚沟通、充分享受草地与飞盘快乐”；
   - `club_contender`（**⚡ 进阶突破 · Club 选拔**，系统默认基准）：10 分锚定在“对抗下技术动作扎实稳定、切入与清空间干脆利落、攻防战术执行清晰、场边呼应积极”；
   - `elite_competitor`（**🏆 竞技巅峰 · 赛会主力**）：10 分锚定在“高强度赛会多场次稳定统治力、高压破防与大局阅读、关键分大心脏及卓越飞盘精神典范”。
3. **12 项默认微契约动作模板 (`DEFAULT_MICRO_PACT_TEMPLATES`)**：为每项能力提供一条开箱即用的中英双语「场景触发 → 微动作」默认模板（如 `spatial_awareness`: *“每次正赛或训练切入未拿到盘 → 默数 2 秒内果断加速清出持盘人正面走廊”*）。

### 2.3 非对称与角色感知圆融度数学定义（`src/lib/metrics.ts`）

设 12 项标准化得分为 $s_0, \dots, s_{11} \in [0, 10]$（步长 `0.5`），玩家场上角色为 $r \in \{\text{'Handler'}, \text{'Cutter'}, \text{'Hybrid'}, \text{''}\}$：

1. **总分 (`totalScore`)**、**总均分 (`averageScore`, $\mu$)**、**总评 (`ovrScore` / `syncScore` = $\text{Math.round}(\mu \times 10)$)**、**四大维度均分 (`categoryScores`)** 与 **四维评分 (`pillarRatings`)** 保持精确一致。
2. **中位数基准 ($M$)**：
   将 $s_0, \dots, s_{11}$ 升序排列为 $v_{(0)} \le v_{(1)} \le \dots \le v_{(11)}$，取中位数：
   $$M = \frac{v_{(5)} + v_{(6)}}{2}$$
3. **角色敏感度权重 $w_i(r)$**（仅作用于低于中位数 $M$ 的下行凹陷项）：
   - 当 $r = \text{''}$ 或 $r = \text{'Hybrid'}$：所有 12 项 $w_i = 1.0$；
   - 当 $r = \text{'Handler'}$：
     - 核心支柱（`throwing`, `game_iq`, `spatial_awareness`, `timing`, `marking`, `teamwork`, `mentality`）：$w_i = 1.15$；
     - 次级支撑（`catching`, `agility`, `endurance`）：$w_i = 0.90$；
     - 角色弹性宽容项（`running_jumping`, `defending`）：$w_i = 0.65$；
   - 当 $r = \text{'Cutter'}$：
     - 核心支柱（`running_jumping`, `agility`, `endurance`, `spatial_awareness`, `timing`, `catching`, `defending`, `teamwork`, `mentality`）：$w_i = 1.10$；
     - 次级支撑（`game_iq`, `marking`）：$w_i = 0.95$；
     - 角色弹性宽容项（`throwing`）：$w_i = 0.75$。
4. **非对称下行凹陷均方根 ($D_{\text{down}}$)**：
   - 若 $\sum s_i = 0$，则 `balanceScore = 0`，`structuralDents = []`；
   - 若 $\sum s_i > 0$：
     $$D_{\text{down}} = \sqrt{\frac{\sum_{i=0}^{11} w_i(r) \cdot \max(0,\ M - s_i)^2}{\sum_{i=0}^{11} w_i(r)}}$$
     **核心单调性定理**：任何高于中位数 $M$ 的长板进化（$s_k > M$ 时继续提升 $s_k$）满足 $\max(0, M - s_k) = 0$，**绝不会扣减任何圆融度分值**！
5. **基础活力阻尼因子 ($\eta(\mu)$)**（防止全员打 `1.0` 分躺平却获得 `100%` 圆融度）：
   $$\eta(\mu) = \text{clamp}\!\left(0.45 + 0.55 \times \frac{\mu}{4.5},\ 0.45,\ 1.0\right)$$
   当均分 $\mu \ge 4.5$ 时 $\eta(\mu) = 1.0$（无任何阻尼折减）；当全员 `1.0` 分（$\mu = 1.0$）时 $\eta(1.0) \approx 0.572$。
6. **最终圆融度 (`balanceScore`)**：
   $$\text{balanceScore} = \text{Math.round}\!\left(\eta(\mu) \times \text{clamp}\!\left(1 - \frac{D_{\text{down}}}{2.6},\ 0,\ 1\right) \times 100\right) \in [0, 100]$$
7. **结构性凹陷识别 (`structuralDents: AbilityId[]`)**：
   筛选出满足 $M - s_i \ge 1.5$（若该项角色权重 $w_i(r) < 0.8$ 则放宽阈值至 $M - s_i \ge 2.0$）的能力项，按 $w_i(r) \cdot (M - s_i)$ 从大到小排序，最多取前 3 项输出至 `AssessmentMetrics.structuralDents`。
8. **海报引擎一致性铁律**：`src/services/cardCanvasRenderer.ts` 中的 `computeCardAssessmentMetrics` 必须直接委托调用 `calculateAssessmentMetrics(scores, role)`，确保全站与导出海报的圆融度 100% 同源一致。

---

## 3. 新增核心数据结构与向后兼容存储契约

在冻结并保持 v2 所有现有导出接口向后兼容的前提下，于 `src/types/domain.ts` 增量扩展以下契约：

```typescript
/** 理想心境原型预设 ID */
export type HorizonArchetypeId =
  | 'pickup_joy'
  | 'club_contender'
  | 'elite_competitor'
  | 'custom';

/** 理想篇章（Horizon Chapter）：锁定某一成长阶段的 10 分标尺 */
export interface HorizonChapter {
  id: string; // 如 "chapter_1"
  chapterNumber: number; // 1, 2, 3...
  title: string; // 如 "破茧探索期" / "Club 主力进阶"
  archetypeId: HorizonArchetypeId;
  createdAt: string; // ISO-8601
  visionNote?: string; // 这一阶段想成为怎样的自己
  tenPointSnapshot?: Partial<Record<AbilityId, string>>; // 开启时的 10 分定义快照
}

/** 场上微契约（能力 + 场景触发微动作） */
export interface MicroPact {
  abilityId: AbilityId;
  cueAndAction: string; // 如 "每次热身最后5分钟 → 找队友贴防专练15次反手内线突破"
  createdAt: string;
}

/** 10 秒草地脉冲体感随记 */
export interface FieldPulseNote {
  id: string;
  abilityId: AbilityId;
  createdAt: string; // ISO-8601
  note: string;
  chapterNumber?: number;
}

/** 扩展顶层路由：新增纯本地『球队星盘』工坊 */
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

/** 扩展分制显示模式：新增 'sync-100'（SYNC 理想契合度） */
export type ScoreScaleMode = 'sync-100' | 'ovr-100' | 'classic-10';
```

同时在已有接口上做**纯可选字段（Optional Fields）向后兼容扩展**：
- `AbilityDefinition`：新增 `diagnosticZh: string`、`diagnosticEn: string`（实战自检微问句）。
- `AssessmentRecord`：新增 `chapterId?: string`、`chapterNumber?: number`、`isBlindAssessed?: boolean`、`socraticQuestion?: string`、`socraticReply?: string`、`coachFollowUp?: string`。
- `AssessmentMetrics`：新增 `medianScore: number`、`structuralDents: AbilityId[]`。
- `AssessmentComparison`：新增 `isHorizonShift: boolean`（当 `current.chapterNumber > baseline.chapterNumber` 时为 `true`，界面提示「标尺升维」而非退步）。
- `ParsedAiCoachOutput`：新增 `socraticQuestion: string`、`suggestedMicroPacts: Array<{ abilityId: AbilityId; cueAndAction: string }>`。
- `ShareCardRenderOptions`：新增 `chapterBadgeText?: string`（如 `"CHAPTER I · 进阶突破"`）。
- `BackupPayloadV2`：保留 `version: 2`（导入器同时兼容 `version: 1`、`version: 2` 与 `version: 3`，导出保持高兼容结构并附带可选扩展字段 `chapters?: HorizonChapter[]`、`activeMicroPacts?: MicroPact[]`、`fieldPulses?: FieldPulseNote[]`）。

---

## 4. 关键交互与算法模块规格

### 4.1 互动评估台双模态心理机制（`/assess`）
1. **回响开场（Echo Opening）**：当存在上周期锁定的 `activeMicroPacts`（或近期 `fieldPulses`）且处于 4 幕分幕模式第 1 幕顶部时，呈现静谧的宣纸回顾卡：「上周期你与自己立下的草地微契约」，展示微动作及期间记录的草地脉冲随记，唤醒真实赛场体感。
2. **净心盲评模式（Blind Reflection Mode）**：
   - 在 **4 幕沉浸分幕模式** 下默认开启 `isBlindMode = true`（顶部提供「净心盲评：开 / 关」温和切换胶囊）；在 **单页流式快速模式** 下默认 `isBlindMode = false`。
   - 当 `isBlindMode === true` 时：
     - 初始草稿分值统一重置为中性 `5.0`（不预填上次评估分数，彻底消除锚定效应）；
     - 评分过程中**隐藏**滑轨上的上次 Ghost 虚影圆点、`±` 较上次差值角标、以及左侧/吸顶实时变形雷达图（桌面端左侧改为展示静谧的当前维度理念卡、盲评进度 `已审视 x / 12` 与自检心法）；
     - 每项能力标题下方醒目展示 `--font-editorial` 排版的 **实战自检微问句 (`diagnosticZh/En`)**。
   - 点击保存后，记入 `isBlindAssessed: true` 与当前 `chapterId / chapterNumber`，随即切入 **揭晓仪式视图（Reveal Ceremony）**：十二边形阶梯花瓣带弹簧生长动画完整绽放，并叠加上一次评估的灰阶虚线轮廓，呈现无偏见状态下的真实自我映照。

### 4.2 仪表盘微契约与 10 秒草地脉冲闭环（`/`）
- 主页「本周期微焦点」升级为 **「本周期场上微契约（Micro-Pacts）」**：
  - 每张微契约卡展示能力徽章、当前得分 → 10 分理想态，以及可点击行内编辑的 **`cueAndAction`（场景触发微动作）**（新勾选某能力时自动填入该项 `DEFAULT_MICRO_PACT_TEMPLATES` 默认微动作）；
  - 每张卡片下方内置极轻量的 **`+ 记一笔草地体感`** 折叠输入条（回车或点击即可在 10 秒内记入一条带时间戳的 `FieldPulseNote`，并在卡片内展示最近 2 条脉冲印记，支持删除单条）。
- 主页顶部标题旁温和展示当前所处篇章徽章（如 `Chapter 1 · 进阶突破`），点击可跳转 `/goals` 管理篇章。

### 4.3 全上下文苏格拉底式 AI 教练协议（`aiCoachService.ts` + `aiParser.ts` + `AiCoachPanel.tsx`）
1. **彻底修复 4 处历史硬伤**：
   - `buildCoachUserPrompt` 完整注入：`选手场上角色 (Handler/Cutter/Hybrid)`、`当前理想篇章 (Chapter N · title)`、每项能力的 **`当前分值 + 当前档位标准 + 10分终极理想态`** 双锚点、`结构性凹陷列表 (structuralDents)`、`近 3 次评估趋势摘要`、以及 `上周期微契约与近期草地脉冲随记`；
   - `rawFingerprint` SHA-256 缓存指纹完整覆盖：`scores`、`notes`、`overallNote`、`goalSettings`、`playerProfile.role`、`chapterId`、`comparisonAssessment?.id`、`providerId`、`model`、`systemPrompt`；
   - `streamAiCoachAnalysis` **严禁**在流式完成时自动覆盖 `assessment.microFocusIds`；仅保存 `socraticQuestion`、`aiVerdict`、`aiAnalysisSummary`、`aiAnalysisContent`，由用户在 `AiCoachPanel` 主动点击「一键采纳为本周期微契约」时才写入 `activeMicroPacts` 与 `activeMicroFocusIds`；
   - **消除微焦点提取顺序 Bug**：默认 System Prompt 严格约定三段高密度结构与显式标签：
     ```markdown
     > 【判词】：<35字以内凝练球员判词>

     ## 形态与角色洞察
     ...

     ## 灵魂一问
     > 【追问】：<针对随笔或分值反差提出的 1 个苏格拉底式直击本质问题>

     ## 本周期微契约提案
     - [PACT: abilityId | 场上触发场景 → 具体可执行微动作]
     ```
     `parseAiCoachOutput` 优先解析 `[PACT: <id或中英文名> | <cueAndAction>]`；若自定义 Prompt 未输出方括号标签，回退检索时必须按各能力名称在 `## 本周期微契约` 段落中**首次出现的字符位置 `indexOf` 升序排列**，严禁按 `ABILITIES` 固定 `0..11` 顺序截取！
2. **灵魂一问互动回响**：
   - `AiCoachPanel` 将提取出的 `socraticQuestion` 独立渲染为温润的文楷引言卡片；
   - 下方提供文本框供玩家写下自己的内心回答并一键 **「保存我的自省回应」**（纯本地持久化至 `assessment.socraticReply`，无 API Key 亦永久可用）；当已配置可用 AI 通道时，额外提供 **「请教练回应一轮」** 按钮（调用轻量单轮对话接口 `requestSocraticFollowUp`，将教练 150 字以内的温暖点拨存至 `assessment.coachFollowUp`）。

### 4.4 球员卡 `SYNC` 语义印章与轮子胶囊码（`/share`）
- 分制切换器升级为三档：**`SYNC 理想契合分 (0-99)`**（默认推荐，主数值旁渲染 `SYNC` 标识与篇章铭牌 `CHAPTER N`，传递“与现阶段理想自我的契合度”）、**`OVR 竞技百分制 (0-99)`**、**`经典十分制 (0-10)`**。
- 新增 **「复制我的轮子胶囊码（参与球队合盘）」** 卡片：一键生成紧凑字符串 `UW3.<Base64URL>` 并复制到剪贴板（附带可直接发到微信群接龙的友好文案模板，如：`🥏 昵称 (#25 Cutter) 本期飞盘之轮胶囊：\nUW3.eyJ2Ijoz...`）。

### 4.5 零后端『球队星盘（Team Constellation）』合盘工坊（`/team` & `src/lib/wheelCapsule.ts`）
1. **无状态轮子胶囊协议 (`UW3.<Base64URL>`)**：
   - 紧凑载荷结构（UTF-8 JSON → 无填充 Base64URL）：
     ```typescript
     export interface WheelCapsulePayload {
       v: 3;
       n: string; // 昵称（空则回退 "匿名盘友"）
       j?: string; // 背号
       r?: PlayerRole; // Handler | Cutter | Hybrid | ''
       c?: number; // chapterNumber
       d: string; // YYYY-MM-DD
       s: number[]; // 长度严格为 12 的 0..10 分值数组（对应 ABILITY_IDS 0..11）
       f?: number[]; // 1~3 项微焦点在 ABILITY_IDS 中的索引 (0..11)
     }
     ```
   - 单条胶囊码长度仅约 `110 ~ 160` 字符，不依赖任何后端短链服务。
   - **微信群接龙整段粘贴提取器 (`extractCapsulesFromText`)**：使用正则 `/UW3\.[A-Za-z0-9_-]+/g` 从任意混杂聊天记录的多行文本中批量提取、校验并按 `昵称+背号` 去重（保留较新一条），同时优雅统计解析成功数与损坏跳过数。
2. **球队星盘分析引擎 (`computeTeamConstellation`)**：
   - **全队十二边形生态轮**：计算全队 12 项算术均分并直接复用 `<UltimateWheelChart />` 渲染全队轮廓（可叠加查看 `Handlers / Cutters / Hybrids` 分组轮廓）；
   - **团队集体长板 Top 3** 与 **全队共性凹陷（冬训/周期集训优先补强项）Top 3**；
   - **无排行榜 · 互补镜像搭档推荐（`SynergyPair`）**：**严禁渲染任何个人总分高低排行榜**（彻底贯彻“连接而非比较”哲学）！通过双向互助算法匹配搭档 `(A, B)`：若队员 A 在能力 $k$ 上表现稳健（$s_A[k] \ge 7.0$ 且排名队内前列）而能力 $k$ 恰好在队员 B 的本周期微契约 `f` 中（且若 B 的强项也能反哺 A 的微契约则优先度加倍，标记为 `双向镜像互助`，单向标记为 `热身结对建议`），生成可直接截图发回球队群的温和热身结对卡片！
   - 队列沙盒数据自动保存在本地 Dexie `kv`（`team_capsules_sandbox`），支持一键「将我当前的轮子加入星盘」、单人移除与清空沙盒。

---

## 5. 质量门禁与验收铁律

1. `npm run typecheck`（`tsc --noEmit` 严格模式）零错误；
2. `npm run lint`（ESLint 9）零错误、零新增忽略规则；
3. `npm run test`（Vitest 3）全量通过，测试总数由基线 `42` 提升至 **`>= 60`**，且 `skipped / todo = 0`；
4. `npm run build`（Vite 6 + PWA 离线资产构建）零报错产出 `dist/`；
5. `legacy-flutter-v1` 分支提交哈希保持 `6ae49da` 毫发无损；源码中零硬编码明文 API 密钥，根目录零临时垃圾文件。
