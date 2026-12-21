import { CheckCircle2, Circle, Clock, Compass } from 'lucide-react';
import type { Subject, SubjectProgressMetrics } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { Badge, Card } from '@/components/ui/Primitives';
import { formatHours } from '@/lib/utils';

export function UpNextQueue({
  subjects,
  metricsMap,
  onOpenSubject,
}: {
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  onOpenSubject: (subjectId: string) => void;
}) {
  const { setTopicStatus } = useAcademicStore();

  const queue = subjects
    .flatMap((subject) => {
      const m = metricsMap[subject.id];
      return (m?.nextTopics ?? []).slice(0, 2).map((item) => ({
        subject,
        unitId: item.unitId,
        unitTitle: item.unitTitle,
        topic: item.topic,
        urgency: m?.daysUntilExam ?? 999,
      }));
    })
    .sort((a, b) => {
      const aActive = a.topic.status === 'in_progress' ? -1000 : 0;
      const bActive = b.topic.status === 'in_progress' ? -1000 : 0;
      const pWeight = (p: string) => (p === 'high' ? -30 : p === 'medium' ? -10 : 0);
      return aActive + pWeight(a.topic.priority) + a.urgency * 0.2 - (bActive + pWeight(b.topic.priority) + b.urgency * 0.2);
    })
    .slice(0, 6);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2">
          <Compass className="h-4 w-4 text-[var(--accent)]" />
          <h3 className="text-sm font-semibold text-[var(--text)]">Up-Next Roadmap Queue</h3>
        </div>
        <span className="text-xs text-[var(--text-muted)]">Click circle to complete</span>
      </div>

      {queue.length === 0 ? (
        <div className="rounded-xl bg-[var(--success-soft)] p-4 text-center text-xs font-medium text-[var(--success)]">
          All topics completed — incredible work!
        </div>
      ) : (
        <div className="space-y-2">
          {queue.map(({ subject, unitId, topic }) => (
            <div
              key={`${subject.id}-${topic.id}`}
              className="flex items-start gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-3 hover:border-[var(--accent)]/40 transition-colors"
            >
              <button
                type="button"
                title="Mark topic completed"
                onClick={() => setTopicStatus(subject.id, unitId, topic.id, 'completed')}
                className="mt-0.5 text-[var(--text-muted)] hover:text-[var(--success)] transition-colors cursor-pointer shrink-0"
              >
                {topic.status === 'in_progress' ? (
                  <Clock className="h-4.5 w-4.5 text-[var(--info)]" />
                ) : (
                  <Circle className="h-4.5 w-4.5" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onOpenSubject(subject.id)}
                  className="text-left text-sm font-medium text-[var(--text)] hover:text-[var(--accent)] leading-snug cursor-pointer"
                >
                  {topic.title}
                </button>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--text-muted)]">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: subject.color }}
                    />
                    {subject.code}
                  </span>
                  {topic.targetWeek && <span>Wk {topic.targetWeek}</span>}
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

              <button
                type="button"
                onClick={() => setTopicStatus(subject.id, unitId, topic.id, 'completed')}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--success-soft)] hover:text-[var(--success)] cursor-pointer shrink-0"
                title="Complete"
              >
                <CheckCircle2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
