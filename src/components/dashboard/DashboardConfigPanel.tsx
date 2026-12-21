import { RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { AccentColor, ThemeMode } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { Button, Input, Select, Switch } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

const ACCENT_SWATCHES: Array<{ id: AccentColor; label: string; hex: string }> = [
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'cyan', label: 'Cyan', hex: '#0891b2' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'rose', label: 'Rose', hex: '#e11d48' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
];

const THEMES: Array<{ id: ThemeMode; label: string }> = [
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
  { id: 'system', label: 'System' },
];

export function DashboardConfigPanel({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { state, updateConfig, updateWidgets, dispatch } = useAcademicStore();
  const cfg = state.dashboardConfig;

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[1px]" onClick={onClose} />
      <aside
        aria-label="Dashboard Configuration"
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[var(--border)] bg-[var(--surface-elevated)] shadow-2xl animate-slide-in-right"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-text)]">
              <SlidersHorizontal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-[var(--text)]">Configure Dashboard</h2>
              <p className="text-[11px] text-[var(--text-muted)]">
                Changes apply live & save automatically
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dashboard config"
            className="rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
          {/* Semester & Goals */}
          <section className="space-y-3">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Semester & Pace Goals
            </h3>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Semester Label
              </label>
              <Input
                className="mt-1"
                value={cfg.semesterName}
                onChange={(e) => updateConfig({ semesterName: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Daily Study Hours
                </label>
                <Input
                  type="number"
                  min={0.5}
                  max={16}
                  step={0.5}
                  className="mt-1 font-mono-num"
                  value={cfg.dailyStudyHours}
                  onChange={(e) =>
                    updateConfig({ dailyStudyHours: Math.max(0.5, Number(e.target.value) || 1) })
                  }
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Exam Warning (days)
                </label>
                <Input
                  type="number"
                  min={3}
                  max={60}
                  className="mt-1 font-mono-num"
                  value={cfg.examWarningDays}
                  onChange={(e) =>
                    updateConfig({ examWarningDays: Math.max(1, Number(e.target.value) || 14) })
                  }
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between text-xs">
                <label className="font-medium text-[var(--text-secondary)]">
                  Target Readiness Threshold
                </label>
                <span className="font-mono-num font-semibold text-[var(--accent)]">
                  {cfg.readinessThreshold}%
                </span>
              </div>
              <input
                type="range"
                min={50}
                max={100}
                step={5}
                value={cfg.readinessThreshold}
                onChange={(e) => updateConfig({ readinessThreshold: Number(e.target.value) })}
                className="mt-1.5 w-full accent-[var(--accent)] cursor-pointer"
              />
            </div>
          </section>

          {/* Metrics Calculation */}
          <section className="space-y-3 border-t border-[var(--border)] pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Progress &amp; % Completed Calculation
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  { id: 'topics', title: 'By Topic Count', desc: 'Every topic counts equally' },
                  { id: 'hours', title: 'By Estimated Hours', desc: 'Larger topics weigh more' },
                  { id: 'weighted', title: 'By Priority × Hours', desc: 'High-yield exam topics weigh up to 3×' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateConfig({ progressMode: opt.id })}
                  className={cn(
                    'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                    cfg.progressMode === opt.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                      : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  <div className="text-sm font-medium text-[var(--text)]">{opt.title}</div>
                  <div className="text-xs text-[var(--text-muted)]">{opt.desc}</div>
                </button>
              ))}
            </div>

            <div className="pt-1">
              <div className="text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Primary Emphasized Metric
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => updateConfig({ primaryMetric: 'left' })}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors',
                    cfg.primaryMetric === 'left'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  Show Remaining Topics
                </button>
                <button
                  type="button"
                  onClick={() => updateConfig({ primaryMetric: 'completed' })}
                  className={cn(
                    'rounded-lg border px-3 py-2 text-xs font-medium cursor-pointer transition-colors',
                    cfg.primaryMetric === 'completed'
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  Emphasize % Completed
                </button>
              </div>
            </div>
          </section>

          {/* Layout & Sorting */}
          <section className="space-y-3 border-t border-[var(--border)] pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Layout & Display
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {(['cards', 'table', 'split'] as const).map((vm) => (
                <button
                  key={vm}
                  type="button"
                  onClick={() => updateConfig({ viewMode: vm })}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-xs font-medium capitalize cursor-pointer',
                    cfg.viewMode === vm
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  {vm}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Grid Columns
                </label>
                <Select
                  className="mt-1 text-xs"
                  value={cfg.columns}
                  onChange={(e) => updateConfig({ columns: Number(e.target.value) as 2 | 3 | 4 })}
                >
                  <option value={2}>2 Columns</option>
                  <option value={3}>3 Columns</option>
                  <option value={4}>4 Columns</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Card Density
                </label>
                <Select
                  className="mt-1 text-xs"
                  value={cfg.density}
                  onChange={(e) =>
                    updateConfig({ density: e.target.value as 'comfortable' | 'compact' })
                  }
                >
                  <option value="comfortable">Comfortable</option>
                  <option value="compact">Compact</option>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Sort Subjects By
                </label>
                <Select
                  className="mt-1 text-xs"
                  value={cfg.sortBy}
                  onChange={(e) => updateConfig({ sortBy: e.target.value as typeof cfg.sortBy })}
                >
                  <option value="pct_left_desc">% Completed (Lowest first)</option>
                  <option value="pct_left_asc">% Completed (Highest first)</option>
                  <option value="exam_date">Exam Date (Soonest)</option>
                  <option value="hours_left">Hours Left (Most)</option>
                  <option value="priority">Smart Priority</option>
                  <option value="name">Alphabetical (A–Z)</option>
                </Select>
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Default Filter
                </label>
                <Select
                  className="mt-1 text-xs"
                  value={cfg.filter}
                  onChange={(e) => updateConfig({ filter: e.target.value as typeof cfg.filter })}
                >
                  <option value="all">All Subjects</option>
                  <option value="active">Active (Incompleted)</option>
                  <option value="at_risk">Behind / Tight Pace</option>
                  <option value="completed">Completed</option>
                </Select>
              </div>
            </div>
          </section>

          {/* Card Details */}
          <section className="space-y-1 border-t border-[var(--border)] pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Subject Card Details
            </h3>
            <Switch
              label="Show Unit % Completed Pills"
              checked={cfg.showUnitPills}
              onChange={(v) => updateConfig({ showUnitPills: v })}
            />
            <Switch
              label="Show Hours Left"
              checked={cfg.showHours}
              onChange={(v) => updateConfig({ showHours: v })}
            />
            <Switch
              label="Show Resource Count"
              checked={cfg.showResourceCount}
              onChange={(v) => updateConfig({ showResourceCount: v })}
            />
            <Switch
              label="Show Exam Countdown"
              checked={cfg.showExamCountdown}
              onChange={(v) => updateConfig({ showExamCountdown: v })}
            />
          </section>

          {/* Visible Dashboard Widgets */}
          <section className="space-y-1 border-t border-[var(--border)] pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
              Visible Dashboard Widgets
            </h3>
            <Switch
              label="Readiness Alert Banner"
              description="Highlight subjects behind daily pace"
              checked={cfg.widgets.readinessAlert}
              onChange={(v) => updateWidgets({ readinessAlert: v })}
            />
            <Switch
              label="KPI Summary Strip"
              checked={cfg.widgets.kpiStrip}
              onChange={(v) => updateWidgets({ kpiStrip: v })}
            />
            <Switch
              label="Completion Charts"
              checked={cfg.widgets.progressChart}
              onChange={(v) => updateWidgets({ progressChart: v })}
            />
            <Switch
              label="Subject Progress Tracker"
              checked={cfg.widgets.subjectTracker}
              onChange={(v) => updateWidgets({ subjectTracker: v })}
            />
            <Switch
              label="Up-Next Roadmap Queue"
              checked={cfg.widgets.upNextQueue}
              onChange={(v) => updateWidgets({ upNextQueue: v })}
            />
            <Switch
              label="Upcoming Exams Widget"
              checked={cfg.widgets.upcomingExams}
              onChange={(v) => updateWidgets({ upcomingExams: v })}
            />
            <Switch
              label="Focus Session Timer"
              checked={cfg.widgets.focusTimer}
              onChange={(v) => updateWidgets({ focusTimer: v })}
            />
          </section>

          {/* Appearance */}
          <section className="space-y-3 border-t border-[var(--border)] pt-5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Theme & Accent Color
            </h3>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => updateConfig({ theme: t.id })}
                  className={cn(
                    'rounded-lg border px-2.5 py-2 text-xs font-medium cursor-pointer',
                    cfg.theme === t.id
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2 pt-1">
              {ACCENT_SWATCHES.map((sw) => (
                <button
                  key={sw.id}
                  type="button"
                  title={sw.label}
                  onClick={() => updateConfig({ accent: sw.id })}
                  className={cn(
                    'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer transition-all',
                    cfg.accent === sw.id
                      ? 'border-[var(--text)] font-semibold'
                      : 'border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <span className="h-3 w-3 rounded-full" style={{ backgroundColor: sw.hex }} />
                  {sw.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-[var(--border)] px-5 py-3.5 bg-[var(--bg-subtle)]/50">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => dispatch({ type: 'RESET_DASHBOARD_CONFIG' })}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Defaults
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </aside>
    </div>
  );
}
