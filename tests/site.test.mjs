// Static checks for the portfolio. Run with `npm test` (Node's built-in test runner, no dependencies).
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE_URL = 'https://www.mustaphabenkada.com/';
const html = readFileSync(join(ROOT, 'index.html'), 'utf8');

const attrValues = (attr) => [...html.matchAll(new RegExp(`\\s${attr}="([^"]*)"`, 'g'))].map((m) => m[1]);
const meta = (key, name) => html.match(new RegExp(`<meta ${key}="${name}" content="([^"]*)"`))?.[1];

// Reads width/height from a JPEG's SOF marker or a PNG's IHDR chunk.
const imageSize = (file) => {
  const buf = readFileSync(file);

  if (buf.toString('ascii', 1, 4) === 'PNG') {
    return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }

  let i = 2;

  while (i < buf.length) {
    const marker = buf[i + 1];

    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
    }

    i += 2 + buf.readUInt16BE(i + 2);
  }

  throw new Error(`No image size found in ${file}`);
};

test('every local href/src/srcset points to a file that exists', () => {
  const srcsets = attrValues('srcset').flatMap((v) => v.split(',').map((c) => c.trim().split(/\s+/)[0]));
  const local = [...attrValues('href'), ...attrValues('src'), ...srcsets]
    .filter((v) => v && !/^(https?:|mailto:|tel:|#|data:)/.test(v));
  const missing = local.filter((v) => !existsSync(join(ROOT, decodeURI(v.split(/[?#]/)[0]))));

  assert.ok(local.length > 0);
  assert.deepEqual(missing, []);
});

test('every in-page #anchor has a matching id', () => {
  const ids = new Set(attrValues('id'));
  const broken = attrValues('href').filter((v) => v.startsWith('#') && v.length > 1 && !ids.has(v.slice(1)));

  assert.deepEqual(broken, []);
});

test('every <img> has alt text', () => {
  const missing = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((tag) => !/\salt="/.test(tag));

  assert.deepEqual(missing, []);
});

test('title and meta description are within search-result limits', () => {
  const title = html.match(/<title>([^<]+)<\/title>/)?.[1] ?? '';
  const description = meta('name', 'description') ?? '';

  assert.ok(title.length >= 20 && title.length <= 65, `title is ${title.length} chars`);
  assert.ok(description.length >= 70 && description.length <= 165, `description is ${description.length} chars`);
});

test('canonical, Open Graph and Twitter tags are present and absolute', () => {
  assert.match(html, new RegExp(`<link rel="canonical" href="${SITE_URL}"`));
  assert.equal(meta('property', 'og:url'), SITE_URL);

  for (const [key, name] of [
    ['property', 'og:title'], ['property', 'og:description'], ['property', 'og:image'],
    ['name', 'twitter:card'], ['name', 'twitter:image'],
  ]) {
    assert.ok(meta(key, name), `missing ${name}`);
  }

  for (const image of [meta('property', 'og:image'), meta('name', 'twitter:image')]) {
    assert.ok(image.startsWith(SITE_URL), `${image} must be an absolute URL on ${SITE_URL}`);
  }
});

test('the social preview image exists, is 1200x630 and small enough for WhatsApp', () => {
  const file = join(ROOT, new URL(meta('property', 'og:image')).pathname);
  const { width, height } = imageSize(file);

  assert.deepEqual({ width, height }, { width: 1200, height: 630 });
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '630');
  assert.ok(readFileSync(file).length < 300 * 1024, 'og image should stay under 300 KB');
});

test('JSON-LD structured data is valid JSON', () => {
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];

  assert.ok(blocks.length > 0);

  for (const [, json] of blocks) {
    assert.doesNotThrow(() => JSON.parse(json));
  }
});

test('robots.txt allows crawling and points at the sitemap', () => {
  const robots = readFileSync(join(ROOT, 'robots.txt'), 'utf8');

  assert.match(robots, /^User-agent: \*$/m);
  assert.doesNotMatch(robots, /^Disallow: \/\s*$/m);
  assert.match(robots, new RegExp(`^Sitemap: ${SITE_URL}sitemap.xml$`, 'm'));
});

test('sitemap.xml lists the canonical URL and only existing images', () => {
  const sitemap = readFileSync(join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const images = [...sitemap.matchAll(/<image:loc>([^<]+)<\/image:loc>/g)].map((m) => m[1]);

  assert.match(sitemap, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
  assert.ok(locs.includes(SITE_URL));
  assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);

  for (const image of images) {
    assert.ok(existsSync(join(ROOT, new URL(image).pathname)), `${image} is missing`);
  }
});
