export type TopicStatus = 'todo' | 'in_progress' | 'completed' | 'skipped';
export type DifficultyLevel = 'foundational' | 'core' | 'advanced';
export type PriorityLevel = 'low' | 'medium' | 'high';
export type ResourceType =
  | 'video'
  | 'playlist'
  | 'course'
  | 'docs'
  | 'book'
  | 'practice'
  | 'cheatsheet'
  | 'project';

export interface LearningResource {
  id: string;
  title: string;
  url: string;
  provider: string;
  type: ResourceType;
  level: 'beginner' | 'intermediate' | 'advanced';
  free: boolean;
  estimatedMinutes?: number;
  why: string;
  isAiGenerated?: boolean;
}

export interface SubTopic {
  id: string;
  title: string;
  completed: boolean;
  estimatedHours?: number;
}

export interface Topic {
  id: string;
  title: string;
  description?: string;
  status: TopicStatus;
  difficulty: DifficultyLevel;
  priority: PriorityLevel;
  estimatedHours: number;
  targetWeek?: number;
  prerequisites?: string[];
  subtopics?: SubTopic[];
  resources: LearningResource[];
  notes?: string;
  completedAt?: string;
}

export interface SyllabusUnit {
  id: string;
  code?: string;
  title: string;
  description?: string;
  weightage?: number; // percentage 0-100 if known
  targetWeekStart?: number;
  targetWeekEnd?: number;
  topics: Topic[];
}

export interface RoadmapMilestone {
  week: number;
  title: string;
  focus: string;
  goal: string;
  unitIds: string[];
  topicIds: string[];
  estimatedHours: number;
}

export interface Subject {
  id: string;
  code: string;
  name: string;
  credits: number;
  color: string;
  instructor?: string;
  examDate?: string; // ISO date YYYY-MM-DD
  targetReadiness: number; // e.g., 85 (%)
  rawSyllabus?: string;
  units: SyllabusUnit[];
  roadmap: RoadmapMilestone[];
  analyzedBy?: string; // e.g. 'local', 'gemini:gemini-2.5-flash', 'openai:gpt-4o-mini'
  studyMinutesLogged: number;
  createdAt: string;
  updatedAt: string;
}

export type LLMProviderId =
  | 'local'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'openrouter'
  | 'ollama';

export interface LLMConfig {
  provider: LLMProviderId;
  model: string;
  apiKey?: string; // kept optional; user may use server .env instead
  baseUrl?: string; // for ollama or custom OpenAI-compatible
  temperature: number;
}

export type ProgressMode = 'topics' | 'hours' | 'weighted';
export type PrimaryMetric = 'left' | 'completed';
export type DashboardViewMode = 'cards' | 'table' | 'split';
export type DashboardDensity = 'comfortable' | 'compact';
export type SubjectSortBy =
  | 'pct_left_desc'
  | 'pct_left_asc'
  | 'exam_date'
  | 'hours_left'
  | 'priority'
  | 'name';
export type SubjectFilter = 'all' | 'active' | 'at_risk' | 'completed';
export type RoadmapStrategy =
  | 'balanced'
  | 'high_priority'
  | 'prerequisites'
  | 'exam_crunch';
export type ThemeMode = 'light' | 'dark' | 'system';
export type AccentColor =
  | 'indigo'
  | 'emerald'
  | 'cyan'
  | 'amber'
  | 'rose'
  | 'violet';

export interface DashboardWidgetsConfig {
  kpiStrip: boolean;
  progressChart: boolean;
  subjectTracker: boolean;
  upNextQueue: boolean;
  upcomingExams: boolean;
  focusTimer: boolean;
  readinessAlert: boolean;
}

export interface DashboardConfig {
  semesterName: string;
  dailyStudyHours: number;
  studyDaysPerWeek: number;
  readinessThreshold: number; // %
  examWarningDays: number;
  progressMode: ProgressMode;
  primaryMetric: PrimaryMetric;
  viewMode: DashboardViewMode;
  density: DashboardDensity;
  columns: 2 | 3 | 4;
  sortBy: SubjectSortBy;
  filter: SubjectFilter;
  showHours: boolean;
  showUnitPills: boolean;
  showResourceCount: boolean;
  showExamCountdown: boolean;
  showStreakBanner: boolean;
  theme: ThemeMode;
  accent: AccentColor;
  widgets: DashboardWidgetsConfig;
  roadmapStrategy: RoadmapStrategy;
}

export interface StudySessionLog {
  id: string;
  subjectId: string;
  minutes: number;
  completedAt: string;
}

export interface UserProfile {
  name: string;
  institution: string;
  program: string;
  academicYear: string;
}

export type NoteStyle = 'concise' | 'detailed' | 'cheatsheet' | 'qa';
export type NoteScope = 'single_unit' | 'selected_units' | 'all_units';

export interface NoteDefinition {
  term: string;
  definition: string;
}

export interface NoteExample {
  title: string;
  content: string;
  explanation?: string;
}

export interface SubtopicNoteSection {
  subtopicTitle: string;
  definition?: string;
  explanation: string;
  keyPoints: string[];
  example?: NoteExample;
}

export interface GeneratedNoteTopic {
  topicTitle: string;
  subtopicsCovered: string[];
  summary: string;
  definitions: NoteDefinition[];
  keyPoints: string[];
  examples: NoteExample[];
  subtopicNotes?: SubtopicNoteSection[];
  examTips: string[];
  practiceQuestions?: string[];
}

export interface GeneratedNoteUnit {
  unitId?: string;
  unitCode: string;
  unitTitle: string;
  overview: string;
  topics: GeneratedNoteTopic[];
}

export interface GeneratedNoteSet {
  id: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  title: string;
  style: NoteStyle;
  scope: NoteScope;
  unitIds: string[];
  includeDefinitions: boolean;
  includeExamples: boolean;
  includeExamTips: boolean;
  includePracticeQuestions: boolean;
  addonInstructions?: string;
  improvementHistory?: string[];
  providerUsed: string;
  usedFallback?: boolean;
  fallbackReason?: string;
  markdown?: string;
  units: GeneratedNoteUnit[];
  createdAt: string;
  updatedAt: string;
}

export interface AcademicState {
  version: number;
  onboardingCompleted: boolean;
  profile: UserProfile;
  subjects: Subject[];
  dashboardConfig: DashboardConfig;
  llmConfig: LLMConfig;
  studyLogs: StudySessionLog[];
  generatedNotes?: GeneratedNoteSet[];
  lastUpdatedAt: string;
}

export interface ModelInfo {
  id: string;
  name: string;
  contextLength?: number;
  description?: string;
  isFree?: boolean;
}

export interface SubjectProgressMetrics {
  subjectId: string;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  todoTopics: number;
  skippedTopics: number;
  leftTopics: number; // todo + in_progress
  totalHours: number;
  completedHours: number;
  inProgressHours: number;
  leftHours: number;
  percentCompleted: number; // 0-100 rounded to 1 decimal
  percentLeft: number; // 0-100 rounded to 1 decimal (exact complement)
  rawPercentCompleted: number; // unrounded
  rawPercentLeft: number; // unrounded
  daysUntilExam: number | null;
  requiredHoursPerDay: number | null;
  paceStatus: 'completed' | 'on_track' | 'tight' | 'behind' | 'no_exam';
  nextTopics: Array<{ unitId: string; unitTitle: string; topic: Topic }>;
}

export interface SubtopicUnitBreakdown {
  unitId: string;
  unitCode: string;
  unitTitle: string;
  totalTopics: number;
  totalSubtopics: number;
  completedSubtopics: number;
  remainingSubtopics: number;
  percentCompleted: number;
  totalHours: number;
  completedHours: number;
  topics: Array<{
    topicId: string;
    title: string;
    status: TopicStatus;
    difficulty: DifficultyLevel;
    priority: PriorityLevel;
    totalSubtopics: number;
    completedSubtopics: number;
    percentCompleted: number;
    estimatedHours: number;
    subtopics: SubTopic[];
  }>;
}

export interface SubtopicDimensionStat {
  key: string;
  label: string;
  totalSubtopics: number;
  completedSubtopics: number;
  remainingSubtopics: number;
  percentCompleted: number;
}

export interface SubjectSubtopicAnalytics {
  subjectId: string;
  totalSubtopics: number;
  completedSubtopics: number;
  remainingSubtopics: number;
  percentCompleted: number;
  totalHours: number;
  completedHours: number;
  units: SubtopicUnitBreakdown[];
  byDifficulty: SubtopicDimensionStat[];
  byPriority: SubtopicDimensionStat[];
  weakestUnits: SubtopicUnitBreakdown[];
}

export interface OverallProgressMetrics {
  totalSubjects: number;
  completedSubjects: number;
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  leftTopics: number;
  totalHours: number;
  completedHours: number;
  leftHours: number;
  percentCompleted: number;
  percentLeft: number;
  totalStudyMinutesLogged: number;
  atRiskCount: number;
}

export interface AnalyzedSyllabusResult {
  subjectName: string;
  subjectCode: string;
  credits: number;
  summary: string;
  recommendedWeeks: number;
  providerUsed: string;
  usedFallback: boolean;
  fallbackReason?: string;
  units: SyllabusUnit[];
  roadmap: RoadmapMilestone[];
  keyTakeaways: string[];
}

export type ActiveRoute =
  | 'dashboard'
  | 'subjects'
  | 'subject-detail'
  | 'analyzer'
  | 'notes'
  | 'roadmap'
  | 'resources'
  | 'settings';
