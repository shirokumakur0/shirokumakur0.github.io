const fs = require('node:fs');
const assert = require('node:assert/strict');
const { JSDOM } = require('jsdom');
const path = require('node:path');
const buildDir = process.argv[2] || '_site';
const html = fs.readFileSync(path.join(buildDir, 'index.html'), 'utf8');
const script = fs.readFileSync('assets/js/main.min.js', 'utf8');
const newsCount = (fs.readFileSync('_data/news.yml', 'utf8').match(/^- date:/gm) || []).length;

function assertNavigation(doc, context) {
  const panel = doc.querySelector('#site-nav-links');
  assert.ok(panel, `${context}: navigation exists`);
  assert.equal(doc.querySelector('.site-nav__toggle'), null, `${context}: navigation needs no Menu button`);
  const links = Array.from(panel.querySelectorAll('a'));
  // Home is retained in markup; CSS shows it only on iPhone and Android.
  assert.deepEqual(links.map(link => link.textContent.trim()), ['Home', 'Curriculum Vitae', 'Publications', 'Talks'], `${context}: full navigation labels`);
  assert.deepEqual(links.map(link => new URL(link.getAttribute('href'), 'http://localhost:4000').pathname), ['/', '/cv/', '/publications/', '/talks/'], `${context}: navigation destinations`);
  for (const link of links) {
    assert.equal(link.closest('[hidden]'), null, `${context}: ${link.textContent.trim()} is directly available`);
  }
}

function assertProfileLinks(doc, context) {
  // Check the markup retained for desktop; responsive visibility is checked in a browser.
  const panel = doc.querySelector('#author-links');
  assert.ok(panel, `${context}: profile link markup exists`);
  assert.equal(doc.querySelector('.author__links-toggle'), null, `${context}: profile links need no disclosure button`);
  const links = Array.from(panel.querySelectorAll('a'));
  assert.ok(links.length > 0, `${context}: profile contains service links`);
  for (const link of links) {
    const label = link.querySelector('.author__link-label');
    assert.ok(label?.textContent.trim(), `${context}: each profile link has a service name`);
    const name = label.textContent.trim();
    assert.equal(label.closest('[hidden], [aria-hidden="true"]'), null, `${context}: ${name} label is not unconditionally hidden`);
    assert.equal(link.closest('[hidden], [aria-hidden="true"]'), null, `${context}: ${name} link is not unconditionally hidden`);
    assert.notEqual(link.getAttribute('tabindex'), '-1', `${context}: ${name} retains keyboard access when the sidebar is shown`);
    const icons = Array.from(link.querySelectorAll('i, svg'));
    assert.ok(icons.length > 0, `${context}: ${name} has an icon`);
    for (const icon of icons) {
      assert.equal(icon.getAttribute('aria-hidden'), 'true', `${context}: ${name} icon is decorative`);
    }
    const destination = new URL(link.getAttribute('href'));
    assert.ok(['https:', 'http:', 'mailto:'].includes(destination.protocol), `${context}: ${name} has a supported link destination`);
    assert.ok(destination.protocol === 'mailto:' ? destination.pathname.includes('@') : destination.hostname, `${context}: ${name} has a valid destination`);
  }
}

const homeContent = new JSDOM(html);
const newsContent = new JSDOM(fs.readFileSync(path.join(buildDir, 'news/index.html'), 'utf8'));
function newsEntries(doc) {
  return Array.from(doc.querySelectorAll('.news-list__item'), item => ({
    date: item.querySelector('time').getAttribute('datetime'),
    label: item.querySelector('time').textContent.trim(),
    text: item.querySelector('.news-list__text').textContent.trim().replace(/\s+/g, ' ')
  }));
}
const homeNews = newsEntries(homeContent.window.document);
const archiveNews = newsEntries(newsContent.window.document);
assert.equal(homeNews.length, Math.min(5, newsCount), 'Home shows at most five News entries');
assert.equal(archiveNews.length, newsCount, 'News archive must contain all entries, not a redirect');
assert.deepEqual(homeNews, archiveNews.slice(0, 5), 'Home preserves the latest archive entries, dates, text, and order');
const archiveLink = homeContent.window.document.querySelector('.news-archive-link a');
assert.ok(archiveLink, 'Home links to the full News archive');
assert.equal(archiveLink.textContent.trim(), 'View all news');
assert.equal(new URL(archiveLink.getAttribute('href'), 'http://localhost:4000').pathname, '/news/');
assert.equal(homeContent.window.document.querySelector('.news-scroll'), null, 'Home News has no nested scroll wrapper');
homeContent.window.close();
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
  assert.equal(doc.querySelector('.page__footer a[href$="feed.xml"]'), null, `${page}: no empty Feed link in footer`);
  assert.equal(doc.querySelector('head link[rel~="alternate"][type="application/atom+xml"]'), null, `${page}: no empty Atom feed discovery`);
  assertNavigation(doc, `${page} without JavaScript`);
  assertProfileLinks(doc, `${page} without JavaScript`);
  content.window.close();
}
for (const excluded of ['teaching', 'markdown', 'talkmap', 'scripts', 'talkmap.py', 'package-lock.json']) {
  assert.equal(fs.existsSync(path.join(buildDir, excluded)), false, `${excluded} must not be published`);
}

function create({ blockedStorage = false, savedTheme } = {}) {
  const dom = new JSDOM(html, { url: 'http://localhost:4000', runScripts: 'outside-only', pretendToBeVisual: true });
  const { window: w } = dom;
  if (savedTheme) w.localStorage.setItem('color-theme', savedTheme);
  if (blockedStorage) Object.defineProperty(w, 'localStorage', {get() {throw new Error('Storage unavailable');}});
  for (const node of w.document.querySelectorAll('head script:not([src])')) {
    if (node.type !== 'application/ld+json') w.eval(node.textContent);
  }
  w.eval(script);
  return {dom,w};
}
const {dom,w} = create();
const d = w.document;
const panel = d.querySelector('#site-nav-links');
assertNavigation(d, 'After JavaScript startup');
assertProfileLinks(d, 'Home after JavaScript startup');
panel.querySelector('a').focus();
panel.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
assert.equal(d.activeElement, panel.querySelector('a'), 'Navigation keeps focus after Escape');
d.body.click();
assertNavigation(d, 'After Escape and outside click');
const profileLinks = d.querySelector('#author-links');
profileLinks.querySelector('a').focus();
profileLinks.dispatchEvent(new w.KeyboardEvent('keydown', {key:'Escape', bubbles:true}));
assert.equal(d.activeElement, profileLinks.querySelector('a'), 'Home profile link keeps focus after Escape');
d.body.click();
panel.querySelector('a').focus();
assertProfileLinks(d, 'Home after Escape, outside click, and moving focus');
d.querySelector('.skip-link').click(); assert.equal(d.activeElement.id, 'main');
dom.window.close();
const blocked = create({blockedStorage:true, savedTheme:'dark'});
assertNavigation(blocked.w.document, 'Storage unavailable');
assertProfileLinks(blocked.w.document, 'Home with storage unavailable');
assert.equal(blocked.w.document.querySelector('#theme-preference, .theme-control'), null);
blocked.dom.window.close();
const legacy = create({savedTheme:'dark'});
assert.equal(legacy.w.localStorage.getItem('color-theme'), 'dark', 'Existing preferences are left untouched');
assertNavigation(legacy.w.document, 'Legacy theme preference');
assertProfileLinks(legacy.w.document, 'Home with legacy theme preference');
assert.equal(legacy.w.document.documentElement.hasAttribute('data-theme'), false, 'Legacy preference must not set a theme override');
assert.equal(legacy.w.document.documentElement.hasAttribute('data-theme-preference'), false);
legacy.dom.window.close();
// jsdom does not render responsive layouts or media-query colors; those are checked in a browser.
console.log('DOM checks passed: content/metadata, no theme selector, storage-independent startup, navigation and profile-link markup, home focus and skip-link interactions.');
