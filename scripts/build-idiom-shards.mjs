// Writes idioms/en/<shard>.json from the files in source/.
// Usage: node scripts/build-idiom-shards.mjs [path to Funlingo's static/wordmeta/en-phrases.json]
// With the phrase pack, every listed inflected form of an idiom ("kicked the
// bucket") is also given the idiom's example.
// The key and the hash are the ones Funlingo's src/background/sentenceProxy.js
// uses to find an idiom's file (idiomKey, idiomShard): change both together.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SHARDS = 64;
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const idiomKey = (phrase) => String(phrase || '').toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ').trim();
const idiomShard = (key) => {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(key)) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
  return (hash % SHARDS).toString(16).padStart(2, '0');
};

// plain/plain-wordings.json: for an idiom's example, the same sentence said in
// plain words ("It'll be very easy."), which Funlingo translates for the reader
// in place of the idiom's own words; and the idioms whose example in source/
// is not an example at all (a dictionary note), which get none.
const wordings = JSON.parse(fs.readFileSync(path.join(root, 'plain', 'plain-wordings.json'), 'utf8'));
const notExamples = new Set(wordings.rejected);

// The meaning the card shows beside the idiom's name: the first senses of a
// long dictionary definition, up to about 140 characters.
const shortMeaning = (meaning) => {
  const parts = String(meaning || '').replace(/\s+/g, ' ').trim().split(/;\s+/);
  let kept = parts[0] || '';
  for (const part of parts.slice(1)) {
    if (`${kept}; ${part}`.length > 140) break;
    kept = `${kept}; ${part}`;
  }
  return kept;
};

const examples = new Map();
for (const file of fs.readdirSync(path.join(root, 'source')).filter((name) => name.endsWith('.json')).sort()) {
  for (const entry of JSON.parse(fs.readFileSync(path.join(root, 'source', file), 'utf8')).entries) {
    const key = idiomKey(entry.idiom);
    if (!entry.example || !key.includes(' ') || examples.has(key) || notExamples.has(key)) continue;
    const plain = (wordings.plain[key] || '').trim();
    const meaning = shortMeaning(entry.meaning);
    examples.set(key, plain || meaning ? [entry.example.trim(), plain, meaning] : entry.example.trim());
  }
}
const idioms = examples.size;
const withPlain = [...examples.values()].filter((value) => Array.isArray(value) && value[1]).length;
const withMeaning = [...examples.values()].filter((value) => Array.isArray(value) && value[2]).length;

const packPath = process.argv[2];
if (packPath) {
  const pack = JSON.parse(fs.readFileSync(packPath, 'utf8')).entries;
  // An idiom the phrase pack does not list has no inflected forms there
  // ("cost an arm and a leg"): its first word is given the regular endings.
  // A form that is not a word ("bited") is never asked for.
  const listed = new Set(Object.keys(pack).map(idiomKey));
  for (const [key, example] of [...examples]) {
    if (listed.has(key)) continue;
    const [first, ...rest] = key.split(' ');
    if (!/^[a-z]{3,}$/.test(first)) continue;
    const stem = first.endsWith('e') ? first.slice(0, -1) : first;
    const forms = [/(s|x|z|ch|sh)$/.test(first) ? `${first}es` : `${first}s`, `${stem}ing`, `${stem}ed`];
    for (const form of forms) {
      const alias = [form, ...rest].join(' ');
      if (!examples.has(alias)) examples.set(alias, example);
    }
  }
  for (const [term, value] of Object.entries(pack)) {
    const key = idiomKey(term);
    const example = examples.get(idiomKey(value[1]));
    if (example && key.includes(' ') && !examples.has(key)) examples.set(key, example);
  }
}

const shards = new Map();
for (const [key, example] of examples) {
  const shard = idiomShard(key);
  if (!shards.has(shard)) shards.set(shard, {});
  shards.get(shard)[key] = example;
}
const out = path.join(root, 'idioms', 'en');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
let bytes = 0;
let largest = 0;
for (let i = 0; i < SHARDS; i += 1) {
  const name = i.toString(16).padStart(2, '0');
  const sorted = Object.fromEntries(Object.entries(shards.get(name) || {}).sort(([a], [b]) => (a < b ? -1 : 1)));
  const text = JSON.stringify(sorted);
  fs.writeFileSync(path.join(out, `${name}.json`), text);
  bytes += text.length;
  largest = Math.max(largest, text.length);
}
console.log(`idioms ${idioms}, with plain wording ${withPlain}, with meaning ${withMeaning}, keys with inflected forms ${examples.size}, files ${SHARDS}, total ${bytes} bytes, largest file ${largest} bytes`);
