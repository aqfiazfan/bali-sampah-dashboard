const fs = require('fs/promises');
const path = require('path');
const {
  buildAuditedHotspots,
  buildFocusRanking
} = require('./data-utils');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
let MAP_KEY = process.env.FIRMS_MAP_KEY || '';
const START_DATE = process.env.START_DATE || '2025-11-01';
const END_DATE = process.env.END_DATE || new Date().toISOString().slice(0, 10);
const BBOX = process.env.FIRMS_BBOX || '114.25,-8.95,115.75,-8.05';
const SOURCES = (process.env.FIRMS_SOURCES || 'VIIRS_NOAA20_SP,VIIRS_SNPP_SP,VIIRS_SNPP_NRT,VIIRS_NOAA20_NRT,VIIRS_NOAA21_NRT,MODIS_NRT')
  .split(',')
  .map(source => source.trim())
  .filter(Boolean);
const FOCUS_CITIES = ['Badung', 'Kota Denpasar'];
const FIRMS_BASE = 'https://firms.modaps.eosdis.nasa.gov/api/area/csv';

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
    const next = line[i + 1];
    if (char === '"' && quoted && next === '"') {
      value += '"';
      i += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === ',' && !quoted) {
      out.push(value);
      value = '';
    } else {
      value += char;
    }
  }
  out.push(value);
  return out;
}

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = splitCsvLine(lines.shift()).map(header => header.trim());
  return lines.map(line => {
    const values = splitCsvLine(line);
    return headers.reduce((row, header, index) => {
      row[header] = values[index] ?? '';
      return row;
    }, {});
  }).filter(row => Number.isFinite(Number(row.latitude)) && Number.isFinite(Number(row.longitude)));
}

function dedupeRows(rows) {
  const seen = new Map();
  for (const row of rows) {
    const key = [
      Number(row.latitude).toFixed(5),
      Number(row.longitude).toFixed(5),
      row.acq_date || '',
      row.acq_time || '',
      row.satellite || '',
      row.instrument || ''
    ].join('|');
    seen.set(key, row);
  }
  return Array.from(seen.values());
}

async function fetchFirms(date, range, source) {
  const url = `${FIRMS_BASE}/${encodeURIComponent(MAP_KEY)}/${source}/${BBOX}/${range}/${date}`;
  const response = await fetch(url, { cache: 'no-store' });
  const text = await response.text();
  if (!response.ok || /^Invalid|^Error/i.test(text.trim())) {
    throw new Error(text.trim() || `NASA FIRMS HTTP ${response.status}`);
  }
  return parseCsv(text).map(row => ({ ...row, firms_source: source }));
}

async function main() {
  if (!MAP_KEY) {
    try {
      const envText = await fs.readFile(path.join(ROOT, '.env'), 'utf8');
      const match = envText.match(/^FIRMS_MAP_KEY=(.+)$/m);
      MAP_KEY = match ? match[1].trim() : '';
    } catch {
      MAP_KEY = '';
    }
  }
  if (!MAP_KEY) throw new Error('FIRMS_MAP_KEY belum diset. Isi .env atau environment variable.');

  await fs.mkdir(DATA_DIR, { recursive: true });
  const boundariesPath = process.env.BOUNDARIES_FILE || path.join(DATA_DIR, 'kelurahan-bali.geojson');
  const fallbackPath = path.join(DATA_DIR, 'kelurahan-badung-denpasar.geojson');
  let boundariesText;
  try {
    boundariesText = await fs.readFile(boundariesPath, 'utf8');
  } catch {
    boundariesText = await fs.readFile(fallbackPath, 'utf8');
    process.stdout.write(`Peringatan: ${path.basename(boundariesPath)} belum ada, memakai ${path.basename(fallbackPath)}.\n`);
  }
  boundariesText = boundariesText.replace(/^\uFEFF/, '');
  const boundaries = JSON.parse(boundariesText);
  const totalDays = diffDaysInclusive(START_DATE, END_DATE);
  const chunks = Math.ceil(totalDays / 5);
  const rows = [];
  let cursor = START_DATE;
  let request = 0;
  const totalRequests = chunks * SOURCES.length;

  for (let chunk = 0; chunk < chunks; chunk += 1) {
    const range = Math.min(5, diffDaysInclusive(cursor, END_DATE));
    for (const source of SOURCES) {
      request += 1;
      process.stdout.write(`NASA ${request}/${totalRequests}: ${source} ${cursor} (${range} hari)\n`);
      rows.push(...await fetchFirms(cursor, range, source));
      await new Promise(resolve => setTimeout(resolve, 250));
    }
    cursor = addDays(cursor, range);
  }

  const auditHotspots = buildAuditedHotspots(dedupeRows(rows), boundaries, FOCUS_CITIES);
  const hotspots = auditHotspots.filter(row => row.auditStatus === 'matched_focus');
  const ranking = buildFocusRanking(auditHotspots, boundaries, FOCUS_CITIES);
  const matchedHotspots = auditHotspots.filter(row => row.auditStatus !== 'outside_boundary');
  const outsideBoundary = auditHotspots.filter(row => row.auditStatus === 'outside_boundary');
  const distances = matchedHotspots
    .map(row => row.distanceToCenterKm)
    .filter(value => Number.isFinite(value))
    .sort((a, b) => a - b);
  const medianDistance = distances.length ? distances[Math.floor(distances.length / 2)] : null;

  const summary = {
    generatedAt: new Date().toISOString(),
    startDate: START_DATE,
    endDate: END_DATE,
    bbox: BBOX,
    focusCities: FOCUS_CITIES,
    sources: SOURCES,
    totalBaliHotspots: auditHotspots.length,
    totalMatchedHotspots: matchedHotspots.length,
    totalOutsideBoundary: outsideBoundary.length,
    totalHotspots: hotspots.length,
    totalFocusHotspots: hotspots.length,
    totalVillagesDetected: ranking.length,
    highHotspots: hotspots.filter(row => row.risk === 'high').length,
    maxFrp: auditHotspots.reduce((max, row) => Math.max(max, row.frp), 0),
    medianDistanceToCenterKm: medianDistance,
    maxDistanceToCenterKm: distances.length ? distances[distances.length - 1] : null
  };

  const dashboard = { summary, ranking, hotspots, auditHotspots };
  await fs.writeFile(path.join(DATA_DIR, 'dashboard-data.json'), JSON.stringify(dashboard, null, 2));
  await fs.writeFile(
    path.join(DATA_DIR, 'app-data.js'),
    `window.DASHBOARD_DATA = ${JSON.stringify(dashboard)};\nwindow.KELURAHAN_GEOJSON = ${JSON.stringify(boundaries)};\n`
  );
  process.stdout.write(`Selesai: ${hotspots.length} hotspot, ${ranking.length} kelurahan/desa terdeteksi.\n`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
