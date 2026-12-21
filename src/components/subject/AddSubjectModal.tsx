import { useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  Plus,
  Sparkles,
} from 'lucide-react';
import { useAcademicStore, type NewSubjectDraft } from '@/hooks/useAcademicStore';
import { importSyllabusFiles } from '@/lib/llm-client';
import { analyzeSyllabusLocally } from '@/lib/analyzer-local';
import { Button, Input, Modal, Textarea } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

export function AddSubjectModal({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded?: (count: number) => void;
}) {
  const { state, addSubject, addSubjectsBatch } = useAcademicStore();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [tab, setTab] = useState<'pdf' | 'manual'>('pdf');
  const [dragging, setDragging] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [statusText, setStatusText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [addedNames, setAddedNames] = useState<string[]>([]);

  // Manual fields
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [credits, setCredits] = useState(4);
  const [examDate, setExamDate] = useState('');
  const [quickTopics, setQuickTopics] = useState('');

  const resetLocal = () => {
    setError(null);
    setStatusText('');
    setAddedNames([]);
    setName('');
    setCode('');
    setCredits(4);
    setExamDate('');
    setQuickTopics('');
  };

  const handleClose = () => {
    if (processing) return;
    resetLocal();
    onClose();
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList).filter((f) =>
      /\.(pdf|txt|md)$/i.test(f.name)
    );
    if (files.length === 0) {
      setError('Please drop or select PDF, TXT, or MD syllabus files.');
      return;
    }

    setProcessing(true);
    setError(null);
    setAddedNames([]);

    const { results, errors } = await importSyllabusFiles({
      files,
      llmConfig: state.llmConfig,
      weeksAvailable: 6,
      hoursPerWeek: state.dashboardConfig.dailyStudyHours * 2,
      onProgress: (msg) => setStatusText(msg),
    });

    if (results.length > 0) {
      const drafts: NewSubjectDraft[] = results.map((r) => ({
        name: r.subjectName,
        code: r.subjectCode,
        credits: r.credits,
        targetReadiness: state.dashboardConfig.readinessThreshold,
        rawSyllabus: r.rawText,
        units: r.units,
        roadmap: r.roadmap,
        analyzedBy: r.providerUsed,
      }));
      addSubjectsBatch(drafts);
      setAddedNames(drafts.map((d) => `${d.code} — ${d.name}`));
      onAdded?.(drafts.length);
    }

    if (errors.length > 0) {
      setError(errors.map((e) => `${e.fileName}: ${e.error}`).join(' | '));
    }

    setStatusText('');
    setProcessing(false);
  };

  const handleManualAdd = () => {
    if (!name.trim()) {
      setError('Please enter a subject name.');
      return;
    }
    setError(null);

    if (quickTopics.trim().length >= 5) {
      const parsed = analyzeSyllabusLocally({
        rawText: quickTopics,
        subjectName: name.trim(),
        subjectCode: code.trim() || undefined,
        credits: Math.max(1, credits || 3),
        weeksAvailable: 6,
        hoursPerWeek: state.dashboardConfig.dailyStudyHours * 2,
      });
      addSubject({
        name: name.trim(),
        code: code.trim() || parsed.subjectCode,
        credits: Math.max(1, credits || 3),
        examDate: examDate || undefined,
        targetReadiness: state.dashboardConfig.readinessThreshold,
        rawSyllabus: quickTopics,
        units: parsed.units,
        roadmap: parsed.roadmap,
        analyzedBy: 'manual+smart-parser',
      });
    } else {
      const autoCode =
        code.trim() ||
        name
          .trim()
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 3)
          .map((w) => w[0].toUpperCase())
          .join('') + '-101';
      addSubject({
        name: name.trim(),
        code: autoCode,
        credits: Math.max(1, credits || 3),
        examDate: examDate || undefined,
        targetReadiness: state.dashboardConfig.readinessThreshold,
        units: [],
        roadmap: [],
      });
    }

    onAdded?.(1);
    resetLocal();
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      title="Add Subject"
      subtitle="Upload syllabus PDF(s) to auto-extract & add subjects automatically, or add manually."
      maxWidth="max-w-xl"
    >
      <div className="space-y-4">
        {/* Tabs */}
        <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
          <button
            type="button"
            onClick={() => {
              setTab('pdf');
              setError(null);
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold cursor-pointer transition-colors',
              tab === 'pdf'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Auto-Add via Syllabus PDF
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('manual');
              setError(null);
            }}
            className={cn(
              'flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold cursor-pointer transition-colors',
              tab === 'manual'
                ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
            )}
          >
            <Plus className="h-3.5 w-3.5" />
            Add Manually
          </button>
        </div>

        {/* PDF Tab */}
        {tab === 'pdf' ? (
          <div className="space-y-4">
            <input
              ref={fileRef}
              type="file"
              multiple
              accept=".pdf,.txt,.md,application/pdf,text/plain"
              className="hidden"
              onChange={(e) => {
                if (e.target.files?.length) void handleFiles(e.target.files);
                e.target.value = '';
              }}
            />

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                if (e.dataTransfer.files?.length) void handleFiles(e.dataTransfer.files);
              }}
              onClick={() => !processing && fileRef.current?.click()}
              className={cn(
                'rounded-2xl border-2 border-dashed p-8 text-center transition-all cursor-pointer',
                dragging
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-subtle)]/40 hover:border-[var(--accent)]'
              )}
            >
              {processing ? (
                <div className="space-y-2">
                  <Loader2 className="mx-auto h-8 w-8 animate-spin text-[var(--accent)]" />
                  <div className="text-sm font-semibold text-[var(--text)]">
                    {statusText || 'Extracting & adding subjects…'}
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Analyzing units, building roadmaps, and pairing world-class resources.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                    <FileUp className="h-6 w-6" />
                  </div>
                  <div className="text-sm font-semibold text-[var(--text)]">
                    Drop Syllabus PDF(s) here or click to browse
                  </div>
                  <p className="text-xs text-[var(--text-muted)]">
                    Supports single PDFs, multiple subject PDFs at once, or a combined semester syllabus handbook PDF. Subjects are added automatically.
                  </p>
                </div>
              )}
            </div>

            {addedNames.length > 0 && (
              <div className="rounded-xl border border-[var(--success)]/30 bg-[var(--success-soft)] p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--success)]">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  Automatically added {addedNames.length} subject{addedNames.length === 1 ? '' : 's'}:
                </div>
                <ul className="text-xs text-[var(--text)] list-disc pl-5 space-y-0.5">
                  {addedNames.map((n, i) => (
                    <li key={i}>{n}</li>
                  ))}
                </ul>
                <div className="pt-1 flex justify-end">
                  <Button variant="primary" size="sm" onClick={handleClose}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* Manual Tab */
          <div className="space-y-3.5">
            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">Subject Name *</label>
              <Input
                className="mt-1"
                placeholder="e.g. Operating Systems"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">Course Code</label>
                <Input
                  className="mt-1 font-mono-num"
                  placeholder="CS302"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">Credits</label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  className="mt-1 font-mono-num"
                  value={credits}
                  onChange={(e) => setCredits(Math.max(1, Number(e.target.value) || 3))}
                />
              </div>
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">Exam Date</label>
                <Input
                  type="date"
                  className="mt-1"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Optional Syllabus / Topics (auto-parsed into units &amp; roadmap)
              </label>
              <Textarea
                rows={4}
                className="mt-1 text-xs"
                placeholder="Leave blank to add an empty subject, or paste Unit 1 / Unit 2 / bullet topics…"
                value={quickTopics}
                onChange={(e) => setQuickTopics(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button variant="secondary" onClick={handleClose}>
                Cancel
              </Button>
              <Button variant="primary" onClick={handleManualAdd}>
                <Plus className="h-4 w-4" />
                Add Subject
              </Button>
            </div>
          </div>
        )}

        {error && (
          <div className="flex items-start gap-2 rounded-lg border border-[var(--danger)]/30 bg-[var(--danger-soft)] p-3 text-xs text-[var(--danger)]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    </Modal>
  );
}
