# Ultimate Wheel · 飞盘之轮 v2（现代 Web 重制版）

> **与理想中的自己对话，而非与他人赛跑。**  
> 极限飞盘（Ultimate Frisbee）个人能力自省评估、正十二边形梯形雷达图与「飞盘选手能力卡」成长追踪工作台。

---

## 🥏 1. 产品哲学与重制初衷

**Ultimate Wheel（飞盘之轮）** 诞生于对极限飞盘运动与个人心智成长的深度沉淀，精神内核源自古典心理学工具 *The Wheel of Life* 与作者手记《Off-Beat Ultimate-02 Ultimate Wheel》：

- **向内（评估仪式）**：`0 ~ 10` 分（`0.5` 步长）衡量的不是外部胜负排名，而是**当下状态相对于心中可预见的未来最佳状态（10 分）的满意度**。核心追求是看见短板、走向圆融（均衡），底色温和、克制、自省——*“认识自己、理解自己、放过自己，顺其自然”*。
- **向外（专属图腾）**：当阶段复盘分享至球队群或社交媒体时，一键生成媲美职业体育球星卡与独立杂志画报的**「飞盘选手能力卡（Ultimate Player Card）」**。

### v2 重制解决的六大核心飞跃
1. **纯矢量正十二边形 10 阶梯形雷达图**：修正旧版“圆弧花瓣与粗暴偏色”问题，实现严格咬合十二边形切面的**等腰梯形分段色阶 + OKLCH 感知均匀色彩插值**。
2. **「昼省 · 夜芒」编辑级设计系统**：告别模板化组件与泛滥毛玻璃，打造兼具纸本触感（昼 · 宣纸编辑态）与暗夜实验室质感（夜 · 黑曜实验室）的视觉基底。
3. **三层混排字体工程**：现代无衬线 UI 骨架（Plus Jakarta Sans）+ 竞技等宽数字（JetBrains Mono `tabular-nums`）+ 霞鹜文楷人文点睛（LXGWWenKaiGBLite）。
4. **实时生长之轮同屏评估台**：支持流式同屏单页与 4 幕沉浸分幕双节奏，提供上次评估 Ghost 虚影圆点对比、`0.5` 步长滑动与 `±0.5` 步进微调、`3/5/7/10` 动态理想锚点与轻量随笔。
5. **全新 3 款超清「飞盘选手能力卡」海报工坊**：`1080×1440` 确定性高分屏渲染（暗夜竞技球员卡、纸本典藏画报卡、时光叠影成长卡），支持纯本地头像正方形裁切、`0-99` 竞技分与 `0-10` 经典分自由切换。
6. **圆融度（Balance %）与 AI 金句 / 微焦点闭环**：基于标准差科学量化轮子均衡度；AI 教练提炼 `≤35` 字专属球员判词，一键锁定 `1~3` 项本周期微焦点；100% 无损兼容旧版 Flutter v1 备份数据。

---

## ✨ 2. 核心架构与功能矩阵

### 2.1 4 大维度 × 12 项核心飞盘能力（固定顺时针排布）
- **身体 Athleticism (ATH)**：跑跳（Running & Jumping）、灵敏（Agility）、体力（Endurance）
- **意识 Awareness (AWR)**：空间感（Spatial Awareness）、时机感（Timing）、明智（Game IQ）
- **技术 Technique (TEC)**：传盘（Throwing）、接盘/读盘（Catching & Reading）、盯防（Marking）、跟防（Defending）
- **心灵 Mind (MNT)**：团队（Teamwork）、心态（Mentality）
*内置 48 条（3 / 5 / 7 / 10 分）经典场景化达成标准文案，支持玩家根据自身打法自由重定义。*

### 2.2 核心数学指标体系
- **总分 (`totalScore`)**：$\sum_{i=0}^{11} s_i \in [0, 120]$（保留 1 位小数）
- **总均分 (`averageScore`)**：$\mu = \frac{\text{totalScore}}{12} \in [0, 10]$
- **总评 (`OVR`)**：$\text{Math.round}(\mu \times 10) \in [0, 100]$
- **四大维度均分与评分**：十分制 $\mu_C \in [0, 10]$ 与竞技分 $\text{Rating}_C \in [0, 100]$
- **圆融度 (`balanceScore`)**：均衡指数 $\text{Balance} = \text{Math.round}\left(\text{clamp}\left(1 - \frac{\sigma}{3.5}, 0, 1\right) \times 100\right)$

### 2.3 隐私与数据安全（纯本地架构）
- **零后端、零数据上传**：基于 `Dexie.js`（IndexedDB）实现 100% 本地存储，所有评估记录、个人随笔、头像数据均保存在玩家设备中。
- **100% 兼容旧版备份**：内置无损导入器，自动识别旧版 Flutter `version: 1` 导出的 JSON 备份并平滑迁移至新版 `version: 2` 结构。

---

## 🛠️ 3. 现代技术栈

- **前端框架**：React 19, TypeScript 5.7 (Strict Mode)
- **工程构建**：Vite 6, Tailwind CSS v4, vite-plugin-pwa (PWA 离线运行)
- **动画与图标**：Framer Motion (`motion/react` 物理弹簧过渡), Lucide React (统一 `1.75px` 线性图标)
- **本地数据库**：Dexie.js (IndexedDB 仓储与响应式钩子)
- **图形与海报**：纯数学 SVG 正十二边形雷达图引擎 + 原生 `1080×1440` HTML5 Canvas 2D 导出管线
- **AI 引擎**：SSE 流式客户端（支持智谱 GLM、DeepSeek、SiliconFlow、OpenAI 等 8 大服务商，支持本地 SHA-256 指纹缓存与重试）
- **质量门禁**：Vitest 3 (单元测试套件), ESLint 9

---

## 🚀 4. 本地开发与构建指南

### 4.1 环境准备
- Node.js `>= 20.0.0`（推荐 Node 22 LTS）
- npm `>= 10.0.0`

### 4.2 常用开发指令
```bash
# 1. 进入前端工作目录
cd UW-qoder

# 2. 安装依赖（首次启动）
npm install

# 3. 启动本地开发服务器
npm run dev

# 4. 执行 TypeScript 类型严格检查
npm run typecheck

# 5. 执行 ESLint 代码规范扫描
npm run lint

# 6. 执行 Vitest 单元测试套件
npm run test

# 7. 生产环境打包与 PWA 资产构建
npm run build

# 8. 本地预览打包产物
npm run preview
```

---

## 🔐 5. AI 服务配置与环境变量说明

Ultimate Wheel 贯彻“零强制云端绑定”原则，玩家可按需配置 AI 教练服务：

1. **内置免费通道（智谱 GLM-4-Flash）**：
   - 本地开发可创建 `.env.local` 文件注入密钥：
     ```dotenv
     VITE_GLM_FREE_KEY=your_glm_free_api_key_here
     ```
   - 若未配置该环境变量，应用界面将优雅提示并引导玩家在设置页配置自有 Key，**源码中绝不包含任何硬编码明文密钥**。
2. **自定义第三方大模型（8 大服务商）**：
   - 支持在「目标与设置 → AI 服务」中自由填入 DeepSeek、SiliconFlow、Kimi、通义千问、OpenAI、Gemini 等 API Key 与模型名称，密钥仅保存在本地 IndexedDB 中，安全可控。

---

## 🌐 6. 多平台部署配置

生产目标访问域名为 **`https://um-wheel.off-beat.cn`**：

- **GitHub Pages**：已配置 `.github/workflows/deploy.yml` 自动化流水线，PR 及主分支合并时自动运行 `typecheck -> lint -> test -> build`，并自动挂载自定义域名 `cname: um-wheel.off-beat.cn` 发布至 gh-pages。
- **Vercel**：`vercel.json` 已配置 Vite 框架、`dist` 输出目录与 SPA 重写规则及安全 HTTP 头。
- **Netlify**：`netlify.toml` 已配置 Node 22 构建镜像、`dist` 发布路径及静态资产持久缓存策略。

---

## 📦 7. 历史版本归档说明

原 Flutter 原型代码（Commit `6ae49da`）已完整且永久封存于 **`legacy-flutter-v1`** 分支中：
```bash
# 查阅旧版 Flutter 代码基线
git checkout legacy-flutter-v1
```
新旧版本迭代清晰可溯，老用户历史备份 JSON 随时可在新版中无缝导入还原。

---

*“花 15 分钟，与理想中的自己进行一次对话。”*
