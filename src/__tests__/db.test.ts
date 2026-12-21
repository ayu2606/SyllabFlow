import { describe, expect, it } from 'vitest';
import { AcademicDatabase } from '../../server/db';
import { createEmptyState } from '@/lib/storage';

describe('AcademicDatabase (SQLite)', () => {
  it('returns null before any state is saved and persists full relational graph cleanly', () => {
    const db = new AcademicDatabase(':memory:');
    try {
      expect(db.hasData()).toBe(false);
      expect(db.loadState()).toBeNull();

      const state = createEmptyState();
      state.onboardingCompleted = true;
      state.profile = {
        name: 'Ayush',
        institution: 'CU',
        program: 'B.Tech CS',
        academicYear: '3rd Year',
      };
      state.subjects = [
        {
          id: 'sub_1',
          code: 'CS301',
          name: 'Algorithms',
          credits: 4,
          color: '#4f46e5',
          targetReadiness: 85,
          studyMinutesLogged: 45,
          analyzedBy: 'local:smart-analyzer',
          createdAt: '2026-12-21T00:00:00Z',
          updatedAt: '2026-12-21T00:00:00Z',
          roadmap: [
            {
              week: 1,
              title: 'Foundation',
              focus: 'Unit 1',
              goal: 'Finish basics',
              unitIds: ['u_1'],
              topicIds: ['t_1'],
              estimatedHours: 3,
            },
          ],
          units: [
            {
              id: 'u_1',
              code: 'Unit 1',
              title: 'Complexity',
              weightage: 25,
              topics: [
                {
                  id: 't_1',
                  title: 'Big-O Analysis',
                  status: 'completed',
                  difficulty: 'foundational',
                  priority: 'high',
                  estimatedHours: 3,
                  targetWeek: 1,
                  subtopics: [
                    { id: 'st_1', title: 'Big-O', completed: true },
                    { id: 'st_2', title: 'Master Theorem', completed: true },
                  ],
                  notes: 'Practice Master Theorem',
                  completedAt: '2026-12-21T01:00:00Z',
                  resources: [
                    {
                      id: 'r_1',
                      title: 'Abdul Bari Algorithms Playlist',
                      url: 'https://www.youtube.com/@abdul_bari/playlists',
                      provider: 'YouTube',
                      type: 'playlist',
                      level: 'intermediate',
                      free: true,
                      why: 'Best intuitive walkthroughs',
                    },
                  ],
                },
              ],
            },
          ],
        },
      ];
      state.studyLogs = [
        { id: 'log_1', subjectId: 'sub_1', minutes: 45, completedAt: '2026-12-21T01:00:00Z' },
      ];

      db.saveState(state);
      expect(db.hasData()).toBe(true);

      const info = db.getInfo();
      expect(info.counts).toEqual({
        subjects: 1,
        units: 1,
        topics: 1,
        resources: 1,
        studyLogs: 1,
      });

      const loaded = db.loadState();
      expect(loaded).not.toBeNull();
      expect(loaded?.onboardingCompleted).toBe(true);
      expect(loaded?.profile.name).toBe('Ayush');
      expect(loaded?.subjects[0].units[0].topics[0].status).toBe('completed');
      expect(loaded?.subjects[0].units[0].topics[0].subtopics?.length).toBe(2);
      expect(loaded?.subjects[0].units[0].topics[0].resources[0].type).toBe('playlist');
      expect(loaded?.subjects[0].roadmap[0].title).toBe('Foundation');
      expect(loaded?.studyLogs.length).toBe(1);

      db.reset();
      expect(db.hasData()).toBe(false);
      expect(db.getInfo().counts.subjects).toBe(0);
    } finally {
      db.close();
    }
  });
});
