// Only retain revision IDs, never another copy of the user's draft or timer.
const backupVersionsKey = 'lemboor_backup_versions';
function backupVersions(draft,timer) {
  return [draft ? draft.backupId || 'legacy' : null,timer ? timer.backupId || 'legacy' : null];
}
function refreshReminder() {
  const draft = readDraft();
  const timer = readTimer();
  const pendingDraft = !byId('entryDialog') && !!draft;
  const lastBackup = Number(localStorage.getItem('ea_last_backup'));
  const [draftId,timerId] = backupVersions(draft,timer);
  let saved = [null,null];
  try {
    const parsed = JSON.parse(localStorage.getItem(backupVersionsKey));
    if (Array.isArray(parsed)) saved = parsed;
  } catch {}
  const draftChanged = !byId('entryDialog') && draftId !== saved[0];

  byId('backupStatus').textContent = lastBackup > 0
    ? 'Backup terakhir · ' + new Date(lastBackup).toLocaleString('id-ID',{dateStyle:'medium',timeStyle:'short'})
    : 'Belum pernah backup';
  syncNotices({backupReminder:noticeDirty || draftChanged || timerId !== saved[1],draftNoticeAction:pendingDraft});
}
function askPassword(create) {
  return new Promise(resolve=>{
    const dialog = document.createElement('dialog');
    dialog.innerHTML = `<form method="dialog">
      <h3>${create ? 'Enkripsi backup' : 'Buka backup'}</h3>
      <p>${create ? 'Simpan kata sandi ini. Jika hilang, backup tidak dapat dipulihkan.' : 'Masukkan kata sandi file JSON.'}</p>
      <label>Kata sandi<input class="form-control" required minlength="10" type="password" autocomplete="off"></label>
      ${create ? '<label>Ulangi kata sandi<input class="form-control" type="password" required autocomplete="off"></label>' : ''}
      <div class="form-actions"><button class="btn" value="cancel" formnovalidate>Batal</button>
      <button class="btn btn-primary" value="ok">Lanjut</button></div></form>`;
    const [first,second] = dialog.querySelectorAll('input');
    if (second) dialog.oninput = () => second.setCustomValidity(first.value === second.value ? '' : 'Kata sandi belum sama.');
    dialog.onclose = () => {
      const result = dialog.returnValue === 'ok' ? first.value : null;
      dialog.remove();
      resolve(result);
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}
async function backupKey(password,salt) {
  const material = await crypto.subtle.importKey('raw',new TextEncoder().encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:600000},material,
    {name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
function toBase64(bytes) {
  let binary = '';
  for (let i=0;i<bytes.length;i+=8192) binary += String.fromCharCode(...bytes.subarray(i,i+8192));
  return btoa(binary);
}
const fromBase64 = value => Uint8Array.from(atob(value),c=>c.charCodeAt(0));
async function sealBackup(data,password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await backupKey(password,salt);
  const bytes = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(JSON.stringify(data)));
  return {encrypted:'lemboor-v1',salt:toBase64(salt),iv:toBase64(iv),data:toBase64(new Uint8Array(bytes))};
}
async function openBackup(file,password) {
  if (file.encrypted !== 'lemboor-v1') throw new Error('Unsupported backup');
  const key = await backupKey(password,fromBase64(file.salt));
  const plain = await crypto.subtle.decrypt({name:'AES-GCM',iv:fromBase64(file.iv)},key,fromBase64(file.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
// Standard downloads have no browser callback confirming the file was saved.
function confirmDownload(filename) {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.id = 'downloadCheck';
    dialog.innerHTML = `<form method="dialog">
      <h3>File backup sudah tersimpan?</h3>
      <p>Periksa folder unduhan untuk memastikan <strong>${esc(filename)}</strong> sudah ada. Jika unduhan dibatalkan atau gagal, pilih Belum.</p>
      <div class="form-actions">
        <button class="btn" value="cancel" autofocus>Belum</button>
        <button class="btn btn-primary" value="saved">Sudah tersimpan</button>
      </div></form>`;
    dialog.onclose = () => {
      dialog.remove();
      resolve(dialog.returnValue === 'saved');
    };
    document.body.append(dialog);
    dialog.showModal();
  });
}

async function saveBackupFile(handle,filename,blob) {
  if (handle) {
    const stream = await handle.createWritable();
    try {
      await stream.write(blob);
      await stream.close();
      return true;
    } catch (error) {
      try { await stream.abort(); } catch {}
      throw error;
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  return confirmDownload(filename);
}

let exportingBackup = false;
async function exportJson() {
  if (exportingBackup) return;
  const encrypted = byId('encryptBackup').checked;
  const filename = 'lemboor-' + getLocalDateKey() + (encrypted ? '-terenkripsi' : '') + '.json';
  exportingBackup = true;
  let saved = false;
  try {
    const password = encrypted ? await askPassword(true) : null;
    if (encrypted && !password) return;
    // Request the picker while the initiating click is still active.
    let handle;
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        handle = await window.showSaveFilePicker({
          suggestedName:filename,
          types:[{description:'Backup Lemboor',accept:{'application/json':['.json']}}]
        });
      } catch (error) {
        if (error.name === 'AbortError') return;
        if (!['SecurityError','NotSupportedError'].includes(error.name)) throw error;
      }
    }
    const {revision,overtime,settings} = await latestData();
    const now = Date.now();
    const backup = {
      version:3,exportedAt:new Date(now).toISOString(),overtime,settings:{...DEFAULT_SETTINGS,...settings},
      draft:readDraft(),timer:readTimer(),preferences:{theme:document.documentElement.dataset.theme || 'light',hidePay:isPayHidden(),lastBackup:now}
    };
    const result = encrypted ? await sealBackup(backup,password) : backup;
    saved = await saveBackupFile(handle,filename,new Blob([JSON.stringify(result)],{type:'application/json'}));
    if (!saved) return;
    if (JSON.stringify(backup.draft) !== JSON.stringify(readDraft()) ||
        JSON.stringify(backup.timer) !== JSON.stringify(readTimer()) || !await markExported(revision)) {
      return toast('File tersimpan, tetapi data sudah berubah. Buat backup lagi untuk menyertakan perubahan terbaru.', 'warning');
    }
    localStorage.setItem(backupVersionsKey,JSON.stringify(backupVersions(backup.draft,backup.timer)));
    localStorage.setItem('ea_last_backup',String(Date.now()));
    localStorage.removeItem('draft_changed');
    refreshReminder();
    if (currentView === 'import') views.import(byId('view-import'));
    toast('Backup berhasil disimpan.', 'success');
  } catch {
    toast(saved ? 'File tersimpan, tetapi status backup gagal diperbarui.' : 'Backup gagal. Periksa izin dan ruang penyimpanan.', 'error');
  } finally {
    exportingBackup = false;
  }
}

function mergePlan(incoming) {
  const combined = getOvertime();
  const ids = new Set(combined.map(o=>o.id));
  const days = new Map();
  function index(o) {
    if (!days.has(o.date)) days.set(o.date,[]);
    days.get(o.date).push(o);
  }
  combined.forEach(index);
  let skipped = 0;
  for (const o of incoming) {
    const date = new Date(+o.date.slice(0,4),+o.date.slice(4,6)-1,+o.date.slice(6));
    const conflict = [-1,0,1].some(n=>{
      const d = new Date(date);
      d.setDate(d.getDate()+n);
      return days.get(getLocalDateKey(d))?.some(x=>overlapsEntry(o.date,o.startTime,o.endTime,x));
    });
    if (ids.has(o.id) || conflict) { skipped++; continue; }
    combined.push(o);
    ids.add(o.id);
    index(o);
  }
  return {combined,skipped};
}
function previewBackup(rows,plan,backup,conflict) {
  return new Promise(resolve=>{
    const dialog = document.createElement('dialog');
    const dates = rows.map(o=>o.date).sort();
    dialog.innerHTML = `<form method="dialog">
      <h3>Pratinjau backup</h3>
      <p>${rows.length} catatan · ${hoursText(rows.reduce((n,o)=>n+o.totalHours,0))}</p>
      <p>${rows.length ? formatDateDisplay(dates[0])+' – '+formatDateDisplay(dates.at(-1)) : 'File tanpa catatan'}</p>
      <p>${backup.settings ? 'Termasuk pengaturan' : 'Tanpa pengaturan'}${backup.draft ? ', draf' : ''}${backup.timer ? ', timer' : ''}</p>
      <details><summary>Lihat contoh</summary>${rows.slice(0,5).map(o=>`<p>${formatDateDisplay(o.date)} · ${o.startTime}–${o.endTime} · ${esc(o.activity)}</p>`).join('')}</details>
      <p>Gabung menambah ${rows.length-plan.skipped} catatan. ${plan.skipped} duplikat atau bentrok dilewati. Pengaturan lokal tetap.</p>
      <p>${conflict ? 'Waktu antarcatatan di file bertabrakan. Pilih Gabung atau perbaiki file sebelum mengganti semua.' : 'Ganti menimpa ' + snapshot.overtime.length + ' catatan lokal dan memulihkan pengaturan, draf serta timer yang ada di file.'}</p>
      <div class="form-actions"><button class="btn" value="cancel">Batal</button>
      <button class="btn btn-primary" value="merge">Gabung</button>
      <button class="btn btn-danger" value="replace" ${conflict ? 'disabled' : ''}>Ganti semua</button></div></form>`;
    dialog.onclose = () => { dialog.remove(); resolve(dialog.returnValue); };
    document.body.append(dialog);
    dialog.showModal();
  });
}
async function importJson(event) {
  const input = event.target;
  const file = input.files[0];
  if (!file) return;
  try {
    let backup = JSON.parse(await file.text());
    if (backup?.encrypted) {
      const password = await askPassword(false);
      if (!password) return;
      try { backup = await openBackup(backup,password); }
      catch { return toast('Kata sandi salah atau file rusak.', 'error'); }
    }
    const rows = validateBackup(backup,{allowOverlaps:true});
    const conflict = hasConflicts(rows);
    const plan = mergePlan(rows);
    const action = await previewBackup(rows,plan,backup,conflict);
    if (action === 'merge') {
      if (plan.skipped === rows.length) return toast('Tidak ada catatan baru.');
      await saveOvertime(plan.combined);
    } else if (action === 'replace' && !conflict) {
      if (!await customConfirm('Timpa semua catatan lokal dengan isi file ini?')) return;
      await commitData({overtime:rows, settings:backup.settings || getSettings()});
      if ('draft' in backup) sessionStorage.removeItem(tabDraftKey);
      for (const [field,key] of [['draft','ea_draft'],['timer','lemboor_timer']]) {
        if (field in backup) {
          if (backup[field]) localStorage.setItem(key,JSON.stringify(backup[field]));
          else localStorage.removeItem(key);
        }
      }
      const prefs = backup.preferences || {};
      if (['dark','light'].includes(prefs.theme)) {
        localStorage.setItem('lemboor_theme',prefs.theme);
        document.documentElement.dataset.theme = prefs.theme;
        syncThemeUI();
      }
      if (typeof prefs.hidePay === 'boolean') localStorage.setItem('lemboor_hide_pay',prefs.hidePay ? '1' : '0');
      if (Number(prefs.lastBackup)>0) localStorage.setItem('ea_last_backup',String(Number(prefs.lastBackup)));
    } else return;
    refreshReminder();
    navigateTo('ringkasan');
    toast('Data berhasil dipulihkan','success');
  } catch (error) { toast(error instanceof RangeError ? error.message : 'File JSON tidak valid','error'); }
  finally { input.value = ''; }
}
