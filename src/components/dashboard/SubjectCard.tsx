import { ArrowRight, BookMarked, Calendar, Clock, Layers } from 'lucide-react';
import type { DashboardConfig, Subject, SubjectProgressMetrics } from '@/types/academic';
import { calculateSubtopicAnalytics, calculateUnitProgress } from '@/lib/progress';
import { Badge, Card, ProgressRing } from '@/components/ui/Primitives';
import { cn, formatHours } from '@/lib/utils';

const PACE_BADGE: Record<
  SubjectProgressMetrics['paceStatus'],
  { label: string; tone: 'success' | 'warning' | 'danger' | 'neutral' }
> = {
  completed: { label: 'Completed', tone: 'success' },
  on_track: { label: 'On Track', tone: 'success' },
  tight: { label: 'Tight Pace', tone: 'warning' },
  behind: { label: 'Behind Pace', tone: 'danger' },
  no_exam: { label: 'No Exam Date', tone: 'neutral' },
};

export function SubjectCard({
  subject,
  metrics,
  config,
  onOpen,
}: {
  subject: Subject;
  metrics: SubjectProgressMetrics;
  config: DashboardConfig;
  onOpen: () => void;
}) {
  const pace = PACE_BADGE[metrics.paceStatus];
  const isCompact = config.density === 'compact';
  const totalResources = subject.units.reduce(
    (sum, u) => sum + u.topics.reduce((s, t) => s + t.resources.length, 0),
    0
  );
  const subStats = calculateSubtopicAnalytics(subject);

  const primaryLabel = `${metrics.percentCompleted}%`;
  const primarySub = 'done';
  const ringPercent = metrics.percentCompleted;
  const ringColor = metrics.percentCompleted === 100 ? 'var(--success)' : subject.color;

  return (
    <Card
      onClick={onOpen}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        'group cursor-pointer transition-all hover:border-[var(--accent)]/60 hover:shadow-md flex flex-col justify-between',
        isCompact ? 'p-3.5' : 'p-5'
      )}
    >
      <div>
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className="inline-flex items-center rounded-md px-2 py-0.5 font-mono-num text-[11px] font-semibold text-white"
                style={{ backgroundColor: subject.color }}
              >
                {subject.code}
              </span>
              <Badge tone={pace.tone}>{pace.label}</Badge>
              <span className="text-[11px] text-[var(--text-muted)]">
                {subject.credits} cr
              </span>
            </div>
            <h3
              className={cn(
                'mt-2 font-semibold text-[var(--text)] leading-snug group-hover:text-[var(--accent)] transition-colors',
                isCompact ? 'text-sm' : 'text-base'
              )}
            >
              {subject.name}
            </h3>
          </div>

          <ProgressRing
            percent={ringPercent}
            size={isCompact ? 54 : 62}
            stroke={6}
            color={ringColor}
            label={primaryLabel}
            sublabel={primarySub}
          />
        </div>

        {/* Dual progress bar: Completed vs Remaining */}
        <div className={cn(isCompact ? 'mt-3' : 'mt-4')}>
          <div className="flex items-center justify-between text-xs mb-1.5">
            <span className="font-semibold text-[var(--success)] font-mono-num">
              {metrics.percentCompleted}% completed ({metrics.completedTopics}/{metrics.totalTopics - metrics.skippedTopics})
            </span>
            <span className="font-medium text-[var(--text-muted)] font-mono-num">
              {metrics.leftTopics} left
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-subtle)] flex">
            <div
              className="h-full transition-all duration-500"
              style={{ width: `${metrics.percentCompleted}%`, backgroundColor: subject.color }}
            />
            {metrics.inProgressTopics > 0 && (
              <div
                className="h-full opacity-35 transition-all duration-500"
                style={{
                  width: `${Math.min(
                    metrics.percentLeft,
                    (metrics.inProgressTopics / Math.max(1, metrics.totalTopics - metrics.skippedTopics)) * 100
                  )}%`,
                  backgroundColor: subject.color,
                }}
              />
            )}
          </div>
        </div>

        {/* Unit pills */}
        {config.showUnitPills && subject.units.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {subject.units.slice(0, 5).map((unit, idx) => {
              const uProg = calculateUnitProgress(unit, config.progressMode);
              return (
                <span
                  key={unit.id}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-mono-num',
                    uProg.percentCompleted === 100
                      ? 'border-[var(--success)]/30 bg-[var(--success-soft)] text-[var(--success)]'
                      : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                  )}
                  title={`${unit.title}: ${uProg.completedTopics}/${uProg.activeTopics} done`}
                >
                  <span>{unit.code || `U${idx + 1}`}</span>
                  <span className="opacity-70">{uProg.percentCompleted}% done</span>
                </span>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer metadata */}
      <div
        className={cn(
          'flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] text-xs text-[var(--text-muted)]',
          isCompact ? 'mt-3 pt-2.5' : 'mt-4 pt-3'
        )}
      >
        <div className="flex flex-wrap items-center gap-3">
          {subStats.totalSubtopics > 0 && (
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Layers className="h-3.5 w-3.5" />
              {subStats.completedSubtopics}/{subStats.totalSubtopics} sub
            </span>
          )}
          {config.showHours && (
            <span className="inline-flex items-center gap-1 font-mono-num">
              <Clock className="h-3.5 w-3.5" />
              {formatHours(metrics.leftHours)} left
            </span>
          )}
          {config.showResourceCount && (
            <span className="inline-flex items-center gap-1">
              <BookMarked className="h-3.5 w-3.5" />
              {totalResources} res
            </span>
          )}
          {config.showExamCountdown && metrics.daysUntilExam !== null && (
            <span
              className={cn(
                'inline-flex items-center gap-1 font-mono-num',
                metrics.daysUntilExam <= config.examWarningDays && metrics.leftTopics > 0
                  ? 'text-[var(--danger)] font-medium'
                  : ''
              )}
            >
              <Calendar className="h-3.5 w-3.5" />
              {metrics.daysUntilExam < 0
                ? 'Exam passed'
                : metrics.daysUntilExam === 0
                  ? 'Today'
                  : `${metrics.daysUntilExam}d left`}
            </span>
          )}
        </div>

        <span className="inline-flex items-center gap-1 font-medium text-[var(--accent)] opacity-80 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all">
          Open
          <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </div>
    </Card>
  );
}
