// Real-browser check of one whole lesson plus the guide, content admin and coverage pages.
// Not part of `npm test`: it needs Playwright and a browser, which this project does not install.
//   PLAYWRIGHT_MODULE  path or name of an installed Playwright (default "playwright")
//   CHROME_PATH        optional browser executable
//   AXE_PATH           optional axe.min.js; adds accessibility checks
//   SHOTS              optional existing directory for screenshots
import {createRequire} from 'node:module';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {cpSync, existsSync, mkdtempSync, readFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomBytes} from 'node:crypto';
import net from 'node:net';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../..', import.meta.url));
const {chromium} = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const axeSource = process.env.AXE_PATH ? readFileSync(process.env.AXE_PATH, 'utf8') : null;
const secret = () => randomBytes(16).toString('hex');
const keys = {TEACHER_KEY: secret(), CONTENT_AUTHOR_KEY: secret(), CONTENT_REVIEWER_KEY: secret(), CONTENT_ADMIN_KEY: secret()};
const dir = mkdtempSync(join(tmpdir(), 'sc-e2e-'));
let passed = 0, failed = 0, child, browser;
const pageErrors = [];

async function step(name, fn) {
  try { await fn(); passed++; console.log('PASS', name); }
  catch (e) { failed++; console.log('FAIL', name, '::', String(e.message).split('\n').slice(0, 3).join(' | ')); }
}
const button = (p, name) => p.getByRole('button', {name, exact: true});
const shot = (p, name) => process.env.SHOTS ? p.screenshot({path: resolve(process.env.SHOTS, name + '.png'), fullPage: true}) : null;
async function page(options = {}) {
  const p = await (await browser.newContext({locale: 'ko-KR', ...options})).newPage();
  p.setDefaultTimeout(8000);
  p.on('pageerror', e => pageErrors.push(e.message));
  return p;
}
async function accessible(p, label) {
  const size = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
  assert.ok(size[0] <= size[1], `${label}: horizontal overflow ${size}`);
  if (!axeSource) return;
  const found = await p.evaluate(async src => {
    if (!window.axe) (0, eval)(src);
    const r = await window.axe.run(document, {runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']});
    return r.violations.map(v => `${v.id}: ${v.nodes[0].html.slice(0, 120)}`);
  }, axeSource);
  assert.deepEqual(found, [], label);
}

try {
  for (const p of ['src', 'scripts', 'content', 'public', 'package.json']) cpSync(join(root, p), join(dir, p), {recursive: true});
  // QR images need the qrcode package; without node_modules the lesson still runs with the join code.
  const probe = net.createServer().listen(0, '127.0.0.1');
  await once(probe, 'listening');
  const port = probe.address().port;
  await new Promise(r => probe.close(r));
  const base = `http://127.0.0.1:${port}`;
  const env = {...process.env, ...keys, PORT: String(port), PUBLIC_ORIGIN: base, STORAGE_MODE: 'memory', CATALOG_MODE: 'python', ENABLE_CONTENT_ADMIN: 'true'};
  delete env.RELEASE_PROFILE;
  const start = async () => {
    child = spawn(process.execPath, ['src/server.mjs'], {cwd: dir, env, stdio: ['ignore', 'ignore', 'inherit']});
    for (let i = 0; i < 150; i++) {
      if (child.exitCode !== null) throw Error('server exited');
      try { if ((await fetch(base + '/healthz')).ok) return; } catch {}
      await new Promise(r => setTimeout(r, 100));
    }
    throw Error('server not ready');
  };
  const stop = async () => { const gone = once(child, 'exit'); child.kill('SIGKILL'); await gone; };
  await start();
  browser = await chromium.launch({headless: true, ...(process.env.CHROME_PATH ? {executablePath: process.env.CHROME_PATH} : {})});

  let teacher = await page({viewport: {width: 1280, height: 800}, acceptDownloads: true});
  const phones = [];
  let code;
  await teacher.goto(base);
  await step('teacher reorders the chosen cases and creates a session', async () => {
    const list = teacher.locator('.case-pick');
    await list.first().waitFor();
    assert.equal(await list.count(), 12);
    for (const i of [0, 4]) await list.nth(i).locator('input').check();
    await teacher.getByRole('button', {name: /순서 위로$/}).click();
    assert.match(await teacher.locator('ol.picked li').first().textContent(), /바뀐 역할/);
    await accessible(teacher, 'first screen');
    await shot(teacher, 'e2e-start');
    await teacher.getByLabel('강사 키').fill(keys.TEACHER_KEY);
    await teacher.getByLabel('투표 제한시간').selectOption('30');
    await button(teacher, '시연 세션 만들기').click();
    await button(teacher, '질문 열기').waitFor();
    assert.match(await teacher.locator('h1').textContent(), /바뀐 역할/);
    code = (await teacher.locator('.join-code').textContent()).replace(/\D/g, '');
  });
  await button(teacher, '투사 화면 열기').click();
  const href = await teacher.getByRole('link', {name: '전용 투사 화면 열기'}).getAttribute('href');
  const projector = await page({viewport: {width: 1920, height: 1080}});
  await projector.goto(base + href);

  await step('four trainees join by link', async () => {
    for (const width of [320, 390, 390, 412]) {
      const p = await page({viewport: {width, height: 800}, isMobile: true, hasTouch: true});
      await p.goto(`${base}/?code=${code}`);
      await button(p, '안내에 동의하고 입장').click();
      await button(p, '이 기기에서 나가기').waitFor();
      phones.push(p);
    }
  });
  const vote = async (p, letter) => {
    await p.locator('button.option').nth('ABC'.indexOf(letter)).click();
    await button(p, '선택 제출').click();
    await p.getByText('접수 완료: ' + letter).waitFor();
  };
  await step('teacher adds time; trainees and projector see it', async () => {
    await button(teacher, '질문 열기').click();
    const seconds = async p => Number((await p.locator('.countdown').textContent()).match(/\d+/)[0]);
    await phones[0].locator('.countdown').waitFor();
    assert.ok(await seconds(phones[0]) <= 30);
    await button(teacher, '30초 연장').click();
    for (const p of [teacher, phones[0], projector]) await p.waitForFunction(() => Number(document.querySelector('.countdown')?.textContent.match(/\d+/)?.[0]) > 32);
    await accessible(teacher, 'teacher voting');
  });
  await step('optional reasons after voting; nothing shown before results', async () => {
    for (const [i, p] of phones.entries()) await vote(p, 'ABBC'[i]);
    for (const p of phones.slice(0, 3)) {
      await button(p, '팀과의 소통').click();
      await p.locator('button.signal[aria-pressed=true]').waitFor();
    }
    await accessible(phones[0], 'trainee reason 320px');
    await shot(phones[0], 'e2e-reason-320');
    for (const p of [teacher, projector]) assert.doesNotMatch(await p.locator('#app').innerText(), /선택 이유|팀과의 소통/);
  });
  await step('results show own choice and grouped reasons', async () => {
    await button(teacher, '투표 마감').click();
    await button(teacher, '결과 공개').click();
    await phones[1].getByText('내 선택: B').waitFor();
    for (const p of [teacher, projector, phones[1]]) await p.getByText('선택 이유(익명) 3명 · 팀과의 소통 3명').waitFor();
    await accessible(projector, 'projector results');
    await shot(projector, 'e2e-projector-results');
  });
  await step('second vote invites keeping or changing, then compares', async () => {
    await button(teacher, '해설 공개').click();
    await button(teacher, '재투표').click();
    await phones[0].getByText('1차에서는 A를 골랐어요.', {exact: false}).waitFor();
    for (const p of phones) await vote(p, 'B');
    for (const name of ['투표 마감', '결과 공개']) await button(teacher, name).click();
    await phones[0].getByText('내 선택: 1차 A → 2차 B', {exact: false}).waitFor();
    await button(teacher, '해설 공개').click();
    await projector.locator('.explain-box').waitFor();
    await projector.waitForFunction(() => { const s = document.querySelector('.stage'); return s.scrollHeight <= s.clientHeight + 1 && s.scrollWidth <= s.clientWidth + 1; });
    await shot(projector, 'e2e-projector-explain');
  });
  await step('another computer takes over the lesson', async () => {
    const old = teacher;
    teacher = await page({viewport: {width: 1280, height: 800}, acceptDownloads: true});
    await teacher.goto(base);
    await teacher.getByLabel('강사 키').fill(keys.TEACHER_KEY);
    await teacher.getByText('다른 기기에서 하던 수업 이어가기').click();
    await accessible(teacher, 'resume form');
    await teacher.getByLabel('이어갈 수업의 6자리 코드').fill(code);
    await button(teacher, '수업 이어가기').click();
    await button(teacher, '다음 질문').waitFor();
    await old.getByLabel('강사 키').waitFor();
    await old.context().close();
  });
  await step('printable guide opens for the teacher only', async () => {
    const [guide] = await Promise.all([teacher.context().waitForEvent('page'), teacher.getByRole('link', {name: /진행안 보기/}).click()]);
    await guide.locator('.guide-question').nth(1).waitFor();
    assert.equal(await guide.locator('.tally').count(), 2);
    await accessible(guide, 'guide');
    await shot(guide, 'e2e-guide');
    await guide.close();
    await phones[0].goto(base + '/guide');
    await phones[0].getByText('강사 화면에서만 볼 수 있어요.').waitFor();
    await phones[0].goto(base);
    await phones[0].getByText('내 선택: 1차 A → 2차 B', {exact: false}).waitFor();
  });
  let archive;
  await step('next question starts clean; lesson ends with thanks and an aggregate file', async () => {
    await button(teacher, '다음 질문').click();
    await button(teacher, '질문 열기').click();
    for (const [i, p] of phones.entries()) { await p.locator('button.option').first().waitFor(); await vote(p, 'AABB'[i]); assert.equal(await p.locator('button.signal[aria-pressed=true]').count(), 0); }
    for (const name of ['투표 마감', '결과 공개', '해설 공개', '세션 종료']) await button(teacher, name).click();
    assert.match(await teacher.locator('.phase-pill').textContent(), /해설/, 'one press does not end the lesson');
    await teacher.waitForTimeout(600);
    await button(teacher, '한 번 더 누르면 종료합니다').click();
    await phones[2].getByText('함께해 주셔서 고맙습니다.', {exact: false}).waitFor();
    await accessible(phones[2], 'trainee end');
    await shot(phones[2], 'e2e-trainee-end');
    const [file] = await Promise.all([teacher.waitForEvent('download'), button(teacher, '익명 집계 JSON 보관').click()]);
    archive = join(dir, 'aggregate.json');
    await file.saveAs(archive);
  });
  await step('coverage page reads the file and filters gaps', async () => {
    const p = await page({viewport: {width: 390, height: 844}});
    await p.goto(base + '/coverage');
    await button(p, '분석').click();
    await p.getByText('먼저 집계 JSON 파일을 골라 주세요.').waitFor();
    await p.locator('#files').setInputFiles(archive);
    await button(p, '분석').click();
    await p.getByText('40개 속성 중 4개를 다뤘고, 36개가 남아 있습니다.').waitFor();
    await accessible(p, 'coverage');
    await shot(p, 'e2e-coverage');
    await p.getByLabel('아직 다루지 않은 속성만 보기').check();
    assert.equal(await p.locator('#coverage tr:visible').count(), 36);
  });

  const admin = await page({viewport: {width: 1100, height: 800}, acceptDownloads: true});
  const signIn = async key => { await admin.getByLabel('역할별 관리 키').fill(key); await button(admin, '로그인').click(); };
  const draft = JSON.parse(readFileSync(join(root, 'content/samples/DEMO-0006_v1.json'), 'utf8'));
  draft.version = 2; draft.event.title = '반복되는 사소한 불편(개정)';
  const upload = value => admin.getByLabel('내 컴퓨터의 JSON 파일 불러오기').setInputFiles({name: 'case.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value))});
  await step('content admin explains errors with their position', async () => {
    await admin.goto(base + '/admin');
    await signIn('wrong-key');
    await admin.getByText('인증 실패').waitFor();
    await signIn(keys.CONTENT_AUTHOR_KEY);
    await admin.getByText('로그인 역할: 작성자').waitFor();
    await accessible(admin, 'admin signed in');
    await upload({...draft, questions: [{...draft.questions[0], prompt: ''}]});
    await button(admin, '검증 및 미리보기').click();
    await admin.getByText(/수정할 위치 \$\.questions\[0\]\.prompt/).waitFor();
  });
  await step('content admin lists several problems, and shows duplicate candidates without blocking', async () => {
    await upload({...draft, questions: [{...draft.questions[0], prompt: '', takeaway: ''}]});
    await button(admin, '검증 및 미리보기').click();
    await admin.getByRole('heading', {name: '고칠 곳'}).waitFor();
    assert.equal(await admin.locator('.problems li').count(), 2);
    await accessible(admin, 'admin problems');
    await upload({...draft, caseId: 'COPY-0006', version: 1, event: {...draft.event, title: '다른 제목의 사례'}});
    await button(admin, '검증 및 미리보기').click();
    await admin.getByText('검증을 통과했습니다. 중복 후보 1건을 확인하세요.').waitFor();
    await admin.getByText(/DEMO-0006 v1\) · .*상황 설명 같음/).waitFor();
    await accessible(admin, 'admin duplicates');
    await admin.getByLabel('사유(500자 이하, 기록에 남음)').fill('중복 표시 확인');
    await button(admin, '검토 요청').click();
    await admin.getByText('COPY-0006 v1 · 검토 요청 완료', {exact: false}).waitFor();
    await button(admin, '로그아웃').click();
    await signIn(keys.CONTENT_REVIEWER_KEY);
    await admin.getByRole('button', {name: /COPY-0006.*검토 대기/}).click();
    await admin.getByRole('heading', {name: '중복 후보'}).waitFor();
    await button(admin, '로그아웃').click();
    await signIn(keys.CONTENT_AUTHOR_KEY);
  });
  await step('author submits, reviewer publishes, and it is used at once, without a restart', async () => {
    await upload(draft);
    await admin.getByText('미리보기 · 반복되는 사소한 불편(개정)').waitFor();
    await accessible(admin, 'admin preview');
    await shot(admin, 'e2e-admin');
    await button(admin, '이전 버전과 비교').click();
    await admin.getByText('v1 → v2에서 바뀐 항목').waitFor();
    await accessible(admin, 'admin compare');
    assert.equal(await button(admin, '승인 및 발행').count(), 0);
    await admin.getByLabel('사유(500자 이하, 기록에 남음)').fill('제목 보완');
    await button(admin, '검토 요청').click();
    await admin.getByText('DEMO-0006 v2 · 검토 요청 완료', {exact: false}).waitFor();
    await button(admin, '로그아웃').click();
    await signIn(keys.CONTENT_REVIEWER_KEY);
    await admin.getByRole('button', {name: /개정.*검토 대기/}).click();
    await admin.getByLabel('사유(500자 이하, 기록에 남음)').fill('시연용 확인');
    await button(admin, '승인 및 발행').click();
    await admin.getByText('승인 및 발행 완료', {exact: false}).waitFor();
    const cases = await (await fetch(base + '/api/cases')).json();
    assert.equal(cases.find(c => c.caseId === 'DEMO-0006').version, 2);
  });
  await step('whole lesson with the keyboard only', async () => {
    const t = await page({viewport: {width: 1280, height: 800}}), g = await page({viewport: {width: 390, height: 844}});
    // Reach a control with Tab alone, as a keyboard user would, and check that focus is visible.
    const reach = async (p, name) => {
      for (let i = 0; i < 80; i++) {
        const at = await p.evaluate(() => { const e = document.activeElement; if (e === document.body) return {name: ''}; return {name: e.getAttribute('aria-label') || e.labels?.[0]?.textContent || e.textContent, outline: getComputedStyle(e).outlineStyle}; });
        if (at.name.includes(name)) { assert.notEqual(at.outline, 'none', name + ': focus not visible'); return; }
        await p.keyboard.press('Tab');
      }
      throw Error('not reachable by Tab: ' + name);
    };
    const press = async (p, name, k = 'Enter') => { await reach(p, name); await p.waitForFunction(() => !document.querySelector('[aria-disabled=true]')); await p.keyboard.press(k); };
    await t.goto(base);
    await t.locator('.case-pick').first().waitFor();
    await press(t, '판단 근거가 엇갈리는', 'Space');
    await reach(t, '강사 키');
    await t.keyboard.type(keys.TEACHER_KEY);
    await press(t, '시연 세션 만들기');
    await button(t, '질문 열기').waitFor();
    const c = (await t.locator('.join-code').textContent()).replace(/\D/g, '');
    await g.goto(base);
    await reach(g, '참가 코드');
    await g.keyboard.type(c);
    await g.keyboard.press('Enter');
    await button(g, '이 기기에서 나가기').waitFor();
    await press(t, '질문 열기');
    await g.locator('button.option').nth(1).waitFor();
    await press(g, 'B 차이의 근거를', 'Space');
    await press(g, '선택 제출');
    await g.getByText('접수 완료: B').waitFor();
    await press(g, '절차·권한', 'Space');
    await g.locator('button.signal[aria-pressed=true]').waitFor();
    for (const [name, phase] of [['투표 마감', '투표 마감'], ['결과 공개', '결과 공개'], ['해설 공개', '해설 및 토론']]) { await press(t, name); await t.locator('.phase-pill', {hasText: phase}).waitFor(); }
    await press(t, '세션 종료');
    await t.waitForTimeout(600);
    await t.keyboard.press('Enter');
    await g.getByText('함께해 주셔서 고맙습니다.', {exact: false}).waitFor();
    assert.match(await g.title(), /^종료/);
    await t.context().close(); await g.context().close();
  });
  await step('several cases: double tap, closed admission, stop between questions, another class', async () => {
    const t = await page({viewport: {width: 1280, height: 800}, acceptDownloads: true}), g = await page({viewport: {width: 390, height: 844}});
    const begin = async picks => {
      await t.goto(base);
      await t.locator('.case-pick').first().waitFor();
      for (const i of picks) await t.locator('.case-pick input').nth(i).check();
      await t.getByLabel('강사 키').fill(keys.TEACHER_KEY);
      await button(t, '시연 세션 만들기').click();
      await button(t, '질문 열기').waitFor();
      return (await t.locator('.join-code').textContent()).replace(/\D/g, '');
    };
    const c = await begin([0, 1, 3]);
    await button(t, '투사 화면 열기').click();
    const big = await page({viewport: {width: 1920, height: 1080}});
    await big.goto(base + await t.getByRole('link', {name: '전용 투사 화면 열기'}).getAttribute('href'));
    await g.goto(`${base}/?code=${c}`);
    await button(g, '안내에 동의하고 입장').click();
    await button(g, '이 기기에서 나가기').waitFor();
    // Two quick taps at one place move the lesson by one step only.
    await t.waitForFunction(() => !document.querySelector('[aria-disabled=true]'));
    const spot = await button(t, '질문 열기').boundingBox();
    for (let i = 0; i < 2; i++) { await t.mouse.click(spot.x + spot.width / 2, spot.y + spot.height / 2); await t.waitForTimeout(250); }
    await t.waitForTimeout(900);
    assert.match(await t.locator('.phase-pill').textContent(), /투표 중/);
    await button(t, '새 입장 마감').click();
    await big.getByText('새 입장 마감').waitFor();
    const late = await page({viewport: {width: 390, height: 844}});
    await late.goto(`${base}/?code=${c}`);
    await button(late, '안내에 동의하고 입장').click();
    await late.getByText('강사가 새 입장을 마감했습니다', {exact: false}).waitFor();
    await vote(g, 'C');
    for (const name of ['투표 마감', '결과 공개', '해설 공개', '다음 질문']) await button(t, name).click();
    await big.getByText('새 입장을 마감했습니다').waitFor();
    await accessible(t, 'teacher lobby, admission closed');
    await shot(t, 'e2e-locked');
    await button(t, '질문 열기').click();
    await vote(g, 'A');
    for (const name of ['투표 마감', '결과 공개', '해설 공개', '다음 질문']) await button(t, name).click();
    await button(t, '여기서 수업 마치기').click();
    await t.waitForTimeout(600);
    await button(t, '한 번 더 누르면 종료합니다').click();
    await g.locator('.summary-box').waitFor();
    assert.equal(await g.locator('.question-box').count(), 0, 'the unopened question stays hidden');
    await accessible(g, 'trainee summary'); await accessible(big, 'projector summary');
    await shot(big, 'e2e-projector-summary');
    const [file] = await Promise.all([t.waitForEvent('download'), button(t, '교육 결과 리포트 저장').click()]);
    await file.saveAs(join(dir, 'report.txt'));
    assert.match(readFileSync(join(dir, 'report.txt'), 'utf8'), /질문 1 \(DEMO-000\d v1/);
    // A second class: its QR opens the join form, not the class this phone was in before.
    await button(t, '이 기기에서 나가기').click();
    const next = await begin([2]);
    await g.goto(`${base}/?code=${next}`);
    await g.getByRole('button', {name: /이전 수업.*돌아가기/}).waitFor();
    await button(g, '안내에 동의하고 입장').click();
    await g.getByText(`참가 코드 ${next}`).waitFor();
    await g.reload();
    await g.getByText(`참가 코드 ${next}`).waitFor();
    for (const p of [t, g, big, late]) await p.context().close();
  });
  await step('lesson name, chosen questions, pause, and reuse of a recent set-up', async () => {
    const t = await page({viewport: {width: 1280, height: 800}}), g = await page({viewport: {width: 320, height: 800}});
    // The demos have one question each, so the list and the create request are altered to exercise the choice.
    await t.route('**/api/cases', async r => { const reply = await r.fetch(), items = await reply.json(); items[0].questions = [{questionId: 'Q1', attributeCodes: ['QA3']}, {questionId: 'Q2', attributeCodes: ['WE2']}]; items[0].questionCount = 2; await r.fulfill({response: reply, json: items}); });
    await t.goto(base);
    await t.locator('.case-pick').first().waitFor();
    await t.getByLabel('모든 속성에서 고르기').selectOption('RC2');
    assert.equal(await t.locator('fieldset label.case-pick').count() < 12, true);
    await t.getByLabel('모든 속성에서 고르기').selectOption('');
    await t.locator('fieldset .case-pick input').first().check();
    await t.locator('.question-pick input').nth(1).uncheck();
    await t.getByText('질문 총 1개', {exact: false}).waitFor();
    await t.getByLabel('수업명(선택, 교육생에게 보임)').fill('3월 안전문화 교육');
    await t.getByLabel('토론 뒤 재투표 사용').uncheck();
    await t.getByLabel('투표 제한시간').selectOption('60');
    await accessible(t, 'lesson setup');
    await shot(t, 'e2e-setup');
    await t.getByLabel('강사 키').fill(keys.TEACHER_KEY);
    const [sent] = await Promise.all([t.waitForRequest('**/api/create'), button(t, '시연 세션 만들기').click()]);
    assert.deepEqual(Object.values(sent.postDataJSON().questions), [['Q1']]);
    await button(t, '질문 열기').waitFor();
    const c = (await t.locator('.join-code').textContent()).replace(/\D/g, '');
    await g.goto(`${base}/?code=${c}`);
    await g.getByText('수업명: 3월 안전문화 교육').waitFor();
    await accessible(g, 'join with lesson name');
    await shot(g, 'e2e-join-name');
    let cut = 0;
    await g.route('**/api/join', async r => { if (!cut++) { await r.fetch(); await r.abort(); } else await r.continue(); });
    await button(g, '안내에 동의하고 입장').click();
    await t.getByText('참여 1명').waitFor();
    await g.getByText('입장했습니다.', {exact: false}).last().waitFor();
    assert.equal(cut, 2, 'a lost join reply is retried');
    await button(t, '질문 열기').click();
    await t.getByText('참여 1명').waitFor();
    await g.locator('button.option').first().waitFor();
    await button(t, '일시정지').click();
    await g.locator('.countdown.paused').waitFor();
    assert.equal(await g.locator('button.option').count(), 0);
    await accessible(t, 'paused teacher'); await accessible(g, 'paused trainee');
    await shot(t, 'e2e-paused');
    await button(t, '투표 계속하기').click();
    await vote(g, 'A');
    for (const name of ['투표 마감', '결과 공개', '해설 공개']) await button(t, name).click();
    await button(t, '세션 종료').waitFor();
    assert.equal(await button(t, '재투표').count(), 0);
    await button(t, '이 기기에서 나가기').click();
    await t.waitForTimeout(600);
    await t.getByRole('button', {name: /한 번 더 누르면 나갑니다/}).click();
    assert.doesNotMatch(await t.evaluate(() => localStorage.getItem('sc-recent')), new RegExp(keys.TEACHER_KEY + '|' + c));
    await button(t, '3월 안전문화 교육 구성 불러오기').click();
    assert.equal(await t.getByLabel('수업명(선택, 교육생에게 보임)').inputValue(), '3월 안전문화 교육');
    assert.equal(await t.getByLabel('토론 뒤 재투표 사용').isChecked(), false);
    assert.equal(await t.locator('.question-pick input').nth(1).isChecked(), false);
    for (const p of [t, g]) await p.context().close();
  });
  await step('lost connection offers a retry button; real cases link their sources', async () => {
    const t = await page({viewport: {width: 1280, height: 800}});
    await t.goto(base);
    await t.locator('.case-pick input').first().check();
    await t.getByLabel('강사 키').fill(keys.TEACHER_KEY);
    await button(t, '시연 세션 만들기').click();
    for (const name of ['질문 열기', '투표 마감', '결과 공개', '해설 공개']) await button(t, name).click();
    await t.getByText('가상 시연 자료: 실제 OPIS 출처 없음').waitFor();
    await t.route('**/api/state', r => r.abort());
    await button(t, '지금 다시 연결').waitFor();
    await accessible(t, 'connection lost');
    await t.unroute('**/api/state');
    // No real case exists yet, so the reply is altered to carry synthetic sources.
    await t.route('**/api/state', async r => {
      const reply = await r.fetch(), s = await reply.json();
      s.contentType = 'public_event';
      s.explanation.sources = [{title: '시험용 문서', publisher: '시험 기관', publishedAt: '2020', officialUrl: 'https://example.org/report'}, {title: '위험한 주소', publisher: '시험 기관', officialUrl: 'javascript:alert(1)'}];
      await r.fulfill({response: reply, json: s});
    });
    await button(t, '지금 다시 연결').click();
    await t.getByRole('link', {name: '시험용 문서 · 시험 기관 · 2020'}).waitFor();
    assert.equal(await t.locator('.sources a').count(), 1);
    await t.locator('#retry').waitFor({state: 'hidden'});
    await accessible(t, 'sources');
    await t.context().close();
  });
  await step('high contrast keeps the chosen option and result bars visible; doubled text size fits', async () => {
    const t = await page({forcedColors: 'active', viewport: {width: 1280, height: 800}}), g = await page({forcedColors: 'active', viewport: {width: 390, height: 844}});
    await t.goto(base);
    await t.locator('.case-pick input').first().check();
    await t.getByLabel('강사 키').fill(keys.TEACHER_KEY);
    await button(t, '시연 세션 만들기').click();
    await button(t, '질문 열기').waitFor();
    const c = (await t.locator('.join-code').textContent()).replace(/\D/g, '');
    await g.goto(`${base}/?code=${c}`);
    await g.getByText('무엇이 저장되나요?').click();
    await g.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    await accessible(g, 'join, 200% text');
    await button(g, '안내에 동의하고 입장').click();
    await button(t, '질문 열기').click();
    await g.locator('button.option').first().click();
    const look = await g.evaluate(() => [...document.querySelectorAll('button.option')].map(e => [getComputedStyle(e).outlineStyle, getComputedStyle(e, '::after').content]));
    assert.equal(look[0][0], 'solid'); assert.match(look[0][1], /✓/); assert.notEqual(look[1][0], 'solid');
    await accessible(g, 'voting, 200% text');
    await shot(g, 'e2e-contrast-200');
    await t.context().close(); await g.context().close();
  });
  await step('unknown address leads back to the first page', async () => {
    const p = await page({viewport: {width: 390, height: 844}});
    await p.goto(base + '/old-link');
    await accessible(p, '404');
    await p.getByRole('link', {name: '첫 화면으로 가기'}).click();
    await p.getByLabel('참가 코드', {exact: true}).waitFor();
  });
  await step('no script errors on any page', async () => assert.deepEqual(pageErrors, []));
} finally {
  await browser?.close();
  if (child && child.exitCode === null) child.kill('SIGKILL');
  if (existsSync(dir)) rmSync(dir, {recursive: true, force: true});
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exitCode = failed ? 1 : 0;
