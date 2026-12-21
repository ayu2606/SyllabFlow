import React, { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import type {
  AcademicState,
  DashboardConfig,
  GeneratedNoteSet,
  LearningResource,
  LLMConfig,
  RoadmapStrategy,
  Subject,
  Topic,
  TopicStatus,
  UserProfile,
} from '@/types/academic';
import { generateRoadmap } from '@/lib/roadmap';
import { analyzeSyllabusLocally } from '@/lib/analyzer-local';
import { createEmptyState, DEFAULT_DASHBOARD_CONFIG, loadState, saveState } from '@/lib/storage';
import { generateId, pickSubjectColor } from '@/lib/utils';

export type NewSubjectDraft = Omit<
  Subject,
  'id' | 'createdAt' | 'updatedAt' | 'studyMinutesLogged' | 'color'
> & { color?: string };

type Action =
  | { type: 'ADD_SUBJECT'; payload: NewSubjectDraft }
  | { type: 'ADD_SUBJECTS_BATCH'; payload: NewSubjectDraft[] }
  | { type: 'UPDATE_SUBJECT'; payload: { subjectId: string; patch: Partial<Pick<Subject, 'name' | 'code' | 'credits' | 'color' | 'instructor' | 'examDate' | 'targetReadiness'>> } }
  | { type: 'DELETE_SUBJECT'; payload: { subjectId: string } }
  | { type: 'SET_TOPIC_STATUS'; payload: { subjectId: string; unitId: string; topicId: string; status: TopicStatus } }
  | { type: 'CYCLE_TOPIC_STATUS'; payload: { subjectId: string; unitId: string; topicId: string } }
  | { type: 'UPDATE_TOPIC'; payload: { subjectId: string; unitId: string; topicId: string; patch: Partial<Topic> } }
  | { type: 'ADD_TOPIC'; payload: { subjectId: string; unitId: string; topic: Omit<Topic, 'id'> } }
  | { type: 'DELETE_TOPIC'; payload: { subjectId: string; unitId: string; topicId: string } }
  | { type: 'ADD_TOPIC_RESOURCES'; payload: { subjectId: string; unitId: string; topicId: string; resources: LearningResource[]; replace?: boolean } }
  | { type: 'TOGGLE_SUBTOPIC'; payload: { subjectId: string; unitId: string; topicId: string; subtopicId: string } }
  | { type: 'ADD_SUBTOPIC'; payload: { subjectId: string; unitId: string; topicId: string; title: string } }
  | { type: 'DELETE_SUBTOPIC'; payload: { subjectId: string; unitId: string; topicId: string; subtopicId: string } }
  | { type: 'SYNC_SUBTOPICS_FROM_SYLLABUS'; payload: { subjectId?: string; overwrite?: boolean } }
  | { type: 'ADD_UNIT'; payload: { subjectId: string; code: string; title: string; weightage?: number } }
  | { type: 'SET_UNIT_STATUS'; payload: { subjectId: string; unitId: string; status: TopicStatus } }
  | { type: 'REGENERATE_ROADMAP'; payload: { subjectId: string; strategy?: RoadmapStrategy; weeksAvailable?: number; hoursPerWeek?: number } }
  | { type: 'LOG_STUDY_MINUTES'; payload: { subjectId: string; minutes: number } }
  | { type: 'SAVE_GENERATED_NOTE'; payload: GeneratedNoteSet }
  | { type: 'DELETE_GENERATED_NOTE'; payload: { noteId: string } }
  | { type: 'UPDATE_PROFILE'; payload: Partial<UserProfile> }
  | { type: 'COMPLETE_ONBOARDING'; payload?: { profile?: UserProfile; dashboardConfig?: Partial<DashboardConfig>; llmConfig?: Partial<LLMConfig>; newSubjects?: Array<NewSubjectDraft> } }
  | { type: 'REOPEN_ONBOARDING' }
  | { type: 'UPDATE_DASHBOARD_CONFIG'; payload: Partial<DashboardConfig> }
  | { type: 'UPDATE_WIDGETS_CONFIG'; payload: Partial<DashboardConfig['widgets']> }
  | { type: 'RESET_DASHBOARD_CONFIG' }
  | { type: 'UPDATE_LLM_CONFIG'; payload: Partial<LLMConfig> }
  | { type: 'REPLACE_STATE'; payload: AcademicState }
  | { type: 'CLEAR_ALL' };

const STATUS_CYCLE: Record<TopicStatus, TopicStatus> = {
  todo: 'in_progress',
  in_progress: 'completed',
  completed: 'todo',
  skipped: 'todo',
};

function reducer(state: AcademicState, action: Action): AcademicState {
  const now = new Date().toISOString();

  switch (action.type) {
    case 'ADD_SUBJECT': {
      const color = action.payload.color || pickSubjectColor(state.subjects.length);
      const newSubject: Subject = {
        ...action.payload,
        color,
        id: generateId('sub'),
        studyMinutesLogged: 0,
        createdAt: now,
        updatedAt: now,
      };
      return {
        ...state,
        subjects: [newSubject, ...state.subjects],
        lastUpdatedAt: now,
      };
    }

    case 'ADD_SUBJECTS_BATCH': {
      if (action.payload.length === 0) return state;
      const created: Subject[] = action.payload.map((draft, idx) => ({
        ...draft,
        color: draft.color || pickSubjectColor(state.subjects.length + idx),
        id: generateId('sub'),
        studyMinutesLogged: 0,
        createdAt: now,
        updatedAt: now,
      }));
      return {
        ...state,
        subjects: [...created, ...state.subjects],
        lastUpdatedAt: now,
      };
    }

    case 'UPDATE_SUBJECT':
      return {
        ...state,
        subjects: state.subjects.map((s) =>
          s.id === action.payload.subjectId
            ? { ...s, ...action.payload.patch, updatedAt: now }
            : s
        ),
        lastUpdatedAt: now,
      };

    case 'DELETE_SUBJECT':
      return {
        ...state,
        subjects: state.subjects.filter((s) => s.id !== action.payload.subjectId),
        studyLogs: state.studyLogs.filter((l) => l.subjectId !== action.payload.subjectId),
        lastUpdatedAt: now,
      };

    case 'SET_TOPIC_STATUS':
    case 'CYCLE_TOPIC_STATUS': {
      const { subjectId, unitId, topicId } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => {
                  if (t.id !== topicId) return t;
                  const nextStatus =
                    action.type === 'SET_TOPIC_STATUS'
                      ? action.payload.status
                      : STATUS_CYCLE[t.status];
                  const nextSubtopics =
                    t.subtopics && (nextStatus === 'completed' || nextStatus === 'todo')
                      ? t.subtopics.map((st) => ({ ...st, completed: nextStatus === 'completed' }))
                      : t.subtopics;
                  return {
                    ...t,
                    status: nextStatus,
                    subtopics: nextSubtopics,
                    completedAt: nextStatus === 'completed' ? now : undefined,
                  };
                }),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'UPDATE_TOPIC': {
      const { subjectId, unitId, topicId, patch } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => (t.id === topicId ? { ...t, ...patch } : t)),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'ADD_TOPIC': {
      const { subjectId, unitId, topic } = action.payload;
      const newTopic: Topic = { ...topic, id: generateId('top') };
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) =>
              u.id === unitId ? { ...u, topics: [...u.topics, newTopic] } : u
            ),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'DELETE_TOPIC': {
      const { subjectId, unitId, topicId } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) =>
              u.id === unitId
                ? { ...u, topics: u.topics.filter((t) => t.id !== topicId) }
                : u
            ),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'ADD_TOPIC_RESOURCES': {
      const { subjectId, unitId, topicId, resources, replace } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => {
                  if (t.id !== topicId) return t;
                  if (replace) return { ...t, resources };
                  const seen = new Set(t.resources.map((r) => r.url));
                  const merged = [...t.resources, ...resources.filter((r) => !seen.has(r.url))];
                  return { ...t, resources: merged };
                }),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'ADD_UNIT': {
      const { subjectId, code, title, weightage } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) =>
          s.id === subjectId
            ? {
                ...s,
                updatedAt: now,
                units: [
                  ...s.units,
                  { id: generateId('unit'), code, title, weightage, topics: [] },
                ],
              }
            : s
        ),
        lastUpdatedAt: now,
      };
    }

    case 'SET_UNIT_STATUS': {
      const { subjectId, unitId, status } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => ({
                  ...t,
                  status,
                  subtopics:
                    t.subtopics && (status === 'completed' || status === 'todo')
                      ? t.subtopics.map((st) => ({ ...st, completed: status === 'completed' }))
                      : t.subtopics,
                  completedAt: status === 'completed' ? now : undefined,
                })),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'TOGGLE_SUBTOPIC': {
      const { subjectId, unitId, topicId, subtopicId } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => {
                  if (t.id !== topicId || !t.subtopics) return t;
                  const nextSubs = t.subtopics.map((st) =>
                    st.id === subtopicId ? { ...st, completed: !st.completed } : st
                  );
                  const doneCount = nextSubs.filter((st) => st.completed).length;
                  const nextStatus: TopicStatus =
                    doneCount === nextSubs.length
                      ? 'completed'
                      : doneCount > 0
                        ? 'in_progress'
                        : 'todo';
                  return {
                    ...t,
                    subtopics: nextSubs,
                    status: nextStatus,
                    completedAt: nextStatus === 'completed' ? now : undefined,
                  };
                }),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'ADD_SUBTOPIC': {
      const { subjectId, unitId, topicId, title } = action.payload;
      const clean = title.trim();
      if (!clean) return state;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => {
                  if (t.id !== topicId) return t;
                  const nextSubs = [
                    ...(t.subtopics || []),
                    { id: generateId('subt'), title: clean, completed: false },
                  ];
                  const doneCount = nextSubs.filter((st) => st.completed).length;
                  const nextStatus: TopicStatus =
                    doneCount === nextSubs.length
                      ? 'completed'
                      : doneCount > 0
                        ? 'in_progress'
                        : 'todo';
                  return { ...t, subtopics: nextSubs, status: nextStatus };
                }),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'DELETE_SUBTOPIC': {
      const { subjectId, unitId, topicId, subtopicId } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          return {
            ...s,
            updatedAt: now,
            units: s.units.map((u) => {
              if (u.id !== unitId) return u;
              return {
                ...u,
                topics: u.topics.map((t) => {
                  if (t.id !== topicId || !t.subtopics) return t;
                  const nextSubs = t.subtopics.filter((st) => st.id !== subtopicId);
                  return {
                    ...t,
                    subtopics: nextSubs.length > 0 ? nextSubs : undefined,
                  };
                }),
              };
            }),
          };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'SYNC_SUBTOPICS_FROM_SYLLABUS': {
      const { subjectId, overwrite } = action.payload;
      let changed = false;
      const nextSubjects = state.subjects.map((s) => {
        if (subjectId && s.id !== subjectId) return s;
        if (!s.rawSyllabus?.trim()) return s;

        const parsed = analyzeSyllabusLocally({
          rawText: s.rawSyllabus,
          subjectName: s.name,
          subjectCode: s.code,
          credits: s.credits,
        });

        let subjectChanged = false;
        const nextUnits = s.units.map((u, uIdx) => {
          const matchedUnit =
            parsed.units.find(
              (pu) =>
                (pu.code && u.code && pu.code.toLowerCase() === u.code.toLowerCase()) ||
                pu.title.toLowerCase() === u.title.toLowerCase()
            ) || parsed.units[uIdx];

          if (!matchedUnit) return u;
          const unitSubtopicsPool = matchedUnit.topics.flatMap((lt) => lt.subtopics || []);
          if (unitSubtopicsPool.length === 0) return u;

          const nextTopics = u.topics.map((t, tIdx) => {
            if (!overwrite && t.subtopics && t.subtopics.length > 0) return t;

            const sourceSubtopics =
              u.topics.length === 1
                ? unitSubtopicsPool
                : matchedUnit.topics[tIdx]?.subtopics && matchedUnit.topics[tIdx].subtopics!.length > 0
                  ? matchedUnit.topics[tIdx].subtopics!
                  : tIdx === 0
                    ? unitSubtopicsPool
                    : [];

            if (sourceSubtopics.length === 0) return t;
            subjectChanged = true;
            const isAlreadyDone = t.status === 'completed';
            return {
              ...t,
              subtopics: sourceSubtopics.map((st) => ({
                id: generateId('subt'),
                title: st.title,
                completed: isAlreadyDone,
              })),
            };
          });

          return { ...u, topics: nextTopics };
        });

        if (!subjectChanged) return s;
        changed = true;
        return { ...s, units: nextUnits, updatedAt: now };
      });

      if (!changed) return state;
      return { ...state, subjects: nextSubjects, lastUpdatedAt: now };
    }

    case 'REGENERATE_ROADMAP': {
      const { subjectId, strategy, weeksAvailable, hoursPerWeek } = action.payload;
      return {
        ...state,
        subjects: state.subjects.map((s) => {
          if (s.id !== subjectId) return s;
          const { roadmap, updatedUnits } = generateRoadmap(s.units, {
            strategy: strategy ?? state.dashboardConfig.roadmapStrategy,
            weeksAvailable,
            hoursPerWeek,
          });
          return { ...s, units: updatedUnits, roadmap, updatedAt: now };
        }),
        lastUpdatedAt: now,
      };
    }

    case 'LOG_STUDY_MINUTES': {
      const { subjectId, minutes } = action.payload;
      if (minutes <= 0) return state;
      return {
        ...state,
        subjects: state.subjects.map((s) =>
          s.id === subjectId
            ? { ...s, studyMinutesLogged: (s.studyMinutesLogged || 0) + minutes, updatedAt: now }
            : s
        ),
        studyLogs: [
          { id: generateId('log'), subjectId, minutes, completedAt: now },
          ...state.studyLogs.slice(0, 199),
        ],
        lastUpdatedAt: now,
      };
    }

    case 'SAVE_GENERATED_NOTE': {
      const existing = state.generatedNotes || [];
      const filtered = existing.filter((n) => n.id !== action.payload.id);
      return {
        ...state,
        generatedNotes: [action.payload, ...filtered].slice(0, 50),
        lastUpdatedAt: now,
      };
    }

    case 'DELETE_GENERATED_NOTE': {
      return {
        ...state,
        generatedNotes: (state.generatedNotes || []).filter(
          (n) => n.id !== action.payload.noteId
        ),
        lastUpdatedAt: now,
      };
    }

    case 'UPDATE_PROFILE':
      return {
        ...state,
        profile: { ...state.profile, ...action.payload },
        lastUpdatedAt: now,
      };

    case 'COMPLETE_ONBOARDING': {
      const payload = action.payload;
      const nextDashboardConfig: DashboardConfig = {
        ...state.dashboardConfig,
        ...(payload?.dashboardConfig ?? {}),
        widgets: {
          ...state.dashboardConfig.widgets,
          ...(payload?.dashboardConfig?.widgets ?? {}),
        },
      };
      const addedSubjects: Subject[] = (payload?.newSubjects ?? [])
        .filter((s) => s.name.trim().length > 0)
        .map((s, idx) => ({
          ...s,
          id: generateId('sub'),
          name: s.name.trim(),
          code: s.code.trim() || `SUB-${idx + 1}`,
          credits: Math.max(1, s.credits || 3),
          color: s.color || pickSubjectColor(state.subjects.length + idx),
          examDate: s.examDate || undefined,
          targetReadiness: s.targetReadiness || nextDashboardConfig.readinessThreshold,
          units: s.units || [],
          roadmap: s.roadmap || [],
          studyMinutesLogged: 0,
          createdAt: now,
          updatedAt: now,
        }));

      return {
        ...state,
        onboardingCompleted: true,
        profile: payload?.profile ? { ...state.profile, ...payload.profile } : state.profile,
        dashboardConfig: nextDashboardConfig,
        llmConfig: payload?.llmConfig ? { ...state.llmConfig, ...payload.llmConfig } : state.llmConfig,
        subjects: [...addedSubjects, ...state.subjects],
        lastUpdatedAt: now,
      };
    }

    case 'REOPEN_ONBOARDING':
      return {
        ...state,
        onboardingCompleted: false,
        lastUpdatedAt: now,
      };

    case 'UPDATE_DASHBOARD_CONFIG':
      return {
        ...state,
        dashboardConfig: { ...state.dashboardConfig, ...action.payload },
        lastUpdatedAt: now,
      };

    case 'UPDATE_WIDGETS_CONFIG':
      return {
        ...state,
        dashboardConfig: {
          ...state.dashboardConfig,
          widgets: { ...state.dashboardConfig.widgets, ...action.payload },
        },
        lastUpdatedAt: now,
      };

    case 'RESET_DASHBOARD_CONFIG':
      return {
        ...state,
        dashboardConfig: {
          ...DEFAULT_DASHBOARD_CONFIG,
          semesterName: state.dashboardConfig.semesterName,
        },
        lastUpdatedAt: now,
      };

    case 'UPDATE_LLM_CONFIG':
      return {
        ...state,
        llmConfig: { ...state.llmConfig, ...action.payload },
        lastUpdatedAt: now,
      };

    case 'REPLACE_STATE':
      return { ...action.payload, lastUpdatedAt: now };

    case 'CLEAR_ALL': {
      const empty = createEmptyState();
      return {
        ...empty,
        onboardingCompleted: false,
        profile: state.profile,
        llmConfig: state.llmConfig,
        dashboardConfig: {
          ...empty.dashboardConfig,
          theme: state.dashboardConfig.theme,
          accent: state.dashboardConfig.accent,
        },
      };
    }

    default:
      return state;
  }
}

interface StoreContextValue {
  state: AcademicState;
  hydrated: boolean;
  syncStatus: 'loading' | 'saving' | 'saved' | 'error';
  dbPath: string | null;
  dispatch: React.Dispatch<Action>;
  addSubject: (subject: NewSubjectDraft) => void;
  addSubjectsBatch: (subjects: NewSubjectDraft[]) => void;
  setTopicStatus: (subjectId: string, unitId: string, topicId: string, status: TopicStatus) => void;
  cycleTopicStatus: (subjectId: string, unitId: string, topicId: string) => void;
  updateConfig: (patch: Partial<DashboardConfig>) => void;
  updateWidgets: (patch: Partial<DashboardConfig['widgets']>) => void;
  updateLlmConfig: (patch: Partial<LLMConfig>) => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function getInitialState(): AcademicState {
  return loadState() ?? createEmptyState();
}

export function AcademicStoreProvider({ children }: { children: React.ReactNode }) {
  const [state, dispatch] = useReducer(reducer, undefined, getInitialState);
  const [hydrated, setHydrated] = React.useState(false);
  const [syncStatus, setSyncStatus] = React.useState<'loading' | 'saving' | 'saved' | 'error'>('loading');
  const [dbPath, setDbPath] = React.useState<string | null>(null);
  const skipNextSaveRef = React.useRef(true);

  // Hydrate from SQLite backend on first mount (auto-migrating localStorage once if SQLite is empty)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/state');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as {
          ok: boolean;
          exists: boolean;
          state: AcademicState | null;
          dbPath?: string;
        };
        if (cancelled) return;
        if (data.dbPath) setDbPath(data.dbPath);

        if (data.ok && data.exists && data.state) {
          const needsSubtopicSync = data.state.subjects.some(
            (s) =>
              Boolean(s.rawSyllabus?.trim()) &&
              s.units.every((u) => u.topics.every((t) => !t.subtopics || t.subtopics.length === 0))
          );
          skipNextSaveRef.current = !needsSubtopicSync;
          dispatch({ type: 'REPLACE_STATE', payload: data.state });
          if (needsSubtopicSync) {
            dispatch({ type: 'SYNC_SUBTOPICS_FROM_SYLLABUS', payload: { overwrite: false } });
          }
          setSyncStatus('saved');
        } else {
          // One-time migration if browser already had localStorage data
          const local = loadState();
          const initialToSave = local ?? createEmptyState();
          if (local) {
            await fetch('/api/state', {
              method: 'PUT',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ state: initialToSave }),
            });
            setSyncStatus('saved');
          } else {
            setSyncStatus('saved');
          }
        }
      } catch {
        if (!cancelled) setSyncStatus('error');
      } finally {
        if (!cancelled) setHydrated(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Keep lightweight localStorage mirror + debounced transactional save to SQLite
  useEffect(() => {
    if (!hydrated) return;
    saveState(state);

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    setSyncStatus('saving');
    const timer = window.setTimeout(() => {
      fetch('/api/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state }),
      })
        .then((res) => {
          setSyncStatus(res.ok ? 'saved' : 'error');
        })
        .catch(() => setSyncStatus('error'));
    }, 250);

    return () => window.clearTimeout(timer);
  }, [state, hydrated]);

  const addSubject = useCallback(
    (subject: NewSubjectDraft) =>
      dispatch({ type: 'ADD_SUBJECT', payload: subject }),
    []
  );

  const addSubjectsBatch = useCallback(
    (subjects: NewSubjectDraft[]) =>
      dispatch({ type: 'ADD_SUBJECTS_BATCH', payload: subjects }),
    []
  );

  const setTopicStatus = useCallback(
    (subjectId: string, unitId: string, topicId: string, status: TopicStatus) =>
      dispatch({ type: 'SET_TOPIC_STATUS', payload: { subjectId, unitId, topicId, status } }),
    []
  );

  const cycleTopicStatus = useCallback(
    (subjectId: string, unitId: string, topicId: string) =>
      dispatch({ type: 'CYCLE_TOPIC_STATUS', payload: { subjectId, unitId, topicId } }),
    []
  );

  const updateConfig = useCallback(
    (patch: Partial<DashboardConfig>) =>
      dispatch({ type: 'UPDATE_DASHBOARD_CONFIG', payload: patch }),
    []
  );

  const updateWidgets = useCallback(
    (patch: Partial<DashboardConfig['widgets']>) =>
      dispatch({ type: 'UPDATE_WIDGETS_CONFIG', payload: patch }),
    []
  );

  const updateLlmConfig = useCallback(
    (patch: Partial<LLMConfig>) =>
      dispatch({ type: 'UPDATE_LLM_CONFIG', payload: patch }),
    []
  );

  const value = useMemo(
    () => ({
      state,
      hydrated,
      syncStatus,
      dbPath,
      dispatch,
      addSubject,
      addSubjectsBatch,
      setTopicStatus,
      cycleTopicStatus,
      updateConfig,
      updateWidgets,
      updateLlmConfig,
    }),
    [state, hydrated, syncStatus, dbPath, addSubject, addSubjectsBatch, setTopicStatus, cycleTopicStatus, updateConfig, updateWidgets, updateLlmConfig]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useAcademicStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error('useAcademicStore must be used within AcademicStoreProvider');
  }
  return ctx;
}
