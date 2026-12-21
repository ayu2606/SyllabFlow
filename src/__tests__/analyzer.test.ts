import { describe, expect, it } from 'vitest';
import { analyzeSyllabusLocally, splitSyllabusIntoSubjects } from '@/lib/analyzer-local';
import {
  buildYouTubeLinksForTopic,
  isYouTubeUrl,
  matchResourcesForTopic,
  WORLD_CLASS_RESOURCES,
} from '@/lib/resources-catalog';

const SAMPLE_TEST_SYLLABUS = `CS301 Data Structures & Algorithms (4 Credits)
UNIT 1: Foundations & Linear Structures (20%)
- Asymptotic Notations & Big-O Complexity Analysis (2 hrs)
- Arrays, Dynamic Arrays & Two-Pointer Patterns (2 hrs)
- Linked Lists: Singly, Doubly, Circular (3 hrs)

UNIT 2: Trees, Heaps & Hashing (25%)
- Binary Trees & Traversals (3 hrs)
- Binary Search Trees & AVL Trees (3 hrs)
- Hash Tables & Collision Resolution (2 hrs)

UNIT 3: Graph Algorithms (25%)
- BFS & DFS Traversals (2.5 hrs)
- Shortest Path: Dijkstra, Bellman-Ford (3.5 hrs)
- Minimum Spanning Tree: Kruskal & Prim (3 hrs)

UNIT 4: Dynamic Programming & Greedy (30%)
- Greedy Strategy & Huffman Coding (2.5 hrs)
- 1D & 2D Dynamic Programming: Knapsack, LCS (4 hrs)`;

describe('local syllabus analyzer', () => {
  it('parses structured multi-unit syllabus with code, credits, roadmap, and resources', () => {
    const result = analyzeSyllabusLocally({
      rawText: SAMPLE_TEST_SYLLABUS,
      weeksAvailable: 6,
    });

    expect(result.subjectCode).toBe('CS301');
    expect(result.credits).toBe(4);
    expect(result.units.length).toBe(4);
    expect(result.roadmap.length).toBeGreaterThanOrEqual(3);

    const totalTopics = result.units.reduce((acc, u) => acc + u.topics.length, 0);
    expect(totalTopics).toBeGreaterThanOrEqual(10);

    for (const unit of result.units) {
      for (const topic of unit.topics) {
        expect(topic.resources.length).toBeGreaterThan(0);
        expect(topic.resources[0].url).toMatch(/^https?:\/\//);
      }
    }
  });

  it('handles unstructured bullet or comma-separated syllabus gracefully', () => {
    const result = analyzeSyllabusLocally({
      rawText: 'Machine Learning Basics\nLinear Regression, Logistic Regression, Decision Trees, Neural Networks, Backpropagation',
      subjectName: 'ML 101',
    });
    expect(result.subjectName).toBe('ML 101');
    expect(result.units.length).toBeGreaterThanOrEqual(1);
    expect(result.units[0].topics.length).toBeGreaterThanOrEqual(4);
  });

  it('matches domain-relevant world-class resources', () => {
    const osRes = matchResourcesForTopic('Virtual Memory & Paging', 'Operating Systems');
    expect(osRes.some((r) => r.url.includes('OSTEP') || r.provider.includes('MIT') || r.provider.includes('NPTEL'))).toBe(true);

    const dbmsRes = matchResourcesForTopic('B+ Tree Indexing & ACID Transactions', 'DBMS');
    expect(dbmsRes.some((r) => r.url.includes('15445') || r.url.includes('use-the-index-luke'))).toBe(true);
  });

  it('keeps single-subject syllabus as one chunk', () => {
    const sections = splitSyllabusIntoSubjects(SAMPLE_TEST_SYLLABUS);
    expect(sections.length).toBe(1);
  });

  it('splits combined multi-subject syllabus PDFs into individual subjects', () => {
    const combined = `CS301 Data Structures & Algorithms
UNIT 1: Arrays & Lists
- Arrays, Linked Lists, Stacks
UNIT 2: Trees & Graphs
- Binary Trees, BFS, DFS

CS302 Operating Systems
UNIT 1: Processes & Threads
- PCB, Context Switching, CPU Scheduling
UNIT 2: Memory Management
- Paging, Virtual Memory, LRU`;

    const sections = splitSyllabusIntoSubjects(combined);
    expect(sections.length).toBe(2);
    expect(sections[0].rawText).toContain('Arrays');
    expect(sections[1].hintCode).toBe('CS302');
    expect(sections[1].rawText).toContain('Virtual Memory');
  });

  it('includes YouTube videos and playlists in catalog and syllabus matches', () => {
    const ytEntries = WORLD_CLASS_RESOURCES.filter(
      (r) => isYouTubeUrl(r.url) && (r.type === 'video' || r.type === 'playlist')
    );
    expect(ytEntries.length).toBeGreaterThanOrEqual(8);

    const dsaMatches = matchResourcesForTopic('Dynamic Programming', 'DSA', 'Unit 4', 4);
    expect(dsaMatches.some((r) => isYouTubeUrl(r.url))).toBe(true);

    const topicYt = buildYouTubeLinksForTopic('Bankers Algorithm', 'Operating Systems');
    expect(topicYt.length).toBe(2);
    expect(topicYt.map((r) => r.type)).toEqual(['video', 'playlist']);
    expect(topicYt.every((r) => isYouTubeUrl(r.url))).toBe(true);
  });

  it('extracts structured subtopics from syllabus lines with colons or parentheses', () => {
    const parsed = analyzeSyllabusLocally({
      rawText: `CS302 Operating Systems
UNIT 1: Processes & Scheduling
- CPU Scheduling Algorithms: FCFS, SJF, Round Robin, Priority, MLFQ
- Binary Tree Traversals (Inorder, Preorder, Postorder, Level Order)`,
    });

    const topics = parsed.units[0].topics;
    expect(topics[0].title).toBe('CPU Scheduling Algorithms');
    expect(topics[0].subtopics?.map((s) => s.title)).toEqual([
      'FCFS',
      'SJF',
      'Round Robin',
      'Priority',
      'MLFQ',
    ]);
    expect(topics[1].title).toBe('Binary Tree Traversals');
    expect(topics[1].subtopics?.length).toBe(4);
  });

  it('unwraps wrapped PDF lines, strips CO/Bloom rows, and preserves exact verbatim subtopics', () => {
    const pythonSyllabus = `Python Programming
Unit-1: Introduction & Data Structures
Python basics, syntax, data types, variables, control
structures, lists, tuples, dictionaries, sets, indexing,
slicing, iteration
9 CO1 1 – 3 Understand
Unit-2: Functions,
Lambda expressions, recursion, modules`;

    const parsed = analyzeSyllabusLocally({ rawText: pythonSyllabus });
    const unit1 = parsed.units[0];
    expect(unit1.title).toBe('Introduction & Data Structures');
    expect(unit1.topics.length).toBe(1);
    expect(unit1.topics[0].subtopics?.map((s) => s.title)).toEqual([
      'Python basics',
      'syntax',
      'data types',
      'variables',
      'control structures',
      'lists',
      'tuples',
      'dictionaries',
      'sets',
      'indexing',
      'slicing',
      'iteration',
    ]);
    // Ensure table metadata row "9 CO1 1 – 3 Understand" was NOT turned into a topic
    expect(unit1.topics.some((t) => /CO1|Understand/i.test(t.title))).toBe(false);
    expect(parsed.units[1].title).toBe('Functions');
  });
});
