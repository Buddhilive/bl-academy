#!/usr/bin/env node
/**
 * Batch verification runner for BuddhiAI Academy Game-Anything packages.
 * Usage:
 *   node scripts/verify-games.mjs --game ai-for-beginners/03-the-perceptron
 *   node scripts/verify-games.mjs --course python-zero-to-hero
 *   node scripts/verify-games.mjs --all
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const GAMES_SRC = path.join(ROOT, 'games');
const GA_CLI = path.join(ROOT, 'node_modules', 'game-anything', 'harness', 'cli', 'ga.mjs');

function discoverGames({ courseFilter, gameFilter }) {
  if (gameFilter) {
    const target = path.join(GAMES_SRC, gameFilter);
    return existsSync(path.join(target, 'ga.json')) ? [target] : [];
  }
  if (!existsSync(GAMES_SRC)) return [];
  const results = [];
  for (const course of readdirSync(GAMES_SRC, { withFileTypes: true })) {
    if (!course.isDirectory()) continue;
    if (courseFilter && course.name !== courseFilter) continue;
    const courseDir = path.join(GAMES_SRC, course.name);
    for (const slug of readdirSync(courseDir, { withFileTypes: true })) {
      if (!slug.isDirectory()) continue;
      const gameDir = path.join(courseDir, slug.name);
      if (existsSync(path.join(gameDir, 'ga.json'))) {
        results.push(gameDir);
      }
    }
  }
  return results.sort();
}

function main() {
  const args = process.argv.slice(2);
  const courseFilter = args.includes('--course') ? args[args.indexOf('--course') + 1] : null;
  const gameFilter = args.includes('--game') ? args[args.indexOf('--game') + 1] : null;
  const onlySuites = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;

  const targets = discoverGames({ courseFilter, gameFilter });
  if (targets.length === 0) {
    console.log('No authored games found matching filter.');
    return;
  }

  let failed = 0;
  for (const dir of targets) {
    const rel = path.relative(ROOT, dir);
    console.log(`\n=== Verifying ${rel} ===`);
    const cliArgs = [GA_CLI, 'verify', dir];
    if (onlySuites) cliArgs.push('--only', onlySuites);

    try {
      execFileSync(process.execPath, cliArgs, { stdio: 'inherit', cwd: ROOT });
    } catch {
      failed += 1;
      console.error(`FAILED: ${rel}`);
    }
  }

  if (failed > 0) {
    console.error(`\nVerification completed with ${failed}/${targets.length} failure(s).`);
    process.exitCode = 1;
  } else {
    console.log(`\nAll ${targets.length} game(s) verified successfully.`);
  }
}

main();
