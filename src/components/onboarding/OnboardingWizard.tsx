import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  FileUp,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  Loader2,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  AccentColor,
  DashboardConfig,
  LLMConfig,
  LLMProviderId,
  RoadmapStrategy,
  ThemeMode,
  UserProfile,
} from '@/types/academic';
import { useAcademicStore, type NewSubjectDraft } from '@/hooks/useAcademicStore';
import {
  fetchServerHealth,
  importSyllabusFiles,
  PROVIDER_CATALOG,
  testLlmConnection,
  type ServerHealthInfo,
} from '@/lib/llm-client';
import { ModelPicker } from '@/components/llm/ModelPicker';
import { Badge, Button, Card, Input, Select, Switch } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

const STEPS = [
  { id: 0, title: 'Profile', icon: GraduationCap, desc: 'Who you are & semester' },
  { id: 1, title: 'Study Goals', icon: Clock, desc: 'Pace, targets & roadmap' },
  { id: 2, title: 'Dashboard', icon: LayoutDashboard, desc: 'Metrics, widgets & theme' },
  { id: 3, title: 'LLM & Models', icon: KeyRound, desc: 'Live AI model setup' },
  { id: 4, title: 'Subjects', icon: BookOpen, desc: 'Start adding courses' },
];

const ACCENTS: Array<{ id: AccentColor; label: string; hex: string }> = [
  { id: 'indigo', label: 'Indigo', hex: '#4f46e5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'cyan', label: 'Cyan', hex: '#0891b2' },
  { id: 'amber', label: 'Amber', hex: '#d97706' },
  { id: 'rose', label: 'Rose', hex: '#e11d48' },
  { id: 'violet', label: 'Violet', hex: '#7c3aed' },
];

export function OnboardingWizard({
  onFinished,
}: {
  onFinished: (openAnalyzer: boolean) => void;
}) {
  const { state, dispatch, updateConfig } = useAcademicStore();
  const [step, setStep] = useState(0);
  const [health, setHealth] = useState<ServerHealthInfo | null>(null);

  // Draft Profile
  const [profile, setProfile] = useState<UserProfile>({
    name: state.profile.name,
    institution: state.profile.institution,
    program: state.profile.program,
    academicYear: state.profile.academicYear,
  });

  // Draft Dashboard Config
  const [cfg, setCfg] = useState<DashboardConfig>({
    ...state.dashboardConfig,
    widgets: { ...state.dashboardConfig.widgets },
  });

  // Draft LLM Config
  const [llm, setLlm] = useState<LLMConfig>({ ...state.llmConfig });
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);

  // Draft Subjects (either full PDF-analyzed or manual)
  const pdfFileRef = useRef<HTMLInputElement | null>(null);
  const [draftSubjects, setDraftSubjects] = useState<NewSubjectDraft[]>([]);
  const [pdfProcessing, setPdfProcessing] = useState(false);
  const [pdfStatus, setPdfStatus] = useState('');
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [subName, setSubName] = useState('');
  const [subCode, setSubCode] = useState('');
  const [subCredits, setSubCredits] = useState(4);
  const [subExam, setSubExam] = useState('');

  useEffect(() => {
    void fetchServerHealth().then((info) => {
      if (info) setHealth(info);
    });
  }, []);

  const selectedProviderMeta =
    PROVIDER_CATALOG.find((p) => p.id === llm.provider) ?? PROVIDER_CATALOG[0];

  const handleOnboardingPdfFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => /\.(pdf|txt|md)$/i.test(f.name));
    if (files.length === 0) {
      setPdfError('Please choose PDF, TXT, or MD syllabus files.');
      return;
    }
    setPdfProcessing(true);
    setPdfError(null);
    const { results, errors } = await importSyllabusFiles({
      files,
      llmConfig: llm,
      weeksAvailable: 6,
      hoursPerWeek: cfg.dailyStudyHours * 2,
      onProgress: (msg) => setPdfStatus(msg),
    });

    if (results.length > 0) {
      const added: NewSubjectDraft[] = results.map((r) => ({
        name: r.subjectName,
        code: r.subjectCode,
        credits: r.credits,
        examDate: undefined,
        targetReadiness: cfg.readinessThreshold,
        rawSyllabus: r.rawText,
        units: r.units,
        roadmap: r.roadmap,
        analyzedBy: r.providerUsed,
      }));
      setDraftSubjects((prev) => [...prev, ...added]);
    }

    if (errors.length > 0) {
      setPdfError(errors.map((e) => `${e.fileName}: ${e.error}`).join(' | '));
    }
    setPdfStatus('');
    setPdfProcessing(false);
  };

  const handleAddDraftSubject = () => {
    if (!subName.trim()) return;
    setDraftSubjects((prev) => [
      ...prev,
      {
        name: subName.trim(),
        code: subCode.trim() || `SUB-${prev.length + 1}`,
        credits: Math.max(1, subCredits || 3),
        examDate: subExam || undefined,
        targetReadiness: cfg.readinessThreshold,
        units: [],
        roadmap: [],
      },
    ]);
    setSubName('');
    setSubCode('');
    setSubCredits(4);
    setSubExam('');
  };

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testLlmConnection(llm);
    setTestResult(res);
    setTesting(false);
  };

  const handleFinish = (openAnalyzer: boolean) => {
    dispatch({
      type: 'COMPLETE_ONBOARDING',
      payload: {
        profile: {
          name: profile.name.trim(),
          institution: profile.institution.trim(),
          program: profile.program.trim(),
          academicYear: profile.academicYear.trim(),
        },
        dashboardConfig: cfg,
        llmConfig: llm,
        newSubjects: draftSubjects,
      },
    });
    onFinished(openAnalyzer);
  };

  const updateThemeLive = (theme: ThemeMode) => {
    setCfg((prev) => ({ ...prev, theme }));
    updateConfig({ theme });
  };

  const updateAccentLive = (accent: AccentColor) => {
    setCfg((prev) => ({ ...prev, accent }));
    updateConfig({ accent });
  };

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] flex flex-col">
      {/* Top header */}
      <header className="border-b border-[var(--border)] bg-[var(--surface)]/90 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent)] text-white shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold leading-none">SyllabFlow Setup</div>
              <div className="mt-1 text-[11px] text-[var(--text-muted)] leading-none">
                Personalize your academic tracker
              </div>
            </div>
          </div>

          <Badge tone="accent" className="font-mono-num">
            Step {step + 1} of {STEPS.length}
          </Badge>
        </div>
      </header>

      {/* Main container */}
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Stepper */}
        <div className="grid grid-cols-5 gap-2">
          {STEPS.map((s) => {
            const Icon = s.icon;
            const active = s.id === step;
            const done = s.id < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-left transition-all cursor-pointer',
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : done
                      ? 'border-[var(--success)]/40 bg-[var(--success-soft)]/60'
                      : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--bg-subtle)]'
                )}
              >
                <div className="flex items-center gap-1.5">
                  {done ? (
                    <Check className="h-3.5 w-3.5 text-[var(--success)] shrink-0" />
                  ) : (
                    <Icon
                      className={cn(
                        'h-3.5 w-3.5 shrink-0',
                        active ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
                      )}
                    />
                  )}
                  <span
                    className={cn(
                      'text-xs font-semibold truncate',
                      active
                        ? 'text-[var(--accent-text)]'
                        : done
                          ? 'text-[var(--success)]'
                          : 'text-[var(--text-secondary)]'
                    )}
                  >
                    {s.title}
                  </span>
                </div>
                <div className="hidden md:block mt-0.5 text-[10px] text-[var(--text-muted)] truncate">
                  {s.desc}
                </div>
              </button>
            );
          })}
        </div>

        {/* Step Content Card */}
        <Card className="p-5 sm:p-7 animate-fade-in-up">
          {/* STEP 1: Profile */}
          {step === 0 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Welcome! Let&apos;s set up your profile</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Tell us about your academic setup so SyllabFlow can personalize your dashboard, labels, and pace alerts.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Your Name</label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Ayush"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    University / College / School
                  </label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Chandigarh University"
                    value={profile.institution}
                    onChange={(e) => setProfile({ ...profile, institution: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Degree / Program / Major
                  </label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. B.Tech Computer Science"
                    value={profile.program}
                    onChange={(e) => setProfile({ ...profile, program: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Current Year
                  </label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. 3rd Year · 2026–27"
                    value={profile.academicYear}
                    onChange={(e) => setProfile({ ...profile, academicYear: e.target.value })}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Semester / Term Name
                  </label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Semester V (Fall 2026)"
                    value={cfg.semesterName}
                    onChange={(e) => setCfg({ ...cfg, semesterName: e.target.value })}
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Study Goals */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Study Schedule & Roadmap Goals</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  These numbers drive your exam pace status (&ldquo;On Track&rdquo; / &ldquo;Tight&rdquo; / &ldquo;Behind&rdquo;) and weekly roadmap sizing.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                      setCfg({ ...cfg, dailyStudyHours: Math.max(0.5, Number(e.target.value) || 1) })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Study Days / Week
                  </label>
                  <Input
                    type="number"
                    min={1}
                    max={7}
                    className="mt-1 font-mono-num"
                    value={cfg.studyDaysPerWeek}
                    onChange={(e) =>
                      setCfg({
                        ...cfg,
                        studyDaysPerWeek: Math.min(7, Math.max(1, Number(e.target.value) || 6)),
                      })
                    }
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-[var(--text-secondary)]">
                    Exam Warning Window (days)
                  </label>
                  <Input
                    type="number"
                    min={3}
                    max={60}
                    className="mt-1 font-mono-num"
                    value={cfg.examWarningDays}
                    onChange={(e) =>
                      setCfg({ ...cfg, examWarningDays: Math.max(1, Number(e.target.value) || 14) })
                    }
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-[var(--text-secondary)]">
                    Target Readiness Threshold
                  </label>
                  <span className="font-mono-num font-bold text-[var(--accent)]">
                    {cfg.readinessThreshold}%
                  </span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={100}
                  step={5}
                  value={cfg.readinessThreshold}
                  onChange={(e) => setCfg({ ...cfg, readinessThreshold: Number(e.target.value) })}
                  className="mt-2 w-full accent-[var(--accent)] cursor-pointer"
                />
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  Target completion percentage you aim to reach before each exam.
                </p>
              </div>

              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)] block mb-2">
                  Default Roadmap Generation Strategy
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(
                    [
                      { id: 'balanced', title: 'Balanced (Unit Order)', desc: 'Follow syllabus order smoothly from Unit 1 onward.' },
                      { id: 'high_priority', title: 'High Priority First', desc: 'Tackle highest exam-weightage topics first.' },
                      { id: 'prerequisites', title: 'Foundational → Advanced', desc: 'Build fundamentals before complex topics.' },
                      { id: 'exam_crunch', title: 'Exam Crunch (Quick Wins)', desc: 'High-priority, shorter topics first for fast score gain.' },
                    ] as Array<{ id: RoadmapStrategy; title: string; desc: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCfg({ ...cfg, roadmapStrategy: opt.id })}
                      className={cn(
                        'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                        cfg.roadmapStrategy === opt.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                          : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                      )}
                    >
                      <div className="text-sm font-semibold text-[var(--text)]">{opt.title}</div>
                      <div className="mt-0.5 text-xs text-[var(--text-muted)]">{opt.desc}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: Dashboard & Theme */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Configure Your Dashboard</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Pick how % completed is calculated, which widgets you want visible, and your visual theme. (You can change any of these live later.)
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block mb-2">
                      Progress &amp; % Completed Mode
                    </label>
                    <div className="space-y-2">
                      {(
                        [
                          { id: 'topics', title: 'By Topic Count', desc: 'Each topic counts equally.' },
                          { id: 'hours', title: 'By Estimated Hours', desc: 'Longer topics carry more weight.' },
                          { id: 'weighted', title: 'By Priority × Hours', desc: 'High-priority topics weigh up to 3×.' },
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setCfg({ ...cfg, progressMode: m.id })}
                          className={cn(
                            'w-full rounded-xl border px-3 py-2.5 text-left cursor-pointer',
                            cfg.progressMode === m.id
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                              : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                          )}
                        >
                          <div className="text-xs font-semibold text-[var(--text)]">{m.title}</div>
                          <div className="text-[11px] text-[var(--text-muted)]">{m.desc}</div>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">Primary Metric</label>
                      <Select
                        className="mt-1 text-xs"
                        value={cfg.primaryMetric}
                        onChange={(e) =>
                          setCfg({ ...cfg, primaryMetric: e.target.value as 'left' | 'completed' })
                        }
                      >
                        <option value="completed">Emphasize % Completed</option>
                        <option value="left">Show Remaining Topics</option>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">Default View</label>
                      <Select
                        className="mt-1 text-xs"
                        value={cfg.viewMode}
                        onChange={(e) =>
                          setCfg({ ...cfg, viewMode: e.target.value as DashboardConfig['viewMode'] })
                        }
                      >
                        <option value="cards">Card Grid</option>
                        <option value="table">Table View</option>
                        <option value="split">Split (Cards + Table)</option>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">Grid Columns</label>
                      <Select
                        className="mt-1 text-xs"
                        value={cfg.columns}
                        onChange={(e) =>
                          setCfg({ ...cfg, columns: Number(e.target.value) as 2 | 3 | 4 })
                        }
                      >
                        <option value={2}>2 Columns</option>
                        <option value={3}>3 Columns</option>
                        <option value={4}>4 Columns</option>
                      </Select>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">Density</label>
                      <Select
                        className="mt-1 text-xs"
                        value={cfg.density}
                        onChange={(e) =>
                          setCfg({ ...cfg, density: e.target.value as 'comfortable' | 'compact' })
                        }
                      >
                        <option value="comfortable">Comfortable</option>
                        <option value="compact">Compact</option>
                      </Select>
                    </div>
                  </div>

                  {/* Theme & Accent */}
                  <div className="space-y-2.5 pt-1">
                    <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                      Theme & Accent (Live Preview)
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {(['light', 'dark', 'system'] as ThemeMode[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => updateThemeLive(t)}
                          className={cn(
                            'rounded-lg border px-2.5 py-2 text-xs font-medium capitalize cursor-pointer',
                            cfg.theme === t
                              ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                              : 'border-[var(--border)] text-[var(--text-secondary)]'
                          )}
                        >
                          {t}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {ACCENTS.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => updateAccentLive(a.id)}
                          className={cn(
                            'flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs cursor-pointer',
                            cfg.accent === a.id
                              ? 'border-[var(--text)] font-semibold'
                              : 'border-[var(--border)] text-[var(--text-secondary)]'
                          )}
                        >
                          <span className="h-3 w-3 rounded-full" style={{ backgroundColor: a.hex }} />
                          {a.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Widgets toggles */}
                <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-4 space-y-1">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                    Dashboard Widgets & Card Details
                  </div>
                  <Switch
                    label="KPI Summary Strip"
                    checked={cfg.widgets.kpiStrip}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, kpiStrip: v } })}
                  />
                  <Switch
                    label="Completion Charts"
                    checked={cfg.widgets.progressChart}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, progressChart: v } })}
                  />
                  <Switch
                    label="Up-Next Roadmap Queue"
                    checked={cfg.widgets.upNextQueue}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, upNextQueue: v } })}
                  />
                  <Switch
                    label="Upcoming Exams Widget"
                    checked={cfg.widgets.upcomingExams}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, upcomingExams: v } })}
                  />
                  <Switch
                    label="Focus Session Timer"
                    checked={cfg.widgets.focusTimer}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, focusTimer: v } })}
                  />
                  <Switch
                    label="Pace & Readiness Alerts"
                    checked={cfg.widgets.readinessAlert}
                    onChange={(v) => setCfg({ ...cfg, widgets: { ...cfg.widgets, readinessAlert: v } })}
                  />
                  <div className="border-t border-[var(--border)] my-2 pt-2">
                    <Switch
                      label="Show Unit % Completed Pills on Cards"
                      checked={cfg.showUnitPills}
                      onChange={(v) => setCfg({ ...cfg, showUnitPills: v })}
                    />
                    <Switch
                      label="Show Hours Left & Exam Countdown"
                      checked={cfg.showHours && cfg.showExamCountdown}
                      onChange={(v) => setCfg({ ...cfg, showHours: v, showExamCountdown: v })}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: LLM & Live Model Fetching */}
          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Choose Your AI / LLM Engine</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Models are fetched <strong>live directly from each provider&apos;s API</strong> — zero hardcoded model lists. Or use Smart Local Analyzer offline with no API key.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {PROVIDER_CATALOG.map((p) => {
                  const active = llm.provider === p.id;
                  const envReady = health?.envKeys?.[p.id];
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setLlm((prev) => ({
                          ...prev,
                          provider: p.id as LLMProviderId,
                          model: p.id === 'local' ? 'smart-analyzer-v1' : '',
                        }));
                        setTestResult(null);
                      }}
                      className={cn(
                        'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70 ring-1 ring-[var(--accent)]/30'
                          : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-[var(--text)]">{p.name}</span>
                        {envReady && p.needsKey && (
                          <Badge tone="success" className="text-[10px] py-0 px-1.5">
                            .env
                          </Badge>
                        )}
                      </div>
                      <p className="mt-1.5 text-[11px] text-[var(--text-muted)] leading-snug">
                        {p.description}
                      </p>
                    </button>
                  );
                })}
              </div>

              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {selectedProviderMeta.needsKey && (
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">
                        {selectedProviderMeta.name} API Key
                      </label>
                      <Input
                        type="password"
                        className="mt-1 font-mono-num text-xs"
                        value={llm.apiKey || ''}
                        onChange={(e) => setLlm({ ...llm, apiKey: e.target.value })}
                        placeholder={
                          health?.envKeys?.[selectedProviderMeta.id]
                            ? `Using ${selectedProviderMeta.envVar} from .env`
                            : 'Paste API key to auto-fetch live models'
                        }
                      />
                      <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                        <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
                        Stored only in your browser &amp; proxied locally.
                      </p>
                    </div>
                  )}

                  {selectedProviderMeta.id === 'ollama' && (
                    <div>
                      <label className="text-xs font-medium text-[var(--text-secondary)]">
                        Ollama Base URL
                      </label>
                      <Input
                        className="mt-1 font-mono-num text-xs"
                        value={llm.baseUrl || health?.ollamaBaseUrl || 'http://localhost:11434'}
                        onChange={(e) => setLlm({ ...llm, baseUrl: e.target.value })}
                      />
                    </div>
                  )}

                  <div className={cn(!selectedProviderMeta.needsKey && selectedProviderMeta.id !== 'ollama' && 'sm:col-span-2')}>
                    <ModelPicker
                      provider={llm.provider}
                      apiKey={llm.apiKey}
                      baseUrl={llm.baseUrl}
                      value={llm.model}
                      onChange={(model) => setLlm((prev) => ({ ...prev, model }))}
                      hasServerEnvKey={Boolean(health?.envKeys?.[selectedProviderMeta.id])}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--text-muted)]">
                    Temperature: <span className="font-mono-num font-semibold text-[var(--text)]">{llm.temperature}</span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.1}
                      value={llm.temperature}
                      onChange={(e) => setLlm({ ...llm, temperature: Number(e.target.value) })}
                      className="w-24 accent-[var(--accent)] cursor-pointer"
                    />
                  </div>

                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={testing}
                    onClick={() => void handleTestConnection()}
                  >
                    {testing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    Test Connection
                  </Button>
                </div>

                {testResult && (
                  <div
                    className={cn(
                      'flex items-center gap-2 rounded-lg p-3 text-xs',
                      testResult.ok
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--danger-soft)] text-[var(--danger)]'
                    )}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>
                      {testResult.message}
                      {testResult.latencyMs !== undefined ? ` (${testResult.latencyMs}ms)` : ''}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 5: Add Initial Subjects */}
          {step === 4 && (
            <div className="space-y-5">
              <div>
                <h2 className="text-xl font-bold tracking-tight">Add Your Subjects (PDF or Manual)</h2>
                <p className="mt-1 text-sm text-[var(--text-muted)]">
                  Upload one or more <strong>syllabus PDFs</strong> (even a combined semester handbook) to automatically extract &amp; add subjects with units, roadmaps, and resources — or add subjects manually below.
                </p>
              </div>

              {/* PDF Dropzone */}
              <div>
                <input
                  ref={pdfFileRef}
                  type="file"
                  multiple
                  accept=".pdf,.txt,.md,application/pdf,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void handleOnboardingPdfFiles(e.target.files);
                    e.target.value = '';
                  }}
                />
                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files?.length) void handleOnboardingPdfFiles(e.dataTransfer.files);
                  }}
                  onClick={() => !pdfProcessing && pdfFileRef.current?.click()}
                  className="rounded-2xl border-2 border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 p-6 text-center hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30 transition-all cursor-pointer"
                >
                  {pdfProcessing ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
                      <div className="text-sm font-semibold text-[var(--text)]">
                        {pdfStatus || 'Analyzing syllabus PDF(s)…'}
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1.5">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                        <FileUp className="h-5 w-5" />
                      </div>
                      <div className="text-sm font-semibold text-[var(--text)]">
                        Drop Syllabus PDF(s) to Auto-Add Subjects
                      </div>
                      <p className="text-xs text-[var(--text-muted)]">
                        Supports single, multi-file, or combined multi-subject PDFs (powered by {selectedProviderMeta.name})
                      </p>
                    </div>
                  )}
                </div>

                {pdfError && (
                  <div className="mt-2 flex items-start gap-2 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] p-2.5 text-xs text-[var(--danger)]">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{pdfError}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                <div className="h-px flex-1 bg-[var(--border)]" />
                or add manually
                <div className="h-px flex-1 bg-[var(--border)]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Subject Name</label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Data Structures & Algorithms"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Code</label>
                  <Input
                    className="mt-1 font-mono-num"
                    placeholder="CS301"
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-1">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Cr</label>
                  <Input
                    type="number"
                    min={1}
                    max={10}
                    className="mt-1 font-mono-num px-2"
                    value={subCredits}
                    onChange={(e) => setSubCredits(Number(e.target.value) || 3)}
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="text-xs font-medium text-[var(--text-secondary)]">Exam Date</label>
                  <Input
                    type="date"
                    className="mt-1"
                    value={subExam}
                    onChange={(e) => setSubExam(e.target.value)}
                  />
                </div>
                <div className="sm:col-span-1">
                  <Button
                    variant="secondary"
                    className="w-full px-0"
                    onClick={handleAddDraftSubject}
                    title="Add subject"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {draftSubjects.length > 0 ? (
                <div className="space-y-2">
                  {draftSubjects.map((s, idx) => {
                    const topicCount = s.units.reduce((acc, u) => acc + u.topics.length, 0);
                    return (
                      <div
                        key={`${s.code}-${idx}`}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 px-4 py-2.5 text-sm"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone="accent" className="font-mono-num">{s.code}</Badge>
                          <span className="font-medium text-[var(--text)]">{s.name}</span>
                          <span className="text-xs text-[var(--text-muted)]">{s.credits} cr</span>
                          {topicCount > 0 && (
                            <Badge tone="success" className="text-[10px]">
                              {s.units.length} units · {topicCount} topics
                            </Badge>
                          )}
                          {s.examDate && (
                            <span className="text-xs text-[var(--text-muted)]">· Exam {s.examDate}</span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setDraftSubjects((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[var(--text-muted)] hover:text-[var(--danger)] cursor-pointer p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
                  No subjects queued yet — you can add them now or go straight to the Syllabus Analyzer after clicking Finish.
                </div>
              )}

              {/* Ready Summary */}
              <div className="rounded-xl bg-[var(--accent-soft)]/50 border border-[var(--accent)]/25 p-4 text-xs space-y-1">
                <div className="font-semibold text-[var(--accent-text)]">Ready to launch:</div>
                <div className="text-[var(--text-secondary)]">
                  <strong>{cfg.semesterName || 'Current Semester'}</strong> · {cfg.dailyStudyHours}h/day ·{' '}
                  {cfg.progressMode} progress mode · Emphasizing <strong>%{cfg.primaryMetric}</strong> ·{' '}
                  Engine: <strong>{selectedProviderMeta.name}</strong>
                  {llm.model ? ` (${llm.model})` : ''}
                </div>
              </div>
            </div>
          )}

          {/* Footer Navigation */}
          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-5">
            <Button
              variant="ghost"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            <div className="flex flex-wrap items-center gap-2">
              {step < STEPS.length - 1 ? (
                <Button variant="primary" onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}>
                  Continue
                  <ArrowRight className="h-4 w-4" />
                </Button>
              ) : (
                <>
                  <Button variant="secondary" onClick={() => handleFinish(false)}>
                    Go to Dashboard
                  </Button>
                  <Button variant="primary" onClick={() => handleFinish(true)}>
                    <Sparkles className="h-4 w-4" />
                    Finish &amp; Analyze Syllabus
                  </Button>
                </>
              )}
            </div>
          </div>
        </Card>
      </main>
    </div>
  );
}
