import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  KeyRound,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  User,
  XCircle,
} from 'lucide-react';
import type { LLMProviderId } from '@/types/academic';
import { useAcademicStore } from '@/hooks/useAcademicStore';
import {
  fetchServerHealth,
  PROVIDER_CATALOG,
  testLlmConnection,
  type ServerHealthInfo,
} from '@/lib/llm-client';
import { serializeStateForExport, validateImportedState } from '@/lib/storage';
import { ModelPicker } from '@/components/llm/ModelPicker';
import { Badge, Button, Card, Input } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

export function SettingsView() {
  const { state, updateLlmConfig, dispatch } = useAcademicStore();
  const fileRef = useRef<HTMLInputElement | null>(null);

  const [health, setHealth] = useState<ServerHealthInfo | null>(null);
  const [dbInfo, setDbInfo] = useState<{
    dbPath: string;
    sizeBytes: number;
    counts: { subjects: number; units: number; topics: number; resources: number; studyLogs: number };
    lastUpdatedAt: string | null;
  } | null>(null);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message: string; latencyMs?: number } | null>(null);
  const [dataMessage, setDataMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const loadDbInfo = () => {
    void fetch('/api/db-info')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok && d.info) setDbInfo(d.info);
      })
      .catch(() => {});
  };

  useEffect(() => {
    void fetchServerHealth().then((info) => {
      if (info) setHealth(info);
    });
    loadDbInfo();
  }, []);

  const selectedMeta =
    PROVIDER_CATALOG.find((p) => p.id === state.llmConfig.provider) ?? PROVIDER_CATALOG[0];

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const res = await testLlmConnection(state.llmConfig);
    setTestResult(res);
    setTesting(false);
  };

  const handleExport = () => {
    const json = serializeStateForExport(state, true);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `syllabflow-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDataMessage({ tone: 'success', text: 'Backup exported (API keys stripped for safety).' });
  };

  const handleImport = async (file: File) => {
    const raw = await file.text();
    const res = validateImportedState(raw);
    if (!res.ok) {
      setDataMessage({ tone: 'error', text: res.error });
      return;
    }
    dispatch({ type: 'REPLACE_STATE', payload: res.state });
    setDataMessage({
      tone: 'success',
      text: `Imported ${res.state.subjects.length} subjects successfully.`,
    });
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto animate-fade-in-up">
      {/* Academic Profile */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <User className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text)]">Academic Profile</h2>
          </div>
          <Button
            variant="soft"
            size="sm"
            onClick={() => dispatch({ type: 'REOPEN_ONBOARDING' })}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Rerun Onboarding Wizard
          </Button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Your Name</label>
            <Input
              className="mt-1"
              value={state.profile.name}
              placeholder="e.g. Ayush Sharma"
              onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', payload: { name: e.target.value } })}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Institution / University</label>
            <Input
              className="mt-1"
              value={state.profile.institution}
              placeholder="e.g. Chandigarh University"
              onChange={(e) =>
                dispatch({ type: 'UPDATE_PROFILE', payload: { institution: e.target.value } })
              }
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Degree / Program</label>
            <Input
              className="mt-1"
              value={state.profile.program}
              placeholder="e.g. B.Tech Computer Science"
              onChange={(e) => dispatch({ type: 'UPDATE_PROFILE', payload: { program: e.target.value } })}
            />
          </div>
          <div>
            <label className="text-xs font-medium text-[var(--text-secondary)]">Academic Year / Term</label>
            <Input
              className="mt-1"
              value={state.profile.academicYear}
              placeholder="e.g. 3rd Year · 2026–27"
              onChange={(e) =>
                dispatch({ type: 'UPDATE_PROFILE', payload: { academicYear: e.target.value } })
              }
            />
          </div>
        </div>
      </Card>

      {/* LLM Provider Selector */}
      <Card className="p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <KeyRound className="h-4.5 w-4.5 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">
                LLM Provider Configuration
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Power syllabus analysis, roadmap generation, and resource curation with any LLM — or run offline with the built-in Smart Local Analyzer.
            </p>
          </div>
          <Badge tone="accent">Active: {selectedMeta.name}</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {PROVIDER_CATALOG.map((p) => {
            const active = state.llmConfig.provider === p.id;
            const envReady = health?.envKeys?.[p.id];
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  updateLlmConfig({
                    provider: p.id as LLMProviderId,
                    model: p.id === 'local' ? 'smart-analyzer-v1' : '',
                  });
                  setTestResult(null);
                }}
                className={cn(
                  'rounded-xl border p-3.5 text-left transition-all cursor-pointer',
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]/70 ring-1 ring-[var(--accent)]/30'
                    : 'border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--bg-subtle)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-[var(--text)]">{p.name}</span>
                  {envReady && p.needsKey && (
                    <Badge tone="success" className="text-[10px] px-1.5 py-0">
                      .env
                    </Badge>
                  )}
                </div>
                <div className="mt-1">
                  <Badge tone={active ? 'accent' : 'neutral'} className="text-[10px]">
                    {p.badge}
                  </Badge>
                </div>
                <p className="mt-2 text-[11px] text-[var(--text-muted)] leading-snug">
                  {p.description}
                </p>
              </button>
            );
          })}
        </div>

        {/* Provider Details */}
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/40 p-4 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <ModelPicker
              provider={state.llmConfig.provider}
              apiKey={state.llmConfig.apiKey}
              baseUrl={state.llmConfig.baseUrl}
              value={state.llmConfig.model}
              onChange={(model) => updateLlmConfig({ model })}
              hasServerEnvKey={Boolean(health?.envKeys?.[selectedMeta.id])}
            />

            {selectedMeta.needsKey && (
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  API Key (optional if set in server <code>.env</code>)
                </label>
                <Input
                  type="password"
                  className="mt-1 font-mono-num text-xs"
                  value={state.llmConfig.apiKey || ''}
                  onChange={(e) => updateLlmConfig({ apiKey: e.target.value })}
                  placeholder={
                    health?.envKeys?.[selectedMeta.id]
                      ? `Using ${selectedMeta.envVar} from server .env`
                      : `Paste your ${selectedMeta.name} API key`
                  }
                />
                <p className="mt-1.5 flex items-center gap-1 text-[11px] text-[var(--text-muted)]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
                  Stored only in your browser & proxied through localhost <code>/api/models</code> &amp; <code>/api/analyze</code>.
                </p>
              </div>
            )}

            {selectedMeta.id === 'ollama' && (
              <div>
                <label className="text-xs font-medium text-[var(--text-secondary)]">
                  Ollama Base URL
                </label>
                <Input
                  className="mt-1 font-mono-num text-xs"
                  value={state.llmConfig.baseUrl || health?.ollamaBaseUrl || 'http://localhost:11434'}
                  onChange={(e) => updateLlmConfig({ baseUrl: e.target.value })}
                />
                <p className="mt-1.5 text-[11px] text-[var(--text-muted)]">
                  Models are fetched live from <code>/api/tags</code> on your Ollama server.
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border)]">
            <div className="flex items-center gap-3">
              <label className="text-xs font-medium text-[var(--text-secondary)]">
                Temperature:{' '}
                <span className="font-mono-num font-semibold text-[var(--text)]">
                  {state.llmConfig.temperature}
                </span>
              </label>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={state.llmConfig.temperature}
                onChange={(e) => updateLlmConfig({ temperature: Number(e.target.value) })}
                className="w-28 accent-[var(--accent)] cursor-pointer"
              />
            </div>

            <Button variant="primary" size="sm" onClick={() => void handleTest()} disabled={testing}>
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
      </Card>

      {/* Data Backup & Reset */}
      <Card className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Database className="h-4.5 w-4.5 text-[var(--accent)]" />
            <h2 className="text-base font-semibold text-[var(--text)]">
              SQLite Database, Backup &amp; Reset
            </h2>
          </div>
          <Button variant="ghost" size="sm" onClick={loadDbInfo}>
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Stats
          </Button>
        </div>
        <p className="text-xs text-[var(--text-muted)]">
          All subjects, units, topics, resources, notes, study logs, and settings are permanently stored in a local relational <strong>SQLite</strong> database (<code>data/syllabflow.db</code>) using WAL mode.
        </p>

        {dbInfo && (
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-[var(--text-secondary)]">
              <span className="truncate">{dbInfo.dbPath}</span>
              <Badge tone="success">{(dbInfo.sizeBytes / 1024).toFixed(1)} KB</Badge>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              {[
                { label: 'Subjects', value: dbInfo.counts.subjects },
                { label: 'Units', value: dbInfo.counts.units },
                { label: 'Topics', value: dbInfo.counts.topics },
                { label: 'Resources', value: dbInfo.counts.resources },
                { label: 'Study Logs', value: dbInfo.counts.studyLogs },
              ].map((stat) => (
                <div key={stat.label} className="rounded-lg bg-[var(--surface)] border border-[var(--border)] py-2 px-2">
                  <div className="font-mono-num text-sm font-bold text-[var(--text)]">{stat.value}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{stat.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2.5">
          <Button variant="secondary" size="sm" onClick={handleExport}>
            <Download className="h-3.5 w-3.5" />
            Export JSON Backup
          </Button>

          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
          <Button variant="secondary" size="sm" onClick={() => fileRef.current?.click()}>
            <Upload className="h-3.5 w-3.5" />
            Import Backup
          </Button>

          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (window.confirm('Clear all subjects and study logs? This cannot be undone unless you exported a backup.')) {
                dispatch({ type: 'CLEAR_ALL' });
                setDataMessage({ tone: 'success', text: 'Workspace cleared.' });
              }
            }}
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear All Subjects
          </Button>
        </div>

        {dataMessage && (
          <div
            className={cn(
              'rounded-lg px-3 py-2 text-xs',
              dataMessage.tone === 'success'
                ? 'bg-[var(--success-soft)] text-[var(--success)]'
                : 'bg-[var(--danger-soft)] text-[var(--danger)]'
            )}
          >
            {dataMessage.text}
          </div>
        )}
      </Card>
    </div>
  );
}
