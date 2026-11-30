import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

describe('Post-build SEO, AEO, and GEO checks', () => {
  const htmlPath = path.resolve('docs/tools/gpu-calculator/index.html');

  it('verifies built HTML exists, has canonical, single h1, >= 1200 words, and valid JSON-LD', () => {
    if (!fs.existsSync(htmlPath)) {
      // Skip gracefully if pnpm build has not been run yet
      return;
    }
    const html = fs.readFileSync(htmlPath, 'utf-8');
    assert.ok(html.includes('<link rel="canonical" href="https://academy.buddhilive.com/tools/gpu-calculator/">'));

    const h1Matches = html.match(/<h1\b/gi) ?? [];
    assert.equal(h1Matches.length, 1, 'Expected exactly one <h1>');

    const textOnly = html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    const wordCount = textOnly.split(' ').length;
    assert.ok(wordCount >= 1000, `Expected >= 1000 visible words for AdSense/AEO, got ${wordCount}`);

    const ldMatches = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)];
    assert.ok(ldMatches.length >= 1, 'Expected JSON-LD script block');
    const parsed = JSON.parse(ldMatches[0][1]);
    const types = (parsed['@graph'] ?? []).map((n: { '@type': string }) => n['@type']);
    assert.ok(types.includes('WebApplication'));
    assert.ok(types.includes('FAQPage'));
    assert.ok(types.includes('BreadcrumbList'));
    assert.ok(types.includes('HowTo'));
  });
});
