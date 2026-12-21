import { useState } from 'react';
import { AlertTriangle, BarChart3, LayoutGrid, Plus, SlidersHorizontal, Sparkles, Table2, Columns2 } from 'lucide-react';
import type { OverallProgressMetrics, Subject, SubjectProgressMetrics } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { sortAndFilterSubjects } from '@/lib/progress';
import { Button, Card, Select } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';
import { KpiStrip } from './KpiStrip';
import { ProgressChart } from './ProgressChart';
import { SubjectCard } from './SubjectCard';
import { SubjectTable } from './SubjectTable';
import { UpNextQueue } from './UpNextQueue';
import { UpcomingExams } from './UpcomingExams';
import { FocusTimer } from './FocusTimer';
import { SubtopicAnalyticsPanel } from '@/components/subject/SubtopicAnalyticsPanel';

export function DashboardView({
  subjects,
  metricsMap,
  overall,
  searchQuery,
  onOpenSubject,
  onOpenConfig,
  onOpenAddSubject,
  onNavigateAnalyzer,
}: {
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  overall: OverallProgressMetrics;
  searchQuery: string;
  onOpenSubject: (subjectId: string) => void;
  onOpenConfig: () => void;
  onOpenAddSubject: () => void;
  onNavigateAnalyzer: () => void;
}) {
  const { state, updateConfig, dispatch } = useAcademicStore();
  const cfg = state.dashboardConfig;
  const [analyticsSubjectId, setAnalyticsSubjectId] = useState<string>('');

  const searched = searchQuery.trim()
    ? subjects.filter(
        (s) =>
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.units.some(
            (u) =>
              u.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
              u.topics.some((t) => t.title.toLowerCase().includes(searchQuery.toLowerCase()))
          )
      )
    : subjects;

  const visibleSubjects = sortAndFilterSubjects(searched, metricsMap, cfg);
  const behindSubjects = subjects.filter((s) => metricsMap[s.id]?.paceStatus === 'behind');

  const gridColsClass =
    cfg.columns === 4
      ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
      : cfg.columns === 3
        ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-3'
        : 'grid-cols-1 md:grid-cols-2';

  const hasSidebarWidgets =
    cfg.widgets.upNextQueue || cfg.widgets.upcomingExams || cfg.widgets.focusTimer;

  if (subjects.length === 0) {
    const greeting = state.profile.name ? `Welcome, ${state.profile.name}` : 'Your Academic Command Center is ready';
    return (
      <div className="mx-auto max-w-2xl py-12 text-center animate-fade-in-up">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-text)]">
          <Sparkles className="h-7 w-7" />
        </div>
        <h2 className="mt-4 text-xl font-bold text-[var(--text)]">{greeting}</h2>
        <p className="mt-2 text-sm text-[var(--text-muted)]">
          No subjects added yet. Paste or upload any syllabus PDF to automatically generate a phased
          roadmap, curated world-class resources, and live tracking of completed vs % left per subject.
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button variant="primary" size="lg" onClick={onOpenAddSubject}>
            <Plus className="h-4 w-4" />
            Add Subject (PDF or Manual)
          </Button>
          <Button variant="secondary" size="lg" onClick={onNavigateAnalyzer}>
            <Sparkles className="h-4 w-4" />
            Open Syllabus Analyzer
          </Button>
          <Button
            variant="ghost"
            size="lg"
            onClick={() => dispatch({ type: 'REOPEN_ONBOARDING' })}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Setup Wizard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Pace alert banner */}
      {cfg.widgets.readinessAlert && behindSubjects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-soft)] px-4 py-3 text-xs">
          <div className="flex items-center gap-2.5 text-[var(--danger)]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Pace alert:</strong>{' '}
              {behindSubjects.map((s) => `${s.name} (${metricsMap[s.id]?.percentCompleted}% completed)`).join(', ')}{' '}
              require{behindSubjects.length === 1 ? 's' : ''} more than your current daily pace to finish before the exam.
            </span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="text-[var(--danger)]"
            onClick={() => onOpenSubject(behindSubjects[0].id)}
          >
            Focus now
          </Button>
        </div>
      )}

      {/* KPI Strip */}
      {cfg.widgets.kpiStrip && <KpiStrip overall={overall} config={cfg} />}

      {/* Charts */}
      {cfg.widgets.progressChart && (
        <ProgressChart
          subjects={subjects}
          metricsMap={metricsMap}
          overall={overall}
          progressMode={cfg.progressMode}
        />
      )}

      {/* Main Content Grid */}
      <div
        className={cn(
          'grid grid-cols-1 gap-5',
          hasSidebarWidgets && cfg.viewMode !== 'table' && '2xl:grid-cols-12'
        )}
      >
        {/* Subject Progress Tracker */}
        {cfg.widgets.subjectTracker && (
          <div
            className={cn(
              'space-y-3.5 min-w-0',
              hasSidebarWidgets && cfg.viewMode !== 'table' ? '2xl:col-span-8' : 'col-span-1'
            )}
          >
            {/* Inline On-Dashboard Configuration Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-semibold text-[var(--text)] mr-1">
                  Subjects ({visibleSubjects.length})
                </h2>

                {/* Filter pills */}
                <div className="flex items-center rounded-lg bg-[var(--bg-subtle)] p-0.5 text-xs">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'active', label: 'Left' },
                      { id: 'at_risk', label: 'At Risk' },
                      { id: 'completed', label: 'Done' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => updateConfig({ filter: f.id })}
                      className={cn(
                        'rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer',
                        cfg.filter === f.id
                          ? 'bg-[var(--surface)] text-[var(--text)] shadow-xs'
                          : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {/* Progress mode quick select */}
                <Select
                  aria-label="Progress calculation mode"
                  value={cfg.progressMode}
                  onChange={(e) => updateConfig({ progressMode: e.target.value as typeof cfg.progressMode })}
                  className="w-auto py-1 text-xs"
                >
                  <option value="topics">% by Topics</option>
                  <option value="hours">% by Hours</option>
                  <option value="weighted">% Priority-Weighted</option>
                </Select>

                {/* Sort select */}
                <Select
                  aria-label="Sort subjects"
                  value={cfg.sortBy}
                  onChange={(e) => updateConfig({ sortBy: e.target.value as typeof cfg.sortBy })}
                  className="w-auto py-1 text-xs"
                >
                  <option value="pct_left_asc">Sort: % Completed ↓</option>
                  <option value="pct_left_desc">Sort: % Completed ↑</option>
                  <option value="exam_date">Sort: Exam Soonest</option>
                  <option value="hours_left">Sort: Hours Left</option>
                  <option value="priority">Sort: Priority</option>
                  <option value="name">Sort: A–Z</option>
                </Select>

                {/* View switcher */}
                <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                  <button
                    type="button"
                    title="Card Grid View"
                    onClick={() => updateConfig({ viewMode: 'cards' })}
                    className={cn(
                      'rounded-md p-1.5 cursor-pointer',
                      cfg.viewMode === 'cards'
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Table View"
                    onClick={() => updateConfig({ viewMode: 'table' })}
                    className={cn(
                      'rounded-md p-1.5 cursor-pointer',
                      cfg.viewMode === 'table'
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    )}
                  >
                    <Table2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    title="Split Cards + Table View"
                    onClick={() => updateConfig({ viewMode: 'split' })}
                    className={cn(
                      'rounded-md p-1.5 cursor-pointer',
                      cfg.viewMode === 'split'
                        ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                        : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                    )}
                  >
                    <Columns2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <Button variant="primary" size="sm" onClick={onOpenAddSubject}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Subject
                </Button>

                <Button variant="soft" size="sm" onClick={onOpenConfig}>
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Customize
                </Button>
              </div>
            </div>

            {/* Subject View Output */}
            {visibleSubjects.length === 0 ? (
              <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
                No subjects match the current filter or search.{' '}
                <button
                  type="button"
                  onClick={() => updateConfig({ filter: 'all' })}
                  className="font-medium text-[var(--accent)] hover:underline cursor-pointer"
                >
                  Show all subjects
                </button>
              </Card>
            ) : cfg.viewMode === 'table' ? (
              <SubjectTable
                subjects={visibleSubjects}
                metricsMap={metricsMap}
                config={cfg}
                onOpenSubject={onOpenSubject}
              />
            ) : cfg.viewMode === 'split' ? (
              <div className="space-y-4">
                <div className={cn('grid gap-3.5', gridColsClass)}>
                  {visibleSubjects.map((s) => (
                    <SubjectCard
                      key={s.id}
                      subject={s}
                      metrics={metricsMap[s.id]}
                      config={cfg}
                      onOpen={() => onOpenSubject(s.id)}
                    />
                  ))}
                </div>
                <SubjectTable
                  subjects={visibleSubjects}
                  metricsMap={metricsMap}
                  config={cfg}
                  onOpenSubject={onOpenSubject}
                />
              </div>
            ) : (
              <div className={cn('grid gap-3.5', gridColsClass)}>
                {visibleSubjects.map((s) => (
                  <SubjectCard
                    key={s.id}
                    subject={s}
                    metrics={metricsMap[s.id]}
                    config={cfg}
                    onOpen={() => onOpenSubject(s.id)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Right / Companion Widgets */}
        {hasSidebarWidgets && (
          <div
            className={cn(
              'space-y-4 min-w-0',
              cfg.viewMode !== 'table'
                ? '2xl:col-span-4'
                : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 space-y-0'
            )}
          >
            {cfg.widgets.upNextQueue && (
              <UpNextQueue
                subjects={subjects}
                metricsMap={metricsMap}
                onOpenSubject={onOpenSubject}
              />
            )}
            {cfg.widgets.upcomingExams && (
              <UpcomingExams
                subjects={subjects}
                metricsMap={metricsMap}
                examWarningDays={cfg.examWarningDays}
                onOpenSubject={onOpenSubject}
              />
            )}
            {cfg.widgets.focusTimer && <FocusTimer subjects={subjects} />}
          </div>
        )}
      </div>

      {/* Sub-Topic-Wise Analytics Section directly on Dashboard */}
      {subjects.some((s) => s.units.length > 0) && (
        <div className="space-y-3 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4.5 w-4.5 text-[var(--accent)]" />
              <div>
                <h2 className="text-sm font-semibold text-[var(--text)]">
                  Syllabus Sub-Topic Analytics
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  Unit, topic, difficulty &amp; priority mastery at the sub-topic level
                </p>
              </div>
            </div>
            <Select
              aria-label="Select subject for sub-topic analytics"
              className="w-auto py-1.5 text-xs"
              value={
                subjects.some((s) => s.id === analyticsSubjectId)
                  ? analyticsSubjectId
                  : subjects.find((s) => s.units.length > 0)?.id || subjects[0]?.id || ''
              }
              onChange={(e) => setAnalyticsSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </Select>
          </div>

          <SubtopicAnalyticsPanel
            compact
            subject={
              subjects.find((s) => s.id === analyticsSubjectId) ||
              subjects.find((s) => s.units.length > 0) ||
              subjects[0]
            }
          />
        </div>
      )}
    </div>
  );
}
