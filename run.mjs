import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const here = new URL('.', import.meta.url);
const input = readFileSync(new URL('creatinine_cystatin_dataset.csv', here));
const codebook = readFileSync(new URL('creatinine_cystatin_codebook.csv', here));
const sha = (payload) => createHash('sha256').update(payload).digest('hex');
assert.equal(sha(input), '3d8e2d5eccdf099c8fc04fd4295185e83445b4435b0ff79089e621bbd9b11cc8');
assert.equal(sha(codebook), 'ccbd76d38016525c1e7f75c155a964465dfcab847091456831a6fb3a355dd6c2');

function parseCsvLine(line) {
  return [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,"]*))/g)]
    .map((match) => match[1]?.replaceAll('""', '"') ?? match[2]);
}
const [header, ...lines] = input.toString('utf8').replace(/^\uFEFF/, '').trimEnd().split(/\r?\n/);
const columns = parseCsvLine(header);
const keys = ['patient_id', 'collection_order', 'sex', 'age_years', 'creatinine_enzymatic_umolL',
  'creatinine_jaffe_umolL', 'cystatin_c_mgL', 'department_type'];
const positions = keys.map((field) => columns.indexOf(field));
assert(positions.every((index) => index >= 0));
assert.equal(lines.length, 3047);
const numeric = (value) => value?.trim() ? Number(value) : NaN;

function creatinineEgfr(scr, age, female) {
  const x = scr / (female ? 0.7 : 0.9);
  return 142 * Math.min(x, 1) ** (female ? -0.241 : -0.302)
    * Math.max(x, 1) ** -1.2 * 0.9938 ** age * (female ? 1.012 : 1);
}

function combinedEgfr(scr, cys, age, female) {
  const x = scr / (female ? 0.7 : 0.9);
  const y = cys / 0.8;
  return 135 * Math.min(x, 1) ** (female ? -0.219 : -0.144) * Math.max(x, 1) ** -0.544
    * Math.min(y, 1) ** -0.323 * Math.max(y, 1) ** -0.778
    * 0.9961 ** age * (female ? 0.963 : 1);
}

for (const female of [true, false]) {
  for (const scr of [0.4, 0.7, 0.9, 1.6]) {
    for (const cys of [0.5, 0.8, 1.8]) {
      const x = scr / (female ? 0.7 : 0.9);
      const y = cys / 0.8;
      const a = x > 1 ? -1.2 : (female ? -0.241 : -0.302);
      const b = x > 1 ? -0.544 : (female ? -0.219 : -0.144);
      const c = y > 1 ? -0.778 : -0.323;
      const crManual = Math.exp(Math.log(142 * (female ? 1.012 : 1)) + a * Math.log(x) + 63 * Math.log(0.9938));
      const bothManual = Math.exp(Math.log(135 * (female ? 0.963 : 1)) + b * Math.log(x) +
        c * Math.log(y) + 63 * Math.log(0.9961));
      assert(Math.abs(crManual - creatinineEgfr(scr, 63, female)) < 1e-10);
      assert(Math.abs(bothManual - combinedEgfr(scr, cys, 63, female)) < 1e-10);
    }
  }
}

const drawKeys = new Set();
const allPatients = new Set();
const exclusions = {};
const data = [];
const patientSplit = (patient) => createHash('sha256').update('pilsen-2026:' + patient).digest().readUInt32BE(0) % 10 < 7;
for (const line of lines) {
  const fields = parseCsvLine(line);
  assert.equal(fields.length, columns.length);
  const [id, order, sex, ageStr, enStr, jaStr, cysStr, ward] = positions.map((i) => fields[i]);
  const [age, en, ja, cys] = [ageStr, enStr, jaStr, cysStr].map(numeric);
  if (id) allPatients.add(id);
  const eligibility = { draw: /^\d+$/.test(id) && /^\d+$/.test(order) && Number(order) >= 1,
    age: Number.isFinite(age) && age >= 18, sex: ['female','male'].includes(sex),
    labs: [en, ja, cys].every((x) => Number.isFinite(x) && x > 0) };
  const rejected = Object.keys(eligibility).filter((key) => !eligibility[key]);
  if (rejected.length) {
    const reason = rejected.join('+');
    exclusions[reason] = (exclusions[reason] ?? 0) + 1;
    continue;
  }
  const draw = id + ':' + order;
  assert(!drawKeys.has(draw), 'duplicate eligible patient/draw');
  drawKeys.add(draw);
  const female = sex === 'female';
  const e = creatinineEgfr(en / 88.4, age, female);
  const j = creatinineEgfr(ja / 88.4, age, female);
  const ec = combinedEgfr(en / 88.4, cys, age, female);
  const jc = combinedEgfr(ja / 88.4, cys, age, female);
  if (en === ja) assert(e === j && ec === jc);
  data.push({ id, order: Number(order), ward, e, j, ec, jc, training: patientSplit(id) });
}
assert.equal(allPatients.size, 1194);
assert.equal(data.length + Object.values(exclusions).reduce((a,b) => a+b, 0), lines.length);

const groupByPatient = (rows) => Object.values(Object.groupBy(rows, (row) => row.id));
const average = (xs) => xs.reduce((a,b) => a+b,0) / xs.length;
const below = (x, cut) => x < cut;
const differs = (a,b,cut) => Number(below(a,cut) !== below(b,cut));
const crDiff = (r, cut = 60) => differs(r.e, r.j, cut);
const combinedDiff = (r, cut = 60) => differs(r.ec, r.jc, cut);
const count = (rows, f) => rows.reduce((s,r) => s + Number(f(r)), 0);

const training = data.filter((r) => r.training);
const test = data.filter((r) => !r.training);
assert.equal(new Set([...groupByPatient(training), ...groupByPatient(test)].map(([row]) => row.id)).size,
  groupByPatient(training).length + groupByPatient(test).length);

function classify(cut) {
  const cr = count(data, (r) => crDiff(r, cut));
  const combined = count(data, (r) => combinedDiff(r, cut));
  const both = count(data, (r) => crDiff(r, cut) && combinedDiff(r, cut));
  return { threshold: cut, cr, combined, both, crOnly: cr-both, combinedOnly: combined-both,
    crJaffeBelow: count(data,r => r.j < cut && r.e >= cut),
    combinedJaffeBelow: count(data,r => r.jc < cut && r.ec >= cut) };
}

function bandMetrics(rows, left, right) {
  const reflex = (r) => r.j >= 60 - left && r.j <= 60 + right;
  const [tests, disagreements, captured] = [count(rows, reflex), count(rows, (r) => crDiff(r)),
    count(rows, (r) => reflex(r) && crDiff(r))];
  return { left, right, specimens: rows.length, tests, disagreements, captured, missed: disagreements-captured };
}
function selectBand(symmetric) {
  const candidates = [];
  for (let left = 0; left <= 20; left++) {
    for (let right = 0; right <= 20; right++) {
      if (!symmetric || left === right) candidates.push(bandMetrics(training,left,right));
    }
  }
  const meets = candidates.filter((m) => m.captured >= 0.9 * m.disagreements);
  const burden = (a,b) => a.tests-b.tests || a.left+a.right-b.left-b.right || a.left-b.left;
  return meets.length > 0
    ? meets.sort(burden)[0]
    : candidates.sort((a,b) => b.captured-a.captured || burden(a,b))[0];
}
const selected = [bandMetrics(training,5,5), selectBand(false), selectBand(true)];
const labels = ['published_55_65', 'trained_asymmetric', 'trained_symmetric'];

function bootstrap(groups, statistic, seed) {
  let s = seed >>> 0;
  const estimates = [];
  for (let replicate = 0; replicate < 4000; replicate++) {
    const sample = Array.from({ length: groups.length }, () => {
      s ^= s << 13; s ^= s >>> 17; s ^= s << 5;
      return groups[Math.floor((s >>> 0) / 4294967296 * groups.length)];
    });
    const x = statistic(sample);
    if (Number.isFinite(x)) estimates.push(x);
  }
  estimates.sort((a,b) => a-b);
  return [estimates[Math.floor(0.025*estimates.length)], estimates[Math.floor(0.975*estimates.length)]];
}
const patientGroups = groupByPatient(data);
const primaryGroups = patientGroups.map((rows) => ({ total: rows.length,
  diff: count(rows, r => combinedDiff(r))-count(rows,r => crDiff(r)) }));
const primaryCI = bootstrap(primaryGroups, sample => sample.reduce((s,g)=>s+g.diff,0) /
  sample.reduce((s,g)=>s+g.total,0), 252088);
const reflex = selected.map(({left,right},index) => {
  const metrics = bandMetrics(test,left,right);
  const grouped = groupByPatient(test).map(g => bandMetrics(g,left,right));
  const captureCI = bootstrap(grouped, sample => sample.reduce((s,g)=>s+g.captured,0) /
    sample.reduce((s,g)=>s+g.disagreements,0), 785625);
  const burdenCI = bootstrap(grouped, sample => sample.reduce((s,g)=>s+g.tests,0) /
    sample.reduce((s,g)=>s+g.specimens,0), 785625);
  return { rule: labels[index], training: selected[index], test: metrics, captureCI, burdenCI };
});
const first = data.filter((row) => row.order === 1);
const report = {
  allDraws: lines.length, allPatients: allPatients.size,
  includedDraws: data.length, includedPatients: patientGroups.length, exclusions,
  training: { draws: training.length, patients: groupByPatient(training).length },
  test: { draws: test.length, patients: groupByPatient(test).length },
  thresholds: [60,45,30,15].map(classify),
  primaryCI,
  patientEqualWeightedDifference: average(primaryGroups.map(g => g.diff/g.total)),
  firstDraw: { draws: first.length, cr: count(first,r => crDiff(r)), combined: count(first,r => combinedDiff(r)) },
  meanAbsoluteAssayEgfrGap: { cr: average(data.map(r=>Math.abs(r.j-r.e))),
    combined: average(data.map(r=>Math.abs(r.jc-r.ec))) },
  reflex,
};
const introduced = data.filter(r => !crDiff(r) && combinedDiff(r));
const gap = (a, b) => Math.abs(a - b);
const distance = (a, b) => Math.abs((a + b) / 2 - 60);
function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const last = sorted.length - 1;
  return (sorted[Math.floor(last / 2)] + sorted[Math.ceil(last / 2)]) / 2;
}
report.exploratoryNewDisagreementsAt60 = {
  draws: introduced.length,
  patients: new Set(introduced.map(r => r.id)).size,
  initiallyBothBelow: count(introduced, r => r.j < 60 && r.e < 60),
  initiallyBothAtOrAbove: count(introduced, r => r.j >= 60 && r.e >= 60),
  gapShrank: count(introduced, r => gap(r.jc, r.ec) < gap(r.j, r.e)),
  medianAssayGapCreatinineOnly: median(introduced.map(r => gap(r.j, r.e))),
  medianAssayGapCombined: median(introduced.map(r => gap(r.jc, r.ec))),
  medianMidpointDistanceCreatinineOnly: median(introduced.map(r => distance(r.j, r.e))),
  medianMidpointDistanceCombined: median(introduced.map(r => distance(r.jc, r.ec))),
  bothCombinedWithinFiveOfCutoff: count(introduced, r => [r.jc, r.ec].every(x => Math.abs(x - 60) <= 5)),
};
const stableNumber = (_, value) => typeof value === 'number' && !Number.isInteger(value)
  ? Number(value.toFixed(10)) : value;
writeFileSync(new URL('results/results.json',here), JSON.stringify(report,stableNumber,2)+'\n');
const table = ['threshold,draws,creatinine_only_disagreements,combined_disagreements,both,creatinine_only_unique,combined_only_unique,creatinine_only_jaffe_below,combined_jaffe_below',
  ...report.thresholds.map(x=>[x.threshold,data.length,x.cr,x.combined,x.both,x.crOnly,x.combinedOnly,x.crJaffeBelow,x.combinedJaffeBelow].join(','))];
writeFileSync(new URL('results/threshold_results.csv',here), table.join('\n')+'\n');
console.log(JSON.stringify(report,stableNumber,2));


