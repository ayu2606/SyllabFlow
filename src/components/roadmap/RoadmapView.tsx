import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Circle, RefreshCw } from 'lucide-react';
import type { RoadmapStrategy, Subject, Topic } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { Badge, Button, Card, Select } from '@/components/ui/Primitives';
import { cn, formatHours } from '@/lib/utils';

export function RoadmapView({
  subjects,
  onOpenSubject,
}: {
  subjects: Subject[];
  onOpenSubject: (subjectId: string) => void;
}) {
  const { state, dispatch, setTopicStatus, updateConfig } = useAcademicStore();
  const [strategy, setStrategy] = useState<RoadmapStrategy>(state.dashboardConfig.roadmapStrategy);
  const [weekFilter, setWeekFilter] = useState<number | 'all'>('all');

  const weeks = useMemo(() => {
    const map = new Map<
      number,
      Array<{
        subject: Subject;
        unitId: string;
        topic: Topic;
      }>
    >();

    for (const subject of subjects) {
      for (const unit of subject.units) {
        for (const topic of unit.topics) {
          if (topic.status === 'skipped') continue;
          const wk = topic.targetWeek || 1;
          const list = map.get(wk) || [];
          list.push({ subject, unitId: unit.id, topic });
          map.set(wk, list);
        }
      }
    }

    return Array.from(map.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([week, items]) => {
        const done = items.filter((i) => i.topic.status === 'completed').length;
        const left = items.length - done;
        const hoursLeft = items
          .filter((i) => i.topic.status !== 'completed')
          .reduce((acc, i) => acc + i.topic.estimatedHours, 0);
        return {
          week,
          items,
          done,
          left,
          pctLeft: items.length > 0 ? Math.round((left / items.length) * 100) : 0,
          hoursLeft,
        };
      });
  }, [subjects]);

  const regenerateAll = () => {
    updateConfig({ roadmapStrategy: strategy });
    subjects.forEach((s) => {
      dispatch({
        type: 'REGENERATE_ROADMAP',
        payload: { subjectId: s.id, strategy },
      });
    });
  };

  const displayedWeeks = weekFilter === 'all' ? weeks : weeks.filter((w) => w.week === weekFilter);

  return (
    <div className="space-y-5 animate-fade-in-up">
      <Card className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text)]">
              Combined Semester Study Roadmap
            </h2>
          </div>
          <p className="mt-1 text-xs text-[var(--text-muted)]">
            Week-by-week plan merging all {subjects.length} enrolled subjects. Check off items directly here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            className="w-auto py-1.5 text-xs"
            value={String(weekFilter)}
            onChange={(e) =>
              setWeekFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
          >
            <option value="all">All Weeks ({weeks.length})</option>
            {weeks.map((w) => (
              <option key={w.week} value={w.week}>
                Week {w.week} ({100 - w.pctLeft}% completed)
              </option>
            ))}
          </Select>

          <Select
            className="w-auto py-1.5 text-xs"
            value={strategy}
            onChange={(e) => setStrategy(e.target.value as RoadmapStrategy)}
          >
            <option value="balanced">Balanced</option>
            <option value="high_priority">High Priority First</option>
            <option value="prerequisites">Prerequisites First</option>
            <option value="exam_crunch">Exam Crunch</option>
          </Select>

          <Button variant="primary" size="sm" onClick={regenerateAll}>
            <RefreshCw className="h-3.5 w-3.5" />
            Rebuild All Roadmaps
          </Button>
        </div>
      </Card>

      {displayedWeeks.length === 0 ? (
        <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
          No roadmap items yet. Analyze a syllabus first to generate your study plan.
        </Card>
      ) : (
        <div className="space-y-4">
          {displayedWeeks.map((wk) => (
            <Card key={wk.week} className="overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)]/55 px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <span className="rounded-lg bg-[var(--accent)] px-2.5 py-1 font-mono-num text-xs font-bold text-white">
                    Week {wk.week}
                  </span>
                  <span className="text-sm font-semibold text-[var(--text)]">
                    {wk.done} / {wk.items.length} completed
                  </span>
                  <Badge tone={wk.pctLeft === 0 ? 'success' : 'warning'}>
                    {100 - wk.pctLeft}% completed
                  </Badge>
                </div>
                <span className="font-mono-num text-xs text-[var(--text-muted)]">
                  {formatHours(wk.hoursLeft)} remaining
                </span>
              </div>

              <div className="h-1 bg-[var(--bg-subtle)]">
                <div
                  className="h-full bg-[var(--accent)] transition-all duration-300"
                  style={{ width: `${100 - wk.pctLeft}%` }}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 p-4">
                {wk.items.map(({ subject, unitId, topic }) => (
                  <div
                    key={`${subject.id}-${topic.id}`}
                    className="flex items-start gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 hover:border-[var(--accent)]/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setTopicStatus(
                          subject.id,
                          unitId,
                          topic.id,
                          topic.status === 'completed' ? 'todo' : 'completed'
                        )
                      }
                      className="mt-0.5 cursor-pointer shrink-0"
                    >
                      {topic.status === 'completed' ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-[var(--success)]" />
                      ) : (
                        <Circle className="h-4.5 w-4.5 text-[var(--text-muted)] hover:text-[var(--success)]" />
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          'text-xs font-medium leading-snug',
                          topic.status === 'completed'
                            ? 'line-through text-[var(--text-muted)]'
                            : 'text-[var(--text)]'
                        )}
                      >
                        {topic.title}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
                        <button
                          type="button"
                          onClick={() => onOpenSubject(subject.id)}
                          className="inline-flex items-center gap-1 font-semibold hover:underline cursor-pointer"
                          style={{ color: subject.color }}
                        >
                          {subject.code}
                        </button>
                        <span>·</span>
                        <span className="font-mono-num">{formatHours(topic.estimatedHours)}</span>
                        <Badge
                          tone={
                            topic.priority === 'high'
                              ? 'danger'
                              : topic.priority === 'medium'
                                ? 'warning'
                                : 'neutral'
                          }
                          className="py-0 px-1.5 text-[10px]"
                        >
                          {topic.priority}
                        </Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
