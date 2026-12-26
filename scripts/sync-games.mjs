#!/usr/bin/env node
/**
 * Syncs authored Game-Anything packages from games/<course>/<slug>/ into
 * public/games/<course>/<slug>/ and generates src/data/games-catalog.json.
 */
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const GAMES_SRC = path.join(ROOT, 'games');
const PUBLIC_GAMES = path.join(ROOT, 'public', 'games');
const CATALOG_OUT = path.join(ROOT, 'src', 'data', 'games-catalog.json');
const MAX_GAME_BYTES = 500 * 1024; // 500 KB uncompressed soft budget

function getDirSizeBytes(dir) {
  let total = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) total += getDirSizeBytes(full);
    else if (entry.isFile()) total += statSync(full).size;
  }
  return total;
}

function findCoverFile(gameDir) {
  const candidates = [
    path.join(gameDir, 'store', 'cover-landscape.webp'),
    path.join(gameDir, 'store', 'cover.webp'),
    path.join(gameDir, 'store', 'cover.png'),
    path.join(gameDir, 'store', 'cover.svg'),
  ];
  return candidates.find((p) => existsSync(p)) ?? null;
}

function main() {
  mkdirSync(PUBLIC_GAMES, { recursive: true });
  mkdirSync(path.dirname(CATALOG_OUT), { recursive: true });

  const catalog = {
    generatedAt: new Date().toISOString(),
    totalPlayable: 0,
    byCourse: {},
    games: [],
  };

  if (!existsSync(GAMES_SRC)) {
    writeFileSync(CATALOG_OUT, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
    console.log('No games/ directory yet; wrote empty src/data/games-catalog.json.');
    return;
  }

  const courseDirs = readdirSync(GAMES_SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();

  for (const course of courseDirs) {
    const coursePath = path.join(GAMES_SRC, course);
    const slugDirs = readdirSync(coursePath, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const slug of slugDirs) {
      const gameDir = path.join(coursePath, slug);
      const manifestPath = path.join(gameDir, 'ga.json');
      const gameRuntimeDir = path.join(gameDir, 'game');
      if (!existsSync(manifestPath) || !existsSync(gameRuntimeDir)) continue;

      const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
      const destDir = path.join(PUBLIC_GAMES, course, slug);

      rmSync(destDir, { recursive: true, force: true });
      mkdirSync(destDir, { recursive: true });
      cpSync(gameRuntimeDir, destDir, { recursive: true });

      const coverSrc = findCoverFile(gameDir);
      let coverUrl = null;
      if (coverSrc) {
        const ext = path.extname(coverSrc);
        cpSync(coverSrc, path.join(destDir, `cover${ext}`));
        coverUrl = `/games/${course}/${slug}/cover${ext}`;
      }

      const sizeBytes = getDirSizeBytes(destDir);
      if (sizeBytes > MAX_GAME_BYTES) {
        console.warn(
          `[size-budget] ${course}/${slug} is ${(sizeBytes / 1024).toFixed(1)} KB (target <= 500 KB uncompressed)`
        );
      }

      const verificationPath = path.join(gameDir, 'qa', 'verification.json');
      const verified = existsSync(verificationPath);

      const entry = {
        id: manifest.id || `${course}-${slug}`,
        course,
        slug,
        title: manifest.title || slug,
        version: manifest.version || '1.0.0',
        path: `/games/${course}/${slug}/index.html`,
        cover: coverUrl,
        sizeBytes,
        verified,
      };

      catalog.games.push(entry);
      catalog.byCourse[course] = (catalog.byCourse[course] || 0) + 1;
      catalog.totalPlayable += 1;
    }
  }

  writeFileSync(CATALOG_OUT, `${JSON.stringify(catalog, null, 2)}\n`, 'utf8');
  console.log(
    `Synced ${catalog.totalPlayable} game(s) to public/games/ and updated src/data/games-catalog.json.`
  );
}

main();
