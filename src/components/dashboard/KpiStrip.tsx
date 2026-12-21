import { CheckCircle2, Clock, Flame, Hourglass, Target, AlertTriangle } from 'lucide-react';
import type { DashboardConfig, OverallProgressMetrics } from '@/types/academic';
import { Card } from '@/components/ui/Primitives';
import { formatHours, formatMinutes } from '@/lib/utils';

export function KpiStrip({
  overall,
  config,
}: {
  overall: OverallProgressMetrics;
  config: DashboardConfig;
}) {
  const modeLabel =
    config.progressMode === 'hours'
      ? 'by hours'
      : config.progressMode === 'weighted'
        ? 'priority-weighted'
        : 'by topics';

  const cards = [
    {
      label: 'Total % Completed',
      value: `${overall.percentCompleted}%`,
      sub: `${overall.completedTopics} of ${overall.totalTopics} done (${modeLabel})`,
      icon: CheckCircle2,
      tone: 'text-[var(--success)] bg-[var(--success-soft)]',
      highlight: true,
    },
    {
      label: 'Remaining Workload',
      value: `${overall.leftTopics} left`,
      sub: `${formatHours(overall.leftHours)} est. · ${overall.inProgressTopics} active · ${overall.completedSubjects}/${overall.totalSubjects} subjects done`,
      icon: Hourglass,
      tone:
        overall.percentLeft > 60
          ? 'text-[var(--warning)] bg-[var(--warning-soft)]'
          : overall.percentLeft === 0
            ? 'text-[var(--success)] bg-[var(--success-soft)]'
            : 'text-[var(--accent-text)] bg-[var(--accent-soft)]',
      highlight: false,
    },
    {
      label: 'Total Study Hours Left',
      value: formatHours(overall.leftHours),
      sub: `${formatHours(overall.completedHours)} completed of ${formatHours(overall.totalHours)}`,
      icon: Clock,
      tone: 'text-[var(--info)] bg-[var(--info-soft)]',
      highlight: false,
    },
    {
      label: overall.atRiskCount > 0 ? 'Subjects Needing Pace' : 'Focus Time Logged',
      value:
        overall.atRiskCount > 0
          ? `${overall.atRiskCount} / ${overall.totalSubjects}`
          : formatMinutes(overall.totalStudyMinutesLogged),
      sub:
        overall.atRiskCount > 0
          ? `Within ${config.examWarningDays}d warning or behind ${config.dailyStudyHours}h/d`
          : `Target readiness: ${config.readinessThreshold}%`,
      icon: overall.atRiskCount > 0 ? AlertTriangle : Flame,
      tone:
        overall.atRiskCount > 0
          ? 'text-[var(--danger)] bg-[var(--danger-soft)]'
          : 'text-[var(--accent-text)] bg-[var(--accent-soft)]',
      highlight: false,
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <Card
            key={c.label}
            className={`p-4 transition-all ${
              c.highlight ? 'ring-1 ring-[var(--accent)]/40 border-[var(--accent)]/50' : ''
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
                  <span>{c.label}</span>
                  {c.highlight && <Target className="h-3 w-3 text-[var(--accent)]" />}
                </div>
                <div className="mt-1.5 font-mono-num text-2xl font-bold tracking-tight text-[var(--text)]">
                  {c.value}
                </div>
              </div>
              <div className={`flex h-9 w-9 items-center justify-center rounded-xl shrink-0 ${c.tone}`}>
                <Icon className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-2 text-xs text-[var(--text-muted)] truncate">{c.sub}</p>
          </Card>
        );
      })}
    </div>
  );
}
