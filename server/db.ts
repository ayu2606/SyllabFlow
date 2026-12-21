import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  AcademicState,
  DashboardConfig,
  GeneratedNoteSet,
  LearningResource,
  LLMConfig,
  RoadmapMilestone,
  StudySessionLog,
  Subject,
  SubTopic,
  SyllabusUnit,
  Topic,
  UserProfile,
} from '../src/types/academic.js';

export interface DbInfo {
  dbPath: string;
  sizeBytes: number;
  counts: {
    subjects: number;
    units: number;
    topics: number;
    resources: number;
    studyLogs: number;
  };
  lastUpdatedAt: string | null;
}

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS subjects (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  credits REAL NOT NULL DEFAULT 3,
  color TEXT NOT NULL,
  instructor TEXT,
  exam_date TEXT,
  target_readiness REAL NOT NULL DEFAULT 85,
  raw_syllabus TEXT,
  analyzed_by TEXT,
  study_minutes_logged REAL NOT NULL DEFAULT 0,
  roadmap_json TEXT NOT NULL DEFAULT '[]',
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS units (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  code TEXT,
  title TEXT NOT NULL,
  description TEXT,
  weightage REAL,
  target_week_start INTEGER,
  target_week_end INTEGER,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS topics (
  id TEXT PRIMARY KEY,
  unit_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  difficulty TEXT NOT NULL DEFAULT 'core',
  priority TEXT NOT NULL DEFAULT 'medium',
  estimated_hours REAL NOT NULL DEFAULT 2,
  target_week INTEGER,
  prerequisites_json TEXT,
  subtopics_json TEXT,
  notes TEXT,
  completed_at TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (unit_id) REFERENCES units(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS resources (
  id TEXT PRIMARY KEY,
  topic_id TEXT NOT NULL,
  subject_id TEXT NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  provider TEXT NOT NULL,
  type TEXT NOT NULL,
  level TEXT NOT NULL,
  free INTEGER NOT NULL DEFAULT 1,
  estimated_minutes INTEGER,
  why TEXT NOT NULL,
  is_ai_generated INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY (topic_id) REFERENCES topics(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS study_logs (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  minutes REAL NOT NULL,
  completed_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS generated_notes (
  id TEXT PRIMARY KEY,
  subject_id TEXT NOT NULL,
  subject_code TEXT NOT NULL,
  subject_name TEXT NOT NULL,
  title TEXT NOT NULL,
  style TEXT NOT NULL,
  scope TEXT NOT NULL,
  addon_instructions TEXT,
  provider_used TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_units_subject ON units(subject_id);
CREATE INDEX IF NOT EXISTS idx_topics_unit ON topics(unit_id);
CREATE INDEX IF NOT EXISTS idx_topics_subject ON topics(subject_id);
CREATE INDEX IF NOT EXISTS idx_resources_topic ON resources(topic_id);
CREATE INDEX IF NOT EXISTS idx_study_logs_subject ON study_logs(subject_id);
CREATE INDEX IF NOT EXISTS idx_notes_subject ON generated_notes(subject_id);
`;

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function resolveDefaultDbPath(): string {
  const fromEnv = process.env.SYLLABFLOW_DB_PATH?.trim();
  if (fromEnv) return path.resolve(fromEnv);
  return path.resolve(process.cwd(), 'data', 'syllabflow.db');
}

export class AcademicDatabase {
  public readonly dbPath: string;
  private readonly db: DatabaseSync;

  constructor(dbPath?: string) {
    this.dbPath = dbPath || resolveDefaultDbPath();
    if (this.dbPath !== ':memory:') {
      fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    if (this.dbPath !== ':memory:') {
      this.db.exec('PRAGMA journal_mode = WAL;');
    }
    this.db.exec(SCHEMA_SQL);
    this.ensureColumn('topics', 'subtopics_json', 'TEXT');
  }

  private ensureColumn(table: string, column: string, definition: string): void {
    const cols = this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === column)) {
      this.db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  public hasData(): boolean {
    const row = this.db.prepare('SELECT COUNT(*) AS cnt FROM app_meta').get() as { cnt: number };
    const subRow = this.db.prepare('SELECT COUNT(*) AS cnt FROM subjects').get() as { cnt: number };
    return Number(row?.cnt ?? 0) > 0 || Number(subRow?.cnt ?? 0) > 0;
  }

  public loadState(): AcademicState | null {
    if (!this.hasData()) return null;

    const metaRows = this.db.prepare('SELECT key, value FROM app_meta').all() as Array<{
      key: string;
      value: string;
    }>;
    const meta = new Map<string, string>();
    for (const r of metaRows) meta.set(r.key, r.value);

    const subjectRows = this.db
      .prepare('SELECT * FROM subjects ORDER BY sort_order ASC, created_at DESC')
      .all() as Array<Record<string, unknown>>;

    const unitRows = this.db
      .prepare('SELECT * FROM units ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const topicRows = this.db
      .prepare('SELECT * FROM topics ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const resourceRows = this.db
      .prepare('SELECT * FROM resources ORDER BY sort_order ASC')
      .all() as Array<Record<string, unknown>>;

    const logRows = this.db
      .prepare('SELECT id, subject_id, minutes, completed_at FROM study_logs ORDER BY completed_at DESC LIMIT 500')
      .all() as Array<{ id: string; subject_id: string; minutes: number; completed_at: string }>;

    const noteRows = this.db
      .prepare('SELECT payload_json FROM generated_notes ORDER BY updated_at DESC LIMIT 100')
      .all() as Array<{ payload_json: string }>;

    const resourcesByTopic = new Map<string, LearningResource[]>();
    for (const r of resourceRows) {
      const topicId = String(r.topic_id);
      const list = resourcesByTopic.get(topicId) || [];
      list.push({
        id: String(r.id),
        title: String(r.title),
        url: String(r.url),
        provider: String(r.provider),
        type: String(r.type) as LearningResource['type'],
        level: String(r.level) as LearningResource['level'],
        free: Number(r.free) === 1,
        estimatedMinutes: r.estimated_minutes != null ? Number(r.estimated_minutes) : undefined,
        why: String(r.why),
        isAiGenerated: Number(r.is_ai_generated) === 1 ? true : undefined,
      });
      resourcesByTopic.set(topicId, list);
    }

    const topicsByUnit = new Map<string, Topic[]>();
    for (const t of topicRows) {
      const unitId = String(t.unit_id);
      const topicId = String(t.id);
      const list = topicsByUnit.get(unitId) || [];
      list.push({
        id: topicId,
        title: String(t.title),
        description: t.description != null ? String(t.description) : undefined,
        status: String(t.status) as Topic['status'],
        difficulty: String(t.difficulty) as Topic['difficulty'],
        priority: String(t.priority) as Topic['priority'],
        estimatedHours: Number(t.estimated_hours),
        targetWeek: t.target_week != null ? Number(t.target_week) : undefined,
        prerequisites: safeJsonParse<string[] | undefined>(
          t.prerequisites_json != null ? String(t.prerequisites_json) : undefined,
          undefined
        ),
        subtopics: safeJsonParse<SubTopic[] | undefined>(
          t.subtopics_json != null ? String(t.subtopics_json) : undefined,
          undefined
        ),
        notes: t.notes != null ? String(t.notes) : undefined,
        completedAt: t.completed_at != null ? String(t.completed_at) : undefined,
        resources: resourcesByTopic.get(topicId) || [],
      });
      topicsByUnit.set(unitId, list);
    }

    const unitsBySubject = new Map<string, SyllabusUnit[]>();
    for (const u of unitRows) {
      const subjectId = String(u.subject_id);
      const unitId = String(u.id);
      const list = unitsBySubject.get(subjectId) || [];
      list.push({
        id: unitId,
        code: u.code != null ? String(u.code) : undefined,
        title: String(u.title),
        description: u.description != null ? String(u.description) : undefined,
        weightage: u.weightage != null ? Number(u.weightage) : undefined,
        targetWeekStart: u.target_week_start != null ? Number(u.target_week_start) : undefined,
        targetWeekEnd: u.target_week_end != null ? Number(u.target_week_end) : undefined,
        topics: topicsByUnit.get(unitId) || [],
      });
      unitsBySubject.set(subjectId, list);
    }

    const subjects: Subject[] = subjectRows.map((s) => {
      const id = String(s.id);
      return {
        id,
        code: String(s.code),
        name: String(s.name),
        credits: Number(s.credits),
        color: String(s.color),
        instructor: s.instructor != null ? String(s.instructor) : undefined,
        examDate: s.exam_date != null ? String(s.exam_date) : undefined,
        targetReadiness: Number(s.target_readiness),
        rawSyllabus: s.raw_syllabus != null ? String(s.raw_syllabus) : undefined,
        analyzedBy: s.analyzed_by != null ? String(s.analyzed_by) : undefined,
        studyMinutesLogged: Number(s.study_minutes_logged || 0),
        roadmap: safeJsonParse<RoadmapMilestone[]>(String(s.roadmap_json || '[]'), []),
        units: unitsBySubject.get(id) || [],
        createdAt: String(s.created_at),
        updatedAt: String(s.updated_at),
      };
    });

    const studyLogs: StudySessionLog[] = logRows.map((l) => ({
      id: l.id,
      subjectId: l.subject_id,
      minutes: Number(l.minutes),
      completedAt: l.completed_at,
    }));

    const generatedNotes: GeneratedNoteSet[] = noteRows
      .map((nr) => safeJsonParse<GeneratedNoteSet | null>(nr.payload_json, null))
      .filter((n): n is GeneratedNoteSet => Boolean(n));

    const profile = safeJsonParse<UserProfile>(meta.get('profile'), {
      name: '',
      institution: '',
      program: '',
      academicYear: '',
    });

    const dashboardConfig = safeJsonParse<DashboardConfig | null>(meta.get('dashboard_config'), null);
    const llmConfig = safeJsonParse<LLMConfig | null>(meta.get('llm_config'), null);
    if (!dashboardConfig || !llmConfig) return null;

    return {
      version: Number(meta.get('version') || 2),
      onboardingCompleted: meta.get('onboarding_completed') === 'true',
      profile,
      subjects,
      dashboardConfig,
      llmConfig,
      studyLogs,
      generatedNotes,
      lastUpdatedAt: meta.get('last_updated_at') || new Date().toISOString(),
    };
  }

  public saveState(state: AcademicState): { updatedAt: string } {
    const now = state.lastUpdatedAt || new Date().toISOString();

    const upsertMeta = this.db.prepare(
      'INSERT INTO app_meta (key, value, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at'
    );
    const insertSubject = this.db.prepare(`
      INSERT INTO subjects (
        id, code, name, credits, color, instructor, exam_date,
        target_readiness, raw_syllabus, analyzed_by, study_minutes_logged,
        roadmap_json, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertUnit = this.db.prepare(`
      INSERT INTO units (
        id, subject_id, code, title, description, weightage,
        target_week_start, target_week_end, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertTopic = this.db.prepare(`
      INSERT INTO topics (
        id, unit_id, subject_id, title, description, status, difficulty,
        priority, estimated_hours, target_week, prerequisites_json,
        subtopics_json, notes, completed_at, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertResource = this.db.prepare(`
      INSERT INTO resources (
        id, topic_id, subject_id, title, url, provider, type, level,
        free, estimated_minutes, why, is_ai_generated, sort_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insertLog = this.db.prepare(`
      INSERT INTO study_logs (id, subject_id, minutes, completed_at)
      VALUES (?, ?, ?, ?)
    `);
    const insertNote = this.db.prepare(`
      INSERT INTO generated_notes (
        id, subject_id, subject_code, subject_name, title, style, scope,
        addon_instructions, provider_used, payload_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    this.db.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      // Save metadata
      upsertMeta.run('version', String(state.version), now);
      upsertMeta.run('onboarding_completed', String(Boolean(state.onboardingCompleted)), now);
      upsertMeta.run('profile', JSON.stringify(state.profile), now);
      upsertMeta.run('dashboard_config', JSON.stringify(state.dashboardConfig), now);
      upsertMeta.run('llm_config', JSON.stringify(state.llmConfig), now);
      upsertMeta.run('last_updated_at', now, now);

      // Replace relational tables cleanly in one atomic transaction
      this.db.exec('DELETE FROM resources; DELETE FROM topics; DELETE FROM units; DELETE FROM subjects; DELETE FROM study_logs; DELETE FROM generated_notes;');

      state.subjects.forEach((subject, sIdx) => {
        insertSubject.run(
          subject.id,
          subject.code,
          subject.name,
          subject.credits,
          subject.color,
          subject.instructor ?? null,
          subject.examDate ?? null,
          subject.targetReadiness,
          subject.rawSyllabus ?? null,
          subject.analyzedBy ?? null,
          subject.studyMinutesLogged || 0,
          JSON.stringify(subject.roadmap || []),
          sIdx,
          subject.createdAt,
          subject.updatedAt
        );

        subject.units.forEach((unit, uIdx) => {
          insertUnit.run(
            unit.id,
            subject.id,
            unit.code ?? null,
            unit.title,
            unit.description ?? null,
            unit.weightage ?? null,
            unit.targetWeekStart ?? null,
            unit.targetWeekEnd ?? null,
            uIdx
          );

          unit.topics.forEach((topic, tIdx) => {
            insertTopic.run(
              topic.id,
              unit.id,
              subject.id,
              topic.title,
              topic.description ?? null,
              topic.status,
              topic.difficulty,
              topic.priority,
              topic.estimatedHours,
              topic.targetWeek ?? null,
              topic.prerequisites ? JSON.stringify(topic.prerequisites) : null,
              topic.subtopics ? JSON.stringify(topic.subtopics) : null,
              topic.notes ?? null,
              topic.completedAt ?? null,
              tIdx
            );

            topic.resources.forEach((res, rIdx) => {
              insertResource.run(
                res.id,
                topic.id,
                subject.id,
                res.title,
                res.url,
                res.provider,
                res.type,
                res.level,
                res.free ? 1 : 0,
                res.estimatedMinutes ?? null,
                res.why,
                res.isAiGenerated ? 1 : 0,
                rIdx
              );
            });
          });
        });
      });

      for (const log of state.studyLogs || []) {
        insertLog.run(log.id, log.subjectId, log.minutes, log.completedAt);
      }

      for (const note of state.generatedNotes || []) {
        insertNote.run(
          note.id,
          note.subjectId,
          note.subjectCode,
          note.subjectName,
          note.title,
          note.style,
          note.scope,
          note.addonInstructions ?? null,
          note.providerUsed,
          JSON.stringify(note),
          note.createdAt,
          note.updatedAt
        );
      }

      this.db.exec('COMMIT');
      return { updatedAt: now };
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public reset(): void {
    this.db.exec('BEGIN IMMEDIATE TRANSACTION');
    try {
      this.db.exec('DELETE FROM resources; DELETE FROM topics; DELETE FROM units; DELETE FROM subjects; DELETE FROM study_logs; DELETE FROM generated_notes; DELETE FROM app_meta;');
      this.db.exec('COMMIT');
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    }
  }

  public getInfo(): DbInfo {
    const countOf = (table: string) => {
      const row = this.db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
      return Number(row?.cnt ?? 0);
    };
    const metaRow = this.db
      .prepare("SELECT value FROM app_meta WHERE key = 'last_updated_at'")
      .get() as { value: string } | undefined;

    let sizeBytes = 0;
    if (this.dbPath !== ':memory:' && fs.existsSync(this.dbPath)) {
      sizeBytes = fs.statSync(this.dbPath).size;
    }

    return {
      dbPath: this.dbPath,
      sizeBytes,
      counts: {
        subjects: countOf('subjects'),
        units: countOf('units'),
        topics: countOf('topics'),
        resources: countOf('resources'),
        studyLogs: countOf('study_logs'),
      },
      lastUpdatedAt: metaRow?.value ?? null,
    };
  }

  public close(): void {
    this.db.close();
  }
}
