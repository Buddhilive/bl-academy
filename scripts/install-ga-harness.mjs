#!/usr/bin/env node
/**
 * Windows-safe Game-Anything Antigravity harness installer for BuddhiAI Academy.
 * Copies core web-game skills into .agents/skills/ without symlinks and without
 * overwriting AGENTS.md, GEMINI.md, CLAUDE.md, or custom Academy skills.
 */
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const COPY_MARK = '.ga-copied-skill';
const LINK_RE = /(\]\()([^)\s#]+)(#[^)\s]*)?\)/g;

// Skip non-web engine / mod skills to keep the agent skill index lean.
const SKIPPED_SKILLS = new Set(['ga-engine-godot', 'ga-engine-unity', 'ga-mod']);

function resolvePackageRoot() {
  const candidates = [
    path.join(ROOT, 'node_modules', 'game-anything'),
    path.join(ROOT, '.ref', 'game-anything'),
  ];
  for (const candidate of candidates) {
    if (existsSync(path.join(candidate, 'harness', 'skills'))) {
      return candidate;
    }
  }
  throw new Error(
    'Could not locate Game-Anything skills in node_modules/game-anything or .ref/game-anything.'
  );
}

function isLink(file) {
  try {
    return lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(file);
    return entry.isFile() && entry.name.endsWith('.md') ? [file] : [];
  });
}

function rewriteLinks(text, source, copy, skillsRoot) {
  return text.replace(LINK_RE, (whole, open, href, anchor = '') => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('/')) return whole;
    const target = path.resolve(path.dirname(source), href);
    const inside = path.relative(skillsRoot, target);
    if (!inside.startsWith('..') && !path.isAbsolute(inside)) return whole;
    const rel = path.relative(path.dirname(copy), target).split(path.sep).join('/');
    return `${open}${rel}${anchor})`;
  });
}

function main() {
  const pkgRoot = resolvePackageRoot();
  const skillsSrc = path.join(pkgRoot, 'harness', 'skills');
  const dest = path.join(ROOT, '.agents', 'skills');

  mkdirSync(dest, { recursive: true });

  let installed = 0;
  let skipped = 0;
  let preserved = 0;

  for (const entry of readdirSync(skillsSrc, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    if (SKIPPED_SKILLS.has(entry.name)) {
      skipped += 1;
      continue;
    }

    const from = path.join(skillsSrc, entry.name);
    const to = path.join(dest, entry.name);

    if (existsSync(to) || isLink(to)) {
      if (!existsSync(path.join(to, COPY_MARK))) {
        console.log(`kept custom skill: ${entry.name}`);
        preserved += 1;
        continue;
      }
      rmSync(to, { recursive: true, force: true });
    }

    cpSync(from, to, { recursive: true });
    for (const file of markdownFiles(to)) {
      const text = readFileSync(file, 'utf8');
      const sourceFile = path.join(from, path.relative(to, file));
      const next = rewriteLinks(text, sourceFile, file, skillsSrc);
      if (next !== text) writeFileSync(file, next, 'utf8');
    }

    writeFileSync(
      path.join(to, COPY_MARK),
      `Copied from ${path.relative(ROOT, pkgRoot)} by scripts/install-ga-harness.mjs\n`,
      'utf8'
    );
    installed += 1;
  }

  console.log(
    `Game-Anything harness ready in .agents/skills/ (${installed} installed, ${skipped} non-web skipped, ${preserved} custom preserved).`
  );
  console.log('Custom Academy adapter: .agents/skills/bl-academy-game/SKILL.md');
  console.log('Root AGENTS.md, GEMINI.md, and CLAUDE.md preserved untouched.');
}

main();
