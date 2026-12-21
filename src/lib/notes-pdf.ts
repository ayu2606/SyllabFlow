import { jsPDF } from 'jspdf';
import type { GeneratedNoteSet } from '@/types/academic';
import {
  convertInlineMathForPdf,
  dedupeUnitHeadings,
  isLikelyInlineMath,
  latexToPdfText,
  normalizeProseMath,
} from './notes-markdown';

function sanitizePdfText(text: string): string {
  // jsPDF standard Helvetica handles Latin-1 cleanly; normalize smart quotes/dashes/arrows
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2192/g, '->')
    .replace(/\u2022/g, '*')
    .replace(/\u00D7/g, 'x')
    .replace(/[^\x09\x0A\x0D\x20-\xFF]/g, ' ');
}

/**
 * Generates and downloads a clean, multi-page, selectable-text PDF document
 * from a GeneratedNoteSet using jsPDF.
 */
export function buildNotesPdfDocument(noteSet: GeneratedNoteSet): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 42;
  const maxWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 48;
  let y = 44;

  const ensureSpace = (needed: number) => {
    if (y + needed > bottomLimit) {
      doc.addPage();
      y = 46;
    }
  };

  const writeWrapped = (
    raw: string,
    opts: {
      font?: 'helvetica' | 'courier';
      style?: 'normal' | 'bold' | 'italic';
      size?: number;
      color?: [number, number, number];
      indent?: number;
      lineHeight?: number;
      gapAfter?: number;
    } = {}
  ) => {
    const font = opts.font ?? 'helvetica';
    const fontStyle = opts.style ?? 'normal';
    const size = opts.size ?? 10;
    const indent = opts.indent ?? 0;
    const lineHeight = opts.lineHeight ?? size * 1.42;
    const color = opts.color ?? [30, 41, 59];

    doc.setFont(font, fontStyle);
    doc.setFontSize(size);
    doc.setTextColor(color[0], color[1], color[2]);

    const clean = sanitizePdfText(raw);
    const lines = doc.splitTextToSize(clean, maxWidth - indent) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight);
      doc.text(line, marginX + indent, y);
      y += lineHeight;
    }
    if (opts.gapAfter) y += opts.gapAfter;
  };

  // ---- Header Banner ----
  doc.setFillColor(79, 70, 229); // Indigo
  doc.roundedRect(marginX, y, maxWidth, 72, 6, 6, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(sanitizePdfText(`${noteSet.subjectCode}  |  ${noteSet.style.toUpperCase()} STUDY NOTES`), marginX + 14, y + 20);
  doc.setFontSize(16);
  const titleLines = doc.splitTextToSize(sanitizePdfText(noteSet.title), maxWidth - 28) as string[];
  doc.text(titleLines[0] || noteSet.subjectName, marginX + 14, y + 41);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.text(
    sanitizePdfText(
      `Generated ${new Date(noteSet.updatedAt).toLocaleDateString()}  |  Engine: ${noteSet.providerUsed}`
    ),
    marginX + 14,
    y + 58
  );
  y += 88;

  // Optional Addon Banner
  if (noteSet.addonInstructions?.trim()) {
    const cleanAddon = sanitizePdfText(`Custom Focus / Addon: ${noteSet.addonInstructions.trim()}`);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9.5);
    const addonLines = doc.splitTextToSize(cleanAddon, maxWidth - 20) as string[];
    const boxH = addonLines.length * 13 + 14;
    ensureSpace(boxH + 8);
    doc.setFillColor(238, 242, 255);
    doc.roundedRect(marginX, y, maxWidth, boxH, 4, 4, 'F');
    doc.setTextColor(55, 48, 163);
    let ay = y + 15;
    for (const ln of addonLines) {
      doc.text(ln, marginX + 10, ay);
      ay += 13;
    }
    y += boxH + 12;
  }

    // If LLM returned full prompt-driven Markdown notes, render rich Markdown directly to PDF
  if (noteSet.markdown?.trim()) {
    const mdLines = normalizeProseMath(dedupeUnitHeadings(noteSet.markdown)).split('\n');
    const stripInlineMd = (s: string) =>
      convertInlineMathForPdf(s)
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1');

    const writeRichLine = (
      raw: string,
      opts: {
        size?: number;
        indent?: number;
        gapAfter?: number;
        color?: [number, number, number];
        prefix?: string;
      } = {}
    ) => {
      const prefix = opts.prefix ?? '';
      const withMath = convertInlineMathForPdf(raw);
      const leadMatch = withMath.match(/^\*\*([^*]+)\*\*\s*(.*)$/);
      if (leadMatch && leadMatch[1].length <= 64) {
        const label = leadMatch[1].replace(/`([^`]+)`/g, '$1');
        const rest = leadMatch[2]
          .replace(/\*\*([^*]+)\*\*/g, '$1')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\*([^*]+)\*/g, '$1');
        const size = opts.size ?? 9.5;
        const indent = opts.indent ?? 0;
        const lineHeight = size * 1.42;
        const cleanPrefix = sanitizePdfText(prefix);
        const cleanLabel = sanitizePdfText(label + (rest ? ' ' : ''));
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(size);
        const prefixW = cleanPrefix ? doc.getTextWidth(cleanPrefix) : 0;
        doc.setFont('helvetica', 'bold');
        const labelW = doc.getTextWidth(cleanLabel);
        if (rest && prefixW + labelW < (maxWidth - indent) * 0.62) {
          ensureSpace(lineHeight);
          if (cleanPrefix) {
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(opts.color?.[0] ?? 30, opts.color?.[1] ?? 41, opts.color?.[2] ?? 59);
            doc.text(cleanPrefix, marginX + indent, y);
          }
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(cleanLabel, marginX + indent + prefixW, y);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(opts.color?.[0] ?? 30, opts.color?.[1] ?? 41, opts.color?.[2] ?? 59);
          const cleanRest = sanitizePdfText(rest);
          const firstAvail = Math.max(40, maxWidth - indent - prefixW - labelW);
          const words = cleanRest.split(/\s+/);
          let firstLine = '';
          let wi = 0;
          while (wi < words.length) {
            const candidate = firstLine ? `${firstLine} ${words[wi]}` : words[wi];
            if (doc.getTextWidth(candidate) <= firstAvail) {
              firstLine = candidate;
              wi += 1;
            } else {
              break;
            }
          }
          if (firstLine) doc.text(firstLine, marginX + indent + prefixW + labelW, y);
          y += lineHeight;
          const remaining = words.slice(wi).join(' ');
          if (remaining) {
            writeWrapped(remaining, {
              size,
              indent: indent + prefixW,
              color: opts.color ?? [30, 41, 59],
              gapAfter: opts.gapAfter,
            });
          } else if (opts.gapAfter) {
            y += opts.gapAfter;
          }
          return;
        }
      }
      writeWrapped(`${prefix}${stripInlineMd(raw)}`, {
        size: opts.size ?? 9.5,
        indent: opts.indent ?? 0,
        color: opts.color ?? [30, 41, 59],
        gapAfter: opts.gapAfter,
      });
    };

    const writeMathBox = (rawLatex: string) => {
      const readable = latexToPdfText(rawLatex);
      if (!readable) return;
      doc.setFont('courier', 'bold');
      doc.setFontSize(9.2);
      const wrapped: string[] = [];
      for (const eqLine of readable.split('\n')) {
        const parts = doc.splitTextToSize(sanitizePdfText(eqLine), maxWidth - 28) as string[];
        wrapped.push(...(parts.length > 0 ? parts : [' ']));
      }
      const lineH = 12.5;
      const boxH = wrapped.length * lineH + 14;
      ensureSpace(boxH + 6);
      doc.setFillColor(238, 242, 255);
      doc.setDrawColor(199, 210, 254);
      doc.roundedRect(marginX + 6, y, maxWidth - 12, boxH, 3, 3, 'FD');
      doc.setTextColor(49, 46, 129);
      let my = y + 16;
      for (const ln of wrapped) {
        doc.text(ln, pageWidth / 2, my, { align: 'center' });
        my += lineH;
      }
      y += boxH + 7;
    };

    let i = 0;
    while (i < mdLines.length) {
      const rawLine = mdLines[i];
      const trimmed = rawLine.trim();
      if (!trimmed) {
        y += 4;
        i += 1;
        continue;
      }

      // Multi-line $$ ... $$ display math block
      if (trimmed === '$$' || (trimmed.startsWith('$$') && !trimmed.endsWith('$$'))) {
        const mathLines: string[] = [];
        const firstRest = trimmed.slice(2).trim();
        if (firstRest) mathLines.push(firstRest);
        i += 1;
        while (i < mdLines.length) {
          const lt = mdLines[i].trim();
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
          mathLines.push(mdLines[i]);
          i += 1;
        }
        writeMathBox(mathLines.join('\n'));
        continue;
      }

      // Multi-line \[ ... \] display math block
      if (trimmed === '\\[' || (trimmed.startsWith('\\[') && !trimmed.endsWith('\\]'))) {
        const mathLines: string[] = [];
        const firstRest = trimmed.slice(2).trim();
        if (firstRest) mathLines.push(firstRest);
        i += 1;
        while (i < mdLines.length) {
          const lt = mdLines[i].trim();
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
          mathLines.push(mdLines[i]);
          i += 1;
        }
        writeMathBox(mathLines.join('\n'));
        continue;
      }

      // Single-line display equation ($$...$$, \[...\], or standalone single-$ equation line)
      if (
        (trimmed.startsWith('$$') && trimmed.endsWith('$$') && trimmed.length > 4) ||
        (trimmed.startsWith('\\[') && trimmed.endsWith('\\]') && trimmed.length > 4)
      ) {
        writeMathBox(trimmed.slice(2, -2));
        i += 1;
        continue;
      }
      if (
        trimmed.startsWith('$') &&
        trimmed.endsWith('$') &&
        trimmed.length > 3 &&
        !trimmed.slice(1, -1).includes('$') &&
        isLikelyInlineMath(trimmed.slice(1, -1).trim(), '') &&
        /[=<>]|\\frac|\\sum|\\int|\\prod|\\sqrt|\\begin|\\nabla|\\rightarrow|\\Rightarrow/.test(trimmed)
      ) {
        writeMathBox(trimmed.slice(1, -1));
        i += 1;
        continue;
      }

      // Fenced code block
      if (trimmed.startsWith('```')) {
        const lang = trimmed.slice(3).trim();
        const codeLines: string[] = [];
        i += 1;
        while (i < mdLines.length && !mdLines[i].trim().startsWith('```')) {
          codeLines.push(mdLines[i]);
          i += 1;
        }
        i += 1;

        doc.setFont('courier', 'normal');
        doc.setFontSize(8.2);
        const wrapped: string[] = [];
        for (const cl of codeLines) {
          const parts = doc.splitTextToSize(sanitizePdfText(cl), maxWidth - 22) as string[];
          wrapped.push(...(parts.length > 0 ? parts : [' ']));
        }
        const headerH = lang ? 13 : 0;
        const boxH = wrapped.length * 11 + 10 + headerH;
        ensureSpace(Math.min(boxH, 120));
        // If taller than remaining page, emit line by line inside subtle background chunks
        let cursor = 0;
        while (cursor < wrapped.length) {
          const avail = bottomLimit - y - 16;
          const maxLinesHere = Math.max(2, Math.floor(avail / 11));
          const chunk = wrapped.slice(cursor, cursor + maxLinesHere);
          const chH = chunk.length * 11 + 10 + (cursor === 0 ? headerH : 0);
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(marginX + 2, y, maxWidth - 4, chH, 3, 3, 'FD');
          let cy = y + 11;
          if (cursor === 0 && lang) {
            doc.setFont('helvetica', 'bold');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text(sanitizePdfText(lang.toUpperCase()), marginX + 10, cy);
            cy += 12;
          }
          doc.setFont('courier', 'normal');
          doc.setFontSize(8.2);
          doc.setTextColor(15, 23, 42);
          for (const ln of chunk) {
            doc.text(ln, marginX + 10, cy);
            cy += 11;
          }
          y += chH + 5;
          cursor += maxLinesHere;
          if (cursor < wrapped.length) {
            doc.addPage();
            y = 46;
          }
        }
        continue;
      }

      // Horizontal rule
      if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
        ensureSpace(10);
        doc.setDrawColor(226, 232, 240);
        doc.line(marginX, y + 3, pageWidth - marginX, y + 3);
        y += 10;
        i += 1;
        continue;
      }

      // Headings
      const h = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        const level = h[1].length;
        const text = stripInlineMd(h[2].trim());
        if (level === 1) {
          y += 8;
          ensureSpace(46);
          writeWrapped(text, { style: 'bold', size: 14.5, color: [15, 23, 42], gapAfter: 2 });
          doc.setDrawColor(79, 70, 229);
          doc.setLineWidth(1.2);
          doc.line(marginX, y - 2, pageWidth - marginX, y - 2);
          doc.setLineWidth(0.5);
          y += 6;
        } else if (level === 2) {
          y += 6;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(11.2);
          const hLines = doc.splitTextToSize(sanitizePdfText(text), maxWidth - 20) as string[];
          const boxH = hLines.length * 14 + 10;
          ensureSpace(boxH + 18);
          doc.setFillColor(238, 242, 255);
          doc.roundedRect(marginX, y, maxWidth, boxH, 3, 3, 'F');
          doc.setFillColor(79, 70, 229);
          doc.rect(marginX, y, 3.5, boxH, 'F');
          doc.setTextColor(15, 23, 42);
          let hy = y + 15;
          for (const hl of hLines) {
            doc.text(hl, marginX + 10, hy);
            hy += 14;
          }
          y += boxH + 7;
        } else if (level === 3) {
          y += 4;
          ensureSpace(26);
          writeWrapped(text, { style: 'bold', size: 10.6, color: [55, 48, 163], gapAfter: 2 });
        } else {
          y += 2;
          ensureSpace(20);
          writeWrapped(text, { style: 'bold', size: 9.8, color: [30, 41, 59], gapAfter: 1.5 });
        }
        i += 1;
        continue;
      }

      // Markdown table
      if (
        trimmed.includes('|') &&
        i + 1 < mdLines.length &&
        /^\|?[\s:|-]+\|[\s:|-]*$/.test(mdLines[i + 1].trim()) &&
        mdLines[i + 1].includes('-')
      ) {
        const splitRow = (ln: string) =>
          ln.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => stripInlineMd(c.trim()));
        const headers = splitRow(trimmed);
        i += 2;
        const rows: string[][] = [];
        while (i < mdLines.length && mdLines[i].trim().includes('|') && mdLines[i].trim().length > 0) {
          rows.push(splitRow(mdLines[i]));
          i += 1;
        }
        const colCount = Math.max(1, headers.length);
        const colW = maxWidth / colCount;

        const renderTableRow = (cells: string[], isHeader: boolean) => {
          doc.setFont('helvetica', isHeader ? 'bold' : 'normal');
          doc.setFontSize(8.5);
          const wrappedCells = headers.map((_, ci) =>
            doc.splitTextToSize(sanitizePdfText(cells[ci] ?? ''), colW - 10) as string[]
          );
          const maxLines = Math.max(1, ...wrappedCells.map((wc) => wc.length));
          const rowH = maxLines * 10.5 + 8;
          ensureSpace(rowH);
          if (isHeader) {
            doc.setFillColor(238, 242, 255);
            doc.rect(marginX, y, maxWidth, rowH, 'F');
          }
          doc.setDrawColor(203, 213, 225);
          doc.rect(marginX, y, maxWidth, rowH, 'S');
          doc.setTextColor(isHeader ? 30 : 51, isHeader ? 41 : 65, isHeader ? 59 : 85);
          wrappedCells.forEach((wc, ci) => {
            if (ci > 0) doc.line(marginX + ci * colW, y, marginX + ci * colW, y + rowH);
            wc.forEach((ln, li) => {
              doc.text(ln, marginX + ci * colW + 5, y + 11 + li * 10.5);
            });
          });
          y += rowH;
        };

        ensureSpace(28);
        renderTableRow(headers, true);
        for (const r of rows) renderTableRow(r, false);
        y += 6;
        continue;
      }

      // Blockquote
      if (trimmed.startsWith('>')) {
        const qText = stripInlineMd(trimmed.replace(/^>\s?/, ''));
        writeWrapped(`| ${qText}`, {
          style: 'italic',
          size: 9.2,
          indent: 8,
          color: [55, 48, 163],
          gapAfter: 2,
        });
        i += 1;
        continue;
      }

      // Bullet list item (preserving nested indentation)
      const expandedLine = rawLine.replace(/\t/g, '  ');
      const ulMatch = expandedLine.match(/^(\s*)[-*+]\s+(.*)$/);
      if (ulMatch) {
        const depth = Math.min(4, Math.floor(ulMatch[1].length / 2));
        const glyph = depth === 0 ? '* ' : depth === 1 ? '- ' : '> ';
        writeRichLine(ulMatch[2], {
          prefix: glyph,
          size: 9.4,
          indent: 10 + depth * 12,
          gapAfter: 1.5,
        });
        i += 1;
        continue;
      }

      // Numbered list item (preserving nested indentation)
      const olMatch = expandedLine.match(/^(\s*)(\d+\.)\s+(.*)$/);
      if (olMatch) {
        const depth = Math.min(4, Math.floor(olMatch[1].length / 2));
        writeRichLine(olMatch[3], {
          prefix: `${olMatch[2]} `,
          size: 9.4,
          indent: 10 + depth * 12,
          gapAfter: 1.5,
        });
        i += 1;
        continue;
      }

      // Plain paragraph
      writeRichLine(trimmed, { size: 9.5, gapAfter: 2.5 });
      i += 1;
    }
  } else {
  // ---- Units & Topics (structured fallback notes) ----
  for (const unit of noteSet.units) {
    ensureSpace(48);
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(marginX, y, maxWidth, 28, 4, 4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(15, 23, 42);
    doc.text(sanitizePdfText(`${unit.unitCode}: ${unit.unitTitle}`), marginX + 10, y + 18);
    y += 38;

    if (unit.overview) {
      writeWrapped(unit.overview, {
        style: 'italic',
        size: 9.5,
        color: [71, 85, 105],
        gapAfter: 6,
      });
    }

    for (const topic of unit.topics) {
      ensureSpace(40);
      writeWrapped(topic.topicTitle, {
        style: 'bold',
        size: 12,
        color: [67, 56, 202],
        gapAfter: 2,
      });

      if (topic.subtopicsCovered.length > 0) {
        writeWrapped(`Sub-topics: ${topic.subtopicsCovered.join(', ')}`, {
          size: 8.5,
          color: [100, 116, 139],
          gapAfter: 4,
        });
      }

      writeWrapped(topic.summary, { size: 10, gapAfter: 6 });

      // Dedicated Sub-Topic-by-Sub-Topic Coverage
      if (topic.subtopicNotes && topic.subtopicNotes.length > 0) {
        topic.subtopicNotes.forEach((sn, sIdx) => {
          ensureSpace(34);
          writeWrapped(`${sIdx + 1}. ${sn.subtopicTitle}`, {
            style: 'bold',
            size: 10.5,
            color: [15, 23, 42],
            gapAfter: 2,
          });
          if (sn.definition) {
            writeWrapped(`Definition: ${sn.definition}`, {
              style: 'italic',
              size: 9.5,
              indent: 10,
              color: [55, 48, 163],
              gapAfter: 2,
            });
          }
          writeWrapped(sn.explanation, {
            size: 9.5,
            indent: 10,
            color: [30, 41, 59],
            gapAfter: 2,
          });
          for (const kp of sn.keyPoints) {
            writeWrapped(`* ${kp}`, { size: 9, indent: 16, gapAfter: 1.5 });
          }
          if (sn.example) {
            ensureSpace(38);
            writeWrapped(`Example: ${sn.example.title}`, {
              style: 'bold',
              size: 9,
              indent: 10,
              color: [5, 150, 105],
              gapAfter: 2,
            });
            const rawLines = sn.example.content.split('\n');
            doc.setFont('courier', 'normal');
            doc.setFontSize(8.5);
            const wrappedCode: string[] = [];
            for (const rl of rawLines) {
              const parts = doc.splitTextToSize(sanitizePdfText(rl), maxWidth - 34) as string[];
              wrappedCode.push(...(parts.length > 0 ? parts : [' ']));
            }
            const boxH = wrappedCode.length * 11.5 + 10;
            ensureSpace(boxH + 4);
            doc.setFillColor(248, 250, 252);
            doc.setDrawColor(203, 213, 225);
            doc.roundedRect(marginX + 10, y, maxWidth - 16, boxH, 3, 3, 'FD');
            doc.setTextColor(15, 23, 42);
            let cy = y + 11.5;
            for (const cl of wrappedCode) {
              doc.text(cl, marginX + 18, cy);
              cy += 11.5;
            }
            y += boxH + 3;
            if (sn.example.explanation) {
              writeWrapped(sn.example.explanation, {
                style: 'italic',
                size: 8.5,
                indent: 12,
                color: [71, 85, 105],
                gapAfter: 3,
              });
            }
          }
          y += 4;
        });
      }

      // Topic-level Definitions (skip duplicating if subtopicNotes already rendered definitions)
      if (topic.definitions.length > 0 && (!topic.subtopicNotes || topic.subtopicNotes.length === 0)) {
        ensureSpace(24);
        writeWrapped('Key Definitions', {
          style: 'bold',
          size: 9.5,
          color: [15, 23, 42],
          gapAfter: 2,
        });
        for (const def of topic.definitions) {
          writeWrapped(`- ${def.term}: ${def.definition}`, {
            size: 9.5,
            indent: 8,
            color: [30, 41, 59],
            gapAfter: 2,
          });
        }
        y += 4;
      }

      // Key Points
      if (topic.keyPoints.length > 0) {
        ensureSpace(22);
        writeWrapped('Key Takeaways', {
          style: 'bold',
          size: 9.5,
          color: [15, 23, 42],
          gapAfter: 2,
        });
        for (const kp of topic.keyPoints) {
          writeWrapped(`* ${kp}`, { size: 9.5, indent: 8, gapAfter: 2 });
        }
        y += 4;
      }

      // Worked Examples / Code
      if (topic.examples.length > 0) {
        for (const ex of topic.examples) {
          ensureSpace(44);
          writeWrapped(`Example: ${ex.title}`, {
            style: 'bold',
            size: 9.5,
            color: [5, 150, 105],
            gapAfter: 3,
          });

          const rawCodeLines = ex.content.split('\n');
          doc.setFont('courier', 'normal');
          doc.setFontSize(8.5);
          const wrappedCode: string[] = [];
          for (const rawLine of rawCodeLines) {
            const parts = doc.splitTextToSize(sanitizePdfText(rawLine), maxWidth - 24) as string[];
            wrappedCode.push(...(parts.length > 0 ? parts : [' ']));
          }
          const codeBoxH = wrappedCode.length * 12 + 12;
          ensureSpace(codeBoxH + 6);
          doc.setFillColor(248, 250, 252);
          doc.setDrawColor(203, 213, 225);
          doc.roundedRect(marginX + 4, y, maxWidth - 8, codeBoxH, 3, 3, 'FD');
          doc.setTextColor(15, 23, 42);
          let cy = y + 13;
          for (const cl of wrappedCode) {
            doc.text(cl, marginX + 12, cy);
            cy += 12;
          }
          y += codeBoxH + 4;

          if (ex.explanation) {
            writeWrapped(ex.explanation, {
              style: 'italic',
              size: 9,
              indent: 8,
              color: [71, 85, 105],
              gapAfter: 4,
            });
          }
        }
      }

      // Exam Tips
      if (topic.examTips.length > 0) {
        ensureSpace(22);
        writeWrapped('Exam Tips', {
          style: 'bold',
          size: 9.5,
          color: [180, 83, 9],
          gapAfter: 2,
        });
        for (const tip of topic.examTips) {
          writeWrapped(`! ${tip}`, {
            size: 9.5,
            indent: 8,
            color: [120, 53, 15],
            gapAfter: 2,
          });
        }
        y += 4;
      }

      // Practice Questions
      if (topic.practiceQuestions && topic.practiceQuestions.length > 0) {
        ensureSpace(22);
        writeWrapped('Practice Questions', {
          style: 'bold',
          size: 9.5,
          color: [15, 23, 42],
          gapAfter: 2,
        });
        topic.practiceQuestions.forEach((pq, i) => {
          writeWrapped(`${i + 1}. ${pq}`, { size: 9.5, indent: 8, gapAfter: 2 });
        });
      }

      // Subtle divider between topics
      y += 4;
      ensureSpace(12);
      doc.setDrawColor(226, 232, 240);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 12;
    }
  }
  }

  // ---- Page Numbers Footer ----
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      sanitizePdfText(`SyllabFlow AI Notes  |  ${noteSet.subjectCode}`),
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX - 55, pageHeight - 22);
  }

  return doc;
}

export function downloadNotesAsPdf(noteSet: GeneratedNoteSet): string {
  const doc = buildNotesPdfDocument(noteSet);
  const slug = noteSet.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'study-notes'}.pdf`;
  doc.save(filename);
  return filename;
}

export function downloadNotesAsMarkdown(noteSet: GeneratedNoteSet): string {
  const md = noteSet.markdown?.trim()
    ? normalizeProseMath(dedupeUnitHeadings(noteSet.markdown))
    : `# ${noteSet.title}\n\n` +
    noteSet.units
      .map(
        (u) =>
          `## ${u.unitCode}: ${u.unitTitle}\n\n` +
          u.topics
            .map(
              (t) =>
                `### ${t.topicTitle}\n\n${t.summary}\n\n` +
                (t.subtopicNotes?.length
                  ? t.subtopicNotes
                      .map(
                        (sn) =>
                          `#### ${sn.subtopicTitle}\n` +
                          (sn.definition ? `**Definition:** ${sn.definition}\n\n` : '') +
                          `${sn.explanation}\n\n` +
                          sn.keyPoints.map((k) => `- ${k}`).join('\n') +
                          (sn.example
                            ? `\n\n**Example — ${sn.example.title}:**\n\`\`\`\n${sn.example.content}\n\`\`\``
                            : '')
                      )
                      .join('\n\n')
                  : '')
            )
            .join('\n\n')
      )
      .join('\n\n');
  const slug = noteSet.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const filename = `${slug || 'study-notes'}.md`;
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
