import type { ActiveRoute } from '@/types/academic';

export type SubjectDetailTab = 'syllabus' | 'analytics' | 'roadmap';

export interface ParsedAppRoute {
  route: ActiveRoute;
  subjectId: string | null;
  subjectTab: SubjectDetailTab;
  notesSubjectId: string | null;
}

export function parseLocationUrl(pathname: string, search = ''): ParsedAppRoute {
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(search);
  const rawTab = params.get('tab');
  const subjectTab: SubjectDetailTab =
    rawTab === 'analytics' || rawTab === 'roadmap' ? rawTab : 'syllabus';

  if (cleanPath === '/' || cleanPath === '/dashboard') {
    return { route: 'dashboard', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath === '/subjects') {
    return { route: 'subjects', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath.startsWith('/subjects/')) {
    const id = decodeURIComponent(cleanPath.slice('/subjects/'.length)).trim();
    if (id) {
      return { route: 'subject-detail', subjectId: id, subjectTab, notesSubjectId: null };
    }
    return { route: 'subjects', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath === '/analyzer') {
    return { route: 'analyzer', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath === '/notes') {
    return {
      route: 'notes',
      subjectId: null,
      subjectTab: 'syllabus',
      notesSubjectId: params.get('subjectId'),
    };
  }
  if (cleanPath === '/roadmap') {
    return { route: 'roadmap', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath === '/resources') {
    return { route: 'resources', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  if (cleanPath === '/settings') {
    return { route: 'settings', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
  }
  return { route: 'dashboard', subjectId: null, subjectTab: 'syllabus', notesSubjectId: null };
}

export function buildAppUrl(
  route: ActiveRoute,
  subjectId?: string | null,
  subjectTab: SubjectDetailTab = 'syllabus'
): string {
  switch (route) {
    case 'dashboard':
      return '/';
    case 'subjects':
      return '/subjects';
    case 'subject-detail':
      if (!subjectId) return '/subjects';
      return subjectTab !== 'syllabus'
        ? `/subjects/${encodeURIComponent(subjectId)}?tab=${subjectTab}`
        : `/subjects/${encodeURIComponent(subjectId)}`;
    case 'analyzer':
      return '/analyzer';
    case 'notes':
      return subjectId ? `/notes?subjectId=${encodeURIComponent(subjectId)}` : '/notes';
    case 'roadmap':
      return '/roadmap';
    case 'resources':
      return '/resources';
    case 'settings':
      return '/settings';
  }
}
