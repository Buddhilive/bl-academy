#!/usr/bin/env node
/**
 * Validates that every MDX lesson has a valid companion Colab notebook (.ipynb)
 * with non-empty cells and no broken MDX JSX artifacts.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const LESSONS_DIR = path.join(ROOT, 'src', 'content', 'lessons');
const NOTEBOOKS_DIR = path.join(ROOT, 'notebook');

function main() {
  const courseFilter = process.argv.includes('--course')
    ? process.argv[process.argv.indexOf('--course') + 1]
    : null;

  let checked = 0;
  const errors = [];

  const courses = readdirSync(LESSONS_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .filter((name) => !courseFilter || name === courseFilter);

  for (const course of courses) {
    const mdxFiles = readdirSync(path.join(LESSONS_DIR, course))
      .filter((f) => f.endsWith('.mdx'))
      .sort();

    for (const mdxFile of mdxFiles) {
      const slug = mdxFile.replace(/\.mdx$/, '');
      const nbPath = path.join(NOTEBOOKS_DIR, course, `${slug}.ipynb`);
      checked += 1;

      if (!existsSync(nbPath)) {
        errors.push(`MISSING: notebook/${course}/${slug}.ipynb`);
        continue;
      }

      try {
        const nb = JSON.parse(readFileSync(nbPath, 'utf8'));
        if (!Array.isArray(nb.cells) || nb.cells.length === 0) {
          errors.push(`EMPTY: notebook/${course}/${slug}.ipynb has no cells`);
          continue;
        }
        const joined = nb.cells
          .map((c) => (Array.isArray(c.source) ? c.source.join('') : String(c.source || '')))
          .join('\n');
        if (/<(PythonRunner|QuizCard|ColabButton|LessonGame)\b/.test(joined)) {
          errors.push(`JSX_LEAK: notebook/${course}/${slug}.ipynb still contains raw MDX component tags`);
        }
      } catch (err) {
        errors.push(`INVALID_JSON: notebook/${course}/${slug}.ipynb (${err.message})`);
      }
    }
  }

  if (errors.length > 0) {
    console.error(`Notebook check FAILED (${errors.length} issues across ${checked} lessons):`);
    for (const e of errors.slice(0, 30)) console.error(`  - ${e}`);
    process.exitCode = 1;
    return;
  }

  console.log(`Notebook check PASSED: ${checked}/${checked} lessons have valid Colab notebooks.`);
}

main();
