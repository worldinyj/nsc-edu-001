// Emulated phones (WebKit and Chrome), QR landing, projector sizes, and the tree a screen reader is given.
// Emulation only: it does not replace a real phone camera, real iOS/Android, or a real screen reader.
//   PLAYWRIGHT_MODULE, CHROME_PATH, SHOTS   as in classroom.mjs
//   WEBKIT_PATH        optional WebKit executable
//   TOOLS_DIR          directory whose node_modules has axe-core, jsqr, pngjs and qrcode
//   HOST               address the phones use (default 127.0.0.1); a LAN address tests the plain-HTTP classroom case
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import net from 'node:net';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../..', import.meta.url));
const {chromium, webkit, devices} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const toolsDir = resolve(process.env.TOOLS_DIR || root), tools = createRequire(join(toolsDir, 'x.js'));
const axeSource = readFileSync(tools.resolve('axe-core/axe.min.js'), 'utf8'), jsQR = tools('jsqr'), {PNG} = tools('pngjs');
const HOST = process.env.HOST || '127.0.0.1', key = randomBytes(16).toString('hex');
const dir = mkdtempSync(join(tmpdir(), 'sc-dev-'));
let passed = 0, failed = 0, child, chrome, safari;
const errors = [], fonts = [];

async function step(name, fn) {
  try { const d = await fn(); passed++; console.log('PASS', name, d ?? ''); }
  catch (e) { failed++; console.log('FAIL', name, '::', String(e.message).split('\n').slice(0, 12).join(' | ')); }
}
const button = (p, name) => p.getByRole('button', {name, exact: true});
const shot = (p, name) => process.env.SHOTS ? p.screenshot({path: resolve(process.env.SHOTS, name + '.png')}) : null;
async function page(browser, options) {
  const p = await (await browser.newContext({locale: 'ko-KR', ...options})).newPage();
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => errors.push(e.message));
  // Keep every sentence the live region has been given, in order.
  await p.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
    window.spoken = []; const e = document.querySelector('#announce');
    if (e) new MutationObserver(() => { if (e.textContent) window.spoken.push(e.textContent); }).observe(e, {childList: true, characterData: true, subtree: true});
  }));
  return p;
}
const readQr = png => { const p = PNG.sync.read(png); return jsQR(new Uint8ClampedArray(p.data), p.width, p.height)?.data ?? null; };

// axe, including the "needs review" results, which previously hid an ignored label.
async function axe(p, label) {
  const found = await p.evaluate(async src => {
    if (!window.axe) (0, eval)(src);
    const r = await window.axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']});
    return [...r.violations, ...r.incomplete.filter(x => x.id !== 'color-contrast')].map(v => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`);
  }, axeSource);
  assert.deepEqual(found, [], label);
}
// What assistive technology receives: every control named, headings in order, landmarks present, live region outside the redrawn part.
async function tree(p, label) {
  const snapshot = await p.locator('body').ariaSnapshot();
  const unnamed = snapshot.split('\n').filter(x => /^\s*- '?(button|link|textbox|combobox|checkbox|progressbar|img|searchbox)( \[[^\]]*\])*:?'?$/.test(x));
  assert.deepEqual(unnamed, [], label + ': unnamed');
  const levels = [...snapshot.matchAll(/- '?heading .*?\[level=(\d)\]/g)].map(m => Number(m[1]));
  assert.equal(levels.filter(x => x === 1).length, 1, label + ': one h1, got ' + levels);
  assert.equal(levels[0], 1, label + ': first heading');
  levels.reduce((a, b) => { assert.ok(b <= a + 1, `${label}: heading level jumps ${levels}`); return b; });
  for (const x of ['- banner', '- main']) assert.ok(snapshot.includes(x), label + ': ' + x);
  return snapshot;
}
async function fits(p, label) {
  const r = await p.evaluate(() => {
    const controls = [...document.querySelectorAll('button,a,input,select,summary')].filter(e => e.checkVisibility() && !e.closest('.sr-only'));
    const box = e => (e.closest('label') ?? e).getBoundingClientRect();
    return {
      wide: [document.documentElement.scrollWidth, innerWidth],
      small: controls.filter(e => !e.closest('.sources') && (box(e).height < 44 || box(e).width < 44)).map(e => e.outerHTML.slice(0, 80)),
      outside: [...document.querySelectorAll('main *')].filter(e => e.checkVisibility() && !e.closest('.sr-only') && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map(e => e.outerHTML.slice(0, 80)),
      // iOS zooms the page when a focused field has text below 16px.
      zoom: controls.filter(e => ['INPUT', 'SELECT'].includes(e.tagName) && e.type !== 'checkbox' && parseFloat(getComputedStyle(e).fontSize) < 16).map(e => e.outerHTML.slice(0, 80)),
      tiny: [...document.querySelectorAll('main *')].filter(e => e.checkVisibility() && [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()) && parseFloat(getComputedStyle(e).fontSize) < 14).map(e => e.outerHTML.slice(0, 80)),
    };
  });
  assert.ok(r.wide[0] <= r.wide[1], `${label}: wider than the screen ${r.wide}`);
  for (const k of ['small', 'outside', 'zoom', 'tiny']) assert.deepEqual(r[k].slice(0, 3), [], `${label}: ${k}`);
}
const check = async (p, label) => { await fits(p, label); await axe(p, label); await tree(p, label); };

try {
  for (const p of ['src', 'scripts', 'content', 'public', 'package.json']) cpSync(join(root, p), join(dir, p), {recursive: true});
  symlinkSync(join(toolsDir, 'node_modules'), join(dir, 'node_modules'));
  const probe = net.createServer().listen(0, '127.0.0.1'); await once(probe, 'listening');
  const port = probe.address().port; await new Promise(r => probe.close(r));
  const base = `http://${HOST}:${port}`;
  const env = {...process.env, TEACHER_KEY: key, PORT: String(port), PUBLIC_ORIGIN: base, STORAGE_MODE: 'memory', CATALOG_MODE: 'snapshot', RELEASE_PROFILE: 'local'};
  child = spawn(process.execPath, ['src/server.mjs'], {cwd: dir, env, stdio: ['ignore', 'ignore', 'inherit']});
  for (let i = 0; ; i++) { try { if ((await fetch(base + '/healthz')).ok) break; } catch {} if (i > 100 || child.exitCode !== null) throw Error('server not ready'); await new Promise(r => setTimeout(r, 100)); }
  chrome = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {})});
  safari = await webkit.launch({headless: true, ...(process.env.WEBKIT_PATH ? {executablePath: process.env.WEBKIT_PATH} : {})});
  console.log(`Chrome ${chrome.version()}, WebKit ${safari.version()}, ${base.replace(/\d+\.\d+\.\d+\.\d+/, x => x === '127.0.0.1' ? x : 'LAN address')}`);

  const touch = (width, height) => ({viewport: {width, height}, isMobile: true, hasTouch: true, deviceScaleFactor: 3});
  const ios = devices['iPhone 13'].userAgent, android = devices['Pixel 7'].userAgent;
  const phones = [
    ['iPhone SE', safari, devices['iPhone SE']], ['iPhone 13', safari, devices['iPhone 13']], ['iPhone 15 Pro Max', safari, devices['iPhone 15 Pro Max']],
    ['WebKit 360', safari, {...touch(360, 740), userAgent: ios}], ['WebKit 390', safari, {...touch(390, 844), userAgent: ios}],
    ['Galaxy S9+', chrome, devices['Galaxy S9+']], ['Pixel 7', chrome, devices['Pixel 7']],
    ['Chrome 360', chrome, {...touch(360, 740), userAgent: android}], ['Chrome 390', chrome, {...touch(390, 844), userAgent: android}],
    ['iPhone 13 landscape', safari, devices['iPhone 13 landscape']],
  ].map(([name, browser, {defaultBrowserType, ...options}]) => ({name, browser, options}));

  // The real case with the longest screens, one with a weak source, and a fictional one.
  const catalog = JSON.parse(readFileSync(join(root, 'content/catalog.snapshot.json'), 'utf8'));
  const all = Array.isArray(catalog) ? catalog : catalog.cases;
  const size = c => Math.max(...c.questions.map(q => JSON.stringify(q).length));
  const longest = all.filter(c => c.caseId.startsWith('SC-')).sort((a, b) => size(b) - size(a))[0].caseId;
  const ids = [longest, 'SC-1994-0001', 'DEMO-0001'], title = '스물 두 글자쯤 되는 조금 긴 안전문화 수업 이름';
  const total = all.filter(c => ids.includes(c.caseId)).reduce((n, c) => n + c.questions.length, 0);

  const teacher = await page(chrome, {viewport: {width: 1280, height: 800}});
  await teacher.goto(base);
  await teacher.locator('.case-pick').first().waitFor();
  for (const id of ids) await teacher.locator(`.case-pick input[value="${id}"]`).check();
  await teacher.getByLabel('수업명(선택, 교육생에게 보임)').fill(title);
  await teacher.getByLabel('강사 키').fill(key);
  await step('teacher first screen: axe and reading tree', async () => { await axe(teacher, 'start'); await tree(teacher, 'start'); });
  await button(teacher, '시연 세션 만들기').click();
  await button(teacher, '투사 화면 열기').click();
  const href = await teacher.getByRole('link', {name: '전용 투사 화면 열기'}).getAttribute('href');
  const code = (await teacher.locator('.join-code').textContent()).replace(/\D/g, '');

  const screens = [];
  for (const [width, height] of [[1920, 1080], [1280, 720]]) { const p = await page(chrome, {viewport: {width, height}}); await p.goto(base + href); screens.push({p, width, height}); }
  const projector = name => step(`projector: ${name}`, async () => {
    const sizes = [];
    for (const {p, width, height} of screens) {
      await p.waitForTimeout(200);
      const r = await p.evaluate(() => {
        const stage = document.querySelector('.stage'), seen = [...document.querySelectorAll('main *')].filter(e => e.checkVisibility() && !e.closest('.sr-only'));
        const text = seen.filter(e => [...e.childNodes].some(n => n.nodeType === 3 && n.data.trim()));
        const least = text.map(e => [parseFloat(getComputedStyle(e).fontSize), e.textContent.slice(0, 30)]).sort((a, b) => a[0] - b[0])[0];
        return {outside: seen.filter(e => { const b = e.getBoundingClientRect(); return b.bottom > innerHeight + 1 || b.right > innerWidth + 1; }).map(e => e.outerHTML.slice(0, 80)).slice(0, 2), stage: stage.scrollHeight <= stage.clientHeight + 1 && stage.scrollWidth <= stage.clientWidth + 1, sizes: [stage.scrollHeight, stage.clientHeight, stage.scrollWidth, stage.clientWidth, stage.style.fontSize, 'grows to', ...[...stage.children].map(e => e.className + ' ' + Math.round(e.getBoundingClientRect().height))].join(' '), least};
      });
      assert.deepEqual(r.outside, [], width + ' outside'); assert.ok(r.stage, `${width} stage scrolls ${r.sizes}`);
      await axe(p, width + ' ' + name); await tree(p, width + ' ' + name);
      if (!/ended/.test(name)) assert.equal(readQr(await p.screenshot()), `${base}/?code=${code}`, width + ' QR');
      sizes.push(`${height}p ${(r.least[0] / height * 100).toFixed(1)}% "${r.least[1]}"`); fonts.push([r.least[0] / height, name, r.least[1]]);
      await shot(p, `dev-projector-${width}-${name.replace(/\W+/g, '-')}`);
    }
    return 'smallest text ' + sizes.join(', ');
  });
  for (const {p} of screens) await p.waitForFunction(() => document.querySelector('.join-qr')?.naturalWidth > 0);
  await projector('lobby');

  const url = readQr(await screens[1].p.screenshot()), joined = [];
  for (const d of phones) await step(`QR address opens and joins: ${d.name}`, async () => {
    const p = await page(d.browser, d.options);
    joined.push({...d, p});
    await p.goto(url);
    await p.getByText('수업명: ' + title).waitFor();
    assert.equal(await p.getByLabel('참가 코드', {exact: true}).inputValue(), code);
    assert.equal(await p.getByLabel('강사 키').isVisible(), false);
    const b = await button(p, '안내에 동의하고 입장').boundingBox(), h = await p.evaluate(() => innerHeight);
    if (!/landscape/.test(d.name)) assert.ok(b.y + b.height <= h, `join button below the first screen: ${Math.round(b.y + b.height)} > ${h}`);
    let problem; try { await check(p, 'join'); } catch (e) { problem = e; }
    await shot(p, 'dev-join-' + d.name.replace(/\W+/g, '-'));
    await button(p, '안내에 동의하고 입장').tap();
    await button(p, '이 기기에서 나가기').waitFor();
    if (problem) throw problem;
    assert.equal(new URL(p.url()).search, '');
  });
  const everyone = (name, fn) => step(`${phones.length} phones: ${name}`, async () => {
    const bad = [];
    assert.equal(joined.length, phones.length);
    for (const d of joined) try { await fn(d.p, d); await shot(d.p, `dev-${name.replace(/\W+/g, '-')}-${d.name.replace(/\W+/g, '-')}`); } catch (e) { bad.push(d.name + ': ' + e.message.split('\n').slice(0, 6).join(' ')); }
    assert.equal(bad.join('\n'), '');
  });
  const press = async name => { await teacher.waitForFunction(() => !document.querySelector('[aria-disabled=true]')); await button(teacher, name).click(); };

  // Phones poll once a second, so give the two whose announcements are checked time to see the closed step.
  const closeVote = async () => { await press('투표 마감'); for (const i of [1, 6]) await joined[i].p.locator('.phase-pill', {hasText: '투표 마감'}).waitFor(); await press('결과 공개'); };

  await step('every phone counted', () => teacher.getByText(`참여 ${phones.length}명`).waitFor());
  await step('typing the code instead of scanning, with the keyboard open', async () => {
    const p = await page(safari, {...devices['iPhone 13']});
    await p.goto(base); await p.setViewportSize({width: 390, height: 380});
    await p.getByLabel('참가 코드', {exact: true}).tap();
    await p.keyboard.type(code.slice(0, 3) + ' ' + code.slice(3));
    await p.getByText('수업명: ' + title).waitFor();
    await fits(p, 'keyboard');
    await p.context().close();
  });
  await everyone('lobby', p => check(p, 'lobby'));
  await press('질문 열기');
  await everyone('question', async p => { await p.locator('button.option').first().waitFor(); await check(p, 'question'); });
  await projector('question');
  await everyone('vote', async p => {
    const i = joined.findIndex(d => d.p === p) % 3;
    await p.locator('button.option').nth(i).tap();
    await button(p, '선택 제출').tap();
    await p.getByText('접수 완료: ' + 'ABC'[i]).waitFor();
    assert.notEqual(await p.evaluate(() => document.activeElement.tagName), 'BODY', 'focus lost after voting');
    await p.evaluate(() => scrollTo(0, 0)); await check(p, 'voted');
  });
  await everyone('turned sideways and back, then reloaded', async p => {
    const v = p.viewportSize();
    await p.setViewportSize({width: v.height, height: v.width}); await fits(p, 'turned');
    await p.setViewportSize(v); await p.reload(); await p.getByText('접수 완료:', {exact: false}).waitFor();
  });
  await closeVote();
  await everyone('results', async p => { await p.getByText('내 선택:', {exact: false}).waitFor(); await check(p, 'results'); });
  await step('teacher results: axe and reading tree', async () => { await axe(teacher, 'results'); await tree(teacher, 'results'); });
  for (const {p} of screens) await p.locator('.results-box').waitFor();
  await projector('results');
  await press('해설 공개');
  await everyone('explanation', async p => { await p.locator('.explain-box').waitFor(); await check(p, 'explanation'); });
  for (const {p} of screens) await p.locator('.explain-box').waitFor();
  await projector('explanation');
  await press('재투표');
  await everyone('second vote', async p => { await p.locator('button.option').nth(1).tap(); await button(p, '선택 제출').tap(); await p.getByText('접수 완료: B').waitFor(); });
  await closeVote();
  for (const {p} of screens) await p.getByText('2차 결과', {exact: false}).waitFor();
  await projector('results of two votes');
  await press('해설 공개');
  for (const {p} of screens) await p.locator('.explain-box').waitFor();
  await projector('explanation after two votes');
  await step('a screen reader hears each step once, in order', async () => {
    for (const p of [joined[1].p, joined[6].p]) {
      const said = (await p.evaluate(() => window.spoken)).map(x => x.replace(/^질문 1, /, ''));
      assert.deepEqual(said, ['1차. 응답', '1차. 투표가 마감', '1차. 결과가', '1차. 해설이', '2차. 투표가 시작', '2차. 응답', '2차. 투표가 마감', '2차. 결과가', '2차. 해설이'].map((x, i) => said[i]?.startsWith(x) ? said[i] : x));
    }
  });
  for (let q = 1; q < total; q++) {
    await press('다음 질문'); await press('질문 열기');
    for (const {p} of screens) await p.locator('.question-box').waitFor();
    await projector(`question ${q + 1}`);
    for (const d of joined.slice(0, 4)) { await d.p.locator('button.option').nth(q % 3).tap(); await button(d.p, '선택 제출').tap(); await d.p.getByText('접수 완료:', {exact: false}).waitFor(); }
    await press('투표 마감'); await press('결과 공개');
    for (const {p} of screens) await p.locator('.results-box').waitFor();
    await projector(`results ${q + 1}`);
    await press('해설 공개');
    for (const {p} of screens) await p.locator('.explain-box').waitFor();
    await projector(`explanation ${q + 1}`);
  }
  await press('세션 종료'); await teacher.waitForTimeout(600); await button(teacher, '한 번 더 누르면 종료합니다').click();
  await everyone('ended', async p => { await p.getByText('함께해 주셔서 고맙습니다.', {exact: false}).waitFor(); await check(p, 'ended'); });
  for (const {p} of screens) await p.locator('.summary-box').waitFor();
  await projector('ended');
  await step('teacher end: axe and reading tree', async () => { await axe(teacher, 'ended'); await tree(teacher, 'ended'); });
  await step('no script errors', () => assert.deepEqual(errors, []));
  fonts.sort((a, b) => a[0] - b[0]); console.log('smallest projector text:', fonts.slice(0, 5).map(([r, n, t]) => `${(r * 100).toFixed(1)}% ${n} "${t}"`).join(' / '));
} finally {
  await chrome?.close(); await safari?.close();
  if (child && child.exitCode === null) child.kill('SIGKILL');
  rmSync(dir, {recursive: true, force: true});
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
