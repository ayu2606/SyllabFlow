import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Lightbulb,
  Loader2,
  RefreshCw,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  GeneratedNoteSet,
  NoteScope,
  NoteStyle,
  Subject,
} from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import { generateNotesWithLlm, PROVIDER_CATALOG } from '@/lib/llm-client';
import { downloadNotesAsMarkdown, downloadNotesAsPdf } from '@/lib/notes-pdf';
import { MarkdownView } from './MarkdownView';
import { useToast } from '@/components/ui/Toast';
import {
  Badge,
  Button,
  Card,
  Select,
  Switch,
  Textarea,
} from '@/components/ui/Primitives';
import { cn, formatDateShort } from '@/lib/utils';

const STYLE_OPTIONS: Array<{
  id: NoteStyle;
  title: string;
  desc: string;
}> = [
  {
    id: 'concise',
    title: 'Concise Notes',
    desc: 'Crisp definitions, key takeaways & worked examples',
  },
  {
    id: 'detailed',
    title: 'Detailed Study Guide',
    desc: 'In-depth explanations, step-by-step derivations & edge cases',
  },
  {
    id: 'cheatsheet',
    title: 'Exam Cheat Sheet',
    desc: 'Ultra-compact quick-recall points, syntax & comparisons',
  },
  {
    id: 'qa',
    title: 'Exam Q&A / Viva',
    desc: 'Important university questions paired with model answers',
  },
];

const ADDON_SUGGESTIONS = [
  'Include short Python / C++ code examples for every concept',
  'Add a comparison table for closely related concepts',
  'Keep definitions 1–2 lines, exam-ready and easy to memorize',
  'Highlight time/space complexity and common exam traps',
];

export function NoteMakerView({
  subjects,
  initialSubjectId,
  onOpenSettings,
}: {
  subjects: Subject[];
  initialSubjectId?: string | null;
  onOpenSettings: () => void;
}) {
  const { state, dispatch } = useAcademicStore();
  const { pushToast } = useToast();

  const [subjectId, setSubjectId] = useState<string>(
    initialSubjectId && subjects.some((s) => s.id === initialSubjectId)
      ? initialSubjectId
      : subjects[0]?.id || ''
  );

  useEffect(() => {
    if (initialSubjectId && subjects.some((s) => s.id === initialSubjectId)) {
      setSubjectId(initialSubjectId);
    } else if (!subjectId && subjects[0]?.id) {
      setSubjectId(subjects[0].id);
    }
  }, [initialSubjectId, subjects, subjectId]);

  const selectedSubject = useMemo(
    () => subjects.find((s) => s.id === subjectId) ?? null,
    [subjects, subjectId]
  );

  const [scope, setScope] = useState<NoteScope>('all_units');
  const [singleUnitId, setSingleUnitId] = useState<string>('');
  const [selectedUnitIds, setSelectedUnitIds] = useState<string[]>([]);
  const [style, setStyle] = useState<NoteStyle>('concise');
  const [includeDefinitions, setIncludeDefinitions] = useState(true);
  const [includeExamples, setIncludeExamples] = useState(true);
  const [includeExamTips, setIncludeExamTips] = useState(true);
  const [includePracticeQuestions, setIncludePracticeQuestions] = useState(false);

  // Optional Addon input & optional Improvement input
  const [addonInstructions, setAddonInstructions] = useState('');
  const [improvementFeedback, setImprovementFeedback] = useState('');

  const [generating, setGenerating] = useState(false);
  const [improving, setImproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeNote, setActiveNote] = useState<GeneratedNoteSet | null>(null);

  useEffect(() => {
    if (selectedSubject) {
      setSingleUnitId(selectedSubject.units[0]?.id || '');
      setSelectedUnitIds(selectedSubject.units.map((u) => u.id));
    }
  }, [selectedSubject?.id]);

  const savedNotes = state.generatedNotes || [];
  const activeEngineMeta = PROVIDER_CATALOG.find((p) => p.id === state.llmConfig.provider);

  const resolveUnitIds = (): string[] => {
    if (!selectedSubject) return [];
    if (scope === 'all_units') return selectedSubject.units.map((u) => u.id);
    if (scope === 'single_unit') return singleUnitId ? [singleUnitId] : [selectedSubject.units[0]?.id].filter(Boolean);
    return selectedUnitIds.length > 0 ? selectedUnitIds : selectedSubject.units.map((u) => u.id);
  };

  const handleGenerate = async (isImprovement = false) => {
    if (!selectedSubject) return;
    if (selectedSubject.units.length === 0) {
      setError('This subject has no syllabus units/topics yet. Add units or upload a syllabus PDF first.');
      return;
    }

    setError(null);
    if (isImprovement) {
      setImproving(true);
    } else {
      setGenerating(true);
    }

    try {
      const result = await generateNotesWithLlm({
        subject: selectedSubject,
        scope,
        unitIds: resolveUnitIds(),
        style,
        includeDefinitions,
        includeExamples,
        includeExamTips,
        includePracticeQuestions,
        addonInstructions: addonInstructions.trim() || undefined,
        improvementFeedback: isImprovement ? improvementFeedback.trim() || undefined : undefined,
        previousNotes: isImprovement ? activeNote ?? undefined : undefined,
        llmConfig: state.llmConfig,
      });

      setActiveNote(result);
      dispatch({ type: 'SAVE_GENERATED_NOTE', payload: result });
      if (isImprovement) setImprovementFeedback('');
      pushToast(
        isImprovement
          ? 'Notes improved & saved to SQLite'
          : 'Notes generated & ready for PDF download'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to generate notes.');
    } finally {
      setGenerating(false);
      setImproving(false);
    }
  };

  const handleDownloadPdf = (noteSet: GeneratedNoteSet) => {
    const filename = downloadNotesAsPdf(noteSet);
    pushToast(`Downloaded ${filename}`);
  };

  if (subjects.length === 0) {
    return (
      <Card className="p-8 text-center max-w-xl mx-auto space-y-3 animate-fade-in-up">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
          <FileText className="h-6 w-6" />
        </div>
        <h2 className="text-base font-semibold text-[var(--text)]">Add a Subject First</h2>
        <p className="text-xs text-[var(--text-muted)]">
          Upload a syllabus PDF or add a subject manually to generate unit-wise or complete subject PDF notes.
        </p>
      </Card>
    );
  }

  return (
    <div className="space-y-5 max-w-7xl mx-auto animate-fade-in-up">
      {/* Banner */}
      <Card className="p-5 flex flex-wrap items-center justify-between gap-4 bg-gradient-to-r from-[var(--accent-soft)]/70 via-[var(--surface)] to-[var(--surface)]">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2">
            <FileText className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text)]">
              AI Note Maker &amp; PDF Exporter
            </h2>
          </div>
          <p className="mt-1 text-xs sm:text-sm text-[var(--text-secondary)]">
            Generate structured, downloadable <strong>PDF study notes</strong> unit-wise or for an entire subject — with formal definitions, worked examples, and optional custom addon instructions.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Badge tone="accent">
            Engine: {activeEngineMeta?.name || state.llmConfig.provider}
            {state.llmConfig.model && state.llmConfig.provider !== 'local'
              ? ` (${state.llmConfig.model})`
              : ''}
          </Badge>
          <Button variant="ghost" size="sm" onClick={onOpenSettings}>
            Switch LLM
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* LEFT: Configuration Panel */}
        <div className="xl:col-span-5 space-y-4">
          <Card className="p-5 space-y-5">
            {/* Subject */}
            <div>
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                1. Choose Subject
              </label>
              <Select
                className="mt-1.5"
                value={subjectId}
                onChange={(e) => setSubjectId(e.target.value)}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name} ({s.units.length} units)
                  </option>
                ))}
              </Select>
            </div>

            {/* Scope: Unit-wise vs All Together */}
            {selectedSubject && (
              <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                  2. Coverage Scope (Unit-wise or Complete Subject)
                </label>
                <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-[var(--bg-subtle)] p-1">
                  {(
                    [
                      { id: 'all_units', label: 'All Units' },
                      { id: 'single_unit', label: 'Single Unit' },
                      { id: 'selected_units', label: 'Pick Units' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setScope(opt.id)}
                      className={cn(
                        'rounded-lg py-1.5 text-xs font-semibold cursor-pointer transition-colors',
                        scope === opt.id
                          ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {scope === 'single_unit' && (
                  <Select
                    className="text-xs"
                    value={singleUnitId}
                    onChange={(e) => setSingleUnitId(e.target.value)}
                  >
                    {selectedSubject.units.map((u, idx) => (
                      <option key={u.id} value={u.id}>
                        {u.code || `Unit ${idx + 1}`}: {u.title}
                      </option>
                    ))}
                  </Select>
                )}

                {scope === 'selected_units' && (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-2.5">
                    {selectedSubject.units.map((u, idx) => {
                      const checked = selectedUnitIds.includes(u.id);
                      return (
                        <label
                          key={u.id}
                          className="flex items-center gap-2 text-xs text-[var(--text)] cursor-pointer py-0.5"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              setSelectedUnitIds((prev) =>
                                e.target.checked
                                  ? [...prev, u.id]
                                  : prev.filter((id) => id !== u.id)
                              );
                            }}
                            className="accent-[var(--accent)]"
                          />
                          <span className="truncate">
                            <strong>{u.code || `Unit ${idx + 1}`}</strong>: {u.title}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Format / Style */}
            <div className="space-y-2.5 border-t border-[var(--border)] pt-4">
              <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
                3. Notes Format &amp; Style
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStyle(opt.id)}
                    className={cn(
                      'rounded-xl border p-2.5 text-left cursor-pointer transition-all',
                      style === opt.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                        : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                    )}
                  >
                    <div className="text-xs font-semibold text-[var(--text)]">{opt.title}</div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-muted)] leading-snug">
                      {opt.desc}
                    </div>
                  </button>
                ))}
              </div>

              <div className="pt-1 space-y-0.5">
                <Switch
                  label="Include Formal Definitions"
                  checked={includeDefinitions}
                  onChange={setIncludeDefinitions}
                />
                <Switch
                  label="Include Worked Examples / Code"
                  checked={includeExamples}
                  onChange={setIncludeExamples}
                />
                <Switch
                  label="Include Exam Tips & Pitfalls"
                  checked={includeExamTips}
                  onChange={setIncludeExamTips}
                />
                <Switch
                  label="Include Practice Questions"
                  checked={includePracticeQuestions}
                  onChange={setIncludePracticeQuestions}
                />
              </div>
            </div>

            {/* Optional Addon Box */}
            <div className="space-y-2 border-t border-[var(--border)] pt-4">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  4. Addon Instructions
                </label>
                <Badge tone="neutral" className="text-[10px]">
                  Optional
                </Badge>
              </div>
              <Textarea
                rows={3}
                className="text-xs"
                value={addonInstructions}
                onChange={(e) => setAddonInstructions(e.target.value)}
                placeholder="Optional: Tell the AI how your notes should look or what to emphasize (e.g. 'Use simple language, include Python code snippets, and add a comparison table for lists vs tuples')…"
              />
              <div className="flex flex-wrap gap-1.5">
                {ADDON_SUGGESTIONS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setAddonInstructions((prev) => (prev.trim() ? `${prev.trim()}; ${chip}` : chip))
                    }
                    className="rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)] hover:border-[var(--accent)] hover:text-[var(--accent)] cursor-pointer transition-colors"
                  >
                    + {chip}
                  </button>
                ))}
              </div>
            </div>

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
              disabled={generating || !selectedSubject}
              onClick={() => void handleGenerate(false)}
            >
              {generating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating Structured Notes…
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Notes &amp; Preview PDF
                </>
              )}
            </Button>
          </Card>

          {/* Saved Notes History */}
          {savedNotes.length > 0 && (
            <Card className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Saved Notes ({savedNotes.length})
                </h3>
              </div>
              <div className="space-y-2 max-h-64 overflow-y-auto">
                {savedNotes.map((ns) => (
                  <div
                    key={ns.id}
                    className={cn(
                      'flex items-center justify-between gap-2 rounded-xl border p-2.5 text-xs transition-colors',
                      activeNote?.id === ns.id
                        ? 'border-[var(--accent)] bg-[var(--accent-soft)]/50'
                        : 'border-[var(--border)] hover:bg-[var(--bg-subtle)]'
                    )}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveNote(ns)}
                      className="min-w-0 flex-1 text-left cursor-pointer"
                    >
                      <div className="font-semibold text-[var(--text)] truncate">{ns.title}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {ns.style} · {ns.units.length} unit(s) · {formatDateShort(ns.updatedAt)}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="p-1.5"
                        title="Download PDF"
                        onClick={() => handleDownloadPdf(ns)}
                      >
                        <Download className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="p-1.5 text-[var(--danger)]"
                        title="Delete saved note"
                        onClick={() => {
                          dispatch({ type: 'DELETE_GENERATED_NOTE', payload: { noteId: ns.id } });
                          if (activeNote?.id === ns.id) setActiveNote(null);
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT: Preview, Optional Improvement & PDF Download */}
        <div className="xl:col-span-7 space-y-4">
          {!activeNote ? (
            <Card className="p-10 text-center space-y-3">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--bg-subtle)] text-[var(--text-muted)]">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="text-base font-semibold text-[var(--text)]">
                Your Formatted Notes Preview Will Appear Here
              </h3>
              <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
                Pick a subject, choose whether to generate notes for a single unit or all units together, toggle definitions/examples, optionally add custom instructions, and click <strong>Generate Notes</strong>.
              </p>
            </Card>
          ) : (
            <div className="space-y-4">
              {activeNote.usedFallback && activeNote.fallbackReason && (
                <div className="flex items-start gap-2 rounded-xl border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-4 py-3 text-xs text-[var(--warning)]">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>
                    <strong>Fallback used:</strong> {activeNote.fallbackReason}
                  </span>
                </div>
              )}

              {/* Action Bar + Optional Improvement Input */}
              <Card className="p-4 space-y-3 border-[var(--accent)]/40">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone="accent">{activeNote.style}</Badge>
                      <Badge tone="neutral">{activeNote.providerUsed}</Badge>
                      <Badge tone="success">
                        <CheckCircle2 className="h-3 w-3" />
                        PDF Ready
                      </Badge>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-[var(--text)]">
                      {activeNote.title}
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        const file = downloadNotesAsMarkdown(activeNote);
                        pushToast(`Downloaded ${file}`);
                      }}
                    >
                      <FileText className="h-4 w-4" />
                      Download .md
                    </Button>
                    <Button
                      variant="primary"
                      size="lg"
                      onClick={() => handleDownloadPdf(activeNote)}
                    >
                      <Download className="h-4 w-4" />
                      Download PDF
                    </Button>
                  </div>
                </div>

                {/* Optional Addon Improvement Box */}
                <div className="border-t border-[var(--border)] pt-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                      <Wand2 className="h-3.5 w-3.5 text-[var(--accent)]" />
                      Addon: Improve or Adjust These Notes
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">Optional</span>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <Textarea
                      rows={2}
                      className="text-xs flex-1"
                      value={improvementFeedback}
                      onChange={(e) => setImprovementFeedback(e.target.value)}
                      placeholder="Optional: Tell how to improve these notes (e.g. 'Add 2 more examples on dictionaries, make Unit 1 shorter, or include time complexity')…"
                    />
                    <Button
                      variant="secondary"
                      size="sm"
                      className="sm:self-end shrink-0"
                      disabled={improving || !improvementFeedback.trim()}
                      onClick={() => void handleGenerate(true)}
                    >
                      {improving ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RefreshCw className="h-3.5 w-3.5" />
                      )}
                      Improve Notes
                    </Button>
                  </div>
                </div>
              </Card>

              {/* Structured Formatted Notes Preview */}
              <Card className="p-5 sm:p-6 space-y-6">
                {activeNote.addonInstructions && (
                  <div className="rounded-xl bg-[var(--accent-soft)]/70 border border-[var(--accent)]/25 px-4 py-2.5 text-xs text-[var(--accent-text)]">
                    <strong>Custom Addon Applied:</strong> {activeNote.addonInstructions}
                  </div>
                )}

                {activeNote.markdown?.trim() ? (
                  <MarkdownView content={activeNote.markdown} />
                ) : (
                activeNote.units.map((unit) => (
                  <div key={`${unit.unitCode}-${unit.unitTitle}`} className="space-y-4">
                    <div className="rounded-xl bg-[var(--bg-subtle)] px-4 py-2.5 border-l-4 border-[var(--accent)]">
                      <h4 className="text-sm sm:text-base font-bold text-[var(--text)]">
                        {unit.unitCode}: {unit.unitTitle}
                      </h4>
                      {unit.overview && (
                        <p className="mt-0.5 text-xs text-[var(--text-muted)]">{unit.overview}</p>
                      )}
                    </div>

                    <div className="space-y-5 pl-1">
                      {unit.topics.map((topic, tIdx) => (
                        <div
                          key={`${topic.topicTitle}-${tIdx}`}
                          className="space-y-3 border-b border-[var(--border)] pb-5 last:border-b-0 last:pb-0"
                        >
                          <div>
                            <h5 className="text-sm font-bold text-[var(--accent)]">
                              {topic.topicTitle}
                            </h5>
                            {topic.subtopicsCovered.length > 0 && (
                              <div className="mt-1 flex flex-wrap gap-1">
                                {topic.subtopicsCovered.map((st) => (
                                  <span
                                    key={st}
                                    className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]"
                                  >
                                    {st}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>

                          <p className="text-xs sm:text-sm text-[var(--text)] leading-relaxed">
                            {topic.summary}
                          </p>

                          {/* Dedicated Sub-Topic-Wise Notes */}
                          {topic.subtopicNotes && topic.subtopicNotes.length > 0 && (
                            <div className="space-y-3 pt-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Sub-Topic Breakdown ({topic.subtopicNotes.length} covered)
                              </div>
                              <div className="space-y-3">
                                {topic.subtopicNotes.map((sn, si) => (
                                  <div
                                    key={`${sn.subtopicTitle}-${si}`}
                                    className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/35 p-3.5 space-y-2"
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-[var(--accent)] px-1.5 font-mono-num text-[10px] font-bold text-white">
                                        {si + 1}
                                      </span>
                                      <h6 className="text-xs sm:text-sm font-bold text-[var(--text)]">
                                        {sn.subtopicTitle}
                                      </h6>
                                    </div>

                                    {sn.definition && (
                                      <div className="rounded-lg bg-[var(--accent-soft)]/50 border border-[var(--accent)]/20 px-3 py-2 text-xs text-[var(--text)]">
                                        <strong className="text-[var(--accent-text)]">Definition: </strong>
                                        {sn.definition}
                                      </div>
                                    )}

                                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                                      {sn.explanation}
                                    </p>

                                    {sn.keyPoints.length > 0 && (
                                      <ul className="list-disc pl-5 space-y-0.5 text-xs text-[var(--text-secondary)]">
                                        {sn.keyPoints.map((kp, kpi) => (
                                          <li key={kpi}>{kp}</li>
                                        ))}
                                      </ul>
                                    )}

                                    {sn.example && (
                                      <div className="rounded-lg border border-[var(--success)]/30 bg-[var(--success-soft)]/30 p-2.5 space-y-1.5">
                                        <div className="text-[11px] font-semibold text-[var(--success)]">
                                          Example: {sn.example.title}
                                        </div>
                                        <pre className="overflow-x-auto rounded border border-[var(--border)] bg-[var(--surface)] p-2.5 font-mono-num text-[11px] text-[var(--text)] leading-relaxed whitespace-pre-wrap">
                                          {sn.example.content}
                                        </pre>
                                        {sn.example.explanation && (
                                          <p className="text-[11px] text-[var(--text-muted)] italic">
                                            {sn.example.explanation}
                                          </p>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {/* Topic-level Definitions (shown when no per-subtopic breakdown exists) */}
                          {topic.definitions.length > 0 &&
                            (!topic.subtopicNotes || topic.subtopicNotes.length === 0) && (
                            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/45 p-3.5 space-y-1.5">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Definitions
                              </div>
                              <dl className="space-y-1.5 text-xs">
                                {topic.definitions.map((d, di) => (
                                  <div key={di}>
                                    <dt className="inline font-semibold text-[var(--text)]">
                                      {d.term}:{' '}
                                    </dt>
                                    <dd className="inline text-[var(--text-secondary)]">
                                      {d.definition}
                                    </dd>
                                  </div>
                                ))}
                              </dl>
                            </div>
                          )}

                          {/* Key Points */}
                          {topic.keyPoints.length > 0 && (
                            <div className="space-y-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Key Points
                              </div>
                              <ul className="list-disc pl-5 space-y-1 text-xs text-[var(--text-secondary)]">
                                {topic.keyPoints.map((kp, ki) => (
                                  <li key={ki}>{kp}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Examples */}
                          {topic.examples.length > 0 && (
                            <div className="space-y-2">
                              {topic.examples.map((ex, ei) => (
                                <div
                                  key={ei}
                                  className="rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)]/35 p-3.5 space-y-2"
                                >
                                  <div className="text-xs font-semibold text-[var(--success)]">
                                    Example: {ex.title}
                                  </div>
                                  <pre className="overflow-x-auto rounded-lg border border-[var(--border)] bg-[var(--surface)] p-3 font-mono-num text-[11px] text-[var(--text)] leading-relaxed whitespace-pre-wrap">
                                    {ex.content}
                                  </pre>
                                  {ex.explanation && (
                                    <p className="text-[11px] text-[var(--text-secondary)] italic">
                                      {ex.explanation}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}

                          {/* Exam Tips */}
                          {topic.examTips.length > 0 && (
                            <div className="rounded-xl border border-[var(--warning)]/30 bg-[var(--warning-soft)]/50 p-3 space-y-1">
                              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--warning)]">
                                <Lightbulb className="h-3.5 w-3.5" />
                                Exam Tips
                              </div>
                              <ul className="list-disc pl-5 space-y-0.5 text-xs text-[var(--text)]">
                                {topic.examTips.map((tip, ti) => (
                                  <li key={ti}>{tip}</li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {/* Practice Questions */}
                          {topic.practiceQuestions && topic.practiceQuestions.length > 0 && (
                            <div className="space-y-1">
                              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                                Practice Questions
                              </div>
                              <ol className="list-decimal pl-5 space-y-1 text-xs text-[var(--text-secondary)]">
                                {topic.practiceQuestions.map((pq, qi) => (
                                  <li key={qi}>{pq}</li>
                                ))}
                              </ol>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                ))
                )}
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
