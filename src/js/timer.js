function formPause() { return Number(byId('overtimeForm')?.dataset.pause) || 0; }
function netHours(start,end,pause=0) {
  return Math.max(0, Math.round(calcDurationHours(start,end)*60) - pause)/60;
}
function setPause(minutes) {
  byId('overtimeForm').dataset.pause = String(minutes);
  const badge = byId('pauseNote');
  if (badge) badge.textContent = minutes ? 'Jeda timer ' + minutes + ' menit · hapus jeda' : '';
  if (badge) badge.hidden = !minutes;
}
function enhanceForm() {
  const names = [...new Set(getOvertime().map(o=>o.activity).filter(Boolean))];
  byId('overtimeForm').insertAdjacentHTML('afterbegin',`
    <datalist id="activities">${names.map(name=>`<option value="${esc(name)}"></option>`).join('')}</datalist>
    <div class="presets">
      ${['19','21','23'].map(h=>`<button type="button" class="btn btn-sm" data-end="${h}">17:00–${h}:00</button>`).join('')}
      <button type="button" class="btn btn-sm" id="pauseNote" hidden></button>
    </div>`);
  setPause(formPause());
  byId('overtimeForm').querySelectorAll('[data-end], #pauseNote').forEach(btn=>{
    btn.onclick = () => {
      if (btn.dataset.end) {
        setTime24('start','17:00');
        setTime24('end',btn.dataset.end+':00');
      }
      setPause(0);
      updateTotalHours();
      saveDraft();
    };
  });
}
function fillEntry(date,start,end,activity,pause) {
  openEntry('resume');
  if (!byId('overtimeForm')) return false;
  byId('date').value = date;
  byId('activity').value = activity || '';
  setTime24('start',start);
  setTime24('end',end);
  setPause(pause || 0);
  syncCategoryFromDate(true);
  updateTotalHours();
  saveDraft();
  return true;
}
async function duplicateEntry(id) {
  const o = getOvertime().find(x=>x.id === id);
  if (!o || (readDraft() && !await customConfirm('Ganti draf dengan salinan catatan ini?'))) return;
  const date = new Date();
  if (getLocalDateKey(date) === o.date) date.setDate(date.getDate()+1);
  if (fillEntry(getLocalDateISO(date),o.startTime,o.endTime,o.activity,o.pauseMinutes)) {
    byId('date').focus();
    toast('Salinan siap. Periksa tanggal sebelum menyimpan.');
  }
}

const clockTime = ms => new Date(ms).toTimeString().slice(0,5);
function readTimer() {
  try { return JSON.parse(localStorage.getItem('lemboor_timer')); } catch { return null; }
}
function writeTimer(timer) {
  if (!timer) setTimerOpen(false);
  if (timer) localStorage.setItem('lemboor_timer',JSON.stringify({...timer,backupId:genId()}));
  else localStorage.removeItem('lemboor_timer');
  refreshReminder();
  updateTimer();
}
function activeMs(t) { return Math.max(0,(t.pausedAt || Date.now())-t.start-t.pauses); }
function timerTimes(timer,end) {
  const wall = end-timer.start;
  const minutes = Math.round((wall-timer.pauses)/60000);
  const span = Math.round(wall/60000);
  if (minutes < 1 || span >= 1440) return null;
  // Anchor the start to its displayed minute; derive the end instead of truncating both.
  const startTime = clockTime(timer.start);
  const finish = (timeToMinutes(startTime)+span)%1440;
  const endTime = [Math.floor(finish/60),finish%60].map(n=>String(n).padStart(2,'0')).join(':');
  return {startTime,endTime,pause:span-minutes};
}
async function timerAction(action) {
  const timer = readTimer();
  if (!timer) {
    if (action === 'start') writeTimer({start:Date.now(),pauses:0,pausedAt:0});
    return;
  }
  if (action === 'cancel') {
    if (await customConfirm('Buang sesi timer ini?')) writeTimer(null);
  } else if (action === 'pause') {
    if (timer.pausedAt) {
      timer.pauses += Date.now()-timer.pausedAt;
      timer.pausedAt = 0;
    } else timer.pausedAt = Date.now();
    writeTimer(timer);
  } else if (action === 'finish') {
    const end = timer.pausedAt || Date.now();
    const times = timerTimes(timer,end);
    if (!times) return toast(end-timer.start >= 86370000
      ? 'Sesi yang dibulatkan menjadi 24 jam perlu dicatat dalam beberapa bagian.'
      : 'Durasi belum mencapai satu menit setelah pembulatan.', 'warning');
    const {startTime,endTime,pause} = times;
    if (readDraft() && !await customConfirm('Ganti waktu draf dengan hasil timer? Kegiatan tetap disimpan.')) return;
    if (fillEntry(getLocalDateISO(new Date(timer.start)),startTime,endTime,readDraft()?.activity,pause)) {
      writeTimer(null);
      toast('Waktu masuk ke draf. Periksa lalu simpan lembur.');
    }
  }
}
function setTimerOpen(open) {
  byId('timerPanel').hidden = !open;
  byId('timerToggle').setAttribute('aria-expanded', String(open));
}
byId('timerToggle').onclick = () => setTimerOpen(byId('timerPanel').hidden);
byId('timerMinimize').onclick = () => {
  setTimerOpen(false);
  byId('timerToggle').focus();
};
document.addEventListener('click', event => {
  if (!event.target.closest('#timerWidget, .modal-overlay') && !byId('timerPanel').hidden) setTimerOpen(false);
}, true);

function updateTimer() {
  const panel = byId('timerWidget');
  const t = readTimer();
  panel.hidden = false;
  const mode = !t ? 'idle' : t.pausedAt ? 'paused' : 'running';
  if (panel.hidden) setTimerOpen(false);
  if (panel.dataset.mode !== mode || panel.dataset.start !== String(t?.start)) {
    panel.dataset.start = String(t?.start);
    if (!t) byId('timerLabel').textContent = 'Timer';
    byId('timerToggle').setAttribute('aria-label', mode === 'idle' ? 'Timer lembur' : mode === 'paused' ? 'Timer dijeda' : 'Timer berjalan');
    panel.dataset.mode = mode;
    byId('timerBody').innerHTML = !t ? `<strong id="elapsed">00:00:00</strong><p>Waktu tetap berjalan saat aplikasi ditutup.</p><button class="btn btn-primary" onclick="timerAction('start')">Mulai timer lembur</button>` : `
      <div><small>${t.pausedAt ? 'Dijeda' : 'Sedang lembur'} · Mulai ${clockTime(t.start)}</small>
        <strong id="elapsed"></strong><span id="timerPay"></span></div>
      <div class="presets">
        <button class="btn btn-sm" onclick="timerAction('pause')">${t.pausedAt ? 'Lanjut' : 'Jeda'}</button>
        <button class="btn btn-primary btn-sm" onclick="timerAction('finish')">Selesai</button>
        <button class="btn btn-danger-ghost btn-sm" onclick="timerAction('cancel')">Buang</button>
      </div>`;
  }
  if (!t) return;
  const sec = Math.floor(activeMs(t)/1000);
  byId('elapsed').textContent = [Math.floor(sec/3600), Math.floor(sec/60)%60,sec%60].map(n=>String(n).padStart(2,'0')).join(':');
  byId('timerLabel').textContent = byId('elapsed').textContent;
  const date = getLocalDateISO(new Date(t.start));
  const times = timerTimes(t,t.pausedAt || Date.now());
  const hours = times ? netHours(times.startTime,times.endTime,times.pause) : 0;
  const settings = getSettings();
  const salary = salaryAt(date,settings);
  const rate = Number(settings.defaultRate) || 0;
  byId('timerPay').textContent = (t.pausedAt || Date.now()) - t.start >= 86370000
    ? 'Pisahkan sesi menjadi beberapa catatan'
    : !salary && !rate ? 'Atur gaji pokok untuk melihat estimasi'
    : 'Estimasi ' + money(computeEntryPay(hours,detectCategoryFromISO(date),salary,rate));
}
