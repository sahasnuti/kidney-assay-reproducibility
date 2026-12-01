import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
const expected = {
  'creatinine_cystatin_dataset.csv': '3d8e2d5eccdf099c8fc04fd4295185e83445b4435b0ff79089e621bbd9b11cc8',
  'creatinine_cystatin_codebook.csv': 'ccbd76d38016525c1e7f75c155a964465dfcab847091456831a6fb3a355dd6c2',
};
const response = await fetch('https://data.mendeley.com/public-api/datasets/6dsfdsjcf9/files?folder_id=root&version=2');
assert(response.ok, 'Could not retrieve version 2 file records');
const entries = await response.json();
for (const [name, hash] of Object.entries(expected)) {
  const item = entries.find((x) => x.filename === name);
  assert(item, 'Missing source file: ' + name);
  assert.equal(item.content_details.sha256_hash, hash);
  const file = await fetch(item.content_details.download_url);
  assert(file.ok, 'Could not download ' + name);
  const bytes = Buffer.from(await file.arrayBuffer());
  assert.equal(createHash('sha256').update(bytes).digest('hex'), hash);
  writeFileSync(new URL(name, import.meta.url), bytes);
  console.log('Verified ' + name);
}
