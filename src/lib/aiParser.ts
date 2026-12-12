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
function extractSocraticQuestionFromMarkdown(markdown: string): string | undefined {
  if (!markdown) return undefined;
  
  // Try exact > 【追问】：...
  const explicitMatch = markdown.match(/(?:^|\n)\s*>\s*【追问】[：:]\s*([^\n]+)/);
  if (explicitMatch && explicitMatch[1]) {
    return explicitMatch[1].trim();
  }

  // Fallback to first question sentence under ## 灵魂一问
  const sectionMatch = markdown.match(/##\s*灵魂一问[\s\S]*?(?=\n##|$)/);
  if (sectionMatch && sectionMatch[0]) {
    const lines = sectionMatch[0].split('\n');
    for (const line of lines) {
      if (line.includes('灵魂一问')) continue;
      const clean = line.replace(/^[-*>\s]+/, '').trim();
      if (!clean) continue;
      const qMatch = clean.match(/[^。！？!?]+[！？!?]/);
      if (qMatch) {
        return qMatch[0].trim();
      }
    }
  }

  return undefined;
}

function resolveAbilityId(rawName: string): AbilityId | null {
  const normalized = rawName.toLowerCase().trim();
  for (const ability of ABILITIES) {
    if (normalized === ability.id.toLowerCase()) return ability.id;
    if (normalized === ability.nameEn.toLowerCase()) return ability.id;
    if (ability.nameZh.includes(normalized) || normalized.includes(ability.nameZh)) return ability.id;
    const variants = ability.nameZh.includes('/') ? ability.nameZh.split('/') : [ability.nameZh];
    for (const v of variants) {
      if (normalized.includes(v)) return ability.id;
    }
    // Handle old/new variants mapping
    if (ability.id === 'spatial_awareness' && normalized.includes('空间感')) return ability.id;
    if (ability.id === 'catching' && (normalized.includes('接盘') || normalized.includes('读盘'))) return ability.id;
    if (ability.id === 'teamwork' && normalized.includes('团队')) return ability.id;
    if (ability.id === 'mentality' && normalized.includes('心态')) return ability.id;
  }
  return null;
}

function extractMicroPactsFromMarkdown(markdown: string): { suggestedMicroPacts: Array<{ abilityId: AbilityId; cueAndAction: string }>, suggestedMicroFocusIds: AbilityId[] } {
  if (!markdown) return { suggestedMicroPacts: [], suggestedMicroFocusIds: [] };

  const suggestedMicroPacts: Array<{ abilityId: AbilityId; cueAndAction: string }> = [];
  const suggestedMicroFocusIds: AbilityId[] = [];

  // Priority 1: Parse [PACT: <id_or_zh_or_en_name> | <cueAndAction>]
  const regex = /\[PACT:\s*([^|\]]+)\s*\|\s*([^\]]+)\]/g;
  let match;
  while ((match = regex.exec(markdown)) !== null) {
    if (suggestedMicroPacts.length >= 3) break;
    if (!match[1] || !match[2]) continue;
    const rawName = match[1].trim();
    const cueAndAction = match[2].trim();
    const abilityId = resolveAbilityId(rawName);
    
    if (abilityId && !suggestedMicroFocusIds.includes(abilityId)) {
      suggestedMicroPacts.push({
        abilityId,
        cueAndAction,
      });
      suggestedMicroFocusIds.push(abilityId);
    }
  }

  if (suggestedMicroPacts.length > 0) {
    return { suggestedMicroPacts, suggestedMicroFocusIds };
  }

  // Priority 2: Fallback search within ## 本周期微契约 or ## 微焦点
  let searchScope = markdown;
  const sectionMatch = markdown.match(/##\s*(?:💡\s*)?(?:微焦点|本周期微契约|下一步行动)[^\n]*([\s\S]*?)(?=\n##|$)/);
  if (sectionMatch && sectionMatch[1]) {
    searchScope = sectionMatch[1];
  }

  const matches: { abilityId: AbilityId, index: number }[] = [];
  
  // Ignore negated clauses like 无需/不必/已经很出色 preceding an ability
  const ignorePatterns = ['无需', '不必', '已经很出色', '不需要', '不用'];
  
  for (const ability of ABILITIES) {
    const zhVariants = ability.nameZh.includes('/') ? ability.nameZh.split('/') : [ability.nameZh];
    const oldVariants: string[] = [];
    if (ability.id === 'spatial_awareness') oldVariants.push('空间感');
    if (ability.id === 'catching') oldVariants.push('接盘', '读盘');
    if (ability.id === 'teamwork') oldVariants.push('团队');
    if (ability.id === 'mentality') oldVariants.push('心态');
    
    const searchTerms = [
      ability.id,
      ability.nameEn.toLowerCase(),
      ...zhVariants,
      ...oldVariants
    ];

    let minIndex = -1;
    for (const term of searchTerms) {
      let idx = searchScope.toLowerCase().indexOf(term.toLowerCase());
      while (idx !== -1) {
        // Find the boundary of the current line/clause
        const lineStart = Math.max(0, searchScope.lastIndexOf('\n', idx));
        const lineEnd = searchScope.indexOf('\n', idx);
        const actualLineEnd = lineEnd === -1 ? searchScope.length : lineEnd;
        const lineContext = searchScope.substring(lineStart, actualLineEnd).toLowerCase();
        
        const hasNegation = ignorePatterns.some(p => lineContext.includes(p));
        if (!hasNegation) {
          if (minIndex === -1 || idx < minIndex) {
            minIndex = idx;
          }
          break;
        }
        idx = searchScope.toLowerCase().indexOf(term.toLowerCase(), idx + term.length);
      }
    }

    if (minIndex !== -1) {
      matches.push({ abilityId: ability.id, index: minIndex });
    }
  }

  matches.sort((a, b) => a.index - b.index);

  for (const m of matches) {
    if (suggestedMicroFocusIds.length >= 3) break;
    if (!suggestedMicroFocusIds.includes(m.abilityId)) {
      suggestedMicroFocusIds.push(m.abilityId);
    }
  }

  return { suggestedMicroPacts: [], suggestedMicroFocusIds };
}

export function parseAiCoachOutput(markdown: string): ParsedAiCoachOutput {
  const verdict = extractVerdictFromText(markdown);
  const summary = extractSummaryFromMarkdown(markdown);
  const socraticQuestion = extractSocraticQuestionFromMarkdown(markdown);
  const { suggestedMicroPacts, suggestedMicroFocusIds } = extractMicroPactsFromMarkdown(markdown);

  return {
    verdict,
    summary,
    socraticQuestion: socraticQuestion ?? '',
    suggestedMicroPacts,
    suggestedMicroFocusIds,
    markdown,
  };
}
