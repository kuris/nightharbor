const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const context = { window: {} };
vm.createContext(context);
for (const file of ['js/scenarios.js', 'js/harbor-rules.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file });
}
const { GAME_DATA: data, HarborRules: rules } = context.window;
assert.equal(data.days.length, 1);
const visitors = data.days[0].visitors;
assert.equal(visitors.length, 6);
assert.equal(new Set(visitors.map(v => v.id)).size, 6);
assert.deepEqual(Array.from(visitors, rules.verdict), ['pass','deny','pass','deny','pass','deny']);
assert.ok(rules.inspect(visitors[1]).some(s => s.includes('밀랍')));
assert.ok(rules.inspect(visitors[3]).some(s => s.includes('이름')));
assert.ok(rules.inspect(visitors[5]).some(s => s.includes('보물지도')));
visitors[2].prohibitedCargo = '은제 단검';
assert.equal(rules.verdict(visitors[2]), 'deny', 'Cargo inspection must alter the verdict');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const id of ['screen-title','screen-intro','screen-game','screen-settle','screen-ending','panel-mini','mini-stage','btn-pass','btn-check','btn-deny']) assert.ok(html.includes(`id="${id}"`), id);
for (const file of ['js/minigames.js','js/harbor-rules.js','css/harbor.css']) assert.ok(fs.existsSync(path.join(root,file)), file);
const images = JSON.parse(fs.readFileSync(path.join(root, 'tools/asset_manifest.json'), 'utf8')).images;
const voices = JSON.parse(fs.readFileSync(path.join(root, 'tools/voice_manifest.json'), 'utf8')).clips;
for (const item of [...images, ...voices]) assert.ok(fs.statSync(path.join(root, item.out)).size > 1000, item.out);
for (const file of ['assets/audio/bgm_title.mp3','assets/audio/bgm_day_01.mp3']) assert.ok(fs.statSync(path.join(root, file)).size > 1000, file);
console.log('DAY 1: six visitors, document rules, cargo verdict, screens, mini-games and assets OK');
