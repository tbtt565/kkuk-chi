// Fetches an official CHI programme feed and writes the slim files the app loads.
//   node tools/build-data.mjs            -> chi2026 (default)
//   node tools/build-data.mjs sandbox    -> the deliberately awkward test feed
//   node tools/build-data.mjs chi2026 path/to/latest.json   (use a file you already downloaded)
// Programme data © ACM CHI, CC BY-NC-SA 4.0. The generated files keep that licence (see data/LICENCE.md).
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { slimProgramme } from '../js/slim.js';

const BASE = 'https://chidigitalexperience.org/data';
const edition = process.argv[2] || 'chi2026';
const localFile = process.argv[3];

async function getJson(url) {
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) throw new Error(`${url} -> HTTP ${res.status}`);
  return res.json();
}

const version = await getJson(`${BASE}/${edition}/version.json?t=${Date.now()}`);
const feed = localFile ? JSON.parse(await readFile(localFile, 'utf8')) : await getJson(version.revision_url);
const { programme, abstracts } = slimProgramme(feed, { edition, revision: version.revision });
programme.generatedAt = version.generated_at;

await mkdir(new URL('../data/', import.meta.url), { recursive: true });
const p = new URL(`../data/${edition}.json`, import.meta.url);
const a = new URL(`../data/${edition}-abstracts.json`, import.meta.url);
await writeFile(p, JSON.stringify(programme));
await writeFile(a, JSON.stringify(abstracts));
console.log(
  `${edition} rev ${version.revision}: ${programme.sessions.length} sessions, ` +
    `${Object.keys(programme.contents).length} talks -> ${(JSON.stringify(programme).length / 1e6).toFixed(2)} MB ` +
    `+ abstracts ${(JSON.stringify(abstracts).length / 1e6).toFixed(2)} MB`,
);
