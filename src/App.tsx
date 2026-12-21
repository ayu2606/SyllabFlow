import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ActiveRoute, SubjectProgressMetrics } from '@/types/academic';
import { AcademicStoreProvider, useAcademicStore } from '@/hooks/useAcademicStore';
import { useTheme } from '@/hooks/useTheme';
import { calculateOverallProgress, calculateSubjectProgress } from '@/lib/progress';
import { buildAppUrl, parseLocationUrl, type SubjectDetailTab } from '@/lib/routing';
import { Sidebar } from '@/components/layout/Sidebar';
import { TopBar } from '@/components/layout/TopBar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { DashboardConfigPanel } from '@/components/dashboard/DashboardConfigPanel';
import { SubjectCard } from '@/components/dashboard/SubjectCard';
import { SubjectDetailView } from '@/components/subject/SubjectDetailView';
import { SyllabusAnalyzerView } from '@/components/analyzer/SyllabusAnalyzerView';
import { NoteMakerView } from '@/components/notes/NoteMakerView';
import { RoadmapView } from '@/components/roadmap/RoadmapView';
import { ResourcesLibraryView } from '@/components/resources/ResourcesLibraryView';
import { SettingsView } from '@/components/settings/SettingsView';
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard';
import { AddSubjectModal } from '@/components/subject/AddSubjectModal';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { Button, Card } from '@/components/ui/Primitives';
import { Plus } from 'lucide-react';

function AppShell() {
  const { state, hydrated } = useAcademicStore();
  const { pushToast } = useToast();
  const cfg = state.dashboardConfig;

  useTheme(cfg.theme, cfg.accent);

  const initialParsed = useMemo(
    () =>
      typeof window !== 'undefined'
        ? parseLocationUrl(window.location.pathname, window.location.search)
        : {
            route: 'dashboard' as ActiveRoute,
            subjectId: null,
            subjectTab: 'syllabus' as SubjectDetailTab,
            notesSubjectId: null,
          },
    []
  );

  const [activeRoute, setActiveRoute] = useState<ActiveRoute>(initialParsed.route);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(initialParsed.subjectId);
  const [subjectTab, setSubjectTab] = useState<SubjectDetailTab>(initialParsed.subjectTab);
  const [notesSubjectId, setNotesSubjectId] = useState<string | null>(initialParsed.notesSubjectId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [addSubjectOpen, setAddSubjectOpen] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const navigateTo = useCallback(
    (
      route: ActiveRoute,
      subjectId: string | null = null,
      tab: SubjectDetailTab = 'syllabus',
      replace = false
    ) => {
      setActiveRoute(route);
      setSelectedSubjectId(route === 'notes' ? null : subjectId);
      setNotesSubjectId(route === 'notes' ? subjectId : null);
      setSubjectTab(tab);
      if (typeof window !== 'undefined') {
        const nextUrl = buildAppUrl(route, subjectId, tab);
        const currentUrl = window.location.pathname + window.location.search;
        if (nextUrl !== currentUrl) {
          if (replace) {
            window.history.replaceState(null, '', nextUrl);
          } else {
            window.history.pushState(null, '', nextUrl);
          }
        }
      }
    },
    []
  );

  // Sync browser Back/Forward buttons
  useEffect(() => {
    const onPopState = () => {
      const parsed = parseLocationUrl(window.location.pathname, window.location.search);
      setActiveRoute(parsed.route);
      setSelectedSubjectId(parsed.subjectId);
      setSubjectTab(parsed.subjectTab);
      setNotesSubjectId(parsed.notesSubjectId);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Global Ctrl+K / Cmd+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const metricsMap = useMemo(() => {
    const perSubjectDaily =
      state.subjects.length > 0
        ? Math.max(0.5, cfg.dailyStudyHours / state.subjects.length)
        : cfg.dailyStudyHours;

    const map: Record<string, SubjectProgressMetrics> = {};
    for (const subject of state.subjects) {
      map[subject.id] = calculateSubjectProgress(
        subject,
        cfg.progressMode,
        perSubjectDaily,
        cfg.examWarningDays
      );
    }
    return map;
  }, [state.subjects, cfg.progressMode, cfg.dailyStudyHours, cfg.examWarningDays]);

  const overall = useMemo(
    () => calculateOverallProgress(state.subjects, cfg),
    [state.subjects, cfg]
  );

  const selectedSubject = selectedSubjectId
    ? state.subjects.find((s) => s.id === selectedSubjectId) ?? null
    : null;

  // If URL points to a subject ID that no longer exists after SQLite hydration, fall back cleanly to /subjects
  useEffect(() => {
    if (hydrated && state.onboardingCompleted && activeRoute === 'subject-detail' && !selectedSubject) {
      navigateTo('subjects', null, 'syllabus', true);
    }
  }, [hydrated, state.onboardingCompleted, activeRoute, selectedSubject, navigateTo]);

  if (!hydrated) {
    return (
      <div className="flex h-full items-center justify-center bg-[var(--bg)] text-[var(--text)]">
        <div className="text-center space-y-2">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-[var(--accent)] border-t-transparent" />
          <div className="text-xs font-medium text-[var(--text-muted)]">
            Loading workspace from SQLite…
          </div>
        </div>
      </div>
    );
  }

  if (!state.onboardingCompleted) {
    return (
      <OnboardingWizard
        onFinished={(openAnalyzer) => {
          navigateTo(openAnalyzer ? 'analyzer' : 'dashboard');
        }}
      />
    );
  }

  const openSubject = (subjectId: string, tab: SubjectDetailTab = 'syllabus') => {
    navigateTo('subject-detail', subjectId, tab);
  };

  return (
    <div className="flex h-full overflow-hidden bg-[var(--bg)] text-[var(--text)]">
      <Sidebar
        activeRoute={activeRoute}
        onNavigate={(route) => navigateTo(route, null, 'syllabus')}
        onOpenSubject={(id) => openSubject(id)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        overallPercentCompleted={overall.percentCompleted}
      />

      <div className="flex flex-1 flex-col min-w-0 h-full overflow-hidden">
        <TopBar
          activeRoute={activeRoute}
          customTitle={
            activeRoute === 'subject-detail' && selectedSubject
              ? `${selectedSubject.code} — ${selectedSubject.name}`
              : undefined
          }
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenCommandPalette={() => setPaletteOpen(true)}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenDashboardConfig={() => setConfigOpen(true)}
          onNavigateAnalyzer={() => navigateTo('analyzer')}
          overallPercentCompleted={overall.percentCompleted}
        />

        <main className="flex-1 overflow-y-auto px-4 sm:px-6 py-5">
          {activeRoute === 'dashboard' && (
            <DashboardView
              subjects={state.subjects}
              metricsMap={metricsMap}
              overall={overall}
              searchQuery={searchQuery}
              onOpenSubject={(id) => openSubject(id)}
              onOpenConfig={() => setConfigOpen(true)}
              onOpenAddSubject={() => setAddSubjectOpen(true)}
              onNavigateAnalyzer={() => navigateTo('analyzer')}
            />
          )}

          {activeRoute === 'subjects' && (
            <div className="space-y-4 animate-fade-in-up">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-semibold text-[var(--text)]">
                    All Subjects ({state.subjects.length})
                  </h2>
                  <p className="text-xs text-[var(--text-muted)]">
                    Open any subject to track unit &amp; sub-topic completion, notes, roadmap, and resources.
                  </p>
                </div>
                <Button variant="primary" size="sm" onClick={() => setAddSubjectOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  Add Subject (PDF or Manual)
                </Button>
              </div>
              {state.subjects.length === 0 ? (
                <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
                  No subjects yet. Use Add Subject or the Syllabus Analyzer to add your first course.
                </Card>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {state.subjects
                    .filter((s) =>
                      !searchQuery.trim()
                        ? true
                        : s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          s.code.toLowerCase().includes(searchQuery.toLowerCase())
                    )
                    .map((subject) => (
                      <SubjectCard
                        key={subject.id}
                        subject={subject}
                        metrics={metricsMap[subject.id]}
                        config={cfg}
                        onOpen={() => openSubject(subject.id)}
                      />
                    ))}
                </div>
              )}
            </div>
          )}

          {activeRoute === 'subject-detail' && selectedSubject && metricsMap[selectedSubject.id] && (
            <SubjectDetailView
              subject={selectedSubject}
              metrics={metricsMap[selectedSubject.id]}
              activeTab={subjectTab}
              onTabChange={(tab) => navigateTo('subject-detail', selectedSubject.id, tab, true)}
              onOpenNotes={() => navigateTo('notes', selectedSubject.id)}
              onBack={() => navigateTo('dashboard')}
              onDeleted={() => {
                pushToast(`Deleted "${selectedSubject.name}"`, 'info');
                navigateTo('dashboard', null, 'syllabus', true);
              }}
            />
          )}

          {activeRoute === 'analyzer' && (
            <SyllabusAnalyzerView
              onSaved={() => {
                pushToast('Subject added to your tracker');
                navigateTo('dashboard');
              }}
              onOpenSettings={() => navigateTo('settings')}
            />
          )}

          {activeRoute === 'notes' && (
            <NoteMakerView
              subjects={state.subjects}
              initialSubjectId={notesSubjectId}
              onOpenSettings={() => navigateTo('settings')}
            />
          )}

          {activeRoute === 'roadmap' && (
            <RoadmapView subjects={state.subjects} onOpenSubject={(id) => openSubject(id, 'roadmap')} />
          )}

          {activeRoute === 'resources' && (
            <ResourcesLibraryView subjects={state.subjects} globalSearch={searchQuery} />
          )}

          {activeRoute === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Live On-Dashboard Configuration Slide-over */}
      <DashboardConfigPanel open={configOpen} onClose={() => setConfigOpen(false)} />

      {/* Add Subject Modal (PDF auto-add or Manual) */}
      <AddSubjectModal
        open={addSubjectOpen}
        onClose={() => setAddSubjectOpen(false)}
        onAdded={(count) =>
          pushToast(`Added ${count} subject${count === 1 ? '' : 's'} to SQLite`)
        }
      />

      {/* Global Ctrl+K Command Palette */}
      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        subjects={state.subjects}
        metricsMap={metricsMap}
        onNavigate={(r) => navigateTo(r)}
        onOpenSubject={(id) => openSubject(id)}
        onOpenAddSubject={() => setAddSubjectOpen(true)}
        onOpenConfig={() => setConfigOpen(true)}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <AcademicStoreProvider>
        <AppShell />
      </AcademicStoreProvider>
    </ToastProvider>
  );
}
