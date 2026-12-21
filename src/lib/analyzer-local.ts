import type {
  AnalyzedSyllabusResult,
  DifficultyLevel,
  PriorityLevel,
  SubTopic,
  SyllabusUnit,
  Topic,
} from '@/types/academic';
import { matchResourcesForTopic } from './resources-catalog';
import { generateRoadmap } from './roadmap';
import { generateId } from './utils';

const UNIT_HEADER_RE =
  /^\s*(?:#{1,3}\s*)?(?:unit|module|chapter|section|part|week|topic\s*group)\s*[-–:]?\s*([IVXLC]+|\d+)(?:\s*[:.\-–—]\s*(.*))?$/i;

const NUMBERED_HEADER_RE = /^\s*(\d+)\s*\.\s+([A-Z][^.;]{4,80})(?::|\s*\(\s*\d+\s*(?:hrs?|hours?|%)\s*\))?\s*$/i;
const WEIGHTAGE_RE = /(\d{1,3})\s*%/;
const HOURS_RE = /(\d{1,2})\s*(?:hrs?|hours?|lectures?)/i;

function inferDifficulty(title: string, unitIndex: number, totalUnits: number): DifficultyLevel {
  const lower = title.toLowerCase();
  if (
    /intro|overview|basic|fundamental|concept|definition|history|syntax|terminology|types of|need for/.test(
      lower
    )
  ) {
    return 'foundational';
  }
  if (
    /advanced|optimization|dynamic programming|np-complete|distributed|concurrency|aries|b\+?\s*tree|red[- ]black|avl|theorem|proof|cryptograph|transformer|attention|kernel|compiler|pipeline|congestion|turing|undecid/.test(
      lower
    )
  ) {
    return 'advanced';
  }
  if (unitIndex === 0 && totalUnits > 2) return 'foundational';
  if (unitIndex >= totalUnits - 1 && totalUnits > 3) return 'advanced';
  return 'core';
}

function inferPriority(title: string, unitWeightage?: number): PriorityLevel {
  const lower = title.toLowerCase();
  if (unitWeightage !== undefined && unitWeightage >= 25) return 'high';
  if (
    /algorithm|scheduling|deadlock|normaliz|acid|transaction|indexing|tcp|routing|subnet|tree|graph|dynamic|greedy|hash|sort|paging|virtual memory|sql|join|security|complexity|big o|neural|regression/.test(
      lower
    )
  ) {
    return 'high';
  }
  if (/history|overview|case study|future|ethics|summary|introduction to/.test(lower)) {
    return 'low';
  }
  return 'medium';
}

function inferHours(title: string, difficulty: DifficultyLevel): number {
  const match = title.match(HOURS_RE);
  if (match) {
    const val = Number(match[1]);
    if (val >= 0.5 && val <= 16) return val;
  }
  const wordCount = title.split(/\s+/).length;
  const base = difficulty === 'foundational' ? 1.5 : difficulty === 'core' ? 2.5 : 3.5;
  return Math.min(6, base + (wordCount > 6 ? 0.5 : 0));
}

function cleanTopicTitle(raw: string): string {
  return raw
    .replace(/^[-*•–—\d.)\s]+/, '')
    .replace(/\s*\(\s*\d+\s*(?:hrs?|hours?|lectures?|%)\s*\)\s*$/i, '')
    .replace(/[:;.,\s]+$/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ExtractedTopicSpec {
  title: string;
  subtopics: string[];
}

function extractParentheticalSubtopics(text: string): { main: string; subs: string[] } {
  const match = text.match(/^(.*?)\s*\(([^()]{4,140})\)\s*$/);
  if (!match) return { main: text, subs: [] };
  const inner = match[2].trim();
  // Ignore hour/credit/percentage tags
  if (/^\d+\s*(?:hrs?|hours?|lectures?|credits?|%)$/i.test(inner)) {
    return { main: match[1].trim(), subs: [] };
  }
  const subs = inner
    .split(/\s*(?:,|;|\/|\band\b|\b&\b)\s*/i)
    .map(cleanTopicTitle)
    .filter((s) => s.length >= 2);
  if (subs.length >= 2) {
    return { main: cleanTopicTitle(match[1]), subs };
  }
  return { main: text, subs: [] };
}

const TABLE_META_LINE_RE =
  /^\s*(?:\d+\s+CO\d+\b.*|(?:CO|PO|PSO|BL|L)\d+(?:\s*[,/-]\s*(?:CO|PO|PSO|BL|L)\d+)*(?:\s+.*)?|\d+\s+\d+\s*[–-]\s*\d+\s+(?:Remember|Understand|Apply|Analyze|Analyse|Evaluate|Create)\b.*|(?:Remember|Understand|Apply|Analyze|Analyse|Evaluate|Create)\s*|P\s*a\s*g\s*e\s+\d+\s*\|\s*\d+.*)$/i;

const TRAILING_SECTION_RE =
  /^\s*(?:suggested\s+readings?(?:\s+and\s+references?)?|reference\s+books?|text\s*books?|list\s+of\s+(?:programs|experiments|practicals)|s\.?\s*no\.?\s+program)\b/i;

function isSyllabusTableMetadataLine(line: string): boolean {
  const trimmed = line.replace(/\s+/g, ' ').trim();
  if (!trimmed) return true;
  if (/^\d+$/.test(trimmed)) return true;
  if (/^Curriculum\s+and\s+Credit\s+Framework/i.test(trimmed)) return true;
  if (/^P\s*a\s*g\s*e\s+\d+/i.test(trimmed)) return true;
  if (/^Content\s+Contact\s+Hours\b/i.test(trimmed)) return true;
  if (TABLE_META_LINE_RE.test(trimmed)) return true;
  if (/^(?:remember|understand|apply|analyze|analyse|evaluate|create)[,;.\s]*$/i.test(trimmed)) {
    return true;
  }
  if (/^(?:hours|hrs|co|course\s*outcome|weeks|bloom'?s?\s*level)\b/i.test(trimmed) && trimmed.split(/\s+/).length <= 6) {
    return true;
  }
  return false;
}

function mergeWrappedUnitLines(lines: string[]): string[] {
  const merged: string[] = [];
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line || isSyllabusTableMetadataLine(line)) continue;

    const isBullet = /^[-*•–—]\s+/.test(line) || /^\d+[.)]\s+/.test(line);
    const hasColonHeader = /^[^:,]{3,45}:\s+\S+/.test(line);

    if (merged.length > 0 && !isBullet && !hasColonHeader) {
      const prev = merged[merged.length - 1];
      const prevEndsCommaOrConnector = /[,&(]$|\b(?:and|or|of|in|to|for|with)$/i.test(prev);
      const currStartsLower = /^[a-z]/.test(line);
      const prevIsLongClause = prev.includes(',') && !/[.;]$/.test(prev);
      if (prevEndsCommaOrConnector || currStartsLower || prevIsLongClause) {
        merged[merged.length - 1] = `${prev} ${line}`.replace(/\s+/g, ' ');
        continue;
      }
    }

    merged.push(line);
  }
  return merged;
}

function splitTopicsAndSubtopicsFromLine(
  line: string,
  unitContext?: { title: string; hasExplicitHeader: boolean }
): ExtractedTopicSpec[] {
  const trimmed = line.trim();
  if (!trimmed || isSyllabusTableMetadataLine(trimmed)) return [];

  const isBulleted = /^[-*•–—]\s+/.test(trimmed) || /^\d+[.)]\s+/.test(trimmed);
  const withoutBullet = trimmed.replace(/^[-*•–—]\s+/, '').replace(/^\d+[.)]\s+/, '');
  // Strip trailing "(3 hrs)" before checking subtopics
  const noHours = withoutBullet
    .replace(/\s*\(\s*\d+(?:\.\d+)?\s*(?:hrs?|hours?|lectures?|%)\s*\)\s*$/i, '')
    .trim();

  // Case 1: "Topic Title: sub1, sub2, sub3"
  const colonIdx = noHours.indexOf(':');
  if (colonIdx > 2 && colonIdx < 48 && !noHours.slice(0, colonIdx).includes(',')) {
    const main = cleanTopicTitle(noHours.slice(0, colonIdx));
    const after = noHours.slice(colonIdx + 1).trim();
    if (after.length > 2) {
      const subItems = after
        .split(/\s*(?:;|,(?![^(]*\))|\||\band\b(?=\s+[A-Z0-9])|\s&\s)\s*/)
        .map(cleanTopicTitle)
        .filter((t) => t.length >= 2 && t.length <= 100);
      if (subItems.length >= 2) {
        return [{ title: main, subtopics: subItems }];
      }
      if (subItems.length === 1) {
        return [{ title: `${main}: ${subItems[0]}`, subtopics: [] }];
      }
    }
  }

  // Case 2: Bulleted topic line — keep as 1 cohesive topic and extract comma/&/parenthetical items as subtopics
  if (isBulleted) {
    const paren = extractParentheticalSubtopics(noHours);
    if (paren.subs.length >= 2) {
      return [{ title: paren.main, subtopics: paren.subs }];
    }
    const commaParts = noHours
      .split(/\s*(?:;|,(?![^(]*\))|\||\s&\s)\s*/)
      .map(cleanTopicTitle)
      .filter((t) => t.length >= 2 && t.length <= 100);
    if (commaParts.length >= 2) {
      return [{ title: cleanTopicTitle(noHours), subtopics: commaParts }];
    }
    const single = cleanTopicTitle(noHours);
    return single.length >= 3 ? [{ title: single, subtopics: [] }] : [];
  }

  // Case 3: Unbulleted comma-separated syllabus paragraph inside an explicit Unit
  // e.g. "Unit-1: Introduction & Data Structures" -> "Python basics, syntax, data types, ..."
  // Preserve EVERY comma-separated term verbatim as subtopics under the Unit/topic!
  const semiParts = noHours.split(/\s*(?:;|\|)\s*/).filter(Boolean);
  if (unitContext?.hasExplicitHeader) {
    if (semiParts.length >= 2) {
      return semiParts.map((part) => {
        const subItems = part
          .split(/\s*,\s*(?![^(]*\))/)
          .map(cleanTopicTitle)
          .filter((t) => t.length >= 2 && t.length <= 100);
        if (subItems.length >= 2) {
          return { title: cleanTopicTitle(part), subtopics: subItems };
        }
        return { title: cleanTopicTitle(part), subtopics: [] };
      });
    }

    const commaItems = noHours
      .split(/\s*,\s*(?![^(]*\))/)
      .map(cleanTopicTitle)
      .filter((t) => t.length >= 2 && t.length <= 100);
    if (commaItems.length >= 3) {
      return [
        {
          title: unitContext.title,
          subtopics: commaItems,
        },
      ];
    }
  }

  // Case 4: Unstructured comma/semicolon-separated line -> split into individual topics
  const parts = noHours.split(/\s*(?:;|,(?![^(]*\))|\|)\s*/);
  return parts
    .map((p) => cleanTopicTitle(p))
    .filter((p) => p.length >= 3 && p.length <= 140)
    .map((p) => {
      const paren = extractParentheticalSubtopics(p);
      return { title: paren.main || p, subtopics: paren.subs };
    });
}

/**
 * Deterministic, zero-key local syllabus analyzer that extracts units, subtopics,
 * difficulty, priority, estimated hours, week-by-week roadmap, and curated world-class resources.
 */
export function analyzeSyllabusLocally(input: {
  rawText: string;
  subjectName?: string;
  subjectCode?: string;
  credits?: number;
  weeksAvailable?: number;
  hoursPerWeek?: number;
}): AnalyzedSyllabusResult {
  const normalized = input.rawText
    .replace(/\r\n/g, '\n')
    .replace(/\s*[●▪◆]\s*/g, '\n- ')
    .trim();
  const lines = normalized.split('\n').map((l) => l.trim()).filter(Boolean);

  let detectedName = input.subjectName?.trim() || '';
  let detectedCode = input.subjectCode?.trim() || '';
  let credits = input.credits ?? 4;

  // Attempt to detect course code / name from first few lines
  if (!detectedName || !detectedCode) {
    for (const line of lines.slice(0, 4)) {
      if (UNIT_HEADER_RE.test(line)) break;
      const codeMatch = line.match(/\b([A-Z]{2,5}[-\s]?\d{3}[A-Z]?)\b/);
      if (codeMatch && !detectedCode) {
        detectedCode = codeMatch[1].replace(/\s+/g, '');
      }
      if (!detectedName && line.length >= 4 && line.length <= 80 && !/^(syllabus|course|credits|objectives)/i.test(line)) {
        detectedName = line
          .replace(/\b[A-Z]{2,5}[-\s]?\d{3}[A-Z]?\b/, '')
          .replace(/^[:\-–—|\s]+/, '')
          .replace(/[:\-–—|\s]+$/, '')
          .trim();
      }
      const credMatch = line.match(/(\d)\s*credits?/i);
      if (credMatch) {
        credits = Math.min(8, Math.max(1, Number(credMatch[1])));
      }
    }
  }

  const subjectName = detectedName || 'Untitled Subject';
  const subjectCode =
    detectedCode ||
    subjectName
      .split(/\s+/)
      .filter((w) => w.length > 2)
      .slice(0, 3)
      .map((w) => w[0].toUpperCase())
      .join('') + '-101';

  interface RawUnit {
    code: string;
    title: string;
    hasExplicitHeader: boolean;
    weightage?: number;
    lines: string[];
  }

  const rawUnits: RawUnit[] = [];
  let current: RawUnit | null = null;
  let pendingWrappedUnitTitle = false;
  const hasAnyExplicitUnit = lines.some((l) => UNIT_HEADER_RE.test(l));

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;

    // Stop collecting unit topics once we hit Suggested Readings / Programs / Lab lists
    if (current && TRAILING_SECTION_RE.test(line)) {
      break;
    }

    // Skip meta boilerplate lines
    if (/^(course\s*(name|code|title|objectives?|outcomes?)|prerequisites?|textbooks?|references?|credits?)\s*[:\-]/i.test(line) && !current) {
      continue;
    }

    const unitMatch = line.match(UNIT_HEADER_RE);
    if (unitMatch) {
      const code = `Unit ${unitMatch[1].toUpperCase()}`;
      const rest = (unitMatch[2] || '').trim();
      const wMatch = rest.match(WEIGHTAGE_RE);
      const cleanTitle = rest
        .replace(/\(\s*\d+\s*(?:hrs?|hours?|lectures?|%)\s*\)/gi, '')
        .replace(/\s*[-–—]\s*\d+\s*(?:hrs?|hours?|%)\s*$/i, '')
        .replace(/[,;:\s]+$/, '')
        .trim();

      current = {
        code,
        title: cleanTitle || `${code} Core Concepts`,
        hasExplicitHeader: true,
        weightage: wMatch ? Number(wMatch[1]) : undefined,
        lines: [],
      };
      rawUnits.push(current);
      pendingWrappedUnitTitle = /[&/]$|\band$/i.test(current.title);
      continue;
    }

    // Handle unit title wrapped across 2 lines (e.g., "Unit-5: Web Development with Flask &\nIntegration")
    if (
      current &&
      pendingWrappedUnitTitle &&
      current.lines.length === 0 &&
      line.length <= 45 &&
      !line.includes(',') &&
      !isSyllabusTableMetadataLine(line)
    ) {
      current.title = `${current.title} ${line}`.replace(/\s+/g, ' ').trim();
      pendingWrappedUnitTitle = false;
      continue;
    }
    pendingWrappedUnitTitle = false;

    const numMatch = !line.includes(',') && line.match(NUMBERED_HEADER_RE);
    if (!hasAnyExplicitUnit && numMatch && (!current || current.lines.length > 0)) {
      const code = `Unit ${numMatch[1]}`;
      const wMatch = numMatch[2].match(WEIGHTAGE_RE);
      current = {
        code,
        title: numMatch[2].replace(/[,;:\s]+$/, '').trim(),
        hasExplicitHeader: true,
        weightage: wMatch ? Number(wMatch[1]) : undefined,
        lines: [],
      };
      rawUnits.push(current);
      continue;
    }

    if (!current) {
      // If document uses explicit Unit headers, skip preamble (Course Overview, COs, PO matrix)
      if (hasAnyExplicitUnit) {
        continue;
      }
      // Ignore header line if it matches the detected subject name
      if (line.toLowerCase().includes(subjectName.toLowerCase()) && line.length < 90) {
        continue;
      }
      current = {
        code: 'Unit 1',
        title: 'Core Syllabus Topics',
        hasExplicitHeader: false,
        lines: [],
      };
      rawUnits.push(current);
    }

    current.lines.push(line);
  }

  // Fallback: if single unit ended up with zero lines, parse the whole text as topics
  if (rawUnits.length === 0) {
    rawUnits.push({
      code: 'Unit 1',
      title: `${subjectName} Fundamentals`,
      hasExplicitHeader: false,
      lines,
    });
  }

  const totalUnits = rawUnits.length;
  const units: SyllabusUnit[] = rawUnits.map((ru, uIdx) => {
    const topicSpecs: ExtractedTopicSpec[] = [];
    const seen = new Map<string, number>();
    const mergedLines = mergeWrappedUnitLines(ru.lines);

    for (const ln of mergedLines) {
      for (const spec of splitTopicsAndSubtopicsFromLine(ln, {
        title: ru.title,
        hasExplicitHeader: ru.hasExplicitHeader,
      })) {
        const key = spec.title.toLowerCase();
        const existingIdx = seen.get(key);
        if (existingIdx === undefined) {
          seen.set(key, topicSpecs.length);
          topicSpecs.push(spec);
        } else if (spec.subtopics.length > 0) {
          const merged = new Set([
            ...topicSpecs[existingIdx].subtopics,
            ...spec.subtopics,
          ]);
          topicSpecs[existingIdx].subtopics = Array.from(merged);
        }
      }
    }

    // Ensure every unit has at least one meaningful topic
    if (topicSpecs.length === 0) {
      topicSpecs.push({ title: ru.title, subtopics: [] });
    }

    const topics: Topic[] = topicSpecs.map((spec) => {
      const difficulty = inferDifficulty(spec.title, uIdx, totalUnits);
      const priority = inferPriority(spec.title, ru.weightage);
      const baseHours = inferHours(spec.title, difficulty);
      const estimatedHours =
        spec.subtopics.length > 3
          ? Math.min(12, Math.max(baseHours, Math.round(spec.subtopics.length * 0.5 * 2) / 2))
          : baseHours;
      const resources = matchResourcesForTopic(spec.title, subjectName, ru.title, 3);
      const subtopics: SubTopic[] | undefined =
        spec.subtopics.length > 0
          ? spec.subtopics.map((stTitle) => ({
              id: generateId('subt'),
              title: stTitle,
              completed: false,
            }))
          : undefined;

      return {
        id: generateId('top'),
        title: spec.title,
        description: `Understand ${spec.title}, practice core problems, and review exam-relevant derivations.`,
        status: 'todo',
        difficulty,
        priority,
        estimatedHours,
        subtopics,
        resources,
      };
    });

    // Distribute even weightage if none specified
    const weightage =
      ru.weightage !== undefined
        ? ru.weightage
        : Math.round(100 / Math.max(1, totalUnits));

    return {
      id: generateId('unit'),
      code: ru.code,
      title: ru.title,
      description: `${topics.length} extracted topics covering ${ru.title}.`,
      weightage,
      topics,
    };
  });

  const totalTopics = units.reduce((acc, u) => acc + u.topics.length, 0);
  const totalHours = units.reduce(
    (acc, u) => acc + u.topics.reduce((a, t) => a + t.estimatedHours, 0),
    0
  );
  const recommendedWeeks =
    input.weeksAvailable ??
    Math.max(2, Math.min(12, Math.ceil(totalHours / Math.max(2, input.hoursPerWeek ?? 6))));

  const { roadmap, updatedUnits } = generateRoadmap(units, {
    weeksAvailable: recommendedWeeks,
    hoursPerWeek: input.hoursPerWeek,
    strategy: 'balanced',
  });

  const highPriorityCount = updatedUnits.reduce(
    (acc, u) => acc + u.topics.filter((t) => t.priority === 'high').length,
    0
  );

  return {
    subjectName,
    subjectCode,
    credits,
    summary: `Analyzed ${updatedUnits.length} unit${updatedUnits.length === 1 ? '' : 's'} with ${totalTopics} topics (~${Math.round(totalHours)} study hours). Matched curated MIT OCW, NPTEL, textbooks, and interactive practice resources.`,
    recommendedWeeks,
    providerUsed: 'local:smart-analyzer',
    usedFallback: false,
    units: updatedUnits,
    roadmap,
    keyTakeaways: [
      `${highPriorityCount} high-priority exam topics flagged for extra focus.`,
      `Suggested pace: ~${Math.max(1, Math.round((totalHours / recommendedWeeks) * 10) / 10)} hours/week across ${recommendedWeeks} weeks.`,
      `Every topic comes paired with verified free, world-class learning resources.`,
      `Connect Gemini, OpenAI, Claude, Groq, or Ollama anytime in Settings for deeper AI syllabus decomposition.`,
    ],
  };
}

const SUBJECT_BOUNDARY_RE =
  /^\s*(?:(?:course|subject)\s*(?:title|name|code)?\s*[:\-–]\s*.+|(?:#{1,2}\s*)?[A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?\s*[:\-–—\s]\s*[A-Za-z].{2,80})$/i;

/**
 * Splits a combined multi-subject syllabus document (e.g., full-semester PDF)
 * into individual subject text chunks. Returns a single-element array for
 * standard single-subject syllabi.
 */
export function splitSyllabusIntoSubjects(rawText: string): Array<{
  rawText: string;
  hintName?: string;
  hintCode?: string;
}> {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const sections: Array<{ lines: string[]; hintName?: string; hintCode?: string }> = [];
  let current: { lines: string[]; hintName?: string; hintCode?: string } = { lines: [] };
  let sawUnitOne = false;
  let maxUnitSeen = 0;

  const parseHeaderHint = (line: string): { code?: string; name?: string } => {
    const trimmed = line.replace(/^#{1,3}\s*/, '').trim();
    const cleaned = trimmed.replace(/^(?:course|subject)\s*(?:title|name|code)?\s*[:\-–]\s*/i, '').trim();
    const codeMatch = cleaned.match(/\b([A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?)\b/);
    const code = codeMatch ? codeMatch[1].replace(/\s+/g, '') : undefined;
    const name = cleaned
      .replace(/\b[A-Z]{2,5}[-\s]?\d{2,4}[A-Z]?\b/, '')
      .replace(/\(\s*\d+\s*credits?\s*\)/i, '')
      .replace(/^[:\-–—|\s]+/, '')
      .replace(/[:\-–—|\s]+$/, '')
      .trim();
    return {
      code,
      name: name.length >= 3 ? name : undefined,
    };
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      current.lines.push(rawLine);
      continue;
    }

    const isUnitHeader = UNIT_HEADER_RE.exec(line);
    const isSubjectLine =
      !isUnitHeader &&
      line.length <= 110 &&
      SUBJECT_BOUNDARY_RE.test(line) &&
      // Avoid matching random short acronyms inside a topic list
      !/^[-*•]/.test(line);

    const hasSubstantialContent = current.lines.filter((l) => l.trim().length > 0).length >= 3;

    if (isSubjectLine && hasSubstantialContent && sawUnitOne) {
      sections.push(current);
      const hint = parseHeaderHint(line);
      current = { lines: [rawLine], hintName: hint.name, hintCode: hint.code };
      sawUnitOne = false;
      maxUnitSeen = 0;
      continue;
    }

    if (isUnitHeader) {
      const unitToken = isUnitHeader[1].toUpperCase();
      const isOne = unitToken === '1' || unitToken === 'I';
      const unitNum =
        /^\d+$/.test(unitToken)
          ? Number(unitToken)
          : unitToken === 'I'
            ? 1
            : unitToken === 'II'
              ? 2
              : unitToken === 'III'
                ? 3
                : unitToken === 'IV'
                  ? 4
                  : unitToken === 'V'
                    ? 5
                    : 6;

      // Repeated Unit 1 after Unit 2+ strongly signals a new subject block
      if (isOne && maxUnitSeen >= 2 && hasSubstantialContent) {
        // Carry over a trailing heading line right before this Unit 1 if it looks like a subject title
        const nonEmptyIdx = [...current.lines]
          .map((l, i) => ({ l: l.trim(), i }))
          .filter((x) => x.l.length > 0);
        const lastNonEmpty = nonEmptyIdx[nonEmptyIdx.length - 1];
        let carried: string[] = [];
        let hint: { code?: string; name?: string } = {};
        if (lastNonEmpty && lastNonEmpty.l.length <= 90 && !/^[-*•]/.test(lastNonEmpty.l)) {
          carried = [current.lines[lastNonEmpty.i]];
          hint = parseHeaderHint(lastNonEmpty.l);
          current.lines = current.lines.slice(0, lastNonEmpty.i);
        }
        sections.push(current);
        current = { lines: [...carried, rawLine], hintName: hint.name, hintCode: hint.code };
        sawUnitOne = true;
        maxUnitSeen = 1;
        continue;
      }

      if (isOne) sawUnitOne = true;
      if (unitNum > maxUnitSeen) maxUnitSeen = unitNum;
    }

    current.lines.push(rawLine);
  }

  if (current.lines.some((l) => l.trim().length > 0)) {
    sections.push(current);
  }

  const valid = sections
    .map((s) => ({
      rawText: s.lines.join('\n').trim(),
      hintName: s.hintName,
      hintCode: s.hintCode,
    }))
    .filter((s) => s.rawText.length >= 15);

  if (valid.length === 0) {
    return [{ rawText: normalized }];
  }
  return valid;
}
