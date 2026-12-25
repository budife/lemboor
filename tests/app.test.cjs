const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright-core');

test('Lemboor production build', async t => {
  const files = { '/': 'index.html', '/index.html': 'index.html', '/js/app.min.js': 'js/app.min.js',
    '/css/style.min.css': 'css/style.min.css', '/sw.js': 'sw.js', '/manifest.json': 'manifest.json' };
  const server = http.createServer((req, res) => {
    const file = files[req.url];
    if (!file) return res.writeHead(404).end();
    const mime = { html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
    res.setHeader('Content-Type', mime[file.split('.').pop()] + '; charset=utf-8');
    res.end(fs.readFileSync(file));
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('https://**', route => route.abort());
  await page.goto('http://127.0.0.1:' + server.address().port);
  assert.deepEqual(errors, []);
  const home = page.url();
  for (const name of ['catat', 'kalender', 'riwayat', 'settings', 'ringkasan', 'import']) {
    await page.click('[data-view="' + name + '"]');
    await page.waitForSelector('#view-' + name + '.active');
    assert.equal(page.url(), home);
  }
  assert.equal(page.url(), home);
  await page.reload();
  await page.waitForSelector('#view-import.active');
  await page.goBack();
  await page.waitForSelector('#view-ringkasan.active');
  await page.goForward();
  await page.waitForSelector('#view-import.active');
  assert.equal(page.url(), home);
  await page.goto(home + '#kalender');
  await page.waitForSelector('#view-kalender.active');
  assert.equal(page.url(), home);
  await page.click('[data-view="import"]');
  const entry = { id: '1', date: '20261231', startTime: '23:00', endTime: '01:00', category: 'weekday' };
  assert.deepEqual(await page.evaluate(o => [
    overlapsEntry('20270101', '00:30', '02:00', o),
    overlapsEntry('20270101', '01:00', '02:00', o),
    calcDurationHours(o.startTime, o.endTime),
    calcOvertimePay(2, 'weekday', 1730000),
    calcOvertimePay(9, 'weekend', 1730000)
  ], entry), [true, false, 2, 35000, 210000]);
  const restore = async data => {
    await page.setInputFiles('#importJsonFile', { name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    await page.click('#cc-ok');
    await page.waitForFunction(() => !document.querySelector('#importJsonFile').value);
  };
  await restore({ overtime: [entry], settings: { baseSalary: 1730000 } });
  await page.click('[data-view="import"]');
  await restore({ overtime: [entry, { ...entry, id: '2', date: '20260230' }] });
  await page.getByText('File JSON tidak valid', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => getOvertime()[0].pay), 35000);
  for (const [handler, ext] of [['exportBackup', 'xlsx'], ['exportJson', 'json']]) {
    const download = page.waitForEvent('download');
    await page.click('[onclick="' + handler + '()"]');
    const bytes = fs.readFileSync(await (await download).path());
    if (ext === 'xlsx') {
      assert.equal(bytes.toString('ascii', 0, 2), 'PK');
      assert.equal(await page.evaluate(() => localStorage.getItem('ea_last_backup')), null);
    } else {
      assert.equal(JSON.parse(bytes).overtime.length, 1);
      await restore(JSON.parse(bytes));
    }
  }
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('#view-ringkasan.active');
  assert.deepEqual(errors, []);
});
