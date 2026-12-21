import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw, Search } from 'lucide-react';
import type { LLMProviderId, ModelInfo } from '@/types/academic';
import { fetchLiveModels, PROVIDER_CATALOG } from '@/lib/llm-client';
import { Badge, Button, Input, Select } from '@/components/ui/Primitives';

/**
 * Reusable live model selector that automatically fetches available models
 * from the active provider API (no hardcoded model lists!).
 */
export function ModelPicker({
  provider,
  apiKey,
  baseUrl,
  value,
  onChange,
  hasServerEnvKey = false,
  compact = false,
}: {
  provider: LLMProviderId;
  apiKey?: string;
  baseUrl?: string;
  value: string;
  onChange: (modelId: string) => void;
  hasServerEnvKey?: boolean;
  compact?: boolean;
}) {
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filterText, setFilterText] = useState('');
  const [hasFetched, setHasFetched] = useState(false);

  const meta = PROVIDER_CATALOG.find((p) => p.id === provider);
  const canAutoFetch =
    provider === 'local' ||
    Boolean(meta?.canListWithoutKey) ||
    Boolean(apiKey?.trim()) ||
    hasServerEnvKey;

  const loadModels = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await fetchLiveModels({ provider, apiKey, baseUrl });
    setHasFetched(true);
    setLoading(false);

    if (!res.ok) {
      setModels([]);
      setError(res.error || 'Unable to fetch live models.');
      return;
    }

    setModels(res.models);
    if (res.models.length > 0 && !res.models.some((m) => m.id === value)) {
      onChange(res.models[0].id);
    }
  }, [provider, apiKey, baseUrl, value, onChange]);

  // Auto-fetch models whenever provider / apiKey / baseUrl changes (debounced for typing)
  useEffect(() => {
    setFilterText('');
    setError(null);
    setModels([]);
    setHasFetched(false);

    if (!canAutoFetch) {
      return;
    }

    const delay = apiKey?.trim() || (provider === 'ollama' && baseUrl?.trim()) ? 500 : 80;
    const timer = window.setTimeout(() => {
      void loadModels();
    }, delay);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [provider, apiKey, baseUrl, hasServerEnvKey]);

  const filteredModels = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) => m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
    );
  }, [models, filterText]);

  const selectedModelObj = models.find((m) => m.id === value);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-medium text-[var(--text-secondary)]">
          Model
          {models.length > 0 && (
            <span className="ml-1.5 font-mono-num text-[11px] text-[var(--success)]">
              ({models.length} live)
            </span>
          )}
        </label>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="px-2 py-1 text-[11px]"
          disabled={loading}
          onClick={() => void loadModels()}
        >
          {loading ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <RefreshCw className="h-3 w-3" />
          )}
          Refresh Models
        </Button>
      </div>

      {/* Show search filter when provider returns many live models */}
      {!compact && models.length > 12 && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3 w-3 text-[var(--text-muted)]" />
          <input
            type="search"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder={`Filter ${models.length} fetched models…`}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface)] pl-7 pr-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
          Fetching live models from {meta?.name ?? provider}…
        </div>
      ) : models.length > 0 ? (
        <div className="space-y-1.5">
          <Select
            className="text-xs font-mono-num"
            value={filteredModels.some((m) => m.id === value) ? value : filteredModels[0]?.id ?? ''}
            onChange={(e) => onChange(e.target.value)}
          >
            {filteredModels.map((m) => (
              <option key={m.id} value={m.id}>
                {m.isFree ? '[FREE] ' : ''}
                {m.id}
                {m.contextLength ? ` (${Math.round(m.contextLength / 1000)}k ctx)` : ''}
              </option>
            ))}
          </Select>

          {selectedModelObj && !compact && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span className="font-medium text-[var(--text-secondary)]">
                {selectedModelObj.name}
              </span>
              {selectedModelObj.isFree && (
                <Badge tone="success" className="text-[10px] py-0 px-1.5">
                  Free
                </Badge>
              )}
              {selectedModelObj.contextLength && (
                <Badge tone="neutral" className="text-[10px] py-0 px-1.5 font-mono-num">
                  {Math.round(selectedModelObj.contextLength / 1000)}k context
                </Badge>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2">
          {error ? (
            <div className="flex items-start gap-2 rounded-lg border border-[var(--warning)]/40 bg-[var(--warning-soft)] px-3 py-2 text-xs text-[var(--warning)]">
              <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : !canAutoFetch && !hasFetched ? (
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs text-[var(--text-muted)]">
              Enter your {meta?.name} API key (or set <code>{meta?.envVar}</code> in <code>.env</code>) to automatically load available models.
            </div>
          ) : null}

          <Input
            className="text-xs font-mono-num"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Or enter a model ID manually once connected"
          />
        </div>
      )}
    </div>
  );
}
