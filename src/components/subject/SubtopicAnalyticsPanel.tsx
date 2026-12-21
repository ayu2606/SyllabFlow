import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle, BarChart3, CheckCircle2, Circle, Layers, RefreshCw, Target } from 'lucide-react';
import type { Subject } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { calculateSubtopicAnalytics } from '@/lib/progress';
import { Badge, Button, Card } from '@/components/ui/Primitives';
import { cn, formatHours } from '@/lib/utils';

export function SubtopicAnalyticsPanel({
  subject,
  compact = false,
}: {
  subject: Subject;
  compact?: boolean;
}) {
  const { dispatch, setTopicStatus } = useAcademicStore();
  const [filter, setFilter] = useState<'all' | 'incomplete' | 'high_priority'>('all');

  const analytics = useMemo(() => calculateSubtopicAnalytics(subject), [subject]);
  const highPriorityStat = analytics.byPriority.find((p) => p.key === 'high');
  const weakestUnit = analytics.weakestUnits[0];

  const chartData = analytics.units.map((u) => ({
    name: u.unitCode,
    fullTitle: `${u.unitCode}: ${u.unitTitle}`,
    Completed: u.percentCompleted,
    Remaining: Math.max(0, Math.round((100 - u.percentCompleted) * 10) / 10),
    doneCount: u.completedSubtopics,
    totalCount: u.totalSubtopics,
  }));

  if (analytics.totalSubtopics === 0) {
    return (
      <Card className="p-8 text-center space-y-2">
        <BarChart3 className="mx-auto h-7 w-7 text-[var(--text-muted)]" />
        <h3 className="text-sm font-semibold text-[var(--text)]">No syllabus topics yet</h3>
        <p className="text-xs text-[var(--text-muted)]">
          Add units, topics, or upload a syllabus PDF to unlock sub-topic-wise analytics.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Sub-Topics Completed</span>
            <CheckCircle2 className="h-4 w-4 text-[var(--success)]" />
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-[var(--text)]">
            {analytics.percentCompleted}%
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num">
            {analytics.completedSubtopics} / {analytics.totalSubtopics} sub-topics done
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Sub-Topics Remaining</span>
            <Layers className="h-4 w-4 text-[var(--info)]" />
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-[var(--text)]">
            {analytics.remainingSubtopics}
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num">
            {formatHours(analytics.completedHours)} / {formatHours(analytics.totalHours)} completed
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>High-Priority Mastery</span>
            <Target className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-1.5 font-mono-num text-2xl font-bold text-[var(--text)]">
            {highPriorityStat?.percentCompleted ?? 0}%
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num">
            {highPriorityStat?.completedSubtopics ?? 0} / {highPriorityStat?.totalSubtopics ?? 0} high-yield sub-topics
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between text-xs text-[var(--text-muted)]">
            <span>Focus Recommendation</span>
            <AlertCircle className="h-4 w-4 text-[var(--warning)]" />
          </div>
          <div className="mt-1.5 text-sm font-bold text-[var(--text)] truncate">
            {weakestUnit ? `${weakestUnit.unitCode}: ${weakestUnit.unitTitle}` : 'All Units Mastered'}
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)] font-mono-num">
            {weakestUnit
              ? `${weakestUnit.percentCompleted}% completed (${weakestUnit.remainingSubtopics} left)`
              : '100% sub-topic completion'}
          </p>
        </Card>
      </div>

      {/* Chart + Difficulty/Priority Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <Card className="p-4 sm:p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--text)]">
                Unit-Wise Sub-Topic Completion
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Granular syllabus coverage across every unit of {subject.code}
              </p>
            </div>
          </div>

          <div className={cn('w-full', compact ? 'h-48' : 'h-60')}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis
                  dataKey="name"
                  tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
                  axisLine={{ stroke: 'var(--border)' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 100]}
                  tickFormatter={(v) => `${v}%`}
                  tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: 'var(--bg-subtle)', opacity: 0.6 }}
                  contentStyle={{
                    backgroundColor: 'var(--surface-elevated)',
                    border: '1px solid var(--border)',
                    borderRadius: '10px',
                    fontSize: '12px',
                    color: 'var(--text)',
                  }}
                  formatter={(value: number, name: string) => [`${value}%`, name]}
                  labelFormatter={(_label, payload) => {
                    const p = payload?.[0]?.payload;
                    return p ? `${p.fullTitle} (${p.doneCount}/${p.totalCount} sub-topics)` : _label;
                  }}
                />
                <Bar dataKey="Completed" stackId="a" fill={subject.color} radius={[0, 0, 4, 4]} maxBarSize={44} />
                <Bar dataKey="Remaining" stackId="a" fill="var(--border-strong)" fillOpacity={0.6} radius={[6, 6, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-4 sm:p-5 xl:col-span-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Syllabus Coverage by Difficulty &amp; Priority
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Sub-topic completion breakdown across exam weightage and depth
            </p>
          </div>

          <div className="space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              By Difficulty
            </div>
            {analytics.byDifficulty.map((dim) => (
              <div key={dim.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text)]">{dim.label}</span>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {dim.completedSubtopics}/{dim.totalSubtopics} · <strong>{dim.percentCompleted}% completed</strong>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${dim.percentCompleted}%`,
                      backgroundColor:
                        dim.key === 'foundational'
                          ? 'var(--success)'
                          : dim.key === 'core'
                            ? 'var(--accent)'
                            : 'var(--warning)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2.5 border-t border-[var(--border)] pt-3.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              By Exam Priority
            </div>
            {analytics.byPriority.map((dim) => (
              <div key={dim.key} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-[var(--text)]">{dim.label}</span>
                  <span className="font-mono-num text-[var(--text-secondary)]">
                    {dim.completedSubtopics}/{dim.totalSubtopics} · <strong>{dim.percentCompleted}% completed</strong>
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${dim.percentCompleted}%`,
                      backgroundColor:
                        dim.key === 'high'
                          ? 'var(--danger)'
                          : dim.key === 'medium'
                            ? 'var(--info)'
                            : 'var(--text-muted)',
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Granular Unit -> Topic -> Sub-Topic Interactive Breakdown */}
      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)]/55 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              Topic &amp; Sub-Topic Matrix
            </h3>
            <p className="text-xs text-[var(--text-muted)]">
              Click any sub-topic chip to toggle completion and update analytics live.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {subject.rawSyllabus && (
              <Button
                variant="secondary"
                size="sm"
                title="Re-extract exact verbatim sub-topics from the saved syllabus text"
                onClick={() =>
                  dispatch({
                    type: 'SYNC_SUBTOPICS_FROM_SYLLABUS',
                    payload: { subjectId: subject.id, overwrite: true },
                  })
                }
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Sync Exact Sub-Topics
              </Button>
            )}
            <div className="flex items-center rounded-lg bg-[var(--surface)] border border-[var(--border)] p-0.5 text-xs">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'incomplete', label: 'Incomplete' },
                { id: 'high_priority', label: 'High Priority' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={cn(
                  'rounded-md px-2.5 py-1 font-medium cursor-pointer transition-colors',
                  filter === opt.id
                    ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
          </div>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {analytics.units.map((unit) => {
            const visibleTopics = unit.topics.filter((t) => {
              if (filter === 'incomplete') return t.percentCompleted < 100;
              if (filter === 'high_priority') return t.priority === 'high';
              return true;
            });
            if (visibleTopics.length === 0) return null;

            return (
              <div key={unit.unitId} className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold text-white"
                      style={{ backgroundColor: subject.color }}
                    >
                      {unit.unitCode}
                    </span>
                    <span className="text-sm font-semibold text-[var(--text)]">
                      {unit.unitTitle}
                    </span>
                  </div>
                  <span className="font-mono-num text-xs font-semibold text-[var(--text-secondary)]">
                    {unit.completedSubtopics}/{unit.totalSubtopics} sub-topics ·{' '}
                    <span className="text-[var(--success)]">{unit.percentCompleted}% completed</span>
                  </span>
                </div>

                <div className="space-y-2.5">
                  {visibleTopics.map((topic) => {
                    const isSelfOnly =
                      topic.subtopics.length === 1 &&
                      topic.subtopics[0].id === `${topic.topicId}_self`;

                    return (
                      <div
                        key={topic.topicId}
                        className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/35 p-3 space-y-2"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4">
                          <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                            <span className="text-xs sm:text-sm font-medium text-[var(--text)] leading-5 break-words">
                              {topic.title}
                            </span>
                            <Badge
                              tone={
                                topic.priority === 'high'
                                  ? 'danger'
                                  : topic.priority === 'medium'
                                    ? 'warning'
                                    : 'neutral'
                              }
                              className="text-[10px] py-0 px-1.5 shrink-0"
                            >
                              {topic.priority}
                            </Badge>
                            <Badge tone="neutral" className="text-[10px] py-0 px-1.5 shrink-0">
                              {topic.difficulty}
                            </Badge>
                          </div>

                          <div className="flex items-center gap-2.5 font-mono-num text-xs shrink-0">
                            <span className="text-[var(--text-muted)]">
                              {topic.completedSubtopics}/{topic.totalSubtopics}
                            </span>
                            <span
                              className={cn(
                                'font-bold',
                                topic.percentCompleted === 100
                                  ? 'text-[var(--success)]'
                                  : 'text-[var(--text)]'
                              )}
                            >
                              {topic.percentCompleted}% completed
                            </span>
                          </div>
                        </div>

                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${topic.percentCompleted}%`,
                              backgroundColor:
                                topic.percentCompleted === 100 ? 'var(--success)' : subject.color,
                            }}
                          />
                        </div>

                        <div className="flex flex-wrap gap-1.5 pt-0.5">
                          {topic.subtopics.map((st) => {
                            const done = topic.status === 'completed' || st.completed;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  if (isSelfOnly) {
                                    setTopicStatus(
                                      subject.id,
                                      unit.unitId,
                                      topic.topicId,
                                      done ? 'todo' : 'completed'
                                    );
                                  } else {
                                    dispatch({
                                      type: 'TOGGLE_SUBTOPIC',
                                      payload: {
                                        subjectId: subject.id,
                                        unitId: unit.unitId,
                                        topicId: topic.topicId,
                                        subtopicId: st.id,
                                      },
                                    });
                                  }
                                }}
                                className={cn(
                                  'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs transition-all cursor-pointer',
                                  done
                                    ? 'border-[var(--success)]/35 bg-[var(--success-soft)] text-[var(--success)] line-through'
                                    : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--text)]'
                                )}
                              >
                                {done ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                ) : (
                                  <Circle className="h-3.5 w-3.5 shrink-0 opacity-60" />
                                )}
                                <span>{st.title}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
