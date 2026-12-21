import { describe, expect, it } from 'vitest';
import { generateNotesLocally } from '@/lib/notes-generator';
import { buildNotesPdfDocument } from '@/lib/notes-pdf';
import {
  chunkHasUnitHeading,
  convertInlineMathForPdf,
  dedupeUnitHeadings,
  isLikelyInlineMath,
  latexToPdfText,
  normalizeProseMath,
} from '@/lib/notes-markdown';
import { buildNotePrompt } from '../../server/note-prompts';
import { AcademicDatabase } from '../../server/db';
import { createEmptyState } from '@/lib/storage';
import type { Subject } from '@/types/academic';

const sampleSubject: Subject = {
  id: 'sub_py',
  code: 'PY-2025',
  name: 'Programming in Python',
  credits: 4,
  color: '#4f46e5',
  targetReadiness: 85,
  studyMinutesLogged: 0,
  createdAt: '2026-12-21T00:00:00Z',
  updatedAt: '2026-12-21T00:00:00Z',
  roadmap: [],
  units: [
    {
      id: 'u1',
      code: 'Unit 1',
      title: 'Introduction & Data Structures',
      topics: [
        {
          id: 't1',
          title: 'Introduction & Data Structures',
          status: 'todo',
          difficulty: 'foundational',
          priority: 'high',
          estimatedHours: 4,
          subtopics: [
            { id: 'st1', title: 'Python basics', completed: false },
            { id: 'st2', title: 'lists', completed: false },
            { id: 'st3', title: 'dictionaries', completed: false },
          ],
          resources: [],
        },
      ],
    },
    {
      id: 'u2',
      code: 'Unit 2',
      title: 'Functions & File Handling',
      topics: [
        {
          id: 't2',
          title: 'Functions & File I/O',
          status: 'todo',
          difficulty: 'core',
          priority: 'medium',
          estimatedHours: 3,
          subtopics: [{ id: 'st4', title: 'Function definitions', completed: false }],
          resources: [],
        },
      ],
    },
  ],
};

describe('AI Note Maker & PDF Exporter', () => {
  it('generates unit-wise concise notes with definitions, examples, and optional addon', () => {
    const noteSet = generateNotesLocally({
      subject: sampleSubject,
      scope: 'single_unit',
      unitIds: ['u1'],
      style: 'concise',
      includeDefinitions: true,
      includeExamples: true,
      includeExamTips: true,
      includePracticeQuestions: true,
      addonInstructions: 'Include Python 3 code snippets and time complexities',
    });

    expect(noteSet.units.length).toBe(1);
    expect(noteSet.units[0].unitCode).toBe('Unit 1');
    const topicNote = noteSet.units[0].topics[0];
    expect(topicNote.subtopicsCovered).toEqual([
      'Python basics',
      'lists',
      'dictionaries',
    ]);
    expect(topicNote.subtopicNotes?.length).toBe(3);
    expect(topicNote.subtopicNotes?.map((s) => s.subtopicTitle)).toEqual([
      'Python basics',
      'lists',
      'dictionaries',
    ]);
    expect(topicNote.subtopicNotes?.[1].definition).toBeTruthy();
    expect(topicNote.subtopicNotes?.[1].example?.content).toContain('append');
    expect(topicNote.definitions.length).toBeGreaterThanOrEqual(3);
    expect(noteSet.addonInstructions).toContain('Python 3 code snippets');
  });

  it('generates complete all-units notes and builds a valid multi-section PDF document', () => {
    const noteSet = generateNotesLocally({
      subject: sampleSubject,
      scope: 'all_units',
      unitIds: [],
      style: 'detailed',
      includeDefinitions: true,
      includeExamples: true,
      includeExamTips: true,
      includePracticeQuestions: false,
      improvementFeedback: 'Make Unit 2 examples clearer',
    });

    expect(noteSet.units.length).toBe(2);
    expect(noteSet.improvementHistory).toEqual(['Make Unit 2 examples clearer']);

    const doc = buildNotesPdfDocument(noteSet);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const pdfBytes = doc.output('arraybuffer');
    expect(pdfBytes.byteLength).toBeGreaterThan(1000);
  });

  it('persists generated notes in SQLite generated_notes table', () => {
    const db = new AcademicDatabase(':memory:');
    try {
      const state = createEmptyState();
      state.onboardingCompleted = true;
      state.subjects = [sampleSubject];
      const noteSet = generateNotesLocally({
        subject: sampleSubject,
        scope: 'all_units',
        unitIds: [],
        style: 'concise',
        includeDefinitions: true,
        includeExamples: true,
        includeExamTips: true,
        includePracticeQuestions: false,
      });
      state.generatedNotes = [noteSet];

      db.saveState(state);
      const loaded = db.loadState();
      expect(loaded?.generatedNotes?.length).toBe(1);
      expect(loaded?.generatedNotes?.[0].title).toBe(noteSet.title);
      expect(loaded?.generatedNotes?.[0].units.length).toBe(2);
    } finally {
      db.close();
    }
  });

  it('uses all 4 specialized user prompts and injects domain + subtopics', () => {
    const styles = ['detailed', 'concise', 'cheatsheet', 'qa'] as const;
    const expectedMarkers = [
      'AI Detailed Study Guide',
      'Core Requirements',
      'Last-Minute Revision',
      'Section E: Important Viva Questions',
    ];
    const markers = {
      detailed: '14. Topic summary and key takeaways.',
      concise: 'Remove repetition, filler content',
      cheatsheet: 'G. Memory Tricks',
      qa: 'Section E: Important Viva Questions',
    };
    void expectedMarkers;

    for (const style of styles) {
      const built = buildNotePrompt({
        style,
        subjectName: 'Programming in Python',
        subjectCode: 'PY-2025',
        syllabusOutline: 'Unit 1: Lists, Tuples, Dictionaries, Sets',
        includeDefinitions: true,
        includeExamples: true,
        includeExamTips: true,
        includePracticeQuestions: true,
        addonInstructions: 'Add comparison tables',
      });
      expect(built.userPrompt).toContain('Programming in Python (PY-2025)');
      expect(built.userPrompt).toContain('Unit 1: Lists, Tuples, Dictionaries, Sets');
      expect(built.userPrompt).toContain('Add comparison tables');
      expect(built.userPrompt).toContain(markers[style]);
    }

    // Markdown PDF rendering check
    const mdNote = generateNotesLocally({
      subject: sampleSubject,
      scope: 'single_unit',
      unitIds: ['u1'],
      style: 'concise',
      includeDefinitions: true,
      includeExamples: true,
      includeExamTips: true,
      includePracticeQuestions: false,
    });
    mdNote.markdown = `# Unit 1\n\n## Lists vs Tuples\n\n| Feature | List | Tuple |\n| --- | --- | --- |\n| Mutable | Yes | No |\n\n\`\`\`python\nx = [1, 2, 3]\nprint(x[0:2])\n\`\`\``;
    const doc = buildNotesPdfDocument(mdNote);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });

  it('deduplicates exact and near-duplicate unit headings without touching code blocks', () => {
    const raw = [
      '# Unit 1: Introduction to the Computer Ecosystem',
      '',
      '# Unit 1: Introduction to the Computer Ecosystem',
      '',
      '## Topic: Hardware-Software Interaction',
      '',
      '---',
      '',
      '# Unit 3: Networking Basics',
      '',
      '# Unit 3: Networking Basics: Protocols and IP',
      '',
      '```bash',
      '# Unit 3: comment inside code',
      '# Unit 3: comment inside code',
      '```',
    ].join('\n');

    const cleaned = dedupeUnitHeadings(raw);
    expect(cleaned.match(/# Unit 1: Introduction to the Computer Ecosystem/g)?.length).toBe(1);
    expect(cleaned.match(/^# Unit 3: Networking/gm)?.length).toBe(1);
    expect(cleaned).toContain('# Unit 3: Networking Basics: Protocols and IP');
    // Code block comments untouched
    expect(cleaned.match(/# Unit 3: comment inside code/g)?.length).toBe(2);

    expect(
      chunkHasUnitHeading(
        '# Unit 5: Cybersecurity - Secure Computing Principles\n\nBody',
        'Unit 5',
        'Cybersecurity'
      )
    ).toBe(true);
    expect(
      chunkHasUnitHeading('## Topic: Overview\n\nBody', 'Unit 5', 'Cybersecurity')
    ).toBe(false);
  });

  it('converts LaTeX math cleanly for PDF while preserving currency strings', () => {
    expect(latexToPdfText('\\text{Risk} = \\text{Threat} \\times \\text{Vulnerability} \\times \\text{Asset Value}')).toBe(
      'Risk = Threat x Vulnerability x Asset Value'
    );
    expect(latexToPdfText('EAT = (1 - p) \\times m + p \\times s')).toBe(
      'EAT = (1 - p) x m + p x s'
    );
    expect(latexToPdfText('\\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}')).toBe(
      '(-b ± sqrt(b^2 - 4ac))/(2a)'
    );
    expect(latexToPdfText('A = \\begin{bmatrix} 1 & 2 \\\\ 3 & 4 \\end{bmatrix}')).toBe(
      'A = [ 1, 2; 3, 4 ]'
    );
    expect(latexToPdfText('\\nabla f(x, y) = \\left(\\frac{\\partial f}{\\partial x}, \\frac{\\partial f}{\\partial y}\\right)')).toContain(
      'nabla f(x, y)'
    );
    expect(latexToPdfText('A \\mathbf{v} = \\lambda \\mathbf{v}')).toBe('A v = lambda v');

    // Currency guards
    expect(isLikelyInlineMath('100,000', ' ')).toBe(false);
    expect(isLikelyInlineMath('5 and ', '')).toBe(false);
    expect(isLikelyInlineMath('P', ')')).toBe(true);
    expect(
      convertInlineMathForPdf('Asset Value: $100,000 and $200,000; formula $E(P, K) = C$')
    ).toBe('Asset Value: $100,000 and $200,000; formula E(P, K) = C');
    expect(
      convertInlineMathForPdf('**Application Data** $\\rightarrow$ **Segment**')
    ).toBe('**Application Data** -> **Segment**');

    // PDF export with duplicate headings, display/inline math, and nested bullets
    const note = generateNotesLocally({
      subject: sampleSubject,
      scope: 'all_units',
      unitIds: [],
      style: 'detailed',
      includeDefinitions: true,
      includeExamples: true,
      includeExamTips: true,
      includePracticeQuestions: false,
    });
    note.markdown = [
      '# Unit 1: Math & Security',
      '',
      '# Unit 1: Math & Security',
      '',
      '## Topic: Linear Algebra & Risk',
      '',
      'If $p$ is the fault rate:',
      '$EAT = (1 - p) \\times m + p \\times s$',
      '',
      '$$',
      '\\text{Risk} = \\text{Threat} \\times \\text{Vulnerability} \\times \\text{Asset Value}',
      '$$',
      '',
      '$$A \\mathbf{v} = \\lambda \\mathbf{v}$$',
      '',
      '* **Plaintext ($P$):** Original data worth $100,000.',
      '  * **Nested ($C$):** Ciphertext with $E(P, K) = C$',
    ].join('\n');

    const doc = buildNotesPdfDocument(note);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    expect(doc.output('arraybuffer').byteLength).toBeGreaterThan(1000);
  });

  it('unwraps prose-only math wrappers while keeping real formulas intact', () => {
    const sample = [
      'binary code ($0$s and $1$s) that the CPU can process.',
      'Data flow: $Input \\rightarrow Buffer \\rightarrow CPU \\rightarrow Memory$',
      'Scan Code (e.g., $0x1E$ for A) at $60\\text{ Hz}$ or $144\\text{ Hz}$.',
      '* **Application Data** $\\rightarrow$ **Segment**',
      'Formula: $EAT = (1 - p) \\times m + p \\times s$',
      'Asset Value: $100,000',
    ].join('\n');

    const clean = normalizeProseMath(sample);
    expect(clean).toContain('binary code (0s and 1s)');
    expect(clean).toContain('Data flow: Input → Buffer → CPU → Memory');
    expect(clean).toContain('`0x1E`');
    expect(clean).toContain('60 Hz or 144 Hz');
    expect(clean).toContain('**Application Data** → **Segment**');
    // Real math and currency untouched
    expect(clean).toContain('$EAT = (1 - p) \\times m + p \\times s$');
    expect(clean).toContain('$100,000');
  });
});
