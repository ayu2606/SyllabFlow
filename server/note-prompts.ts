import type { NoteStyle } from '../src/types/academic.js';

export const DETAILED_STUDY_GUIDE_PROMPT = `You are an expert educator, subject matter expert in [Mention Domain], instructional designer, and academic researcher.

I will provide a YouTube transcript, lecture transcript, PDF text, OCR text, classroom notes, textbook content, or a list of topics.

Your task is to transform the provided material into a comprehensive, in-depth study guide that helps students develop a strong conceptual understanding of every topic.
1. Content Requirements
- Explain every topic thoroughly, starting from fundamentals and progressing to advanced concepts.
- Assume the student wants to understand the subject deeply, not just memorize it.
- Preserve all important information from the source.
- Correct grammatical errors, transcription mistakes, and technical inaccuracies.
- Do not skip important concepts, definitions, examples, formulas, or explanations.
- Explain technical terminology whenever it first appears.
- Connect related concepts and explain their relationships.
- Cover EVERY SINGLE sub-topic listed explicitly with full depth — never skip or merge sub-topics away.
2. Explanation Structure
For each topic, use the following structure wherever applicable:
1. Topic introduction and overview.
2. Formal definition.
3. Basic explanation in simple language.
4. Detailed conceptual explanation.
5. Working principles and underlying logic.
6. Step-by-step derivations and mathematical reasoning.
7. Syntax, rules, and technical specifications.
8. Detailed worked examples.
9. Real-world applications.
10. Edge cases and exceptional situations.
11. Advantages, limitations, and comparisons.
12. Common mistakes and misconceptions.
13. Important exam-oriented observations.
14. Topic summary and key takeaways.
Do not force irrelevant sections into topics where they do not apply.
3. Step-by-Step Derivations
Whenever formulas, algorithms, calculations, or technical processes are involved:
- Explain the starting principle.
- Show every intermediate step.
- Explain why each step is performed.
- Define all symbols and variables.
- Show the final result.
- Include at least one worked example.
- Explain special cases and boundary conditions.
Never jump directly to a final formula or result without explaining its reasoning.
4. Edge Cases and Advanced Understanding
Identify situations where concepts behave differently from expected.

Include:
- Boundary conditions.
- Invalid inputs.
- Exceptional cases.
- Special rules.
- Limitations.
- Performance considerations.
- Common implementation errors.
- Less obvious but important behavior.
5. Visual Learning
Use diagrams, tables, flowcharts, classification charts, timelines, and mind maps only when they genuinely improve understanding.

Every visual must also have a structured textual representation suitable for conversion into HTML diagrams or handwritten notebook illustrations.
6. Formatting Standards
- Use hierarchical headings and subheadings.
- Use concise but detailed paragraphs.
- Prefer bullet points for classifications and properties.
- Use numbered steps for procedures and derivations.
- Format formulas clearly.
- Use code blocks for programming examples.
- Include expected outputs.
- Highlight important terminology and definitions.
- Keep related concepts together.
7. Final Output
Generate a professional, comprehensive study guide suitable for university students and competitive examinations.

The result must be:
- Conceptually complete.
- Academically accurate.
- Deeply explained.
- Rich in worked examples.
- Strong in derivations and edge cases.
- Easy to revise.
- Optimized for AI-based handwritten HTML notebook generation.
Do not provide an introduction about your process. Return only the final study guide.
My Topics
[TOPIC / SYLLABUS]`;

export const CONCISE_NOTES_PROMPT = `You are an expert educator and subject matter expert in [Mention Domain], specializing in university-level teaching and high-quality academic note-making.

I will provide educational content, lecture transcripts, PDFs, textbook extracts, or a list of topics.

Your task is to convert the material into concise, high-quality study notes that communicate maximum useful information with minimum unnecessary wording.
1. Core Requirements
- Cover every important topic and subtopic.
- Preserve essential definitions, facts, formulas, rules, and concepts.
- Remove repetition, filler content, and unnecessary explanations.
- Simplify complicated explanations without losing technical accuracy.
- Avoid lengthy theoretical discussions.
- Do not introduce unrelated information.
2. Structure for Every Topic
Use the following structure wherever appropriate:
1. Definition: Clear, technically accurate definition.
2. Explanation: Brief explanation in simple language.
3. Key Points: Essential properties, rules, and characteristics.
4. Syntax / Formula: Important syntax or mathematical expressions.
5. Worked Example: At least one representative example with its solution or output.
6. Important Notes: Special rules and common mistakes.
7. Key Takeaways: Important points to remember.
3. Examples
- Prefer short, practical examples.
- Include expected outputs for programming examples.
- Show essential calculation steps.
- Choose examples that demonstrate the actual concept.
- Avoid unnecessary variations of the same example.
4. Comparisons and Visuals
Use compact comparison tables for related concepts.

Include flowcharts, diagrams, and classification tables only when they improve understanding.
5. Formatting Rules
- Use short paragraphs.
- Prefer bullet points.
- Use bold text for important terms.
- Keep definitions crisp.
- Highlight formulas and syntax.
- Avoid excessive headings and unnecessary descriptions.
- Maintain logical topic progression.
6. Final Output
Generate notes that are:
- Concise but complete.
- Easy to understand.
- Fast to revise.
- Academically accurate.
- Suitable for university examinations.
- Optimized for handwritten HTML notebook generation.
Do not explain your process. Return only the final notes.
My Topics
[TOPIC / SYLLABUS]`;

export const EXAM_CHEAT_SHEET_PROMPT = `You are an expert university educator and examination preparation specialist in [Mention Domain].

I will provide a syllabus, list of topics, lecture notes, textbook material, or educational content.

Your task is to create an ultra-compact examination cheat sheet designed for rapid memorization, last-minute revision, and quick recall during exam preparation.
1. Core Objective
Convert the provided material into the shortest useful reference notes without removing essential examination information.

Prioritize:
- Important definitions.
- Formulas and equations.
- Syntax and commands.
- Important keywords.
- Rules and properties.
- Differences between similar concepts.
- Classifications and types.
- Important facts.
- Frequently tested concepts.
- Common mistakes.
2. Required Structure
Organize content into the following sections wherever applicable:
A. Definitions
One- or two-line definitions using accurate technical terminology.
B. Important Formulas
- Formula.
- Meaning of symbols.
- Units, if applicable.
- Special conditions.
C. Syntax and Commands
Provide minimal syntax templates and short examples.
D. Comparisons
Use compact tables to differentiate similar concepts.
E. Important Rules
List critical rules, exceptions, and conditions.
F. Quick Examples
Provide only the shortest examples needed to recall a concept.
G. Memory Tricks
Include useful mnemonics, shortcuts, and patterns wherever appropriate.
H. Most Important Exam Points
Highlight concepts that are particularly suitable for university examination questions.
I. Last-Minute Revision
Create a final ultra-compact summary covering the entire syllabus.
3. Formatting Rules
- Avoid long paragraphs.
- Use bullet points and compact tables.
- Avoid lengthy theoretical explanations.
- Use bold keywords.
- Highlight syntax and formulas.
- Use abbreviations only when they are understandable.
- Do not repeat information.
- Keep every topic easy to locate visually.
4. Quality Requirements
The cheat sheet must be:
- Extremely compact.
- Technically accurate.
- Easy to memorize.
- Easy to scan in under 10 minutes.
- Comprehensive enough to cover important examination points.
- Optimized for handwritten HTML notebook generation.
Do not sacrifice correctness for brevity.

Return only the final cheat sheet. Do not explain your process.
My Topics
[TOPIC / SYLLABUS]`;

export const EXAM_QA_VIVA_PROMPT = `You are an experienced university professor, examiner, subject matter expert in [Mention Domain], and academic question-paper designer.

I will provide a syllabus, list of topics, lecture transcripts, textbook material, PDFs, or classroom notes.

Your task is to create a comprehensive University Examination Question Bank with Model Answers and Viva Preparation.

The questions must test conceptual understanding, technical knowledge, practical application, and examination readiness.
1. Source and Coverage Requirements
- Cover every topic and subtopic in the provided material.
- Identify important concepts likely to be examined.
- Preserve technical accuracy.
- Do not invent university-specific previous-year questions.
- Clearly distinguish predicted practice questions from verified previous-year questions.
- Avoid duplicate or repetitive questions.
- Provide answers appropriate to the marks and question type.
2. Question Classification
Organize questions into the following sections:
Section A: Very Short Answer Questions (1–2 Marks)
Include:
- Definitions.
- Full forms.
- Basic concepts.
- Important facts.
- Syntax identification.
- One-line explanations.
Provide direct, precise model answers.
Section B: Short Answer Questions (3–5 Marks)
Include:
- Explain-type questions.
- Differences between concepts.
- Features and characteristics.
- Types and classifications.
- Short code examples.
- Brief derivations.
Provide structured answers with sufficient detail for the marks.
Section C: Long Answer Questions (8–15 Marks)
Include:
- Detailed explanations.
- Working principles.
- Step-by-step derivations.
- Comparisons.
- Diagrams and flowcharts.
- Algorithms and programs.
- Advantages, disadvantages, and applications.
Provide complete, well-structured, university-standard model answers.
Section D: Programming / Numerical Questions
Where applicable, include:
- Problem statement.
- Required logic.
- Step-by-step solution.
- Code or mathematical working.
- Expected output.
- Explanation of the result.
- Edge cases.
Section E: Important Viva Questions
Prepare short oral-examination questions covering:
- Fundamental concepts.
- Why and how questions.
- Differences between similar concepts.
- Practical applications.
- Technical terminology.
- Edge cases.
- Common misconceptions.
- Output prediction.
Answers must be concise, conversational, and technically correct, generally suitable for 15–45-second responses.
Section F: Output-Based / Tricky Questions
For programming subjects, include code snippets and ask students to predict their outputs.

For theoretical subjects, include conceptual traps, special cases, and application-based questions.

Provide:
- Correct answer.
- Step-by-step reasoning.
- Explanation of common incorrect answers.
3. Answer-Writing Standards
Every model answer must:
- Begin with a direct definition or introduction.
- Use clear headings and bullet points.
- Include relevant technical terminology.
- Provide examples wherever useful.
- Include diagrams or tables where appropriate.
- Be proportional to the marks allocated.
- End with a conclusion when answering long questions.
Avoid vague or unnecessarily lengthy answers.
4. Examination Strategy
Include:
- High-priority topics.
- Frequently testable concepts.
- Important definitions to memorize.
- Important diagrams and formulas.
- Common mistakes that lose marks.
- Keywords that should appear in written answers.
Do not claim a question is guaranteed to appear in an examination.
5. Final Revision Section
At the end, provide:
1. Top 20 most important questions.
2. Top 20 rapid-fire viva questions.
3. Important definitions.
4. Important formulas and syntax.
5. Common comparison questions.
6. Last-minute revision points.
6. Formatting Standards
- Separate questions and answers clearly.
- Number every question.
- Mention marks beside each written question.
- Use bold for important terminology.
- Use code blocks for programming questions.
- Use tables for comparisons.
- Keep viva answers short.
- Keep long-answer solutions detailed.
7. Final Output
Generate a professional university-level question bank that prepares students for:
- Written university examinations.
- Internal assessments.
- Practical examinations.
- Laboratory vivas.
- Technical oral examinations.
Ensure complete syllabus coverage, accurate model answers, and appropriate difficulty progression.

Return only the final Question Bank and Model Answers. Do not explain your process.
My Topics
[TOPIC / SYLLABUS]`;

export function buildNotePrompt(params: {
  style: NoteStyle;
  subjectName: string;
  subjectCode: string;
  syllabusOutline: string;
  includeDefinitions: boolean;
  includeExamples: boolean;
  includeExamTips: boolean;
  includePracticeQuestions: boolean;
  addonInstructions?: string;
  improvementFeedback?: string;
  previousNotesSummary?: string;
}): { systemPrompt: string; userPrompt: string } {
  const baseTemplate =
    params.style === 'detailed'
      ? DETAILED_STUDY_GUIDE_PROMPT
      : params.style === 'cheatsheet'
        ? EXAM_CHEAT_SHEET_PROMPT
        : params.style === 'qa'
          ? EXAM_QA_VIVA_PROMPT
          : CONCISE_NOTES_PROMPT;

  const filledPrompt = baseTemplate
    .replaceAll('[Mention Domain]', `${params.subjectName} (${params.subjectCode})`)
    .replaceAll('[TOPIC / SYLLABUS]', params.syllabusOutline);

  const toggleRules = [
    params.includeDefinitions ? null : '- Omit formal Definitions sections where toggled off by the user.',
    params.includeExamples ? null : '- Omit Worked Examples / Code snippets where toggled off by the user.',
    params.includeExamTips ? null : '- Omit Exam Tips / Common Mistakes sections where toggled off by the user.',
    params.includePracticeQuestions
      ? '- Include practice questions at the end of each topic (even if not normally present in this style).'
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  const extraSections = [
    toggleRules ? `\nAdditional Toggle Preferences:\n${toggleRules}` : null,
    params.addonInstructions?.trim()
      ? `\nOptional User Addon Instructions (Follow carefully):\n${params.addonInstructions.trim()}`
      : null,
    params.improvementFeedback?.trim()
      ? `\nUser Improvement / Refinement Request:\n${params.improvementFeedback.trim()}${
          params.previousNotesSummary
            ? `\n\nPrevious Notes to Improve:\n${params.previousNotesSummary.slice(0, 12000)}`
            : ''
        }`
      : null,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    systemPrompt: `You are a world-class university educator in ${params.subjectName}. Follow the user's template faithfully in clean, well-structured Markdown (headings, bold terms, bullet/numbered lists, Markdown tables, fenced code blocks with expected outputs). Emit each unit heading exactly once at the top as "# Unit X: Title" (do not repeat the unit heading), use "## Topic: ..." for topics, "###" for sections/sub-topics, and "####" for subsections. Use LaTeX math ("$...$" inline, "$$...$$" on its own line for display) ONLY for genuine mathematical formulas, equations, variables, and symbolic expressions (e.g., "$EAT = (1 - p) \\times m + p \\times s$", "$$\\mathbf{A}\\mathbf{x} = \\lambda\\mathbf{x}$$"). Do NOT wrap plain English words, text flow chains, binary digits ("0s and 1s"), hex literals (use \`0x1E\`), measurements/units ("60 Hz"), or currency ("$100,000") in "$...$" — use plain text with Unicode arrows (e.g., "Input → Buffer → CPU → Memory") for text flows. Use 2-space indentation for nested lists and blank lines between blocks. Never omit any listed sub-topic.`,
    userPrompt: `${filledPrompt}${extraSections}`,
  };
}
