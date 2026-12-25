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

const examples = new Map();
for (const file of fs.readdirSync(path.join(root, 'source')).filter((name) => name.endsWith('.json')).sort()) {
  for (const entry of JSON.parse(fs.readFileSync(path.join(root, 'source', file), 'utf8')).entries) {
    const key = idiomKey(entry.idiom);
    if (entry.example && key.includes(' ') && !examples.has(key)) examples.set(key, entry.example.trim());
  }
}
const idioms = examples.size;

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
console.log(`idioms ${idioms}, keys with inflected forms ${examples.size}, files ${SHARDS}, total ${bytes} bytes, largest file ${largest} bytes`);
