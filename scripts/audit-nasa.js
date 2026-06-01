const fs = require('fs/promises');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const FIRMS_BASE = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv';
const BBOX_BALI = '114.25,-8.95,115.75,-8.05';
const BBOX_FOCUS = '114.93,-8.86,115.35,-8.08';
const START_DATE = '2025-11-01';
const END_DATE = new Date().toISOString().slice(0, 10);
const SOURCES = ['VIIRS_NOAA20_SP', 'VIIRS_SNPP_SP', 'VIIRS_SNPP_NRT', 'VIIRS_NOAA20_NRT', 'VIIRS_NOAA21_NRT'];

function addDays(dateText, days) {
  const date = new Date(`${dateText}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function diffDaysInclusive(startText, endText) {
  return Math.floor((new Date(`${endText}T00:00:00Z`) - new Date(`${startText}T00:00:00Z`)) / 86400000) + 1;
}

function splitCsvLine(line) {
  const out = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) {
      out.push(value);
      value = '';
    } else value += char;
  }
  out.push(value);
  return out;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = splitCsvLine(lines.shift());
  return lines.map(line => {
    const values = splitCsvLine(line);
    return headers.reduce((row, header, index) => {
      row[header.trim()] = values[index] ?? '';
      return row;
    }, {});
  }).filter(row => row.latitude && row.longitude);
}

async function mapKey() {
  const envText = await fs.readFile(path.join(ROOT, '.env'), 'utf8');
  return envText.match(/^FIRMS_MAP_KEY=(.+)$/m)[1].trim();
}

function dedupe(rows) {
  const seen = new Set();
  return rows.filter(row => {
    const key = `${Number(row.latitude).toFixed(5)}|${Number(row.longitude).toFixed(5)}|${row.acq_date}|${row.acq_time}|${row.satellite}|${row.instrument}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function fetchRows(key, bbox, date, range, source) {
  const url = `${FIRMS_BASE}/${key}/${source}/${bbox}/${range}/${date}`;
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok || /^Invalid|^Error/i.test(text.trim())) throw new Error(`${source} ${date}: ${text.trim()}`);
  return parseCsv(text).map(row => ({ ...row, source }));
}

async function countRange(label, bbox, sources) {
  const key = await mapKey();
  let cursor = START_DATE;
  const chunks = Math.ceil(diffDaysInclusive(START_DATE, END_DATE) / 5);
  const bySource = Object.fromEntries(sources.map(source => [source, 0]));
  const all = [];
  for (let i = 0; i < chunks; i += 1) {
    const range = Math.min(5, diffDaysInclusive(cursor, END_DATE));
    for (const source of sources) {
      const rows = await fetchRows(key, bbox, cursor, range, source);
      bySource[source] += rows.length;
      all.push(...rows);
      await new Promise(resolve => setTimeout(resolve, 120));
    }
    cursor = addDays(cursor, range);
  }
  const unique = dedupe(all);
  console.log(JSON.stringify({ label, bySource, raw: all.length, unique: unique.length }, null, 2));
}

(async () => {
  await countRange('Seluruh Bali, SP only', BBOX_BALI, ['VIIRS_NOAA20_SP', 'VIIRS_SNPP_SP']);
  await countRange('Seluruh Bali, SP + NRT', BBOX_BALI, SOURCES);
  await countRange('Badung-Denpasar bbox, SP + NRT', BBOX_FOCUS, SOURCES);
})();
