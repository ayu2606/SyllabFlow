import { Menu, Moon, Search, SlidersHorizontal, Sparkles, Sun } from 'lucide-react';
import type { ActiveRoute } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { Button } from '@/components/ui/Primitives';

const ROUTE_TITLES: Record<ActiveRoute, string> = {
  dashboard: 'Academic Dashboard',
  subjects: 'Subjects',
  'subject-detail': 'Subject Workspace',
  analyzer: 'AI Syllabus Analyzer',
  notes: 'AI Note Maker (PDF)',
  roadmap: 'Study Roadmap',
  resources: 'World-Class Resources',
  settings: 'LLM & App Settings',
};

export function TopBar({
  activeRoute,
  searchQuery,
  onSearchChange,
  onOpenCommandPalette,
  onOpenMobileMenu,
  onOpenDashboardConfig,
  onNavigateAnalyzer,
  overallPercentCompleted,
  customTitle,
}: {
  activeRoute: ActiveRoute;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onOpenCommandPalette: () => void;
  onOpenMobileMenu: () => void;
  onOpenDashboardConfig: () => void;
  onNavigateAnalyzer: () => void;
  overallPercentCompleted: number;
  customTitle?: string;
}) {
  const { state, updateConfig } = useAcademicStore();
  const isDark = state.dashboardConfig.theme === 'dark';

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--surface)]/90 px-4 sm:px-6 backdrop-blur-md">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
        >
          <Menu className="h-5 w-5" />
        </button>
        <div className="min-w-0">
          <h1 className="truncate text-base sm:text-lg font-semibold tracking-tight text-[var(--text)] leading-tight">
            {customTitle || ROUTE_TITLES[activeRoute]}
          </h1>
          <p className="hidden sm:block text-xs text-[var(--text-muted)] leading-tight mt-0.5 truncate">
            {state.profile.name ? `${state.profile.name} · ` : ''}
            {state.profile.program ? `${state.profile.program} · ` : ''}
            {state.dashboardConfig.semesterName} ·{' '}
            <span className="font-mono-num font-medium text-[var(--text-secondary)]">
              {overallPercentCompleted}% completed
            </span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {/* Global search */}
        <div className="relative hidden md:block w-56 lg:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Filter current view…"
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] pl-8 pr-3 py-1.5 text-xs text-[var(--text)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
          />
        </div>

        {/* Quick Jump Command Palette */}
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenCommandPalette}
          title="Quick jump to any subject, topic, or page (Ctrl+K)"
          className="px-2.5"
        >
          <Search className="h-3.5 w-3.5" />
          <span className="hidden lg:inline text-xs text-[var(--text-muted)]">Jump</span>
          <kbd className="hidden lg:inline rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1 text-[10px] font-mono-num text-[var(--text-muted)]">
            Ctrl K
          </kbd>
        </Button>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="sm"
          aria-label="Toggle dark mode"
          onClick={() => updateConfig({ theme: isDark ? 'light' : 'dark' })}
          className="px-2"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </Button>

        {/* On-Dashboard Config trigger (always accessible on dashboard, or quick config anywhere) */}
        <Button
          variant="secondary"
          size="sm"
          onClick={onOpenDashboardConfig}
          title="Configure dashboard layout, metrics, widgets & theme"
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Configure</span>
        </Button>

        {/* Quick analyze CTA */}
        <Button variant="primary" size="sm" onClick={onNavigateAnalyzer}>
          <Sparkles className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Analyze Syllabus</span>
        </Button>
      </div>
    </header>
  );
}
