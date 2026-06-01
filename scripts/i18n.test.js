const assert = require('assert');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

assert.match(html, /id="langId"/);
assert.match(html, /id="langEn"/);
assert.match(html, /const I18N =/);
assert.match(html, /Waste Burning Hotspot Risk Ranking/);
assert.match(html, /Ranking Kelurahan Rawan Bakar Sampah/);
assert.match(html, /setLanguage\('en'\)/);
assert.match(html, /setLanguage\('id'\)/);

console.log('i18n tests passed');
