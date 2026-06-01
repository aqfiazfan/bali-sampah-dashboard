const fs = require('fs/promises');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const OUT_FILE = path.join(DATA_DIR, 'kelurahan-bali.geojson');
const SERVICE = 'https://geoservices.big.go.id/gis/rest/services/BAPANAS/Batas_Administrasi/MapServer/2/query';
const CHUNK_SIZE = Number(process.env.BOUNDARY_CHUNK_SIZE || 20);

async function fetchJson(url) {
  const response = await fetch(url);
  const text = await response.text();
  if (!response.ok) throw new Error(`HTTP ${response.status}: ${text.slice(0, 200)}`);
  return JSON.parse(text.replace(/^\uFEFF/, ''));
}

function queryUrl(params) {
  const url = new URL(SERVICE);
  Object.entries(params).forEach(([key, value]) => url.searchParams.set(key, value));
  return url.toString();
}

async function main() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const idsUrl = queryUrl({
    where: "WADMPR='Bali'",
    returnIdsOnly: 'true',
    f: 'json'
  });
  const idsData = await fetchJson(idsUrl);
  const ids = idsData.objectIds || [];
  if (!ids.length) throw new Error('Tidak ada OBJECTID batas Bali dari BIG.');

  const chunks = [];
  for (let index = 0; index < ids.length; index += CHUNK_SIZE) {
    chunks.push(ids.slice(index, index + CHUNK_SIZE));
  }

  const parts = ['{"type":"FeatureCollection","features":['];
  let total = 0;
  for (let index = 0; index < chunks.length; index += 1) {
    const chunk = chunks[index];
    const url = queryUrl({
      objectIds: chunk.join(','),
      outFields: 'OBJECTID,WADMKD,WADMKC,WADMKK,WADMPR,KDEPUM,KDCPUM,KDPKAB,LUASWH',
      returnGeometry: 'true',
      outSR: '4326',
      geometryPrecision: '4',
      maxAllowableOffset: '0.0005',
      f: 'geojson'
    });
    const geojson = await fetchJson(url);
    const features = geojson.features || [];
    for (const feature of features) {
      if (total > 0) parts.push(',');
      parts.push(JSON.stringify(feature));
      total += 1;
    }
    process.stdout.write(`BIG ${index + 1}/${chunks.length}: ${features.length} fitur, total ${total}\n`);
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  parts.push(']}');
  await fs.writeFile(OUT_FILE, parts.join(''));

  const finalText = await fs.readFile(OUT_FILE, 'utf8');
  const parsed = JSON.parse(finalText);
  process.stdout.write(`Selesai: ${parsed.features.length} batas kelurahan/desa Bali -> ${OUT_FILE}\n`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
