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
    refreshReminder();
  } catch (error) {
    toast('Gagal menyimpan. Periksa ruang penyimpanan atau muat ulang jika tab lain berubah.', 'error');
    throw error;
  }
}

const aboutKey = 'lemboor_seen_updates';
function initCommitHistory() {
  const history = byId('commitHistory');
  const status = byId('commitStatus');
  const saved = [
    ['447ab5f','Panel About dan daftar pembaruan'],
    ['5be3195','Dua kucing bermain benang di footer'],
    ['07e5268','Riwayat gaji, timer, target dan backup'],
    ['0058c60','Navigasi tab dengan URL bersih'],
    ['2cf5df5','Backup JSON dan validasi lembur lintas hari']
  ];
  function render(rows) {
    byId('commitList').replaceChildren(...rows.map(([sha,title])=>{
      const link = document.createElement('a');
      link.href = 'https://github.com/budife/lemboor/commit/' + sha;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      const code = document.createElement('code');
      code.textContent = sha.slice(0,7);
      const text = document.createElement('span');
      text.textContent = title;
      link.append(code,text);
      return link;
    }));
  }
  render(saved);
  let pending = false, lastFetch = 0;
  history.ontoggle = async () => {
    if (!history.open || pending || Date.now()-lastFetch < 300000) return;
    pending = true;
    status.textContent = 'Memuat dari GitHub…';
    try {
      const response = await fetch('https://api.github.com/repos/budife/lemboor/commits?sha=main&per_page=5',
        {referrerPolicy:'no-referrer', signal:AbortSignal.timeout(6000)});
      if (!response.ok) throw new Error();
      const rows = (await response.json()).filter(r=>/^[a-f0-9]{40}$/.test(r.sha))
        .map(r=>[r.sha,r.commit.message.split('\n')[0]]);
      if (!rows.length) throw new Error();
      render(rows);
      lastFetch = Date.now();
      status.textContent = 'Commit terbaru di main';
    } catch {
      render(saved);
      status.textContent = 'GitHub tidak tersedia. Menampilkan pilihan commit tersimpan.';
    } finally { pending = false; }
  };
}

function initAbout() {
  initCommitHistory();
  const dialog = byId('aboutDialog');
  const release = dialog.querySelector('time').dateTime;
  function openAbout() {
    setTimerOpen(false);
    byId('commitHistory').open = false;
    dialog.showModal();
    dialog.scrollTop = 0;
    localStorage.setItem(aboutKey,release);
  }
  byId('aboutButton').onclick = openAbout;
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const bounds = dialog.getBoundingClientRect();
    if (e.clientX < bounds.left || e.clientX > bounds.right ||
        e.clientY < bounds.top || e.clientY > bounds.bottom) dialog.close();
  });
  if (localStorage.getItem(aboutKey) !== release) openAbout();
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
    for (const [key,original] of Object.entries(migrated || {})) {
      if (original !== null && localStorage.getItem(key) === original) localStorage.removeItem(key);
    }
    if (getSettings().maskOnOpen !== false) localStorage.setItem('lemboor_hide_pay','1');
    restoreView();
    refreshReminder();
    updateTimer();
    initAbout();
    setInterval(updateTimer,1000);
    setInterval(refreshReminder,60000);
  } catch (error) {
    console.error(error);
    byId('mainContent').textContent = 'Data belum bisa dibuka. Izinkan penyimpanan browser dan muat ulang. Jangan hapus data situs.';
  }
}
