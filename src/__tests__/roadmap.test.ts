import { describe, expect, it } from 'vitest';
import { generateRoadmap } from '@/lib/roadmap';
import type { SyllabusUnit } from '@/types/academic';

const sampleUnits: SyllabusUnit[] = [
  {
    id: 'u1',
    code: 'Unit 1',
    title: 'Intro',
    topics: [
      { id: 't1', title: 'Basics', status: 'todo', difficulty: 'foundational', priority: 'low', estimatedHours: 2, resources: [] },
      { id: 't2', title: 'Core Algo', status: 'todo', difficulty: 'core', priority: 'high', estimatedHours: 4, resources: [] },
    ],
  },
  {
    id: 'u2',
    code: 'Unit 2',
    title: 'Advanced',
    topics: [
      { id: 't3', title: 'Dynamic Programming', status: 'todo', difficulty: 'advanced', priority: 'high', estimatedHours: 4, resources: [] },
      { id: 't4', title: 'Skipped Item', status: 'skipped', difficulty: 'core', priority: 'low', estimatedHours: 2, resources: [] },
    ],
  },
];

describe('generateRoadmap', () => {
  it('excludes skipped topics and assigns targetWeek across milestones', () => {
    const { roadmap, updatedUnits } = generateRoadmap(sampleUnits, {
      weeksAvailable: 3,
      strategy: 'balanced',
    });
    expect(roadmap.length).toBeGreaterThanOrEqual(2);
    const allIds = roadmap.flatMap((m) => m.topicIds);
    expect(allIds).toContain('t1');
    expect(allIds).toContain('t2');
    expect(allIds).toContain('t3');
    expect(allIds).not.toContain('t4');

    const t1 = updatedUnits[0].topics[0];
    expect(t1.targetWeek).toBeDefined();
  });

  it('prioritizes high-priority topics first under high_priority strategy', () => {
    const { roadmap } = generateRoadmap(sampleUnits, {
      weeksAvailable: 3,
      strategy: 'high_priority',
    });
    expect(roadmap[0].topicIds[0]).toBe('t2');
  });

  it('orders foundational topics first under prerequisites strategy', () => {
    const { roadmap } = generateRoadmap(sampleUnits, {
      weeksAvailable: 3,
      strategy: 'prerequisites',
    });
    expect(roadmap[0].topicIds[0]).toBe('t1');
  });
});
