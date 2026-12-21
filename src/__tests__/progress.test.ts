import { describe, expect, it } from 'vitest';
import {
  calculateOverallProgress,
  calculateSubjectProgress,
  calculateSubtopicAnalytics,
  calculateUnitProgress,
  sortAndFilterSubjects,
} from '@/lib/progress';
import type { Subject, SyllabusUnit } from '@/types/academic';

function makeSubject(overrides: Partial<Subject> = {}): Subject {
  const unit: SyllabusUnit = {
    id: 'u1',
    code: 'Unit 1',
    title: 'Core',
    topics: [
      {
        id: 't1',
        title: 'Arrays',
        status: 'completed',
        difficulty: 'foundational',
        priority: 'high',
        estimatedHours: 2,
        resources: [],
      },
      {
        id: 't2',
        title: 'Trees',
        status: 'in_progress',
        difficulty: 'core',
        priority: 'high',
        estimatedHours: 4,
        resources: [],
      },
      {
        id: 't3',
        title: 'Graphs',
        status: 'todo',
        difficulty: 'advanced',
        priority: 'medium',
        estimatedHours: 4,
        resources: [],
      },
      {
        id: 't4',
        title: 'History',
        status: 'skipped',
        difficulty: 'foundational',
        priority: 'low',
        estimatedHours: 1,
        resources: [],
      },
    ],
  };

  return {
    id: 'sub1',
    code: 'CS301',
    name: 'Algorithms',
    credits: 4,
    color: '#4f46e5',
    examDate: '2026-12-31',
    targetReadiness: 85,
    units: [unit],
    roadmap: [],
    studyMinutesLogged: 60,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('progress calculations', () => {
  it('computes completed, left, and exact % left ignoring skipped topics', () => {
    const subject = makeSubject();
    const m = calculateSubjectProgress(subject, 'topics', 2, 14, new Date('2026-12-21T00:00:00Z'));

    expect(m.totalTopics).toBe(4);
    expect(m.skippedTopics).toBe(1);
    expect(m.completedTopics).toBe(1);
    expect(m.inProgressTopics).toBe(1);
    expect(m.todoTopics).toBe(1);
    expect(m.leftTopics).toBe(2);
    expect(m.percentCompleted).toBe(33.3);
    expect(m.percentLeft).toBe(66.7);
    expect(m.percentCompleted + m.percentLeft).toBeCloseTo(100, 1);
  });

  it('weights progress by estimated hours when mode is hours', () => {
    const subject = makeSubject();
    // Active hours = 2 (completed) + 4 (in_progress) + 4 (todo) = 10
    const m = calculateSubjectProgress(subject, 'hours', 2, 14, new Date('2026-12-21T00:00:00Z'));
    expect(m.percentCompleted).toBe(20);
    expect(m.percentLeft).toBe(80);
    // In progress counts half remaining: 0.5*4 + 4 = 6h left
    expect(m.leftHours).toBe(6);
  });

  it('weights progress by priority * hours when mode is weighted', () => {
    const subject = makeSubject();
    // t1: 3*2=6 (done), t2: 3*4=12, t3: 2*4=8 => total=26
    const m = calculateSubjectProgress(subject, 'weighted', 2, 14, new Date('2026-12-21T00:00:00Z'));
    expect(m.percentCompleted).toBe(23.1);
    expect(m.percentLeft).toBe(76.9);
  });

  it('handles empty subjects gracefully without NaN', () => {
    const empty = makeSubject({ units: [] });
    const m = calculateSubjectProgress(empty, 'topics');
    expect(m.percentCompleted).toBe(0);
    expect(m.percentLeft).toBe(0);
    expect(Number.isNaN(m.percentLeft)).toBe(false);
    expect(m.paceStatus).toBe('no_exam');
  });

  it('flags behind pace when remaining hours exceed exam budget', () => {
    const subject = makeSubject({ examDate: '2026-12-22' }); // 1 day left, 6h left
    const m = calculateSubjectProgress(subject, 'topics', 2, 14, new Date('2026-12-21T00:00:00Z'));
    expect(m.daysUntilExam).toBe(1);
    expect(m.requiredHoursPerDay).toBe(6);
    expect(m.paceStatus).toBe('behind');
  });

  it('computes unit progress and overall metrics accurately', () => {
    const s1 = makeSubject({ id: 's1', code: 'CS1', name: 'DSA' });
    const s2 = makeSubject({
      id: 's2',
      code: 'CS2',
      name: 'OS',
      units: [
        {
          id: 'u2',
          title: 'Processes',
          topics: [
            {
              id: 't5',
              title: 'Scheduling',
              status: 'completed',
              difficulty: 'core',
              priority: 'high',
              estimatedHours: 3,
              resources: [],
            },
          ],
        },
      ],
    });

    const uProg = calculateUnitProgress(s1.units[0], 'topics');
    expect(uProg.completedTopics).toBe(1);
    expect(uProg.leftTopics).toBe(2);

    const overall = calculateOverallProgress(
      [s1, s2],
      { progressMode: 'topics', dailyStudyHours: 4, examWarningDays: 14 },
      new Date('2026-12-21T00:00:00Z')
    );
    expect(overall.totalSubjects).toBe(2);
    expect(overall.completedSubjects).toBe(1);
    expect(overall.completedTopics).toBe(2);
    expect(overall.leftTopics).toBe(2);
    expect(overall.percentCompleted).toBe(50);
    expect(overall.percentLeft).toBe(50);

    const metricsMap = {
      s1: calculateSubjectProgress(s1, 'topics'),
      s2: calculateSubjectProgress(s2, 'topics'),
    };
    const sorted = sortAndFilterSubjects([s2, s1], metricsMap, {
      sortBy: 'pct_left_desc',
      filter: 'all',
    });
    expect(sorted[0].id).toBe('s1');

    const completedOnly = sortAndFilterSubjects([s1, s2], metricsMap, {
      sortBy: 'name',
      filter: 'completed',
    });
    expect(completedOnly.map((s) => s.id)).toEqual(['s2']);
  });

  it('computes granular sub-topic analytics by unit, difficulty, priority, and weakest unit', () => {
    const subject = makeSubject({
      units: [
        {
          id: 'u1',
          code: 'Unit 1',
          title: 'Foundations',
          topics: [
            {
              id: 't1',
              title: 'Linked Lists',
              status: 'in_progress',
              difficulty: 'foundational',
              priority: 'high',
              estimatedHours: 4,
              resources: [],
              subtopics: [
                { id: 'st1', title: 'Singly', completed: true },
                { id: 'st2', title: 'Doubly', completed: true },
                { id: 'st3', title: 'Circular', completed: false },
                { id: 'st4', title: 'Skip List', completed: false },
              ],
            },
          ],
        },
        {
          id: 'u2',
          code: 'Unit 2',
          title: 'Graphs',
          topics: [
            {
              id: 't2',
              title: 'Shortest Paths',
              status: 'todo',
              difficulty: 'advanced',
              priority: 'high',
              estimatedHours: 4,
              resources: [],
              subtopics: [
                { id: 'st5', title: 'Dijkstra', completed: false },
                { id: 'st6', title: 'Bellman-Ford', completed: false },
              ],
            },
          ],
        },
      ],
    });

    const analytics = calculateSubtopicAnalytics(subject);
    expect(analytics.totalSubtopics).toBe(6);
    expect(analytics.completedSubtopics).toBe(2);
    expect(analytics.remainingSubtopics).toBe(4);
    expect(analytics.percentCompleted).toBe(33.3);
    expect(analytics.units[0].percentCompleted).toBe(50);
    expect(analytics.units[1].percentCompleted).toBe(0);
    expect(analytics.weakestUnits[0].unitId).toBe('u2');

    const high = analytics.byPriority.find((p) => p.key === 'high');
    expect(high?.totalSubtopics).toBe(6);
    expect(high?.completedSubtopics).toBe(2);

    // Partial sub-topic completion also feeds subject progress % completed
    const prog = calculateSubjectProgress(subject, 'topics');
    expect(prog.percentCompleted).toBe(25);
  });
});
