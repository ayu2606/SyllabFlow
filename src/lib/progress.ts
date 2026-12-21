import type {
  DashboardConfig,
  OverallProgressMetrics,
  PriorityLevel,
  ProgressMode,
  Subject,
  SubjectProgressMetrics,
  SubjectSubtopicAnalytics,
  SubTopic,
  SubtopicDimensionStat,
  SubtopicUnitBreakdown,
  SyllabusUnit,
  Topic,
} from '@/types/academic';
import { clamp, daysFromNow, round1 } from './utils';

export function priorityWeight(priority: PriorityLevel): number {
  switch (priority) {
    case 'high':
      return 3;
    case 'medium':
      return 2;
    case 'low':
      return 1;
  }
}

export function topicWeight(topic: Topic, mode: ProgressMode): number {
  if (topic.status === 'skipped') return 0;
  if (mode === 'hours') {
    return Math.max(0.25, Number.isFinite(topic.estimatedHours) ? topic.estimatedHours : 1);
  }
  if (mode === 'weighted') {
    const hrs = Math.max(0.5, Number.isFinite(topic.estimatedHours) ? topic.estimatedHours : 1);
    return priorityWeight(topic.priority) * hrs;
  }
  return 1;
}

export function topicCompletionRatio(topic: Topic): number {
  if (topic.status === 'completed') return 1;
  if (topic.status === 'skipped') return 0;
  if (topic.subtopics && topic.subtopics.length > 0) {
    const done = topic.subtopics.filter((st) => st.completed).length;
    return clamp(done / topic.subtopics.length, 0, 1);
  }
  return 0;
}

export function calculateUnitProgress(unit: SyllabusUnit, mode: ProgressMode = 'topics') {
  let totalTopics = 0;
  let completedTopics = 0;
  let inProgressTopics = 0;
  let todoTopics = 0;
  let skippedTopics = 0;
  let totalWeight = 0;
  let completedWeight = 0;
  let inProgressWeight = 0;
  let totalHours = 0;
  let completedHours = 0;
  let leftHours = 0;

  for (const topic of unit.topics) {
    totalTopics += 1;
    const hrs = Math.max(0, Number.isFinite(topic.estimatedHours) ? topic.estimatedHours : 0);

    if (topic.status === 'skipped') {
      skippedTopics += 1;
      continue;
    }

    const w = topicWeight(topic, mode);
    const ratio = topicCompletionRatio(topic);
    totalWeight += w;
    totalHours += hrs;

    if (topic.status === 'completed') {
      completedTopics += 1;
      completedWeight += w;
      completedHours += hrs;
    } else if (topic.status === 'in_progress') {
      inProgressTopics += 1;
      if (topic.subtopics && topic.subtopics.length > 0) {
        completedWeight += w * ratio;
        completedHours += hrs * ratio;
        leftHours += hrs * (1 - ratio);
      } else {
        inProgressWeight += w * 0.5;
        leftHours += hrs * 0.5;
      }
    } else {
      todoTopics += 1;
      leftHours += hrs;
    }
  }

  const activeTopics = totalTopics - skippedTopics;
  const leftTopics = todoTopics + inProgressTopics;
  const rawPct = totalWeight > 0 ? clamp((completedWeight / totalWeight) * 100, 0, 100) : 0;
  const percentCompleted = round1(rawPct);
  const percentLeft = round1(activeTopics === 0 ? 0 : Math.max(0, 100 - percentCompleted));

  return {
    totalTopics,
    activeTopics,
    completedTopics,
    inProgressTopics,
    todoTopics,
    skippedTopics,
    leftTopics,
    totalHours: round1(totalHours),
    completedHours: round1(completedHours),
    leftHours: round1(leftHours),
    percentCompleted,
    percentLeft,
    partialWeightRatio: totalWeight > 0 ? clamp((completedWeight + inProgressWeight) / totalWeight, 0, 1) : 0,
  };
}

export function calculateSubjectProgress(
  subject: Subject,
  mode: ProgressMode = 'topics',
  dailyBudgetHours = 3,
  examWarningDays = 14,
  referenceDate?: Date
): SubjectProgressMetrics {
  let totalTopics = 0;
  let completedTopics = 0;
  let inProgressTopics = 0;
  let todoTopics = 0;
  let skippedTopics = 0;
  let totalHours = 0;
  let completedHours = 0;
  let inProgressHours = 0;
  let leftHours = 0;
  let totalWeight = 0;
  let completedWeight = 0;

  const nextCandidates: Array<{ unitId: string; unitTitle: string; topic: Topic; rank: number }> = [];

  for (const unit of subject.units) {
    for (const topic of unit.topics) {
      totalTopics += 1;
      const hrs = Math.max(0, Number.isFinite(topic.estimatedHours) ? topic.estimatedHours : 0);

      if (topic.status === 'skipped') {
        skippedTopics += 1;
        continue;
      }

      const w = topicWeight(topic, mode);
      const ratio = topicCompletionRatio(topic);
      totalWeight += w;
      totalHours += hrs;

      if (topic.status === 'completed') {
        completedTopics += 1;
        completedHours += hrs;
        completedWeight += w;
      } else if (topic.status === 'in_progress') {
        inProgressTopics += 1;
        inProgressHours += hrs;
        if (topic.subtopics && topic.subtopics.length > 0) {
          completedWeight += w * ratio;
          completedHours += hrs * ratio;
          leftHours += hrs * (1 - ratio);
        } else {
          leftHours += hrs * 0.5; // estimate half remaining for in-progress
        }
        nextCandidates.push({
          unitId: unit.id,
          unitTitle: unit.title,
          topic,
          rank: 0 - priorityWeight(topic.priority) * 0.1,
        });
      } else {
        todoTopics += 1;
        leftHours += hrs;
        const weekBonus = topic.targetWeek ? topic.targetWeek * 0.5 : 50;
        nextCandidates.push({
          unitId: unit.id,
          unitTitle: unit.title,
          topic,
          rank: weekBonus - priorityWeight(topic.priority) * 0.25,
        });
      }
    }
  }

  const activeTopics = totalTopics - skippedTopics;
  const leftTopics = todoTopics + inProgressTopics;
  const rawPercentCompleted =
    totalWeight > 0 ? clamp((completedWeight / totalWeight) * 100, 0, 100) : 0;
  const rawPercentLeft = activeTopics === 0 ? 0 : clamp(100 - rawPercentCompleted, 0, 100);

  const percentCompleted = round1(rawPercentCompleted);
  const percentLeft = activeTopics === 0 ? 0 : round1(Math.max(0, 100 - percentCompleted));

  const daysUntilExam = daysFromNow(subject.examDate, referenceDate);
  let requiredHoursPerDay: number | null = null;
  let paceStatus: SubjectProgressMetrics['paceStatus'] = 'no_exam';

  if (activeTopics === 0) {
    paceStatus = 'no_exam';
    requiredHoursPerDay = 0;
  } else if (leftTopics === 0) {
    paceStatus = 'completed';
    requiredHoursPerDay = 0;
  } else if (daysUntilExam !== null) {
    if (daysUntilExam <= 0) {
      requiredHoursPerDay = round1(leftHours);
      paceStatus = leftTopics > 0 ? 'behind' : 'completed';
    } else {
      requiredHoursPerDay = round1(leftHours / daysUntilExam);
      const effectiveBudget = Math.max(0.5, dailyBudgetHours);
      if (requiredHoursPerDay > effectiveBudget * 1.15) {
        paceStatus = 'behind';
      } else if (requiredHoursPerDay > effectiveBudget * 0.7 || daysUntilExam <= examWarningDays) {
        paceStatus = 'tight';
      } else {
        paceStatus = 'on_track';
      }
    }
  }

  nextCandidates.sort((a, b) => a.rank - b.rank);

  return {
    subjectId: subject.id,
    totalTopics,
    completedTopics,
    inProgressTopics,
    todoTopics,
    skippedTopics,
    leftTopics,
    totalHours: round1(totalHours),
    completedHours: round1(completedHours),
    inProgressHours: round1(inProgressHours),
    leftHours: round1(leftHours),
    percentCompleted,
    percentLeft,
    rawPercentCompleted,
    rawPercentLeft,
    daysUntilExam,
    requiredHoursPerDay,
    paceStatus,
    nextTopics: nextCandidates.slice(0, 4).map(({ unitId, unitTitle, topic }) => ({
      unitId,
      unitTitle,
      topic,
    })),
  };
}

export function calculateOverallProgress(
  subjects: Subject[],
  config: Pick<DashboardConfig, 'progressMode' | 'dailyStudyHours' | 'examWarningDays'>,
  referenceDate?: Date
): OverallProgressMetrics {
  const perSubjectDaily =
    subjects.length > 0 ? Math.max(0.5, config.dailyStudyHours / subjects.length) : config.dailyStudyHours;

  let totalTopics = 0;
  let completedTopics = 0;
  let inProgressTopics = 0;
  let leftTopics = 0;
  let totalHours = 0;
  let completedHours = 0;
  let leftHours = 0;
  let completedSubjects = 0;
  let atRiskCount = 0;
  let totalStudyMinutesLogged = 0;

  let weightedTotal = 0;
  let weightedCompleted = 0;

  for (const subject of subjects) {
    totalStudyMinutesLogged += subject.studyMinutesLogged || 0;
    const m = calculateSubjectProgress(
      subject,
      config.progressMode,
      perSubjectDaily,
      config.examWarningDays,
      referenceDate
    );

    totalTopics += m.totalTopics;
    completedTopics += m.completedTopics;
    inProgressTopics += m.inProgressTopics;
    leftTopics += m.leftTopics;
    totalHours += m.totalHours;
    completedHours += m.completedHours;
    leftHours += m.leftHours;

    if (m.totalTopics - m.skippedTopics > 0 && m.leftTopics === 0) {
      completedSubjects += 1;
    }
    if (m.paceStatus === 'behind' || m.paceStatus === 'tight') {
      atRiskCount += 1;
    }

    for (const unit of subject.units) {
      for (const topic of unit.topics) {
        if (topic.status === 'skipped') continue;
        const w = topicWeight(topic, config.progressMode);
        weightedTotal += w;
        weightedCompleted += w * topicCompletionRatio(topic);
      }
    }
  }

  const rawPct = weightedTotal > 0 ? clamp((weightedCompleted / weightedTotal) * 100, 0, 100) : 0;
  const percentCompleted = round1(rawPct);
  const activeCount = totalTopics - subjects.reduce((acc, s) => acc + s.units.reduce((a, u) => a + u.topics.filter((t) => t.status === 'skipped').length, 0), 0);
  const percentLeft = activeCount === 0 ? 0 : round1(Math.max(0, 100 - percentCompleted));

  return {
    totalSubjects: subjects.length,
    completedSubjects,
    totalTopics,
    completedTopics,
    inProgressTopics,
    leftTopics,
    totalHours: round1(totalHours),
    completedHours: round1(completedHours),
    leftHours: round1(leftHours),
    percentCompleted,
    percentLeft,
    totalStudyMinutesLogged,
    atRiskCount,
  };
}

/**
 * Returns effective sub-topics for analytics: if a topic has explicit subtopics,
 * returns them; otherwise synthesizes a 1-item entry representing the topic itself
 * so every syllabus unit & topic is accurately represented in sub-topic analytics.
 */
export function getEffectiveSubtopics(topic: Topic): SubTopic[] {
  if (topic.subtopics && topic.subtopics.length > 0) {
    return topic.subtopics;
  }
  return [
    {
      id: `${topic.id}_self`,
      title: topic.title,
      completed: topic.status === 'completed',
      estimatedHours: topic.estimatedHours,
    },
  ];
}

/**
 * Computes comprehensive sub-topic-wise analytics grouped by syllabus Unit,
 * Topic, Difficulty, and Priority.
 */
export function calculateSubtopicAnalytics(subject: Subject): SubjectSubtopicAnalytics {
  let totalSubtopics = 0;
  let completedSubtopics = 0;
  let totalHours = 0;
  let completedHours = 0;

  const diffBuckets: Record<Topic['difficulty'], { total: number; done: number }> = {
    foundational: { total: 0, done: 0 },
    core: { total: 0, done: 0 },
    advanced: { total: 0, done: 0 },
  };

  const prioBuckets: Record<Topic['priority'], { total: number; done: number }> = {
    high: { total: 0, done: 0 },
    medium: { total: 0, done: 0 },
    low: { total: 0, done: 0 },
  };

  const units: SubtopicUnitBreakdown[] = subject.units.map((unit, idx) => {
    let uTotalSub = 0;
    let uDoneSub = 0;
    let uTotalHrs = 0;
    let uDoneHrs = 0;

    const activeTopics = unit.topics.filter((t) => t.status !== 'skipped');
    const topicBreakdowns = activeTopics.map((topic) => {
      const subs = getEffectiveSubtopics(topic);
      const tTotalSub = subs.length;
      const tDoneSub =
        topic.status === 'completed'
          ? tTotalSub
          : subs.filter((st) => st.completed).length;

      const tHours = Math.max(0, Number.isFinite(topic.estimatedHours) ? topic.estimatedHours : 0);
      const tDoneHrs = tTotalSub > 0 ? tHours * (tDoneSub / tTotalSub) : 0;

      uTotalSub += tTotalSub;
      uDoneSub += tDoneSub;
      uTotalHrs += tHours;
      uDoneHrs += tDoneHrs;

      diffBuckets[topic.difficulty].total += tTotalSub;
      diffBuckets[topic.difficulty].done += tDoneSub;

      prioBuckets[topic.priority].total += tTotalSub;
      prioBuckets[topic.priority].done += tDoneSub;

      return {
        topicId: topic.id,
        title: topic.title,
        status: topic.status,
        difficulty: topic.difficulty,
        priority: topic.priority,
        totalSubtopics: tTotalSub,
        completedSubtopics: tDoneSub,
        percentCompleted: tTotalSub > 0 ? round1((tDoneSub / tTotalSub) * 100) : 0,
        estimatedHours: round1(tHours),
        subtopics: subs,
      };
    });

    totalSubtopics += uTotalSub;
    completedSubtopics += uDoneSub;
    totalHours += uTotalHrs;
    completedHours += uDoneHrs;

    return {
      unitId: unit.id,
      unitCode: unit.code || `Unit ${idx + 1}`,
      unitTitle: unit.title,
      totalTopics: activeTopics.length,
      totalSubtopics: uTotalSub,
      completedSubtopics: uDoneSub,
      remainingSubtopics: Math.max(0, uTotalSub - uDoneSub),
      percentCompleted: uTotalSub > 0 ? round1((uDoneSub / uTotalSub) * 100) : 0,
      totalHours: round1(uTotalHrs),
      completedHours: round1(uDoneHrs),
      topics: topicBreakdowns,
    };
  });

  const toDimList = (
    entries: Array<{ key: string; label: string; data: { total: number; done: number } }>
  ): SubtopicDimensionStat[] =>
    entries.map(({ key, label, data }) => ({
      key,
      label,
      totalSubtopics: data.total,
      completedSubtopics: data.done,
      remainingSubtopics: Math.max(0, data.total - data.done),
      percentCompleted: data.total > 0 ? round1((data.done / data.total) * 100) : 0,
    }));

  const byDifficulty = toDimList([
    { key: 'foundational', label: 'Foundational', data: diffBuckets.foundational },
    { key: 'core', label: 'Core', data: diffBuckets.core },
    { key: 'advanced', label: 'Advanced', data: diffBuckets.advanced },
  ]);

  const byPriority = toDimList([
    { key: 'high', label: 'High Priority', data: prioBuckets.high },
    { key: 'medium', label: 'Medium Priority', data: prioBuckets.medium },
    { key: 'low', label: 'Low Priority', data: prioBuckets.low },
  ]);

  const weakestUnits = [...units]
    .filter((u) => u.totalSubtopics > 0 && u.percentCompleted < 100)
    .sort((a, b) => a.percentCompleted - b.percentCompleted)
    .slice(0, 3);

  return {
    subjectId: subject.id,
    totalSubtopics,
    completedSubtopics,
    remainingSubtopics: Math.max(0, totalSubtopics - completedSubtopics),
    percentCompleted: totalSubtopics > 0 ? round1((completedSubtopics / totalSubtopics) * 100) : 0,
    totalHours: round1(totalHours),
    completedHours: round1(completedHours),
    units,
    byDifficulty,
    byPriority,
    weakestUnits,
  };
}

export function sortAndFilterSubjects(
  subjects: Subject[],
  metricsMap: Record<string, SubjectProgressMetrics>,
  config: Pick<DashboardConfig, 'sortBy' | 'filter'>
): Subject[] {
  const filtered = subjects.filter((s) => {
    const m = metricsMap[s.id];
    if (!m) return true;
    switch (config.filter) {
      case 'completed':
        return m.totalTopics - m.skippedTopics > 0 && m.leftTopics === 0;
      case 'active':
        return m.leftTopics > 0;
      case 'at_risk':
        return m.paceStatus === 'behind' || m.paceStatus === 'tight';
      case 'all':
      default:
        return true;
    }
  });

  return [...filtered].sort((a, b) => {
    const ma = metricsMap[a.id];
    const mb = metricsMap[b.id];
    switch (config.sortBy) {
      case 'pct_left_desc':
        return (mb?.percentLeft ?? 0) - (ma?.percentLeft ?? 0);
      case 'pct_left_asc':
        return (ma?.percentLeft ?? 0) - (mb?.percentLeft ?? 0);
      case 'hours_left':
        return (mb?.leftHours ?? 0) - (ma?.leftHours ?? 0);
      case 'exam_date': {
        const da = ma?.daysUntilExam ?? Number.POSITIVE_INFINITY;
        const db = mb?.daysUntilExam ?? Number.POSITIVE_INFINITY;
        return da - db;
      }
      case 'priority': {
        const score = (s: Subject) => {
          const m = metricsMap[s.id];
          if (!m) return 0;
          const paceBoost = m.paceStatus === 'behind' ? 300 : m.paceStatus === 'tight' ? 150 : 0;
          return paceBoost + m.percentLeft + s.credits * 10;
        };
        return score(b) - score(a);
      }
      case 'name':
      default:
        return a.name.localeCompare(b.name);
    }
  });
}
