import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  FileText,
  LayoutDashboard,
  Map,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import type { ActiveRoute, Subject, SubjectProgressMetrics } from '@/types/academic';
import { Badge } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

interface PaletteItem {
  id: string;
  group: string;
  label: string;
  subtitle?: string;
  badge?: string;
  color?: string;
  icon: React.ComponentType<{ className?: string }>;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  subjects,
  metricsMap,
  onNavigate,
  onOpenSubject,
  onOpenAddSubject,
  onOpenConfig,
}: {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  metricsMap: Record<string, SubjectProgressMetrics>;
  onNavigate: (route: ActiveRoute) => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenAddSubject: () => void;
  onOpenConfig: () => void;
}) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIdx(0);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const items = useMemo<PaletteItem[]>(() => {
    const q = query.trim().toLowerCase();
    const list: PaletteItem[] = [
      {
        id: 'act-add',
        group: 'Quick Actions',
        label: 'Add Subject (PDF or Manual)',
        subtitle: 'Auto-extract from syllabus PDF or create manually',
        icon: Plus,
        run: () => {
          onClose();
          onOpenAddSubject();
        },
      },
      {
        id: 'act-config',
        group: 'Quick Actions',
        label: 'Configure Dashboard',
        subtitle: 'Customize widgets, theme, accent, sorting, and progress mode',
        icon: SlidersHorizontal,
        run: () => {
          onClose();
          onOpenConfig();
        },
      },
      {
        id: 'nav-dash',
        group: 'Pages',
        label: 'Dashboard',
        icon: LayoutDashboard,
        run: () => {
          onNavigate('dashboard');
          onClose();
        },
      },
      {
        id: 'nav-sub',
        group: 'Pages',
        label: 'Subjects',
        icon: BookOpen,
        run: () => {
          onNavigate('subjects');
          onClose();
        },
      },
      {
        id: 'nav-ana',
        group: 'Pages',
        label: 'AI Syllabus Analyzer',
        icon: Sparkles,
        run: () => {
          onNavigate('analyzer');
          onClose();
        },
      },
      {
        id: 'nav-notes',
        group: 'Pages',
        label: 'AI Note Maker (Download PDF)',
        icon: FileText,
        run: () => {
          onNavigate('notes');
          onClose();
        },
      },
      {
        id: 'nav-road',
        group: 'Pages',
        label: 'Study Roadmap',
        icon: Map,
        run: () => {
          onNavigate('roadmap');
          onClose();
        },
      },
      {
        id: 'nav-res',
        group: 'Pages',
        label: 'Resource Library (My Syllabus & General)',
        icon: BookMarked,
        run: () => {
          onNavigate('resources');
          onClose();
        },
      },
      {
        id: 'nav-set',
        group: 'Pages',
        label: 'LLM & Settings',
        icon: Settings,
        run: () => {
          onNavigate('settings');
          onClose();
        },
      },
    ];

    for (const s of subjects) {
      const m = metricsMap[s.id];
      list.push({
        id: `sub-${s.id}`,
        group: 'Subjects',
        label: `${s.code} — ${s.name}`,
        subtitle: m ? `${m.completedTopics}/${m.totalTopics - m.skippedTopics} topics · ${m.percentCompleted}% completed` : undefined,
        badge: m ? `${m.percentCompleted}%` : undefined,
        color: s.color,
        icon: BookOpen,
        run: () => {
          onOpenSubject(s.id);
          onClose();
        },
      });
    }

    if (q.length >= 2) {
      for (const s of subjects) {
        for (const u of s.units) {
          for (const t of u.topics) {
            const subHit = t.subtopics?.find((st) => st.title.toLowerCase().includes(q));
            if (t.title.toLowerCase().includes(q) || subHit) {
              list.push({
                id: `top-${s.id}-${t.id}`,
                group: 'Topics & Sub-Topics',
                label: subHit ? `${subHit.title} (${t.title})` : t.title,
                subtitle: `${s.code} · ${u.code || u.title}`,
                badge: t.status === 'completed' ? 'done' : 'left',
                color: s.color,
                icon: BookMarked,
                run: () => {
                  onOpenSubject(s.id);
                  onClose();
                },
              });
            }
          }
        }
      }
    }

    if (!q) return list;
    return list
      .filter(
        (it) =>
          it.label.toLowerCase().includes(q) ||
          (it.subtitle && it.subtitle.toLowerCase().includes(q)) ||
          it.group.toLowerCase().includes(q)
      )
      .slice(0, 18);
  }, [query, subjects, metricsMap, onClose, onNavigate, onOpenSubject, onOpenAddSubject, onOpenConfig]);

  useEffect(() => {
    setActiveIdx(0);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 backdrop-blur-[2px] pt-[12vh] px-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] shadow-2xl overflow-hidden animate-fade-in-up">
        <div className="flex items-center gap-2.5 border-b border-[var(--border)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(items.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && items[activeIdx]) {
                e.preventDefault();
                items[activeIdx].run();
              }
            }}
            placeholder="Jump to subject, topic, sub-topic, or page…"
            className="w-full bg-transparent text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-mono-num text-[var(--text-muted)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2 space-y-0.5">
          {items.length === 0 ? (
            <div className="py-8 text-center text-xs text-[var(--text-muted)]">
              No matching pages, subjects, or topics.
            </div>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const selected = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={item.run}
                  className={cn(
                    'flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors cursor-pointer',
                    selected
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-text)]'
                      : 'hover:bg-[var(--bg-subtle)] text-[var(--text)]'
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {item.color ? (
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                    ) : (
                      <Icon className="h-4 w-4 shrink-0 opacity-70" />
                    )}
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-medium truncate">{item.label}</div>
                      {item.subtitle && (
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          {item.subtitle}
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {item.badge && (
                      <Badge tone="neutral" className="text-[10px] font-mono-num">
                        {item.badge}
                      </Badge>
                    )}
                    <span className="text-[10px] text-[var(--text-muted)]">{item.group}</span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
