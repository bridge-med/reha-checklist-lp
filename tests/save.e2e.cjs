/**
 * 保存に失敗したときの画面の回帰テスト。`npm run build` のあと `node tests/save.e2e.cjs`。
 * Playwright を使う。ブラウザは環境変数 BROWSER(chromium / firefox / webkit、既定は chromium)。
 */
const playwright = require('playwright');
const BROWSER = process.env.BROWSER || 'chromium';
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const DIST = process.env.DIST || path.join(__dirname, '..', 'dist');
const KEY = 'reha-checklist:v1';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html; charset=utf-8', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  const file = path.join(DIST, new URL(req.url, 'http://x').pathname.replace(/\/$/, '/index.html'));
  fs.readFile(file, (err, body) => {
    res.writeHead(err ? 404 : 200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
    res.end(err ? '' : body);
  });
});

const failWrites = () => { Storage.prototype.setItem = () => { throw new DOMException('quota', 'QuotaExceededError'); }; };
const file = (answers) => ({ name: 'a.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ version: 1, history: [], current: { date: '2026-01-01', answers } })) });
const answer = (page, id) => page.locator(`#q-${id} label`, { hasText: 'できていない' }).click();
const stored = (page) => page.evaluate((k) => localStorage.getItem(k), KEY);
const text = (page) => page.locator('#check').innerText();

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${server.address().port}/`;
  const browser = await playwright[BROWSER].launch();
  const failures = [];
  const open = async (context) => {
    const page = await (context || (await browser.newContext({ viewport: { width: 390, height: 800 } }))).newPage();
    page.on('dialog', (d) => d.accept());
    page.on('pageerror', (e) => failures.push(`pageerror: ${e.message}`));
    await page.goto(url);
    return page;
  };
  const run = async (name, fn) => {
    try { await fn(); console.log(`ok   ${name}`); } catch (e) { failures.push(name); console.log(`FAIL ${name}\n     ${e.message.split('\n')[0]}`); }
  };

  await run('途中で保存に失敗したら、画面の下に出し続け、直ったら保存し直せる', async () => {
    const page = await open();
    await answer(page, 'slot-1');
    await page.evaluate(() => { window.__set = Storage.prototype.setItem; });
    await page.evaluate(failWrites);
    await answer(page, 'slot-2');
    const bar = page.locator('.savebar');
    await bar.waitFor({ timeout: 2000 });
    const box = await bar.boundingBox();
    assert.ok(box.y < 800 && box.y + box.height <= 801, '画面内に見えていない');
    assert.equal(await page.locator('#q-slot-2 input:checked').count(), 1);
    await page.evaluate(() => { Storage.prototype.setItem = window.__set; });
    await page.getByRole('button', { name: '保存し直す' }).click();
    assert.equal(JSON.parse(await stored(page)).current.answers['slot-2'], 'no');
    assert.equal(await bar.count(), 0);
  });

  await run('保存できないときの読み込みは、成功と言わず、内容も変えない', async () => {
    const page = await open();
    await answer(page, 'slot-1');
    const before = await stored(page);
    await page.evaluate(failWrites);
    await page.setInputFiles('input[type=file]', file({ 'unit-1': 'no' }));
    await page.waitForTimeout(300);
    const t = await text(page);
    assert.ok(!/(^|\n)読み込みました/.test(t), '成功の表示が出た');
    assert.ok(t.includes('読み込んでいません'));
    assert.equal(await page.locator('#q-slot-1 input:checked').count(), 1);
    assert.equal(await stored(page), before);
  });

  await run('容量が足りなくても、すべて消すは保存まで消える', async () => {
    const page = await open();
    await answer(page, 'slot-1');
    await page.evaluate(failWrites);
    await page.getByRole('button', { name: 'すべて消す' }).click();
    assert.equal(await stored(page), null);
    assert.ok((await text(page)).includes('すべて消しました'));
  });

  await run('消せないときは、画面も保存も残し、消えたと言わない', async () => {
    const page = await open();
    await answer(page, 'slot-1');
    await page.evaluate(() => { Storage.prototype.removeItem = () => { throw new DOMException('denied', 'SecurityError'); }; });
    await page.getByRole('button', { name: 'すべて消す' }).click();
    assert.ok((await text(page)).includes('消せませんでした'));
    assert.equal(await page.locator('#q-slot-1 input:checked').count(), 1);
    assert.ok(await stored(page));
  });

  await run('保存できていない入力は、別のタブの保存で画面から消えない', async () => {
    const context = await browser.newContext();
    const a = await open(context);
    const b = await open(context);
    await a.evaluate(failWrites);
    await answer(a, 'slot-1');
    await answer(b, 'slot-2');
    await a.waitForTimeout(300);
    assert.equal(await a.locator('#q-slot-1 input:checked').count(), 1, '入力が消えた');
    assert.ok((await text(a)).includes('別のタブでも内容が変わりました'));
  });

  await run('localStorage に触れない環境でも点検でき、読み込みは画面だけと伝える', async () => {
    const context = await browser.newContext();
    await context.addInitScript(() => { Object.defineProperty(window, 'localStorage', { get() { throw new DOMException('denied', 'SecurityError'); } }); });
    const page = await open(context);
    await answer(page, 'slot-1');
    assert.equal(await page.locator('.savebar').count(), 1);
    await page.setInputFiles('input[type=file]', file({ 'unit-1': 'no' }));
    await page.waitForTimeout(300);
    assert.ok((await text(page)).includes('このブラウザには保存できていません'));
    assert.ok((await text(page)).includes('1 項目に回答しました'));
  });

  await run('受け取り方の説明は、必須項目を示し、メール送付を約束せず、リンク先のない案内を置かない', async () => {
    const page = await open();
    const t = await page.locator('#download').innerText();
    assert.ok(t.includes('次の画面に PDF とスプレッドシート雛形のリンクが出ます'));
    assert.ok(t.includes('お名前・メールアドレス・所属と職種の入力が必須です'));
    assert.ok(!t.includes('リンクをお送りします'));
    assert.equal(await page.locator('a[href*="reha-checklist-privacy"]').count(), 0);
  });

  await run('渡す紙に、施設・部門と点検した人、安全の項目の担当と期限が出て、次に開いても残る', async () => {
    const page = await open();
    const next = page.getByRole('button', { name: /安全/ }).first();
    await next.click();
    await answer(page, 'safety-1');
    await page.getByRole('button', { name: /3 まとめ/ }).click();
    await page.getByLabel('施設・部門(任意)').fill('架空まち整形外科 リハ科');
    await page.getByLabel('点検した人(任意)').fill('架空 花子');
    await page.getByLabel('担当').first().fill('看護師長');
    await page.getByLabel('期限').first().fill('2027-01-15');
    await page.reload();
    await page.getByRole('button', { name: /3 まとめ/ }).click();
    assert.equal(await page.getByLabel('点検した人(任意)').inputValue(), '架空 花子');
    await page.emulateMedia({ media: 'print' });
    const paper = (await page.locator('.report:visible').allInnerTexts()).join('\n');
    assert.match(paper, /架空まち整形外科 リハ科/);
    assert.match(paper, /点検した人 架空 花子/);
    assert.match(paper, /担当:看護師長／期限:2027\/1\/15\(金\)/);
  });

  await run('受付を止めている相談・業務改善の受託へは、誘わない', async () => {
    const page = await open();
    const all = await page.locator('body').innerText();
    assert.doesNotMatch(all, /個別相談|お声がけ|受託|ご依頼|ご相談/);
    // フッターの最後の行は、著作の一文だけ。上の連絡先とは線で区切る
    const last = page.locator('footer .wrap > div').last();
    assert.match(await last.innerText(), /^© 2026 /);
    assert.equal(await page.locator('footer .wrap > div').count(), 2);
    assert.equal(await last.evaluate((e) => getComputedStyle(e).borderTopWidth), '1px');
  });

  // PDF を作れるのは Chromium だけ
  if (BROWSER === 'chromium') await run('33項目に混ぜて答えた結果と担当・期限が、A4 1枚に印刷できる', async () => {
    const page = await open();
    const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'checkup', 'items.ts'), 'utf8');
    const ids = [...src.matchAll(/item\('([^']+)'/g)].map((m) => m[1]);
    assert.equal(ids.length, 33);
    const answers = Object.fromEntries(ids.map((id, n) => [id, ['yes', 'part', 'no', 'unknown'][n % 4]]));
    const problems = ids.filter((id) => answers[id] !== 'yes');
    const state = {
      version: 1, history: [],
      current: {
        date: '2026-12-22', answers,
        ratings: Object.fromEntries(problems.slice(0, 4).map((id) => [id, { impact: 3, ease: 3 }])),
        plans: Object.fromEntries(problems.slice(0, 4).map((id) => [id, { owner: '架空の担当', due: '2027-01-15', value: '週3件', memo: '朝礼で確認する' }])),
      },
    };
    await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(state)]);
    await page.reload();
    const pdf = await page.pdf({ preferCSSPageSize: true });
    assert.equal(pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g).length, 1);
  });

  await browser.close();
  server.close();
  if (failures.length) { console.log(`\n失敗 ${failures.length}`); process.exit(1); }
})();
