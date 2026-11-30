import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { HELP_TEXT } from '../../src/lib/gpu-calc/helpText.ts';

describe('helpText registry coverage', () => {
  it('ensures every HelpEntry has non-empty title, what, effect, typical, and formulaRef', () => {
    for (const [key, entry] of Object.entries(HELP_TEXT)) {
      assert.equal(entry.key, key);
      assert.ok(entry.title.trim().length > 0, `${key}: missing title`);
      assert.ok(entry.what.trim().length > 10, `${key}: missing what`);
      assert.ok(entry.effect.trim().length > 10, `${key}: missing effect`);
      assert.ok(entry.typical.trim().length > 0, `${key}: missing typical`);
      assert.ok(entry.formulaRef.startsWith('#'), `${key}: formulaRef must be an anchor`);
    }
  });

  it('ensures every <Field fieldKey="..."> in UI components exists in HELP_TEXT', () => {
    const uiDir = path.resolve('src/components/islands/gpu-calc');
    if (!fs.existsSync(uiDir)) return;
    const files = fs.readdirSync(uiDir).filter((f) => f.endsWith('.tsx'));
    const referencedKeys = new Set<string>();

    for (const file of files) {
      const src = fs.readFileSync(path.join(uiDir, file), 'utf-8');
      const matches = src.matchAll(/fieldKey=["']([A-Za-z0-9_]+)["']/g);
      for (const m of matches) {
        referencedKeys.add(m[1]);
        assert.ok(HELP_TEXT[m[1]], `${file}: fieldKey "${m[1]}" missing from HELP_TEXT`);
      }
    }

    assert.ok(referencedKeys.size > 0, 'Expected at least one <Field fieldKey="..."> in UI components');
  });
});
