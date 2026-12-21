import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const outfitSection = html.slice(html.indexOf('id="outfit-section"'), html.indexOf('id="lesson-section"'));
const requires = (source, pattern, behavior) => assert.ok(pattern.test(source), `Missing behavior: ${behavior}`);

test('lists item rental prices and separates gloves and socks as sales items', () => {
  assert.doesNotMatch(outfitSection, /풀세트/, 'the full-set offer was removed on 2026-12-21');
  requires(outfitSection, /의류<\/span><strong[^>]*>20,000원/, 'the clothing price');
  requires(outfitSection, /장비<\/span><strong[^>]*>20,000원/, 'the equipment price');
  requires(outfitSection, /헬멧<\/span><strong[^>]*>15,000원/, 'the helmet price');
  requires(outfitSection, /장갑·양말은[\s\S]{0,40}판매/, 'the separate-sale note for gloves and socks');
});

test('provides outfit and equipment as selectable profile-style photo grids', () => {
  requires(outfitSection, /role="tablist"/, 'accessible category tabs');
  requires(outfitSection, /data-lookbook-tab="outfit"[^>]*aria-selected="true"/, 'an initially selected outfit tab');
  requires(outfitSection, /data-lookbook-tab="equipment"/, 'an equipment tab');
  requires(outfitSection, /data-lookbook-grid="outfit"[^>]*role="tabpanel"/, 'an outfit photo grid');
  requires(outfitSection, /data-lookbook-grid="equipment"[^>]*role="tabpanel"/, 'an equipment photo grid');
  requires(outfitSection, /class="[^"]*lookbook-grid/, 'the profile-style grid layout');
});

test('opens photos in an accessible story viewer with navigation and a booking action', () => {
  requires(html, /id="lookbook-story-viewer"[^>]*role="dialog"[^>]*aria-modal="true"/, 'an accessible photo viewer dialog');
  requires(html, /data-story-prev/, 'a previous-photo control');
  requires(html, /data-story-next/, 'a next-photo control');
  requires(html, /data-story-close/, 'a close control');
  requires(html, /data-story-booking[^>]*>[^<]*이 스타일로 예약하기/, 'a booking action');
  requires(html, /function openLookbookStory\s*\(/, 'opening the selected photo');
  requires(html, /function closeLookbookStory\s*\(/, 'closing and restoring focus from the viewer');
});

test('defers all outfit and equipment gallery images until they are needed', () => {
  const imageTags = outfitSection.match(/<img\b[^>]*>/g) || [];
  assert.ok(imageTags.length >= 10, `expected at least 10 gallery images, received ${imageTags.length}`);
  for (const tag of imageTags) assert.match(tag, /loading="lazy"/);
});

test('uses factual, descriptive alternative text for hero slide photos', () => {
  requires(html, /img\.alt\s*=\s*d\.alt\s*\|\|\s*\[texts\.title/, 'descriptive hero-photo alternative text');
  assert.doesNotMatch(html, /<img id="main-slide-img"[^>]*alt="배너"/);
  assert.doesNotMatch(html, /풀세트 단돈/, 'the full-set hero slide was removed on 2026-12-21');
  assert.doesNotMatch(html, /desc:'장비 \+ 의류 \+ 헬멧 \+ 고글 \+ 장갑/);
});

test('shows the nine full-body model shots in the season lookbook carousel', () => {
  const deck = html.match(/const deckImages = \[([\s\S]*?)\];/);
  assert.ok(deck, 'deck image list should exist');
  const srcs = [...deck[1].matchAll(/src:'\.\/(assets\/photos\/lookbook\/full-[^']+)'/g)].map((m) => m[1]);
  assert.equal(srcs.length, 9);
  for (const rel of srcs) assert.ok(fs.existsSync(path.join(root, rel)), `Missing model photo: ${rel}`);
  requires(html, /id="lookbook-deck-count"[^>]*>01 \/ 09</, 'a deck counter matching nine photos');
  // 카드를 누르면 같은 사진부터 크게 보기가 열리도록 의류 탭 첫 9장과 순서가 같아야 함
  const outfitSrcs = [...outfitSection.matchAll(/data-story-category="outfit" data-story-src="\.\/([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(outfitSrcs.slice(0, 9), srcs);
});
