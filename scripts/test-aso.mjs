// Offline self-check of the scoring and listing advice: node test.mjs
import assert from 'node:assert/strict';
import { scoreKeyword, listingAdvice, tokens, reviewWords, CATEGORIES, CHARTS, categoryId } from '../src/server/aso/aso.mjs';

const strong = Array.from({ length: 10 }, (_, i) => ({ title: `Resume Builder ${i}`, installs: 50e6, score: 4.7 }));
const weak = Array.from({ length: 10 }, () => ({ title: 'Something else', installs: 1000, score: 3.5 }));

const head = scoreKeyword('android', 'resume builder', { prefix: 3, position: 1 }, strong);
const tail = scoreKeyword('android', 'resume builder for nurses offline', { prefix: 20, position: 4 }, weak);
const none = scoreKeyword('android', 'zzqx', null, []);
assert.ok(head.popularity > tail.popularity, 'head term is more popular than long tail');
assert.ok(head.difficulty > tail.difficulty, 'strong exact-title competition is harder');
assert.deepEqual(none, { popularity: 0, difficulty: 0, opportunity: 0 });
for (const s of [head, tail]) for (const v of Object.values(s)) assert.ok(v >= 0 && v <= 100);

const ios = { store: 'ios', title: 'Nano CV: Resume Builder', summary: '', description: 'Build a resume.' };
const r = listingAdvice(ios, ['resume builder', 'cv maker'], [{ word: 'templates', apps: 4 }]);
assert.equal(r.keywords[0].inTitle, true);
assert.equal(r.keywords[1].inTitle, false);
assert.ok(r.advice.some((a) => a.level === 'warn' && a.text.includes('cv maker')));
assert.ok(r.ideas.title.every((t) => t.length <= 30));
const r2 = listingAdvice({ ...ios, summary: 'Listening & Spelling Practice' }, ['listening practice']);
assert.equal(r2.keywords[0].wordsCovered, true);
assert.ok(!r2.advice.some((a) => a.level === 'warn' && a.text.includes('listening practice')));
assert.deepEqual(tokens('Éditeur PDF & Notes pour iPad'), ['editeur', 'pdf', 'notes', 'ipad']);

const words = reviewWords([
  { score: 1, text: "Crashes a lot, can't login" }, { score: 2, title: 'Crashes', text: 'It crashes. Crashes!' },
  { score: 5, text: 'Simple and offline' }, { score: 4, text: 'Works offline' },
]);
assert.deepEqual(words, { negative: [{ word: 'crashes', count: 2 }], positive: [{ word: 'offline', count: 2 }] }, 'one vote per review, split by rating');
// A scraper update that renames a constant would silently return the wrong chart.
for (const s of ['android', 'ios']) for (const k of Object.keys(CATEGORIES)) assert.ok(categoryId(s, k), `${s} category ${k}`);
for (const ids of Object.values(CHARTS)) assert.ok(ids.every(Boolean));
console.log('ok');
