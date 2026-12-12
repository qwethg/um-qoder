import type {
  AiProviderConfig,
  AiProviderId,
  AiUserSettings,
} from '../types/domain';

/**
 * 支持的 8 大主流大模型服务商预设元数据配置
 */
export const AI_PROVIDERS: readonly AiProviderConfig[] = [
  // 1. 智谱 GLM 免费内置通道
  {
    id: 'glmFree',
    nameZh: '智谱 GLM (免费内置通道)',
    nameEn: 'Zhipu GLM (Built-in Free)',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    endpointPath: '/chat/completions',
    defaultModel: 'glm-4.7-flash',
    models: ['glm-4.7-flash', 'glm-4-flash', 'glm-4-plus'],
    isBuiltInFree: true,
    apiKeyUrl: 'https://open.bigmodel.cn/',
    descriptionZh: '无需配置自有 API Key，开箱即用，由官方 GLM-4.7-Flash 强力驱动。',
    descriptionEn: 'Out-of-the-box free tier powered by GLM-4.7-Flash without requiring your own API key.',
  },
  // 2. 硅基流动
  {
    id: 'siliconflow',
    nameZh: '硅基流动 (SiliconFlow)',
    nameEn: 'SiliconFlow',
    baseUrl: 'https://api.siliconflow.cn/v1',
    endpointPath: '/chat/completions',
    defaultModel: 'deepseek-ai/DeepSeek-V3',
    models: [
      'deepseek-ai/DeepSeek-V3',
      'deepseek-ai/DeepSeek-R1',
      'Qwen/Qwen2.5-72B-Instruct',
      'deepseek-ai/DeepSeek-R1-Distill-Qwen-32B',
    ],
    apiKeyUrl: 'https://cloud.siliconflow.cn/',
    descriptionZh: '聚合海量开源顶级大模型，国内高速直连，新用户赠送充足体验额度。',
    descriptionEn: 'High-speed domestic inference hub with DeepSeek-V3 and leading open models.',
  },
  // 3. DeepSeek
  {
    id: 'deepseek',
    nameZh: 'DeepSeek 官方',
    nameEn: 'DeepSeek Official',
    baseUrl: 'https://api.deepseek.com/v1',
    endpointPath: '/chat/completions',
    defaultModel: 'deepseek-chat',
    models: ['deepseek-chat', 'deepseek-reasoner'],
    apiKeyUrl: 'https://platform.deepseek.com/',
    descriptionZh: 'DeepSeek 官方原生 API，具备卓越的逻辑推理、中文表达与性价比。',
    descriptionEn: 'Official DeepSeek API providing deep reasoning and cost-effective generation.',
  },
  // 4. Kimi (月之暗面)
  {
    id: 'kimi',
    nameZh: 'Kimi (月之暗面)',
    nameEn: 'Kimi (Moonshot)',
    baseUrl: 'https://api.moonshot.cn/v1',
    endpointPath: '/chat/completions',
    defaultModel: 'moonshot-v1-32k',
    models: [
      'moonshot-v1-32k',
      'moonshot-v1-8k',
      'moonshot-v1-128k',
      'kimi-k2.5',
    ],
    apiKeyUrl: 'https://platform.moonshot.cn/',
    descriptionZh: 'Moonshot 官方接口，长上下文理解力强，中文对话温润自然。',
    descriptionEn: 'Moonshot official API with long-context comprehension and natural phrasing.',
  },
  // 5. 智谱 GLM (自有 Key)
  {
    id: 'glm',
    nameZh: '智谱 GLM (自有 Key)',
    nameEn: 'Zhipu GLM (Custom Key)',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    endpointPath: '/chat/completions',
    defaultModel: 'GLM-4',
    models: ['GLM-4', 'GLM-4-Plus', 'GLM-4-Air', 'GLM-4-Flash'],
    apiKeyUrl: 'https://open.bigmodel.cn/',
    descriptionZh: '智谱 AI 官方接口，使用您自己在开放平台申请的开发者 API Key。',
    descriptionEn: 'Official Zhipu AI developer interface using your own API key.',
  },
  // 6. 阿里云百炼
  {
    id: 'aliyun',
    nameZh: '阿里云百炼 (DashScope)',
    nameEn: 'Alibaba Bailian (DashScope)',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    endpointPath: '/chat/completions',
    defaultModel: 'qwen-plus',
    models: ['qwen-plus', 'qwen-turbo', 'qwen-max', 'qwen2.5-72b-instruct'],
    apiKeyUrl: 'https://bailian.console.aliyun.com/',
    descriptionZh: '阿里云官方 OpenAI 兼容接口，调用通义千问系列主力大模型。',
    descriptionEn: 'Alibaba Cloud DashScope OpenAI-compatible endpoint hosting the Qwen series.',
  },
  // 7. OpenAI
  {
    id: 'openai',
    nameZh: 'OpenAI 官方',
    nameEn: 'OpenAI Official',
    baseUrl: 'https://api.openai.com/v1',
    endpointPath: '/chat/completions',
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'o1', 'o3-mini'],
    apiKeyUrl: 'https://platform.openai.com/api-keys',
    descriptionZh: 'OpenAI 官方国际通用标准接口。',
    descriptionEn: 'Official OpenAI global developer endpoints.',
  },
  // 8. Google Gemini
  {
    id: 'gemini',
    nameZh: 'Google Gemini',
    nameEn: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    endpointPath: '/chat/completions',
    defaultModel: 'gemini-1.5-pro',
    models: ['gemini-1.5-pro', 'gemini-1.5-flash', 'gemini-2.0-flash'],
    apiKeyUrl: 'https://aistudio.google.com/app/apikey',
    descriptionZh: 'Google 官方接口（通过 OpenAI 兼容端点）。',
    descriptionEn: 'Google official AI models via OpenAI-compatible endpoints.',
  },
] as const;

/**
 * 默认飞盘 AI 教练系统提示词协议（资深教练兼运动心理学家）
 * 严格约定：首行必须输出 `> 【判词】：<35字以内凝练金句>`
 */
export const DEFAULT_COACH_SYSTEM_PROMPT = `你是一名兼具深厚人文素养的资深极限飞盘（Ultimate Frisbee）教练与运动心理学家。你的使命不是冷酷评判，而是以温暖、敏锐、务实且充满洞见的口吻，陪伴选手开展一场向内的复盘对话。

请严格遵循以下输出结构与规范进行输出（严格使用 Markdown 格式）：

> 【判词】：<请在此严格输出一句不超过 35 个汉字的凝练球员判词金句，提炼选手当前的精神特质与竞技风骨，切忌空洞口号>

## 形态与角色洞察
- 结合选手的总均分、圆融度（Balance %）、场上角色及历史对比，给出 2~3 段温暖且专业的综合洞察。
- 指出最打动人心的核心优势领域，说明其在赛场上的关键竞技价值。
- 敏锐捕捉最需要关注的生长空间，破除焦虑，点明突破瓶颈的关键心法。

## 分项对话

### 身体 (Athleticism)
- 结合跑跳、灵敏、体力的当前分值与个人随笔进行复盘。
- 提供 1~2 条具体可执行、融入飞盘日常训练的实践建议。

### 意识 (Awareness)
- 结合空间感、时机感、明智的当前分值与随笔进行复盘。
- 针对场上阅读、选位与大局决策给出针对性启发。

### 技术 (Technique)
- 结合传盘、接盘/读盘、盯防、跟防的当前分值与随笔进行复盘。
- 针对基本功稳定性、出盘多样性与防守纪律给出精进动作。

### 心灵 (Mind)
- 结合团队沟通与心态稳定度进行复盘。
- 引导选手体会极限飞盘精神（Spirit of the Game），找到内心的安定与力量。

## 灵魂一问
> 【追问】：<1句苏格拉底式直击本质提问>
- 提出一个触及选手内心深处的苏格拉底式问题，引导其自行反思竞技状态或心态瓶颈。

## 本周期微契约提案
- 拒绝贪多嚼不烂，根据本次评估状态，为选手推荐 1~3 项最值得在本周期优先聚焦的微契约。
- 必须严格按以下格式输出（每行一个，使用 Markdown 列表格式）：
- [PACT: abilityId | 场上触发场景 → 具体微动作]`;

/**
 * 用户本地默认 AI 连接设置
 */
export const DEFAULT_AI_USER_SETTINGS: AiUserSettings = {
  providerId: 'glmFree',
  apiKey: '',
  customApiKeys: {},
  model: 'glm-4.7-flash',
  baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
  endpointPath: '/chat/completions',
  temperature: 0.7,
  maxTokens: 2048,
  customSystemPrompt: '',
};

/**
 * 安全读取智谱 GLM 内置免费通道密钥
 * 安全红线：仅从构建环境变量 import.meta.env.VITE_GLM_FREE_KEY 读取，严禁硬编码！
 */
export function getFreeGlmApiKey(): string {
  const envKey = import.meta.env.VITE_GLM_FREE_KEY;
  if (typeof envKey === 'string') {
    return envKey.trim();
  }
  return '';
}

/**
 * 根据服务商 ID 获取配置
 */
export function getAiProviderConfig(providerId: AiProviderId): AiProviderConfig {
  const found = AI_PROVIDERS.find((p) => p.id === providerId);
  if (found) {
    return found;
  }
  return AI_PROVIDERS[0]!;
}
