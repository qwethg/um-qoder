# Ultimate Wheel v2（飞盘之轮 · 现代 Web 重制版）正式设计规格说明书

- **文档版本**：v2.0
- **创建日期**：2026-12-12
- **历史基线分支**：`legacy-flutter-v1`（完整封存原 Flutter 工程，提交 `6ae49da`）
- **目标生产域名**：`https://um-wheel.off-beat.cn`

---

## 1. 产品哲学与重制目标

**Ultimate Wheel（飞盘之轮）** 是一款面向极限飞盘（Ultimate Frisbee）玩家的个人能力自我评估与长期成长追踪工具，精神内核源自 *The Wheel of Life* 与作者《Off-Beat Ultimate-02》原文：

1. **向内（评估仪式）**：「与理想中的自己对话，而非与他人赛跑」。`0~10` 分（`0.5` 刻度）衡量的不是与外部高手的排名，而是**当下状态相对于自己心中可预见未来最佳状态（10 分）的满意程度**。核心追求是看见短板、走向圆融（平衡），底色温和、克制、自省（「认识自己、理解自己、放过自己，顺其自然」）。
2. **向外（专属图腾）**：当评估完成或阶段复盘分享至球队群、社交媒体时，产出一张媲美职业体育球星卡与独立杂志海报的**「飞盘选手能力卡（Ultimate Player Card）」**。

### 本次重制解决的六大核心痛点
1. **彻底重绘十二边形 10 阶梯形雷达图**：修正旧版“直线十二边形蛛网 + 圆弧形花瓣 + 平滑渐变 + HSL 粗暴偏色”的几何与色彩缺陷，实现严格咬合十二边形切面的**等腰梯形分段色阶 + OKLCH 感知均匀色彩插值**。
2. **统一全站「昼省 · 夜芒」视觉语言**：废除旧版三代拼贴的 Material 模板框与泛滥毛玻璃，建立兼具纸本编辑呼吸感（昼）与黑曜运动实验室精密感（夜）的设计系统。
3. **重构三层字体混排体系**：改变旧版全站单一 `400` 字重霞鹜文楷的松散感，采用「现代无衬线 UI 骨架 + 几何等宽竞技数字 + 霞鹜文楷人文点睛」的三层字体分工。
4. **打造「实时生长之轮」同屏评估台**：打通旧版割裂的快评与深评，实现拨动滑块时花瓣色阶实时点亮生长、上次 Ghost 虚影对比、动态浮现 `3/5/7/10` 分理想锚点及按需展开随笔。
5. **全新「飞盘选手能力卡」海报工坊**：新增纯本地可选填「玩家名片」，内置 3 款 `3x` 高清纵向海报模板（暗夜竞技球员卡、纸本典藏画报卡、时光叠影成长卡）。
6. **引入「圆融度（Balance %）」与 AI 金句/微焦点闭环**：修复旧版趋势图分区量程错误，新增衡量轮子均衡度的圆融指数；AI 教练自动提炼 `≤35` 字球员判词并联动 `1~3` 项本周期微焦点追踪；100% 无损兼容导入旧版 Flutter `version: 1` 备份 JSON。

---

## 2. 技术架构与工程规范

- **核心框架**：`React 19` + `TypeScript 5`（开启 `strict: true`、`noUncheckedIndexedAccess: true`）+ `Vite 6`
- **样式与动效**：`Tailwind CSS v4` + CSS Custom Properties 设计令牌 + `motion`（Framer Motion 弹簧物理过渡）+ `lucide-react`（统一 `1.75px` 线性图标）
- **本地持久化**：`Dexie.js`（封装 `IndexedDB`，纯浏览器本地存储，零后端上传）
- **路由与状态**：轻量级基于 URL Hash 或 History SPA 路由（配合 `vercel.json` / `netlify.toml` / GitHub Pages SPA 回退）+ React Context / Hooks 模块化状态仓库
- **海报导出与离线能力**：原生高分屏 `HTML5 Canvas 2D` / 独立 SVG 光栅化管线（固定 `1080×1440` 像素级别排版渲染，杜绝 DOM 截图错位与字体丢失）+ `vite-plugin-pwa`（支持离线缓存与 iOS Safari「添加到主屏幕」全屏独立运行，未来可直接套用 Capacitor 打包原生 iOS `.ipa`）
- **测试体系**：`Vitest` + `@testing-library/react`（覆盖核心分值/圆融度数学计算、OKLCH 色阶生成、十二边形顶点几何、旧版 v1 JSON 备份迁移解析、AI 流式输出解析）
- **安全与代码规范**：
  - 所有源码注释统一使用**中文**；通过 ESLint 严格检查。
  - **严禁在源码中硬编码任何明文 API 密钥**：内置免费智谱 GLM 通道密钥统一通过环境变量 `import.meta.env.VITE_GLM_FREE_KEY` 读取（本地存放于 gitignore 的 `.env.local`，CI 存放于 GitHub Actions Secrets `VITE_GLM_FREE_KEY`；若未注入该环境变量，界面自动优雅引导用户填入自有 API Key）。

---

## 3. 视觉设计系统（「昼省 · 夜芒」）

### 3.1 主题色彩令牌（CSS Variables）

严禁使用纯黑 `#000000`、高饱和蓝紫 AI 渐变或无节制的多重毛玻璃卡片。全站界面保持克制的单色中性基底，**将色彩焦点 100% 让位给「飞盘之轮」的十二瓣色阶**。

| 语义令牌 | 昼 · 宣纸编辑态 (`light`) | 夜 · 黑曜实验室 (`dark`) | 用途说明 |
| :--- | :--- | :--- | :--- |
| `--bg-canvas` | `#F8F6F1` | `#0B0E14` | 页面主画布（叠加 `2.5%` 透明度静态噪点纹理） |
| `--bg-surface` | `#FFFFFF` | `#121722` | 一级容器与卡片表面 |
| `--bg-subtle` | `#F0EDE6` | `#182030` | 次级内嵌底色、滑轨底槽、标签胶囊底 |
| `--bg-elevated` | `rgba(255, 255, 255, 0.88)` | `rgba(18, 23, 34, 0.88)` | 移动端悬浮底栏 / 吸顶迷你轮顶栏（仅此处允许克制微模糊） |
| `--text-primary` | `#17181A` | `#EDF1F7` | 主标题、核心分值、正文 |
| `--text-secondary` | `#5A5E66` | `#93A0B8` | 辅助说明、能力描述、次级标签 |
| `--text-muted` | `#8C919C` | `#5B677D` | 占位符、时间戳、网格刻度说明 |
| `--border-subtle` | `rgba(23, 24, 26, 0.08)` | `rgba(237, 241, 247, 0.08)` | 容器细分割线（`1px`） |
| `--border-strong` | `rgba(23, 24, 26, 0.18)` | `rgba(237, 241, 247, 0.18)` | 激活态边框、焦点环 |
| `--brand-accent` | `#2F504C`（松烟青） | `#58B8AC`（冷曜青） | 主交互按钮、焦点高亮、品牌印记 |
| `--delta-up` | `#2B7A5B` | `#4CC39A` | 较上次评估进步（温和森林绿，不刺眼） |
| `--delta-down` | `#B85A48` | `#E07A68` | 较上次评估回落（温和赭石红，不制造焦虑） |

### 3.2 三层字体分工

1. **界面骨架与正文 (`--font-sans`)**：
   - 字体栈：`'Plus Jakarta Sans', 'PingFang SC', 'HarmonyOS Sans SC', 'Hiragino Sans GB', 'Microsoft YaHei', sans-serif`
   - 覆盖所有导航、按钮、能力名称、设置表单与分析正文，字重跨度 `400 / 500 / 600 / 700`。
2. **竞技数据与维度代号 (`--font-mono`)**：
   - 字体栈：`'JetBrains Mono', 'Space Grotesk', ui-monospace, SFMono-Regular, monospace`
   - 强制开启 `font-variant-numeric: tabular-nums`；用于所有评分（`8.5`）、总评（`OVR 86`）、四维缩写（`ATH / AWR / TEC / MNT`）、圆融度（`84%`）、历史分差（`+0.5`）及日期时间戳。
3. **人文哲思与随笔 (`--font-editorial`)**：
   - 字体栈：`'LXGWWenKaiGBLite', 'Songti SC', 'STSong', serif`（复用原工程 `LXGWWenKaiGBLite-Regular.ttf` 置于 `public/fonts/`，`font-display: swap`）
   - **严格限定使用场景**：欢迎导览页金句、《Off-Beat Ultimate-02》使用指南正文、用户的个人评估随笔引用、以及分享卡上的「教练一句判词」。

---

## 4. 领域模型、数学指标与色彩几何引擎

### 4.1 四大维度 × 12 项核心能力（顺时针排布顺序固定）

保持与旧版 `AbilityConstants` 完全一致的 `id` 与顺时针序号 `0..11`，确保老数据 100% 精确映射：

| 顺时针序号 | ID | 中文名 | 英文名 | 所属维度 (`category`) | 维度英文代号 |
| :---: | :--- | :--- | :--- | :--- | :---: |
| 0 | `running_jumping` | 跑跳 | Running & Jumping | `athleticism`（身体） | `ATH` |
| 1 | `agility` | 灵敏 | Agility | `athleticism`（身体） | `ATH` |
| 2 | `endurance` | 体力 | Endurance | `athleticism`（身体） | `ATH` |
| 3 | `spatial_awareness` | 空间感 | Spatial Awareness | `awareness`（意识） | `AWR` |
| 4 | `timing` | 时机感 | Timing | `awareness`（意识） | `AWR` |
| 5 | `game_iq` | 明智 | Game IQ | `awareness`（意识） | `AWR` |
| 6 | `throwing` | 传盘 | Throwing | `technique`（技术） | `TEC` |
| 7 | `catching` | 接盘/读盘 | Catching/Reading | `technique`（技术） | `TEC` |
| 8 | `marking` | 盯防 | Marking | `technique`（技术） | `TEC` |
| 9 | `defending` | 跟防 | Defending | `technique`（技术） | `TEC` |
| 10 | `teamwork` | 团队 | Teamwork | `mind`（心灵） | `MNT` |
| 11 | `mentality` | 心态 | Mentality | `mind`（心灵） | `MNT` |

同时完整保留全部 12 项能力在 `3 / 5 / 7 / 10` 四个刻度上的 48 条默认飞盘场景化描述（继承自原 `DefaultGoalTexts`）。

### 4.2 核心指标数学定义

设一次评估的 12 项得分为 $s_0, s_1, \dots, s_{11} \in [0, 10]$（步长 `0.5`）：

1. **总分 (`totalScore`)**：
   $$\text{totalScore} = \sum_{i=0}^{11} s_i \in [0, 120]$$
   展示保留 1 位小数（如 `98.5 / 120`）。
2. **总均分 (`averageScore`)**：
   $$\mu = \frac{\text{totalScore}}{12} \in [0, 10]$$
   展示保留 1 位小数（如 `8.2`）。
3. **四大维度均分 (`categoryScores`)**：
   对每个维度 $C \in \{\text{ATH}(3项), \text{AWR}(3项), \text{TEC}(4项), \text{MNT}(2项)\}$，取其下属子项算术平均值 $\mu_C \in [0, 10]$（保留 1 位小数）。**注意**：趋势图在“按维度”模式下 Y 轴量程固定为 `0 ~ 10`（彻底修复旧版误设为 `30` 的缺陷）。
4. **球员卡竞技评分映射 (`ovrScore` & `pillarRatings`)**：
   - 总评 $\text{OVR} = \text{Math.round}(\mu \times 10) \in [0, 100]$（例如均分 `8.56` → `OVR 86`）
   - 四维竞技分 $\text{Rating}_C = \text{Math.round}(\mu_C \times 10) \in [0, 100]$（例如 `ATH 85 · AWR 90 · TEC 82 · MNT 87`）
   - 海报工坊支持一键在「竞技百分制 (`86 / 85`)」与「经典十分制 (`8.6 / 8.5`)」之间切换。
5. **圆融度 / 均衡指数 (`balanceScore`)**：
   衡量轮子是否平衡圆润、不偏科：
   - 若 $\mu = 0$（全未评分），$\text{balanceScore} = 0$；
   - 若 $\mu > 0$，计算总体标准差 $\sigma = \sqrt{\frac{1}{12}\sum_{i=0}^{11} (s_i - \mu)^2}$，定义：
     $$\text{balanceScore} = \text{Math.round}\!\left(\text{clamp}\!\left(1 - \frac{\sigma}{3.5},\ 0,\ 1\right) \times 100\right)$$
   - 当 12 项完全均衡（$\sigma = 0$）时圆融度为 `100%`；常见轻微波动（$\sigma \approx 0.8$）约为 `77%`；严重偏科（$\sigma \ge 3.5$）趋近于 `0%`。

### 4.3 正十二边形 10 阶梯形雷达图几何规范

组件 `<UltimateWheelChart />` 使用纯矢量 SVG 构建（同时提供等价 Canvas 绘制函数供超清海报渲染复用，确保屏幕所见与导出图片像素级一致）：

1. **角度坐标系**：
   - 第 $i$ 个扇区（$i \in \{0,\dots,11\}$）中心角为 $\theta_i = -90^\circ + i \times 30^\circ$（正上方 12 点钟方向为第 0 项「跑跳」）。
   - 扇区左边界射线角 $\alpha_i = \theta_i - 15^\circ$，右边界射线角 $\beta_i = \theta_i + 15^\circ$。
2. **同心正十二边形蛛网**：
   - 共 $K = 10$ 层同心正十二边形，第 $k$ 层（$k = 1\dots 10$）顶点半径 $r_k = R \times \frac{k}{10}$。
   - 每一层由连接 $(x_{i,k}, y_{i,k}) = (c_x + r_k\cos\alpha_i,\ c_y + r_k\sin\alpha_i)$ 至 $(c_x + r_k\cos\beta_i,\ c_y + r_k\sin\beta_i)$ 的 **12 条直线弦** 闭合组成，外加 12 条从圆心发出的辐射轴线。
   - 第 5 层与第 10 层网格线描边透明度略高于其余刻度线，形成柔和的视觉标尺。
3. **等腰梯形阶梯花瓣（Stepped Trapezoid Bands）**：
   - 当能力 $i$ 得分 $s_i > 0$ 时，将其拆解为阶梯集合：$m = \lfloor s_i \rfloor$ 个完整阶（$k = 1 \dots m$），以及当 $s_i - m \ge 0.5$ 时的 1 个半高阶（从 $r_m$ 到 $r_{m + 0.5}$）。
   - 为营造精致的几何秩序感，相邻花瓣之间沿法向内缩 `0.8px`（形成约 `1.6px` 的扇区呼吸微缝），相邻同心阶之间沿径向内缩 `0.6px`（形成清晰的阶梯刻痕）。
   - 最外侧那一阶的外弦额外叠加一条 `1.5px` 高亮边缘线（暗夜主题与暗夜分享卡下附带柔和外发光 `drop-shadow`）。
4. **经典连线多边形模式 (`radarStyle === 'polygon'`)**：
   - 在同一套十二边形网格上，沿每个扇区中心角 $\theta_i$ 取半径 $R \times \frac{s_i}{10}$ 的顶点连成闭合十二边形，支持渐变半透明填充与顶点圆点，用于满足偏好传统雷达图与简洁叠影对比的场景。
5. **OKLCH 阶梯色彩生成算法**：
   - 保留原工程全部 13 套预设主题（`preset_1` 古雅石庭、`preset_2` 烟雨江南、`preset_3` 桃花春酿、`preset_5` 暮夜星辰、`preset_6` 秋柿晚照、`preset_8` 碧海青山、`preset_9` 蒙德里安·绿野、`preset_10` 蒙德里安·晴空、`preset_12` 马蒂斯·紫韵、`preset_13` 马蒂斯·深海、`preset_14` 马蒂斯·活力、`preset_15` 暮色霞光、`preset_16` 律动霓虹）及自定义主题。
   - 将每个维度的基准 RGB 转换至 **OKLCH 空间 `(L0, C0, H0)`**：
     - 同维度内的子项仅允许做极克制的色相微调（`ΔH ∈ [-4°, +4°]`），严禁大幅偏色；
     - 从第 1 阶（内圈）到第 10 阶（外圈）：
       - 浅色主题下：明度从 $\text{clamp}(L_0 + 0.18, 0.35, 0.90)$ 递进至 $L_0$，色度从 $0.55 C_0$ 递进至 $1.05 C_0$，透明度从 `0.55` 递进至 `0.90`；
       - 深色主题/暗夜球员卡下：明度从 $\text{clamp}(L_0 - 0.16, 0.22, 0.75)$ 递进至 $\text{clamp}(L_0 + 0.08, 0.40, 0.88)$，外圈更通透明亮，犹如从中心向外点亮的宝石切面。
6. **外圈无遮挡标签与交互聚焦**：
   - 花瓣内部默认不再堆叠文字（避免低分时挤在圆心）；在 `1.16 * R` 外圈根据象限自动左/中/右对齐排布「能力名 + 等宽分数徽章」（大尺寸海报模式下，对 `≥ 5.0` 的花瓣可在 `0.68` 半径处精致展示半透明内嵌分值，对 `< 5.0` 的花瓣自动隐藏或外移）。
   - 点击或悬停任一扇区时，该花瓣平滑高亮，浮动或侧边信息条即时展示该能力定义、当前分值对应的理想锚点以及用户的评估随笔。

---

## 5. 本地数据结构与旧版备份 100% 兼容协议

### 5.1 核心存储表（IndexedDB `UltimateWheelDB`）

```typescript
/** 评估记录 */
export interface AssessmentRecord {
  id: string;
  createdAt: string; // ISO-8601 时间戳
  type: 'deep' | 'quick';
  scores: Record<string, number>; // abilityId -> 0..10 (0.5 步长)
  notes: Record<string, string>; // abilityId -> 随笔文本
  overallNote?: string;
  aiAnalysisContent?: string; // AI 完整 Markdown 报告
  aiAnalysisGeneratedAt?: string;
  aiAnalysisSummary?: string; // 摘要段落
  aiVerdict?: string; // ≤35字专属球员判词（可手动编辑，供分享卡使用）
  microFocusIds?: string[]; // 本次评估后锁定的 1~3 项微焦点能力 ID
}

/** 个人目标锚点设定 */
export interface GoalSettingRecord {
  abilityId: string;
  scoreDescriptions: {
    3?: string;
    5?: string;
    7?: string;
    10?: string;
  };
}

/** 本地玩家名片（全部字段可选，纯本地保存） */
export interface PlayerProfile {
  nickname: string;
  jerseyNumber: string; // 如 "25"
  role: 'Handler' | 'Cutter' | 'Hybrid' | '';
  teamName: string;
  avatarDataUrl?: string; // 压缩裁切后的本地正方形头像 Base64
}

/** 雷达图配色主题 */
export interface RadarThemeConfig {
  id: string;
  name: string;
  nameEn?: string;
  isCustom: boolean;
  isDefault?: boolean;
  athleticismColor: string; // Hex "#RRGGBB"
  awarenessColor: string;
  techniqueColor: string;
  mindColor: string;
}
```

### 5.2 旧版 Flutter `version: 1` 备份 JSON 无损导入规范

旧版 `BackupService` 导出的 JSON 结构具有以下特征，新版导入器必须**自动识别并无损转换**：
- `data.version === 1`：
  - `assessments[i].type` 为整数索引（`0` → `'deep'`，`1` → `'quick'`）；
  - `assessments[i].scores` 可能缺失部分键（需用 `0` 补齐 12 项并钳制在 `[0, 10]` 的 `0.5` 倍数）；
  - `goalSettings[i].scoreDescriptions` 的键为字符串 `"3" | "5" | "7" | "10"`；
  - 若 `aiAnalysisSummary` 存在但无 `aiVerdict`，自动截取摘要首句（`≤35` 字）作为初始判词。
- 新版导出统一升级为 `version: 2`（包含 `assessments`、`goalSettings`、`aiReports`、`customThemes`、`playerProfile`、`activeMicroFocusIds`、`preferences`）。

---

## 6. 五大页面模块与交互规格

### 6.1 响应式导航壳层 (`AppShell`)
- **桌面与平板横屏 (`>= 1024px`)**：左侧固定极简工作室侧栏（品牌标志 + `轮子主页 / 互动评估 / 时光回溯 / 球员卡工坊 / 目标与设置` + 昼夜主题与中英快捷切换），右侧主舞台最大宽度 `1240px`，留白充裕。
- **手机竖屏 (`< 1024px`)**：顶部轻量状态标题栏 + 底部悬浮胶囊导航栏（4 主入口：`主页 / 评估 / 历史 / 设置`，分享工坊在主页与结果页一键直达）。

### 6.2 模块一：理念导览与《Off-Beat》原文指南 (`/welcome` & `/guide`)
- 首次访问（无历史数据且未完成导览）展示 4 幕静谧的文字+几何微动效导览卡片，右上角可随时「跳过」，底部主按钮直达第一次评估，副链接直达《Off-Beat Ultimate-02》完整使用指南（保留原文全部章节与人文语感，使用 `--font-editorial` 舒适排版）。

### 6.3 模块二：仪表盘主页 (`/`)
- **空状态**：展示呼吸微动的十二边形空轮轮廓与温和邀请文案「花 15 分钟，与理想中的自己进行第一次对话」，一键进入评估台。
- **有数据态（非对称 Bento 布局）**：
  - **主图腾区**：大尺寸交互式 `<UltimateWheelChart />` + 顶部快捷主题切换胶囊 + 右上角「生成球员卡」入口；点击任一花瓣在下方信息带展示该项得分、锚点与随笔。
  - **核心指标三联卡**：`总均分 (x.x / 10)`、`圆融度 (xx%)`、`总分 (xxx.x / 120)`，附带较上一次评估的温和变化趋势角标。
  - **本周期微焦点 (`Micro-Focus`)**：展示用户锁定的 `1~3` 项重点提升能力及其目标 10 分理想态（支持直接在主页更换或勾选微焦点）。
  - **四维能力舱**：按 `身体 ATH · 意识 AWR · 技术 TEC · 心灵 MNT` 分组展示细项刻度条。
  - **AI 教练复盘区**：展示专属一句判词 + 可展开的完整流式教练报告 + 一键采纳推荐微焦点。
  - **深度校准温和提醒**：当距离上次 `'deep'` 评估已累计 `>= 5` 次日常快评或超过 `90` 天时，顶部浮现可关闭的温和卡片，邀请开启分幕深度复盘。

### 6.4 模块三：「实时生长之轮」互动评估台 (`/assess`)
- **两种节奏合一**：
  - 默认进入**「流式同屏模式」**：桌面端左侧常驻实时生长的飞盘之轮、右侧四维分组评分；手机端顶部吸顶实时联动的精巧飞盘之轮（支持点击展开大图）+ 四维快速跳转锚点。
  - 顶部提供**「切换沉浸分幕模式（1/4 → 4/4）」**开关（首次无历史评估的用户默认推荐分幕模式，也可一键切回单页流式模式），满足“20 分钟正念仪式”与“2 分钟日常更新”两种心境。
- **单条能力评分行交互**：
  - **双层滑轨**：底层展示上一次评估分数的 **Ghost 虚影圆点**，表层为支持 `0.5` 步长拖拽与点击微调（`-0.5 / +0.5` 步进微按钮，极大提升手机端精准度！）的彩色滑轨；右侧等宽数字实时显示当前分值与较上次差值（`+0.5` / `-0.5` / `=`）。
  - **动态理想锚点浮现**：当某项处于活跃状态时，滑轨下方温和展示当前分值区间对应的个人目标标准（`<4` 显示 3 分标准，`4~6` 显示 5 分标准，`6.5~8.5` 显示 7 分标准，`>=9` 显示 10 分标准；旁边可点开查看全部 4 档标准）。
  - **轻量随笔抽屉**：点击右侧「✎ 随笔」图标平滑展开文本框（「我还欠缺什么？与理想态的具体差距在哪里？」），写了内容后图标点亮标记；页面底部附带一段可选的「本次整体感受」。
- **保存闭环**：若开启分幕模式或全部写有随笔，记为 `'deep'`，否则记为 `'quick'`；保存后平滑过渡至**评估完成仪式视图**（展示新旧轮变化摘要、触发 AI 教练分析、勾选微焦点或一键打开球员卡分享工坊）。

### 6.5 模块四：时光回溯 (`/history`)
顶部采用干净的三段式切换器（`时间轴 / 双轮叠影对比 / 趋势演进`）：
1. **时间轴**：按时间倒序展示历次评估卡片（含迷你十二边形缩略轮、总均分、圆融度、一句判词/随笔摘录），支持查看详情、进入分享工坊或删除单条记录。
2. **双轮叠影对比**：自由任选两条评估记录（默认「最新」对比「上一次」）；同盘叠加绘制**历史灰阶虚线轮廓轮 + 最新彩色阶梯轮**，直观呈现哪些花瓣向外生长、哪些向内收缩；下方并列展示「进步显著 Top 3」与「值得留意 Top 3」及全部 12 项明细差值表，并支持一键生成「时光叠影成长卡」。
3. **趋势演进**：支持时间跨度筛选（`近1月 / 近3月 / 近1年 / 全部`）× 指标维度切换（`总均分 0-10`、`圆融度 0-100%`、`四大维度对比 0-10`、`自选任意多项子能力 0-10`），下方附最高、最低、均值与区间净变化统计。

### 6.6 模块五：「飞盘选手能力卡」分享工坊 (`/share`)
- **左侧/下方配置面板**：
  - **本地玩家名片快捷编辑**：昵称、背号（如 `25`）、场上角色（`Handler / Cutter / Hybrid`）、队名、本地上传头像（自动居中正方形裁切压缩）。
  - **卡片参数控制**：3 套模板切换、雷达配色主题临时预览切换、分制切换（`0-99 竞技分` vs `0-10 经典分`）、可手动润色的「一句判词（`≤35` 字）」。
- **右侧/上方实时预览与高精导出**：
  - 使用独立确定性 `Canvas 2D`（`1080 × 1440`，`3:4` 黄金社交竖版比例）实时绘制，支持一键**下载高清 PNG** 或调用浏览器 **Web Share API** 系统分享：
  - **模板 1 · 暗夜竞技球员卡 (`Obsidian Pro`)**：深海黑曜渐变 + 右上角精密六边形/飞盘微网格肌理；左上圆形金属细框头像 + 玩家昵称/队名/位置徽章，右上超醒目竞技大字（可选主显 `OVR 86` 或 `#25` 背号 + 副显 `OVR`）；中央带微光外沿的正十二边形 10 阶梯形飞盘之轮（高分花瓣内嵌精致评分，外圈排布 12 项能力名）；下方四栏硬朗数据舱 `ATH | AWR | TEC | MNT`；数据舱下方衔接一句文楷排版金句判词；底部 `Ultimate Wheel · 与理想中的自己对话` 品牌印记与日期戳。
  - **模板 2 · 纸本典藏画报卡 (`Editorial Paper`)**：宣纸米白底色 + 杂志级留白排版 + 细线边框 + 十二边形彩色阶梯轮 + 圆融度与四维列表 + 手写感判词签注。
  - **模板 3 · 时光叠影成长卡 (`Growth Overlay`)**：专为两次评估对比设计，展示前后日期跨度、双轮叠影对比图、总评/圆融度净变化与进步最大的三项高光能力。

### 6.7 模块六：目标锚点设定与系统设置 (`/goals` & `/settings`)
- **个人 10 分定义器 (`/goals`)**：按四大维度分栏，可流畅编辑全部 12 项能力在 `10分（理想巅峰）/ 7分 / 5分 / 3分` 的个人定义，支持单项重置与全局恢复默认。
- **AI 教练服务设置**：
  - 服务商预设列表：**智谱 GLM（内置免费通道，依赖 `VITE_GLM_FREE_KEY`）**、硅基流动（SiliconFlow）、DeepSeek、Kimi（Moonshot）、智谱 GLM（自有 Key）、阿里云百炼、OpenAI、Google Gemini（OpenAI 兼容接口）。
  - 支持自定义 API Key（仅存本地 IndexedDB）、Model 名称、Base URL、Endpoint Path、Temperature（`0.0 ~ 1.5`）、Max Tokens 及自定义教练 System Prompt（含一键恢复默认）。
  - **结构化教练输出协议**：默认教练 Prompt 引导模型以温和、不评判的资深极限飞盘教练兼运动心理学家口吻输出：首行固定格式 `> 【判词】：<35字以内凝练金句>`，随后为 `## 总体洞察`、`## 分项对话`、`## 微焦点行动建议`，并在末尾附带建议锁定的 `1~3` 项能力名；前端流式渲染时自动解析判词写入 `aiVerdict`，无需强迫 JSON 破坏流式阅读体验，解析不到时优雅回退截取首句。
- **外观、语言与数据安全**：
  - 浅色 / 深色 / 跟随系统；十二边形阶梯花瓣 / 经典连线多边形；13 套预设主题 + 自定义四维配色创建器；
  - 中文 (`zh`) / 英文 (`en`) 完整双语界面切换；
  - **备份与恢复**：导出 `version: 2` JSON 文件；导入自动兼容旧版 Flutter `version: 1` 与新版 `version: 2` JSON；清空本地数据二次确认保护。

---

## 7. 质量门禁与完成标准

1. `npm run typecheck`（`tsc --noEmit` 严格模式）零错误；
2. `npm run lint`（ESLint）零错误；
3. `npm run test`（Vitest 单元测试套件）全部通过，且跳过（skipped/todo）数为 `0`；
4. `npm run build`（Vite 生产构建 + PWA 资源清单生成）成功产出静态资源至 `dist/`，且源码树无任何硬编码明文 API Key、无根目录残留临时文件；
5. 旧版 Flutter 代码完整保留于 `legacy-flutter-v1` 分支，`git diff legacy-flutter-v1` 随时可查证旧版资产毫发无损。
