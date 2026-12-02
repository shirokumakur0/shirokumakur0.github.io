const fs = require('node:fs');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const path = require('node:path');
const buildDir = process.argv[2] || '_site';
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');
const script = fs.readFileSync('assets/js/main.min.js', 'utf8');
const newsCount = (fs.readFileSync('_data/news.yml', 'utf8').match(/^- date:/gm) || []).length;
const homeContent = new JSDOM(html);
assert.equal(homeContent.window.document.querySelectorAll('.news-list__item').length, newsCount);
homeContent.window.close();
const newsContent = new JSDOM(fs.readFileSync(path.join(buildDir, 'news/index.html'), 'utf8'));
assert.equal(newsContent.window.document.querySelectorAll('.news-list__item').length, newsCount, 'News archive must contain all entries, not a redirect');
newsContent.window.close();
const publicationsContent = new JSDOM(fs.readFileSync(path.join(buildDir, 'publications/index.html'), 'utf8'));
const paperCount = fs.readdirSync('_publications').filter(file => file.endsWith('.md')).length;
assert.equal(publicationsContent.window.document.querySelectorAll('.publication-entry').length, paperCount);
publicationsContent.window.close();
for (const page of ['index.html', 'cv/index.html', 'publications/index.html', 'news/index.html', 'talks/index.html']) {
  const content = new JSDOM(fs.readFileSync(path.join(buildDir, page), 'utf8'));
  const doc = content.window.document;
  assert.equal(doc.querySelectorAll('h1').length, 1, `${page}: one page heading`);
  assert.ok(doc.querySelector('meta[name="description"]')?.content.trim(), `${page}: description`);
  assert.ok(doc.querySelector('meta[property="og:title"]')?.content.trim(), `${page}: sharing title`);
  assert.equal(doc.querySelector('#theme-preference, .theme-control'), null, `${page}: no manual theme control`);
  content.window.close();
}
for (const excluded of ['teaching', 'markdown', 'talkmap', 'scripts', 'talkmap.py', 'package-lock.json']) {
  assert.equal(fs.existsSync(path.join(buildDir, excluded)), false, `${excluded} must not be published`);
}

function create({ desktop = false, blockedStorage = false, savedTheme } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost:4000', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window: w } = dom;
  const queries = new Map();
  w.matchMedia = query => {
    if (!queries.has(query)) {
      const value = new w.EventTarget();
      value.matches = desktop;
      value.media = query;
      queries.set(query, value);
    }
    return queries.get(query);
  };
  if (savedTheme) w.localStorage.setItem('color-theme', savedTheme);
  if (blockedStorage) Object.defineProperty(w, 'localStorage', {get() {throw new Error('Storage unavailable');}});
  for (const node of w.document.querySelectorAll('head script:not([src])')) {
    if (node.type !== 'application/ld+json') w.eval(node.textContent);
  }
  w.eval(script);
  return {dom,w,queries};
}
const {dom,w,queries} = create();
const d = w.document;
const toggle = d.querySelector('.site-nav__toggle');
const panel = d.querySelector('#site-nav-links');
assert.equal(panel.hidden, true);
toggle.click(); assert.equal(panel.hidden, false);
assert.equal(toggle.getAttribute('aria-expanded'), 'true');
panel.querySelector('a').focus();
panel.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
assert.equal(panel.hidden, true); assert.equal(d.activeElement, toggle);
toggle.click(); d.body.click(); assert.equal(panel.hidden, true);
const profile = d.querySelector('.author__links-toggle');
profile.click(); assert.equal(d.querySelector('#author-links').hidden, false);
profile.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
assert.equal(d.querySelector('#author-links').hidden, true);
const wide = queries.get('(min-width: 64em)'); wide.matches = true; wide.dispatchEvent(new w.Event('change'));
assert.equal(toggle.hidden, true); assert.equal(panel.hidden, false);
d.querySelector('.skip-link').click(); assert.equal(d.activeElement.id, 'main');
dom.window.close();
const blocked = create({blockedStorage:true, savedTheme:'dark'});
const blockedToggle = blocked.w.document.querySelector('.site-nav__toggle');
blockedToggle.click();
assert.equal(blocked.w.document.querySelector('#site-nav-links').hidden, false, 'Navigation works when storage is unavailable');
assert.equal(blocked.w.document.querySelector('#theme-preference, .theme-control'), null);
blocked.dom.window.close();
const legacy = create({desktop:true, savedTheme:'dark'});
assert.equal(legacy.w.localStorage.getItem('color-theme'), 'dark', 'Existing preferences are left untouched');
assert.equal(legacy.w.document.querySelector('#site-nav-links').hidden, false);
assert.equal(legacy.w.document.querySelector('.site-nav__toggle').hidden, true);
assert.equal(legacy.w.document.documentElement.hasAttribute('data-theme'), false, 'Legacy preference must not set a theme override');
assert.equal(legacy.w.document.documentElement.hasAttribute('data-theme-preference'), false);
legacy.dom.window.close();
// jsdom does not render media-query colors; OS theme appearance is checked in a browser.
console.log('DOM checks passed: content/metadata, no theme selector, storage-independent startup, responsive menus, Escape/focus, outside click, skip link.');
