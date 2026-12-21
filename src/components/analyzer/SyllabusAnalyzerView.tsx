import { useRef, useState } from 'react';
import {
  AlertCircle,
  BookMarked,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Sparkles,
  Upload,
} from 'lucide-react';
import type { AnalyzedSyllabusResult, LLMProviderId } from '@/types/academic';
import { useAcademicStore, type NewSubjectDraft } from '@/hooks/useAcademicStore';
import { analyzeSyllabusWithLlm, importSyllabusFiles, PROVIDER_CATALOG } from '@/lib/llm-client';
import { addDaysIso, formatHours, pickSubjectColor } from '@/lib/utils';
import { Badge, Button, Card, Input, Select, Switch, Textarea } from '@/components/ui/Primitives';

export function SyllabusAnalyzerView({
  onSaved,
  onOpenSettings,
}: {
  onSaved: () => void;
  onOpenSettings: () => void;
}) {
  const { state, addSubject, addSubjectsBatch, updateLlmConfig } = useAcademicStore();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [subjectName, setSubjectName] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [credits, setCredits] = useState(4);
  const [weeksAvailable, setWeeksAvailable] = useState(6);
  const [examDate, setExamDate] = useState(addDaysIso(35));
  const [rawText, setRawText] = useState('');
  const [autoAdd, setAutoAdd] = useState(true);
  const [autoAddedSummary, setAutoAddedSummary] = useState<string[]>([]);
  const [uploadStatus, setUploadStatus] = useState('');

  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AnalyzedSyllabusResult | null>(null);

  const activeProviderMeta = PROVIDER_CATALOG.find((p) => p.id === state.llmConfig.provider);

  const handleFileUpload = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) => /\.(pdf|txt|md)$/i.test(f.name));
    if (files.length === 0) {
      setError('Please select PDF, TXT, or MD syllabus files.');
      return;
    }

    setError(null);
    setAutoAddedSummary([]);
    setUploading(true);
    try {
      const { results, errors } = await importSyllabusFiles({
        files,
        llmConfig: state.llmConfig,
        weeksAvailable,
        hoursPerWeek: state.dashboardConfig.dailyStudyHours * 2,
        onProgress: (msg) => setUploadStatus(msg),
      });

      if (errors.length > 0) {
        setError(errors.map((e) => `${e.fileName}: ${e.error}`).join(' | '));
      }

      if (results.length > 0) {
        if (autoAdd) {
          const drafts: NewSubjectDraft[] = results.map((r) => ({
            name: r.subjectName,
            code: r.subjectCode,
            credits: r.credits,
            examDate: examDate || undefined,
            targetReadiness: state.dashboardConfig.readinessThreshold,
            rawSyllabus: r.rawText,
            units: r.units,
            roadmap: r.roadmap,
            analyzedBy: r.providerUsed,
          }));
          addSubjectsBatch(drafts);
          setAutoAddedSummary(
            results.map(
              (r) =>
                `${r.subjectCode} — ${r.subjectName} (${r.units.length} units, ${r.units.reduce((a, u) => a + u.topics.length, 0)} topics)`
            )
          );
        } else {
          // Load first result into preview
          const first = results[0];
          setRawText(first.rawText);
          setResult(first);
          setSubjectName(first.subjectName);
          setSubjectCode(first.subjectCode);
          setCredits(first.credits);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to read uploaded file(s).');
    } finally {
      setUploadStatus('');
      setUploading(false);
    }
  };

  const handleAnalyze = async () => {
    if (rawText.trim().length < 15) {
      setError('Please paste a syllabus (at least a few lines) or upload a PDF/text file.');
      return;
    }
    setError(null);
    setAnalyzing(true);
    try {
      const analyzed = await analyzeSyllabusWithLlm({
        rawText,
        subjectName: subjectName.trim() || undefined,
        subjectCode: subjectCode.trim() || undefined,
        credits,
        weeksAvailable,
        hoursPerWeek: state.dashboardConfig.dailyStudyHours * 2,
        llmConfig: state.llmConfig,
      });
      setResult(analyzed);
      setSubjectName(analyzed.subjectName);
      setSubjectCode(analyzed.subjectCode);
      setCredits(analyzed.credits);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed unexpectedly.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveSubject = () => {
    if (!result) return;
    addSubject({
      name: subjectName.trim() || result.subjectName,
      code: subjectCode.trim() || result.subjectCode,
      credits: credits || result.credits,
      color: pickSubjectColor(state.subjects.length),
      examDate: examDate || undefined,
      targetReadiness: state.dashboardConfig.readinessThreshold,
      rawSyllabus: rawText,
      units: result.units,
      roadmap: result.roadmap,
      analyzedBy: result.providerUsed,
    });
    setResult(null);
    setRawText('');
    setSubjectName('');
    setSubjectCode('');
    onSaved();
  };

  const totalExtractedTopics =
    result?.units.reduce((acc, u) => acc + u.topics.length, 0) ?? 0;
  const totalExtractedHours =
    result?.units.reduce(
      (acc, u) => acc + u.topics.reduce((a, t) => a + t.estimatedHours, 0),
      0
    ) ?? 0;

  return (
    <div className="space-y-5 max-w-6xl mx-auto animate-fade-in-up">
      {/* Intro Banner */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[var(--accent-soft)]/70 via-[var(--surface)] to-[var(--surface)]">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text)]">
              Syllabus Analyzer & Roadmap Generator
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            Paste your university syllabus or upload a PDF/TXT file. Choose any LLM (Gemini, OpenAI,
            Claude, Groq, OpenRouter, Ollama) or use our instant offline Smart Analyzer to extract
            units, estimate hours, build a week-by-week roadmap, and attach world-class resources.
          </p>
        </div>

        <div className="flex flex-col items-end gap-1.5">
          <span className="text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
            Active Engine
          </span>
          <div className="flex items-center gap-2">
            <Select
              className="w-auto py-1.5 text-xs font-medium"
              value={state.llmConfig.provider}
              onChange={(e) => {
                const next = e.target.value as LLMProviderId;
                updateLlmConfig({
                  provider: next,
                  model: next === 'local' ? 'smart-analyzer-v1' : '',
                });
              }}
            >
              {PROVIDER_CATALOG.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
            <Button variant="ghost" size="sm" onClick={onOpenSettings}>
              Configure
            </Button>
          </div>
          {activeProviderMeta?.needsKey && !state.llmConfig.apiKey && (
            <span className="text-[11px] text-[var(--text-muted)]">
              Uses server <code>{activeProviderMeta.envVar}</code> or falls back to local
            </span>
          )}
        </div>
      </Card>

      {/* Input Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="p-5 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[var(--text)]">1. Provide Syllabus</h3>
            <div className="flex items-center gap-2">
              <input
                ref={fileRef}
                type="file"
                multiple
                accept=".pdf,.txt,.md,text/plain,application/pdf"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) void handleFileUpload(e.target.files);
                  e.target.value = '';
                }}
              />
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Upload className="h-3.5 w-3.5" />
                )}
                {uploading ? uploadStatus || 'Processing PDF…' : 'Upload PDF(s) / TXT'}
              </Button>
            </div>
          </div>

          <Textarea
            rows={12}
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={`Paste your syllabus here… Example:\n\nCS401 Artificial Intelligence (4 Credits)\nUNIT 1: Search & Problem Solving (25%)\n- Uninformed Search: BFS, DFS, IDS\n- Informed Search: Greedy Best-First, A* Algorithm & Heuristics\n- Adversarial Search: Minimax, Alpha-Beta Pruning`}
            className="font-mono-num text-xs leading-relaxed"
          />

          <p className="text-[11px] text-[var(--text-muted)]">
            Tip: Supports unit headers like <code>UNIT 1:</code>, <code>Module I</code>, <code>Chapter 2</code>, bullet lists, comma-separated topics, or uploaded <code>.pdf</code> / <code>.txt</code> / <code>.md</code> syllabus documents.
          </p>
        </Card>

        {/* Metadata & Trigger */}
        <Card className="p-5 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[var(--text)]">2. Subject Metadata</h3>
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Subject Name (auto-detected if blank)
              </label>
              <Input
                className="mt-1"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Machine Learning"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Course Code
                </label>
                <Input
                  className="mt-1 font-mono-num"
                  value={subjectCode}
                  onChange={(e) => setSubjectCode(e.target.value)}
                  placeholder="CS401"
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Credits
                </label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  className="mt-1 font-mono-num"
                  value={credits}
                  onChange={(e) => setCredits(Math.max(1, Number(e.target.value) || 4))}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Roadmap Weeks
                </label>
                <Input
                  type="number"
                  min={1}
                  max={16}
                  className="mt-1 font-mono-num"
                  value={weeksAvailable}
                  onChange={(e) => setWeeksAvailable(Math.max(1, Number(e.target.value) || 6))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Exam Date
                </label>
                <Input
                  type="date"
                  className="mt-1"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 pt-2 border-t border-[var(--border)]">
            <Switch
              label="Auto-add subjects immediately"
              description="Automatically add parsed subjects from uploaded PDF(s) directly to your dashboard"
              checked={autoAdd}
              onChange={setAutoAdd}
            />

            {autoAddedSummary.length > 0 && (
              <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)] p-3 text-xs space-y-1.5">
                <div className="flex items-center gap-1.5 font-semibold text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Auto-added {autoAddedSummary.length} subject{autoAddedSummary.length === 1 ? '' : 's'} to your dashboard:
                </div>
                <ul className="list-disc pl-5 text-[var(--text)] space-y-0.5">
                  {autoAddedSummary.map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
                <Button variant="soft" size="sm" onClick={onSaved} className="mt-1">
                  View on Dashboard
                </Button>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => void handleAnalyze()}
              disabled={analyzing || rawText.trim().length < 15}
            >
              {analyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Analyzing Syllabus & Curating Resources…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Analyze & Build Roadmap
                </>
              )}
            </Button>
          </div>
        </Card>
      </div>

      {/* Analysis Preview */}
      {result && (
        <div className="space-y-4 animate-fade-in-up">
          {result.usedFallback && result.fallbackReason && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-4 py-3 text-xs text-[var(--warning)]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                <strong>Fallback used:</strong> {result.fallbackReason}
              </span>
            </div>
          )}

          <Card className="p-5 border-[var(--accent)]/40">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="accent">{result.providerUsed}</Badge>
                  <Badge tone="success">
                    <CheckCircle2 className="h-3 w-3" />
                    Ready to track
                  </Badge>
                </div>
                <h3 className="text-lg font-bold text-[var(--text)] mt-1">
                  {subjectCode || result.subjectCode} — {subjectName || result.subjectName}
                </h3>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)]">{result.summary}</p>
              </div>
              <div className="flex items-center gap-2">
                <Button variant="secondary" onClick={() => setResult(null)}>
                  Discard
                </Button>
                <Button variant="primary" size="lg" onClick={handleSaveSubject}>
                  <CheckCircle2 className="h-4 w-4" />
                  Add Subject to Dashboard
                </Button>
              </div>
            </div>

            {/* Stats */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Units Extracted', val: result.units.length },
                { label: 'Topics to Track', val: totalExtractedTopics },
                { label: 'Est. Study Hours', val: formatHours(totalExtractedHours) },
                { label: 'Roadmap Weeks', val: result.roadmap.length },
              ].map((stat) => (
                <div key={stat.label} className="rounded-xl bg-[var(--bg-subtle)] px-3.5 py-2.5">
                  <div className="text-[11px] text-[var(--text-muted)]">{stat.label}</div>
                  <div className="font-mono-num text-lg font-bold text-[var(--text)]">
                    {stat.val}
                  </div>
                </div>
              ))}
            </div>

            {/* Key Takeaways */}
            {result.keyTakeaways.length > 0 && (
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-3.5">
                <div className="text-xs font-semibold text-[var(--text)] mb-1.5">
                  AI Study Strategy & Key Takeaways
                </div>
                <ul className="space-y-1 text-xs text-[var(--text-secondary)] list-disc pl-4">
                  {result.keyTakeaways.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Preview units & roadmap */}
            <div className="mt-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Units */}
              <div className="lg:col-span-7 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Extracted Units & Curated Resources
                </h4>
                {result.units.map((unit) => (
                  <div
                    key={unit.id}
                    className="rounded-xl border border-[var(--border)] p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-semibold text-sm text-[var(--text)]">
                        {unit.code}: {unit.title}
                      </div>
                      {unit.weightage !== undefined && (
                        <Badge tone="neutral">{unit.weightage}% weight</Badge>
                      )}
                    </div>
                    <div className="space-y-2">
                      {unit.topics.map((topic) => (
                        <div
                          key={topic.id}
                          className="rounded-lg bg-[var(--bg-subtle)]/60 px-3 py-2 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[var(--text)]">{topic.title}</span>
                            <div className="flex items-center gap-1.5">
                              {topic.subtopics && topic.subtopics.length > 0 && (
                                <Badge tone="neutral" className="py-0 px-1.5 text-[10px]">
                                  {topic.subtopics.length} sub-topics
                                </Badge>
                              )}
                              {topic.targetWeek && (
                                <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                                  Wk {topic.targetWeek}
                                </span>
                              )}
                              <Badge
                                tone={
                                  topic.priority === 'high'
                                    ? 'danger'
                                    : topic.priority === 'medium'
                                      ? 'warning'
                                      : 'neutral'
                                }
                                className="py-0 px-1.5 text-[10px]"
                              >
                                {topic.priority}
                              </Badge>
                              <span className="font-mono-num text-[var(--text-muted)]">
                                {formatHours(topic.estimatedHours)}
                              </span>
                            </div>
                          </div>
                          {topic.subtopics && topic.subtopics.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {topic.subtopics.map((st) => (
                                <span
                                  key={st.id}
                                  className="rounded border border-[var(--border)] bg-[var(--surface)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                                >
                                  {st.title}
                                </span>
                              ))}
                            </div>
                          )}
                          {topic.resources.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1.5">
                              {topic.resources.slice(0, 2).map((res) => (
                                <a
                                  key={res.id}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--accent)] hover:underline"
                                >
                                  <BookMarked className="h-2.5 w-2.5" />
                                  {res.provider}: {res.title.slice(0, 28)}
                                  <ExternalLink className="h-2.5 w-2.5 opacity-60" />
                                </a>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>

              {/* Phased Roadmap */}
              <div className="lg:col-span-5 space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Generated Weekly Roadmap
                </h4>
                <div className="space-y-2.5">
                  {result.roadmap.map((ms) => (
                    <div
                      key={ms.week}
                      className="rounded-xl border border-[var(--border)] p-3.5 relative"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)]">
                          <Calendar className="h-3.5 w-3.5" />
                          Week {ms.week}: {ms.title}
                        </span>
                        <span className="font-mono-num text-[11px] text-[var(--text-muted)]">
                          {formatHours(ms.estimatedHours)}
                        </span>
                      </div>
                      <div className="mt-1 text-xs font-medium text-[var(--text)]">{ms.focus}</div>
                      <p className="mt-1 text-[11px] text-[var(--text-muted)]">{ms.goal}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
