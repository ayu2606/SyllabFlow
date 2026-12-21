import type {
  AnalyzedSyllabusResult,
  GeneratedNoteSet,
  LearningResource,
  LLMConfig,
  LLMProviderId,
  ModelInfo,
  NoteScope,
  NoteStyle,
  Subject,
} from '@/types/academic';
import { analyzeSyllabusLocally, splitSyllabusIntoSubjects } from './analyzer-local';
import { generateNotesLocally } from './notes-generator';
import { chunkHasUnitHeading, dedupeUnitHeadings, normalizeProseMath } from './notes-markdown';
import { extractTextFromPdf } from './pdf';
import { matchResourcesForTopic } from './resources-catalog';
import { generateRoadmap } from './roadmap';
import { generateId } from './utils';

export interface ServerHealthInfo {
  ok: boolean;
  envKeys: Record<string, boolean>;
  ollamaBaseUrl: string;
}

export async function fetchServerHealth(): Promise<ServerHealthInfo | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as ServerHealthInfo;
  } catch {
    return null;
  }
}

export async function fetchLiveModels(params: {
  provider: LLMProviderId;
  apiKey?: string;
  baseUrl?: string;
}): Promise<{ ok: boolean; models: ModelInfo[]; error?: string }> {
  if (params.provider === 'local') {
    return {
      ok: true,
      models: [
        {
          id: 'smart-analyzer-v1',
          name: 'Smart Local Analyzer (Offline)',
          description: 'Built-in deterministic parser paired with curated world-class resources.',
          isFree: true,
        },
      ],
    };
  }
  try {
    const res = await fetch('/api/models', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.ok) {
      return {
        ok: false,
        models: [],
        error: data?.error || `Failed to fetch models (${res.status}).`,
      };
    }
    return {
      ok: true,
      models: Array.isArray(data.models) ? (data.models as ModelInfo[]) : [],
    };
  } catch (err) {
    return {
      ok: false,
      models: [],
      error: err instanceof Error ? err.message : 'Unable to reach /api/models endpoint.',
    };
  }
}

export async function testLlmConnection(llmConfig: LLMConfig): Promise<{ ok: boolean; message: string; latencyMs?: number }> {
  if (llmConfig.provider === 'local') {
    return { ok: true, message: 'Built-in Smart Analyzer is active (works offline, no API key needed).' };
  }
  try {
    const res = await fetch('/api/test-llm', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ llmConfig }),
    });
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      message: data.message || (data.ok ? 'Connected!' : 'Connection failed'),
      latencyMs: data.latencyMs,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Unable to reach local API proxy',
    };
  }
}

export async function analyzeSyllabusWithLlm(params: {
  rawText: string;
  subjectName?: string;
  subjectCode?: string;
  credits?: number;
  weeksAvailable?: number;
  hoursPerWeek?: number;
  llmConfig: LLMConfig;
}): Promise<AnalyzedSyllabusResult> {
  // Fast local path
  if (params.llmConfig.provider === 'local') {
    return analyzeSyllabusLocally({
      rawText: params.rawText,
      subjectName: params.subjectName,
      subjectCode: params.subjectCode,
      credits: params.credits,
      weeksAvailable: params.weeksAvailable,
      hoursPerWeek: params.hoursPerWeek,
    });
  }

  try {
    const res = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });

    const data = await res.json();

    if (!res.ok || !data.ok || !data.result) {
      const local = analyzeSyllabusLocally({
        rawText: params.rawText,
        subjectName: params.subjectName,
        subjectCode: params.subjectCode,
        credits: params.credits,
        weeksAvailable: params.weeksAvailable,
        hoursPerWeek: params.hoursPerWeek,
      });
      return {
        ...local,
        usedFallback: true,
        fallbackReason: data?.error || `LLM request failed (${res.status}). Used built-in Smart Analyzer instead.`,
      };
    }

    // Ensure every topic has IDs, curated backup resources if LLM returned fewer, and valid roadmap
    const serverRes = data.result as {
      subjectName: string;
      subjectCode: string;
      credits: number;
      summary: string;
      recommendedWeeks: number;
      keyTakeaways: string[];
      units: Array<{
        code?: string;
        title: string;
        description?: string;
        weightage?: number;
        topics: Array<{
          title: string;
          description?: string;
          difficulty: 'foundational' | 'core' | 'advanced';
          priority: 'low' | 'medium' | 'high';
          estimatedHours: number;
          prerequisites?: string[];
          subtopics?: string[];
          resources?: Array<{
            title: string;
            url: string;
            provider: string;
            type: LearningResource['type'];
            level: LearningResource['level'];
            free?: boolean;
            estimatedMinutes?: number;
            why: string;
          }>;
        }>;
      }>;
    };

    const localVerbatim = analyzeSyllabusLocally({
      rawText: params.rawText,
      subjectName: serverRes.subjectName || params.subjectName,
      subjectCode: serverRes.subjectCode || params.subjectCode,
      credits: serverRes.credits || params.credits,
    });

    const normalizedUnits = serverRes.units.map((u, idx) => {
      const localUnit =
        localVerbatim.units.find(
          (lu) => lu.code?.toLowerCase() === (u.code || `Unit ${idx + 1}`).toLowerCase()
        ) || localVerbatim.units[idx];

      const localSubtopicsPool = (localUnit?.topics || []).flatMap((lt) => lt.subtopics || []);

      return {
        id: generateId('unit'),
        code: u.code || `Unit ${idx + 1}`,
        title: u.title,
        description: u.description,
        weightage: u.weightage,
        topics: u.topics.map((t, tIdx) => {
          const aiResources: LearningResource[] = (t.resources || [])
            .filter((r) => /^https?:\/\//i.test(r.url))
            .map((r) => ({
              id: generateId('res'),
              title: r.title,
              url: r.url,
              provider: r.provider,
              type: r.type,
              level: r.level,
              free: r.free ?? true,
              estimatedMinutes: r.estimatedMinutes,
              why: r.why,
              isAiGenerated: true,
            }));

          const resources =
            aiResources.length >= 2
              ? aiResources
              : [...aiResources, ...matchResourcesForTopic(t.title, serverRes.subjectName, u.title, 3 - aiResources.length)];

          const aiSubs = Array.isArray(t.subtopics)
            ? t.subtopics.map((s) => s.trim()).filter(Boolean)
            : [];

          // Guarantee verbatim syllabus sub-topics aren't lost or overly summarized by the LLM
          let finalSubtopics = aiSubs.map((title) => ({
            id: generateId('subt'),
            title,
            completed: false,
          }));

          if (localSubtopicsPool.length > 0 && aiSubs.length < Math.min(3, localSubtopicsPool.length)) {
            if (u.topics.length === 1) {
              finalSubtopics = localSubtopicsPool.map((st) => ({
                id: generateId('subt'),
                title: st.title,
                completed: false,
              }));
            } else if (localUnit?.topics[tIdx]?.subtopics?.length) {
              finalSubtopics = localUnit.topics[tIdx].subtopics.map((st) => ({
                id: generateId('subt'),
                title: st.title,
                completed: false,
              }));
            }
          }

          return {
            id: generateId('top'),
            title: t.title,
            description: t.description,
            status: 'todo' as const,
            difficulty: t.difficulty,
            priority: t.priority,
            estimatedHours: Math.max(0.5, Math.min(20, t.estimatedHours || 2)),
            prerequisites: t.prerequisites,
            subtopics: finalSubtopics.length > 0 ? finalSubtopics : undefined,
            resources,
          };
        }),
      };
    });

    const { roadmap, updatedUnits } = generateRoadmap(normalizedUnits, {
      weeksAvailable: params.weeksAvailable ?? serverRes.recommendedWeeks,
      hoursPerWeek: params.hoursPerWeek,
      strategy: 'balanced',
    });

    return {
      subjectName: serverRes.subjectName || params.subjectName || 'Untitled Subject',
      subjectCode: serverRes.subjectCode || params.subjectCode || 'SUB-101',
      credits: serverRes.credits || params.credits || 4,
      summary: serverRes.summary,
      recommendedWeeks: roadmap.length,
      providerUsed: data.providerUsed || `${params.llmConfig.provider}:${params.llmConfig.model}`,
      usedFallback: false,
      units: updatedUnits,
      roadmap,
      keyTakeaways: serverRes.keyTakeaways || [],
    };
  } catch (err) {
    const local = analyzeSyllabusLocally({
      rawText: params.rawText,
      subjectName: params.subjectName,
      subjectCode: params.subjectCode,
      credits: params.credits,
      weeksAvailable: params.weeksAvailable,
      hoursPerWeek: params.hoursPerWeek,
    });
    return {
      ...local,
      usedFallback: true,
      fallbackReason:
        err instanceof Error
          ? `Could not reach LLM endpoint (${err.message}). Used built-in Smart Analyzer instead.`
          : 'Network error calling LLM. Used built-in Smart Analyzer instead.',
    };
  }
}

export async function fetchTopicResourcesWithLlm(params: {
  topicTitle: string;
  subjectName: string;
  unitTitle?: string;
  llmConfig: LLMConfig;
}): Promise<{ resources: LearningResource[]; providerUsed: string; usedFallback: boolean; fallbackReason?: string }> {
  if (params.llmConfig.provider === 'local') {
    return {
      resources: matchResourcesForTopic(params.topicTitle, params.subjectName, params.unitTitle, 4),
      providerUsed: 'local:curated-catalog',
      usedFallback: false,
    };
  }

  try {
    const res = await fetch('/api/resources', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = await res.json();
    if (!res.ok || !data.ok || !Array.isArray(data.resources)) {
      return {
        resources: matchResourcesForTopic(params.topicTitle, params.subjectName, params.unitTitle, 4),
        providerUsed: 'local:curated-catalog',
        usedFallback: true,
        fallbackReason: data?.error || 'LLM resource lookup failed; showed curated world-class resources.',
      };
    }

    const aiResources: LearningResource[] = data.resources
      .filter((r: { url?: string }) => typeof r.url === 'string' && /^https?:\/\//i.test(r.url))
      .map((r: Omit<LearningResource, 'id'>) => ({
        ...r,
        id: generateId('res'),
        free: r.free ?? true,
        isAiGenerated: true,
      }));

    return {
      resources:
        aiResources.length > 0
          ? aiResources
          : matchResourcesForTopic(params.topicTitle, params.subjectName, params.unitTitle, 4),
      providerUsed: data.providerUsed || `${params.llmConfig.provider}:${params.llmConfig.model}`,
      usedFallback: aiResources.length === 0,
    };
  } catch (err) {
    return {
      resources: matchResourcesForTopic(params.topicTitle, params.subjectName, params.unitTitle, 4),
      providerUsed: 'local:curated-catalog',
      usedFallback: true,
      fallbackReason: err instanceof Error ? err.message : 'Network error',
    };
  }
}

/**
 * Extracts text from one or more syllabus PDF/TXT/MD files, splits combined
 * multi-subject documents automatically, analyzes each subject via the active
 * LLM (or Smart Local Analyzer), and returns complete analyzed subject results.
 */
export async function importSyllabusFiles(params: {
  files: File[];
  llmConfig: LLMConfig;
  weeksAvailable?: number;
  hoursPerWeek?: number;
  onProgress?: (status: string) => void;
}): Promise<{
  results: Array<AnalyzedSyllabusResult & { sourceFile: string; rawText: string }>;
  errors: Array<{ fileName: string; error: string }>;
}> {
  const results: Array<AnalyzedSyllabusResult & { sourceFile: string; rawText: string }> = [];
  const errors: Array<{ fileName: string; error: string }> = [];

  for (const file of params.files) {
    try {
      params.onProgress?.(`Reading ${file.name}…`);
      const lower = file.name.toLowerCase();
      const rawText = lower.endsWith('.pdf')
        ? await extractTextFromPdf(file)
        : await file.text();

      const sections = splitSyllabusIntoSubjects(rawText);
      const fallbackName = file.name
        .replace(/\.(pdf|txt|md)$/i, '')
        .replace(/[_-]+/g, ' ')
        .trim();

      for (let i = 0; i < sections.length; i++) {
        const sec = sections[i];
        const label =
          sections.length > 1
            ? `${sec.hintCode || sec.hintName || `Subject ${i + 1}`} (${i + 1}/${sections.length} in ${file.name})`
            : file.name;
        params.onProgress?.(`Analyzing ${label}…`);

        const analyzed = await analyzeSyllabusWithLlm({
          rawText: sec.rawText,
          subjectName: sec.hintName || (sections.length === 1 ? fallbackName : undefined),
          subjectCode: sec.hintCode,
          weeksAvailable: params.weeksAvailable,
          hoursPerWeek: params.hoursPerWeek,
          llmConfig: params.llmConfig,
        });

        results.push({
          ...analyzed,
          sourceFile: file.name,
          rawText: sec.rawText,
        });
      }
    } catch (err) {
      errors.push({
        fileName: file.name,
        error: err instanceof Error ? err.message : 'Failed to parse file.',
      });
    }
  }

  return { results, errors };
}

export async function generateNotesWithLlm(params: {
  subject: Subject;
  scope: NoteScope;
  unitIds: string[];
  style: NoteStyle;
  includeDefinitions: boolean;
  includeExamples: boolean;
  includeExamTips: boolean;
  includePracticeQuestions: boolean;
  addonInstructions?: string;
  improvementFeedback?: string;
  previousNotes?: GeneratedNoteSet;
  llmConfig: LLMConfig;
}): Promise<GeneratedNoteSet> {
  const localArgs = {
    subject: params.subject,
    scope: params.scope,
    unitIds: params.unitIds,
    style: params.style,
    includeDefinitions: params.includeDefinitions,
    includeExamples: params.includeExamples,
    includeExamTips: params.includeExamTips,
    includePracticeQuestions: params.includePracticeQuestions,
    addonInstructions: params.addonInstructions,
    improvementFeedback: params.improvementFeedback,
  };

  if (params.llmConfig.provider === 'local') {
    return generateNotesLocally(localArgs);
  }

  const targetUnits =
    params.scope === 'all_units'
      ? params.subject.units
      : params.subject.units.filter((u) => params.unitIds.includes(u.id));
  const effectiveUnits = targetUnits.length > 0 ? targetUnits : params.subject.units;

  const previousNotesSummary = params.previousNotes
    ? params.previousNotes.markdown ||
      params.previousNotes.units
        .map(
          (u) =>
            `${u.unitCode}: ${u.unitTitle}\n` +
            u.topics.map((t) => `- ${t.topicTitle}: ${t.summary}`).join('\n')
        )
        .join('\n')
    : undefined;

  try {
    // Batch unit-by-unit when >1 unit so each unit gets the full specialized prompt without truncation
    const mdChunks: string[] = [];
    let resolvedProvider = `${params.llmConfig.provider}:${params.llmConfig.model}`;

    for (let uIdx = 0; uIdx < effectiveUnits.length; uIdx++) {
      const u = effectiveUnits[uIdx];
      const sourceTopics = u.topics
        .filter((t) => t.status !== 'skipped')
        .map((t) => ({
          title: t.title,
          subtopics: t.subtopics?.map((s) => s.title) || [],
          notes: t.notes,
        }));
      if (sourceTopics.length === 0) continue;

      const res = await fetch('/api/notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subjectName: params.subject.name,
          subjectCode: params.subject.code,
          style: params.style,
          includeDefinitions: params.includeDefinitions,
          includeExamples: params.includeExamples,
          includeExamTips: params.includeExamTips,
          includePracticeQuestions: params.includePracticeQuestions,
          addonInstructions: params.addonInstructions,
          improvementFeedback: params.improvementFeedback,
          previousNotesSummary:
            effectiveUnits.length === 1 ? previousNotesSummary : undefined,
          units: [
            {
              unitCode: u.code || `Unit ${uIdx + 1}`,
              unitTitle: u.title,
              topics: sourceTopics,
            },
          ],
          llmConfig: params.llmConfig,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.ok || !data.markdown) {
        const fallback = generateNotesLocally(localArgs);
        return {
          ...fallback,
          usedFallback: true,
          fallbackReason:
            data?.error || `LLM note request failed (${res.status}). Used built-in note generator.`,
        };
      }

      if (data.providerUsed) resolvedProvider = data.providerUsed;
      const unitCode = u.code || `Unit ${uIdx + 1}`;
      const rawMd = dedupeUnitHeadings(String(data.markdown).trim());
      const chunkHeader =
        effectiveUnits.length > 1 && !chunkHasUnitHeading(rawMd, unitCode, u.title)
          ? `# ${unitCode}: ${u.title}\n\n`
          : '';
      mdChunks.push(`${chunkHeader}${rawMd}`);
    }

    const now = new Date().toISOString();
    const prevHistory = params.previousNotes?.improvementHistory || [];
    const nextHistory = params.improvementFeedback?.trim()
      ? [...prevHistory, params.improvementFeedback.trim()]
      : prevHistory;

    const scopeTitle =
      effectiveUnits.length === 1
        ? `${params.subject.code} — ${effectiveUnits[0].code || 'Unit'}: ${effectiveUnits[0].title}`
        : `${params.subject.code} — ${params.subject.name} (${effectiveUnits.length} Units)`;

    // Keep lightweight units metadata so saved notes history & counts display cleanly
    const metaUnits: GeneratedNoteSet['units'] = effectiveUnits.map((u, idx) => ({
      unitId: u.id,
      unitCode: u.code || `Unit ${idx + 1}`,
      unitTitle: u.title,
      overview: '',
      topics: [],
    }));

    return {
      id: params.previousNotes?.id || generateId('notes'),
      subjectId: params.subject.id,
      subjectCode: params.subject.code,
      subjectName: params.subject.name,
      title: scopeTitle,
      style: params.style,
      scope: params.scope,
      unitIds: effectiveUnits.map((u) => u.id),
      includeDefinitions: params.includeDefinitions,
      includeExamples: params.includeExamples,
      includeExamTips: params.includeExamTips,
      includePracticeQuestions: params.includePracticeQuestions,
      addonInstructions: params.addonInstructions?.trim() || undefined,
      improvementHistory: nextHistory.length > 0 ? nextHistory : undefined,
      providerUsed: resolvedProvider,
      usedFallback: false,
      markdown: normalizeProseMath(dedupeUnitHeadings(mdChunks.join('\n\n---\n\n'))),
      units: metaUnits,
      createdAt: params.previousNotes?.createdAt || now,
      updatedAt: now,
    };
  } catch (err) {
    const fallback = generateNotesLocally(localArgs);
    return {
      ...fallback,
      usedFallback: true,
      fallbackReason:
        err instanceof Error
          ? `Could not reach LLM endpoint (${err.message}). Used built-in note generator.`
          : 'Network error calling LLM.',
    };
  }
}

export const PROVIDER_CATALOG: Array<{
  id: LLMConfig['provider'];
  name: string;
  badge: string;
  needsKey: boolean;
  description: string;
  envVar?: string;
  canListWithoutKey?: boolean;
}> = [
  {
    id: 'local',
    name: 'Smart Local Analyzer',
    badge: 'Free · Offline',
    needsKey: false,
    canListWithoutKey: true,
    description: 'Instant heuristic syllabus parser paired with curated MIT, Stanford, CMU, OSTEP, NPTEL & NeetCode resources.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    badge: 'Live Models',
    needsKey: true,
    envVar: 'GEMINI_API_KEY',
    description: 'Fetches live generateContent-capable Gemini models directly from Google AI API.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    badge: 'Live Models',
    needsKey: true,
    envVar: 'OPENAI_API_KEY',
    description: 'Fetches live chat-capable models directly from OpenAI /v1/models.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    badge: 'Live Models',
    needsKey: true,
    envVar: 'ANTHROPIC_API_KEY',
    description: 'Fetches live Claude models directly from Anthropic /v1/models.',
  },
  {
    id: 'groq',
    name: 'Groq',
    badge: 'Ultra-Fast',
    needsKey: true,
    envVar: 'GROQ_API_KEY',
    description: 'Fetches live LPU-accelerated models directly from Groq API.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    badge: 'Live Catalog',
    needsKey: true,
    envVar: 'OPENROUTER_API_KEY',
    canListWithoutKey: true,
    description: 'Fetches the live OpenRouter model catalog automatically (even before entering a key).',
  },
  {
    id: 'ollama',
    name: 'Ollama (Local)',
    badge: 'Private · Local',
    needsKey: false,
    canListWithoutKey: true,
    envVar: 'OLLAMA_BASE_URL',
    description: 'Auto-discovers every model pulled on your local Ollama instance (/api/tags).',
  },
];
