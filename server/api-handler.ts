import 'dotenv/config';
import express, { type Express } from 'express';
import { z } from 'zod';
import type { AcademicState } from '../src/types/academic.js';
import { AcademicDatabase } from './db.js';
import {
  ANALYZE_SYSTEM_PROMPT,
  callLlmForJson,
  callLlmForText,
  fetchAvailableModels,
  getServerEnvKeyStatus,
  LlmAnalysisSchema,
  LlmResourcesListSchema,
  RESOURCES_SYSTEM_PROMPT,
} from './llm-providers.js';
import { buildNotePrompt } from './note-prompts.js';

const LlmConfigInputSchema = z.object({
  provider: z.enum(['local', 'gemini', 'openai', 'anthropic', 'groq', 'openrouter', 'ollama']),
  model: z.string().default(''),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
  temperature: z.number().min(0).max(1.5).default(0.2),
});

const AnalyzeRequestSchema = z.object({
  rawText: z.string().min(10, 'Syllabus text must be at least 10 characters long.'),
  subjectName: z.string().optional(),
  subjectCode: z.string().optional(),
  credits: z.number().min(1).max(12).optional(),
  weeksAvailable: z.number().min(1).max(20).optional(),
  hoursPerWeek: z.number().min(1).max(80).optional(),
  llmConfig: LlmConfigInputSchema,
});

const ResourcesRequestSchema = z.object({
  topicTitle: z.string().min(2),
  subjectName: z.string().default(''),
  unitTitle: z.string().optional(),
  llmConfig: LlmConfigInputSchema,
});

const TestRequestSchema = z.object({
  llmConfig: LlmConfigInputSchema,
});

const ModelsRequestSchema = z.object({
  provider: z.enum(['local', 'gemini', 'openai', 'anthropic', 'groq', 'openrouter', 'ollama']),
  apiKey: z.string().optional(),
  baseUrl: z.string().optional(),
});

const NotesRequestSchema = z.object({
  subjectName: z.string().min(1),
  subjectCode: z.string().default('SUB'),
  style: z.enum(['concise', 'detailed', 'cheatsheet', 'qa']).default('concise'),
  includeDefinitions: z.boolean().default(true),
  includeExamples: z.boolean().default(true),
  includeExamTips: z.boolean().default(true),
  includePracticeQuestions: z.boolean().default(false),
  addonInstructions: z.string().optional(),
  improvementFeedback: z.string().optional(),
  previousNotesSummary: z.string().optional(),
  units: z
    .array(
      z.object({
        unitCode: z.string(),
        unitTitle: z.string(),
        topics: z.array(
          z.object({
            title: z.string(),
            subtopics: z.array(z.string()).default([]),
            notes: z.string().optional(),
          })
        ),
      })
    )
    .min(1),
  llmConfig: LlmConfigInputSchema,
});

export function createApiApp(options?: { dbPath?: string }): Express {
  const app = express();
  const db = new AcademicDatabase(options?.dbPath);
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      dbEngine: 'sqlite',
      dbPath: db.dbPath,
      envKeys: getServerEnvKeyStatus(),
      ollamaBaseUrl: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
    });
  });

  app.get('/api/state', (_req, res) => {
    try {
      const state = db.loadState();
      res.json({
        ok: true,
        exists: state !== null,
        state,
        dbPath: db.dbPath,
      });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to load state from SQLite.',
      });
    }
  });

  app.put('/api/state', (req, res) => {
    const body = req.body as { state?: AcademicState };
    const state = body?.state;
    if (!state || !Array.isArray(state.subjects) || !state.dashboardConfig || !state.llmConfig) {
      res.status(400).json({
        ok: false,
        error: 'Invalid state payload for SQLite persistence.',
      });
      return;
    }
    try {
      const saved = db.saveState(state);
      res.json({ ok: true, updatedAt: saved.updatedAt, info: db.getInfo() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to save state to SQLite.',
      });
    }
  });

  app.post('/api/state/reset', (_req, res) => {
    try {
      db.reset();
      res.json({ ok: true, info: db.getInfo() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to reset SQLite database.',
      });
    }
  });

  app.get('/api/db-info', (_req, res) => {
    try {
      res.json({ ok: true, info: db.getInfo() });
    } catch (err) {
      res.status(500).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to read SQLite database info.',
      });
    }
  });

  app.post('/api/models', async (req, res) => {
    const parsedReq = ModelsRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        ok: false,
        models: [],
        error: parsedReq.error.issues[0]?.message || 'Invalid provider payload.',
      });
      return;
    }

    try {
      const models = await fetchAvailableModels(parsedReq.data);
      res.json({
        ok: true,
        provider: parsedReq.data.provider,
        count: models.length,
        models,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        provider: parsedReq.data.provider,
        models: [],
        error: err instanceof Error ? err.message : 'Failed to fetch available models.',
      });
    }
  });

  app.post('/api/test-llm', async (req, res) => {
    const parsedReq = TestRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({ ok: false, message: parsedReq.error.issues[0]?.message || 'Invalid config' });
      return;
    }

    const { llmConfig } = parsedReq.data;
    if (llmConfig.provider === 'local') {
      res.json({ ok: true, message: 'Built-in Smart Local Analyzer ready (offline, no key needed).', latencyMs: 1 });
      return;
    }

    const start = Date.now();
    try {
      const { providerUsed } = await callLlmForJson(
        llmConfig,
        'Respond with valid JSON only: {"status":"ok"}',
        'Ping test. Return {"status":"ok"}.'
      );
      res.json({
        ok: true,
        message: `Connected to ${providerUsed} successfully!`,
        latencyMs: Date.now() - start,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        message: err instanceof Error ? err.message : 'Failed to connect to provider.',
        latencyMs: Date.now() - start,
      });
    }
  });

  app.post('/api/analyze', async (req, res) => {
    const parsedReq = AnalyzeRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        ok: false,
        error: parsedReq.error.issues[0]?.message || 'Invalid syllabus analysis payload.',
      });
      return;
    }

    const { rawText, subjectName, subjectCode, credits, weeksAvailable, hoursPerWeek, llmConfig } =
      parsedReq.data;

    if (llmConfig.provider === 'local') {
      res.status(400).json({
        ok: false,
        error: 'Local provider runs directly in browser. Choose an external LLM or Ollama for /api/analyze.',
      });
      return;
    }

    const userPrompt = [
      subjectName ? `Subject Name: ${subjectName}` : null,
      subjectCode ? `Course Code: ${subjectCode}` : null,
      credits ? `Credits: ${credits}` : null,
      weeksAvailable ? `Target Weeks Available: ${weeksAvailable}` : null,
      hoursPerWeek ? `Weekly Study Hours Available: ${hoursPerWeek}` : null,
      '',
      'SYLLABUS TEXT:',
      rawText.slice(0, 24000),
    ]
      .filter((l) => l !== null)
      .join('\n');

    try {
      const { parsed, providerUsed } = await callLlmForJson(
        llmConfig,
        ANALYZE_SYSTEM_PROMPT,
        userPrompt
      );
      const validated = LlmAnalysisSchema.safeParse(parsed);
      if (!validated.success) {
        res.status(422).json({
          ok: false,
          error: `LLM returned unexpected structure: ${validated.error.issues[0]?.message || 'validation failed'}`,
        });
        return;
      }

      res.json({
        ok: true,
        providerUsed,
        result: validated.data,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'LLM analysis request failed.',
      });
    }
  });

  app.post('/api/resources', async (req, res) => {
    const parsedReq = ResourcesRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        ok: false,
        error: parsedReq.error.issues[0]?.message || 'Invalid resource request.',
      });
      return;
    }

    const { topicTitle, subjectName, unitTitle, llmConfig } = parsedReq.data;
    if (llmConfig.provider === 'local') {
      res.status(400).json({
        ok: false,
        error: 'Local catalog lookup runs directly in browser.',
      });
      return;
    }

    const userPrompt = `Subject: ${subjectName || 'Computer Science / Engineering'}\nUnit: ${unitTitle || 'Core'}\nTopic: ${topicTitle}\nRecommend 4 world-class, free-first learning resources (mix of lectures/course, docs/textbook, and interactive practice).`;

    try {
      const { parsed, providerUsed } = await callLlmForJson(
        llmConfig,
        RESOURCES_SYSTEM_PROMPT,
        userPrompt
      );
      const validated = LlmResourcesListSchema.safeParse(parsed);
      if (!validated.success) {
        res.status(422).json({
          ok: false,
          error: 'LLM returned invalid resource format.',
        });
        return;
      }
      res.json({
        ok: true,
        providerUsed,
        resources: validated.data.resources,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to fetch resources from LLM.',
      });
    }
  });

  app.post('/api/notes', async (req, res) => {
    const parsedReq = NotesRequestSchema.safeParse(req.body);
    if (!parsedReq.success) {
      res.status(400).json({
        ok: false,
        error: parsedReq.error.issues[0]?.message || 'Invalid note generation payload.',
      });
      return;
    }

    const d = parsedReq.data;
    if (d.llmConfig.provider === 'local') {
      res.status(400).json({
        ok: false,
        error: 'Local note generator runs directly in browser.',
      });
      return;
    }

    const syllabusOutline = d.units
      .map(
        (u) =>
          `### ${u.unitCode}: ${u.unitTitle}\n` +
          u.topics
            .map(
              (t) =>
                `- Topic: ${t.title}` +
                (t.subtopics.length > 0
                  ? `\n  Sub-topics (cover ALL ${t.subtopics.length} explicitly in order): ${t.subtopics.map((s, i) => `${i + 1}. ${s}`).join(', ')}`
                  : '') +
                (t.notes ? `\n  Student's personal notes: ${t.notes}` : '')
            )
            .join('\n')
      )
      .join('\n\n');

    const { systemPrompt, userPrompt } = buildNotePrompt({
      style: d.style,
      subjectName: d.subjectName,
      subjectCode: d.subjectCode,
      syllabusOutline: syllabusOutline.slice(0, 18000),
      includeDefinitions: d.includeDefinitions,
      includeExamples: d.includeExamples,
      includeExamTips: d.includeExamTips,
      includePracticeQuestions: d.includePracticeQuestions,
      addonInstructions: d.addonInstructions,
      improvementFeedback: d.improvementFeedback,
      previousNotesSummary: d.previousNotesSummary,
    });

    try {
      const { text, providerUsed } = await callLlmForText(
        d.llmConfig,
        systemPrompt,
        userPrompt
      );

      res.json({
        ok: true,
        providerUsed,
        markdown: text,
      });
    } catch (err) {
      res.status(502).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to generate notes from LLM.',
      });
    }
  });

  return app;
}
