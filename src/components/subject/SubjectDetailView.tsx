import { useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  BookMarked,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Loader2,
  Map as MapIcon,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SkipForward,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  DifficultyLevel,
  PriorityLevel,
  RoadmapStrategy,
  Subject,
  SubjectProgressMetrics,
  Topic,
  TopicStatus,
} from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { fetchTopicResourcesWithLlm } from '@/lib/llm-client';
import { calculateUnitProgress } from '@/lib/progress';
import type { SubjectDetailTab } from '@/lib/routing';
import { cn, formatDateShort, formatHours, SUBJECT_PALETTE } from '@/lib/utils';
import { useToast } from '@/components/ui/Toast';
import { SubtopicAnalyticsPanel } from './SubtopicAnalyticsPanel';
import {
  Badge,
  Button,
  Card,
  Input,
  Modal,
  ProgressRing,
  Select,
  Textarea,
} from '@/components/ui/Primitives';

const STATUS_META: Record<
  TopicStatus,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string }
> = {
  completed: { label: 'Completed', icon: CheckCircle2, color: 'text-[var(--success)]' },
  in_progress: { label: 'In Progress', icon: Clock, color: 'text-[var(--info)]' },
  todo: { label: 'To Do', icon: Circle, color: 'text-[var(--text-muted)]' },
  skipped: { label: 'Skipped', icon: SkipForward, color: 'text-[var(--text-muted)] opacity-60' },
};

export function SubjectDetailView({
  subject,
  metrics,
  activeTab,
  onTabChange,
  onOpenNotes,
  onBack,
  onDeleted,
}: {
  subject: Subject;
  metrics: SubjectProgressMetrics;
  activeTab: SubjectDetailTab;
  onTabChange: (tab: SubjectDetailTab) => void;
  onOpenNotes: () => void;
  onBack: () => void;
  onDeleted: () => void;
}) {
  const { state, dispatch, setTopicStatus } = useAcademicStore();
  const { pushToast } = useToast();
  const tab = activeTab;
  const setTab = onTabChange;
  const [topicSearch, setTopicSearch] = useState('');
  const [topicFilter, setTopicFilter] = useState<'all' | 'left' | 'completed' | 'high'>('all');
  const [collapsedUnits, setCollapsedUnits] = useState<Record<string, boolean>>({});
  const [expandedTopics, setExpandedTopics] = useState<Record<string, boolean>>({});
  const [subtopicDrafts, setSubtopicDrafts] = useState<Record<string, string>>({});
  const [loadingResTopicId, setLoadingResTopicId] = useState<string | null>(null);
  const [resFeedback, setResFeedback] = useState<Record<string, string>>({});

  // Modals
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [editSubjectOpen, setEditSubjectOpen] = useState(false);
  const [editName, setEditName] = useState(subject.name);
  const [editCode, setEditCode] = useState(subject.code);
  const [editCredits, setEditCredits] = useState(subject.credits);
  const [editInstructor, setEditInstructor] = useState(subject.instructor || '');
  const [editColor, setEditColor] = useState(subject.color);
  const [editExamDate, setEditExamDate] = useState(subject.examDate || '');

  const [addTopicUnitId, setAddTopicUnitId] = useState<string | null>(null);
  const [newTopicTitle, setNewTopicTitle] = useState('');
  const [newTopicHours, setNewTopicHours] = useState(2);
  const [newTopicPriority, setNewTopicPriority] = useState<PriorityLevel>('medium');
  const [newTopicDifficulty, setNewTopicDifficulty] = useState<DifficultyLevel>('core');

  const [addUnitOpen, setAddUnitOpen] = useState(false);
  const [newUnitCode, setNewUnitCode] = useState(`Unit ${subject.units.length + 1}`);
  const [newUnitTitle, setNewUnitTitle] = useState('');

  const [roadmapStrategy, setRoadmapStrategy] = useState<RoadmapStrategy>(
    state.dashboardConfig.roadmapStrategy
  );
  const [roadmapWeeks, setRoadmapWeeks] = useState(Math.max(2, subject.roadmap.length || 6));

  const toggleUnit = (id: string) =>
    setCollapsedUnits((prev) => ({ ...prev, [id]: !prev[id] }));

  const toggleTopic = (id: string) =>
    setExpandedTopics((prev) => ({ ...prev, [id]: !prev[id] }));

  const handleFindMoreResources = async (unitId: string, unitTitle: string, topic: Topic) => {
    setLoadingResTopicId(topic.id);
    setResFeedback((p) => ({ ...p, [topic.id]: '' }));
    const res = await fetchTopicResourcesWithLlm({
      topicTitle: topic.title,
      subjectName: subject.name,
      unitTitle,
      llmConfig: state.llmConfig,
    });
    dispatch({
      type: 'ADD_TOPIC_RESOURCES',
      payload: {
        subjectId: subject.id,
        unitId,
        topicId: topic.id,
        resources: res.resources,
      },
    });
    setExpandedTopics((prev) => ({ ...prev, [topic.id]: true }));
    setResFeedback((p) => ({
      ...p,
      [topic.id]: res.usedFallback
        ? `Added curated resources (${res.fallbackReason || 'LLM fallback'})`
        : `Fetched via ${res.providerUsed}`,
    }));
    setLoadingResTopicId(null);
  };

  const handleSaveSubjectEdit = () => {
    dispatch({
      type: 'UPDATE_SUBJECT',
      payload: {
        subjectId: subject.id,
        patch: {
          name: editName.trim() || subject.name,
          code: editCode.trim() || subject.code,
          credits: Math.max(1, editCredits),
          instructor: editInstructor.trim() || undefined,
          color: editColor,
          examDate: editExamDate || undefined,
        },
      },
    });
    pushToast('Subject details updated');
    setEditSubjectOpen(false);
  };

  const handleAddTopic = () => {
    if (!addTopicUnitId || !newTopicTitle.trim()) return;
    dispatch({
      type: 'ADD_TOPIC',
      payload: {
        subjectId: subject.id,
        unitId: addTopicUnitId,
        topic: {
          title: newTopicTitle.trim(),
          status: 'todo',
          estimatedHours: Math.max(0.5, newTopicHours),
          priority: newTopicPriority,
          difficulty: newTopicDifficulty,
          resources: [],
        },
      },
    });
    setNewTopicTitle('');
    setAddTopicUnitId(null);
  };

  const handleAddUnit = () => {
    if (!newUnitTitle.trim()) return;
    dispatch({
      type: 'ADD_UNIT',
      payload: {
        subjectId: subject.id,
        code: newUnitCode.trim() || `Unit ${subject.units.length + 1}`,
        title: newUnitTitle.trim(),
      },
    });
    setNewUnitTitle('');
    setAddUnitOpen(false);
  };

  // Map topicId -> { unitId, topic } for roadmap view
  const topicLookup = new Map<string, { unitId: string; unitTitle: string; topic: Topic }>();
  subject.units.forEach((u) => {
    u.topics.forEach((t) => topicLookup.set(t.id, { unitId: u.id, unitTitle: u.title, topic: t }));
  });

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Back + Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="ghost" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="soft" size="sm" onClick={onOpenNotes}>
            <FileText className="h-3.5 w-3.5" />
            AI Notes (PDF)
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditName(subject.name);
              setEditCode(subject.code);
              setEditCredits(subject.credits);
              setEditInstructor(subject.instructor || '');
              setEditColor(subject.color);
              setEditExamDate(subject.examDate || '');
              setEditSubjectOpen(true);
            }}
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit Subject
          </Button>
          <Button
            variant="danger"
            size="sm"
            onClick={() => setDeleteConfirmOpen(true)}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Delete
          </Button>
        </div>
      </div>

      {/* Subject Progress Hero */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="space-y-2 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="rounded-md px-2.5 py-0.5 font-mono-num text-xs font-bold text-white"
                style={{ backgroundColor: subject.color }}
              >
                {subject.code}
              </span>
              <Badge tone="neutral">{subject.credits} Credits</Badge>
              {subject.examDate && (
                <Badge tone={metrics.paceStatus === 'behind' ? 'danger' : 'info'}>
                  Exam: {formatDateShort(subject.examDate)}
                  {metrics.daysUntilExam !== null && metrics.daysUntilExam >= 0
                    ? ` (${metrics.daysUntilExam}d left)`
                    : ''}
                </Badge>
              )}
              {subject.analyzedBy && (
                <Badge tone="accent">{subject.analyzedBy}</Badge>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--text)]">
              {subject.name}
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
              <div className="rounded-xl bg-[var(--success-soft)] px-3.5 py-2.5">
                <div className="text-[11px] text-[var(--success)]">% Completed</div>
                <div className="font-mono-num text-lg font-bold text-[var(--success)]">
                  {metrics.percentCompleted}%
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Completed</div>
                <div className="font-mono-num text-lg font-bold text-[var(--text)]">
                  {metrics.completedTopics}/{metrics.totalTopics - metrics.skippedTopics}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Topics Left</div>
                <div className="font-mono-num text-lg font-bold text-[var(--text)]">
                  {metrics.leftTopics}
                </div>
              </div>
              <div className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                <div className="text-[11px] text-[var(--text-muted)]">Hours Left</div>
                <div className="font-mono-num text-lg font-bold text-[var(--text)]">
                  {formatHours(metrics.leftHours)}
                </div>
              </div>
            </div>
          </div>

          <ProgressRing
            percent={metrics.percentCompleted}
            size={104}
            stroke={9}
            color={metrics.percentCompleted === 100 ? 'var(--success)' : subject.color}
            label={`${metrics.percentCompleted}%`}
            sublabel="completed"
          />
        </div>
      </Card>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1">
          <button
            type="button"
            onClick={() => setTab('syllabus')}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer transition-colors',
              tab === 'syllabus'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            <BookMarked className="h-4 w-4" />
            Syllabus & Resources
          </button>
          <button
            type="button"
            onClick={() => setTab('analytics')}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer transition-colors',
              tab === 'analytics'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            <BarChart3 className="h-4 w-4" />
            Sub-Topic Analytics
          </button>
          <button
            type="button"
            onClick={() => setTab('roadmap')}
            className={cn(
              'flex items-center gap-2 rounded-lg px-4 py-1.5 text-sm font-medium cursor-pointer transition-colors',
              tab === 'roadmap'
                ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            <MapIcon className="h-4 w-4" />
            Roadmap ({subject.roadmap.length} wks)
          </button>
        </div>

        {tab === 'syllabus' && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setNewUnitCode(`Unit ${subject.units.length + 1}`);
              setAddUnitOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Unit
          </Button>
        )}
      </div>

      {/* SYLLABUS TAB */}
      {tab === 'analytics' ? (
        <SubtopicAnalyticsPanel subject={subject} />
      ) : tab === 'syllabus' ? (
        <div className="space-y-4">
          {/* Search & Filter Toolbar */}
          {subject.units.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
                  <input
                    type="search"
                    value={topicSearch}
                    onChange={(e) => setTopicSearch(e.target.value)}
                    placeholder="Filter topics or sub-topics…"
                    className="w-52 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] pl-8 pr-2.5 py-1 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
                  />
                </div>
                <div className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 text-xs">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'left', label: 'Left' },
                      { id: 'completed', label: 'Done' },
                      { id: 'high', label: 'High Priority' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setTopicFilter(f.id)}
                      className={cn(
                        'rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors',
                        topicFilter === f.id
                          ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => setCollapsedUnits({})}
                >
                  Expand All
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs"
                  onClick={() => {
                    const next: Record<string, boolean> = {};
                    subject.units.forEach((u) => (next[u.id] = true));
                    setCollapsedUnits(next);
                  }}
                >
                  Collapse All
                </Button>
              </div>
            </div>
          )}

          {subject.units.map((unit, uIdx) => {
            const uProg = calculateUnitProgress(unit, state.dashboardConfig.progressMode);
            const collapsed = Boolean(collapsedUnits[unit.id]);
            const q = topicSearch.trim().toLowerCase();
            const filteredTopics = unit.topics.filter((t) => {
              if (topicFilter === 'left' && (t.status === 'completed' || t.status === 'skipped')) return false;
              if (topicFilter === 'completed' && t.status !== 'completed') return false;
              if (topicFilter === 'high' && t.priority !== 'high') return false;
              if (!q) return true;
              return (
                t.title.toLowerCase().includes(q) ||
                Boolean(t.subtopics?.some((st) => st.title.toLowerCase().includes(q)))
              );
            });
            if ((q || topicFilter !== 'all') && filteredTopics.length === 0) return null;

            return (
              <Card key={unit.id} className="overflow-hidden">
                {/* Unit Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 bg-[var(--bg-subtle)]/55 px-4 py-3.5 border-b border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => toggleUnit(unit.id)}
                    className="flex items-center gap-2.5 text-left min-w-0 flex-1 cursor-pointer"
                  >
                    {collapsed ? (
                      <ChevronRight className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-num text-xs font-bold text-[var(--accent)]">
                          {unit.code || `Unit ${uIdx + 1}`}
                        </span>
                        <span className="font-semibold text-sm text-[var(--text)]">
                          {unit.title}
                        </span>
                        {unit.weightage !== undefined && (
                          <Badge tone="neutral" className="text-[10px]">
                            {unit.weightage}% weight
                          </Badge>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)] font-mono-num">
                        {uProg.completedTopics} done · {uProg.leftTopics} left ·{' '}
                        <strong className="text-[var(--text)]">{uProg.percentCompleted}% completed</strong> ·{' '}
                        {formatHours(uProg.leftHours)} est. left
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      title="Mark all topics in unit complete"
                      onClick={() =>
                        dispatch({
                          type: 'SET_UNIT_STATUS',
                          payload: { subjectId: subject.id, unitId: unit.id, status: 'completed' },
                        })
                      }
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Complete Unit</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setAddTopicUnitId(unit.id)}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Topic
                    </Button>
                  </div>
                </div>

                {/* Unit Progress Bar */}
                <div className="h-1 w-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full transition-all duration-300"
                    style={{ width: `${uProg.percentCompleted}%`, backgroundColor: subject.color }}
                  />
                </div>

                {/* Topics */}
                {!collapsed && (
                  <div className="divide-y divide-[var(--border)]">
                    {filteredTopics.length === 0 ? (
                      <div className="p-4 text-xs text-[var(--text-muted)]">
                        No topics yet. Click “+ Topic” to add one.
                      </div>
                    ) : (
                      filteredTopics.map((topic) => {
                        const meta = STATUS_META[topic.status];
                        const StatusIcon = meta.icon;
                        const expanded = Boolean(expandedTopics[topic.id]);
                        return (
                          <div key={topic.id} className="px-4 py-3 hover:bg-[var(--bg-subtle)]/25 transition-colors">
                            <div className="flex items-start gap-3">
                              {/* Quick checkbox / status cycler */}
                              <button
                                type="button"
                                title={`Status: ${meta.label} (click to toggle complete)`}
                                onClick={() =>
                                  setTopicStatus(
                                    subject.id,
                                    unit.id,
                                    topic.id,
                                    topic.status === 'completed' ? 'todo' : 'completed'
                                  )
                                }
                                className={cn('mt-0.5 flex h-5 w-5 items-center justify-center cursor-pointer shrink-0 transition-transform hover:scale-110', meta.color)}
                              >
                                <StatusIcon className="h-5 w-5" />
                              </button>

                              {/* Topic body */}
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 sm:gap-4">
                                  <button
                                    type="button"
                                    onClick={() => toggleTopic(topic.id)}
                                    className={cn(
                                      'min-w-0 flex-1 text-left text-sm font-medium leading-5 cursor-pointer hover:text-[var(--accent)] transition-colors break-words',
                                      topic.status === 'completed'
                                        ? 'line-through text-[var(--text-muted)]'
                                        : 'text-[var(--text)]'
                                    )}
                                  >
                                    {topic.title}
                                  </button>

                                  <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
                                    {topic.targetWeek && (
                                      <Badge tone="neutral" className="font-mono-num text-[10px] w-12 justify-center">
                                        Wk {topic.targetWeek}
                                      </Badge>
                                    )}
                                    <Badge
                                      tone={
                                        topic.priority === 'high'
                                          ? 'danger'
                                          : topic.priority === 'medium'
                                            ? 'warning'
                                            : 'neutral'
                                      }
                                      className="text-[10px] w-16 justify-center capitalize"
                                    >
                                      {topic.priority}
                                    </Badge>
                                    <span className="font-mono-num text-xs text-[var(--text-muted)] w-11 text-right">
                                      {formatHours(topic.estimatedHours)}
                                    </span>

                                    <Select
                                      aria-label="Topic status"
                                      value={topic.status}
                                      onChange={(e) =>
                                        setTopicStatus(
                                          subject.id,
                                          unit.id,
                                          topic.id,
                                          e.target.value as TopicStatus
                                        )
                                      }
                                      className="w-28 py-0.5 px-2 text-[11px]"
                                    >
                                      <option value="todo">To Do</option>
                                      <option value="in_progress">In Progress</option>
                                      <option value="completed">Completed</option>
                                      <option value="skipped">Skipped</option>
                                    </Select>

                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => toggleTopic(topic.id)}
                                      className="w-16 justify-end px-2 py-1 text-[11px]"
                                    >
                                      {topic.resources.length} res
                                      {expanded ? (
                                        <ChevronDown className="h-3 w-3" />
                                      ) : (
                                        <ChevronRight className="h-3 w-3" />
                                      )}
                                    </Button>
                                  </div>
                                </div>

                                {/* Inline Sub-Topics Checklist */}
                                {topic.subtopics && topic.subtopics.length > 0 && (
                                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                    {topic.subtopics.map((st) => (
                                      <button
                                        key={st.id}
                                        type="button"
                                        onClick={() =>
                                          dispatch({
                                            type: 'TOGGLE_SUBTOPIC',
                                            payload: {
                                              subjectId: subject.id,
                                              unitId: unit.id,
                                              topicId: topic.id,
                                              subtopicId: st.id,
                                            },
                                          })
                                        }
                                        className={cn(
                                          'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] transition-colors cursor-pointer',
                                          st.completed
                                            ? 'border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)] line-through'
                                            : 'border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[var(--text-secondary)] hover:border-[var(--accent)]'
                                        )}
                                      >
                                        {st.completed ? (
                                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                                        ) : (
                                          <Circle className="h-3 w-3 shrink-0 opacity-60" />
                                        )}
                                        <span>{st.title}</span>
                                      </button>
                                    ))}
                                    <span className="font-mono-num text-[10px] text-[var(--text-muted)] ml-1">
                                      {Math.round(
                                        (topic.subtopics.filter((s) => s.completed).length /
                                          topic.subtopics.length) *
                                          100
                                      )}
                                      % completed
                                    </span>
                                  </div>
                                )}

                                {/* Expanded Resources & Notes */}
                                {expanded && (
                                  <div className="mt-3 space-y-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3.5">
                                    {topic.description && (
                                      <p className="text-xs text-[var(--text-secondary)]">
                                        {topic.description}
                                      </p>
                                    )}

                                    {/* Manage Sub-topics */}
                                    <div className="space-y-2">
                                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                        Sub-Topics ({topic.subtopics?.length || 0})
                                      </div>
                                      {topic.subtopics && topic.subtopics.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5">
                                          {topic.subtopics.map((st) => (
                                            <span
                                              key={st.id}
                                              className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                                            >
                                              <span>{st.title}</span>
                                              <button
                                                type="button"
                                                title="Remove sub-topic"
                                                onClick={() =>
                                                  dispatch({
                                                    type: 'DELETE_SUBTOPIC',
                                                    payload: {
                                                      subjectId: subject.id,
                                                      unitId: unit.id,
                                                      topicId: topic.id,
                                                      subtopicId: st.id,
                                                    },
                                                  })
                                                }
                                                className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer"
                                              >
                                                <X className="h-3 w-3" />
                                              </button>
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                      <div className="flex gap-2">
                                        <Input
                                          className="text-xs py-1"
                                          placeholder="Add granular sub-topic…"
                                          value={subtopicDrafts[topic.id] || ''}
                                          onChange={(e) =>
                                            setSubtopicDrafts((prev) => ({
                                              ...prev,
                                              [topic.id]: e.target.value,
                                            }))
                                          }
                                          onKeyDown={(e) => {
                                            if (e.key === 'Enter' && subtopicDrafts[topic.id]?.trim()) {
                                              e.preventDefault();
                                              dispatch({
                                                type: 'ADD_SUBTOPIC',
                                                payload: {
                                                  subjectId: subject.id,
                                                  unitId: unit.id,
                                                  topicId: topic.id,
                                                  title: subtopicDrafts[topic.id],
                                                },
                                              });
                                              setSubtopicDrafts((prev) => ({ ...prev, [topic.id]: '' }));
                                            }
                                          }}
                                        />
                                        <Button
                                          variant="secondary"
                                          size="sm"
                                          onClick={() => {
                                            const draft = subtopicDrafts[topic.id];
                                            if (!draft?.trim()) return;
                                            dispatch({
                                              type: 'ADD_SUBTOPIC',
                                              payload: {
                                                subjectId: subject.id,
                                                unitId: unit.id,
                                                topicId: topic.id,
                                                title: draft,
                                              },
                                            });
                                            setSubtopicDrafts((prev) => ({ ...prev, [topic.id]: '' }));
                                          }}
                                        >
                                          <Plus className="h-3 w-3" />
                                          Add
                                        </Button>
                                      </div>
                                    </div>

                                    <div className="space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                          World-Class Resources ({topic.resources.length})
                                        </span>
                                        <Button
                                          variant="soft"
                                          size="sm"
                                          disabled={loadingResTopicId === topic.id}
                                          onClick={() =>
                                            void handleFindMoreResources(unit.id, unit.title, topic)
                                          }
                                        >
                                          {loadingResTopicId === topic.id ? (
                                            <Loader2 className="h-3 w-3 animate-spin" />
                                          ) : (
                                            <Sparkles className="h-3 w-3" />
                                          )}
                                          Find More with {state.llmConfig.provider === 'local' ? 'Catalog' : 'LLM'}
                                        </Button>
                                      </div>

                                      {resFeedback[topic.id] && (
                                        <p className="text-[11px] text-[var(--accent)]">
                                          {resFeedback[topic.id]}
                                        </p>
                                      )}

                                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                        {topic.resources.map((res) => (
                                          <a
                                            key={res.id}
                                            href={res.url}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="flex items-start justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-2.5 hover:border-[var(--accent)] transition-colors"
                                          >
                                            <div className="min-w-0">
                                              <div className="flex items-center gap-1.5">
                                                <Badge tone="info" className="py-0 px-1.5 text-[10px]">
                                                  {res.type}
                                                </Badge>
                                                <span className="text-[11px] text-[var(--text-muted)] truncate">
                                                  {res.provider}
                                                </span>
                                              </div>
                                              <div className="mt-1 text-xs font-semibold text-[var(--text)] leading-snug">
                                                {res.title}
                                              </div>
                                              <p className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">
                                                {res.why}
                                              </p>
                                            </div>
                                            <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0 mt-1" />
                                          </a>
                                        ))}
                                      </div>
                                    </div>

                                    <div>
                                      <label className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                        Personal Notes
                                      </label>
                                      <Textarea
                                        rows={2}
                                        className="mt-1 text-xs"
                                        placeholder="Key formulas, doubts to ask professor, important PYQ numbers…"
                                        value={topic.notes || ''}
                                        onChange={(e) =>
                                          dispatch({
                                            type: 'UPDATE_TOPIC',
                                            payload: {
                                              subjectId: subject.id,
                                              unitId: unit.id,
                                              topicId: topic.id,
                                              patch: { notes: e.target.value },
                                            },
                                          })
                                        }
                                      />
                                    </div>

                                    <div className="flex justify-end">
                                      <Button
                                        variant="ghost"
                                        size="sm"
                                        className="text-[var(--danger)]"
                                        onClick={() =>
                                          dispatch({
                                            type: 'DELETE_TOPIC',
                                            payload: {
                                              subjectId: subject.id,
                                              unitId: unit.id,
                                              topicId: topic.id,
                                            },
                                          })
                                        }
                                      >
                                        <Trash2 className="h-3 w-3" />
                                        Remove Topic
                                      </Button>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      ) : (
        /* ROADMAP TAB */
        <div className="space-y-4">
          <Card className="p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)]">Roadmap Strategy</h3>
              <p className="text-xs text-[var(--text-muted)]">
                Reorder your study plan dynamically based on exam urgency or prerequisites.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="w-auto py-1.5 text-xs"
                value={roadmapStrategy}
                onChange={(e) => setRoadmapStrategy(e.target.value as RoadmapStrategy)}
              >
                <option value="balanced">Balanced (Unit order)</option>
                <option value="high_priority">High Priority First</option>
                <option value="prerequisites">Foundational → Advanced</option>
                <option value="exam_crunch">Exam Crunch (Quick wins)</option>
              </Select>
              <Input
                type="number"
                min={2}
                max={16}
                className="w-20 py-1.5 text-xs font-mono-num"
                value={roadmapWeeks}
                onChange={(e) => setRoadmapWeeks(Math.max(2, Number(e.target.value) || 4))}
                title="Weeks"
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  dispatch({
                    type: 'REGENERATE_ROADMAP',
                    payload: {
                      subjectId: subject.id,
                      strategy: roadmapStrategy,
                      weeksAvailable: roadmapWeeks,
                    },
                  })
                }
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </Button>
            </div>
          </Card>

          <div className="space-y-3">
            {subject.roadmap.map((milestone) => {
              const items = milestone.topicIds
                .map((tid) => topicLookup.get(tid))
                .filter((x): x is { unitId: string; unitTitle: string; topic: Topic } => Boolean(x));
              const doneCount = items.filter((i) => i.topic.status === 'completed').length;
              const pctDone = items.length > 0 ? Math.round((doneCount / items.length) * 100) : 0;

              return (
                <Card key={milestone.week} className="p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className="rounded-md px-2 py-0.5 font-mono-num text-xs font-bold text-white"
                          style={{ backgroundColor: subject.color }}
                        >
                          Week {milestone.week}
                        </span>
                        <h4 className="text-sm font-semibold text-[var(--text)]">
                          {milestone.title}
                        </h4>
                        <Badge tone={pctDone === 100 ? 'success' : 'neutral'}>
                          {pctDone}% completed
                        </Badge>
                      </div>
                      <p className="mt-1 text-xs text-[var(--text-muted)]">{milestone.goal}</p>
                    </div>
                    <span className="font-mono-num text-xs text-[var(--text-secondary)]">
                      {doneCount}/{items.length} done · {formatHours(milestone.estimatedHours)}
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                    {items.map(({ unitId, topic }) => (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() =>
                          setTopicStatus(
                            subject.id,
                            unitId,
                            topic.id,
                            topic.status === 'completed' ? 'todo' : 'completed'
                          )
                        }
                        className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)]/40 px-3 py-2 text-left text-xs hover:border-[var(--accent)] transition-colors cursor-pointer"
                      >
                        <span className="flex items-center gap-2 min-w-0">
                          {topic.status === 'completed' ? (
                            <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                          ) : (
                            <Circle className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
                          )}
                          <span
                            className={cn(
                              'truncate font-medium',
                              topic.status === 'completed'
                                ? 'line-through text-[var(--text-muted)]'
                                : 'text-[var(--text)]'
                            )}
                          >
                            {topic.title}
                          </span>
                        </span>
                        <span className="font-mono-num text-[var(--text-muted)] shrink-0">
                          {formatHours(topic.estimatedHours)}
                        </span>
                      </button>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Edit Subject Modal */}
      <Modal
        open={editSubjectOpen}
        onClose={() => setEditSubjectOpen(false)}
        title="Edit Subject Details"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Subject Name</label>
            <Input className="mt-1" value={editName} onChange={(e) => setEditName(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Course Code</label>
              <Input className="mt-1 font-mono-num" value={editCode} onChange={(e) => setEditCode(e.target.value)} />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Credits</label>
              <Input
                type="number"
                min={1}
                max={10}
                className="mt-1 font-mono-num"
                value={editCredits}
                onChange={(e) => setEditCredits(Number(e.target.value) || 3)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Instructor / Faculty</label>
            <Input
              className="mt-1"
              placeholder="e.g. Dr. R. Sharma"
              value={editInstructor}
              onChange={(e) => setEditInstructor(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Exam Date</label>
            <Input type="date" className="mt-1" value={editExamDate} onChange={(e) => setEditExamDate(e.target.value)} />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)] block mb-1.5">Subject Color</label>
            <div className="flex flex-wrap gap-2">
              {SUBJECT_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setEditColor(hex)}
                  className={cn(
                    'h-6 w-6 rounded-full cursor-pointer transition-transform',
                    editColor === hex ? 'ring-2 ring-offset-2 ring-[var(--text)] scale-110' : 'opacity-80 hover:opacity-100'
                  )}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setEditSubjectOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveSubjectEdit}>Save Changes</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Subject Confirmation Modal */}
      <Modal
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete Subject?"
        subtitle={`This permanently removes ${subject.code} — ${subject.name} and its units, sub-topics, notes, and roadmap.`}
      >
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDeleteConfirmOpen(false);
              dispatch({ type: 'DELETE_SUBJECT', payload: { subjectId: subject.id } });
              onDeleted();
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Yes, Delete Subject
          </Button>
        </div>
      </Modal>

      {/* Add Topic Modal */}
      <Modal
        open={Boolean(addTopicUnitId)}
        onClose={() => setAddTopicUnitId(null)}
        title="Add New Topic"
      >
        <div className="space-y-4">
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Topic Title</label>
            <Input
              className="mt-1"
              placeholder="e.g. Red-Black Tree Rotations"
              value={newTopicTitle}
              onChange={(e) => setNewTopicTitle(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Est. Hours</label>
              <Input
                type="number"
                min={0.5}
                max={16}
                step={0.5}
                className="mt-1 font-mono-num"
                value={newTopicHours}
                onChange={(e) => setNewTopicHours(Number(e.target.value) || 1)}
              />
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Priority</label>
              <Select
                className="mt-1 text-xs"
                value={newTopicPriority}
                onChange={(e) => setNewTopicPriority(e.target.value as PriorityLevel)}
              >
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </Select>
            </div>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Difficulty</label>
              <Select
                className="mt-1 text-xs"
                value={newTopicDifficulty}
                onChange={(e) => setNewTopicDifficulty(e.target.value as DifficultyLevel)}
              >
                <option value="foundational">Foundational</option>
                <option value="core">Core</option>
                <option value="advanced">Advanced</option>
              </Select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddTopicUnitId(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleAddTopic}>Add Topic</Button>
          </div>
        </div>
      </Modal>

      {/* Add Unit Modal */}
      <Modal
        open={addUnitOpen}
        onClose={() => setAddUnitOpen(false)}
        title="Add New Unit"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Code</label>
              <Input className="mt-1" value={newUnitCode} onChange={(e) => setNewUnitCode(e.target.value)} />
            </div>
            <div className="col-span-2">
              <label className="text-xs font-medium text-[var(--text-secondary)]">Unit Title</label>
              <Input
                className="mt-1"
                placeholder="e.g. Distributed Systems"
                value={newUnitTitle}
                onChange={(e) => setNewUnitTitle(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddUnitOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleAddUnit}>Add Unit</Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
