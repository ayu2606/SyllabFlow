import type {
  GeneratedNoteSet,
  GeneratedNoteTopic,
  GeneratedNoteUnit,
  NoteDefinition,
  NoteExample,
  NoteScope,
  NoteStyle,
  Subject,
  SubtopicNoteSection,
  SyllabusUnit,
} from '@/types/academic';
import { generateId } from './utils';

export interface NoteGenerationOptions {
  subject: Subject;
  scope: NoteScope;
  unitIds: string[];
  style: NoteStyle;
  includeDefinitions: boolean;
  includeExamples: boolean;
  includeExamTips: boolean;
  includePracticeQuestions: boolean;
  addonInstructions?: string;
  improvementFeedback?: string;
}

const KNOWN_CONCEPT_KB: Array<{
  re: RegExp;
  definition: string;
  explanation: string;
  keyPoints: string[];
  example?: NoteExample;
}> = [
  {
    re: /python basics/i,
    definition:
      'Python is a high-level, interpreted, dynamically typed language designed for readability and rapid development.',
    explanation:
      'Code executes line-by-line via the Python interpreter without a separate manual compilation step. It supports procedural, object-oriented, and functional styles.',
    keyPoints: [
      'Interpreted & cross-platform (CPython executes bytecode on the Python VM).',
      'Uses # for single-line comments and triple quotes """...""" for docstrings.',
      'Rich standard library ("batteries included") with pip for third-party packages.',
    ],
    example: {
      title: 'Hello World & Basic I/O',
      content: `name = input("Enter name: ")\nprint(f"Welcome, {name}!")`,
      explanation: 'Reads text from stdin and formats output cleanly using an f-string.',
    },
  },
  {
    re: /\bsyntax\b/i,
    definition:
      'The formal grammar and structural rules (whitespace indentation, colons, keywords) that define valid Python statements.',
    explanation:
      'Unlike C/Java which use curly braces {}, Python uses consistent 4-space indentation after a colon (:) to define code blocks.',
    keyPoints: [
      'Indentation defines block scope; inconsistent spaces/tabs raise IndentationError.',
      'Statements end at newlines (no semicolons required); identifiers are case-sensitive.',
      'Reserved keywords (if, for, def, class, return) cannot be used as variable names.',
    ],
    example: {
      title: 'Block Indentation Syntax',
      content: `score = 85\nif score >= 50:\n    print("Pass")   # 4 spaces inside block`,
      explanation: 'Colon + 4-space indentation marks the conditional block.',
    },
  },
  {
    re: /data type/i,
    definition:
      'Built-in classification of values determining valid operations, mutability, and memory representation (int, float, str, bool, list, tuple, dict, set, NoneType).',
    explanation:
      'Every value in Python is an object with an identity, a type (checked via type(x)), and a value. Mutable types can be altered in place; immutable types cannot.',
    keyPoints: [
      'Numeric: int (arbitrary precision), float (IEEE-754 double), complex.',
      'Text & Boolean: str (immutable Unicode), bool (True/False), NoneType (None).',
      'Type conversion uses int(), float(), str(), list(), tuple(), set().',
    ],
    example: {
      title: 'Checking & Converting Data Types',
      content: `x = 42          # int\ny = float(x)    # 42.0\nprint(type(x), type("hi"), isinstance(True, bool))`,
      explanation: 'Uses type() and isinstance() to inspect runtime types.',
    },
  },
  {
    re: /\bvariable/i,
    definition:
      'A named reference bound dynamically to an object in memory without explicit type declarations.',
    explanation:
      'Assignment (=) binds a name to an object reference. Reassigning a variable to another type simply rebinds the name to a new object.',
    keyPoints: [
      'Must start with a letter or underscore (_); cannot begin with a digit.',
      'Dynamic typing allows x = 5 followed later by x = "five".',
      'Supports multiple assignment: a, b = 10, 20 and swapping: a, b = b, a.',
    ],
    example: {
      title: 'Dynamic Binding & Swapping',
      content: `a, b = 10, 20\na, b = b, a     # swaps without a temp variable\nprint(a, b)     # 20 10`,
      explanation: 'Tuple unpacking swaps two variables cleanly in one line.',
    },
  },
  {
    re: /control structure/i,
    definition:
      'Constructs (if/elif/else branching and for/while loops with break/continue) that direct the order of statement execution.',
    explanation:
      'Conditionals evaluate boolean expressions to pick execution paths; loops repeat blocks until a sequence ends or a condition turns False.',
    keyPoints: [
      'if / elif / else handles multi-way branching cleanly.',
      'for iterates over sequences/iterables; while loops while condition is True.',
      'break exits the loop immediately; continue skips to the next iteration.',
    ],
    example: {
      title: 'Branching & Loop Control',
      content: `for n in range(1, 6):\n    if n == 3:\n        continue\n    print("Even" if n % 2 == 0 else "Odd", n)`,
      explanation: 'Combines for-loop, continue, and a ternary conditional expression.',
    },
  },
  {
    re: /\blist\b|\blists\b/i,
    definition:
      'An ordered, mutable sequence container written with square brackets [] that permits duplicate and mixed-type elements.',
    explanation:
      'Lists are dynamic arrays supporting O(1) index access, appending, inserting, removing, and sorting in place.',
    keyPoints: [
      'Mutable: elements can be modified (arr[0] = 99), appended, or popped.',
      'Core methods: append(), extend(), insert(), pop(), remove(), sort(), reverse().',
      'List comprehensions [x*x for x in nums] create transformed lists concisely.',
    ],
    example: {
      title: 'List Operations & Comprehension',
      content: `nums = [3, 1, 4]\nnums.append(2)\nnums.sort()                 # [1, 2, 3, 4]\nsquares = [x**2 for x in nums]`,
      explanation: 'Mutates the list in place with append/sort and builds squares cleanly.',
    },
  },
  {
    re: /\btuple\b|\btuples\b/i,
    definition:
      'An ordered, immutable sequence container written with parentheses () used for fixed records and hashable keys.',
    explanation:
      'Once created, a tuple cannot be resized or reassigned element-wise, making it safer for fixed data and faster than lists.',
    keyPoints: [
      'Immutable: attempting t[0] = 5 raises TypeError.',
      'Single-element tuple requires a trailing comma: single = (42,).',
      'Supports packing, unpacking (x, y = point), count(), and index().',
    ],
    example: {
      title: 'Tuple Packing & Unpacking',
      content: `point = (10, 20)\nx, y = point\nsingle = (99,)   # trailing comma required`,
      explanation: 'Unpacks coordinates directly into separate variables.',
    },
  },
  {
    re: /dictionar/i,
    definition:
      'An insertion-ordered key-value hash mapping {key: value} offering O(1) average-case lookup by unique immutable keys.',
    explanation:
      'Dictionaries map hashable keys (strings, numbers, tuples) to arbitrary values, ideal for fast lookups, counts, and JSON-like records.',
    keyPoints: [
      'Keys must be unique and hashable (immutable); values can be any type.',
      'Safe lookup via d.get(key, default) avoids KeyError.',
      'Iterate cleanly using d.keys(), d.values(), and d.items().',
    ],
    example: {
      title: 'Dictionary Lookup & Iteration',
      content: `grades = {"Alice": 91, "Bob": 84}\nprint(grades.get("Charlie", 0))\nfor name, mark in grades.items():\n    print(name, mark)`,
      explanation: 'Uses .get() with a fallback default and .items() for key-value iteration.',
    },
  },
  {
    re: /\bset\b|\bsets\b/i,
    definition:
      'An unordered, mutable collection of unique, hashable elements written with {} or set() supporting mathematical set operations.',
    explanation:
      'Sets automatically deduplicate elements and provide O(1) average membership testing (x in s), union, intersection, and difference.',
    keyPoints: [
      'Empty set must be created with set() (because {} creates an empty dict).',
      'Operations: union (|), intersection (&), difference (-), symmetric difference (^).',
      'Elements must be immutable/hashable; indexing (s[0]) is not supported.',
    ],
    example: {
      title: 'Deduplication & Set Math',
      content: `a = {1, 2, 3, 2}\nb = {3, 4}\nprint(a | b, a & b, a - b)  # {1,2,3,4} {3} {1,2}`,
      explanation: 'Automatically removes duplicate 2 and computes union, intersection, difference.',
    },
  },
  {
    re: /indexing/i,
    definition:
      'Direct position-based element lookup in ordered sequences (str, list, tuple) using zero-based or negative offsets.',
    explanation:
      'Positive indices run 0 to len(seq)-1 from left to right; negative indices run -1 (last element) backward to -len(seq).',
    keyPoints: [
      'seq[0] gets first item; seq[-1] gets last item in O(1) time.',
      'Out-of-bounds access raises IndexError.',
      'Works on lists, tuples, and strings (not unordered sets).',
    ],
    example: {
      title: 'Positive & Negative Indexing',
      content: `word = "PYTHON"\nprint(word[0], word[-1], word[-2])   # P N O`,
      explanation: 'Demonstrates forward zero-based index and reverse negative index.',
    },
  },
  {
    re: /slicing/i,
    definition:
      'Extracting a subsequence from an ordered sequence using seq[start:stop:step] without modifying the original object.',
    explanation:
      'start is inclusive, stop is exclusive, and step controls stride (negative step reverses the sequence). Omitting bounds defaults to start/end.',
    keyPoints: [
      'seq[:n] takes first n items; seq[-n:] takes last n items.',
      'seq[::-1] produces a reversed shallow copy.',
      'Out-of-range slice bounds clamp gracefully without raising IndexError.',
    ],
    example: {
      title: 'Slicing Patterns',
      content: `nums = [10, 20, 30, 40, 50]\nprint(nums[1:4])    # [20, 30, 40]\nprint(nums[::2])    # [10, 30, 50]\nprint(nums[::-1])   # [50, 40, 30, 20, 10]`,
      explanation: 'Covers stop-exclusive range, step=2 striding, and full reversal.',
    },
  },
  {
    re: /iteration/i,
    definition:
      'Traversing elements sequentially over any iterable (list, tuple, dict, set, str, range, file) using loops or iterators.',
    explanation:
      'Python’s for-loop asks an iterable for an iterator via iter() and advances via next() until StopIteration.',
    keyPoints: [
      'Prefer "for item in seq" over manual index counters.',
      'Use enumerate(seq) for (index, value) pairs and zip(a, b) for parallel iteration.',
      'Iterators and generators yield values lazily for memory efficiency.',
    ],
    example: {
      title: 'Enumerate & Zip Iteration',
      content: `names = ["A", "B"]\nscores = [90, 95]\nfor idx, (n, s) in enumerate(zip(names, scores), start=1):\n    print(f"{idx}. {n} -> {s}")`,
      explanation: 'Pairs two lists with zip() while tracking 1-based rank with enumerate().',
    },
  },
];

export function buildSubtopicNoteLocally(
  subtopicTitle: string,
  subjectName: string,
  topicTitle: string,
  opts: {
    style: NoteStyle;
    includeDefinitions: boolean;
    includeExamples: boolean;
    addonInstructions?: string;
  }
): SubtopicNoteSection {
  for (const kb of KNOWN_CONCEPT_KB) {
    if (kb.re.test(subtopicTitle)) {
      const addonNote = opts.addonInstructions?.trim()
        ? ` (Applied focus: ${opts.addonInstructions.trim()})`
        : '';
      return {
        subtopicTitle,
        definition: opts.includeDefinitions ? kb.definition : undefined,
        explanation:
          opts.style === 'cheatsheet'
            ? `${kb.definition}${addonNote}`
            : `${kb.explanation}${addonNote}`,
        keyPoints: kb.keyPoints,
        example: opts.includeExamples ? kb.example : undefined,
      };
    }
  }

  // Domain-aware generic structured subtopic fallback
  const def = `Formal concept in ${subjectName} (${topicTitle}): ${subtopicTitle} — defines its role, core properties, and rules within the syllabus.`;
  return {
    subtopicTitle,
    definition: opts.includeDefinitions ? def : undefined,
    explanation:
      opts.style === 'cheatsheet'
        ? `Quick-recall summary of ${subtopicTitle}: memorize definition, syntax/formula, and edge cases.`
        : `Understand how ${subtopicTitle} operates within ${topicTitle}, when to apply it, and its constraints in ${subjectName}.${opts.addonInstructions?.trim() ? ` Custom focus: ${opts.addonInstructions.trim()}` : ''}`,
    keyPoints: [
      `Core principle & syntax/notation of ${subtopicTitle}.`,
      `Where ${subtopicTitle} fits inside ${topicTitle} and common exam variations.`,
      `Edge cases and differences compared to neighboring concepts.`,
    ],
    example: opts.includeExamples
      ? {
          title: `Worked Example — ${subtopicTitle}`,
          content: `Input / Problem: Given a standard ${subjectName} scenario involving ${subtopicTitle}\nStep 1: State the rule or syntax for ${subtopicTitle}.\nStep 2: Trace execution / calculation step-by-step.\nStep 3: Verify output and edge conditions.`,
          explanation: `Exam-ready template illustrating ${subtopicTitle}.`,
        }
      : undefined,
  };
}

export function generateNotesLocally(opts: NoteGenerationOptions): GeneratedNoteSet {
  const targetUnits: SyllabusUnit[] =
    opts.scope === 'all_units'
      ? opts.subject.units
      : opts.subject.units.filter((u) => opts.unitIds.includes(u.id));

  const effectiveUnits = targetUnits.length > 0 ? targetUnits : opts.subject.units;
  const now = new Date().toISOString();

  const noteUnits: GeneratedNoteUnit[] = effectiveUnits.map((unit, uIdx) => {
    const unitCode = unit.code || `Unit ${uIdx + 1}`;
    const topics: GeneratedNoteTopic[] = unit.topics
      .filter((t) => t.status !== 'skipped')
      .map((topic) => {
        const subs = topic.subtopics?.map((s) => s.title) ?? [];

        const subtopicNotes: SubtopicNoteSection[] = subs.map((stTitle) =>
          buildSubtopicNoteLocally(stTitle, opts.subject.name, topic.title, {
            style: opts.style,
            includeDefinitions: opts.includeDefinitions,
            includeExamples: opts.includeExamples,
            addonInstructions: opts.addonInstructions,
          })
        );

        const summary =
          opts.style === 'cheatsheet'
            ? `Rapid-recall guide for ${topic.title}${subs.length ? ` covering all ${subs.length} sub-topics: ${subs.join(', ')}` : ''}.`
            : opts.style === 'qa'
              ? `Exam Q&A coverage of ${topic.title}${subs.length ? ` across ${subs.length} sub-topics (${subs.join(', ')})` : ''}.`
              : opts.style === 'detailed'
                ? `Comprehensive walkthrough of ${topic.title} in ${unit.title}${subs.length ? `, breaking down all ${subs.length} syllabus sub-topics in full detail below` : ''}.`
                : `Concise structured notes for ${topic.title}${subs.length ? ` covering every syllabus sub-topic (${subs.length} items) below` : ''}.`;

        const definitions: NoteDefinition[] = opts.includeDefinitions
          ? subtopicNotes.length > 0
            ? subtopicNotes
                .filter((sn) => Boolean(sn.definition))
                .map((sn) => ({ term: sn.subtopicTitle, definition: sn.definition! }))
            : [
                {
                  term: topic.title,
                  definition: `Core concept in ${opts.subject.name}: ${topic.title}.`,
                },
              ]
          : [];

        const keyPoints: string[] = [
          ...(topic.notes?.trim() ? [`Your saved study note: ${topic.notes.trim()}`] : []),
          ...(subtopicNotes.length > 0
            ? [`Covers all ${subtopicNotes.length} syllabus sub-topics sequentially.`]
            : [`Master ${topic.title} (${topic.difficulty}, est. ${topic.estimatedHours}h).`]),
          ...(opts.addonInstructions?.trim()
            ? [`Custom addon applied: ${opts.addonInstructions.trim()}`]
            : []),
        ];

        const examples: NoteExample[] =
          opts.includeExamples && subtopicNotes.length === 0
            ? [
                {
                  title: `Worked Example — ${topic.title}`,
                  content: `Step 1: Identify inputs/constraints for ${topic.title}.\nStep 2: Apply core principle or syntax.\nStep 3: Verify boundary cases.`,
                  explanation: `Structured approach for ${topic.title}.`,
                },
              ]
            : [];

        const examTips: string[] = opts.includeExamTips
          ? [
              `Prioritize ${topic.priority.toUpperCase()}-yield questions on ${topic.title}; practice tracing outputs and boundary cases cleanly.`,
              ...(opts.improvementFeedback?.trim()
                ? [`Refinement applied: ${opts.improvementFeedback.trim()}`]
                : []),
            ]
          : [];

        const practiceQuestions = opts.includePracticeQuestions
          ? [
              ...(subs.length > 0
                ? subs.slice(0, 3).map((s) => `Define ${s} and write a concrete example illustrating its behavior.`)
                : [`Define ${topic.title} and illustrate with a concrete example.`]),
              ...(subs.length >= 2
                ? [`Compare and contrast ${subs[0]} vs ${subs[1]} with real use cases.`]
                : []),
            ]
          : undefined;

        return {
          topicTitle: topic.title,
          subtopicsCovered: subs,
          summary,
          definitions,
          keyPoints,
          examples,
          subtopicNotes: subtopicNotes.length > 0 ? subtopicNotes : undefined,
          examTips,
          practiceQuestions,
        };
      });

    return {
      unitId: unit.id,
      unitCode,
      unitTitle: unit.title,
      overview: `Structured ${opts.style} notes for ${unitCode}: ${unit.title} (${topics.length} topic${topics.length === 1 ? '' : 's'}).`,
      topics,
    };
  });

  const scopeLabel =
    opts.scope === 'single_unit' && effectiveUnits[0]
      ? `${effectiveUnits[0].code || 'Unit'}: ${effectiveUnits[0].title}`
      : opts.scope === 'selected_units'
        ? `${effectiveUnits.length} Selected Units`
        : 'Complete Subject Notes';

  const history = opts.improvementFeedback?.trim() ? [opts.improvementFeedback.trim()] : [];

  return {
    id: generateId('notes'),
    subjectId: opts.subject.id,
    subjectCode: opts.subject.code,
    subjectName: opts.subject.name,
    title: `${opts.subject.code} — ${scopeLabel}`,
    style: opts.style,
    scope: opts.scope,
    unitIds: effectiveUnits.map((u) => u.id),
    includeDefinitions: opts.includeDefinitions,
    includeExamples: opts.includeExamples,
    includeExamTips: opts.includeExamTips,
    includePracticeQuestions: opts.includePracticeQuestions,
    addonInstructions: opts.addonInstructions?.trim() || undefined,
    improvementHistory: history.length > 0 ? history : undefined,
    providerUsed: 'local:structured-note-maker',
    usedFallback: false,
    units: noteUnits,
    createdAt: now,
    updatedAt: now,
  };
}
