import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  PRODUCTION_DOMAIN,
  SHARE_TARGETS,
  buildProductUrl,
  buildShareMessage,
  type ShareableProduct,
} from './share.ts';

const p: ShareableProduct = { id: 'abc 123', name: 'Fresh Yam', price: 2500, image: null };

test('buildProductUrl points to the server-rendered OG endpoint on production', () => {
  // The /share/product/{id} route is proxied to the backend so crawlers that do not run JS
  // (WhatsApp, Facebook, Telegram, iMessage) still see a real preview.
  assert.equal(buildProductUrl(p.id), `${PRODUCTION_DOMAIN}/share/product/abc%20123`);
  assert.ok(buildProductUrl(p.id).startsWith('https://agro-baba.com/share/'));
});

test('buildShareMessage names the product', () => {
  assert.match(buildShareMessage(p), /Fresh Yam/);
  assert.match(buildShareMessage(p), /AgroBaba/);
});

test('every share target builds a well-formed, encoded URL', () => {
  const url = buildProductUrl(p.id);
  const message = buildShareMessage(p);
  const expectedKeys = ['whatsapp', 'facebook', 'x', 'telegram', 'email'];
  assert.deepEqual(SHARE_TARGETS.map((t) => t.key), expectedKeys);
  for (const t of SHARE_TARGETS) {
    const href = t.buildHref(p, url, message);
    assert.ok(href.length > 0, `${t.key} href is empty`);
    if (t.key === 'email') {
      assert.ok(href.startsWith('mailto:?'), 'email uses mailto scheme');
      assert.ok(href.includes(encodeURIComponent(url).replace(/%2F/gi, '%2F')) || href.includes(encodeURIComponent(url)));
    } else {
      assert.ok(href.startsWith('https://'), `${t.key} must be https`);
    }
  }
});

test('WhatsApp link puts the message and url in the text param', () => {
  const t = SHARE_TARGETS.find((x) => x.key === 'whatsapp')!;
  const href = t.buildHref(p, buildProductUrl(p.id), buildShareMessage(p));
  assert.ok(href.startsWith('https://wa.me/?text='));
  const text = new URL(href).searchParams.get('text')!;
  assert.match(text, /Fresh Yam/);
  assert.ok(text.includes(PRODUCTION_DOMAIN));
});

test('Facebook sharer only carries u= (preview comes from OG tags on target page)', () => {
  const t = SHARE_TARGETS.find((x) => x.key === 'facebook')!;
  const href = t.buildHref(p, buildProductUrl(p.id), buildShareMessage(p));
  const u = new URL(href);
  assert.equal(u.hostname, 'www.facebook.com');
  assert.equal(u.searchParams.get('u'), buildProductUrl(p.id));
});

test('X intent carries both text and url', () => {
  const t = SHARE_TARGETS.find((x) => x.key === 'x')!;
  const u = new URL(t.buildHref(p, buildProductUrl(p.id), buildShareMessage(p)));
  assert.equal(u.hostname, 'twitter.com');
  assert.ok(u.searchParams.get('text'));
  assert.equal(u.searchParams.get('url'), buildProductUrl(p.id));
});
