import { z } from 'zod';
import type { LLMConfig, ModelInfo } from '../src/types/academic.js';

export const LlmResourceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url(),
  provider: z.string().min(1),
  type: z
    .enum(['video', 'playlist', 'course', 'docs', 'book', 'practice', 'cheatsheet', 'project'])
    .catch('course'),
  level: z.enum(['beginner', 'intermediate', 'advanced']).catch('intermediate'),
  free: z.boolean().catch(true),
  estimatedMinutes: z.number().optional(),
  why: z.string().min(1).catch('Recommended high-quality learning resource.'),
});

export const LlmAnalysisSchema = z.object({
  subjectName: z.string().min(1),
  subjectCode: z.string().min(1).catch('SUB-101'),
  credits: z.number().min(1).max(12).catch(4),
  summary: z.string().min(1),
  recommendedWeeks: z.number().min(1).max(20).catch(6),
  keyTakeaways: z.array(z.string()).catch([]),
  units: z
    .array(
      z.object({
        code: z.string().optional(),
        title: z.string().min(1),
        description: z.string().optional(),
        weightage: z.number().min(0).max(100).optional(),
        topics: z
          .array(
            z.object({
              title: z.string().min(1),
              description: z.string().optional(),
              difficulty: z.enum(['foundational', 'core', 'advanced']).catch('core'),
              priority: z.enum(['low', 'medium', 'high']).catch('medium'),
              estimatedHours: z.number().min(0.5).max(20).catch(2),
              prerequisites: z.array(z.string()).optional(),
              subtopics: z.array(z.string()).optional(),
              resources: z.array(LlmResourceSchema).catch([]),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

export const LlmResourcesListSchema = z.object({
  resources: z.array(LlmResourceSchema).min(1),
});

export const LlmNotesSchema = z.object({
  title: z.string().min(1).catch('Study Notes'),
  units: z
    .array(
      z.object({
        unitCode: z.string().min(1),
        unitTitle: z.string().min(1),
        overview: z.string().catch(''),
        topics: z
          .array(
            z.object({
              topicTitle: z.string().min(1),
              subtopicsCovered: z.array(z.string()).catch([]),
              summary: z.string().min(1),
              definitions: z
                .array(
                  z.object({
                    term: z.string().min(1),
                    definition: z.string().min(1),
                  })
                )
                .catch([]),
              keyPoints: z.array(z.string()).catch([]),
              examples: z
                .array(
                  z.object({
                    title: z.string().min(1),
                    content: z.string().min(1),
                    explanation: z.string().optional(),
                  })
                )
                .catch([]),
              subtopicNotes: z
                .array(
                  z.object({
                    subtopicTitle: z.string().min(1),
                    definition: z.string().optional(),
                    explanation: z.string().min(1),
                    keyPoints: z.array(z.string()).catch([]),
                    example: z
                      .object({
                        title: z.string().min(1),
                        content: z.string().min(1),
                        explanation: z.string().optional(),
                      })
                      .optional(),
                  })
                )
                .catch([]),
              examTips: z.array(z.string()).catch([]),
              practiceQuestions: z.array(z.string()).optional(),
            })
          )
          .min(1),
      })
    )
    .min(1),
});

export function getServerEnvKeyStatus(): Record<string, boolean> {
  return {
    gemini: Boolean(process.env.GEMINI_API_KEY?.trim()),
    openai: Boolean(process.env.OPENAI_API_KEY?.trim()),
    anthropic: Boolean(process.env.ANTHROPIC_API_KEY?.trim()),
    groq: Boolean(process.env.GROQ_API_KEY?.trim()),
    openrouter: Boolean(process.env.OPENROUTER_API_KEY?.trim()),
    ollama: true,
    local: true,
  };
}

function resolveApiKey(config: LLMConfig): string | undefined {
  const fromClient = config.apiKey?.trim();
  if (fromClient) return fromClient;
  switch (config.provider) {
    case 'gemini':
      return process.env.GEMINI_API_KEY?.trim();
    case 'openai':
      return process.env.OPENAI_API_KEY?.trim();
    case 'anthropic':
      return process.env.ANTHROPIC_API_KEY?.trim();
    case 'groq':
      return process.env.GROQ_API_KEY?.trim();
    case 'openrouter':
      return process.env.OPENROUTER_API_KEY?.trim();
    default:
      return undefined;
  }
}

function extractJsonObject(rawText: string): unknown {
  const trimmed = rawText.trim();
  // Direct parse first
  try {
    return JSON.parse(trimmed);
  } catch {
    // Strip markdown code fences if present
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced?.[1]) {
      return JSON.parse(fenced[1].trim());
    }
    // Slice between first '{' and last '}'
    const first = trimmed.indexOf('{');
    const last = trimmed.lastIndexOf('}');
    if (first !== -1 && last > first) {
      return JSON.parse(trimmed.slice(first, last + 1));
    }
    throw new Error('LLM response did not contain a valid JSON object.');
  }
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 45000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function validateHttpBaseUrl(rawBase: string): URL {
  let parsedBase: URL;
  try {
    parsedBase = new URL(rawBase);
  } catch {
    throw new Error(`Invalid Ollama base URL: ${rawBase}`);
  }
  if (parsedBase.protocol !== 'http:' && parsedBase.protocol !== 'https:') {
    throw new Error('Ollama base URL must start with http:// or https://');
  }
  return parsedBase;
}

export async function fetchAvailableModels(config: Pick<LLMConfig, 'provider' | 'apiKey' | 'baseUrl'>): Promise<ModelInfo[]> {
  const provider = config.provider;

  if (provider === 'local') {
    return [
      {
        id: 'smart-analyzer-v1',
        name: 'Smart Local Analyzer (Offline)',
        description: 'Zero-key deterministic parser paired with curated world-class resources.',
        isFree: true,
      },
    ];
  }

  if (provider === 'gemini') {
    const apiKey = resolveApiKey({ ...config, model: '', temperature: 0.2 });
    if (!apiKey) {
      throw new Error('Enter your Gemini API key (or set GEMINI_API_KEY in .env) to fetch live Gemini models.');
    }
    const url = `https://generativelanguage.googleapis.com/v1beta/models?pageSize=100&key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(url, { method: 'GET' }, 15000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Gemini model fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      models?: Array<{
        name?: string;
        displayName?: string;
        description?: string;
        inputTokenLimit?: number;
        supportedGenerationMethods?: string[];
      }>;
    };
    const models = (json.models || [])
      .filter((m) => m.name && m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => ({
        id: String(m.name).replace(/^models\//, ''),
        name: m.displayName || String(m.name).replace(/^models\//, ''),
        contextLength: m.inputTokenLimit,
        description: m.description,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));

    if (models.length === 0) throw new Error('Gemini returned no generateContent-capable models.');
    return models;
  }

  if (provider === 'anthropic') {
    const apiKey = resolveApiKey({ ...config, model: '', temperature: 0.2 });
    if (!apiKey) {
      throw new Error('Enter your Anthropic API key (or set ANTHROPIC_API_KEY in .env) to fetch live Claude models.');
    }
    const res = await fetchWithTimeout(
      'https://api.anthropic.com/v1/models?limit=100',
      {
        method: 'GET',
        headers: {
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
      },
      15000
    );
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Anthropic model fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      data?: Array<{ id?: string; display_name?: string; created_at?: string }>;
    };
    const models = (json.data || [])
      .filter((m) => m.id)
      .map((m) => ({
        id: String(m.id),
        name: m.display_name || String(m.id),
      }));
    if (models.length === 0) throw new Error('Anthropic returned no models for this API key.');
    return models;
  }

  if (provider === 'openrouter') {
    const apiKey = resolveApiKey({ ...config, model: '', temperature: 0.2 });
    const headers: Record<string, string> = {};
    if (apiKey) headers.Authorization = `Bearer ${apiKey}`;
    const res = await fetchWithTimeout('https://openrouter.ai/api/v1/models', { method: 'GET', headers }, 20000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`OpenRouter model fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        name?: string;
        context_length?: number;
        description?: string;
        pricing?: { prompt?: string; completion?: string };
      }>;
    };
    const models = (json.data || [])
      .filter((m) => m.id)
      .map((m) => {
        const promptPrice = Number(m.pricing?.prompt ?? '1');
        const completionPrice = Number(m.pricing?.completion ?? '1');
        const isFree = promptPrice === 0 && completionPrice === 0;
        return {
          id: String(m.id),
          name: m.name || String(m.id),
          contextLength: m.context_length,
          description: m.description,
          isFree,
        };
      })
      .sort((a, b) => Number(b.isFree) - Number(a.isFree) || a.id.localeCompare(b.id));
    if (models.length === 0) throw new Error('OpenRouter returned an empty model list.');
    return models;
  }

  if (provider === 'ollama') {
    const rawBase = config.baseUrl?.trim() || process.env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434';
    const parsedBase = validateHttpBaseUrl(rawBase);
    const res = await fetchWithTimeout(`${parsedBase.origin}/api/tags`, { method: 'GET' }, 10000);
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Ollama model fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      models?: Array<{ name?: string; model?: string; size?: number }>;
    };
    const models = (json.models || [])
      .filter((m) => m.name || m.model)
      .map((m) => {
        const id = String(m.name || m.model);
        const gb = m.size ? `${(m.size / 1e9).toFixed(1)} GB` : undefined;
        return {
          id,
          name: gb ? `${id} (${gb})` : id,
          isFree: true,
        };
      });
    if (models.length === 0) {
      throw new Error(`No models pulled in Ollama at ${parsedBase.origin}. Run "ollama pull <model>" first.`);
    }
    return models;
  }

  if (provider === 'openai' || provider === 'groq') {
    const apiKey = resolveApiKey({ ...config, model: '', temperature: 0.2 });
    if (!apiKey) {
      const envName = provider === 'openai' ? 'OPENAI_API_KEY' : 'GROQ_API_KEY';
      throw new Error(`Enter your ${provider} API key (or set ${envName} in .env) to fetch live models.`);
    }
    const url =
      provider === 'openai'
        ? 'https://api.openai.com/v1/models'
        : 'https://api.groq.com/openai/v1/models';
    const res = await fetchWithTimeout(
      url,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${apiKey}` },
      },
      15000
    );
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`${provider} model fetch failed (${res.status}): ${body.slice(0, 200)}`);
    }
    const json = (await res.json()) as {
      data?: Array<{ id?: string; owned_by?: string; context_window?: number }>;
    };
    const EXCLUDE_RE = /(embedding|whisper|tts-|dall-e|moderation|babbage|davinci|audio|transcribe|image|realtime|sora|guard)/i;
    const models = (json.data || [])
      .filter((m) => m.id && !EXCLUDE_RE.test(m.id))
      .map((m) => ({
        id: String(m.id),
        name: String(m.id),
        contextLength: m.context_window,
      }))
      .sort((a, b) => a.id.localeCompare(b.id));
    if (models.length === 0) throw new Error(`${provider} returned no compatible chat models.`);
    return models;
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

export async function callLlmForText(
  config: LLMConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<{ text: string; providerUsed: string }> {
  const temperature = Number.isFinite(config.temperature) ? config.temperature : 0.2;
  const provider = config.provider;
  const model = config.model?.trim();

  if (!model) {
    throw new Error(`No model selected for ${provider}. Fetch and select a live model first.`);
  }

  if (provider === 'gemini') {
    const apiKey = resolveApiKey(config);
    if (!apiKey) throw new Error('Gemini API key missing. Add it in Settings or set GEMINI_API_KEY in .env.');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens: 8192,
          },
        }),
      },
      90000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return { text: text.trim(), providerUsed: `gemini:${model}` };
  }

  if (provider === 'anthropic') {
    const apiKey = resolveApiKey(config);
    if (!apiKey) throw new Error('Anthropic API key missing. Add it in Settings or set ANTHROPIC_API_KEY in .env.');
    const res = await fetchWithTimeout(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model,
          max_tokens: 8192,
          temperature,
          system: systemPrompt,
          messages: [{ role: 'user', content: userPrompt }],
        }),
      },
      90000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Anthropic error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = json.content?.find((c) => c.type === 'text')?.text;
    if (!text) throw new Error('Anthropic returned an empty response.');
    return { text: text.trim(), providerUsed: `anthropic:${model}` };
  }

  if (provider === 'ollama') {
    const rawBase = config.baseUrl?.trim() || process.env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434';
    const parsedBase = validateHttpBaseUrl(rawBase);
    const res = await fetchWithTimeout(
      `${parsedBase.origin}/api/chat`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          options: { temperature },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      120000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Ollama error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as { message?: { content?: string } };
    const text = json.message?.content;
    if (!text) throw new Error('Ollama returned an empty response.');
    return { text: text.trim(), providerUsed: `ollama:${model}` };
  }

  // OpenAI-compatible: openai, groq, openrouter
  const apiKey = resolveApiKey(config);
  if (!apiKey) {
    throw new Error(`${provider} API key missing. Add it in Settings or configure it in .env.`);
  }
  const endpointMap: Record<string, string> = {
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  };
  const url = endpointMap[provider];
  if (!url) throw new Error(`Unsupported LLM provider: ${provider}`);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'http://localhost:5173';
    headers['X-Title'] = 'SyllabFlow Academic Tracker';
  }

  const res = await fetchWithTimeout(
    url,
    {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        temperature,
        max_tokens: 8192,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    },
    90000
  );
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`${provider} error (${res.status}): ${errBody.slice(0, 240)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${provider} returned an empty response.`);
  return { text: text.trim(), providerUsed: `${provider}:${model}` };
}

export async function callLlmForJson(
  config: LLMConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<{ parsed: unknown; providerUsed: string }> {
  const temperature = Number.isFinite(config.temperature) ? config.temperature : 0.2;
  const provider = config.provider;
  const model = config.model?.trim();

  if (!model) {
    throw new Error(`No model selected for ${provider}. Fetch and select a live model first.`);
  }

  if (provider === 'gemini') {
    const apiKey = resolveApiKey(config);
    if (!apiKey) throw new Error('Gemini API key missing. Add it in Settings or set GEMINI_API_KEY in .env.');
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithTimeout(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: {
          temperature,
          responseMimeType: 'application/json',
        },
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Gemini error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return { parsed: extractJsonObject(text), providerUsed: `gemini:${model}` };
  }

  if (provider === 'anthropic') {
    const apiKey = resolveApiKey(config);
    if (!apiKey) throw new Error('Anthropic API key missing. Add it in Settings or set ANTHROPIC_API_KEY in .env.');
    const res = await fetchWithTimeout('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Anthropic error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
    };
    const text = json.content?.find((c) => c.type === 'text')?.text;
    if (!text) throw new Error('Anthropic returned an empty response.');
    return { parsed: extractJsonObject(text), providerUsed: `anthropic:${model}` };
  }

  if (provider === 'ollama') {
    const rawBase = config.baseUrl?.trim() || process.env.OLLAMA_BASE_URL?.trim() || 'http://localhost:11434';
    const parsedBase = validateHttpBaseUrl(rawBase);
    const url = `${parsedBase.origin}/api/chat`;
    const res = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          format: 'json',
          stream: false,
          options: { temperature },
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt },
          ],
        }),
      },
      90000
    );
    if (!res.ok) {
      const errBody = await res.text();
      throw new Error(`Ollama error (${res.status}): ${errBody.slice(0, 240)}`);
    }
    const json = (await res.json()) as { message?: { content?: string } };
    const text = json.message?.content;
    if (!text) throw new Error('Ollama returned an empty response.');
    return { parsed: extractJsonObject(text), providerUsed: `ollama:${model}` };
  }

  // OpenAI-compatible: openai, groq, openrouter
  const apiKey = resolveApiKey(config);
  if (!apiKey) {
    throw new Error(`${provider} API key missing. Add it in Settings or configure it in .env.`);
  }

  const endpointMap: Record<string, string> = {
    openai: 'https://api.openai.com/v1/chat/completions',
    groq: 'https://api.groq.com/openai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  };

  const url = endpointMap[provider];
  if (!url) {
    throw new Error(`Unsupported LLM provider: ${provider}`);
  }
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'http://localhost:5173';
    headers['X-Title'] = 'SyllabFlow Academic Tracker';
  }

  const res = await fetchWithTimeout(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  if (!res.ok) {
    const errBody = await res.text();
    throw new Error(`${provider} error (${res.status}): ${errBody.slice(0, 240)}`);
  }
  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const text = json.choices?.[0]?.message?.content;
  if (!text) throw new Error(`${provider} returned an empty response.`);
  return { parsed: extractJsonObject(text), providerUsed: `${provider}:${model}` };
}

export const ANALYZE_SYSTEM_PROMPT = `You are an elite university academic strategist and curriculum designer.
Analyze the provided course syllabus and return STRICT JSON ONLY (no markdown, no commentary) matching this exact schema:
{
  "subjectName": "string",
  "subjectCode": "string",
  "credits": number,
  "summary": "1-2 sentence overview of the subject and study strategy",
  "recommendedWeeks": number (between 2 and 12),
  "keyTakeaways": ["3-4 concise exam & mastery tips"],
  "units": [
    {
      "code": "Unit 1",
      "title": "Unit title",
      "description": "Short unit focus",
      "weightage": number (0-100, units should sum roughly to 100),
      "topics": [
        {
          "title": "Clear specific topic name",
          "description": "What to master and practice",
          "difficulty": "foundational" | "core" | "advanced",
          "priority": "low" | "medium" | "high",
          "estimatedHours": number (0.5 to 12),
          "prerequisites": ["optional topic names"],
          "subtopics": ["EVERY exact comma/semicolon-separated concept listed in the syllabus for this topic, preserved verbatim without summarizing or dropping items"],
          "resources": [
            {
              "title": "Real authoritative resource title",
              "url": "https://real-valid-url...",
              "provider": "MIT OCW | Stanford | CMU | NPTEL | OSTEP | MDN | NeetCode | CP-Algorithms | 3Blue1Brown | etc.",
              "type": "video" | "playlist" | "course" | "docs" | "book" | "practice" | "cheatsheet" | "project",
              "level": "beginner" | "intermediate" | "advanced",
              "free": true,
              "estimatedMinutes": number,
              "why": "One concise line why this resource is world-class for this topic"
            }
          ]
        }
      ]
    }
  ]
}

Rules:
- VERBATIM SUBTOPICS: When a syllabus lists specific concepts (e.g. "Python basics, syntax, data types, variables, control structures, lists, tuples, dictionaries, sets, indexing, slicing, iteration"), you MUST include ALL of those exact terms verbatim in "subtopics" — NEVER paraphrase, merge, or summarize them away (e.g. do NOT collapse them into "Python Basics and Control Flow").
- Ignore university table metadata columns like contact hours, CO1/CO2, week ranges ("1 - 3"), or Bloom's taxonomy levels ("Understand", "Apply", "Analyze").
- Only use REAL, well-known, verifiable educational URLs (e.g. ocw.mit.edu, cs229.stanford.edu, 15445.courses.cs.cmu.edu, pages.cs.wisc.edu/~remzi/OSTEP/, cp-algorithms.com, neetcode.io, visualgo.net, nptel.ac.in, developer.mozilla.org, sqlbolt.com, beej.us, 3blue1brown.com, d2l.ai, tutorial.math.lamar.edu, roadmap.sh, takeuforward.org, fullstackopen.com, or real youtube.com channel/search URLs). Never invent broken or fake video IDs.
- Provide 2-3 world-class resources per topic, including at least one YouTube video or playlist where helpful.
- Estimate realistic B.Tech study hours per topic.
- Assign priority="high" to exam-heavy, foundational, or interview-critical topics.`;

export const RESOURCES_SYSTEM_PROMPT = `You are a world-class academic librarian. Recommend 4 exceptional, free-first learning resources for the requested university topic (including YouTube videos and full YouTube playlists!).
Return STRICT JSON ONLY:
{
  "resources": [
    {
      "title": "Exact resource title",
      "url": "https://real-authoritative-url",
      "provider": "Source name",
      "type": "video" | "playlist" | "course" | "docs" | "book" | "practice" | "cheatsheet" | "project",
      "level": "beginner" | "intermediate" | "advanced",
      "free": true,
      "estimatedMinutes": number,
      "why": "Concise explanation of why this is world-class"
    }
  ]
}
Include at least one YouTube video and one YouTube playlist (use real channel /playlists pages or youtube.com/results?search_query=... rather than guessing video IDs).`;

export const NOTES_SYSTEM_PROMPT = `You are an elite university professor and textbook author creating clean, high-retention academic study notes in structured JSON for PDF export.
Return STRICT JSON ONLY (no markdown fences, no prose outside JSON) matching:
{
  "title": "Clean notes title",
  "units": [
    {
      "unitCode": "Unit 1",
      "unitTitle": "Unit Title",
      "overview": "1-2 sentence synthesis of the unit",
      "topics": [
        {
          "topicTitle": "Exact topic title",
          "subtopicsCovered": ["Every sub-topic covered"],
          "summary": "Clear, structured conceptual explanation tailored to the requested style",
          "definitions": [
            { "term": "Formal Term", "definition": "Crisp, exam-ready formal definition" }
          ],
          "keyPoints": ["Concise, high-signal takeaway bullet points"],
          "examples": [
            {
              "title": "Example / Worked Problem / Code Snippet Title",
              "content": "Concrete worked example, formula derivation, or clean runnable code snippet (use \\n for newlines)",
              "explanation": "Brief step-by-step insight"
            }
          ],
          "subtopicNotes": [
            {
              "subtopicTitle": "EXACT sub-topic name from syllabus",
              "definition": "Formal definition of this specific sub-topic (if includeDefinitions=true)",
              "explanation": "Clear explanation of how this specific sub-topic works, syntax/rules, and usage",
              "keyPoints": ["2-3 specific points for THIS sub-topic"],
              "example": {
                "title": "Example for THIS sub-topic (if includeExamples=true)",
                "content": "Focused snippet/example for this sub-topic",
                "explanation": "What this shows"
              }
            }
          ],
          "examTips": ["Common pitfall or high-yield exam tip"],
          "practiceQuestions": ["Optional exam-style question"]
        }
      ]
    }
  ]
}

Rules:
- COMPLETE SUB-TOPIC COVERAGE (CRITICAL): If a topic lists N sub-topics (e.g. 12 sub-topics: Python basics, syntax, data types, variables, control structures, lists, tuples, dictionaries, sets, indexing, slicing, iteration), you MUST return ALL N entries in "subtopicNotes" — one dedicated entry for EVERY SINGLE sub-topic in exact syllabus order! Never skip, merge, or summarize sub-topics away.
- Follow the requested Note Style strictly ("concise", "detailed", "cheatsheet", or "qa").
- Respect the boolean toggles: if includeDefinitions=false omit definitions, if includeExamples=false omit examples, if includeExamTips=false return [], if includePracticeQuestions=false omit or return [].
- If user ADDON / IMPROVEMENT instructions are provided, prioritize them carefully while keeping the output well-formatted and accurate.`;
