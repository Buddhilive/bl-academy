import fs from 'node:fs';
import path from 'node:path';

const STALE_DAYS = 90;
const dataDir = path.resolve('src/data/gpu-calc');
const files = ['models.json', 'gpus.json', 'quant-formats.json', 'engines.json', 'cloud-instances.json', 'onprem.json'];

const now = Date.now();
let staleCount = 0;

for (const file of files) {
  const fullPath = path.join(dataDir, file);
  if (!fs.existsSync(fullPath)) continue;
  const rows = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  for (const row of rows) {
    if (!row.verifiedOn) continue;
    const ageDays = (now - Date.parse(row.verifiedOn)) / (1000 * 60 * 60 * 24);
    if (ageDays > STALE_DAYS) {
      staleCount++;
      console.warn(`[stale-data] ${file}:${row.id} verifiedOn ${row.verifiedOn} (${Math.round(ageDays)}d old)`);
    }
  }
}

console.log(`check-gpu-data: scanned ${files.length} files, ${staleCount} stale entries (>${STALE_DAYS}d).`);
