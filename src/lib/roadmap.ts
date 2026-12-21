import type {
  RoadmapMilestone,
  RoadmapStrategy,
  SyllabusUnit,
  Topic,
} from '@/types/academic';
import { priorityWeight } from './progress';
import { round1 } from './utils';

interface FlatTopic {
  unitId: string;
  unitTitle: string;
  unitIndex: number;
  topic: Topic;
}

const DIFFICULTY_RANK: Record<Topic['difficulty'], number> = {
  foundational: 0,
  core: 1,
  advanced: 2,
};

/**
 * Builds a structured week-by-week roadmap from units and topics.
 * Also mutates targetWeek on cloned topics if callers want updated topic metadata.
 */
export function generateRoadmap(
  units: SyllabusUnit[],
  options: {
    weeksAvailable?: number;
    hoursPerWeek?: number;
    strategy?: RoadmapStrategy;
    includeCompleted?: boolean;
  } = {}
): { roadmap: RoadmapMilestone[]; updatedUnits: SyllabusUnit[] } {
  const strategy = options.strategy ?? 'balanced';
  const includeCompleted = options.includeCompleted ?? true;
  const flat: FlatTopic[] = [];

  units.forEach((unit, unitIndex) => {
    for (const topic of unit.topics) {
      if (topic.status === 'skipped') continue;
      if (!includeCompleted && topic.status === 'completed') continue;
      flat.push({ unitId: unit.id, unitTitle: unit.title, unitIndex, topic });
    }
  });

  if (flat.length === 0) {
    return { roadmap: [], updatedUnits: units };
  }

  // Order topics based on chosen strategy
  const ordered = [...flat].sort((a, b) => {
    if (strategy === 'high_priority') {
      const pDiff = priorityWeight(b.topic.priority) - priorityWeight(a.topic.priority);
      if (pDiff !== 0) return pDiff;
      return a.unitIndex - b.unitIndex;
    }
    if (strategy === 'exam_crunch') {
      const pDiff = priorityWeight(b.topic.priority) - priorityWeight(a.topic.priority);
      if (pDiff !== 0) return pDiff;
      return a.topic.estimatedHours - b.topic.estimatedHours; // quick wins first
    }
    if (strategy === 'prerequisites') {
      const dDiff = DIFFICULTY_RANK[a.topic.difficulty] - DIFFICULTY_RANK[b.topic.difficulty];
      if (dDiff !== 0) return dDiff;
      return a.unitIndex - b.unitIndex;
    }
    // balanced: unit order, foundational -> core -> advanced
    if (a.unitIndex !== b.unitIndex) return a.unitIndex - b.unitIndex;
    return DIFFICULTY_RANK[a.topic.difficulty] - DIFFICULTY_RANK[b.topic.difficulty];
  });

  const totalHours = ordered.reduce((sum, item) => sum + Math.max(0.5, item.topic.estimatedHours || 1), 0);
  const desiredWeeks = options.weeksAvailable
    ? Math.max(1, Math.min(20, Math.round(options.weeksAvailable)))
    : Math.max(2, Math.min(12, Math.ceil(totalHours / Math.max(2, options.hoursPerWeek ?? 6))));

  const hoursPerWeekTarget = Math.max(
    1,
    options.hoursPerWeek ?? Math.max(3, totalHours / desiredWeeks)
  );

  // Distribute topics into week buckets cleanly
  const buckets: FlatTopic[][] = Array.from({ length: desiredWeeks }, () => []);
  let currentWeek = 0;
  let bucketHours = 0;

  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i];
    const hrs = Math.max(0.5, item.topic.estimatedHours || 1);
    const remainingItems = ordered.length - i;
    const remainingBuckets = desiredWeeks - currentWeek;

    if (
      currentWeek < desiredWeeks - 1 &&
      buckets[currentWeek].length > 0 &&
      (bucketHours + hrs > hoursPerWeekTarget * 1.15 || remainingItems <= remainingBuckets - 1)
    ) {
      currentWeek += 1;
      bucketHours = 0;
    }

    // If very few items left and next buckets empty, spread evenly
    if (
      currentWeek < desiredWeeks - 1 &&
      remainingItems === remainingBuckets - 1 &&
      buckets[currentWeek].length > 0
    ) {
      currentWeek += 1;
      bucketHours = 0;
    }

    buckets[currentWeek].push(item);
    bucketHours += hrs;
  }

  // Filter out empty trailing buckets if topics < weeks
  const nonEmptyBuckets = buckets.filter((b) => b.length > 0);
  const topicWeekMap = new Map<string, number>();

  const roadmap: RoadmapMilestone[] = nonEmptyBuckets.map((items, idx) => {
    const week = idx + 1;
    const unitSet = new Set<string>();
    const unitTitleList: string[] = [];
    const topicIds: string[] = [];
    let est = 0;

    for (const item of items) {
      topicIds.push(item.topic.id);
      topicWeekMap.set(item.topic.id, week);
      est += Math.max(0.5, item.topic.estimatedHours || 1);
      if (!unitSet.has(item.unitId)) {
        unitSet.add(item.unitId);
        unitTitleList.push(item.unitTitle);
      }
    }

    const focus =
      unitTitleList.length === 1
        ? unitTitleList[0]
        : `${unitTitleList[0]} + ${unitTitleList.length - 1} more`;

    const isFirst = week === 1;
    const isLast = week === nonEmptyBuckets.length;

    const title = isFirst
      ? 'Foundation & Kickoff'
      : isLast
        ? 'Mastery & Exam Revision'
        : strategy === 'high_priority' || strategy === 'exam_crunch'
          ? `High-Yield Sprint ${week}`
          : `Core Build — Week ${week}`;

    const goal =
      items.length === 1
        ? `Master ${items[0].topic.title} and complete practice problems.`
        : `Complete ${items.length} topics (${round1(est)}h) covering ${focus}.`;

    return {
      week,
      title,
      focus,
      goal,
      unitIds: Array.from(unitSet),
      topicIds,
      estimatedHours: round1(est),
    };
  });

  const updatedUnits: SyllabusUnit[] = units.map((unit) => {
    const unitWeeks: number[] = [];
    const topics = unit.topics.map((topic) => {
      const tw = topicWeekMap.get(topic.id);
      if (tw !== undefined) unitWeeks.push(tw);
      return tw !== undefined ? { ...topic, targetWeek: tw } : topic;
    });
    return {
      ...unit,
      topics,
      targetWeekStart: unitWeeks.length ? Math.min(...unitWeeks) : unit.targetWeekStart,
      targetWeekEnd: unitWeeks.length ? Math.max(...unitWeeks) : unit.targetWeekEnd,
    };
  });

  return { roadmap, updatedUnits };
}
