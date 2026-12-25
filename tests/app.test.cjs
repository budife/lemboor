const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const { chromium } = require('playwright-core');

test('Lemboor production build', async t => {
  const files = { '/fonts/inter.woff2':'fonts/inter.woff2', '/': 'index.html', '/index.html': 'index.html', '/js/app.min.js': 'js/app.min.js',
    '/css/style.min.css': 'css/style.min.css', '/sw.js': 'sw.js', '/manifest.json': 'manifest.json' };
  let workerUpdate = false;
  const server = http.createServer((req, res) => {
    const file = files[req.url];
    if (!file) return res.writeHead(404).end();
    const mime = { woff2:'font/woff2', html: 'text/html', js: 'text/javascript', css: 'text/css', json: 'application/json' };
    res.setHeader('Content-Type', mime[file.split('.').pop()] + '; charset=utf-8');
    if (workerUpdate && file === 'sw.js') return res.end(fs.readFileSync(file,'utf8').replace(/lemboor-[a-f0-9]{16}/,'lemboor-test-next'));
    res.end(fs.readFileSync(file));
  });
  server.listen(0, '127.0.0.1');
  t.after(() => server.close());
  const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  t.after(() => browser.close());
  const page = await browser.newPage({ colorScheme: 'dark' });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on('pageerror', error => console.error(error) || errors.push(error.message));
  await page.route('https://**', route => route.abort());
  await page.addInitScript(()=>{
    if (!sessionStorage.getItem('offlineTest')) {
      sessionStorage.setItem('offlineTest','1');
      window.fetch = async()=>{ throw new Error('Offline'); };
    }
  });
  await page.goto('http://127.0.0.1:' + server.address().port);
  assert.deepEqual(errors, []);
  assert.equal(await page.getAttribute('html', 'data-theme'), null);
  await page.waitForSelector('#view-ringkasan.active');
  await page.waitForSelector('#aboutDialog[open]');
  assert.equal(await page.innerText('#aboutTitle'),'Tentang');
  assert.equal(await page.innerText('#aboutVersion'),'Lemboor versi 1.0.0');
  await page.waitForFunction(()=>byId('commitStatus').textContent.includes('tidak tersedia'));
  assert.equal(await page.locator('#commitList a').count(),6);
  assert.ok(await page.locator('#commitList h4').count()>0);
  await page.click('#aboutDialog .btn-primary');
  await page.reload();
  await page.waitForSelector('#view-ringkasan.active');
  assert.equal(await page.isVisible('#aboutDialog'),false);
  const commits = 'https://api.github.com/repos/budife/lemboor/commits*';
  await page.route(commits, route=>route.fulfill({headers:{'access-control-allow-origin':'*'},json:[{sha:'a'.repeat(40),commit:{committer:{date:'2026-12-24T18:00:00Z'},message:'Judul\nIsi'}}]}));
  await page.click('#aboutButton');
  await page.waitForSelector('#commitList h4');
  await page.waitForFunction(()=>byId('commitStatus').textContent.includes('terbaru'));
  assert.equal(await page.textContent('#commitList span'),'Judul');
  assert.equal(await page.textContent('#commitList h4'),'25 Desember 2026');
  await page.unroute(commits);
  await page.waitForSelector('#aboutDialog[open]');
  await page.keyboard.press('Escape');
  await page.evaluate(()=>localStorage.setItem('lemboor_seen_updates','old'));
  await page.reload();
  await page.waitForSelector('#noticeCount');
  assert.equal(await page.isVisible('#aboutDialog'),false);
  await page.click('#noticeButton');
  await page.click('#newsNotice');
  await page.click('#aboutDialog .modal-close');
  const home = page.url();
  await t.test('Bell opens a pending draft without moving the page',async()=>{
    const top = () => page.locator('#mainContent').evaluate(el=>el.offsetTop);
    const before = await top();
    await page.click('#view-ringkasan .page-header button[onclick="openEntry()"]');
    await page.fill('#activity','Draft test');
    assert.equal(await page.isVisible('#noticeCount'),false);
    page.once('dialog',d=>d.accept());
    await page.keyboard.press('Escape');
    await page.waitForSelector('#entryDialog',{state:'detached'});
    await page.click('#noticeButton');
    assert.equal(await top(),before);
    assert.equal(await page.textContent('#noticeCount'),'2');
    assert.equal(await page.isVisible('#backupReminder'),true);
    await page.click('#draftNoticeAction');
    assert.equal(await page.inputValue('#activity'),'Draft test');
    await page.click('[onclick="resetForm()"]');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#draftNoticeAction').evaluate(el=>el.hidden),true);
    assert.equal(await page.isVisible('#noticeCount'),false);
  });
  const checkWidth = async name => {
    const edges = await page.evaluate(() => {
      const header = document.querySelector('.topbar-inner');
      const bounds = header.getBoundingClientRect();
      const inset = parseFloat(getComputedStyle(header).paddingLeft);
      const view = document.querySelector('.view.active').getBoundingClientRect();
      return { expected: [bounds.left + inset, bounds.right - inset], actual: [view.left,view.right] };
    });
    assert.deepEqual(edges.actual, edges.expected, name);
  };
  for (const name of ['kalender', 'riwayat', 'settings', 'ringkasan', 'import']) {
    await page.click('[data-view="' + name + '"]');
    await page.waitForSelector('#view-' + name + '.active');
    await checkWidth(name);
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
  await page.click('[data-view="settings"]');
  const button = page.locator('[onclick="clearAllData()"]');
  for (const [normal, hover] of [
    ['rgb(255, 229, 223)', 'rgb(173, 48, 36)'],
    ['rgb(81, 41, 35)', 'rgb(255, 153, 134)']
  ]) {
    await page.mouse.move(0, 0);
    const checkColor = color => page.waitForFunction(expected =>
      getComputedStyle(document.querySelector('[onclick="clearAllData()"]')).backgroundColor === expected, color);
    await checkColor(normal);
    await button.hover();
    await checkColor(hover);
    await page.evaluate(() => toggleTheme());
    await page.reload();
  }
  await page.click('[data-view="import"]');
  const entry = { id: '1', date: '20261231', startTime: '23:00', endTime: '01:00', category: 'weekday' };
  assert.deepEqual(await page.evaluate(o => [
    overlapsEntry('20270101', '00:30', '02:00', o),
    overlapsEntry('20270101', '01:00', '02:00', o),
    calcDurationHours(o.startTime, o.endTime),
    calcOvertimePay(2, 'weekday', 1730000),
    calcOvertimePay(9, 'weekend', 1730000)
  ], entry), [true, false, 2, 35000, 210000]);
  const restore = async (data,invalid=false) => {
    await page.setInputFiles('#importJsonFile', { name: 'test.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) });
    if (invalid) return;
    await page.click('dialog [value=replace]');
    await page.click('#cc-ok');
    await page.waitForFunction(() => !document.querySelector('#importJsonFile').value);
  };
  await restore({ overtime: [entry], settings: { baseSalary: 1730000 } });
  await page.click('[data-view="import"]');
  await restore({ overtime: [entry, { ...entry, id: '2', date: '20260230' }] }, true);
  await page.getByText('File JSON tidak valid', { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => getOvertime()[0].pay), 35000);
  assert.equal(await page.isChecked('#encryptBackup'),true);
  await page.uncheck('#encryptBackup');
  await t.test('Cancelled and failed backups leave the reminder unchanged', async () => {
    const status = () => page.evaluate(async () => [
      localStorage.getItem('ea_last_backup'), (await latestData()).dirty,
      localStorage.getItem('draft_changed'), byId('backupReminder').hidden
    ]);
    const before = await status();
    assert.equal(before[1],true);
    await page.evaluate(async () => {
      window.showSaveFilePicker = async () => { throw new DOMException('Cancel','AbortError'); };
      await exportJson();
    });
    assert.deepEqual(await status(),before);
    await page.evaluate(async () => {
      window.showSaveFilePicker = async () => ({ createWritable:async () => ({
        write:async()=>{}, close:async()=>{throw new Error('disk full');}, abort:async()=>{}
      }) });
      await exportJson();
      window.showSaveFilePicker = undefined;
    });
    assert.deepEqual(await status(),before);
    const download = page.waitForEvent('download');
    await page.click('[onclick="exportJson()"]');
    await download;
    await page.click('#downloadCheck [value=cancel]');
    await page.waitForSelector('#downloadCheck',{state:'detached'});
    assert.deepEqual(await status(),before);
  });
  for (const [handler, ext] of [['exportBackup', 'xlsx'], ['exportJson', 'json']]) {
    const download = page.waitForEvent('download');
    await page.click('[onclick="' + handler + '()"]');
    const bytes = fs.readFileSync(await (await download).path());
    if (ext === 'xlsx') {
      assert.equal(bytes.toString('ascii', 0, 2), 'PK');
      assert.equal(await page.evaluate(() => localStorage.getItem('ea_last_backup')), null);
    } else {
      assert.equal(JSON.parse(bytes).overtime.length, 1);
      await page.click('#downloadCheck [value=saved]');
      await page.waitForFunction(()=>!!localStorage.getItem('ea_last_backup'));
      assert.equal(await page.evaluate(async()=>(await latestData()).dirty),false);
      await restore(JSON.parse(bytes));
    }
  }
  await page.click('[data-view="import"]');
  await page.uncheck('#encryptBackup');
  await t.test('File picker marks backup only after closing the stream', async()=>{
    assert.deepEqual(await page.evaluate(async()=>{
      const before = localStorage.getItem('ea_last_backup');
      let file, unchanged;
      window.showSaveFilePicker = async()=>({createWritable:async()=>({
        write:async blob=>{file=JSON.parse(await blob.text());},
        close:async()=>{unchanged=localStorage.getItem('ea_last_backup')===before;}
      })});
      await exportJson();
      window.showSaveFilePicker = undefined;
      return [unchanged,file.overtime.length,Number(localStorage.getItem('ea_last_backup'))>Number(before)];
    }),[true,1,true]);
  });
  const go = async name => {
    await page.click('[data-view="'+name+'"]');
    await page.waitForSelector('#view-'+name+'.active');
  };
  await go('settings');
  await page.fill('#salaryMonth','2027-01');
  await page.fill('#baseSalary','3460000');
  await page.fill('#targetAmount','12');
  await page.click('[onclick="handleSaveSettings()"]');
  await page.waitForFunction(()=>getSettings().target === 12);
  assert.deepEqual(await page.evaluate(()=>[
    salaryAt('20261231'),salaryAt('20270101'),detectCategoryFromISO('2027-03-10'),
    detectCategoryFromISO('2026-12-25'),detectCategoryFromISO('2026-12-26'),
    detectCategoryFromISO('2026-12-24'),isPayHidden()
  ]),[1730000,3460000,'holiday','holiday','weekend','weekday',true]);
  await go('riwayat');
  await page.waitForSelector('.pay-heading #historyPay svg');
  const payCell = page.locator('#riwayatBody td:nth-child(6)').first();
  const beforeToggle = await payCell.textContent();
  await page.click('#historyPay');
  assert.notEqual(await payCell.textContent(),beforeToggle);
  await page.click('#historyPay');
  assert.equal(await payCell.textContent(),beforeToggle);
  await page.click('[data-edit-id="1"]');
  await page.fill('#editActivity','Rilis');
  await page.click('#editOvertimeForm [type=submit]');
  await page.waitForFunction(()=>getOvertime()[0].activity==='Rilis');
  assert.equal(await page.evaluate(()=>getOvertime()[0].pay),35000);
  await page.click('[data-copy="1"]');
  await page.fill('#date','2027-01-01');
  await page.click('[data-end="19"]');
  assert.equal(await page.inputValue('#category'),'holiday');
  await page.click('#overtimeForm [type=submit]');
  await page.click('#cc-cancel');
  assert.equal(await page.evaluate(()=>byId('draftNoticeAction').hidden),true);
  await page.click('#overtimeForm [type=submit]');
  await page.click('#cc-ok');
  await page.waitForFunction(()=>getOvertime().length===2);
  assert.equal(await page.evaluate(()=>readDraft()),null);
  assert.equal(await page.evaluate(()=>byId('draftNoticeAction').hidden),true);
  assert.equal(await page.evaluate(()=>getOvertime()[1].pay),80000);
  await go('ringkasan');
  await page.selectOption('#dashMonthSelect','202701');
  assert.equal(await page.locator('.trend').count(),12);
  assert.equal(await page.locator('.goals progress').getAttribute('value'),'2');
  await go('import');
  assert.deepEqual(await page.evaluate(async ()=>{
    const backup = {overtime:getOvertime(),settings:getSettings()};
    const sealed = await sealBackup(backup,'test-passphrase');
    const restored = await openBackup(sealed,'test-passphrase');
    let rejected = false;
    try { await openBackup(sealed,'incorrect-password'); } catch { rejected=true; }
    const plan = mergePlan(validateBackup(restored));
    return [plan.skipped,plan.combined.length,rejected];
  }),[2,2,true]);
  await page.check('#encryptBackup');
  const encryptedFile = page.waitForEvent('download');
  await page.click('[onclick="exportJson()"]');
  for (const field of await page.locator('dialog input').all()) await field.fill('test-passphrase');
  await page.click('dialog [value=ok]');
  const data = fs.readFileSync(await (await encryptedFile).path());
  assert.equal(JSON.parse(data).encrypted,'lemboor-v1');
  await page.click('#downloadCheck [value=saved]');
  await page.waitForFunction(()=>!exportingBackup);
  await page.setInputFiles('#importJsonFile',{name:'encrypted.json',mimeType:'application/json',buffer:data});
  await page.fill('dialog input','test-passphrase');
  await page.click('dialog [value=ok]');
  await page.click('dialog [value=merge]');
  await page.waitForFunction(()=>!byId('importJsonFile').value);
  assert.equal(await page.evaluate(()=>getOvertime().length),2);
  const incoming = {overtime:[entry,{...entry,date:'20270201',id:'new'}]};
  await page.setInputFiles('#importJsonFile',{name:'merge.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});
  await page.click('dialog [value=merge]');
  await page.waitForFunction(()=>getOvertime().length===3);
  await go('settings');
  await page.click('.card-danger summary');
  await page.selectOption('#periodKind','4');
  await page.selectOption('#removePeriod','2027');
  await page.click('[onclick="removePeriodData()"]');
  await page.click('#cc-ok');
  await page.waitForFunction(()=>getOvertime().length===1);
  await page.getByText(/Urungkan/).click();
  await page.waitForFunction(()=>getOvertime().length===3);
  await go('ringkasan');
  await page.evaluate(()=>{
    const start = new Date().setHours(8,0,0,0);
    writeTimer({start,pausedAt:start+7200000,pauses:900000});
  });
  await page.reload();
  await page.waitForSelector('#timerToggle');
  assert.equal(await page.isVisible('#timerPanel'),false);
  assert.match(await page.textContent('#timerLabel'),/01:45:00/);
  await page.click('#timerToggle');
  await page.waitForSelector('#elapsed');
  assert.equal(await page.textContent('#elapsed'),'01:45:00');
  assert.match(await page.textContent('#timerPay'),/^Estimasi Rp /);
  await page.getByText('Selesai',{exact:true}).click();
  await page.waitForSelector('#entryDialog[open]');
  assert.equal(await page.textContent('#totalHours'),'1.75 jam');
  page.once('dialog',d=>d.dismiss());
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#entryDialog[open]').count(),1);
  await page.click('[onclick="resetForm()"]');
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:360,height:780});
  assert.equal(await page.locator('[data-view="catat"]').count(),0);
  await page.click('#view-ringkasan .page-header button[onclick="openEntry()"]');
  await page.waitForSelector('#entryDialog[open]');
  if (process.env.LEMBOOR_SCREEN) await page.screenshot({path:process.env.LEMBOOR_SCREEN+'/entry.png'});
  await page.click('#entryDialog .modal-close');
  await page.waitForSelector('#view-ringkasan.active');
  await go('kalender');
  await page.click('#view-kalender .cal-day.today');
  await page.click('[data-add-date]');
  assert.equal(await page.inputValue('#date'),await page.evaluate(()=>getLocalDateISO()));
  await page.keyboard.press('Escape');
  await page.waitForSelector('#view-kalender.active');
  await t.test('Calendar distinguishes a new date from resuming the saved draft',async()=>{
    await page.evaluate(()=>fillEntry('2026-09-14','17:00','23:00','Draft activity',30));
    page.once('dialog',d=>d.accept());
    await page.keyboard.press('Escape');
    for (const choice of ['resume','new']) {
      await page.evaluate(()=>showDay('20270109'));
      await page.click('[data-add-date]');
      await page.click('#draftChoice [value="'+choice+'"]');
      await page.waitForSelector('#entryDialog[open]');
      assert.deepEqual(await page.evaluate(()=>[byId('date').value,byId('activity').value,getTime24('end'),formPause()]),
        choice === 'resume' ? ['2026-09-14','Draft activity','23:00',30] : ['2027-01-09','','19:00',0]);
      await page.keyboard.press('Escape');
    }
    assert.equal(await page.evaluate(()=>readDraft()),null);
  });
  await page.evaluate(async ()=>{
    currentDate = new Date(2026,11,31);
    const sample = {id:'cuti-test',date:'20261223',category:'cuti',startTime:'17:00',endTime:'20:00',totalHours:3,baseSalary:1730000};
    await saveOvertime([...getOvertime(),sample,{...sample,id:'zero-test',date:'20261224',baseSalary:0,pay:0}]);
    localStorage.setItem('lemboor_hide_pay','1');
    render();
  });
  await page.click('.cal-day[onclick*="20261223"]');
  const dayPay = '[data-day-modal] .event-pay';
  assert.equal(await page.textContent(dayPay),'Rp ••••••');
  await page.click('[data-day-modal] .eye-toggle');
  assert.equal(await page.textContent(dayPay),'Rp 55.000');
  assert.match(await page.textContent('[data-day-modal] .modal-subtitle'),/55\.000/);
  if (process.env.LEMBOOR_SCREEN) await page.screenshot({animations:'disabled',path:process.env.LEMBOOR_SCREEN+'/dayPay.png'});
  await page.click('[data-day-modal] [data-close]');
  await page.click('.cal-day[onclick*="20261224"]');
  assert.equal(await page.textContent(dayPay),'Rp 0');
  await page.click('[data-recalculate="zero-test"]');
  await page.click('#cc-cancel');
  assert.equal(await page.textContent(dayPay),'Rp 0');
  await page.click('[data-recalculate="zero-test"]');
  await page.click('#cc-ok');
  await page.waitForFunction(()=>document.querySelector('.event-pay')?.textContent==='Rp 55.000');
  assert.equal(await page.locator('[data-recalculate="zero-test"]').count(),0);
  await page.click('[data-day-modal] [data-close]');
  await page.click('#calStats .eye-toggle');
  assert.match(await page.textContent('#calStats'),/••••••/);
  await page.evaluate(async ()=>{
    await saveOvertime(getOvertime().filter(o=>!o.id.endsWith('-test')));
    render();
  });
  for (const day of [25,26,27]) assert.equal(await page.locator('.day-off[onclick*="202612'+day+'"]').count(),1);
  assert.equal(await page.locator('.day-off[onclick*="20261223"]').count(),0);
  const stats = await page.locator('#calStats .cal-stat').evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).alignItems));
  assert.ok(stats.every(value=>value==='center'));
  if (process.env.LEMBOOR_SCREEN) {
    await page.locator('.toast').evaluateAll(nodes=>nodes.forEach(el=>el.remove()));
    await page.screenshot({path:process.env.LEMBOOR_SCREEN+'/calendar-new.png'});
    await page.click('#noticeButton');
    await page.screenshot({path:process.env.LEMBOOR_SCREEN+'/notifications.png'});
    await page.keyboard.press('Escape');
  }
  for (const mode of ['month','week']) {
    if (mode === 'week') {
      await page.click('#btnWeek');
      await t.test('Week scrolls to short overtime, keeps headers pinned and positions the clock',async()=>{
        const layout = await page.evaluate(()=>{
          const original = snapshot;
          try {
            snapshot = {...original,overtime:[{date:'20261231',startTime:'17:00',endTime:'17:15',category:'weekday'}]};
            renderWeek();
            updateWeekClock(new Date(2026,11,31,18,30));
            const rect = selector=>document.querySelector(selector).getBoundingClientRect();
            const label = rect('.week-event.short strong');
            const scroll = rect('.week-scroll');
            const header = rect('.week-header.today');
            return [document.querySelector('.week-scroll').scrollTop>0,
              Math.abs(header.top-scroll.top)<2,label.top>=header.bottom && label.bottom<=scroll.bottom,
              label.left>=rect('.week-hours').right && label.right<=scroll.right,
              getComputedStyle(document.querySelector('.week-event.short')).overflow,
              Math.round((rect('.week-now').top-rect('.week-hours').top)/rect('.week-time').height*60)];
          } finally {snapshot=original;renderWeek();}
        });
        assert.deepEqual(layout,[true,true,true,true,'visible',1110]);
      });
      const blocks = await page.evaluate(()=>{
        const original = snapshot;
        try {
          snapshot = {...original,overtime:['20:00','23:00','19:00','01:15'].map((endTime,i)=>({
            date:'202612'+(27+i),startTime:i===3?'23:30':'17:00',endTime
          }))};
          renderWeek();
          const hour = document.querySelector('.week-time').getBoundingClientRect();
          return [...document.querySelectorAll('.week-event')].map(el=>{
            const rect = el.getBoundingClientRect();
            return [Math.round((rect.top-hour.top)*60/hour.height),Math.round(rect.height*60/hour.height)];
          });
        } finally { snapshot = original; renderWeek(); }
      });
      assert.deepEqual(blocks,[[1020,180],[1020,360],[1020,120],[1410,30],[0,75]]);
    }
    const day = mode === 'week' ? '.week-header' : '.cal-day';
    await page.click(day + '[onclick*="20261231"]');
    const remove = '[data-day-modal] [data-delete-id="1"]';
    if (process.env.LEMBOOR_SCREEN && mode === 'month') await page.screenshot({animations:'disabled',path:process.env.LEMBOOR_SCREEN+'/deleteDay.png'});
    await page.click(remove);
    await page.click('#cc-cancel');
    assert.equal(await page.evaluate(()=>getOvertime().length),3);
    await page.click(remove);
    await page.click('#cc-ok');
    await page.waitForSelector('[data-day-modal] .empty-state');
    assert.equal(await page.evaluate(()=>getOvertime().length),2);
    await page.getByText(/Urungkan/).click();
    await page.waitForSelector(remove);
    assert.equal(await page.evaluate(()=>getOvertime().length),3);
    await page.click('[data-day-modal] [data-close]');
  }
  await page.click('#aboutButton');
  if (process.env.LEMBOOR_SCREEN) await page.screenshot({path:process.env.LEMBOOR_SCREEN+'/about.png'});
  await page.mouse.click(3,3);
  await page.waitForSelector('#aboutDialog',{state:'hidden'});
  await page.locator('.toast').evaluateAll(messages=>messages.forEach(m=>m.remove()));
  for (const view of ['ringkasan','settings','kalender','import','riwayat']) {
    await go(view);
    await checkWidth(view);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),360,view);
    if (process.env.LEMBOOR_SCREEN) await page.screenshot({animations:'disabled', fullPage:true, path:process.env.LEMBOOR_SCREEN+'/'+view+'.png'});
  }
  await go('ringkasan');
  await page.locator('#view-ringkasan').evaluate(el=>Promise.all(el.getAnimations().map(a=>a.finished)).then(()=>true));
  const before = await page.locator('#view-ringkasan').boundingBox();
  await page.click('#timerToggle');
  assert.deepEqual(await page.locator('#view-ringkasan').boundingBox(),before);
  await page.click('#timerBody .btn-primary');
  if (process.env.LEMBOOR_SCREEN) await page.screenshot({path:process.env.LEMBOOR_SCREEN+'/timer.png'});
  await page.click('#timerMinimize');
  assert.equal(await page.isVisible('#timerPanel'),false);
  assert.equal(await page.evaluate(()=>!!readTimer()),true);
  await go('riwayat');
  await page.waitForSelector('.pay-heading #historyPay svg');
  await page.click('#timerToggle');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#timerPanel'),false);
  await page.click('#timerToggle');
  await page.click('#timerBody .btn-danger-ghost');
  await page.click('#cc-ok');
  await page.waitForSelector('#timerWidget[data-mode=idle]');
  assert.equal(await page.isVisible('#timerPanel'),false);
  await go('ringkasan');
  const footer = page.locator('.cat-footer');
  assert.equal(await footer.locator('.footer-links a[target="_blank"][aria-label] svg').count(),4);
  assert.equal(await footer.locator('.footer-links a[title="LinkedIn"] + a[title="Instagram"]').getAttribute('href'),'https://www.instagram.com/budife.psd/');
  assert.equal(await footer.locator('.footer-links a:last-child[href="mailto:budi.indra.ilham@gmail.com"][title="Email"][aria-label] svg').count(),1);
  assert.equal(await footer.locator('.footer-credit').textContent(),'Crafted by budife');
  await footer.scrollIntoViewIfNeeded();
  await page.evaluate(()=>window.scrollTo({top:document.body.scrollHeight,behavior:'instant'}));
  assert.ok(await footer.locator('small').evaluate(el=>el.getBoundingClientRect().bottom <= innerHeight-68));
  if (process.env.LEMBOOR_SCREEN) await footer.screenshot({path:process.env.LEMBOOR_SCREEN+'/footer.png'});
  const cat = page.locator('#playCat');
  await cat.scrollIntoViewIfNeeded();
  await page.waitForFunction(()=> {
    const footer = document.querySelector('#playCat');
    return footer.getBoundingClientRect().bottom <= innerHeight - 68;
  });
  const pixels = () => cat.evaluate(el=>el.toDataURL());
  const firstFrame = await pixels();
  await page.waitForFunction(first=>document.querySelector('#playCat').toDataURL()!==first,firstFrame);
  await t.test('Clicking a cat jumps; stroking the other head only shows hearts',async()=>{
    const box = await cat.boundingBox();
    const at = (x,y)=>[box.x+x*box.width/120,box.y+y*box.width/120];
    const reaction = ({right,jump})=>{
      const canvas = document.querySelector('#playCat');
      const w = canvas.width/2;
      const data = canvas.getContext('2d').getImageData(right?w:0,0,w,canvas.height).data;
      let heart = false, lifted = false;
      for (let i=0;i<data.length;i+=4) {
        if (data[i]===235 && data[i+1]===56 && data[i+2]===102) heart = true;
        if (i<4*w*canvas.width*.105 && data[i]===239 && data[i+1]===151 && data[i+2]===71) lifted = true;
      }
      return heart && (!jump || lifted);
    };
    await page.mouse.click(...at(33,25));
    await page.waitForFunction(reaction,{right:false,jump:true});
    await page.mouse.move(...at(80,22));
    await page.mouse.down();
    await page.mouse.move(...at(89,22),{steps:6});
    await page.mouse.up();
    await page.waitForFunction(reaction,{right:true,jump:false});
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  const settle = () => page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))));
  await settle();
  const still = await pixels();
  await settle();
  assert.equal(await pixels(),still);
  if (process.env.LEMBOOR_SCREEN) await cat.screenshot({path:process.env.LEMBOOR_SCREEN+'/playCat.png'});
  await t.test('Backups reject bad hours and conflicting intervals, including across midnight', async () => {
    const result = await page.evaluate(()=>{
      const row = {id:'1',date:'20261231',startTime:'23:00',endTime:'01:00',totalHours:2};
      const rejects = overtime => {
        try { validateBackup({overtime}); return false; } catch { return true; }
      };
      const next = {...row,id:'2',date:'20270101',startTime:'00:30',endTime:'02:30'};
      return [
        rejects([row,{...row,id:'2'}]),rejects([next,row]),
        rejects([{...row,totalHours:18}]),rejects([{...row,pauseMinutes:30}]),
        rejects([{...row,pauseMinutes:30,totalHours:1.5}]),
        rejects([row,{...next,startTime:'01:00',totalHours:1.5}])
      ];
    });
    assert.deepEqual(result,[true,true,true,true,false,false]);
    await go('import');
    const data = {overtime:[entry,{...entry,id:'second'}]};
    await page.setInputFiles('#importJsonFile',{name:'conflict.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(data))});
    await page.waitForSelector('dialog [value=replace]');
    assert.equal(await page.isDisabled('dialog [value=replace]'),true);
    await page.click('dialog [value=cancel]');
    assert.equal(await page.evaluate(()=>getOvertime().length),3);
  });

  await t.test('Timer rounds elapsed minutes before formatting, XLSX sums unrounded hours', async ()=>{
    const result = await page.evaluate(()=>{
      const start = new Date(2026,11,23,23,59,1).getTime();
      const times = [29,30,118,3599].map(seconds=>timerTimes({start,pauses:0},start+seconds*1000));
      const paused = timerTimes({start,pauses:60000},start+118000);
      const rows = [1,2,3].map(i=>({date:'2026120'+i,startTime:'17:00',endTime:'17:01',totalHours:1/60}));
      const xml = new TextDecoder().decode(buildStyledXlsxBytes(rows,'','202612'));
      const cells = [...xml.matchAll(/<c r="F\d+"[^>]*><v>([^<]+)<\/v>/g)];
      return {times,paused,sum:cells.reduce((n,m)=>n+Number(m[1]),0),cached:Number(xml.match(/<f>SUM[^<]+<\/f><v>([^<]+)/)[1])};
    });
    assert.deepEqual(result.times.map(x=>x?.endTime ?? null),[null,'00:00','00:01','00:59']);
    assert.equal(result.paused.pause,1);
    assert.equal(result.sum,0.05);
    assert.equal(result.cached,result.sum);
  });

  await t.test('Two tabs export fresh data and retain independent drafts', async ()=>{
    const ctx = await browser.newContext();
    try {
      const a = await ctx.newPage(), b = await ctx.newPage();
      await a.goto(home);
      await a.click('#aboutDialog .btn-primary');
      await b.goto(home);
      await b.waitForSelector('#view-ringkasan.active');
      await b.click('[data-view="import"]');
      await a.evaluate(o=>saveOvertime([o]),{...entry,totalHours:2,activity:'Fresh'});
      await b.waitForSelector('#noticeCount');
      assert.equal(await b.evaluate(()=>byId('backupReminder').hidden),false);
      await b.evaluate(()=>window.showSaveFilePicker=undefined);
      const download = b.waitForEvent('download');
      await b.uncheck('#encryptBackup');
      await b.click('[onclick="exportJson()"]');
      const backup = JSON.parse(fs.readFileSync(await (await download).path()));
      assert.equal(backup.overtime[0].activity,'Fresh');
      await b.click('#downloadCheck [value=saved]');
      await b.waitForFunction(()=>getOvertime().length===1);
      await a.waitForSelector('#noticeCount',{state:'hidden'});
      await a.click('#view-ringkasan .page-header [onclick="openEntry()"]');
      await a.fill('#activity','discard');
      await a.click('[onclick="resetForm()"]');
      await a.keyboard.press('Escape');
      assert.equal(await a.evaluate(()=>byId('backupReminder').hidden),true);
      await a.evaluate(()=>saveOvertime(getOvertime()));
      await b.waitForSelector('#noticeCount');
      assert.equal(await b.evaluate(()=>byId('backupReminder').hidden),false);
      assert.equal(await b.evaluate(()=>snapshot.revision),1);
      await b.click('[data-view="ringkasan"]');
      await a.click('#view-ringkasan .page-header [onclick="openEntry()"]');
      await a.fill('#activity','First draft');
      await b.waitForFunction(()=>!byId('draftNoticeAction').hidden);
      await a.click('[onclick="resetForm()"]');
      await b.waitForFunction(()=>byId('draftNoticeAction').hidden);
      await b.click('#view-ringkasan .page-header [onclick="openEntry()"]');
      await a.fill('#activity','First draft');
      await b.fill('#activity','Second draft');
      assert.equal(await a.evaluate(()=>readDraft().activity),'First draft');
      assert.equal(await b.evaluate(()=>readDraft().activity),'Second draft');
      assert.equal(await b.isVisible('#draftNotice'),true);
      for (const tab of [a,b]) {
        tab.once('dialog',d=>d.accept());
        await tab.keyboard.press('Escape');
        await tab.waitForSelector('#entryDialog',{state:'detached'});
      }
      await a.click('[data-view="import"]');
      await a.uncheck('#encryptBackup');
      await a.evaluate(async()=>{
        window.showSaveFilePicker = async()=>({createWritable:async()=>({write:async()=>{},close:async()=>{}})});
        await exportJson();
      });
      assert.equal(await a.evaluate(()=>byId('backupReminder').hidden),true);
      await b.reload();
      await b.waitForSelector('#noticeCount');
      assert.equal(await b.evaluate(()=>byId('backupReminder').hidden),false);
      assert.match(await b.textContent('#backupStatus'),/Backup terakhir/);
      for (const tab of [a,b]) {
        await tab.click('#noticeButton');
        await tab.click('#draftNoticeAction');
      }
      await b.click('[onclick="resetForm()"]');
      assert.equal(await a.evaluate(()=>JSON.parse(localStorage.getItem('ea_draft')).activity),'First draft');
      await a.click('[onclick="resetForm()"]');
    } finally { await ctx.close(); }
  });
  await go('ringkasan');
  const migrated = await browser.newPage();
  await migrated.addInitScript(o=>{
    if (!localStorage.getItem('migrated')) {
      localStorage.setItem('ea_overtime',JSON.stringify([o]));
      localStorage.setItem('ea_settings',JSON.stringify({baseSalary:1730000}));
      localStorage.setItem('migrated','yes');
    }
  },{...entry,pay:35000,totalHours:2});
  await migrated.goto(home);
  await migrated.waitForSelector('#view-ringkasan.active');
  await migrated.reload();
  await migrated.waitForSelector('#view-ringkasan.active');
  assert.deepEqual(await migrated.evaluate(()=>[getOvertime().length,getSettings().baseSalary,localStorage.getItem('ea_overtime')]),[1,1730000,null]);
  await migrated.close();
  workerUpdate = true;
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    await reg.update();
  });
  await page.waitForFunction(()=>!byId('updateApp').hidden);
  assert.equal(await page.isVisible('#updateApp'),false);
  await page.click('#noticeButton');
  await page.waitForSelector('#updateApp:visible');
  await Promise.all([page.waitForEvent('load'),page.click('#updateApp')]);
  await page.waitForSelector('#view-ringkasan.active');
  assert.equal(await page.evaluate(()=>getOvertime().length),3);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector('#view-ringkasan.active');
  assert.equal(await page.evaluate(()=>getOvertime().length),3);
  await go('settings');
  await page.click('[onclick="clearAllData()"]');
  await page.click('#cc-ok');
  await page.waitForSelector('#view-ringkasan.active');
  await page.reload();
  await page.waitForSelector('#view-ringkasan.active');
  assert.equal(await page.evaluate(()=>getOvertime().length),0);
  assert.deepEqual(errors, []);
});
