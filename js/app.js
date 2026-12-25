// Lemboor — Shared App Logic
// Data stored in localStorage

const STORAGE_KEYS = {
  overtime: 'ea_overtime',
  settings: 'ea_settings'
};

// Default settings
const DEFAULT_SETTINGS = {
  managerName: '',
  userName: '',
  baseSalary: 0,
  defaultRate: 0,
  workHours: 8
};

// --- Custom confirm modal (reliable on mobile) ---
function customConfirm(msg) {
  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML =
      '<div class="modal">' +
      '<p style="margin-bottom:16px;">' + esc(msg) + '</p>' +
      '<div style="display:flex;gap:8px;justify-content:flex-end;">' +
      '<button class="btn btn-outline" id="cc-cancel">Batal</button>' +
      '<button class="btn btn-primary" id="cc-ok">OK</button>' +
      '</div></div>';
    document.body.appendChild(overlay);
    const cleanup = (val) => { overlay.remove(); resolve(val); };
    overlay.querySelector('#cc-ok').onclick = () => cleanup(true);
    overlay.querySelector('#cc-cancel').onclick = () => cleanup(false);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cleanup(false); });
    overlay.querySelector('#cc-ok').focus();
  });
}

// --- HTML / XML escape ---
function esc(s) {
  if (s == null) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

function xmlEsc(s) {
  if (s == null) return '';
  return String(s)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// --- Storage helpers ---
function loadData(key) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function saveData(key, data) {
  localStorage.setItem(key, JSON.stringify(data));
}

function getOvertime() { return loadData(STORAGE_KEYS.overtime); }
function saveOvertime(data) { saveData(STORAGE_KEYS.overtime, Array.isArray(data) ? data : []); }

function getSettings() {
  try {
    return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings)) };
  } catch (e) {
    return { ...DEFAULT_SETTINGS };
  }
}

function persistSettings(data) {
  localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(data));
}

// --- ID generator ---
function genId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// --- Date helpers ---
const MONTH_NAMES_ID = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const MONTH_SHORT_ID = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

function getLocalDateISO(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getLocalDateKey(dateObj = new Date()) {
  return getLocalDateISO(dateObj).replace(/-/g, '');
}

function formatDateYYYYMMDD(dateStr) {
  if (!dateStr) return '';
  const s = String(dateStr).trim();
  if (/^\d{8}$/.test(s)) return s;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s.replace(/-/g, '');
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(s)) {
    const [d, m, y] = s.split('/');
    return y + m + d;
  }
  return s;
}

function formatDateDisplay(yyyymmdd) {
  if (!yyyymmdd || String(yyyymmdd).length !== 8) return esc(yyyymmdd);
  const s = String(yyyymmdd);
  const y = s.slice(0, 4), m = s.slice(4, 6), d = s.slice(6, 8);
  const monthIdx = parseInt(m, 10) - 1;
  return `${d} ${MONTH_SHORT_ID[monthIdx] || m} ${y}`;
}

function formatMonthYear(yyyymmdd) {
  if (!yyyymmdd || String(yyyymmdd).length < 6) return '-';
  const s = String(yyyymmdd);
  const y = s.slice(0, 4), m = parseInt(s.slice(4, 6), 10) - 1;
  return `${MONTH_NAMES_ID[m] || s.slice(4, 6)} ${y}`;
}

// --- Time helpers (24-hour HH:MM) ---
function normalizeTime24(timeStr) {
  if (!timeStr) return '';
  const s = String(timeStr).trim();
  const m = s.match(/^(\d{1,2}):(\d{1,2})/);
  if (!m) return s;
  const h = Math.min(23, Math.max(0, parseInt(m[1], 10)));
  const min = Math.min(59, Math.max(0, parseInt(m[2], 10)));
  return String(h).padStart(2, '0') + ':' + String(min).padStart(2, '0');
}

function timeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string' || !timeStr.includes(':')) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function calcDurationHours(start, end) {
  const startMin = timeToMinutes(start);
  const endMin = timeToMinutes(end);
  let diff = endMin - startMin;
  if (diff < 0) diff += 24 * 60;
  return diff / 60;
}

function isTimeOverlapping(startA, endA, startB, endB) {
  const toRange = (s, e) => {
    const sMin = timeToMinutes(s);
    let eMin = timeToMinutes(e);
    if (eMin <= sMin) eMin += 24 * 60;
    return [sMin, eMin];
  };
  const [a1, a2] = toRange(startA, endA);
  const [b1, b2] = toRange(startB, endB);
  return a1 < b2 && a2 > b1;
}

// --- Pay calculation (Indonesian overtime formula, PP 35/2021) ---
function calcOvertimePay(totalHours, category, baseSalary) {
  if (!baseSalary || totalHours <= 0) return 0;
  const hourlyRate = baseSalary / 173;
  let pay = 0;

  if (category === 'weekday') {
    if (totalHours >= 1) {
      pay += 1.5 * hourlyRate;
      if (totalHours > 1) pay += (totalHours - 1) * 2 * hourlyRate;
    } else {
      pay += totalHours * 1.5 * hourlyRate;
    }
  } else {
    // weekend or holiday (6-day standard: 1-7 = 2x, 8 = 3x, 9+ = 4x)
    const hours = Math.min(totalHours, 7);
    pay += hours * 2 * hourlyRate;
    if (totalHours > 7) pay += Math.min(totalHours - 7, 1) * 3 * hourlyRate;
    if (totalHours > 8) pay += (totalHours - 8) * 4 * hourlyRate;
  }
  return Math.round(pay);
}

// --- Normalize entry (for imports & defensive reads) ---
function normalizeEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const date = formatDateYYYYMMDD(raw.date || raw['Tanggal'] || '');
  const startTime = normalizeTime24(raw.startTime || raw['Dari Jam'] || raw['Jam Mulai'] || '');
  const endTime = normalizeTime24(raw.endTime || raw['Sampai Jam'] || raw['Jam Selesai'] || '');
  const validCat = ['weekday', 'weekend', 'holiday'];
  const rawCat = String(raw.category || raw['Kategori'] || 'weekday').trim().toLowerCase();
  const catMap = { 'hari kerja': 'weekday', 'akhir pekan': 'weekend', 'libur': 'holiday' };
  const category = validCat.includes(rawCat) ? rawCat : (catMap[rawCat] || 'weekday');
  const parsedHours = parseFloat(raw.totalHours ?? raw['Total Jam']);
  const totalHours = Number.isFinite(parsedHours) && parsedHours > 0
    ? parsedHours
    : (startTime && endTime ? calcDurationHours(startTime, endTime) : 0);
  const rate = parseFloat(raw.rate ?? raw['Rate']) || 0;
  const baseSalary = parseFloat(raw.baseSalary ?? raw['Gaji Pokok']) || Number(getSettings().baseSalary) || 0;
  const rawPay = parseFloat(raw.pay ?? raw['Uang Lembur'] ?? raw['Uang Lemboor']);
  const pay = Number.isFinite(rawPay) ? rawPay : (baseSalary > 0 ? calcOvertimePay(totalHours, category, baseSalary) : Math.round(totalHours * rate));
  if (!date || !startTime || !endTime) return null;
  return {
    id: raw.id ? String(raw.id) : genId(),
    date,
    category,
    startTime,
    endTime,
    activity: String(raw.activity || raw['Kegiatan'] || raw['Aktivitas'] || '').trim(),
    rate,
    baseSalary,
    totalHours,
    pay
  };
}

// --- Toast ---
function toast(msg, type = 'info', action = null) {
  const el = document.createElement('div');
  el.className = 'toast ' + type;
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  const text = document.createElement('span');
  text.textContent = msg;
  el.appendChild(text);
  const timer = setTimeout(() => el.remove(), 5000);
  if (action) {
    const btn = document.createElement('button');
    btn.textContent = action.label;
    btn.style.cssText = 'background:rgba(255,255,255,0.2);border:1px solid rgba(255,255,255,0.4);color:inherit;padding:4px 10px;border-radius:4px;cursor:pointer;font-size:13px;';
    btn.onclick = () => { action.fn(); clearTimeout(timer); el.remove(); };
    el.appendChild(btn);
  }
  document.body.appendChild(el);
  return el;
}

// --- Pure JS Styled XLSX Builder (Zero dependencies, works offline) ---
const CRC32_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = CRC32_TABLE[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function buildZipStore(files) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  files.forEach(file => {
    const nameBytes = enc.encode(file.name);
    const dataBytes = enc.encode(file.content);
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, 0, true); // store (no compression)
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x5421, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);

    localParts.push(local, dataBytes);
    centralParts.push(central);
    offset += local.length + dataBytes.length;
  });

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalLen = offset + centralSize + eocd.length;
  const out = new Uint8Array(totalLen);
  let pos = 0;
  for (const p of localParts) { out.set(p, pos); pos += p.length; }
  for (const p of centralParts) { out.set(p, pos); pos += p.length; }
  out.set(eocd, pos);
  return out;
}

function buildStyledXlsxBytes(overtimeList, userName = '') {
  const catLabel = { weekday: 'Hari Kerja', weekend: 'Akhir Pekan', holiday: 'Libur' };
  const sorted = overtimeList.slice().sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
  const todayLabel = formatDateDisplay(getLocalDateKey());
  const subtitle = userName
    ? `Nama: ${userName}   |   Diekspor: ${todayLabel}   |   Total Catatan: ${sorted.length}`
    : `Diekspor: ${todayLabel}   |   Total Catatan: ${sorted.length}`;

  const inlineStr = (ref, val, style) =>
    `<c r="${ref}" t="inlineStr" s="${style}"><is><t xml:space="preserve">${xmlEsc(val)}</t></is></c>`;
  const numCell = (ref, val, style) =>
    `<c r="${ref}" s="${style}"><v>${val}</v></c>`;

  let rowsXml = '';
  // Row 1: Title banner
  rowsXml += `<row r="1" ht="30" customHeight="1">${inlineStr('A1', 'REKAP LEMBUR', 1)}</row>`;
  // Row 2: Subtitle
  rowsXml += `<row r="2" ht="20" customHeight="1">${inlineStr('A2', subtitle, 2)}</row>`;
  // Row 3: Spacer
  rowsXml += `<row r="3" ht="8" customHeight="1"/>`;
  // Row 4: Table headers (NO uang lembur!)
  const headers = ['No', 'Bulan', 'Tanggal', 'Kategori', 'Dari Jam', 'Sampai Jam', 'Total Jam', 'Kegiatan'];
  const cols = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  rowsXml += `<row r="4" ht="26" customHeight="1">`;
  headers.forEach((h, i) => { rowsXml += inlineStr(`${cols[i]}4`, h, 3); });
  rowsXml += `</row>`;

  // Data rows (starting at row 5)
  const firstDataRow = 5;
  sorted.forEach((o, idx) => {
    const r = firstDataRow + idx;
    const isAlt = idx % 2 === 1;
    const sCenter = isAlt ? 6 : 4;
    const sLeft = isAlt ? 7 : 5;
    const sNum = isAlt ? 9 : 8;
    const hrs = Number(o.totalHours) || 0;
    rowsXml += `<row r="${r}" ht="22" customHeight="1">`;
    rowsXml += numCell(`A${r}`, idx + 1, sCenter);
    rowsXml += inlineStr(`B${r}`, formatMonthYear(o.date), sLeft);
    rowsXml += inlineStr(`C${r}`, formatDateDisplay(o.date), sCenter);
    rowsXml += inlineStr(`D${r}`, catLabel[o.category] || o.category || 'Hari Kerja', sCenter);
    rowsXml += inlineStr(`E${r}`, normalizeTime24(o.startTime) || '-', sCenter);
    rowsXml += inlineStr(`F${r}`, normalizeTime24(o.endTime) || '-', sCenter);
    rowsXml += numCell(`G${r}`, Number(hrs.toFixed(2)), sNum);
    rowsXml += inlineStr(`H${r}`, o.activity || '-', sLeft);
    rowsXml += `</row>`;
  });

  const lastDataRow = sorted.length > 0 ? firstDataRow + sorted.length - 1 : firstDataRow;
  const totalRow = sorted.length > 0 ? lastDataRow + 1 : firstDataRow + 1;
  const totalHoursSum = sorted.reduce((s, o) => s + (Number(o.totalHours) || 0), 0);

  if (sorted.length === 0) {
    rowsXml += `<row r="5" ht="22" customHeight="1">${inlineStr('A5', 'Belum ada data lembur.', 5)}</row>`;
  }

  // Summary row with SUM formula
  rowsXml += `<row r="${totalRow}" ht="25" customHeight="1">`;
  rowsXml += inlineStr(`A${totalRow}`, 'TOTAL JAM LEMBUR', 10);
  rowsXml += `<c r="B${totalRow}" s="10"/><c r="C${totalRow}" s="10"/><c r="D${totalRow}" s="10"/><c r="E${totalRow}" s="10"/><c r="F${totalRow}" s="10"/>`;
  rowsXml += `<c r="G${totalRow}" s="11"><f>SUM(G${firstDataRow}:G${lastDataRow})</f><v>${Number(totalHoursSum.toFixed(2))}</v></c>`;
  rowsXml += `<c r="H${totalRow}" s="10"/>`;
  rowsXml += `</row>`;

  const merges = [
    'A1:H1',
    'A2:H2',
    ...(sorted.length === 0 ? ['A5:H5'] : []),
    `A${totalRow}:F${totalRow}`
  ].map(ref => `<mergeCell ref="${ref}"/>`).join('');

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews><sheetView workbookViewId="0"><pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
  <cols>
    <col min="1" max="1" width="6" customWidth="1"/>
    <col min="2" max="2" width="18" customWidth="1"/>
    <col min="3" max="3" width="15" customWidth="1"/>
    <col min="4" max="4" width="15" customWidth="1"/>
    <col min="5" max="5" width="12" customWidth="1"/>
    <col min="6" max="6" width="13" customWidth="1"/>
    <col min="7" max="7" width="12" customWidth="1"/>
    <col min="8" max="8" width="44" customWidth="1"/>
  </cols>
  <sheetData>${rowsXml}</sheetData>
  <mergeCells count="${merges.match(/<mergeCell /g).length}">${merges}</mergeCells>
  <pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/>
</worksheet>`;

  const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="0.00"/>
  </numFmts>
  <fonts count="5">
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF1F1B16"/></font>
    <font><b/><sz val="15"/><name val="Calibri"/><color rgb="FFFDFBF8"/></font>
    <font><sz val="10"/><name val="Calibri"/><color rgb="FF5C5347"/></font>
    <font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFDFBF8"/></font>
    <font><b/><sz val="10.5"/><name val="Calibri"/><color rgb="FF1F1B16"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF6B563F"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFEDE7DC"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF8F4"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE6DDD0"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFDCD5C9"/></left>
      <right style="thin"><color rgb="FFDCD5C9"/></right>
      <top style="thin"><color rgb="FFDCD5C9"/></top>
      <bottom style="thin"><color rgb="FFDCD5C9"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FF6B563F"/></left>
      <right style="thin"><color rgb="FF6B563F"/></right>
      <top style="medium"><color rgb="FF6B563F"/></top>
      <bottom style="medium"><color rgb="FF6B563F"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="12">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="5" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center" indent="1"/></xf>
    <xf numFmtId="164" fontId="4" fillId="5" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
</styleSheet>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Rekap Lembur" sheetId="1" r:id="rId1"/></sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  return buildZipStore([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: relsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: stylesXml },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml }
  ]);
}

function exportToXlsx(overtimeList, filename, userName = '') {
  const bytes = buildStyledXlsxBytes(overtimeList, userName);
  const blob = new Blob([bytes], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename || 'rekap-lemboor-' + getLocalDateKey() + '.xlsx';
  a.click();
  URL.revokeObjectURL(url);
}
