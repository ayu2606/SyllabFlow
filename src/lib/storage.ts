import { z } from 'zod';
import type { AcademicState, DashboardConfig, LLMConfig, UserProfile } from '@/types/academic';

export const STORAGE_KEY = 'syllabflow_state_v2';
export const CURRENT_SCHEMA_VERSION = 2;

export const DEFAULT_USER_PROFILE: UserProfile = {
  name: '',
  institution: '',
  program: '',
  academicYear: '',
};

export const DEFAULT_DASHBOARD_CONFIG: DashboardConfig = {
  semesterName: 'Current Semester',
  dailyStudyHours: 4,
  studyDaysPerWeek: 6,
  readinessThreshold: 85,
  examWarningDays: 14,
  progressMode: 'topics',
  primaryMetric: 'completed',
  viewMode: 'cards',
  density: 'comfortable',
  columns: 2,
  sortBy: 'pct_left_asc',
  filter: 'all',
  showHours: true,
  showUnitPills: true,
  showResourceCount: true,
  showExamCountdown: true,
  showStreakBanner: true,
  theme: 'light',
  accent: 'indigo',
  roadmapStrategy: 'balanced',
  widgets: {
    kpiStrip: true,
    progressChart: true,
    subjectTracker: true,
    upNextQueue: true,
    upcomingExams: true,
    focusTimer: true,
    readinessAlert: true,
  },
};

export const DEFAULT_LLM_CONFIG: LLMConfig = {
  provider: 'local',
  model: 'smart-analyzer-v1',
  apiKey: '',
  baseUrl: 'http://localhost:11434',
  temperature: 0.2,
};

export function createEmptyState(): AcademicState {
  return {
    version: CURRENT_SCHEMA_VERSION,
    onboardingCompleted: false,
    profile: { ...DEFAULT_USER_PROFILE },
    subjects: [],
    dashboardConfig: { ...DEFAULT_DASHBOARD_CONFIG },
    llmConfig: { ...DEFAULT_LLM_CONFIG },
    studyLogs: [],
    generatedNotes: [],
    lastUpdatedAt: new Date().toISOString(),
  };
}

const LearningResourceSchema = z.object({
  id: z.string(),
  title: z.string(),
  url: z.string(),
  provider: z.string(),
  type: z.enum(['video', 'playlist', 'course', 'docs', 'book', 'practice', 'cheatsheet', 'project']),
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  free: z.boolean(),
  estimatedMinutes: z.number().optional(),
  why: z.string(),
  isAiGenerated: z.boolean().optional(),
});

const SubTopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  completed: z.boolean(),
  estimatedHours: z.number().min(0).optional(),
});

const TopicSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string().optional(),
  status: z.enum(['todo', 'in_progress', 'completed', 'skipped']),
  difficulty: z.enum(['foundational', 'core', 'advanced']),
  priority: z.enum(['low', 'medium', 'high']),
  estimatedHours: z.number().min(0),
  targetWeek: z.number().optional(),
  prerequisites: z.array(z.string()).optional(),
  subtopics: z.array(SubTopicSchema).optional(),
  resources: z.array(LearningResourceSchema),
  notes: z.string().optional(),
  completedAt: z.string().optional(),
});

const UnitSchema = z.object({
  id: z.string(),
  code: z.string().optional(),
  title: z.string(),
  description: z.string().optional(),
  weightage: z.number().optional(),
  targetWeekStart: z.number().optional(),
  targetWeekEnd: z.number().optional(),
  topics: z.array(TopicSchema),
});

const MilestoneSchema = z.object({
  week: z.number(),
  title: z.string(),
  focus: z.string(),
  goal: z.string(),
  unitIds: z.array(z.string()),
  topicIds: z.array(z.string()),
  estimatedHours: z.number(),
});

const SubjectSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  credits: z.number().min(0),
  color: z.string(),
  instructor: z.string().optional(),
  examDate: z.string().optional(),
  targetReadiness: z.number().min(1).max(100),
  rawSyllabus: z.string().optional(),
  units: z.array(UnitSchema),
  roadmap: z.array(MilestoneSchema),
  analyzedBy: z.string().optional(),
  studyMinutesLogged: z.number().min(0).default(0),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const SubtopicNoteSectionSchema = z.object({
  subtopicTitle: z.string(),
  definition: z.string().optional(),
  explanation: z.string(),
  keyPoints: z.array(z.string()).default([]),
  example: z
    .object({
      title: z.string(),
      content: z.string(),
      explanation: z.string().optional(),
    })
    .optional(),
});

const GeneratedNoteTopicSchema = z.object({
  topicTitle: z.string(),
  subtopicsCovered: z.array(z.string()).default([]),
  summary: z.string(),
  definitions: z.array(z.object({ term: z.string(), definition: z.string() })).default([]),
  keyPoints: z.array(z.string()).default([]),
  examples: z
    .array(
      z.object({
        title: z.string(),
        content: z.string(),
        explanation: z.string().optional(),
      })
    )
    .default([]),
  subtopicNotes: z.array(SubtopicNoteSectionSchema).optional(),
  examTips: z.array(z.string()).default([]),
  practiceQuestions: z.array(z.string()).optional(),
});

const GeneratedNoteSetSchema = z.object({
  id: z.string(),
  subjectId: z.string(),
  subjectCode: z.string(),
  subjectName: z.string(),
  title: z.string(),
  style: z.enum(['concise', 'detailed', 'cheatsheet', 'qa']),
  scope: z.enum(['single_unit', 'selected_units', 'all_units']),
  unitIds: z.array(z.string()),
  includeDefinitions: z.boolean(),
  includeExamples: z.boolean(),
  includeExamTips: z.boolean(),
  includePracticeQuestions: z.boolean(),
  addonInstructions: z.string().optional(),
  improvementHistory: z.array(z.string()).optional(),
  providerUsed: z.string(),
  usedFallback: z.boolean().optional(),
  fallbackReason: z.string().optional(),
  markdown: z.string().optional(),
  units: z.array(
    z.object({
      unitId: z.string().optional(),
      unitCode: z.string(),
      unitTitle: z.string(),
      overview: z.string(),
      topics: z.array(GeneratedNoteTopicSchema),
    })
  ),
  createdAt: z.string(),
  updatedAt: z.string(),
});

const AcademicStateSchema = z.object({
  version: z.number(),
  onboardingCompleted: z.boolean().default(false),
  profile: z
    .object({
      name: z.string().default(''),
      institution: z.string().default(''),
      program: z.string().default(''),
      academicYear: z.string().default(''),
    })
    .default(DEFAULT_USER_PROFILE),
  subjects: z.array(SubjectSchema),
  dashboardConfig: z.object({
    semesterName: z.string(),
    dailyStudyHours: z.number(),
    studyDaysPerWeek: z.number(),
    readinessThreshold: z.number(),
    examWarningDays: z.number(),
    progressMode: z.enum(['topics', 'hours', 'weighted']),
    primaryMetric: z.enum(['left', 'completed']),
    viewMode: z.enum(['cards', 'table', 'split']),
    density: z.enum(['comfortable', 'compact']),
    columns: z.union([z.literal(2), z.literal(3), z.literal(4)]),
    sortBy: z.enum(['pct_left_desc', 'pct_left_asc', 'exam_date', 'hours_left', 'priority', 'name']),
    filter: z.enum(['all', 'active', 'at_risk', 'completed']),
    showHours: z.boolean(),
    showUnitPills: z.boolean(),
    showResourceCount: z.boolean(),
    showExamCountdown: z.boolean(),
    showStreakBanner: z.boolean(),
    theme: z.enum(['light', 'dark', 'system']),
    accent: z.enum(['indigo', 'emerald', 'cyan', 'amber', 'rose', 'violet']),
    roadmapStrategy: z.enum(['balanced', 'high_priority', 'prerequisites', 'exam_crunch']),
    widgets: z.object({
      kpiStrip: z.boolean(),
      progressChart: z.boolean(),
      subjectTracker: z.boolean(),
      upNextQueue: z.boolean(),
      upcomingExams: z.boolean(),
      focusTimer: z.boolean(),
      readinessAlert: z.boolean(),
    }),
  }),
  llmConfig: z.object({
    provider: z.enum(['local', 'gemini', 'openai', 'anthropic', 'groq', 'openrouter', 'ollama']),
    model: z.string(),
    apiKey: z.string().optional(),
    baseUrl: z.string().optional(),
    temperature: z.number(),
  }),
  studyLogs: z
    .array(
      z.object({
        id: z.string(),
        subjectId: z.string(),
        minutes: z.number(),
        completedAt: z.string(),
      })
    )
    .default([]),
  generatedNotes: z.array(GeneratedNoteSetSchema).default([]),
  lastUpdatedAt: z.string(),
});

export function validateImportedState(
  rawJson: string
): { ok: true; state: AcademicState } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(rawJson);
    const result = AcademicStateSchema.safeParse(parsed);
    if (!result.success) {
      return {
        ok: false,
        error: `Invalid backup structure: ${result.error.issues[0]?.message ?? 'unknown field error'}`,
      };
    }
    return {
      ok: true,
      state: {
        ...result.data,
        dashboardConfig: {
          ...DEFAULT_DASHBOARD_CONFIG,
          ...result.data.dashboardConfig,
          widgets: {
            ...DEFAULT_DASHBOARD_CONFIG.widgets,
            ...result.data.dashboardConfig.widgets,
          },
        },
      },
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? `Failed to parse JSON: ${err.message}` : 'Invalid JSON file',
    };
  }
}

export function loadState(): AcademicState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const validated = validateImportedState(raw);
    return validated.ok ? validated.state : null;
  } catch {
    return null;
  }
}

export function saveState(state: AcademicState): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function serializeStateForExport(state: AcademicState, stripApiKey = true): string {
  const safeState: AcademicState = stripApiKey
    ? {
        ...state,
        llmConfig: { ...state.llmConfig, apiKey: '' },
      }
    : state;
  return JSON.stringify(safeState, null, 2);
}
