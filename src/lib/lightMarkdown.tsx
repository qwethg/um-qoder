import { Fragment, memo, useMemo, type ReactElement, type ReactNode } from 'react';

/**
 * 轻量零依赖 Markdown 块级抽象语法树节点定义
 * 全程输出纯 React 元素树，严禁使用 dangerouslySetInnerHTML，彻底杜绝 XSS 注入风险。
 */
export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'ul'; items: string[] }
  | { type: 'ol'; items: string[] }
  | { type: 'image'; alt: string; src: string }
  | { type: 'paragraph'; text: string };

/** 排版样式变体：AI 教练面板 vs 杂志级哲学长文指南 */
export type MarkdownVariant = 'coach' | 'guide';

/**
 * 严格 URL 协议白名单校验：仅允许 https://、http:// 与站内单斜杠相对路径 /...
 * 拒绝 javascript:、data:、vbscript:、// 协议相对路径及控制字符，防御 XSS 注入
 */
export function sanitizeMarkdownUrl(rawUrl: string): string | null {
  let cleaned = '';
  for (let i = 0; i < rawUrl.length; i += 1) {
    const code = rawUrl.charCodeAt(i);
    // 剥离 ASCII 控制字符（0x00..0x1f 与 0x7f）
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += rawUrl[i];
    }
  }
  const trimmed = cleaned.trim();
  if (!trimmed) {
    return null;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('https://') || lower.startsWith('http://')) {
    return trimmed;
  }
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }
  return null;
}

/** 行内语法联合正则：图片、链接、粗体、行内代码、斜体 */
const INLINE_TOKEN_RE =
  /!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+?)\*\*|`([^`]+?)`|\*([^*\n]+?)\*/g;

/**
 * 将单段纯文本解析为安全的行内 React 节点序列（所有普通文本均由 React 自动转义）
 */
function renderInlineNodes(
  text: string,
  variant: MarkdownVariant,
  keyPrefix: string,
): ReactNode[] {
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let tokenIdx = 0;
  INLINE_TOKEN_RE.lastIndex = 0;

  let match: RegExpExecArray | null = INLINE_TOKEN_RE.exec(text);
  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-i-${tokenIdx}`;
    tokenIdx += 1;

    if (match[1] !== undefined && match[2] !== undefined) {
      // 行内图片 ![alt](src)
      const safeSrc = sanitizeMarkdownUrl(match[2]);
      const alt = match[1];
      if (safeSrc) {
        nodes.push(
          <img
            key={key}
            src={safeSrc}
            alt={alt || 'Illustration'}
            loading="lazy"
            className="inline-block max-h-96 rounded-xl border border-[var(--border-subtle)] object-contain shadow-sm"
          />,
        );
      } else if (alt) {
        nodes.push(alt);
      }
    } else if (match[3] !== undefined && match[4] !== undefined) {
      // 行内链接 [label](url)
      const label = match[3];
      const safeHref = sanitizeMarkdownUrl(match[4]);
      if (safeHref) {
        const isExternal =
          safeHref.startsWith('https://') || safeHref.startsWith('http://');
        nodes.push(
          <a
            key={key}
            href={safeHref}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="underline decoration-[var(--brand-accent)]/60 underline-offset-2 text-[var(--brand-accent)] hover:opacity-85 transition-opacity"
          >
            {label}
          </a>,
        );
      } else {
        // 非法协议（如 javascript:）降级为纯文本展示，不生成 <a>
        nodes.push(label);
      }
    } else if (match[5] !== undefined) {
      // 粗体 **bold**
      nodes.push(
        <strong
          key={key}
          className={
            variant === 'guide'
              ? 'font-semibold text-[var(--text-primary)] font-sans'
              : 'font-semibold text-[var(--text-primary)]'
          }
        >
          {match[5]}
        </strong>,
      );
    } else if (match[6] !== undefined) {
      // 行内代码 `code`
      nodes.push(
        <code
          key={key}
          className="font-mono text-[0.88em] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-primary)]"
        >
          {match[6]}
        </code>,
      );
    } else if (match[7] !== undefined) {
      // 斜体 *italic*
      nodes.push(
        <em key={key} className="italic">
          {match[7]}
        </em>,
      );
    }

    lastIndex = match.index + match[0].length;
    match = INLINE_TOKEN_RE.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

const HEADING_RE = /^(#{1,4})\s+(.+)$/;
const BLOCKQUOTE_RE = /^>\s?(.*)$/;
const UL_ITEM_RE = /^\s*[-*]\s+(.+)$/;
const OL_ITEM_RE = /^\s*\d+\.\s+(.+)$/;
const STANDALONE_IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

/**
 * 纯函数块级 Markdown 解析器
 * 支持 h1-h4、blockquote、无序列表、有序列表、独立图片块与段落，兼容无空行紧邻标题/列表的原文写法
 */
export function parseMarkdownBlocks(markdown: string): MarkdownBlock[] {
  const normalized = markdown.replace(/\r\n?/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];

  let i = 0;
  while (i < lines.length) {
    const rawLine = lines[i] ?? '';
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // 1. 标题 h1..h4
    const headingMatch = HEADING_RE.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1]!.length as 1 | 2 | 3 | 4;
      blocks.push({ type: 'heading', level, text: headingMatch[2]!.trim() });
      i += 1;
      continue;
    }

    // 2. 独立图片块
    const imgMatch = STANDALONE_IMAGE_RE.exec(trimmed);
    if (imgMatch) {
      blocks.push({
        type: 'image',
        alt: imgMatch[1] ?? '',
        src: imgMatch[2] ?? '',
      });
      i += 1;
      continue;
    }

    // 3. 引用块（合并连续 > 行）
    if (BLOCKQUOTE_RE.test(trimmed)) {
      const quoteLines: string[] = [];
      while (i < lines.length) {
        const cur = (lines[i] ?? '').trim();
        const qm = BLOCKQUOTE_RE.exec(cur);
        if (!qm) {
          break;
        }
        quoteLines.push(qm[1] ?? '');
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // 4. 无序列表（合并连续 - / * 行）
    if (UL_ITEM_RE.test(rawLine)) {
      const items: string[] = [];
      while (i < lines.length) {
        const ulm = UL_ITEM_RE.exec(lines[i] ?? '');
        if (!ulm) {
          break;
        }
        items.push(ulm[1]!.trim());
        i += 1;
      }
      blocks.push({ type: 'ul', items });
      continue;
    }

    // 5. 有序列表（合并连续 1. / 2. 行，兼容缩进列表）
    if (OL_ITEM_RE.test(rawLine)) {
      const items: string[] = [];
      while (i < lines.length) {
        const olm = OL_ITEM_RE.exec(lines[i] ?? '');
        if (!olm) {
          break;
        }
        items.push(olm[1]!.trim());
        i += 1;
      }
      blocks.push({ type: 'ol', items });
      continue;
    }

    // 6. 普通段落（合并连续非空普通文本行，遇到标题/引用/列表/图片立即截断）
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nextRaw = lines[i] ?? '';
      const nextTrim = nextRaw.trim();
      if (
        !nextTrim ||
        HEADING_RE.test(nextTrim) ||
        STANDALONE_IMAGE_RE.test(nextTrim) ||
        BLOCKQUOTE_RE.test(nextTrim) ||
        UL_ITEM_RE.test(nextRaw) ||
        OL_ITEM_RE.test(nextRaw)
      ) {
        break;
      }
      paraLines.push(nextTrim);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join('\n') });
  }

  return blocks;
}

/** 将已解析的单个 MarkdownBlock 渲染为对应变体的 React 节点 */
function renderMarkdownBlock(
  block: MarkdownBlock,
  variant: MarkdownVariant,
  keyPrefix: string,
): ReactElement | null {
  const isGuide = variant === 'guide';

  switch (block.type) {
    case 'heading': {
      const content = renderInlineNodes(block.text, variant, keyPrefix);
      if (block.level === 1) {
        return (
          <h1
            key={keyPrefix}
            className={
              isGuide
                ? 'font-sans text-2xl sm:text-4xl font-bold tracking-tight text-[var(--text-primary)] mt-6 mb-4'
                : 'text-lg font-bold tracking-tight text-[var(--text-primary)] mt-4 mb-2'
            }
          >
            {content}
          </h1>
        );
      }
      if (block.level === 2) {
        return (
          <h2
            key={keyPrefix}
            className={
              isGuide
                ? 'font-sans text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text-primary)] mt-10 mb-3 border-b border-[var(--border-subtle)] pb-2'
                : 'mt-4 mb-2 text-base font-semibold text-[var(--text-primary)]'
            }
          >
            {content}
          </h2>
        );
      }
      if (block.level === 3) {
        return (
          <h3
            key={keyPrefix}
            className={
              isGuide
                ? 'font-sans text-lg sm:text-xl font-semibold text-[var(--text-primary)] mt-7 mb-2.5'
                : 'mt-3 mb-1 text-sm font-semibold text-[var(--text-primary)]'
            }
          >
            {content}
          </h3>
        );
      }
      return (
        <h4
          key={keyPrefix}
          className="font-sans text-sm font-semibold text-[var(--text-primary)] mt-3 mb-1"
        >
          {content}
        </h4>
      );
    }

    case 'blockquote':
      return (
        <blockquote
          key={keyPrefix}
          className={
            isGuide
              ? 'border-l-4 border-[var(--brand-accent)] pl-4 italic text-[var(--text-primary)] my-6 bg-[var(--bg-subtle)]/50 py-2 rounded-r'
              : 'border-l-2 border-[var(--brand-accent)] pl-3 italic text-[var(--text-secondary)] my-2'
          }
        >
          {block.lines.map((line, idx) => (
            <p key={`${keyPrefix}-q-${idx}`} className={idx > 0 ? 'mt-1' : ''}>
              {renderInlineNodes(line, variant, `${keyPrefix}-q-${idx}`)}
            </p>
          ))}
        </blockquote>
      );

    case 'ul':
      return (
        <ul
          key={keyPrefix}
          className={
            isGuide
              ? 'list-disc pl-6 mb-5 space-y-2'
              : 'list-disc pl-5 space-y-1 my-1.5'
          }
        >
          {block.items.map((item, idx) => (
            <li
              key={`${keyPrefix}-ul-${idx}`}
              className={
                isGuide
                  ? 'text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]'
                  : 'my-1 text-[var(--text-primary)]'
              }
            >
              {renderInlineNodes(item, variant, `${keyPrefix}-ul-${idx}`)}
            </li>
          ))}
        </ul>
      );

    case 'ol':
      return (
        <ol
          key={keyPrefix}
          className={
            isGuide
              ? 'list-decimal pl-6 mb-5 space-y-2'
              : 'list-decimal pl-5 space-y-1 my-1.5'
          }
        >
          {block.items.map((item, idx) => (
            <li
              key={`${keyPrefix}-ol-${idx}`}
              className={
                isGuide
                  ? 'text-base sm:text-lg leading-relaxed text-[var(--text-secondary)]'
                  : 'my-1 text-[var(--text-primary)]'
              }
            >
              {renderInlineNodes(item, variant, `${keyPrefix}-ol-${idx}`)}
            </li>
          ))}
        </ol>
      );

    case 'image': {
      const safeSrc = sanitizeMarkdownUrl(block.src);
      if (!safeSrc) {
        return block.alt ? (
          <p
            key={keyPrefix}
            className="text-xs text-[var(--text-muted)] my-3 font-mono"
          >
            {block.alt}
          </p>
        ) : null;
      }
      return (
        <div key={keyPrefix} className="my-6 flex flex-col items-center">
          <img
            src={safeSrc}
            alt={block.alt || 'Guide illustration'}
            className="rounded-xl border border-[var(--border-subtle)] max-h-96 object-contain shadow-sm"
            loading="lazy"
          />
          {block.alt && (
            <span className="text-xs text-[var(--text-muted)] mt-2 font-mono">
              {block.alt}
            </span>
          )}
        </div>
      );
    }

    case 'paragraph': {
      const subLines = block.text.split('\n');
      return (
        <p
          key={keyPrefix}
          className={
            isGuide
              ? 'text-base sm:text-lg leading-relaxed text-[var(--text-secondary)] mb-5'
              : 'leading-7 text-[var(--text-primary)]'
          }
        >
          {subLines.map((line, idx) => (
            <Fragment key={`${keyPrefix}-pl-${idx}`}>
              {idx > 0 && <br />}
              {renderInlineNodes(line, variant, `${keyPrefix}-pl-${idx}`)}
            </Fragment>
          ))}
        </p>
      );
    }
  }
}

/**
 * 单个已稳定段落块的记忆化渲染组件
 * 在流式输出时，已定稿块 0..n-2 的 props 保持恒定，React.memo 跳过重解析与重渲染，将流式复杂度从 O(N²) 降至 O(N)
 */
interface MemoMarkdownBlockProps {
  chunkText: string;
  variant: MarkdownVariant;
  chunkIndex: number;
}

const MemoMarkdownBlock = memo(function MemoMarkdownBlock({
  chunkText,
  variant,
  chunkIndex,
}: MemoMarkdownBlockProps) {
  const blocks = useMemo(() => parseMarkdownBlocks(chunkText), [chunkText]);
  return (
    <>
      {blocks.map((block, bIdx) =>
        renderMarkdownBlock(block, variant, `c${chunkIndex}-b${bIdx}`),
      )}
    </>
  );
});

/** 静态预解析 AST 的纯渲染记忆化包装器 */
const StaticBlocksView = memo(function StaticBlocksView({
  blocks,
  variant,
}: {
  blocks: readonly MarkdownBlock[];
  variant: MarkdownVariant;
}) {
  return (
    <>
      {blocks.map((block, idx) =>
        renderMarkdownBlock(block, variant, `s-${idx}`),
      )}
    </>
  );
});

export interface IncrementalMarkdownProps {
  /** 待渲染的 Markdown 文本（流式或完整均可） */
  content: string;
  /** 排版风格变体，默认为 AI 教练面板风格 */
  variant?: MarkdownVariant;
  /** 可选模块级预解析块数组（传入后彻底跳过运行时解析，静态长文渲染 <1ms） */
  preParsedBlocks?: readonly MarkdownBlock[];
  /** 可选外层容器类名 */
  className?: string;
}

/**
 * 增量式零依赖 Markdown 渲染器
 * - 静态长文模式：直接渲染预解析 AST；
 * - 流式输出模式：按空行（\n\n+）切分为稳定块与末尾活跃块，稳定块 0..n-2 经 React.memo 冻结，仅重解析末尾活跃块。
 */
export const IncrementalMarkdown = memo(function IncrementalMarkdown({
  content,
  variant = 'coach',
  preParsedBlocks,
  className,
}: IncrementalMarkdownProps) {
  const chunks = useMemo(() => {
    if (preParsedBlocks) {
      return null;
    }
    if (!content) {
      return [];
    }
    return content.replace(/\r\n?/g, '\n').split(/\n{2,}/);
  }, [content, preParsedBlocks]);

  if (preParsedBlocks) {
    return (
      <div className={className}>
        <StaticBlocksView blocks={preParsedBlocks} variant={variant} />
      </div>
    );
  }

  if (!chunks || chunks.length === 0) {
    return null;
  }

  return (
    <div className={className}>
      {chunks.map((chunkText, idx) => (
        <MemoMarkdownBlock
          key={idx}
          chunkText={chunkText}
          variant={variant}
          chunkIndex={idx}
        />
      ))}
    </div>
  );
});
