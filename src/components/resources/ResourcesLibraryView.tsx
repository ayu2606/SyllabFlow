import { useMemo, useState } from 'react';
import {
  BookMarked,
  CheckCircle2,
  ExternalLink,
  Globe,
  GraduationCap,
  ListVideo,
  PlayCircle,
  Search,
} from 'lucide-react';
import type { ResourceType, Subject } from '@/types/academic';
import {
  buildYouTubeLinksForTopic,
  isYouTubeUrl,
  matchResourcesForTopic,
  WORLD_CLASS_RESOURCES,
} from '@/lib/resources-catalog';
import { Badge, Card, Select } from '@/components/ui/Primitives';
import { cn } from '@/lib/utils';

type LibraryTab = 'syllabus' | 'general';

function ResourceTypeBadge({ type, url }: { type: ResourceType; url: string }) {
  const isYt = isYouTubeUrl(url);
  if (type === 'playlist') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/12 text-red-600 dark:text-red-400 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">
        <ListVideo className="h-3 w-3" />
        {isYt ? 'YT Playlist' : 'Playlist'}
      </span>
    );
  }
  if (type === 'video' || isYt) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500/12 text-red-600 dark:text-red-400 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">
        <PlayCircle className="h-3 w-3" />
        {isYt ? 'YT Video' : 'Video'}
      </span>
    );
  }
  return (
    <Badge tone="info" className="text-[10px]">
      {type}
    </Badge>
  );
}

export function ResourcesLibraryView({
  subjects,
  globalSearch,
}: {
  subjects: Subject[];
  globalSearch: string;
}) {
  const [activeTab, setActiveTabState] = useState<LibraryTab>(() => {
    if (typeof window !== 'undefined') {
      const p = new URLSearchParams(window.location.search).get('tab');
      if (p === 'general' || p === 'syllabus') return p;
    }
    return subjects.length > 0 ? 'syllabus' : 'general';
  });

  const setActiveTab = (tab: LibraryTab) => {
    setActiveTabState(tab);
    if (typeof window !== 'undefined') {
      const url = tab === 'general' ? '/resources?tab=general' : '/resources';
      window.history.replaceState(null, '', url);
    }
  };
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all');
  const [onlyPendingTopics, setOnlyPendingTopics] = useState(false);
  const [typeFilter, setTypeFilter] = useState<ResourceType | 'youtube' | 'all'>('all');
  const [localSearch, setLocalSearch] = useState('');

  const query = (localSearch || globalSearch).trim().toLowerCase();

  // Tab 1: General master catalog
  const generalItems = useMemo(() => {
    return WORLD_CLASS_RESOURCES.filter((item) => {
      if (typeFilter === 'youtube') {
        if (!isYouTubeUrl(item.url) && item.type !== 'video' && item.type !== 'playlist') {
          return false;
        }
      } else if (typeFilter !== 'all' && item.type !== typeFilter) {
        return false;
      }
      if (!query) return true;
      return (
        item.title.toLowerCase().includes(query) ||
        item.provider.toLowerCase().includes(query) ||
        item.why.toLowerCase().includes(query) ||
        item.domain.toLowerCase().includes(query) ||
        item.keywords.some((k) => k.toLowerCase().includes(query))
      );
    });
  }, [typeFilter, query]);

  // Tab 2: Syllabus-aligned resources grouped per Subject -> Unit -> Topic
  const syllabusGroups = useMemo(() => {
    const chosenSubjects =
      selectedSubjectId === 'all'
        ? subjects
        : subjects.filter((s) => s.id === selectedSubjectId);

    return chosenSubjects
      .map((subject) => {
        const units = subject.units
          .map((unit) => {
            const topics = unit.topics
              .filter((topic) => {
                if (onlyPendingTopics && (topic.status === 'completed' || topic.status === 'skipped')) {
                  return false;
                }
                return true;
              })
              .map((topic) => {
                // Combine topic's saved resources + guaranteed YouTube video/playlist links
                const base =
                  topic.resources.length > 0
                    ? topic.resources
                    : matchResourcesForTopic(topic.title, subject.name, unit.title, 3);
                const ytLinks = buildYouTubeLinksForTopic(topic.title, subject.name);
                const seenUrls = new Set(base.map((r) => r.url));
                const combined = [
                  ...base,
                  ...ytLinks.filter((y) => !seenUrls.has(y.url)),
                ].filter((r) => {
                  if (typeFilter === 'youtube') {
                    return isYouTubeUrl(r.url) || r.type === 'video' || r.type === 'playlist';
                  }
                  if (typeFilter !== 'all' && r.type !== typeFilter) return false;
                  if (!query) return true;
                  return (
                    r.title.toLowerCase().includes(query) ||
                    r.provider.toLowerCase().includes(query) ||
                    topic.title.toLowerCase().includes(query) ||
                    unit.title.toLowerCase().includes(query) ||
                    subject.name.toLowerCase().includes(query)
                  );
                });

                return { topic, resources: combined };
              })
              .filter((entry) => entry.resources.length > 0);

            return { unit, topics };
          })
          .filter((u) => u.topics.length > 0);

        const totalResources = units.reduce(
          (acc, u) => acc + u.topics.reduce((a, t) => a + t.resources.length, 0),
          0
        );
        return { subject, units, totalResources };
      })
      .filter((g) => g.units.length > 0);
  }, [subjects, selectedSubjectId, onlyPendingTopics, typeFilter, query]);

  const ytCatalogCount = WORLD_CLASS_RESOURCES.filter(
    (r) => isYouTubeUrl(r.url) || r.type === 'playlist' || r.type === 'video'
  ).length;

  return (
    <div className="space-y-5 animate-fade-in-up">
      {/* Header + Primary Two-Option Switcher */}
      <Card className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <BookMarked className="h-4.5 w-4.5 text-[var(--accent)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">
                Resource Library
              </h2>
            </div>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              Courses, textbooks, docs, practice platforms, plus curated <strong>YouTube videos &amp; full playlists</strong>.
            </p>
          </div>

          {/* Two main tabs */}
          <div className="flex items-center rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)] p-1">
            <button
              type="button"
              onClick={() => setActiveTab('syllabus')}
              className={cn(
                'flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer',
                activeTab === 'syllabus'
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              )}
            >
              <GraduationCap className="h-4 w-4" />
              My Subjects &amp; Syllabus
              <Badge tone="neutral" className="text-[10px] py-0 px-1.5 font-mono-num">
                {subjects.length}
              </Badge>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className={cn(
                'flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer',
                activeTab === 'general'
                  ? 'bg-[var(--surface)] text-[var(--accent)] shadow-xs'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text)]'
              )}
            >
              <Globe className="h-4 w-4" />
              General Resources
              <Badge tone="neutral" className="text-[10px] py-0 px-1.5 font-mono-num">
                {WORLD_CLASS_RESOURCES.length}
              </Badge>
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border)] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="search"
                value={localSearch}
                onChange={(e) => setLocalSearch(e.target.value)}
                placeholder={
                  activeTab === 'syllabus'
                    ? 'Search topic, subject, or playlist…'
                    : 'Search courses, channels, topics…'
                }
                className="w-56 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] pl-8 pr-2.5 py-1.5 text-xs text-[var(--text)] focus:border-[var(--accent)] focus:bg-[var(--surface)] focus:outline-none"
              />
            </div>

            <Select
              className="w-auto py-1.5 text-xs"
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as ResourceType | 'youtube' | 'all')
              }
            >
              <option value="all">All Resource Types</option>
              <option value="youtube">YouTube Videos &amp; Playlists</option>
              <option value="playlist">Playlists Only</option>
              <option value="video">Videos Only</option>
              <option value="course">University Courses</option>
              <option value="book">Books &amp; Guides</option>
              <option value="practice">Interactive Practice</option>
              <option value="docs">Official Docs</option>
              <option value="cheatsheet">Cheat Sheets</option>
              <option value="project">Projects</option>
            </Select>

            {/* Quick YouTube filter chip */}
            <button
              type="button"
              onClick={() =>
                setTypeFilter((prev) => (prev === 'youtube' ? 'all' : 'youtube'))
              }
              className={cn(
                'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors',
                typeFilter === 'youtube'
                  ? 'border-red-500/50 bg-red-500/12 text-red-600 dark:text-red-400'
                  : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
              )}
            >
              <PlayCircle className="h-3.5 w-3.5" />
              YouTube ({ytCatalogCount}+)
            </button>
          </div>

          {activeTab === 'syllabus' && subjects.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Select
                className="w-auto py-1.5 text-xs"
                value={selectedSubjectId}
                onChange={(e) => setSelectedSubjectId(e.target.value)}
              >
                <option value="all">All Enrolled Subjects</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </Select>

              <button
                type="button"
                onClick={() => setOnlyPendingTopics((v) => !v)}
                className={cn(
                  'rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer transition-colors',
                  onlyPendingTopics
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                )}
              >
                {onlyPendingTopics ? 'Showing Left Topics Only' : 'Show Left Topics Only'}
              </button>
            </div>
          )}
        </div>
      </Card>

      {/* OPTION 1: MY SUBJECTS & SYLLABUS */}
      {activeTab === 'syllabus' ? (
        subjects.length === 0 ? (
          <Card className="p-8 text-center space-y-2">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
              <GraduationCap className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-[var(--text)]">
              No subjects added yet
            </h3>
            <p className="text-xs text-[var(--text-muted)] max-w-md mx-auto">
              Upload a syllabus PDF or add a subject manually to see topic-by-topic courses, YouTube lectures, and playlists matched directly to your syllabus.
            </p>
            <button
              type="button"
              onClick={() => setActiveTab('general')}
              className="mt-2 text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer"
            >
              Browse General Resources meanwhile →
            </button>
          </Card>
        ) : syllabusGroups.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
            No syllabus topics or resources match your current filters.
          </Card>
        ) : (
          <div className="space-y-5">
            {syllabusGroups.map(({ subject, units, totalResources }) => (
              <Card key={subject.id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--bg-subtle)]/60 px-5 py-3.5">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="rounded-md px-2 py-0.5 font-mono-num text-xs font-bold text-white"
                      style={{ backgroundColor: subject.color }}
                    >
                      {subject.code}
                    </span>
                    <h3 className="text-sm sm:text-base font-semibold text-[var(--text)]">
                      {subject.name}
                    </h3>
                  </div>
                  <Badge tone="neutral" className="font-mono-num">
                    {totalResources} resources (incl. YT)
                  </Badge>
                </div>

                <div className="divide-y divide-[var(--border)]">
                  {units.map(({ unit, topics }) => (
                    <div key={unit.id} className="p-4 sm:p-5 space-y-4">
                      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--accent)]">
                        {unit.code ? `${unit.code}: ` : ''}
                        {unit.title}
                      </div>

                      <div className="space-y-4">
                        {topics.map(({ topic, resources }) => (
                          <div key={topic.id} className="space-y-2.5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-2 min-w-0 flex-1">
                                {topic.status === 'completed' && (
                                  <CheckCircle2 className="h-4 w-4 text-[var(--success)] shrink-0" />
                                )}
                                <span className="text-sm font-semibold text-[var(--text)] leading-5 break-words">
                                  {topic.title}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] font-mono-num text-[var(--text-muted)]">
                                  {resources.length} res
                                </span>
                                <Badge
                                  tone={
                                    topic.status === 'completed'
                                      ? 'success'
                                      : topic.status === 'in_progress'
                                        ? 'info'
                                        : 'neutral'
                                  }
                                  className="text-[10px] py-0 px-2 capitalize"
                                >
                                  {topic.status === 'completed'
                                    ? 'done'
                                    : topic.status === 'in_progress'
                                      ? 'active'
                                      : 'left'}
                                </Badge>
                              </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
                              {resources.map((res) => (
                                <a
                                  key={`${topic.id}-${res.url}`}
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="group flex items-start justify-between gap-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3 hover:border-[var(--accent)] hover:shadow-sm transition-all"
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      <ResourceTypeBadge type={res.type} url={res.url} />
                                      <span className="text-[11px] text-[var(--text-muted)] truncate">
                                        {res.provider}
                                      </span>
                                    </div>
                                    <div className="mt-1.5 text-xs font-semibold text-[var(--text)] group-hover:text-[var(--accent)] leading-snug">
                                      {res.title}
                                    </div>
                                    <p className="mt-1 text-[11px] text-[var(--text-muted)] leading-snug">
                                      {res.why}
                                    </p>
                                  </div>
                                  <ExternalLink className="h-3.5 w-3.5 text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0 mt-0.5" />
                                </a>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ))}
          </div>
        )
      ) : (
        /* OPTION 2: GENERAL MASTER CATALOG */
        generalItems.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--text-muted)]">
            No general resources match your filter.
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {generalItems.map((item) => (
              <a
                key={item.url}
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group block rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 hover:border-[var(--accent)] hover:shadow-md transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ResourceTypeBadge type={item.type} url={item.url} />
                    <Badge tone="neutral" className="text-[10px]">
                      {item.level}
                    </Badge>
                    {item.free && (
                      <Badge tone="success" className="text-[10px]">
                        Free
                      </Badge>
                    )}
                  </div>
                  <ExternalLink className="h-4 w-4 text-[var(--text-muted)] group-hover:text-[var(--accent)] shrink-0" />
                </div>

                <h3 className="mt-2.5 text-sm font-semibold text-[var(--text)] group-hover:text-[var(--accent)] leading-snug">
                  {item.title}
                </h3>
                <div className="mt-0.5 text-xs font-medium text-[var(--text-muted)]">
                  {item.provider}
                </div>
                <p className="mt-2 text-xs text-[var(--text-secondary)] leading-relaxed">
                  {item.why}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  <span className="rounded-md bg-[var(--bg-subtle)] px-2 py-0.5 font-mono-num text-[10px] text-[var(--text-secondary)]">
                    {item.domain}
                  </span>
                </div>
              </a>
            ))}
          </div>
        )
      )}
    </div>
  );
}
