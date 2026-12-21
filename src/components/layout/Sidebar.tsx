import React from 'react';
import {
  BookMarked,
  BookOpen,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Map,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import type { ActiveRoute } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { cn } from '@/lib/utils';

const NAV_ITEMS: Array<{
  id: ActiveRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'analyzer', label: 'Syllabus Analyzer', icon: Sparkles, badge: 'AI' },
  { id: 'notes', label: 'AI Note Maker', icon: FileText, badge: 'PDF' },
  { id: 'subjects', label: 'Subjects', icon: BookOpen },
  { id: 'roadmap', label: 'Study Roadmap', icon: Map },
  { id: 'resources', label: 'Resource Library', icon: BookMarked },
  { id: 'settings', label: 'LLM & Settings', icon: Settings },
];

export function Sidebar({
  activeRoute,
  onNavigate,
  onOpenSubject,
  mobileOpen,
  onCloseMobile,
  overallPercentCompleted,
}: {
  activeRoute: ActiveRoute;
  onNavigate: (route: ActiveRoute) => void;
  onOpenSubject: (subjectId: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  overallPercentCompleted: number;
}) {
  const { state, syncStatus } = useAcademicStore();
  const activeProvider = state.llmConfig.provider;

  const content = (
    <div className="flex h-full flex-col bg-[var(--surface)] border-r border-[var(--border)]">
      {/* Brand */}
      <div className="flex h-16 items-center justify-between px-5 border-b border-[var(--border)]">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left cursor-pointer"
        >
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
            <GraduationCap className="h-5 w-5" />
          </div>
          <div>
            <div className="text-sm font-bold tracking-tight text-[var(--text)] leading-none">
              SyllabFlow
            </div>
            <div className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[var(--text-muted)] leading-none">
              AI Academic OS
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="lg:hidden rounded-lg p-1.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeRoute === item.id ||
            (activeRoute === 'subject-detail' && item.id === 'subjects');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNavigate(item.id);
                onCloseMobile();
              }}
              className={cn(
                'flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer',
                isActive
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)]'
              )}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </span>
              {item.badge && (
                <span className="rounded-md bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}

        {/* Quick subject list */}
        {state.subjects.length > 0 && (
          <div className="pt-5">
            <div className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Enrolled ({state.subjects.length})
            </div>
            <div className="space-y-0.5">
              {state.subjects.slice(0, 8).map((subject) => (
                <button
                  key={subject.id}
                  type="button"
                  onClick={() => {
                    onOpenSubject(subject.id);
                    onCloseMobile();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] transition-colors cursor-pointer"
                >
                  <span
                    className="h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: subject.color }}
                  />
                  <span className="truncate flex-1 text-left">{subject.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {/* Footer status pill */}
      <div className="border-t border-[var(--border)] p-3.5 space-y-2.5">
        <div className="rounded-xl bg-[var(--bg-subtle)] p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[var(--text-secondary)]">Syllabus Completed</span>
            <span className="font-mono-num font-bold text-[var(--text)]">
              {overallPercentCompleted}%
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[var(--border)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${Math.max(0, Math.min(100, overallPercentCompleted))}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Engine</span>
            <span className="font-medium capitalize text-[var(--text-secondary)]">
              {activeProvider === 'local' ? 'Smart Local' : activeProvider}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
            <span>Database</span>
            <span
              className={cn(
                'font-medium',
                syncStatus === 'saved'
                  ? 'text-[var(--success)]'
                  : syncStatus === 'error'
                    ? 'text-[var(--danger)]'
                    : 'text-[var(--info)]'
              )}
            >
              {syncStatus === 'saved'
                ? 'SQLite Saved'
                : syncStatus === 'saving'
                  ? 'Saving…'
                  : syncStatus === 'loading'
                    ? 'Loading…'
                    : 'DB Offline'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 h-full">{content}</aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/45" onClick={onCloseMobile} />
          <div className="relative z-10 w-64 max-w-[85vw] h-full">{content}</div>
        </div>
      )}
    </>
  );
}
