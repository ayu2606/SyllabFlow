/**
 * Shared helpers for normalizing generated Markdown notes, preventing duplicate
 * unit headings, safely splitting inline/display LaTeX math (without corrupting
 * currency like $100,000), and converting LaTeX expressions into clean,
 * Latin-1/ASCII readable text for jsPDF export.
 */

function normalizeHeadingForCompare(text: string): string {
  return text
    .toLowerCase()
    .replace(/[`*_#]/g, '')
    .replace(/[\u2013\u2014:-]+/g, ' ')
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractUnitKey(headingText: string): string | null {
  const clean = headingText.replace(/[`*_]/g, '').trim();
  const match = clean.match(/^(?:unit|module|chapter)\s*[-_:]?\s*(\d+|[ivxlcdm]+)\b/i);
  if (!match) return null;
  const raw = match[1].toLowerCase();
  const romanMap: Record<string, string> = {
    i: '1',
    ii: '2',
    iii: '3',
    iv: '4',
    v: '5',
    vi: '6',
    vii: '7',
    viii: '8',
    ix: '9',
    x: '10',
    xi: '11',
    xii: '12',
  };
  return romanMap[raw] || raw;
}

/**
 * Returns true if the first non-empty heading of a generated LLM unit chunk
 * already represents the given unit code or title (so callers don't prepend
 * a duplicate `# Unit X: Title` header).
 */
export function chunkHasUnitHeading(
  markdown: string,
  unitCode: string,
  unitTitle: string
): boolean {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let firstLine = '';
  for (const raw of lines) {
    const t = raw.trim();
    if (!t || /^(-{3,}|\*{3,}|_{3,})$/.test(t)) continue;
    firstLine = t;
    break;
  }
  const heading = firstLine.match(/^#{1,3}\s+(.*)$/);
  if (!heading) return false;

  const hText = heading[1].trim();
  const normHeading = normalizeHeadingForCompare(hText);
  const normTitle = normalizeHeadingForCompare(unitTitle);
  const expectedKey = extractUnitKey(unitCode) || extractUnitKey(`${unitCode}: ${unitTitle}`);
  const actualKey = extractUnitKey(hText);

  if (expectedKey && actualKey && expectedKey === actualKey) return true;
  if (normTitle.length >= 4 && normHeading.includes(normTitle)) return true;
  if (normHeading.length >= 4 && normTitle.includes(normHeading)) return true;
  return false;
}

/**
 * Collapses consecutive duplicate headings outside fenced code blocks,
 * including near-duplicate unit headings emitted when a chunk header is
 * followed by a richer LLM unit heading (e.g.
 * `# Unit 3: Networking Basics` + `# Unit 3: Networking Basics: Protocols and IP`).
 */
export function dedupeUnitHeadings(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;
  let fenceMarker = '';

  interface PrevHeading {
    outIndex: number;
    level: number;
    text: string;
    norm: string;
    unitKey: string | null;
  }
  let prevHeading: PrevHeading | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();

    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch) {
      const marker = fenceMatch[1];
      if (!inFence) {
        inFence = true;
        fenceMarker = marker[0];
      } else if (marker[0] === fenceMarker) {
        inFence = false;
        fenceMarker = '';
      }
      prevHeading = null;
      out.push(rawLine);
      continue;
    }

    if (inFence) {
      out.push(rawLine);
      continue;
    }

    if (!trimmed) {
      out.push(rawLine);
      continue;
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const text = heading[2].trim();
      const norm = normalizeHeadingForCompare(text);
      const unitKey = extractUnitKey(text);

      if (prevHeading) {
        const prev: PrevHeading = prevHeading;
        const isExactDup = norm.length > 0 && norm === prev.norm;
        const isSameUnit =
          Boolean(unitKey) &&
          unitKey === prev.unitKey &&
          level <= 3 &&
          prev.level <= 3;

        if (isExactDup || isSameUnit) {
          // Keep the more descriptive title (and the higher heading level if tied/richer)
          const preferNew = text.length > prev.text.length;
          const keepLevel = Math.min(prev.level, level);
          const keepText = preferNew ? text : prev.text;
          out[prev.outIndex] = `${'#'.repeat(keepLevel)} ${keepText}`;
          prevHeading = {
            outIndex: prev.outIndex,
            level: keepLevel,
            text: keepText,
            norm: normalizeHeadingForCompare(keepText),
            unitKey: unitKey || prev.unitKey,
          };
          // Drop any blank lines that were between the two duplicate headings
          while (out.length > prev.outIndex + 1 && !out[out.length - 1].trim()) {
            out.pop();
          }
          continue;
        }
      }

      prevHeading = {
        outIndex: out.length,
        level,
        text,
        norm,
        unitKey,
      };
      out.push(rawLine);
      continue;
    }

    prevHeading = null;
    out.push(rawLine);
  }

  return out.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Unwraps non-equation prose accidentally wrapped in `$...$` by an LLM
 * (e.g. `($0$s and $1$s)`, `$0x1E$`, `$60\text{ Hz}$`, `$\rightarrow$`, or
 * `$Input \rightarrow Buffer \rightarrow CPU \rightarrow Memory$`) so real
 * math goes through KaTeX while plain words/units/flows render crisply.
 * Fenced code blocks and inline code spans are left untouched.
 */
export function normalizeProseMath(markdown: string): string {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let inFence = false;
  let fenceChar = '';

  const rewriteLine = (line: string): string => {
    let res = '';
    let i = 0;
    while (i < line.length) {
      // Preserve inline code
      if (line[i] === '`') {
        const end = line.indexOf('`', i + 1);
        if (end !== -1) {
          res += line.slice(i, end + 1);
          i = end + 1;
          continue;
        }
      }
      // Skip $$...$$ display math
      if (line[i] === '$' && line[i + 1] === '$') {
        const end = line.indexOf('$$', i + 2);
        if (end !== -1) {
          res += line.slice(i, end + 2);
          i = end + 2;
          continue;
        }
      }
      // Skip escaped \$
      if (line[i] === '\\' && line[i + 1] === '$') {
        res += '\\$';
        i += 2;
        continue;
      }
      if (line[i] === '$') {
        let end = i + 1;
        let found = -1;
        while (end < line.length) {
          if (line[end] === '\\') {
            end += 2;
            continue;
          }
          if (line[end] === '$') {
            found = end;
            break;
          }
          end += 1;
        }
        if (found !== -1) {
          const inner = line.slice(i + 1, found).trim();
          const charAfter = line[found + 1] || '';
          if (isLikelyInlineMath(inner, charAfter)) {
            // Standalone arrow like $\rightarrow$
            if (/^\\(?:rightarrow|to)$/.test(inner)) {
              res += '→';
              i = found + 1;
              continue;
            }
            if (/^\\(?:Rightarrow|implies)$/.test(inner)) {
              res += '⇒';
              i = found + 1;
              continue;
            }
            if (/^\\(?:leftrightarrow|iff)$/.test(inner)) {
              res += '↔';
              i = found + 1;
              continue;
            }
            // Bare binary/decimal number like $0$s and $1$s
            if (/^\d+$/.test(inner)) {
              res += inner;
              i = found + 1;
              continue;
            }
            // Hex literal like $0x1E$
            if (/^0x[0-9a-fA-F]+$/.test(inner)) {
              res += `\`${inner}\``;
              i = found + 1;
              continue;
            }
            // Number + text unit like $60\text{ Hz}$
            const unitMatch = inner.match(/^(\d+(?:\.\d+)?)\s*\\text\{([^{}]+)\}$/);
            if (unitMatch) {
              res += `${unitMatch[1]} ${unitMatch[2].trim()}`;
              i = found + 1;
              continue;
            }
            // Plain English word chain separated by arrows like $Input \rightarrow Buffer \rightarrow CPU$
            if (
              /\\(?:rightarrow|to|Rightarrow|leftrightarrow)/.test(inner) &&
              !/[=+*/^_{}\\]/.test(
                inner.replace(/\\(?:rightarrow|to|Rightarrow|leftrightarrow)/g, '')
              )
            ) {
              const parts = inner
                .split(/\\(?:rightarrow|to|Rightarrow|leftrightarrow)/)
                .map((p) => p.trim())
                .filter(Boolean);
              if (parts.length >= 2 && parts.every((p) => /^[A-Za-z][A-Za-z0-9\s\-()]*$/.test(p))) {
                res += parts.join(' → ');
                i = found + 1;
                continue;
              }
            }
          }
          res += line.slice(i, found + 1);
          i = found + 1;
          continue;
        }
      }
      res += line[i];
      i += 1;
    }
    return res;
  };

  for (const rawLine of lines) {
    const t = rawLine.trim();
    const fence = t.match(/^(`{3,}|~{3,})/);
    if (fence) {
      if (!inFence) {
        inFence = true;
        fenceChar = fence[1][0];
      } else if (fence[1][0] === fenceChar) {
        inFence = false;
        fenceChar = '';
      }
      out.push(rawLine);
      continue;
    }
    out.push(inFence ? rawLine : rewriteLine(rawLine));
  }

  return out.join('\n');
}

/**
 * Checks whether a candidate inline `$...$` span is real math rather than
 * prose currency like `$100,000` or `$5 and $10`.
 */
export function isLikelyInlineMath(inner: string, charAfterClosing: string): boolean {
  if (!inner) return false;
  if (/^\s/.test(inner) || /\s$/.test(inner)) return false;
  if (charAfterClosing && /\d/.test(charAfterClosing)) return false;
  // Pure formatted currency amounts like 100,000 or 12.50
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(inner)) return false;
  // Currency ranges/prose mistakenly wrapped between two dollar signs
  if (/^\d+(\.\d+)?\s+(and|or|to|per|for|each|in|of|at|by)\b/i.test(inner)) return false;
  return true;
}

/**
 * Finds the matching closing `}` for the `{` at `openIdx`, handling nesting.
 */
function findMatchingBrace(input: string, openIdx: number): number {
  let depth = 0;
  for (let i = openIdx; i < input.length; i++) {
    if (input[i] === '\\') {
      i += 1;
      continue;
    }
    if (input[i] === '{') depth += 1;
    else if (input[i] === '}') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/**
 * Replaces a 1-argument LaTeX command like `\text{...}` or `\sqrt{...}`.
 */
function replaceOneArgCmd(
  input: string,
  cmd: string,
  formatter: (arg: string) => string
): string {
  const needle = `\\${cmd}`;
  let out = '';
  let i = 0;
  while (i < input.length) {
    const idx = input.indexOf(needle, i);
    if (idx === -1) {
      out += input.slice(i);
      break;
    }
    const afterCmd = idx + needle.length;
    const nextChar = input[afterCmd] || '';
    if (/[a-zA-Z]/.test(nextChar)) {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    let pos = afterCmd;
    while (pos < input.length && /\s/.test(input[pos])) pos += 1;
    if (input[pos] !== '{') {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    const closeIdx = findMatchingBrace(input, pos);
    if (closeIdx === -1) {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    const inner = input.slice(pos + 1, closeIdx);
    out += input.slice(i, idx) + formatter(inner);
    i = closeIdx + 1;
  }
  return out;
}

/**
 * Replaces a 2-argument LaTeX command like `\frac{a}{b}`.
 */
function replaceTwoArgCmd(
  input: string,
  cmd: string,
  formatter: (arg1: string, arg2: string) => string
): string {
  const needle = `\\${cmd}`;
  let out = '';
  let i = 0;
  while (i < input.length) {
    const idx = input.indexOf(needle, i);
    if (idx === -1) {
      out += input.slice(i);
      break;
    }
    const afterCmd = idx + needle.length;
    if (/[a-zA-Z]/.test(input[afterCmd] || '')) {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    let p1 = afterCmd;
    while (p1 < input.length && /\s/.test(input[p1])) p1 += 1;
    if (input[p1] !== '{') {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    const c1 = findMatchingBrace(input, p1);
    if (c1 === -1) {
      out += input.slice(i, afterCmd);
      i = afterCmd;
      continue;
    }
    let p2 = c1 + 1;
    while (p2 < input.length && /\s/.test(input[p2])) p2 += 1;
    if (input[p2] !== '{') {
      out += input.slice(i, c1 + 1);
      i = c1 + 1;
      continue;
    }
    const c2 = findMatchingBrace(input, p2);
    if (c2 === -1) {
      out += input.slice(i, c1 + 1);
      i = c1 + 1;
      continue;
    }
    const a1 = input.slice(p1 + 1, c1);
    const a2 = input.slice(p2 + 1, c2);
    out += input.slice(i, idx) + formatter(a1, a2);
    i = c2 + 1;
  }
  return out;
}

const LATEX_SYMBOLS: Array<[RegExp, string]> = [
  [/\\leftrightarrow/g, ' <-> '],
  [/\\Leftrightarrow/g, ' <=> '],
  [/\\rightarrow|\\to\b/g, ' -> '],
  [/\\Rightarrow|\\implies\b/g, ' => '],
  [/\\leftarrow|\\gets\b/g, ' <- '],
  [/\\Leftarrow/g, ' <= '],
  [/\\iff\b/g, ' <=> '],
  [/\\mapsto/g, ' |-> '],
  [/\\times/g, ' x '],
  [/\\cdot/g, ' · '],
  [/\\div/g, ' ÷ '],
  [/\\pm/g, ' ± '],
  [/\\mp/g, ' -/+ '],
  [/\\leq\b|\\le\b/g, ' <= '],
  [/\\geq\b|\\ge\b/g, ' >= '],
  [/\\neq\b|\\ne\b/g, ' != '],
  [/\\approx/g, ' ~= '],
  [/\\equiv/g, ' === '],
  [/\\propto/g, 'propto'],
  [/\\sim\b/g, '~'],
  [/\\infty/g, 'infinity'],
  [/\\partial/g, 'd'],
  [/\\nabla/g, 'nabla'],
  [/\\forall/g, 'for all '],
  [/\\exists/g, 'exists '],
  [/\\notin/g, ' not in '],
  [/\\in\b/g, ' in '],
  [/\\subseteq/g, ' subseteq '],
  [/\\subset/g, ' subset '],
  [/\\supseteq/g, ' supseteq '],
  [/\\supset/g, ' supset '],
  [/\\cup/g, ' U '],
  [/\\cap/g, ' intersect '],
  [/\\emptyset|\\varnothing/g, '{}'],
  [/\\land\b|\\wedge\b/g, ' AND '],
  [/\\lor\b|\\vee\b/g, ' OR '],
  [/\\lnot\b|\\neg\b/g, 'NOT '],
  [/\\oplus/g, ' XOR '],
  [/\\otimes/g, ' (x) '],
  [/\\perp/g, 'perp'],
  [/\\parallel/g, '||'],
  [/\\angle/g, 'angle '],
  [/\\degree|\\circ/g, '°'],
  [/\\cdots|\\dots|\\ldots/g, '...'],
  [/\\vdots/g, ':'],
  [/\\ddots/g, '...'],
  [/\\therefore/g, 'therefore '],
  [/\\because/g, 'because '],
  [/\\langle/g, '<'],
  [/\\rangle/g, '>'],
  [/\\lceil/g, 'ceil('],
  [/\\rceil/g, ')'],
  [/\\lfloor/g, 'floor('],
  [/\\rfloor/g, ')'],
  [/\\sum\b/g, 'sum'],
  [/\\prod\b/g, 'prod'],
  [/\\iint\b/g, 'double-integral'],
  [/\\iiint\b/g, 'triple-integral'],
  [/\\oint\b/g, 'contour-integral'],
  [/\\int\b/g, 'integral'],
  // Greek letters (ASCII names so standard PDF Helvetica never renders tofu)
  [/\\Alpha\b/g, 'Alpha'],
  [/\\Beta\b/g, 'Beta'],
  [/\\Gamma\b/g, 'Gamma'],
  [/\\Delta\b/g, 'Delta'],
  [/\\Epsilon\b/g, 'Epsilon'],
  [/\\Theta\b/g, 'Theta'],
  [/\\Lambda\b/g, 'Lambda'],
  [/\\Xi\b/g, 'Xi'],
  [/\\Pi\b/g, 'Pi'],
  [/\\Sigma\b/g, 'Sigma'],
  [/\\Phi\b/g, 'Phi'],
  [/\\Psi\b/g, 'Psi'],
  [/\\Omega\b/g, 'Omega'],
  [/\\alpha\b/g, 'alpha'],
  [/\\beta\b/g, 'beta'],
  [/\\gamma\b/g, 'gamma'],
  [/\\delta\b/g, 'delta'],
  [/\\varepsilon\b|\\epsilon\b/g, 'epsilon'],
  [/\\zeta\b/g, 'zeta'],
  [/\\eta\b/g, 'eta'],
  [/\\vartheta\b|\\theta\b/g, 'theta'],
  [/\\iota\b/g, 'iota'],
  [/\\kappa\b/g, 'kappa'],
  [/\\lambda\b/g, 'lambda'],
  [/\\mu\b/g, 'mu'],
  [/\\nu\b/g, 'nu'],
  [/\\xi\b/g, 'xi'],
  [/\\pi\b/g, 'pi'],
  [/\\rho\b/g, 'rho'],
  [/\\sigma\b/g, 'sigma'],
  [/\\tau\b/g, 'tau'],
  [/\\upsilon\b/g, 'upsilon'],
  [/\\varphi\b|\\phi\b/g, 'phi'],
  [/\\chi\b/g, 'chi'],
  [/\\psi\b/g, 'psi'],
  [/\\omega\b/g, 'omega'],
  // Common operators/functions
  [/\\(det|dim|ker|rank|tr|lim|log|ln|exp|sin|cos|tan|cot|sec|csc|arcsin|arccos|arctan|sinh|cosh|tanh|min|max|sup|inf|arg|mod|gcd|lcm|Pr)\b/g, '$1'],
  [/\\pmod/g, 'mod'],
  [/\\quad|\\qquad/g, '  '],
  [/\\[,;:!]/g, ' '],
  [/\\left|\\right|\\bigg?|\\Bigg?/g, ''],
  [/\\\|/g, '||'],
  [/\\\{/g, '{'],
  [/\\\}/g, '}'],
  [/\\%/g, '%'],
  [/\\_/g, '_'],
  [/\\#/g, '#'],
  [/\\&/g, '&'],
  [/\\\$/g, '$'],
];

/**
 * Converts a LaTeX math expression (without outer `$...$` / `$$...$$` delimiters)
 * into clean, readable Latin-1/ASCII text safe for standard jsPDF Helvetica.
 */
export function latexToPdfText(rawLatex: string): string {
  let s = rawLatex.trim();

  // Strip accidental outer delimiters if caller passed them
  if (s.startsWith('$$') && s.endsWith('$$') && s.length > 4) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('\\[') && s.endsWith('\\]') && s.length > 4) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('\\(') && s.endsWith('\\)') && s.length > 4) {
    s = s.slice(2, -2).trim();
  } else if (s.startsWith('$') && s.endsWith('$') && s.length > 2) {
    s = s.slice(1, -1).trim();
  }

  // Handle common matrix & aligned environments
  s = s.replace(
    /\\begin\{(bmatrix|pmatrix|vmatrix|Vmatrix|matrix|Bmatrix)\}([\s\S]*?)\\end\{\1\}/g,
    (_m, env: string, body: string) => {
      const open = env === 'pmatrix' ? '(' : env === 'vmatrix' ? '|' : env === 'Vmatrix' ? '||' : env === 'Bmatrix' ? '{' : '[';
      const close = env === 'pmatrix' ? ')' : env === 'vmatrix' ? '|' : env === 'Vmatrix' ? '||' : env === 'Bmatrix' ? '}' : ']';
      const rows = body
        .trim()
        .split(/\\\\/)
        .map((r) =>
          r
            .split('&')
            .map((c) => c.trim())
            .filter(Boolean)
            .join(', ')
        )
        .filter(Boolean);
      return `${open} ${rows.join(' ; ')} ${close}`;
    }
  );
  s = s.replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g, (_m, body: string) => {
    const rows = body
      .trim()
      .split(/\\\\/)
      .map((r) => r.replace(/&/g, ' ').replace(/\s+/g, ' ').trim())
      .filter(Boolean);
    return `{ ${rows.join(' ; ')} }`;
  });
  s = s.replace(/\\begin\{(aligned|align\*?|gather\*?|equation\*?)\}([\s\S]*?)\\end\{\1\}/g, (_m, _e: string, body: string) =>
    body
      .trim()
      .split(/\\\\/)
      .map((r) => r.replace(/&/g, ' ').trim())
      .filter(Boolean)
      .join('\n')
  );

  // Iteratively unwrap nested commands (up to 6 passes for nested fracs/texts/sqrts)
  for (let pass = 0; pass < 6; pass++) {
    const prev = s;

    // \sqrt[n]{x}
    s = s.replace(/\\sqrt\[([^\]]+)\]\s*\{([^{}]+)\}/g, 'root($1, $2)');

    // Two-arg commands
    const wrapFracPart = (part: string) => {
      const p = part.trim();
      return /^(?:[a-zA-Z]|\d+)$/.test(p) ? p : `(${p})`;
    };
    s = replaceTwoArgCmd(s, 'frac', (a, b) => `${wrapFracPart(a)}/${wrapFracPart(b)}`);
    s = replaceTwoArgCmd(s, 'dfrac', (a, b) => `${wrapFracPart(a)}/${wrapFracPart(b)}`);
    s = replaceTwoArgCmd(s, 'tfrac', (a, b) => `(${a.trim()})/(${b.trim()})`);
    s = replaceTwoArgCmd(s, 'binom', (n, k) => `C(${n.trim()}, ${k.trim()})`);

    // One-arg formatting/text commands
    for (const cmd of ['text', 'textbf', 'textit', 'mathrm', 'mathbf', 'mathit', 'mathcal', 'mathbb', 'mathsf', 'mathtt', 'operatorname', 'boldsymbol']) {
      s = replaceOneArgCmd(s, cmd, (inner) => inner);
    }
    s = replaceOneArgCmd(s, 'sqrt', (inner) => `sqrt(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'vec', (inner) => `vec(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'hat', (inner) => `hat(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'bar', (inner) => `bar(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'overline', (inner) => `bar(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'tilde', (inner) => `tilde(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'dot', (inner) => `dot(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'ddot', (inner) => `ddot(${inner.trim()})`);
    s = replaceOneArgCmd(s, 'underline', (inner) => inner);

    if (s === prev) break;
  }

  // Handle common limits like \sum_{i=1}^{n}, \int_{0}^{\infty}, \prod_{k=1}^{n}
  s = s.replace(/\\(sum|prod|int|iint|oint)_\{([^{}]+)\}\^\{([^{}]+)\}/g, (_m, op: string, lo: string, hi: string) => {
    const label = op === 'int' ? 'integral' : op === 'iint' ? 'double-integral' : op === 'oint' ? 'contour-integral' : op;
    return `${label}[${lo.trim()}..${hi.trim()}]`;
  });
  s = s.replace(/\\(sum|prod|int)\^\{([^{}]+)\}_\{([^{}]+)\}/g, (_m, op: string, hi: string, lo: string) => {
    const label = op === 'int' ? 'integral' : op;
    return `${label}[${lo.trim()}..${hi.trim()}]`;
  });
  s = s.replace(/\\lim_\{([^{}]+)\}/g, 'lim($1)');

  // Replace LaTeX symbol commands
  for (const [re, rep] of LATEX_SYMBOLS) {
    s = s.replace(re, rep);
  }

  // Line breaks in multi-line formulas
  s = s.replace(/\\\\/g, '\n');

  // Flatten remaining ^{...} and _{...}
  s = s.replace(/\^\{([^{}]+)\}/g, (_m, inner: string) =>
    inner.trim().length === 1 ? `^${inner.trim()}` : `^(${inner.trim()})`
  );
  s = s.replace(/_\{([^{}]+)\}/g, (_m, inner: string) =>
    inner.trim().length === 1 ? `_${inner.trim()}` : `_(${inner.trim()})`
  );

  // Strip stray unmatched backslashes before unknown words while keeping word readable
  s = s.replace(/\\([a-zA-Z]+)/g, '$1');

  // Normalize horizontal whitespace per line
  return s
    .split('\n')
    .map((ln) =>
      ln
        .replace(/[ \t]+/g, ' ')
        .replace(/\s+([,.;:)])/g, '$1')
        .replace(/\(\s+/g, '(')
        .replace(/([+-])\s+(\d|[a-zA-Z])\b/g, '$1 $2')
        .trim()
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Replaces inline `$...$`, `$$...$$`, `\(...\)`, and `\[...\]` expressions
 * inside a single Markdown text line with readable text for PDF rendering,
 * leaving currency values like `$100,000` intact.
 */
export function convertInlineMathForPdf(line: string): string {
  let out = '';
  let i = 0;

  while (i < line.length) {
    // Inline code span: preserve literally
    if (line[i] === '`') {
      const endTick = line.indexOf('`', i + 1);
      if (endTick !== -1) {
        out += line.slice(i, endTick + 1);
        i = endTick + 1;
        continue;
      }
    }

    // Escaped dollar
    if (line[i] === '\\' && line[i + 1] === '$') {
      out += '$';
      i += 2;
      continue;
    }

    // \[...\]
    if (line[i] === '\\' && line[i + 1] === '[') {
      const end = line.indexOf('\\]', i + 2);
      if (end !== -1) {
        out += latexToPdfText(line.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // \(...\)
    if (line[i] === '\\' && line[i + 1] === '(') {
      const end = line.indexOf('\\)', i + 2);
      if (end !== -1) {
        out += latexToPdfText(line.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // $$...$$
    if (line[i] === '$' && line[i + 1] === '$') {
      const end = line.indexOf('$$', i + 2);
      if (end !== -1) {
        out += latexToPdfText(line.slice(i + 2, end));
        i = end + 2;
        continue;
      }
    }

    // $...$
    if (line[i] === '$') {
      let end = i + 1;
      let found = -1;
      while (end < line.length) {
        if (line[end] === '\\') {
          end += 2;
          continue;
        }
        if (line[end] === '$') {
          found = end;
          break;
        }
        end += 1;
      }
      if (found !== -1) {
        const inner = line.slice(i + 1, found);
        const charAfter = line[found + 1] || '';
        if (isLikelyInlineMath(inner, charAfter)) {
          out += latexToPdfText(inner);
          i = found + 1;
          continue;
        }
      }
    }

    out += line[i];
    i += 1;
  }

  return out;
}
