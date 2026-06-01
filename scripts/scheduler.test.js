const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const updateScript = fs.readFileSync(path.join(root, 'update-data.ps1'), 'utf8');
const installScript = fs.readFileSync(path.join(root, 'install-daily-update.ps1'), 'utf8');

assert.match(updateScript, /Start-Transcript/);
assert.match(updateScript, /logs/);
assert.match(updateScript, /node\s+\.\\scripts\\build-data\.js/);

assert.match(installScript, /BaliSampahDailyUpdate/);
assert.match(installScript, /New-ScheduledTaskTrigger\s+-Daily\s+-At\s+'06:00'/);
assert.match(installScript, /update-data\.ps1/);
assert.match(installScript, /Register-ScheduledTask/);
assert.match(installScript, /FIRMS_MAP_KEY/);

console.log('scheduler tests passed');
