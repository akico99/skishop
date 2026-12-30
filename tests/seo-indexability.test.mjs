import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

test('places the primary locality and business terms in the crawlable page title', () => {
  assert.match(html, /<title>무주리조트스키장 근처 무주놀러와스키샵&amp;렌탈샵<\/title>/);
});

test('provides a visible static heading and factual service introduction', () => {
  const heading = html.match(/<h1\b([^>]*)>([\s\S]*?)<\/h1>/i);
  assert.ok(heading, 'homepage should contain an H1 in the initial HTML');
  assert.doesNotMatch(heading[1], /\bhidden\b|display\s*:\s*none|aria-hidden\s*=\s*["']true/i);
  assert.match(heading[2].replace(/<[^>]+>/g, ''), /무주에 놀러 올 땐\s*손은 가볍게/);
  assert.match(html, /무주덕유산리조트 근처 · 새롭게 리모델링/);
  assert.match(html, /장비\(스키 or 보드\)와 의류\(상하의 세트\)는 놀러와가 준비하고, <br>스키장 앞 지정된 주차장에서 건네 드려요\./);
});
