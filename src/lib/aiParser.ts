import type { AbilityId, ParsedAiCoachOutput } from '../types/domain';
import { ABILITIES } from '../constants/abilities';

/**
 * 从文本中清理并提取不超过 35 字的一句专属球员判词
 * 具备前缀模式识别、外层引号剥离与优雅降级截断能力
 */
export function extractVerdictFromText(text: string): string {
  if (!text || typeof text !== 'string') {
    return '';
  }

  const trimmed = text.trim();
  if (!trimmed) {
    return '';
  }

  let extracted = '';

  // 1. 匹配标准判词指令输出行，例如：`> 【判词】：...` 或 `【判词】：...` 或 `判词：...` 或 `# 判词`
  const explicitMatch = trimmed.match(
    /(?:^|\n)\s*(?:>|#*)\s*(?:【判词】|判词|金句|专属判词)[：:]\s*([^\n\r]+)/,
  );

  if (explicitMatch && explicitMatch[1]) {
    extracted = explicitMatch[1].trim();
  }

  // 2. 若未匹配到固定前缀，尝试从第一段有效正文文本中寻找首个完整句子
  if (!extracted) {
    // 忽略开头的纯标题行（如 `# 总体洞察` 或 `# 飞盘之轮复盘`）以及引用空行
    const lines = trimmed.split(/[\r\n]+/);
    let targetLine = '';
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (
        !trimmedLine ||
        trimmedLine.startsWith('#') ||
        trimmedLine.startsWith('>')
      ) {
        continue;
      }
      const cleanLine = trimmedLine.replace(/^[*_\s-]+/, '').trim();
      if (cleanLine.length > 0) {
        targetLine = cleanLine;
        break;
      }
    }

    if (targetLine) {
      const sentenceMatch = targetLine.match(/^[^。！？!?\n\r]+[。！？!?]?/);
      extracted = (sentenceMatch ? sentenceMatch[0] : targetLine).trim();
    }
  }

  // 3. 剥离首尾各种成对或不成对的引号、书名号与装饰符
  extracted = extracted.replace(
    /^["'“”「」『』《》【】\s`*]+|["'“”「」『』《》【】\s`*]+$/g,
    '',
  ).trim();

  // 4. 严格钳制在 35 字以内
  if (extracted.length > 35) {
    return extracted.slice(0, 35);
  }

  return extracted;
}

/**
 * 从 Markdown 中提取总体洞察摘要段落
 */
function extractSummaryFromMarkdown(markdown: string): string {
  if (!markdown) {
    return '';
  }

  // 1. 优先提取 `## 总体洞察` 下方的第一个内容段落
  const sectionMatch = markdown.match(
    /##\s*(?:📊\s*)?总体洞察[\s\S]*?\n\n*([^\n#]+)/,
  );
  if (sectionMatch && sectionMatch[1]) {
    const rawPara = sectionMatch[1].trim().replace(/^[-*>\s]+/, '').trim();
    if (rawPara.length > 0) {
      return rawPara;
    }
  }

  // 2. 降级：提取除去判词行之外的第一个非标题正文行
  const lines = markdown.split(/[\r\n]+/);
  for (const line of lines) {
    const clean = line.trim();
    if (
      clean.length > 0 &&
      !clean.startsWith('#') &&
      !clean.startsWith('>') &&
      !clean.includes('判词')
    ) {
      return clean.replace(/^[-*•\s]+/, '').trim();
    }
  }

  return '';
}

/**
 * 识别文本中提到的 1~3 项推荐微焦点能力 ID
 */
function extractMicroFocusIdsFromMarkdown(markdown: string): AbilityId[] {
  if (!markdown) {
    return [];
  }

  // 1. 优先在 `## 微焦点` 或 `## 微焦点行动建议` 或 `## 下一步行动` 章节内检索
  let searchScope = markdown;
  const sectionMatch = markdown.match(
    /##\s*(?:💡\s*)?(?:微焦点[^\n]*|下一步行动[^\n]*)[\s\S]*/,
  );
  if (sectionMatch && sectionMatch[0]) {
    searchScope = sectionMatch[0];
  }

  const identified: AbilityId[] = [];

  for (const ability of ABILITIES) {
    // 匹配中文全名、英文名、或 ID
    const zhName = ability.nameZh;
    // 特殊处理 "接盘/读盘" -> 匹配 "接盘" 或 "读盘"
    const zhVariants = zhName.includes('/') ? zhName.split('/') : [zhName];

    let matched = false;
    for (const variant of zhVariants) {
      if (searchScope.includes(variant)) {
        matched = true;
        break;
      }
    }

    if (!matched && searchScope.toLowerCase().includes(ability.id)) {
      matched = true;
    }
    if (!matched && searchScope.toLowerCase().includes(ability.nameEn.toLowerCase())) {
      matched = true;
    }

    if (matched && !identified.includes(ability.id)) {
      identified.push(ability.id);
      if (identified.length >= 3) {
        break;
      }
    }
  }

  return identified;
}

/**
 * 解析 AI 流式或完整输出的 Markdown 文本为结构化教练结果
 */
export function parseAiCoachOutput(markdown: string): ParsedAiCoachOutput {
  const verdict = extractVerdictFromText(markdown);
  const summary = extractSummaryFromMarkdown(markdown);
  const suggestedMicroFocusIds = extractMicroFocusIdsFromMarkdown(markdown);

  return {
    verdict,
    summary,
    suggestedMicroFocusIds,
    markdown,
  };
}
