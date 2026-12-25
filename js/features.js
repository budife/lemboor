let formDirty = false;
function canLeave() {
  return !formDirty || confirm(byId('entryDialog')
    ? 'Lembur belum disimpan. Tinggalkan formulir dan simpan sebagai draf?'
    : 'Perubahan belum disimpan. Tinggalkan tanpa menyimpan?');
}
window.addEventListener('beforeunload', e => {
  if (formDirty) { e.preventDefault(); e.returnValue = true; }
});
// Keep an independent working copy per tab. Only replace the shared recovery
// copy when it still matches what this form read or last wrote.
const tabDraftKey = 'lemboor_tab_draft';
let draftBaseline = null;
function draftText() {
  return sessionStorage.getItem(tabDraftKey) ?? localStorage.getItem('ea_draft');
}
function readDraft() {
  try { return JSON.parse(draftText()); } catch { return null; }
}
function storeDraft(draft) {
  const text = JSON.stringify(draft);
  const shared = localStorage.getItem('ea_draft');
  if (shared === null || shared === draftBaseline) {
    localStorage.setItem('ea_draft',text);
    draftBaseline = text;
  } else if (!byId('draftNotice')) {
    const notice = document.createElement('p');
    notice.id = 'draftNotice';
    notice.setAttribute('role','status');
    notice.textContent = 'Draf lain tersimpan di tab berbeda. Draf ini hanya disimpan di tab ini.';
    byId('overtimeForm').prepend(notice);
  }
  sessionStorage.setItem(tabDraftKey,text);
  if (!localStorage.getItem('draft_changed')) localStorage.setItem('draft_changed','editing');
}
function discardDraft() {
  sessionStorage.removeItem(tabDraftKey);
  if (draftBaseline === localStorage.getItem('ea_draft')) localStorage.removeItem('ea_draft');
  draftBaseline = null;
  byId('draftNotice')?.remove();
}
window.addEventListener('storage',event=>{
  if (event.key === 'lemboor_reset' || event.key === null) sessionStorage.removeItem(tabDraftKey);
});
function money(n) {
  return isPayHidden() ? 'Rp ••••••' : 'Rp ' + Math.round(n).toLocaleString('id-ID');
}
const hoursText = n => n.toLocaleString('id-ID',{maximumFractionDigits:2}) + ' jam';
function renderInsights(year,month,entries,settings,hours,pay) {
  const totals = Array.from({length:12},()=>({hours:0,pay:0}));
  const prev = getLocalDateKey(new Date(year,month-1,1)).slice(0,6);
  let previous = 0;
  for (const item of entries) {
    if (item.date.startsWith(prev)) previous += item.totalHours;
    if (!item.date.startsWith(String(year))) continue;
    const row = totals[Number(item.date.slice(4,6))-1];
    row.hours += item.totalHours;
    row.pay += getEffectivePay(item,settings);
  }
  const delta = previous ? ((hours/previous-1)*100).toLocaleString('id-ID',{maximumFractionDigits:1,signDisplay:'exceptZero'}) + '%'
    : previous === hours ? '0 jam' : '+' + hoursText(hours);
  const target = settings.target || 0;
  const cash = settings.targetUnit === 'pay';
  const progress = cash ? pay : hours;
  const format = cash ? money : hoursText;
  const max = Math.max(...totals.map(x=>x.hours),1);
  byId('insights').innerHTML = `
    <div class="card goals">
      <div class="spread"><strong>${delta} dari ${formatMonthLabel(prev)}</strong>
      <button class="btn btn-sm" onclick="navigateTo('settings')">${target ? 'Ubah' : 'Atur'} target</button></div>
      ${target ? cash && isPayHidden() ? '<p>Target nominal disembunyikan</p>' :
        `<div class="spread"><span>${format(progress)} dari ${format(target)}</span><strong>${Math.floor(progress/target*100)}%</strong></div>
        <progress aria-label="Target bulanan" max="${target}" value="${Math.min(progress,target)}"></progress>` : ''}
    </div>
    <details class="card annual"><summary>Rekap ${year} · ${hoursText(totals.reduce((a,b)=>a+b.hours,0))} · ${money(totals.reduce((a,b)=>a+b.pay,0))}</summary>
      <div class="spread"><button class="btn btn-sm" onclick="changeYear(-1)">← ${year-1}</button><button class="btn btn-sm" onclick="changeYear(1)">${year+1} →</button></div>
      ${totals.map((row,i)=>`<div class="trend"><strong>${MONTH_SHORT_ID[i]}</strong><progress aria-label="${MONTH_NAMES_ID[i]}" max="${max}" value="${row.hours}"></progress><span>${hoursText(row.hours)}</span><span>${money(row.pay)}</span></div>`).join('')}
    </details>`;
}
function changeYear(offset) {
  shiftDashboardMonth(offset*12);
  document.querySelector('.annual').open = true;
}

function settingsExtras() {
  const s = getSettings();
  const container = byId('view-settings');
  container.querySelector('.form-actions').insertAdjacentHTML('beforebegin',`
    <section class="extra">
      <label>Berlaku mulai <input id="salaryMonth" type="month" class="form-control" value="${monthNow()}" required></label>
      <p class="form-hint">Gaji baru berlaku untuk catatan baru sejak bulan ini. Catatan yang sudah disimpan tetap memakai gaji asal.</p>
      <details><summary>Riwayat gaji pokok</summary><div id="salaryList"></div></details>
      <div class="pair">
        <label>Target setiap bulan<select class="form-control" id="targetUnit"><option value="hours">Jam</option><option value="pay">Nominal (Rp)</option></select></label>
        <label>Target (0 untuk nonaktif)<input class="form-control" id="targetAmount" inputmode="decimal" value="${Number(s.target)||0}"></label>
      </div>
      <label class="choice"><input type="checkbox" id="maskOnOpen" ${s.maskOnOpen !== false ? 'checked' : ''}> Sembunyikan nominal setiap membuka aplikasi</label>
    </section>`);
  byId('targetUnit').value = s.targetUnit || 'hours';
  byId('targetUnit').onchange = () => { byId('targetAmount').value = '0'; renderSalaries(); };
  byId('baseSalary').addEventListener('input', e => e.target.dataset.edited = 'yes');
  byId('salaryMonth').onchange = e => {
    if (byId('baseSalary').dataset.edited) return;
    byId('baseSalary').value = formatThousandsID(salaryAt(e.target.value));
    updateFormulaPreview();
  };
  container.querySelector('.card').oninput = () => formDirty = true;
  container.querySelector('.card-danger').insertAdjacentHTML('afterbegin',`
    <details><summary>Hapus berdasarkan periode</summary>
      <div class="pair"><select class="form-control" aria-label="Jenis periode" id="periodKind"><option value="6">Bulan</option><option value="4">Tahun</option></select>
      <select class="form-control" aria-label="Periode" id="removePeriod"></select></div>
      <button class="btn btn-danger" onclick="removePeriodData()">Hapus periode terpilih</button>
    </details>`);
  byId('periodKind').onchange = refreshPeriods;
  refreshPeriods();
  renderSalaries();
}
function refreshPeriods() {
  const size = Number(byId('periodKind').value);
  const periods = [...new Set(getOvertime().map(o=>o.date.slice(0,size)))].sort().reverse();
  byId('removePeriod').innerHTML = periods.map(key=>`<option value="${key}">${size === 6 ? formatMonthLabel(key) : key}</option>`).join('') || '<option value="">Belum ada catatan</option>';
}
function renderSalaries() {
  if (!byId('salaryList')) return;
  const s = getSettings();
  const rows = (s.salaries || []).slice().sort((a,b)=>b.month.localeCompare(a.month));
  byId('salaryList').innerHTML = rows.map(r=>`<p>${formatMonthLabel(r.month)} · ${money(r.amount)}</p>`).join('')
    + (s.baseSalary ? `<p>Gaji awal · ${money(s.baseSalary)}</p>` : '') || '<p>Belum ada riwayat.</p>';
  byId('targetAmount').type = isPayHidden() && byId('targetUnit').value === 'pay' ? 'password' : 'text';
}
function collectSettings(s) {
  const month = compactDate(byId('salaryMonth').value);
  const target = Number(byId('targetAmount').value.replace(',','.'));
  const amount = parseCurrencyID(byId('baseSalary').value);
  if (!/^\d{6}$/.test(month) || !Number.isFinite(target) || target < 0 || !Number.isSafeInteger(amount)) {
    toast('Periksa bulan, gaji, dan target.', 'error'); return false;
  }
  if (amount !== salaryAt(month,s)) {
    s.salaries = [...(s.salaries || []).filter(r=>r.month !== month), {month,amount}];
  }
  Object.assign(s,{target,targetUnit:byId('targetUnit').value,maskOnOpen:byId('maskOnOpen').checked});
  return true;
}

async function removePeriodData() {
  const key = byId('removePeriod').value;
  if (!key) return;
  const all = getOvertime();
  const removed = all.filter(o=>o.date.startsWith(key));
  if (!await customConfirm(`Hapus ${removed.length} catatan untuk ${byId('removePeriod').selectedOptions[0].text}?`)) return;
  await saveOvertime(all.filter(o=>!o.date.startsWith(key)));
  refreshPeriods();
  offerUndo(removed);
}
function offerUndo(removed) {
  const revision = snapshot.revision;
  toast(removed.length + ' catatan dihapus', 'success', {label:'Urungkan',fn:async () => {
    if (snapshot.revision !== revision) return toast('Data sudah berubah. Urungkan dibatalkan.', 'warning');
    await saveOvertime(getOvertime().concat(removed));
    if (currentView === 'settings') refreshPeriods();
    else if (currentView === 'kalender') refreshCalendarEntries();
    else if (currentView === 'riwayat') renderRiwayat();
    else if (!formDirty) navigateTo(currentView,true);
    toast('Catatan dikembalikan','success');
  }});
}
