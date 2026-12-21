import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  OverallProgressMetrics,
  ProgressMode,
  Subject,
  SubjectProgressMetrics,
} from '@/types/academic';
import { Card } from '@/components/ui/Primitives';

export function ProgressChart({
  subjects,
  metricsMap,
  overall,
  progressMode,
}: {
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  overall: OverallProgressMetrics;
  progressMode: ProgressMode;
}) {
  const barData = subjects.map((s) => {
    const m = metricsMap[s.id];
    return {
      name: s.code || s.name.slice(0, 10),
      fullName: s.name,
      Completed: m?.percentCompleted ?? 0,
      Left: m?.percentLeft ?? 0,
      completedTopics: m?.completedTopics ?? 0,
      leftTopics: m?.leftTopics ?? 0,
    };
  });

  const pieData = [
    { name: 'Completed', value: overall.percentCompleted, color: 'var(--success)' },
    { name: 'Left', value: overall.percentLeft, color: 'var(--border-strong)' },
  ];

  const modeHint =
    progressMode === 'hours'
      ? 'Weighted by estimated hours'
      : progressMode === 'weighted'
        ? 'Weighted by priority × hours'
        : 'Equal weight per topic';

  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
      <Card className="p-4 sm:p-5 xl:col-span-2">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-sm font-semibold text-[var(--text)]">
              Subject Completion Progress
            </h2>
            <p className="text-xs text-[var(--text-muted)]">{modeHint}</p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--success)]" />
              Completed %
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-[var(--warning)]/75" />
              Remaining
            </span>
          </div>
        </div>

        <div className="h-60 w-full">
          {barData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
              Add a subject to visualize subject-wise completion vs remaining percentage.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ top: 6, right: 12, left: -16, bottom: 0 }}>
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
                  labelFormatter={(_label, payload) =>
                    payload?.[0]?.payload?.fullName ?? _label
                  }
                />
                <Bar dataKey="Completed" stackId="a" fill="var(--success)" radius={[0, 0, 4, 4]} maxBarSize={48} />
                <Bar dataKey="Left" stackId="a" fill="var(--warning)" fillOpacity={0.78} radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </Card>

      <Card className="p-4 sm:p-5 flex flex-col justify-between">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text)]">Overall Syllabus Share</h2>
          <p className="text-xs text-[var(--text-muted)]">Semester-wide progress balance</p>
        </div>

        <div className="relative h-48 w-full my-2">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={pieData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                innerRadius={56}
                outerRadius={78}
                startAngle={90}
                endAngle={-270}
                strokeWidth={0}
              >
                {pieData.map((entry) => (
                  <Cell key={entry.name} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'var(--surface-elevated)',
                  border: '1px solid var(--border)',
                  borderRadius: '10px',
                  fontSize: '12px',
                  color: 'var(--text)',
                }}
                formatter={(value: number) => [`${value}%`]}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono-num text-2xl font-bold text-[var(--text)]">
              {overall.percentCompleted}%
            </span>
            <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
              Completed
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 border-t border-[var(--border)] pt-3 text-xs">
          <div>
            <div className="text-[var(--text-muted)]">Completed</div>
            <div className="font-mono-num font-semibold text-[var(--success)]">
              {overall.completedTopics} topics ({overall.percentCompleted}%)
            </div>
          </div>
          <div className="text-right">
            <div className="text-[var(--text-muted)]">Remaining</div>
            <div className="font-mono-num font-semibold text-[var(--text)]">
              {overall.leftTopics} topics left
            </div>
          </div>
        </div>
      </Card>
    </div>
  );
}
