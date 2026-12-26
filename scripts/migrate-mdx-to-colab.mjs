#!/usr/bin/env node
/**
 * Migrates MDX lesson explainers, KaTeX math, PythonRunner snippets, and QuizCard
 * self-checks into companion Google Colab (.ipynb) notebooks under ./notebook/.
 *
 * Idempotent: migrated cells are tagged with metadata.bl_academy_migrated = true
 * and replaced cleanly on re-runs without touching existing Colab lab cells.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const LESSONS_DIR = path.join(ROOT, 'src', 'content', 'lessons');
const NOTEBOOKS_DIR = path.join(ROOT, 'notebook');

function toSourceLines(text) {
  const normalized = text.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];
  const lines = normalized.split('\n');
  return lines.map((line, idx) => (idx < lines.length - 1 ? `${line}\n` : line));
}

function makeMarkdownCell(text, extraMeta = {}) {
  return {
    cell_type: 'markdown',
    metadata: { bl_academy_migrated: true, ...extraMeta },
    source: toSourceLines(text),
  };
}

function makeCodeCell(code, extraMeta = {}) {
  return {
    cell_type: 'code',
    execution_count: null,
    metadata: { bl_academy_migrated: true, ...extraMeta },
    outputs: [],
    source: toSourceLines(code),
  };
}

function parseFrontmatter(raw) {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: raw };
  const [, fmText, body] = match;
  const meta = {};
  for (const line of fmText.split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+):\s*(.+)$/);
    if (!kv) continue;
    const key = kv[1];
    let val = kv[2].trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    meta[key] = val;
  }
  return { meta, body };
}

function extractProp(tagText, propName) {
  // Template literal prop: prop={`...`}
  const tplRe = new RegExp(`${propName}=\\{\`([\\s\\S]*?)\`\\}`);
  const tplMatch = tagText.match(tplRe);
  if (tplMatch) return tplMatch[1].replace(/\\`/g, '`').replace(/\\\$/g, '$');

  // Double-quoted prop: prop="..."
  const dqRe = new RegExp(`${propName}="((?:[^"\\\\]|\\\\.)*)"`);
  const dqMatch = tagText.match(dqRe);
  if (dqMatch) return dqMatch[1].replace(/\\"/g, '"').replace(/\\n/g, '\n');

  // Single-quoted prop: prop='...'
  const sqRe = new RegExp(`${propName}='((?:[^'\\\\]|\\\\.)*)'`);
  const sqMatch = tagText.match(sqRe);
  if (sqMatch) return sqMatch[1].replace(/\\'/g, "'").replace(/\\n/g, '\n');

  // Numeric prop: prop={1}
  const numRe = new RegExp(`${propName}=\\{(\\d+)\\}`);
  const numMatch = tagText.match(numRe);
  if (numMatch) return Number(numMatch[1]);

  return null;
}

function extractOptionsArray(tagText) {
  const match = tagText.match(/options=\{\s*\[([\s\S]*?)\]\s*\}/);
  if (!match) return [];
  const items = [];
  const itemRe = /"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`([\s\S]*?)`/g;
  let m;
  while ((m = itemRe.exec(match[1])) !== null) {
    items.push((m[1] ?? m[2] ?? m[3] ?? '').replace(/\\"/g, '"').replace(/\\'/g, "'"));
  }
  return items;
}

function convertMdxBodyToCells(meta, body) {
  // Remove ESM import statements and non-notebook Astro/React tags
  let cleaned = body
    .replace(/^\s*import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/<ColabButton[\s\S]*?\/>/g, '')
    .replace(/<ExplainerVideo[\s\S]*?\/>/g, '')
    .replace(/<LessonGame[\s\S]*?\/>/g, '')
    .trim();

  const cells = [];
  const headerLines = [
    `# ${meta.title || 'BuddhiAI Academy Deep-Dive Notebook'}`,
    '',
    meta.description ? `> ${meta.description}` : '',
    '',
    'This companion Google Colab notebook holds the complete conceptual explainer, mathematical derivations, runnable Python code, and self-check exercises for the interactive lesson game on **BuddhiAI Academy**.',
  ].filter((l) => l !== undefined);
  cells.push(makeMarkdownCell(headerLines.join('\n').replace(/\n{3,}/g, '\n\n')));

  // Tokenize <PythonRunner ... /> and <QuizCard ... /> blocks in order
  const componentRe = /<(PythonRunner|QuizCard)\b[\s\S]*?\/>/g;
  let lastIndex = 0;
  let match;

  while ((match = componentRe.exec(cleaned)) !== null) {
    const proseBefore = cleaned.slice(lastIndex, match.index).trim();
    if (proseBefore) {
      cells.push(makeMarkdownCell(proseBefore));
    }

    const kind = match[1];
    const tagText = match[0];

    if (kind === 'PythonRunner') {
      const title = extractProp(tagText, 'title');
      const code = extractProp(tagText, 'initialCode');
      const expected = extractProp(tagText, 'expectedOutput');
      if (title) {
        const note = expected
          ? `### Try It: ${title}\n\nExpected output:\n\`\`\`text\n${expected}\n\`\`\``
          : `### Try It: ${title}`;
        cells.push(makeMarkdownCell(note));
      }
      if (code) {
        cells.push(makeCodeCell(code));
      }
    } else if (kind === 'QuizCard') {
      const question = extractProp(tagText, 'question') || 'Self-Check';
      const options = extractOptionsArray(tagText);
      const correctIdx = extractProp(tagText, 'correctAnswer');
      const explanation = extractProp(tagText, 'explanation') || '';

      const optionLines = options.map((opt, idx) => `${String.fromCharCode(65 + idx)}. ${opt}`).join('\n');
      const correctLabel =
        typeof correctIdx === 'number' && options[correctIdx]
          ? `**${String.fromCharCode(65 + correctIdx)}. ${options[correctIdx]}**`
          : '';

      const md = [
        `### Self-Check: ${question}`,
        '',
        optionLines,
        '',
        '<details>',
        '<summary>Reveal Answer & Explanation</summary>',
        '',
        correctLabel ? `Answer: ${correctLabel}` : '',
        '',
        explanation,
        '</details>',
      ]
        .filter((line) => line !== undefined)
        .join('\n')
        .replace(/\n{3,}/g, '\n\n');

      cells.push(makeMarkdownCell(md));
    }

    lastIndex = match.index + tagText.length;
  }

  const trailingProse = cleaned.slice(lastIndex).trim();
  if (trailingProse) {
    cells.push(makeMarkdownCell(trailingProse));
  }

  return cells.filter((c) => c.source.length > 0);
}

function buildEmptyNotebook() {
  return {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      colab: { provenance: [] },
      kernelspec: {
        display_name: 'Python 3',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.11',
      },
    },
    cells: [],
  };
}

function main() {
  const courseFilter = process.argv.includes('--course')
    ? process.argv[process.argv.indexOf('--course') + 1]
    : null;

  let created = 0;
  let updated = 0;

  const courses = readdirSync(LESSONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => !courseFilter || name === courseFilter);

  for (const course of courses) {
    const courseLessonsDir = path.join(LESSONS_DIR, course);
    const courseNotebooksDir = path.join(NOTEBOOKS_DIR, course);
    mkdirSync(courseNotebooksDir, { recursive: true });

    const mdxFiles = readdirSync(courseLessonsDir).filter((f) => f.endsWith('.mdx')).sort();
    for (const mdxFile of mdxFiles) {
      const slug = mdxFile.replace(/\.mdx$/, '');
      const mdxPath = path.join(courseLessonsDir, mdxFile);
      const nbPath = path.join(courseNotebooksDir, `${slug}.ipynb`);

      const raw = readFileSync(mdxPath, 'utf8');
      const { meta, body } = parseFrontmatter(raw);
      const migratedCells = convertMdxBodyToCells(meta, body);

      let nb;
      const existed = existsSync(nbPath);
      if (existed) {
        nb = JSON.parse(readFileSync(nbPath, 'utf8'));
        const preservedCells = (nb.cells || []).filter(
          (cell) => !cell?.metadata?.bl_academy_migrated
        );
        nb.cells = [...migratedCells, ...preservedCells];
        updated += 1;
      } else {
        nb = buildEmptyNotebook();
        nb.cells = migratedCells;
        created += 1;
      }

      writeFileSync(nbPath, `${JSON.stringify(nb, null, 2)}\n`, 'utf8');
    }
  }

  console.log(`Colab notebook migration complete: ${created} created, ${updated} enriched (${created + updated} total).`);
}

main();
