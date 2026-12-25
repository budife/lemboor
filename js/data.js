// National holidays only. SKB links and coverage are documented in README.
const holidays = {};
for (const [year, dates] of Object.entries({
  2026: '0101 0116 0217 0319 0321 0322 0403 0405 0501 0514 0527 0531 0601 0616 0817 0825 1225',
  2027: '0101 0105 0206 0308 0310 0311 0326 0328 0501 0506 0517 0520 0601 0606 0817 0815 1225 1226'
})) {
  const names = ['Tahun Baru','Isra Mikraj','Imlek','Nyepi','Idulfitri','Idulfitri','Jumat Agung','Paskah','Hari Buruh','Kenaikan Yesus Kristus','Iduladha','Waisak','Hari Lahir Pancasila','Tahun Baru Islam','Hari Kemerdekaan','Maulid Nabi','Natal','Isra Mikraj'];
  dates.split(' ').forEach((date,i) => holidays[year + date] = names[i]);
}

const byId = id => document.getElementById(id);
const compactDate = date => date.replaceAll('-', '');
const monthNow = () => getLocalDateISO().slice(0,7);
function salaryAt(date, settings = getSettings(), existing) {
  const month = compactDate(date).slice(0,6);
  if (existing && existing.date.slice(0,6) === month && existing.baseSalary != null) return Number(existing.baseSalary);
  const applicable = (settings.salaries || []).filter(x => x.month <= month).sort((a,b) => b.month.localeCompare(a.month));
  return Number(applicable[0]?.amount ?? settings.baseSalary) || 0;
}

// The record and revision change atomically, including during migration and restore.
let database;
let snapshot;
// Track backup status separately so a remote edit cannot advance a form's revision.
let noticeDirty = false;
let noticeRead = 0;
function publishBackupStatus() {
  ++noticeRead;
  noticeDirty = snapshot.dirty;
  try { localStorage.setItem('lemboor_notice_change',genId()); } catch {}
}
async function reconcileNotices() {
  refreshReminder();
  const read = ++noticeRead;
  try {
    const latest = await latestData();
    if (read !== noticeRead) return;
    noticeDirty = latest.dirty;
    refreshReminder();
  } catch (error) { console.warn('Gagal memeriksa status backup',error); }
}
const blankData = () => ({ overtime: [], settings: {}, revision: 0, dirty: false });
function getOvertime() { return structuredClone(snapshot.overtime); }
function getSettings() { return { ...DEFAULT_SETTINGS, ...structuredClone(snapshot.settings) }; }
const saveOvertime = overtime => commitData({ overtime });
const persistSettings = settings => commitData({ settings });

// Exports must not depend on the revision loaded when a tab opened.
function latestData() {
  return new Promise((resolve,reject)=>{
    const request = database.transaction('data').objectStore('data').get('state');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Only mark the version actually exported. A backup does not edit the records.
function markExported(revision) {
  return new Promise((resolve,reject)=>{
    const tx = database.transaction('data','readwrite');
    const store = tx.objectStore('data');
    const request = store.get('state');
    let saved;
    request.onsuccess = () => {
      const latest = request.result;
      if (latest.revision !== revision) return;
      saved = {...latest,dirty:false};
      store.put(saved,'state');
    };
    tx.oncomplete = () => {
      if (saved && snapshot.revision <= revision) snapshot = saved;
      if (saved) publishBackupStatus();
      resolve(Boolean(saved));
    };
    tx.onabort = () => reject(tx.error);
  });
}

function transaction(change) {
  const expectedRevision = snapshot?.revision;
  return new Promise((resolve,reject) => {
    const tx = database.transaction('data','readwrite');
    const store = tx.objectStore('data');
    const request = store.get('state');
    let next;
    let legacy;
    tx.oncomplete = () => { snapshot = next; resolve(legacy); };
    tx.onabort = () => reject(tx.error || new Error('Data berubah di tab lain. Muat ulang dahulu.'));
    request.onsuccess = () => {
      const previous = request.result;
      if (change && previous?.revision !== expectedRevision) return tx.abort();
      if (!change && previous) { next = previous; return; }
      if (!change) legacy = Object.fromEntries(Object.values(STORAGE_KEYS).map(key=>[key,localStorage.getItem(key)]));
      next = change ? { ...previous, dirty: true, ...change, revision: previous.revision + 1 }
        : { ...blankData(), overtime: JSON.parse(legacy[STORAGE_KEYS.overtime] || '[]'),
          settings: JSON.parse(legacy[STORAGE_KEYS.settings] || '{}') };
      if (!Array.isArray(next.overtime) || !next.settings || typeof next.settings !== 'object') return tx.abort();
      if (!change) next.dirty = !!(next.overtime.length || Object.keys(next.settings).length);
      store.put(next,'state');
    };
  });
}

async function commitData(change) {
  try {
    await transaction(change);
    publishBackupStatus();
    refreshReminder();
  } catch (error) {
    toast('Gagal menyimpan. Periksa ruang penyimpanan atau muat ulang jika tab lain berubah.', 'error');
    throw error;
  }
}

const aboutKey = 'lemboor_seen_updates';
const notices = {updateApp:false,newsNotice:false,backupReminder:false,draftNoticeAction:false};
function syncNotices(changes = {}) {
  Object.assign(notices,changes);
  for (const [id,visible] of Object.entries(notices)) byId(id).hidden = !visible;
  const active = Object.values(notices).filter(Boolean).length;
  byId('noticeCount').hidden = !active;
  byId('noticeCount').textContent = active;
  byId('noNotices').hidden = !!active;
  byId('noticeButton').setAttribute('aria-label',active ? `Notifikasi (${active})` : 'Notifikasi');
}
function closeNotices(focus = false) {
  byId('noticePanel').hidden = true;
  byId('noticeButton').setAttribute('aria-expanded','false');
  if (focus) byId('noticeButton').focus();
}
function initNotices() {
  window.addEventListener('storage',event=>{
    if (!event.key || event.key === 'lemboor_notice_change') reconcileNotices();
    else if (['ea_draft',backupVersionsKey,'lemboor_timer','ea_last_backup','lemboor_reset'].includes(event.key)) refreshReminder();
  });
  window.addEventListener('focus',reconcileNotices);
  window.addEventListener('pageshow',reconcileNotices);
  document.addEventListener('visibilitychange',()=>{
    if (!document.hidden) reconcileNotices();
  });
  const panel = byId('noticePanel');
  const button = byId('noticeButton');
  button.onclick = () => {
    if (!panel.hidden) return closeNotices();
    setTimerOpen(false);
    reconcileNotices();
    panel.hidden = false;
    button.setAttribute('aria-expanded','true');
  };
  byId('noticeClose').onclick = () => closeNotices(true);
  byId('backupReminder').onclick = () => navigateTo('import');
  byId('draftNoticeAction').onclick = () => openEntry('resume');
  byId('newsNotice').onclick = () => byId('aboutButton').click();
  panel.addEventListener('click',e=>{
    if (e.target.closest('button')) closeNotices();
  });
  document.addEventListener('focusin',e=>{
    if (!panel.hidden && !e.target.closest('.notice-wrap')) closeNotices();
  });
  document.addEventListener('click',e=>{
    if (!panel.hidden && !e.target.closest('.notice-wrap')) closeNotices();
  });
  syncNotices();
}

const bundledCommits = [
  ["bb32a345d17559b175dc07e4949e14a529258f97", "2026-12-25T19:23:28+07:00", "Update backup reminder only after successful file write or confirmed download"],
  ["7de03c4a9f8f68ad0b687dadf2150039aae227ed", "2026-12-25T18:25:27+07:00", "Fix stale exports, restore validation, draft conflicts and time rounding; confirm zero-pay recalculation"],
  ["7bb9239864a7a51b45dc4be42961a52989f893c2", "2026-12-25T18:14:17+07:00", "Show masked or zero pay and visibility controls in calendar summaries and day details"],
  ["c8b486b9daef77ee3ec4d5148d79d4956c106ac1", "2026-12-25T18:11:26+07:00", "Add confirmed deletion and undo to calendar day details"],
  ["532e8f49abf6c5dbd6b51ca0483f46843c8ffa0b", "2026-12-25T18:07:14+07:00", "Open overtime entry from buttons in a dialog instead of a separate tab"],
  ["ccf4ab865a4c44ddac0717fd6e8792ae50ca921a", "2026-12-25T18:03:26+07:00", "Add expandable GitHub commit history to About with offline highlights"]
];
function initCommitHistory() {
  const status = byId('commitStatus');
  const dates = new Intl.DateTimeFormat('id-ID',{day:'numeric',month:'long',year:'numeric',timeZone:'Asia/Jakarta'});
  function render(rows) {
    const groups = new Map();
    for (const [sha,date,title] of rows) {
      const label = dates.format(new Date(date));
      if (!groups.has(label)) {
        const section = document.createElement('section');
        const heading = document.createElement('h4');
        heading.textContent = label;
        section.append(heading);
        groups.set(label,section);
      }
      const link = document.createElement('a');
      link.href = 'https://github.com/budife/lemboor/commit/' + sha;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const code = document.createElement('code');
      code.textContent = sha.slice(0,7);
      const text = document.createElement('span');
      text.textContent = title;
      link.append(text,code);
      groups.get(label).append(link);
    }
    byId('commitList').replaceChildren(...groups.values());
  }
  let rows = bundledCommits;
  try {
    const cached = JSON.parse(localStorage.getItem('lemboor_commits'));
    if (Array.isArray(cached) && cached.length &&
        cached.every(row=>Array.isArray(row) && /^[a-f0-9]{40}$/.test(row[0]) && Number.isFinite(Date.parse(row[1]))) &&
        Date.parse(cached[0][1]) >= Date.parse(rows[0][1])) rows = cached;
  } catch {}
  render(rows);
  let pending = false, lastFetch = 0;
  return async () => {
    if (pending || Date.now()-lastFetch < 300000) return;
    pending = true;
    status.textContent = 'Memuat dari GitHub…';
    try {
      const response = await fetch('https://api.github.com/repos/budife/lemboor/commits?sha=main&per_page=6',
        {referrerPolicy:'no-referrer',signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error();
      const recent = (await response.json()).filter(r=>/^[a-f0-9]{40}$/.test(r.sha) && Number.isFinite(Date.parse(r.commit.committer.date)))
        .map(r=>[r.sha,r.commit.committer.date,r.commit.message.split('\n')[0]]);
      if (!recent.length) throw new Error();
      render(recent);
      lastFetch = Date.now();
      status.textContent = 'Commit terbaru di main';
      localStorage.setItem('lemboor_commits',JSON.stringify(recent));
    } catch {
      status.textContent = 'GitHub tidak tersedia. Menampilkan commit tersimpan.';
    } finally { pending = false; }
  };
}

function initAbout() {
  const loadHistory = initCommitHistory();
  const dialog = byId('aboutDialog');
  const release = '__LEMBOOR_RELEASE__';
  function openAbout() {
    closeNotices();
    setTimerOpen(false);
    dialog.showModal();
    dialog.scrollTop = 0;
    localStorage.setItem(aboutKey,release);
    syncNotices({newsNotice:false});
    loadHistory();
  }
  byId('aboutButton').onclick = openAbout;
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (e.clientX < bounds.left || e.clientX > bounds.right ||
        e.clientY < bounds.top || e.clientY > bounds.bottom) dialog.close();
  });
  window.addEventListener('storage',event=>{
    if (event.key === aboutKey && event.newValue === release) {
      syncNotices({newsNotice:false});
    }
  });
  const seen = localStorage.getItem(aboutKey);
  if (!seen) openAbout();
  else if (seen !== release) {
    syncNotices({newsNotice:true});
  }
}

async function startApp() {
  try {
    database = await new Promise((resolve,reject) => {
      const request = indexedDB.open('lemboor',1);
      request.onupgradeneeded = () => request.result.createObjectStore('data');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    const migrated = await transaction();
    noticeDirty = snapshot.dirty;
    for (const [key,original] of Object.entries(migrated || {})) {
      if (original !== null && localStorage.getItem(key) === original) localStorage.removeItem(key);
    }
    if (getSettings().maskOnOpen !== false) localStorage.setItem('lemboor_hide_pay','1');
    restoreView();
    refreshReminder();
    updateTimer();
    initNotices();
    initAbout();
    setInterval(updateTimer,1000);
    setInterval(()=>{ if (!document.hidden) reconcileNotices(); },60000);
  } catch (error) {
    console.error(error);
    byId('mainContent').textContent = 'Data belum bisa dibuka. Izinkan penyimpanan browser dan muat ulang. Jangan hapus data situs.';
  }
}
