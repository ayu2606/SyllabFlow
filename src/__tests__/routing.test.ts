import { describe, expect, it } from 'vitest';
import { buildAppUrl, parseLocationUrl } from '@/lib/routing';

describe('URL routing persistence', () => {
  it('parses all top-level routes accurately', () => {
    expect(parseLocationUrl('/').route).toBe('dashboard');
    expect(parseLocationUrl('/subjects').route).toBe('subjects');
    expect(parseLocationUrl('/analyzer').route).toBe('analyzer');
    expect(parseLocationUrl('/roadmap').route).toBe('roadmap');
    expect(parseLocationUrl('/resources').route).toBe('resources');
    expect(parseLocationUrl('/settings').route).toBe('settings');
  });

  it('parses and builds subject-detail URLs with tab state', () => {
    const parsed = parseLocationUrl('/subjects/sub_123', '?tab=analytics');
    expect(parsed).toEqual({
      route: 'subject-detail',
      subjectId: 'sub_123',
      subjectTab: 'analytics',
      notesSubjectId: null,
    });

    const parsedNotes = parseLocationUrl('/notes', '?subjectId=sub_123');
    expect(parsedNotes.route).toBe('notes');
    expect(parsedNotes.notesSubjectId).toBe('sub_123');

    expect(buildAppUrl('subject-detail', 'sub_123', 'syllabus')).toBe('/subjects/sub_123');
    expect(buildAppUrl('subject-detail', 'sub_123', 'analytics')).toBe(
      '/subjects/sub_123?tab=analytics'
    );
    expect(buildAppUrl('notes', 'sub_123')).toBe('/notes?subjectId=sub_123');
    expect(buildAppUrl('resources')).toBe('/resources');
  });
});
