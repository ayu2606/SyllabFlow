import { CalendarClock } from 'lucide-react';
import type { Subject, SubjectProgressMetrics } from '@/types/academic';
import { Badge, Card } from '@/components/ui/Primitives';
import { formatDateShort } from '@/lib/utils';

export function UpcomingExams({
  subjects,
  metricsMap,
  examWarningDays,
  onOpenSubject,
}: {
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  examWarningDays: number;
  onOpenSubject: (subjectId: string) => void;
}) {
  const upcoming = subjects
    .filter((s) => Boolean(s.examDate))
    .map((s) => ({ subject: s, metrics: metricsMap[s.id] }))
    .sort((a, b) => (a.metrics?.daysUntilExam ?? 9999) - (b.metrics?.daysUntilExam ?? 9999))
    .slice(0, 5);

  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-center gap-2 mb-3.5">
        <CalendarClock className="h-4 w-4 text-[var(--accent)]" />
        <h3 className="text-sm font-semibold text-[var(--text)]">Upcoming Exams & Pace</h3>
      </div>

      {upcoming.length === 0 ? (
        <p className="text-xs text-[var(--text-muted)]">
          Set exam dates inside any subject to unlock daily required hours and countdown alerts.
        </p>
      ) : (
        <div className="space-y-2.5">
          {upcoming.map(({ subject, metrics }) => {
            if (!metrics) return null;
            const days = metrics.daysUntilExam ?? 0;
            const isUrgent = days <= examWarningDays && metrics.leftTopics > 0;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => onOpenSubject(subject.id)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3 text-left hover:border-[var(--accent)]/40 transition-colors cursor-pointer"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full shrink-0"
                      style={{ backgroundColor: subject.color }}
                    />
                    <span className="truncate text-sm font-medium text-[var(--text)]">
                      {subject.name}
                    </span>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    <span>{formatDateShort(subject.examDate)}</span>
                    <span>·</span>
                    <span className="font-mono-num">{metrics.percentCompleted}% completed</span>
                    {metrics.requiredHoursPerDay !== null && metrics.leftTopics > 0 && (
                      <>
                        <span>·</span>
                        <span className="font-mono-num">{metrics.requiredHoursPerDay}h/day</span>
                      </>
                    )}
                  </div>
                </div>
                <Badge tone={metrics.leftTopics === 0 ? 'success' : isUrgent ? 'danger' : 'info'}>
                  {days < 0 ? 'Passed' : days === 0 ? 'Today' : `${days}d`}
                </Badge>
              </button>
            );
          })}
        </div>
      )}
    </Card>
  );
}
