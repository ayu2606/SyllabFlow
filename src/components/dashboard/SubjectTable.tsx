import { ArrowRight } from 'lucide-react';
import type { DashboardConfig, Subject, SubjectProgressMetrics } from '@/types/academic';
import { Badge, Card } from '@/components/ui/Primitives';
import { formatDateShort, formatHours } from '@/lib/utils';

export function SubjectTable({
  subjects,
  metricsMap,
  config,
  onOpenSubject,
}: {
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  config: DashboardConfig;
  onOpenSubject: (subjectId: string) => void;
}) {
  return (
    <Card className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[var(--border)] bg-[var(--bg-subtle)]/70 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              <th className="px-4 py-3">Subject</th>
              <th className="px-4 py-3">Completed</th>
              <th className="px-4 py-3">Left</th>
              <th className="px-4 py-3">% Completed</th>
              <th className="px-4 py-3 min-w-[160px]">Progress</th>
              {config.showHours && <th className="px-4 py-3">Hours Left</th>}
              {config.showExamCountdown && <th className="px-4 py-3">Exam</th>}
              <th className="px-4 py-3">Pace</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)] text-sm">
            {subjects.map((subject) => {
              const m = metricsMap[subject.id];
              if (!m) return null;
              const paceTone =
                m.paceStatus === 'completed' || m.paceStatus === 'on_track'
                  ? 'success'
                  : m.paceStatus === 'tight'
                    ? 'warning'
                    : m.paceStatus === 'behind'
                      ? 'danger'
                      : 'neutral';
              const paceText =
                m.paceStatus === 'completed'
                  ? 'Done'
                  : m.paceStatus === 'on_track'
                    ? 'On Track'
                    : m.paceStatus === 'tight'
                      ? 'Tight'
                      : m.paceStatus === 'behind'
                        ? 'Behind'
                        : '—';

              return (
                <tr
                  key={subject.id}
                  onClick={() => onOpenSubject(subject.id)}
                  className="hover:bg-[var(--bg-subtle)]/60 cursor-pointer transition-colors"
                >
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: subject.color }}
                      />
                      <div>
                        <div className="font-semibold text-[var(--text)] leading-tight">
                          {subject.name}
                        </div>
                        <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                          {subject.code} · {subject.credits} cr · {subject.units.length} units
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 font-mono-num text-[var(--success)] font-medium">
                    {m.completedTopics} ({m.percentCompleted}%)
                  </td>
                  <td className="px-4 py-3 font-mono-num text-[var(--text)] font-medium">
                    {m.leftTopics} topics
                  </td>
                  <td className="px-4 py-3 font-mono-num font-bold text-[var(--text)]">
                    {m.percentCompleted}%
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)]">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{ width: `${m.percentCompleted}%`, backgroundColor: subject.color }}
                      />
                    </div>
                  </td>
                  {config.showHours && (
                    <td className="px-4 py-3 font-mono-num text-[var(--text-secondary)]">
                      {formatHours(m.leftHours)}
                    </td>
                  )}
                  {config.showExamCountdown && (
                    <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                      <div>{formatDateShort(subject.examDate)}</div>
                      {m.daysUntilExam !== null && (
                        <div className="text-[11px] font-mono-num text-[var(--text-muted)]">
                          {m.daysUntilExam >= 0 ? `${m.daysUntilExam}d left` : 'Passed'}
                        </div>
                      )}
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <Badge tone={paceTone}>{paceText}</Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--accent)]">
                      View <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
