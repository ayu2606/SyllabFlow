import React, { useMemo } from 'react';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import { dedupeUnitHeadings, isLikelyInlineMath, normalizeProseMath } from '@/lib/notes-markdown';

function renderKatexHtml(expression: string, displayMode: boolean): string {
  try {
    return katex.renderToString(expression.trim(), {
      displayMode,
      throwOnError: false,
      trust: false,
      strict: 'ignore',
      output: 'htmlAndMathml',
    });
  } catch {
    return '';
  }
}

function MathSpan({ tex, display }: { tex: string; display?: boolean }) {
  const html = useMemo(() => renderKatexHtml(tex, Boolean(display)), [tex, display]);
  if (!html) {
    return (
      <code className="rounded bg-[var(--bg-subtle)] px-1 font-mono-num text-[0.9em]">
        {tex}
      </code>
    );
  }
  if (display) {
    return (
      <div
        className="my-3 overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/65 px-4 py-3 text-center"
        // KaTeX produces sanitized deterministic math HTML with trust: false
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }
  return (
    <span
      className="inline-block align-middle"
      // KaTeX produces sanitized deterministic math HTML with trust: false
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * Single-pass recursive inline Markdown + LaTeX scanner.
 * Supports:
 * - inline code (`...`) without parsing math inside
 * - escaped dollar (\$)
 * - display math inline ($$...$$, \[...\])
 * - inline math ($...$, \(...\)) with currency guards so $100,000 stays prose
 * - bold (**...**) and italic (*...*) with nested math/code inside
 */
function renderInline(text: string, depth = 0): React.ReactNode[] {
  if (depth > 4) return [text];
  const nodes: React.ReactNode[] = [];
  let buffer = '';
  let i = 0;
  let key = 0;

  const flush = () => {
    if (buffer) {
      nodes.push(buffer);
      buffer = '';
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // Escaped dollar
    if (ch === '\\' && text[i + 1] === '$') {
      buffer += '$';
      i += 2;
      continue;
    }

    // Inline code
    if (ch === '`') {
      const end = text.indexOf('`', i + 1);
      if (end !== -1) {
        flush();
        nodes.push(
          <code
            key={key++}
            className="rounded bg-[var(--bg-subtle)] border border-[var(--border)] px-1.5 py-0.5 font-mono-num text-[0.88em] text-[var(--accent-text)]"
          >
            {text.slice(i + 1, end)}
          </code>
        );
        i = end + 1;
        continue;
      }
    }

    // \[...\] math
    if (ch === '\\' && text[i + 1] === '[') {
      const end = text.indexOf('\\]', i + 2);
      if (end !== -1) {
        flush();
        nodes.push(<MathSpan key={key++} tex={text.slice(i + 2, end)} display />);
        i = end + 2;
        continue;
      }
    }

    // \(...\) inline math
    if (ch === '\\' && text[i + 1] === '(') {
      const end = text.indexOf('\\)', i + 2);
      if (end !== -1) {
        flush();
        nodes.push(<MathSpan key={key++} tex={text.slice(i + 2, end)} />);
        i = end + 2;
        continue;
      }
    }

    // $$...$$ math
    if (ch === '$' && text[i + 1] === '$') {
      const end = text.indexOf('$$', i + 2);
      if (end !== -1) {
        flush();
        nodes.push(<MathSpan key={key++} tex={text.slice(i + 2, end)} />);
        i = end + 2;
        continue;
      }
    }

    // $...$ inline math
    if (ch === '$') {
      let end = i + 1;
      let found = -1;
      while (end < text.length) {
        if (text[end] === '\\') {
          end += 2;
          continue;
        }
        if (text[end] === '$') {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1) {
        const inner = text.slice(i + 1, found);
        const charAfter = text[found + 1] || '';
        if (isLikelyInlineMath(inner, charAfter)) {
          flush();
          nodes.push(<MathSpan key={key++} tex={inner} />);
          i = found + 1;
          continue;
        }
      }
    }

    // Bold **...** (allowing nested inline math like **Plaintext ($P$):**)
    if (ch === '*' && text[i + 1] === '*') {
      const end = text.indexOf('**', i + 2);
      if (end !== -1 && end > i + 2) {
        const inner = text.slice(i + 2, end);
        if (!/^\s/.test(inner) && !/\s$/.test(inner)) {
          flush();
          nodes.push(
            <strong key={key++} className="font-semibold text-[var(--text)]">
              {renderInline(inner, depth + 1)}
            </strong>
          );
          i = end + 2;
          continue;
        }
      }
    }

    // Italic *...* (single asterisk, not touching whitespace or double asterisk)
    if (ch === '*' && text[i + 1] !== '*') {
      let end = i + 1;
      let found = -1;
      while (end < text.length) {
        if (text[end] === '`') {
          const codeEnd = text.indexOf('`', end + 1);
          end = codeEnd === -1 ? end + 1 : codeEnd + 1;
          continue;
        }
        if (text[end] === '$' && text[end + 1] !== '$') {
          const mathEnd = text.indexOf('$', end + 1);
          if (mathEnd !== -1) {
            end = mathEnd + 1;
            continue;
          }
        }
        if (text[end] === '*' && text[end + 1] !== '*' && text[end - 1] !== '*') {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1 && found > i + 1) {
        const inner = text.slice(i + 1, found);
        if (!/^\s/.test(inner) && !/\s$/.test(inner)) {
          flush();
          nodes.push(
            <em key={key++} className="italic">
              {renderInline(inner, depth + 1)}
            </em>
          );
          i = found + 1;
          continue;
        }
      }
    }

    buffer += ch;
    i += 1;
  }

  flush();
  return nodes;
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());
}

function isTableSeparator(line: string): boolean {
  return /^\|?[\s:|-]+\|[\s:|-]*$/.test(line.trim()) && line.includes('-');
}

interface ParsedListItem {
  indent: number;
  ordered: boolean;
  text: string;
  children: ParsedListItem[];
}

function matchListLine(rawLine: string): { indent: number; ordered: boolean; text: string } | null {
  const expanded = rawLine.replace(/\t/g, '  ');
  const ul = expanded.match(/^(\s*)[-*+]\s+(.*)$/);
  if (ul) {
    return { indent: ul[1].length, ordered: false, text: ul[2] };
  }
  const ol = expanded.match(/^(\s*)\d+\.\s+(.*)$/);
  if (ol) {
    return { indent: ol[1].length, ordered: true, text: ol[2] };
  }
  return null;
}

function buildListTree(flat: Array<{ indent: number; ordered: boolean; text: string }>): ParsedListItem[] {
  const root: ParsedListItem[] = [];
  const stack: ParsedListItem[] = [];

  for (const item of flat) {
    const node: ParsedListItem = { ...item, children: [] };
    while (stack.length > 0 && stack[stack.length - 1].indent >= node.indent) {
      stack.pop();
    }
    if (stack.length === 0) {
      root.push(node);
    } else {
      stack[stack.length - 1].children.push(node);
    }
    stack.push(node);
  }
  return root;
}

function renderListNodes(items: ParsedListItem[], keyPrefix: string, level = 0): React.ReactNode[] {
  if (items.length === 0) return [];
  // Group contiguous items of the same ordered/unordered type
  const groups: Array<{ ordered: boolean; items: ParsedListItem[] }> = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.ordered === item.ordered) {
      last.items.push(item);
    } else {
      groups.push({ ordered: item.ordered, items: [item] });
    }
  }

  return groups.map((group, gi) => {
    const cls = group.ordered
      ? 'my-1 list-decimal pl-5 space-y-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed'
      : level === 0
        ? 'my-1.5 list-disc pl-5 space-y-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed'
        : level === 1
          ? 'my-1 list-[circle] pl-5 space-y-0.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed'
          : 'my-1 list-[square] pl-5 space-y-0.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed';

    const Tag = group.ordered ? 'ol' : 'ul';
    return (
      <Tag key={`${keyPrefix}-${gi}`} className={cls}>
        {group.items.map((item, ii) => (
          <li key={`${keyPrefix}-${gi}-${ii}`}>
            {renderInline(item.text)}
            {item.children.length > 0 &&
              renderListNodes(item.children, `${keyPrefix}-${gi}-${ii}`, level + 1)}
          </li>
        ))}
      </Tag>
    );
  });
}

function isStandaloneEquationLine(trimmed: string): string | null {
  if (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim();
  }
  if (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length > 4) {
    return trimmed.slice(2, -2).trim();
  }
  // Single-dollar line that holds only a real equation (e.g. `$EAT = (1 - p) \times m + p \times s$`)
  if (
    trimmed.startsWith('$') &&
    trimmed.endsWith('$') &&
    trimmed.length > 3 &&
    !trimmed.slice(1, -1).includes('$')
  ) {
    const inner = trimmed.slice(1, -1).trim();
    if (
      isLikelyInlineMath(inner, '') &&
      (/[=<>]|\\frac|\\sum|\\int|\\prod|\\sqrt|\\begin|\\nabla|\\rightarrow|\\Rightarrow/.test(inner))
    ) {
      return inner;
    }
  }
  return null;
}

export function MarkdownView({ content }: { content: string }) {
  const normalized = useMemo(
    () => normalizeProseMath(dedupeUnitHeadings(content || '')),
    [content]
  );
  const lines = normalized.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let k = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      i += 1;
      blocks.push(
        <div
          key={k++}
          className="my-2.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/70 overflow-hidden"
        >
          {lang && (
            <div className="border-b border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 font-mono-num text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              {lang}
            </div>
          )}
          <pre className="overflow-x-auto p-3 font-mono-num text-[11px] sm:text-xs leading-relaxed text-[var(--text)]">
            <code>{codeLines.join('\n')}</code>
          </pre>
        </div>
      );
      continue;
    }

    // Multi-line $$ ... $$ display math block
    if (trimmed === '$$' || (trimmed.startsWith('$$') && !trimmed.endsWith('$$'))) {
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i += 1;
      while (i < lines.length) {
        const lt = lines[i].trim();
        if (lt === '$$') {
          i += 1;
          break;
        }
        if (lt.endsWith('$$')) {
          const before = lt.slice(0, -2).trim();
          if (before) mathLines.push(before);
          i += 1;
          break;
        }
        mathLines.push(lines[i]);
        i += 1;
      }
      blocks.push(<MathSpan key={k++} tex={mathLines.join('\n')} display />);
      continue;
    }

    // Multi-line \[ ... \] display math block
    if (trimmed === '\\[' || (trimmed.startsWith('\\[') && !trimmed.endsWith('\\]'))) {
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i += 1;
      while (i < lines.length) {
        const lt = lines[i].trim();
        if (lt === '\\]') {
          i += 1;
          break;
        }
        if (lt.endsWith('\\]')) {
          const before = lt.slice(0, -2).trim();
          if (before) mathLines.push(before);
          i += 1;
          break;
        }
        mathLines.push(lines[i]);
        i += 1;
      }
      blocks.push(<MathSpan key={k++} tex={mathLines.join('\n')} display />);
      continue;
    }

    // Single-line display equation
    const singleEq = isStandaloneEquationLine(trimmed);
    if (singleEq !== null) {
      blocks.push(<MathSpan key={k++} tex={singleEq} display />);
      i += 1;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={k++} className="my-4 border-[var(--border)]" />);
      i += 1;
      continue;
    }

    // Headings
    const heading = trimmed.match(/^(#{1,4})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      if (level === 1) {
        blocks.push(
          <h2
            key={k++}
            className="mt-6 mb-2.5 border-b-2 border-[var(--accent)]/40 pb-1.5 text-lg sm:text-xl font-bold tracking-tight text-[var(--text)]"
          >
            {renderInline(text)}
          </h2>
        );
      } else if (level === 2) {
        blocks.push(
          <h3
            key={k++}
            className="mt-5 mb-2 rounded-lg bg-[var(--accent-soft)]/55 px-3 py-1.5 border-l-4 border-[var(--accent)] text-sm sm:text-base font-bold text-[var(--text)]"
          >
            {renderInline(text)}
          </h3>
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={k++} className="mt-4 mb-1.5 text-sm font-bold text-[var(--accent-text)]">
            {renderInline(text)}
          </h4>
        );
      } else {
        blocks.push(
          <h5 key={k++} className="mt-3 mb-1 text-xs sm:text-sm font-semibold text-[var(--text)]">
            {renderInline(text)}
          </h5>
        );
      }
      i += 1;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = parseTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && lines[i].trim().length > 0) {
        rows.push(parseTableRow(lines[i]));
        i += 1;
      }
      blocks.push(
        <div key={k++} className="my-3 overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="bg-[var(--bg-subtle)]">
              <tr>
                {headers.map((h, hi) => (
                  <th
                    key={hi}
                    className="border-b border-[var(--border)] px-3 py-2 font-semibold text-[var(--text)]"
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {rows.map((row, ri) => (
                <tr key={ri} className="hover:bg-[var(--bg-subtle)]/40">
                  {headers.map((_, ci) => (
                    <td key={ci} className="px-3 py-2 text-[var(--text-secondary)] align-top">
                      {renderInline(row[ci] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push(
        <blockquote
          key={k++}
          className="my-2.5 rounded-r-lg border-l-4 border-[var(--info)] bg-[var(--info-soft)]/50 px-3.5 py-2 text-xs sm:text-sm text-[var(--text)] leading-relaxed"
        >
          {renderInline(quoteLines.join(' '))}
        </blockquote>
      );
      continue;
    }

    // Nested unordered/ordered lists
    const listStart = matchListLine(line);
    if (listStart) {
      const flat: Array<{ indent: number; ordered: boolean; text: string }> = [listStart];
      i += 1;
      while (i < lines.length) {
        const nextMatch = matchListLine(lines[i]);
        if (nextMatch) {
          flat.push(nextMatch);
          i += 1;
          continue;
        }
        // Allow single blank line between parent list items and indented sub-items
        if (
          !lines[i].trim() &&
          i + 1 < lines.length &&
          matchListLine(lines[i + 1]) &&
          (matchListLine(lines[i + 1])!.indent > flat[flat.length - 1].indent)
        ) {
          i += 1;
          continue;
        }
        break;
      }
      const tree = buildListTree(flat);
      blocks.push(
        <div key={k++} className="my-1.5">
          {renderListNodes(tree, `list-${k}`, 0)}
        </div>
      );
      continue;
    }

    // Paragraph (stop before block math, headings, lists, tables, code, rules)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const nt = lines[i].trim();
      if (
        !nt ||
        nt.startsWith('#') ||
        nt.startsWith('```') ||
        nt.startsWith('>') ||
        nt === '$$' ||
        nt === '\\[' ||
        isStandaloneEquationLine(nt) !== null ||
        matchListLine(lines[i]) !== null ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(nt) ||
        (nt.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(nt);
      i += 1;
    }
    blocks.push(
      <p key={k++} className="my-1.5 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
        {renderInline(paraLines.join(' '))}
      </p>
    );
  }

  return <div className="space-y-1">{blocks}</div>;
}
