  // --- Theme ---
  const SUN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  const MOON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z"/></svg>';

  function syncThemeUI() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.querySelectorAll('.theme-icon-slot').forEach(el => {
      el.innerHTML = isDark ? SUN_SVG : MOON_SVG;
    });
    const label = document.getElementById('themeLabel');
    if (label) label.textContent = isDark ? 'Mode Terang' : 'Mode Gelap';
    const meta = document.getElementById('themeColorMeta');
    if (meta) meta.setAttribute('content', isDark ? '#141210' : '#6b563f');
  }

  function toggleTheme() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const next = isDark ? 'light' : 'dark';
    if (next === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    try { localStorage.setItem('lemboor_theme', next); } catch (e) {}
    syncThemeUI();
  }
  syncThemeUI();

  // --- Show/Hide Total Uang Lembur (Ringkasan) ---
  const EYE_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 5c6.5 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

  function isPayHidden() {
    try { return localStorage.getItem('lemboor_hide_pay') === '1'; } catch (e) { return false; }
  }
  function toggleHidePay() {
    const next = !isPayHidden();
    try { localStorage.setItem('lemboor_hide_pay', next ? '1' : '0'); } catch (e) {}
    if (currentView === 'ringkasan') renderDashboard();
    if (byId('overtimeForm')) updateTotalHours();
    if (currentView === 'settings') syncSalaryVisibility();
    if (currentView === 'riwayat') renderRiwayat();
    if (currentView === 'kalender') {
      updateStats();
      const day = document.querySelector('[data-day-modal]')?.dataset.dayModal;
      if (day) showDay(day);
    }
    updateTimer();
  }

  function formatThousandsID(val) {
    const digits = String(val ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    if (!digits) return '';
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  }

  function parseCurrencyID(val) {
    const digits = String(val ?? '').replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
  }

  // --- 24-hour time picker helpers ---
  function buildHourOptions(selected) {
    let html = '';
    for (let h = 0; h < 24; h++) {
      const v = String(h).padStart(2, '0');
      html += `<option value="${v}"${v === selected ? ' selected' : ''}>${v}</option>`;
    }
    return html;
  }
  function buildMinOptions(selected) {
    let html = '';
    for (let m = 0; m < 60; m++) {
      const v = String(m).padStart(2, '0');
      html += `<option value="${v}"${v === selected ? ' selected' : ''}>${v}</option>`;
    }
    return html;
  }
  function getTime24(prefix) {
    const h = document.getElementById(prefix + 'Hour')?.value;
    const m = document.getElementById(prefix + 'Min')?.value;
    if (h === undefined || m === undefined || h === '' || m === '') return '';
    return `${h}:${m}`;
  }
  function setTime24(prefix, hhmm) {
    const norm = normalizeTime24(hhmm);
    if (!norm || !norm.includes(':')) return;
    const [h, m] = norm.split(':');
    const hEl = document.getElementById(prefix + 'Hour');
    const mEl = document.getElementById(prefix + 'Min');
    if (hEl) hEl.value = h;
    if (mEl) mEl.value = m;
  }

  // --- Prefill date when jumping from Kalender modal ---

  // --- SPA Router ---
  const views = {};
  let currentView = null;

  function registerView(name, renderFn) {
    views[name] = renderFn;
  }

  function navigateTo(viewName, replace = false) {
    if (!snapshot) return;
    if (byId('entryDialog') && !closeEntry()) return;
    if (!canLeave()) {
      if (replace) history.pushState({view:currentView}, '', location.pathname);
      return;
    }
    formDirty = false;
    setTimerOpen(false);
    document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
    if (!Object.prototype.hasOwnProperty.call(views, viewName)) viewName = 'ringkasan';
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    let viewEl = document.getElementById('view-' + viewName);
    if (!viewEl) {
      viewEl = document.createElement('div');
      viewEl.id = 'view-' + viewName;
      viewEl.className = 'view';
      document.getElementById('mainContent').appendChild(viewEl);
    }
    viewEl.classList.add('active');
    document.querySelectorAll('.topbar-nav a').forEach(a => {
      const isActive = a.dataset.view === viewName;
      a.classList.toggle('active', isActive);
      a.setAttribute('aria-current', isActive ? 'page' : 'false');
    });
    const titles = {
      ringkasan: 'Ringkasan',
      kalender: 'Kalender Lembur',
      riwayat: 'Riwayat Lembur',
      import: 'Backup & Export',
      settings: 'Settings'
    };
    document.title = 'Lemboor — ' + (titles[viewName] || viewName);
    if (views[viewName]) views[viewName](viewEl);
    const method = replace || currentView === viewName ? 'replaceState' : 'pushState';
    currentView = viewName;
    try { history[method]({ view: viewName }, '', location.pathname); } catch {}
    try { sessionStorage.setItem('lemboor_view', viewName); } catch {}
    updateTimer();
    window.scrollTo({top:0,behavior:'instant'});
  }

  function restoreView() {
    let saved;
    try { saved = sessionStorage.getItem('lemboor_view'); } catch {}
    // Accept old bookmarks once and replace their URL without adding a history entry.
    const target = location.hash.slice(1) || history.state?.view || saved || 'ringkasan';
    navigateTo(target === 'catat' ? 'ringkasan' : target, true);
    if (target === 'catat') openEntry();
  }

  window.addEventListener('popstate', restoreView);
  window.addEventListener('hashchange', () => {
    if (location.hash) restoreView();
  });

  document.querySelectorAll('.topbar-nav a').forEach(a => {
    a.addEventListener('click', (e) => {
      const targetView = a.dataset.view;
      if (targetView) {
        e.preventDefault();
        navigateTo(targetView);
      }
    });
  });
  document.querySelector('.topbar-brand')?.addEventListener('click', (e) => {
    e.preventDefault();
    navigateTo('ringkasan');
  });

  // --- View: Ringkasan ---
  let dashboardMonth = getLocalDateKey().slice(0, 6);

  function shiftDashboardMonth(delta) {
    const y = parseInt(dashboardMonth.slice(0, 4), 10);
    const m = parseInt(dashboardMonth.slice(4, 6), 10) - 1;
    const d = new Date(y, m + delta, 1);
    dashboardMonth = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
    renderDashboard();
  }

  function formatMonthLabel(ym) {
    const y = parseInt(ym.slice(0, 4), 10);
    const m = parseInt(ym.slice(4, 6), 10) - 1;
    return new Date(y, m, 1).toLocaleString('id-ID', { month: 'long', year: 'numeric' });
  }

  registerView('ringkasan', function(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Ringkasan</h1>
          <p class="page-subtitle" id="dashSubtitle">Rekap lembur per bulan</p>
        </div>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
          <div class="cal-nav">
            <button class="btn btn-outline btn-sm" type="button" onclick="shiftDashboardMonth(-1)" aria-label="Bulan sebelumnya">&laquo;</button>
            <select class="form-control" id="dashMonthSelect" aria-label="Pilih bulan ringkasan" style="width:auto;min-height:34px;padding:4px 10px;font-size:13.5px;font-weight:600;"></select>
            <button class="btn btn-outline btn-sm" type="button" onclick="shiftDashboardMonth(1)" aria-label="Bulan berikutnya">&raquo;</button>
          </div>
          <button class="btn btn-primary btn-sm" onclick="openEntry()" style="min-height:34px;">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>
            Catat Lembur
          </button>
        </div>
      </div>
      <div class="card-grid" id="stats"></div>
      <div id="insights"></div>
      <div class="dashboard-grid">
        <div class="card">
          <h3 class="card-title">Lembur per Bulan</h3>
          <div id="chart-monthly"></div>
        </div>
        <div class="card">
          <h3 class="card-title" id="chartCategoryTitle">Distribusi Kategori</h3>
          <div id="chart-category"></div>
        </div>
      </div>
    `;
    const sel = document.getElementById('dashMonthSelect');
    if (sel) {
      sel.addEventListener('change', () => {
        dashboardMonth = sel.value;
        renderDashboard();
      });
    }
    renderDashboard();
  });

  function closeEntry(saved = false) {
    const dialog = byId('entryDialog');
    if (!dialog || (!saved && !canLeave())) return false;
    dialog.close();
    dialog.remove();
    formDirty = dialog.dataset.previousDirty === 'true';
    refreshReminder();
    if (saved) {
      if (currentView === 'ringkasan') renderDashboard();
      if (currentView === 'riwayat') renderRiwayat();
      if (currentView === 'kalender') render();
      if (currentView === 'import') views.import(byId('view-import'));
    }
    return true;
  }

  function openEntry(mode = 'choose', selectedDate = null) {
    if (!snapshot || byId('entryDialog') || byId('draftChoice')) return;
    const saved = readDraft();
    if (mode === 'choose' && saved) {
      const choice = document.createElement('dialog');
      choice.id = 'draftChoice';
      choice.innerHTML = `<form method="dialog">
        <h3>Ada draf lembur</h3>
        <p>Lanjutkan draf tanggal ${esc(saved.date || 'sebelumnya')} atau mulai catatan baru${selectedDate ? ' untuk ' + esc(selectedDate) : ''}?</p>
        <p>Memilih catatan baru akan menghapus draf ini.</p>
        <div class="form-actions"><button class="btn" value="cancel">Batal</button>
        <button class="btn btn-outline" value="new">Catatan baru</button>
        <button class="btn btn-primary" value="resume">Lanjutkan draf</button></div></form>`;
      const original = draftText();
      choice.onclose = () => {
        choice.remove();
        if (choice.returnValue === 'resume') openEntry('resume');
        if (choice.returnValue !== 'new') return;
        if (draftText() !== original) return openEntry('choose',selectedDate);
        draftBaseline = original;
        discardDraft();
        openEntry('new',selectedDate);
      };
      document.body.append(choice);
      choice.showModal();
      return;
    }
    setTimerOpen(false);
    const container = document.createElement('dialog');
    container.id = 'entryDialog';
    container.setAttribute('aria-labelledby','entryTitle');
    container.dataset.previousDirty = String(formDirty);
    formDirty = false;
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h2 id="entryTitle">Catat Lembur</h2>
          <p class="page-subtitle">Gunakan format 24 jam. Draf tersimpan otomatis.</p>
        </div>
        <button class="modal-close" type="button" aria-label="Tutup formulir" onclick="closeEntry()" autofocus>×</button>
      </div>
      <div class="card">
        <form id="overtimeForm">
          <div class="pay-preview"><output id="totalHours" aria-label="Durasi"></output>
            <div>
              <div class="pay-preview-label">Estimasi Uang Lembur</div>
              <span class="form-hint" id="payFormulaHint" style="margin-top:2px;"></span>
            </div>
            <div style="display:flex;align-items:center;gap:8px;">
              <div class="pay-preview-value" id="estimatedPayDisplay">Rp 0</div>
              <button type="button" class="eye-toggle" id="payEyeToggle" onclick="toggleHidePay()" aria-label="Sembunyikan uang lembur" title="Sembunyikan / tampilkan"></button>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="date">Tanggal</label>
              <input type="date" class="form-control" id="date" required>
            </div>
            <div class="form-group">
              <label for="category">Kategori</label>
              <select class="form-control" id="category">
                <option value="weekday">Hari Kerja</option>
                <option value="weekend">Akhir Pekan</option>
                <option value="holiday">Libur nasional</option><option value="cuti">Cuti</option>
              </select>
              <span class="form-hint" id="categoryHint">Otomatis dari tanggal (kecuali Cuti).</span>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="startHour">Jam mulai</label>
              <div class="time-picker-24">
                <select class="form-control" id="startHour" aria-label="Jam mulai">${buildHourOptions('17')}</select>
                <span class="time-sep">:</span>
                <select class="form-control" id="startMin" aria-label="Menit mulai">${buildMinOptions('00')}</select>
              </div>
            </div>
            <div class="form-group">
              <label for="endHour">Jam selesai</label>
              <div class="time-picker-24">
                <select class="form-control" id="endHour" aria-label="Jam selesai">${buildHourOptions('19')}</select>
                <span class="time-sep">:</span>
                <select class="form-control" id="endMin" aria-label="Menit selesai">${buildMinOptions('00')}</select>
              </div>
            </div>
          </div>
          <div>
            <div class="form-group">
              <label for="activity">Kegiatan / Deskripsi</label>
              <input type="text" class="form-control" id="activity" list="activities" autocomplete="off" placeholder="Misal: Deploy rilis v2.4">
            </div>
          </div>
          <div class="form-actions">
            <button type="button" class="btn btn-outline" onclick="resetForm()">Reset</button>
            <button type="submit" class="btn btn-primary">Simpan Lembur</button>
          </div>
        </form>
      </div>
    `;
    container.oncancel = event => {
      event.preventDefault();
      if (byId('cc-cancel')) byId('cc-cancel').click();
      else closeEntry();
    };
    container.onclick = event => {
      if (event.target !== container) return;
      const r = container.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right ||
          event.clientY < r.top || event.clientY > r.bottom) closeEntry();
    };
    document.body.append(container);
    initInputForm(selectedDate,mode === 'new');
    enhanceForm();
    refreshReminder();
    container.showModal();
  }

  // --- View: Kalender ---
  registerView('kalender', function(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Kalender Lembur</h1>
          <p class="page-subtitle">Klik tanggal untuk membuka detail lembur dalam pop-up</p>
        </div>
        <button class="btn btn-primary btn-sm" onclick="openEntry()">+ Catat Lembur</button>
      </div>
      <div class="cal-toolbar">
        <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
          <div class="cal-nav">
            <button class="btn btn-outline btn-sm" onclick="prevPeriod()" aria-label="Periode sebelumnya">&laquo;</button>
            <button class="btn btn-outline btn-sm" onclick="goToday()">Hari Ini</button>
            <button class="btn btn-outline btn-sm" onclick="nextPeriod()" aria-label="Periode berikutnya">&raquo;</button>
          </div>
          <h2 id="periodLabel" class="cal-period"></h2>
        </div>
        <div class="cal-view-btns" role="tablist" aria-label="Mode tampilan kalender">
          <button class="btn btn-sm" id="btnMonth" onclick="setView('month')">Bulan</button>
          <button class="btn btn-sm" id="btnWeek" onclick="setView('week')">Minggu</button>
        </div>
      </div>
      <div class="cal-stats" id="calStats"></div>
      <div id="calendarContainer"></div>
      <p class="form-hint">Warna lebih pekat menunjukkan lebih banyak jam lembur. Libur nasional 2026–2027 mengikuti SKB, tanpa cuti bersama.</p>
    `;
    setView('month');
  });

  // --- View: Riwayat ---
  registerView('riwayat', function(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Riwayat Lembur</h1>
          <p class="page-subtitle">Filter, cari, dan kelola semua catatan lembur (format 24 jam)</p>
        </div>
        <button class="btn btn-primary btn-sm" onclick="openEntry()">+ Catat Lembur</button>
      </div>
      <div class="filter-bar">
        <select class="form-control" id="filterMonth" aria-label="Filter bulan" onchange="riwayatPage=1;renderRiwayat()"></select>
        <select class="form-control" id="filterCat" aria-label="Filter kategori" onchange="riwayatPage=1;renderRiwayat()">
          <option value="">Semua Kategori</option>
          <option value="weekday">Hari Kerja</option>
          <option value="weekend">Akhir Pekan</option>
          <option value="holiday">Libur nasional</option><option value="cuti">Cuti</option>
        </select>
        <select id="sortOrder" class="form-control" aria-label="Urutkan riwayat" onchange="riwayatPage=1;renderRiwayat()">
          <option value="new">Terbaru</option><option value="old">Terlama</option><option value="long">Durasi terlama</option><option value="pay">Nominal terbesar</option>
        </select>
        <input type="text" class="form-control filter-search" id="filterSearch" aria-label="Cari kegiatan" placeholder="Cari kegiatan..." oninput="riwayatPage=1;renderRiwayat()">
      </div>
      <div class="card">
        <div class="table-container">
          <table>
            <thead><tr>
              <th>Tanggal</th><th>Jam (24j)</th><th>Total</th><th>Kategori</th><th>Kegiatan</th><th class="pay-heading">Uang <button type="button" class="eye-toggle" id="historyPay" onclick="toggleHidePay()"></button></th><th></th>
            </tr></thead>
            <tbody id="riwayatBody"></tbody>
          </table>
        </div>
        <div id="riwayatPag" class="pagination"></div>
      </div>
    `;
    const tbody = document.getElementById('riwayatBody');
    tbody.addEventListener('click', (e) => {
      const recalc = e.target.closest('[data-recalculate]');
      if (recalc) return recalculatePay(recalc.dataset.recalculate);
      const copy = e.target.closest('[data-copy]');
      if (copy) return duplicateEntry(copy.dataset.copy);
      const editBtn = e.target.closest('button[data-edit-id]');
      if (editBtn) { openEditModal(editBtn.dataset.editId, () => renderRiwayat()); return; }
      const delBtn = e.target.closest('button[data-delete-id]');
      if (delBtn) deleteEntry(delBtn.dataset.deleteId);
    });
    renderRiwayat();
  });

  // --- View: Import/Export ---
  registerView('import', function(container) {
    const otCount = snapshot.overtime.length;
    const s = getSettings();
    const hasSalary = salaryAt(getLocalDateISO(),s) > 0;
    const lastBackupRaw = localStorage.getItem('ea_last_backup');
    const lastBackupText = lastBackupRaw
      ? new Date(parseInt(lastBackupRaw, 10)).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : 'Belum pernah';
    const metaParts = [
      `<strong>${otCount}</strong> catatan lembur`,
      hasSalary ? 'Gaji pokok tersimpan' : 'Gaji pokok belum diisi',
      `Backup terakhir: <strong>${esc(lastBackupText)}</strong>`
    ];

    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Backup &amp; Export</h1>
          <p class="page-subtitle">Cadangkan seluruh data ke JSON atau unduh laporan bulanan ke Excel</p>
        </div>
      </div>
      <div class="cal-stats" style="margin-bottom:18px;">
        ${metaParts.map(p => `<span class="cal-stat">${p}</span>`).join('')}
      </div>
      <div class="io-grid">
        <div class="card">
          <h3 class="card-title">Backup &amp; Pulihkan (JSON)</h3>
          <p style="color:var(--text-muted);font-size:13.5px;margin-bottom:16px;">File berisi nama, gaji pokok, riwayat lembur, draf di tab ini, timer, dan preferensi. Tanpa enkripsi, siapa pun yang memiliki file bisa membacanya.</p>
          <div class="io-actions" style="display:flex;gap:8px;flex-wrap:wrap;">
            <label class="choice"><input type="checkbox" id="encryptBackup" checked> Enkripsi dengan kata sandi</label><button class="btn btn-primary" onclick="exportJson()">Download Backup (.json)</button>
            <button class="btn btn-outline" onclick="document.getElementById('importJsonFile').click()">Pulihkan dari File (.json)</button>
            <input type="file" id="importJsonFile" accept=".json" style="display:none;" onchange="importJson(event)">
          </div>
        </div>
        <div class="card">
          <h3 class="card-title">Laporan Bulanan (Excel)</h3>
          <p style="color:var(--text-muted);font-size:13.5px;margin-bottom:12px;">Tabel rapi <strong>tanggal 1 sampai akhir bulan</strong> (Tanggal, Hari, Status, Dari Jam, Sampai Jam, Total Jam, Kegiatan). <strong>Tanpa nominal uang lembur.</strong></p>
          <div class="form-group" style="margin-bottom:14px;">
            <label for="exportMonth">Pilih Bulan</label>
            <select class="form-control" id="exportMonth"></select>
          </div>
          <div class="io-actions">
            <button class="btn btn-primary" onclick="exportBackup()">Download Excel (.xlsx)</button>
          </div>
        </div>
      </div>
    `;
    initExportMonths();
  });

  // --- View: Settings ---
  registerView('settings', function(container) {
    container.innerHTML = `
      <div class="page-header">
        <div>
          <h1>Settings</h1>
          <p class="page-subtitle">Tinggal masukkan Gaji Pokok — uang lembur otomatis dihitung sesuai rumus Indonesia (÷ 173)</p>
        </div>
      </div>
      <div class="card">
        <div class="form-row">
          <div class="form-group">
            <label for="userName">Nama (opsional, untuk header Excel)</label>
            <input type="text" class="form-control" id="userName" placeholder="Nama Anda">
          </div>
          <div class="form-group">
            <label for="baseSalary">Gaji Pokok (Rp/bulan)</label>
            <div class="salary-input-wrap">
              <input type="text" inputmode="numeric" class="form-control" id="baseSalary" placeholder="Contoh: 6.000.000" autocomplete="off">
              <button type="button" class="eye-toggle" id="salaryEyeToggle" onclick="toggleHidePay()" aria-label="Sembunyikan gaji pokok" title="Sembunyikan / tampilkan"></button>
            </div>
            <span class="form-hint">Hari Kerja & Cuti: Jam 1 = 1,5× · Jam 2+ = 2× | Akhir Pekan: Jam 1–7 = 2× · Jam 8 = 3× · Jam 9+ = 4×</span>
          </div>
        </div>
        <div class="formula-preview" id="formulaPreview">
          <div>
            <div class="formula-item-label">Upah Sejam (÷ 173)</div>
            <div class="formula-item-value" id="fpHourly">Rp 0</div>
          </div>
          <div>
            <div class="formula-item-label">Contoh 2 jam Hari Kerja</div>
            <div class="formula-item-value" id="fpWeekday">Rp 0</div>
          </div>
          <div>
            <div class="formula-item-label">Contoh 4 jam Akhir Pekan / Libur</div>
            <div class="formula-item-value" id="fpWeekend">Rp 0</div>
          </div>
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" onclick="handleSaveSettings()">Simpan Pengaturan</button>
        </div>
      </div>
      <div class="card card-danger" style="margin-top:16px;">
        <h3 class="card-title" style="color:var(--danger);">Zona Berbahaya</h3>
        <p style="color:var(--text-muted);font-size:13.5px;margin-bottom:14px;">Hapus <strong>semua data</strong> secara permanen dari browser ini: seluruh catatan lembur, pengaturan (termasuk nama &amp; gaji pokok), draft form, dan preferensi tema/tampilan.</p>
        <button class="btn btn-danger" onclick="clearAllData()">Hapus Semua Data</button>
      </div>
    `;
    loadSettings();
    settingsExtras();
  });

  // --- Shared view logic ---
  const CAT_LABELS = { weekday: 'Hari Kerja', weekend: 'Akhir Pekan', cuti: 'Cuti', holiday: 'Libur' };
  const CAT_CLASS = { weekday: 'cat-weekday', weekend: 'cat-weekend', cuti: 'cat-cuti', holiday: 'cat-holiday' };
  const BADGE_CLASS = { weekday: 'badge-weekday', weekend: 'badge-weekend', cuti: 'badge-cuti', holiday: 'badge-holiday' };

  function computeEntryPay(totalHours, category, baseSalary, legacyRate = 0) {
    if (baseSalary > 0) return calcOvertimePay(totalHours, category, baseSalary);
    if (legacyRate > 0) return Math.round(totalHours * legacyRate);
    return 0;
  }

  function recalculateButton(entry,pay) {
    if (pay !== 0 || isPayHidden()) return '';
    return `<button type="button" class="btn btn-outline btn-sm" data-recalculate="${esc(entry.id)}">Hitung Ulang Nominal</button>`;
  }

  async function recalculatePay(id) {
    const data = getOvertime();
    const entry = data.find(o=>String(o.id)===id);
    if (!entry || getEffectivePay(entry) !== 0 || isPayHidden()) return;
    const settings = getSettings();
    const baseSalary = salaryAt(entry.date,settings);
    const pay = computeEntryPay(entry.totalHours,entry.category,baseSalary,settings.defaultRate);
    if (!pay) {
      toast('Atur gaji yang berlaku pada ' + formatMonthLabel(entry.date.slice(0,6)) + ' di Settings dahulu.', 'warning');
      return;
    }
    const confirmed = await customConfirm(
      'Ubah nominal lembur ' + formatDateDisplay(entry.date) + ' (' + entry.startTime + '–' + entry.endTime +
      ') dari Rp 0 menjadi ' + money(pay) + ' berdasarkan tarif bulan tersebut?'
    );
    if (!confirmed) return;
    Object.assign(entry,{baseSalary,pay});
    await saveOvertime(data);
    if (currentView === 'kalender') refreshCalendarEntries();
    if (currentView === 'riwayat') renderRiwayat();
    toast('Nominal lembur diperbarui.', 'success');
  }

  // --- Dashboard ---
  function renderDashboard() {
    const overtime = getOvertime();
    const settings = getSettings();
    const currentYM = getLocalDateKey().slice(0, 6);
    if (!/^\d{6}$/.test(dashboardMonth)) dashboardMonth = currentYM;

    const monthLabel = formatMonthLabel(dashboardMonth);
    const subEl = document.getElementById('dashSubtitle');
    if (subEl) subEl.textContent = `Rekap lembur periode ${monthLabel}`;
    const catTitle = document.getElementById('chartCategoryTitle');
    if (catTitle) catTitle.textContent = `Distribusi Kategori · ${monthLabel}`;

    const sel = document.getElementById('dashMonthSelect');
    if (sel) {
      const mSet = new Set([currentYM, dashboardMonth]);
      overtime.forEach(o => {
        if (o.date && /^\d{6}/.test(String(o.date))) mSet.add(String(o.date).slice(0, 6));
      });
      const sortedMonths = Array.from(mSet).sort().reverse();
      sel.innerHTML = sortedMonths.map(ym => `<option value="${ym}">${esc(formatMonthLabel(ym))}</option>`).join('');
      sel.value = dashboardMonth;
    }

    const thisMonth = overtime.filter(o => o.date && String(o.date).slice(0, 6) === dashboardMonth);
    const totalHours = thisMonth.reduce((s, o) => s + (Number(o.totalHours) || 0), 0);
    const totalPay = thisMonth.reduce((s, o) => s + getEffectivePay(o, settings), 0);
    const avgHours = thisMonth.length > 0 ? (totalHours / thisMonth.length).toFixed(1) : '0';
    const hidden = isPayHidden();
    const payText = hidden ? 'Rp ••••••' : 'Rp ' + totalPay.toLocaleString('id-ID');

    document.getElementById('stats').innerHTML = `
      <div class="card stat-card">
        <div class="stat-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></div>
        <div class="value">${totalHours.toFixed(1)}<span style="font-size:15px;font-weight:500;color:var(--text-muted);margin-left:3px;">jam</span></div>
        <div class="label">Total Jam</div>
      </div>
      <div class="card stat-card">
        <div class="stat-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg></div>
        <div class="value">${thisMonth.length}</div>
        <div class="label">Jumlah Lembur</div>
      </div>
      <div class="card stat-card">
        <div class="stat-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m7 14 4-4 4 4 5-6"/></svg></div>
        <div class="value">${avgHours}<span style="font-size:15px;font-weight:500;color:var(--text-muted);margin-left:3px;">jam</span></div>
        <div class="label">Rata-rata / Sesi</div>
      </div>
      <div class="card stat-card">
        <div class="stat-card-top">
          <div class="stat-icon" aria-hidden="true"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg></div>
          <button type="button" class="eye-toggle" onclick="toggleHidePay()" aria-label="${hidden ? 'Tampilkan uang lembur' : 'Sembunyikan uang lembur'}" title="${hidden ? 'Tampilkan' : 'Sembunyikan'}">${hidden ? EYE_SVG : EYE_OFF_SVG}</button>
        </div>
        <div class="value accent" style="font-size:23px;">${payText}</div>
        <div class="label">Total Uang Lembur</div>
      </div>
    `;

    const selY = parseInt(dashboardMonth.slice(0, 4), 10);
    const selM = parseInt(dashboardMonth.slice(4, 6), 10) - 1;
    renderInsights(selY, selM, overtime, settings, totalHours, totalPay);
    const months = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(selY, selM - i, 1);
      const key = d.getFullYear() + String(d.getMonth() + 1).padStart(2, '0');
      const label = d.toLocaleString('id-ID', { month: 'short', year: '2-digit' });
      const hours = overtime
        .filter(o => o.date && String(o.date).slice(0, 6) === key)
        .reduce((s, o) => s + (Number(o.totalHours) || 0), 0);
      months.push({ key, label, hours });
    }
    const maxH = Math.max(...months.map(m => m.hours), 1);
    const hasData = months.some(m => m.hours > 0);
    document.getElementById('chart-monthly').innerHTML = hasData ? months.map(m => `
      <div class="chart-bar">
        <div class="label" style="${m.key === dashboardMonth ? 'color:var(--text);font-weight:700;' : ''}">${esc(m.label)}</div>
        <div class="bar-bg"><div class="bar-fill" style="width:${(m.hours / maxH * 100)}%;opacity:${m.key === dashboardMonth ? '1' : '0.45'}"></div></div>
        <div class="value">${m.hours.toFixed(1)}j</div>
      </div>
    `).join('') : '<div class="empty-state"><p>Belum ada data lembur 6 bulan terakhir.</p><button class="btn btn-primary btn-sm" onclick="openEntry()">+ Catat Lembur</button></div>';

    const cats = { weekday: 0, weekend: 0, cuti: 0, holiday: 0 };
    thisMonth.forEach(o => {
      const key = CAT_LABELS[o.category] ? o.category : 'weekday';
      cats[key] += Number(o.totalHours) || 0;
    });
    const catTotal = Object.values(cats).reduce((a, b) => a + b, 0) || 1;
    const hasCatData = Object.values(cats).some(v => v > 0);
    document.getElementById('chart-category').innerHTML = hasCatData ? Object.entries(cats).map(([k, v]) => `
      <div class="chart-bar">
        <div class="label">${esc(CAT_LABELS[k])}</div>
        <div class="bar-bg"><div class="bar-fill" style="width:${(v / catTotal * 100)}%;background:var(--cat-${k})"></div></div>
        <div class="value">${v.toFixed(1)}j</div>
      </div>
    `).join('') : `<div class="empty-state"><p>Belum ada data kategori pada ${esc(monthLabel)}.</p></div>`;
  }

  function syncCategoryFromDate(forceAuto = false) {
    const dateVal = document.getElementById('date')?.value;
    const catEl = document.getElementById('category');
    const hintEl = document.getElementById('categoryHint');
    if (!dateVal || !catEl) return;
    const detected = detectCategoryFromISO(dateVal);
    if (forceAuto || catEl.value !== 'cuti') {
      catEl.value = detected;
    }
    if (hintEl) {
      hintEl.textContent = catEl.value === 'cuti'
        ? 'Cuti (perhitungan sama dengan Hari Kerja).'
        : `Terdeteksi otomatis: ${holidays[compactDate(dateVal)] || CAT_LABELS[detected]}.`;
    }
  }

  // --- Input Form ---
  function initInputForm(selectedDate, fresh) {
    const draft = fresh ? null : draftText();
    draftBaseline = draft;
    if (draft) {
      try {
        const d = JSON.parse(draft);
        document.getElementById('date').value = d.date || getLocalDateISO();
        if (CAT_LABELS[d.category]) document.getElementById('category').value = d.category;
        else syncCategoryFromDate(true);
        setTime24('start', d.startTime || '17:00');
        setTime24('end', d.endTime || '19:00');
        if (d.activity) document.getElementById('activity').value = d.activity;
      } catch (e) {
        document.getElementById('date').value = getLocalDateISO();
        syncCategoryFromDate(true);
        setTime24('start', '17:00');
        setTime24('end', '19:00');
      }
    } else {
      document.getElementById('date').value = getLocalDateISO();
      syncCategoryFromDate(true);
      setTime24('start', '17:00');
      setTime24('end', '19:00');
    }

    if (selectedDate) {
      document.getElementById('date').value = selectedDate;
      syncCategoryFromDate(true);
    }

    setPause(fresh ? 0 : readDraft()?.pauseMinutes || 0);
    updateTotalHours();

    const dateEl = document.getElementById('date');
    if (dateEl) {
      dateEl.addEventListener('change', () => { syncCategoryFromDate(false); updateTotalHours(); saveDraft(); });
      dateEl.addEventListener('input', () => { syncCategoryFromDate(false); updateTotalHours(); saveDraft(); });
    }
    const catEl = document.getElementById('category');
    if (catEl) {
      catEl.addEventListener('change', () => {
        const hintEl = document.getElementById('categoryHint');
        if (hintEl) {
          hintEl.textContent = catEl.value === 'cuti'
            ? 'Cuti (perhitungan sama dengan Hari Kerja).'
            : `Terdeteksi otomatis: ${CAT_LABELS[detectCategoryFromISO(document.getElementById('date')?.value)]}.`;
        }
      });
    }

    ['category', 'startHour', 'startMin', 'endHour', 'endMin', 'activity'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', saveDraft);
        el.addEventListener('change', saveDraft);
      }
    });

    ['startHour', 'startMin', 'endHour', 'endMin', 'category'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateTotalHours);
        el.addEventListener('change', updateTotalHours);
      }
    });

    const form = document.getElementById('overtimeForm');
    if (form) {
      form.onsubmit = async function(e) {
        e.preventDefault();
        const startTime = getTime24('start');
        const endTime = getTime24('end');
        const date = document.getElementById('date').value;
        const category = document.getElementById('category').value;
        if (!date) { toast('Tanggal harus diisi', 'error'); return; }
        if (!startTime || !endTime) { toast('Jam mulai dan selesai harus diisi', 'error'); return; }

        const total = netHours(startTime,endTime,formPause());
        if (total <= 0) { toast('Durasi aktif harus lebih dari nol', 'error'); return; }
        if (total > 24) { toast('Durasi tidak valid', 'error'); return; }

        const dateKey = date.replace(/-/g, '');
        const existing = getOvertime();
        const dup = existing.find(o => o.date === dateKey && o.startTime === startTime && o.endTime === endTime);
        if (dup) { toast('Lembur dengan jam yang sama sudah ada', 'error'); return; }

        const overlap = existing.some(o => overlapsEntry(dateKey, startTime, endTime, o));
        if (overlap) { toast('Waktu bertabrakan dengan lembur lain', 'error'); return; }

        const confirmed = await customConfirm(`Simpan lembur ${startTime}–${endTime} pada ${date}?`);
        if (!confirmed) return;

        const currentSettings = getSettings();
        const baseSalary = salaryAt(dateKey,currentSettings);
        const legacyRate = Number(currentSettings.defaultRate) || 0;
        const pay = computeEntryPay(total, category, baseSalary, legacyRate);

        const entry = {
          id: genId(),
          date: dateKey,
          category,
          startTime,
          endTime,
          activity: document.getElementById('activity').value.trim(),
          baseSalary,
          pauseMinutes: formPause(),
          totalHours: total,
          pay
        };
        const data = getOvertime();
        data.push(entry);
        await saveOvertime(data);
        discardDraft();
        closeEntry(true);
        toast('Lembur berhasil dicatat', 'success');
      };
    }
  }

  function updateTotalHours() {
    const s = getTime24('start');
    const e = getTime24('end');
    const totalEl = document.getElementById('totalHours');
    const payDisplay = document.getElementById('estimatedPayDisplay');
    const hintEl = document.getElementById('payFormulaHint');
    if (!totalEl) return;

    const currentSettings = getSettings();
    const baseSalary = salaryAt(byId('date').value,currentSettings);
    const legacyRate = Number(currentSettings.defaultRate) || 0;
    const hidden = isPayHidden();
    const eyeBtn = document.getElementById('payEyeToggle');
    if (eyeBtn) {
      eyeBtn.innerHTML = hidden ? EYE_SVG : EYE_OFF_SVG;
      eyeBtn.setAttribute('aria-label', hidden ? 'Tampilkan uang lembur' : 'Sembunyikan uang lembur');
      eyeBtn.setAttribute('title', hidden ? 'Tampilkan' : 'Sembunyikan');
    }

    if (hintEl) {
      if (baseSalary > 0) {
        hintEl.innerHTML = hidden
          ? 'Rumus Indonesia (Gaji Pokok ÷ 173)'
          : `Rumus Indonesia: Gaji Pokok Rp ${baseSalary.toLocaleString('id-ID')} ÷ 173`;
      } else if (legacyRate > 0) {
        hintEl.innerHTML = hidden
          ? 'Rate manual tersimpan'
          : `Rate manual tersimpan: Rp ${legacyRate.toLocaleString('id-ID')}/jam`;
      } else {
        hintEl.innerHTML = `Belum ada gaji pokok. <a href="settings.html" onclick="navigateTo('settings'); return false" style="color:var(--accent);font-weight:600;text-decoration:underline;">Isi di Settings</a>`;
      }
    }

    if (!s || !e) {
      totalEl.value = '';
      if (payDisplay) payDisplay.textContent = hidden ? 'Rp ••••••' : 'Rp 0';
      return;
    }
    const total = netHours(s,e,formPause());
    totalEl.value = total.toFixed(2) + ' jam';
    const cat = document.getElementById('category')?.value || 'weekday';
    const pay = computeEntryPay(total, cat, baseSalary, legacyRate);
    if (payDisplay) payDisplay.textContent = hidden ? 'Rp ••••••' : 'Rp ' + pay.toLocaleString('id-ID');
  }

  function saveDraft() {
    const draft = {
      pauseMinutes: formPause(),
      date: document.getElementById('date').value,
      category: document.getElementById('category').value,
      startTime: getTime24('start'),
      endTime: getTime24('end'),
      activity: document.getElementById('activity').value
    };
    formDirty = true;
    storeDraft(draft);
  }

  function resetForm() {
    formDirty = false;
    setPause(0);
    document.getElementById('overtimeForm').reset();
    document.getElementById('date').value = getLocalDateISO();
    syncCategoryFromDate(true);
    setTime24('start', '17:00');
    setTime24('end', '19:00');
    discardDraft();
    refreshReminder();
    updateTotalHours();
  }

  // --- Calendar (click date opens modal popup) ---
  let viewMode = 'month';
  let currentDate = new Date();

  function setView(mode) {
    viewMode = mode;
    document.getElementById('btnMonth')?.classList.toggle('active', mode === 'month');
    document.getElementById('btnWeek')?.classList.toggle('active', mode === 'week');
    render();
  }
  function prevPeriod() {
    if (viewMode === 'month') currentDate.setMonth(currentDate.getMonth() - 1,1);
    else currentDate.setDate(currentDate.getDate() - 7);
    render();
  }
  function nextPeriod() {
    if (viewMode === 'month') currentDate.setMonth(currentDate.getMonth() + 1,1);
    else currentDate.setDate(currentDate.getDate() + 7);
    render();
  }
  function goToday() { currentDate = new Date(); render(); }
  function render() {
    if (viewMode === 'month') renderMonth(); else renderWeek();
    updateStats();
  }

  function renderMonth() {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const pl = document.getElementById('periodLabel');
    if (pl) pl.textContent = currentDate.toLocaleString('id-ID', { month: 'long', year: 'numeric' });
    const overtime = getOvertime();
    const byDate = {};
    overtime.forEach(o => { if (!byDate[o.date]) byDate[o.date] = []; byDate[o.date].push(o); });
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();
    const todayKey = getLocalDateKey();

    let html = '<div class="cal-grid">';
    ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'].forEach(d => { html += `<div class="cal-day-name">${d}</div>`; });
    for (let i = firstDay - 1; i >= 0; i--) html += `<div class="cal-day other-month"><div class="day-num">${daysInPrevMonth - i}</div></div>`;
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = year + String(month + 1).padStart(2, '0') + String(d).padStart(2, '0');
      const entries = byDate[dateKey] || [];
      const isToday = dateKey === todayKey;
      let cls = 'cal-day';
      if (isToday) cls += ' today';
      if (entries.length) cls += ' has-ot';
      if (holidays[dateKey] || [0,6].includes((firstDay+d-1)%7)) cls += ' day-off';
      const heat = Math.min(75, Math.round(entries.reduce((n,o) => n + o.totalHours,0)*9));
      const holiday = holidays[dateKey];
      html += `<div class="${cls}" style="--heat:${heat}%" title="${holiday || ''}" role="button" tabindex="0" onclick="showDay('${dateKey}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();showDay('${dateKey}');}"><div class="day-num">${d}</div>${holiday ? '<small class="holiday">' + holiday + '</small>' : ''}`;
      entries.slice(0, 3).forEach(e => {
        const safeCat = CAT_CLASS[e.category] || 'cat-weekday';
        const tStart = esc(normalizeTime24(e.startTime));
        const tEnd = esc(normalizeTime24(e.endTime));
        const safeTitle = esc(e.activity || '');
        const safeLabel = esc(e.activity ? e.activity.slice(0, 12) : '');
        html += `<div class="cal-event ${safeCat}" title="${safeTitle}">${tStart}-${tEnd} ${safeLabel}</div>`;
      });
      if (entries.length > 3) html += `<div class="cal-more">+${entries.length - 3} lainnya</div>`;
      html += '</div>';
    }
    const totalCells = firstDay + daysInMonth;
    const remaining = (7 - (totalCells % 7)) % 7;
    for (let d = 1; d <= remaining; d++) html += `<div class="cal-day other-month"><div class="day-num">${d}</div></div>`;
    html += '</div>';
    const cc = document.getElementById('calendarContainer');
    if (cc) cc.innerHTML = html;
  }

  function updateWeekClock(now = new Date()) {
    const grid = document.querySelector('#view-kalender.active .week-grid');
    if (!grid) return;
    const key = getLocalDateKey(now);
    let line = grid.querySelector('.week-now');
    for (const cell of grid.querySelectorAll('[data-week-date]')) {
      cell.classList.toggle('today',cell.dataset.weekDate === key);
    }
    const today = grid.querySelector('.week-column.today');
    if (!today) return line?.remove();
    if (!line) {
      line = document.createElement('div');
      line.className = 'week-now';
    }
    if (line.parentNode !== today) today.append(line);
    line.style.top = (now.getHours()*60 + now.getMinutes())/14.4 + '%';
  }
  setInterval(()=>{ if (!document.hidden) updateWeekClock(); },60000);
  document.addEventListener('visibilitychange',()=>{ if (!document.hidden) updateWeekClock(); });

  function renderWeek() {
    const overtime = getOvertime();
    const byDate = {};
    overtime.forEach(o => { if (!byDate[o.date]) byDate[o.date] = []; byDate[o.date].push(o); });
    const d = new Date(currentDate);
    d.setDate(d.getDate() - d.getDay());
    const todayKey = getLocalDateKey();
    const endDate = new Date(d); endDate.setDate(endDate.getDate() + 6);
    const pl = document.getElementById('periodLabel');
    if (pl) {
      pl.textContent =
        d.toLocaleString('id-ID', { day: 'numeric', month: 'short' }) + ' - ' +
        endDate.toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    }
    let firstMinute = Infinity, firstDay = 0;
    let html = '<div class="week-scroll"><div class="week-grid">';
    html += '<div class="week-header" style="background:var(--bg-subtle);"></div>';
    for (let i = 0; i < 7; i++) {
      const day = new Date(d); day.setDate(day.getDate() + i);
      const dateKey = getLocalDateKey(day);
      const isToday = dateKey === todayKey;
      html += `<div data-week-date="${dateKey}" class="week-header${holidays[dateKey] || i===0 || i===6 ? ' day-off' : ''}${isToday ? ' today' : ''}" role="button" tabindex="0" onclick="showDay('${dateKey}')" style="cursor:pointer;">
        <div class="day-name">${esc(day.toLocaleString('id-ID', { weekday: 'short' }))}</div>
        <div class="day-num">${day.getDate()}</div>
        ${holidays[dateKey] ? '<small class="holiday">'+holidays[dateKey]+'</small>' : ''}
      </div>`;
    }
    html += '<div class="week-hours">';
    for (let h = 0; h < 24; h++) {
      html += `<div class="week-time">${String(h).padStart(2, '0')}:00</div>`;
    }
    html += '</div>';
    const previous = new Date(d);
    previous.setDate(previous.getDate() - 1);
    for (let i = 0; i < 7; i++) {
      const day = new Date(d);
      day.setDate(day.getDate() + i);
      const dateKey = getLocalDateKey(day);
      const priorKey = getLocalDateKey(previous);
      previous.setDate(previous.getDate() + 1);
      html += `<div data-week-date="${dateKey}" class="week-column${dateKey === todayKey ? ' today' : ''}">`;
      const segments = [];
      for (const key of [priorKey,dateKey]) {
        for (const entry of byDate[key] || []) {
          const start = normalizeTime24(entry.startTime);
          const end = normalizeTime24(entry.endTime);
          if (!start || !end || start === end) continue;
          const offset = key === dateKey ? 0 : -1440;
          const from = Math.max(0,timeToMinutes(start) + offset);
          const to = Math.min(1440,timeToMinutes(end) + offset + (end < start ? 1440 : 0));
          if (to > from) segments.push({entry,key,start,end,from,to});
        }
      }
      segments.sort((a,b)=>a.from-b.from);
      for (const [index,{entry,key,start,end,from,to}] of segments.entries()) {
        if (from < firstMinute) { firstMinute = from; firstDay = i; }
        // A short event keeps its exact length. Use spare space for its label.
        const short = to-from < 24;
        const spaceBelow = (segments[index+1]?.from ?? 1440) - from;
        const spaceAbove = to - (segments[index-1]?.to ?? 0);
        const size = !short ? '' : spaceBelow >= 25 ? ' short' :
          spaceAbove >= 25 ? ' short above' : ' short compact';
        const category = CAT_CLASS[entry.category] || 'cat-weekday';
        const label = `${start}–${end}${entry.activity ? ' · ' + esc(entry.activity) : ''}`;
        html += `<button type="button" class="week-event ${category}${size}"
          style="top:${from/14.4}%;height:${(to-from)/14.4}%"
          onclick="showDay('${key}')" title="${label}" aria-label="${label}">
          <strong>${start}–${end}</strong>${to-from >= 60 && entry.activity ? '<span>'+esc(entry.activity)+'</span>' : ''}
        </button>`;
      }
      html += '</div>';
    }
    html += '</div></div>';
    const cc = document.getElementById('calendarContainer');
    if (!cc) return;
    cc.innerHTML = html;
    const scroll = cc.querySelector('.week-scroll');
    updateWeekClock();
    const hours = scroll.querySelector('.week-hours');
    if (firstMinute !== Infinity) {
      scroll.scrollTop = Math.max(0,firstMinute - 60) * hours.offsetHeight / 1440;
      const column = scroll.querySelectorAll('.week-column')[firstDay];
      scroll.scrollLeft = Math.max(0,column.offsetLeft - (scroll.clientWidth-column.offsetWidth)/2);
    }
  }

  function calendarPay(amount) {
    const hidden = isPayHidden();
    const label = hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal';
    return `<span style="display:inline-flex;align-items:center;gap:4px;">
      <strong>${money(amount)}</strong>
      <button class="eye-toggle" type="button" onclick="toggleHidePay()" title="${label}" aria-label="${label}">${hidden ? EYE_SVG : EYE_OFF_SVG}</button>
    </span>`;
  }

  function showDay(dateKey) {
    // Close any existing day modal
    document.querySelectorAll('.modal-overlay[data-day-modal]').forEach(m => m.remove());

    const settings = getSettings();
    const entries = getOvertime()
      .filter(o => o.date === dateKey)
      .sort((a, b) => normalizeTime24(a.startTime).localeCompare(normalizeTime24(b.startTime)));
    const totalH = entries.reduce((s, e) => s + (Number(e.totalHours) || 0), 0);
    const totalPay = entries.reduce((s, e) => s + getEffectivePay(e, settings), 0);
    const isoDate = `${dateKey.slice(0, 4)}-${dateKey.slice(4, 6)}-${dateKey.slice(6, 8)}`;

    const subtitle = entries.length > 0
      ? `${entries.length} lembur · ${totalH.toFixed(2)} jam<div>${calendarPay(totalPay)}</div>`
      : 'Belum ada catatan lembur';

    let bodyHtml = '';
    if (entries.length === 0) {
      bodyHtml = `<div class="empty-state" style="padding:24px 8px;"><p>Tidak ada lembur pada tanggal ini.</p></div>`;
    } else {
      bodyHtml = `<div class="modal-events">`;
      entries.forEach(e => {
        const safeCatLabel = esc(CAT_LABELS[e.category] || e.category);
        const safeBadge = BADGE_CLASS[e.category] || 'badge-weekday';
        const tStart = esc(normalizeTime24(e.startTime));
        const tEnd = esc(normalizeTime24(e.endTime));
        const ePay = getEffectivePay(e, settings);
        bodyHtml += `<div class="day-event-card">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:4px;">
            <div class="event-time" style="margin-bottom:0;">${tStart} — ${tEnd} (${(Number(e.totalHours) || 0).toFixed(2)} jam)</div>
            <span class="badge ${safeBadge}">${safeCatLabel}</span>
          </div>
          <div class="event-title">${esc(e.activity) || 'Tanpa keterangan'}</div>
          ${!isPayHidden() && !ePay && !salaryAt(e.date,settings,e) ? '<small>Gaji pokok untuk catatan ini belum diisi.</small>' : ''}
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-top:6px;">
            <div class="event-pay" style="margin-top:0;">${money(ePay)}</div>
            ${recalculateButton(e,ePay)}
            <div style="display:flex;gap:4px;margin-left:auto;">
              <button type="button" class="btn btn-outline btn-sm" data-edit-id="${esc(e.id)}">Edit</button>
              <button type="button" class="btn btn-danger-ghost btn-sm" data-delete-id="${esc(e.id)}">Hapus</button>
            </div>
          </div>
        </div>`;
      });
      bodyHtml += `</div>`;
    }

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.dataset.dayModal = dateKey;
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="modal" style="max-width:460px;">
        <div class="modal-header">
          <div>
            <h3>${formatDateDisplay(dateKey)} ${holidays[dateKey] || ''}</h3>
            <div class="modal-subtitle">${subtitle}</div>
          </div>
          <button class="modal-close" type="button" aria-label="Tutup">&times;</button>
        </div>
        ${bodyHtml}
        <div class="modal-footer">
          <button class="btn btn-outline btn-sm" type="button" data-close>Tutup</button>
          <button class="btn btn-primary btn-sm" type="button" data-add-date="${isoDate}">+ Catat di Tanggal Ini</button>
        </div>
      </div>
    `;
    const close = () => overlay.remove();
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('.modal-close').onclick = close;
    overlay.querySelector('[data-close]').onclick = close;
    overlay.querySelector('[data-add-date]').onclick = () => {
      close();
      openEntry('choose',isoDate);
    };
    overlay.querySelectorAll('[data-recalculate]').forEach(btn => {
      btn.onclick = () => recalculatePay(btn.dataset.recalculate);
    });
    overlay.querySelectorAll('button[data-delete-id]').forEach(btn => {
      btn.onclick = () => deleteEntry(btn.dataset.deleteId);
    });
    overlay.querySelectorAll('button[data-edit-id]').forEach(btn => {
      btn.onclick = () => {
        const editId = btn.dataset.editId;
        close();
        openEditModal(editId, (updatedDateKey) => {
          render();
          showDay(updatedDateKey || dateKey);
        });
      };
    });
    document.body.appendChild(overlay);
    overlay.querySelector('.modal-close').focus();
  }

  // --- Shared Edit Modal (Kalender & Riwayat) ---
  function openEditModal(id, onSaved) {
    const data = getOvertime();
    const entry = data.find(o => String(o.id) === String(id));
    if (!entry) { toast('Data tidak ditemukan', 'error'); return; }

    document.querySelectorAll('.modal-overlay[data-edit-modal]').forEach(m => m.remove());
    const isoDate = entry.date && entry.date.length === 8
      ? `${entry.date.slice(0, 4)}-${entry.date.slice(4, 6)}-${entry.date.slice(6, 8)}`
      : getLocalDateISO();
    const [sh, sm] = normalizeTime24(entry.startTime || '17:00').split(':');
    const [eh, em] = normalizeTime24(entry.endTime || '19:00').split(':');
    const catVal = entry.category || detectCategoryFromISO(isoDate);

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.setAttribute('data-edit-modal', 'true');
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="modal" style="max-width:480px;">
        <div class="modal-header">
          <div>
            <h3>Edit Lembur</h3>
            <div class="modal-subtitle">Ubah tanggal, jam (24 jam), kategori, atau kegiatan</div>
          </div>
          <button class="modal-close" type="button" aria-label="Tutup">&times;</button>
        </div>
        <form id="editOvertimeForm">
          <div class="form-row">
            <div class="form-group">
              <label for="editDate">Tanggal</label>
              <input type="date" class="form-control" id="editDate" value="${esc(isoDate)}" required>
            </div>
            <div class="form-group">
              <label for="editCategory">Kategori</label>
              <select class="form-control" id="editCategory">
                <option value="weekday"${catVal === 'weekday' ? ' selected' : ''}>Hari Kerja</option>
                <option value="weekend"${catVal === 'weekend' ? ' selected' : ''}>Akhir Pekan</option>
                <option value="holiday"${catVal === 'holiday' ? ' selected' : ''}>Libur nasional</option><option value="cuti"${catVal === 'cuti' ? ' selected' : ''}>Cuti</option>
              </select>
            </div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="editStartHour">Jam Mulai (24 jam)</label>
              <div class="time-picker-24">
                <select class="form-control" id="editStartHour" aria-label="Jam mulai">${buildHourOptions(sh || '17')}</select>
                <span class="time-sep">:</span>
                <select class="form-control" id="editStartMin" aria-label="Menit mulai">${buildMinOptions(sm || '00')}</select>
              </div>
            </div>
            <div class="form-group">
              <label for="editEndHour">Jam Selesai (24 jam)</label>
              <div class="time-picker-24">
                <select class="form-control" id="editEndHour" aria-label="Jam selesai">${buildHourOptions(eh || '19')}</select>
                <span class="time-sep">:</span>
                <select class="form-control" id="editEndMin" aria-label="Menit selesai">${buildMinOptions(em || '00')}</select>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label for="editActivity">Kegiatan / Deskripsi</label>
            <input type="text" class="form-control" id="editActivity" value="${esc(entry.activity || '')}" placeholder="Deskripsi pekerjaan">
          </div>
          <div class="pay-preview" style="margin-bottom:4px;">
            <div>
              <div class="pay-preview-label">Total Jam · Estimasi</div>
              <span class="form-hint" id="editTotalHint" style="margin-top:2px;"></span>
            </div>
            <div class="pay-preview-value" id="editPayPreview" style="font-size:17px;">Rp 0</div>
          </div>
          <div class="modal-footer">
            <button class="btn btn-outline btn-sm" type="button" data-cancel>Batal</button>
            <button class="btn btn-primary btn-sm" type="submit">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(overlay);
    overlay.querySelector('form').addEventListener('input', () => formDirty = true);
    const close = () => { if (canLeave()) { formDirty = false; overlay.remove(); } };
    const updatePreview = () => {
      const s = getTime24('editStart');
      const e = getTime24('editEnd');
      const total = s && e ? netHours(s,e,entry.pauseMinutes) : 0;
      const cat = overlay.querySelector('#editCategory').value;
      const currentSettings = getSettings();
      const unchanged = compactDate(byId('editDate').value) === entry.date &&
        cat === entry.category && s === entry.startTime && e === entry.endTime;
      const pay = unchanged ? getEffectivePay(entry,currentSettings) : computeEntryPay(total, cat, salaryAt(byId('editDate').value,currentSettings,entry), Number(currentSettings.defaultRate) || 0);
      overlay.querySelector('#editTotalHint').textContent = hoursText(total) + (entry.pauseMinutes ? ' setelah jeda '+entry.pauseMinutes+' menit' : '');
      overlay.querySelector('#editPayPreview').textContent = isPayHidden() ? 'Rp ••••••' : 'Rp ' + pay.toLocaleString('id-ID');
    };

    overlay.querySelector('#editDate').addEventListener('change', (ev) => {
      const catSel = overlay.querySelector('#editCategory');
      if (catSel.value !== 'cuti') catSel.value = detectCategoryFromISO(ev.target.value);
      updatePreview();
    });
    ['editCategory', 'editStartHour', 'editStartMin', 'editEndHour', 'editEndMin'].forEach(elId => {
      overlay.querySelector('#' + elId).addEventListener('change', updatePreview);
    });
    updatePreview();

    overlay.querySelector('#editOvertimeForm').onsubmit = async (ev) => {
      ev.preventDefault();
      const newDate = overlay.querySelector('#editDate').value;
      const newCat = overlay.querySelector('#editCategory').value;
      const newStart = getTime24('editStart');
      const newEnd = getTime24('editEnd');
      const newActivity = overlay.querySelector('#editActivity').value.trim();

      if (!newDate) { toast('Tanggal harus diisi', 'error'); return; }
      const newTotal = netHours(newStart,newEnd,entry.pauseMinutes);
      if (newTotal <= 0) { toast('Durasi aktif harus lebih dari nol', 'error'); return; }
      if (newTotal > 24) { toast('Durasi tidak valid', 'error'); return; }

      const newDateKey = newDate.replace(/-/g, '');
      const others = getOvertime().filter(o => String(o.id) !== String(id));
      const sameDay = others.filter(o => o.date === newDateKey);
      if (sameDay.some(o => o.startTime === newStart && o.endTime === newEnd)) {
        toast('Lembur dengan jam yang sama sudah ada', 'error'); return;
      }
      if (others.some(o => overlapsEntry(newDateKey, newStart, newEnd, o))) {
        toast('Waktu bertabrakan dengan lembur lain', 'error'); return;
      }

      const currentSettings = getSettings();
      const baseSalary = salaryAt(newDateKey,currentSettings,entry);
      const legacyRate = Number(currentSettings.defaultRate) || 0;
      const unchanged = newDateKey === entry.date && newCat === entry.category &&
        newStart === entry.startTime && newEnd === entry.endTime;
      const newPay = unchanged ? getEffectivePay(entry,currentSettings)
        : computeEntryPay(newTotal, newCat, baseSalary, legacyRate);

      const updated = {
        ...entry,
        date: newDateKey,
        category: newCat,
        startTime: newStart,
        endTime: newEnd,
        activity: newActivity,
        baseSalary,
        totalHours: newTotal,
        pay: newPay
      };
      const all = getOvertime().map(o => String(o.id) === String(id) ? updated : o);
      await saveOvertime(all);
      formDirty = false;
      toast('Lembur berhasil diperbarui', 'success');
      close();
      if (typeof onSaved === 'function') onSaved(newDateKey);
    };

    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) close(); });
    overlay.querySelector('.modal-close').onclick = close;
    overlay.querySelector('[data-cancel]').onclick = close;
    overlay.querySelector('#editDate').focus();
  }

  function updateStats() {
    const settings = getSettings();
    const overtime = getOvertime();
    const cs = document.getElementById('calStats');
    if (!cs) return;
    if (viewMode === 'week') {
      const d = new Date(currentDate); d.setDate(d.getDate() - d.getDay());
      const weekStart = getLocalDateKey(d);
      d.setDate(d.getDate() + 6);
      const weekEnd = getLocalDateKey(d);
      const we = overtime.filter(o => o.date >= weekStart && o.date <= weekEnd);
      const th = we.reduce((s, e) => s + (Number(e.totalHours) || 0), 0);
      const tp = we.reduce((s, e) => s + getEffectivePay(e, settings), 0);
      cs.innerHTML = `<span class="cal-stat">Minggu ini: <strong>${we.length}</strong> lembur</span><span class="cal-stat">Total: <strong>${th.toFixed(1)}</strong> jam</span>` + `<span class="cal-stat">Uang: ${calendarPay(tp)}</span>`;
      return;
    }
    const monthKey = currentDate.getFullYear() + String(currentDate.getMonth() + 1).padStart(2, '0');
    const me = overtime.filter(o => o.date && o.date.slice(0, 6) === monthKey);
    const th = me.reduce((s, e) => s + (Number(e.totalHours) || 0), 0);
    const tp = me.reduce((s, e) => s + getEffectivePay(e, settings), 0);
    const days = new Set(me.map(o => o.date)).size;
    cs.innerHTML = `<span class="cal-stat">Bulan ini: <strong>${me.length}</strong> lembur</span><span class="cal-stat">Total: <strong>${th.toFixed(1)}</strong> jam</span><span class="cal-stat">Hari: <strong>${days}</strong></span>` + `<span class="cal-stat">Uang: ${calendarPay(tp)}</span>`;
  }

  // --- Riwayat ---
  let riwayatPage = 1;
  function renderRiwayat() {
    const overtime = getOvertime();
    const eye = byId('historyPay');
    const hidden = isPayHidden();
    eye.innerHTML = hidden ? EYE_SVG : EYE_OFF_SVG;
    eye.title = hidden ? 'Tampilkan nominal' : 'Sembunyikan nominal';
    eye.setAttribute('aria-label',eye.title);
    const mf = document.getElementById('filterMonth');
    const prevMonthVal = mf ? mf.value : '';
    if (mf) {
      const months = Array.from(new Set(overtime.map(o => o.date ? String(o.date).slice(0, 6) : '').filter(Boolean))).sort().reverse();
      mf.innerHTML = '<option value="">Semua Bulan</option>';
      months.forEach(m => {
        const d = new Date(parseInt(m.slice(0, 4), 10), parseInt(m.slice(4, 6), 10) - 1, 1);
        const opt = document.createElement('option');
        opt.value = m;
        opt.textContent = d.toLocaleString('id-ID', { month: 'long', year: 'numeric' });
        mf.appendChild(opt);
      });
      mf.value = months.includes(prevMonthVal) ? prevMonthVal : '';
    }

    const monthFilter = mf ? mf.value : '';
    const catFilter = document.getElementById('filterCat')?.value || '';
    const search = (document.getElementById('filterSearch')?.value || '').toLowerCase().trim();

    let filtered = overtime.slice();
    if (monthFilter) filtered = filtered.filter(o => o.date && String(o.date).slice(0, 6) === monthFilter);
    if (catFilter) filtered = filtered.filter(o => o.category === catFilter);
    if (search) {
      filtered = filtered.filter(o => (o.activity || '').toLowerCase().includes(search));
    }
    const order = byId('sortOrder').value;
    const rates = getSettings();
    filtered.sort((a,b) => order === 'long' ? b.totalHours - a.totalHours :
      order === 'pay' ? getEffectivePay(b,rates) - getEffectivePay(a,rates) :
      (order === 'old' ? 1 : -1) * (a.date+a.startTime).localeCompare(b.date+b.startTime));

    const perPage = 15;
    const totalPages = Math.ceil(filtered.length / perPage) || 1;
    if (riwayatPage > totalPages) riwayatPage = totalPages;
    if (riwayatPage < 1) riwayatPage = 1;
    const start = (riwayatPage - 1) * perPage;
    const pageData = filtered.slice(start, start + perPage);
    const tbody = document.getElementById('riwayatBody');
    if (!tbody) return;

    const settings = getSettings();
    tbody.innerHTML = pageData.length ? pageData.map(o => {
      const safeBadge = BADGE_CLASS[o.category] || 'badge-weekday';
      const safeCatLabel = esc(CAT_LABELS[o.category] || o.category);
      const payVal = getEffectivePay(o, settings);
      const tStart = esc(normalizeTime24(o.startTime));
      const tEnd = esc(normalizeTime24(o.endTime));
      return `
      <tr>
        <td class="num">${formatDateDisplay(o.date)}</td>
        <td class="num">${tStart}–${tEnd}${o.pauseMinutes ? ' · jeda '+Number(o.pauseMinutes)+'m' : ''}</td>
        <td class="num">${(Number(o.totalHours) || 0).toFixed(2)}j</td>
        <td><span class="badge ${safeBadge}">${safeCatLabel}</span></td>
        <td>${esc(o.activity) || '-'}</td>
        <td class="num">${money(payVal)}</td>
        <td>
          <div style="display:flex;gap:4px;justify-content:flex-end;">
            ${recalculateButton(o,payVal)}
            <button class="btn btn-sm" data-copy="${esc(o.id)}">Duplikat</button><button class="btn btn-outline btn-sm" data-edit-id="${esc(o.id)}">Edit</button>
            <button class="btn btn-danger-ghost btn-sm" data-delete-id="${esc(o.id)}">Hapus</button>
          </div>
        </td>
      </tr>`;
    }).join('') : '<tr><td colspan="7" class="empty-state"><p>Belum ada catatan yang cocok. Coba ubah filter atau tambahkan lembur.</p></td></tr>';

    let pagHtml = '';
    if (totalPages > 1) {
      for (let i = 1; i <= totalPages; i++) {
        pagHtml += `<button class="btn btn-sm ${i === riwayatPage ? 'btn-primary' : ''}" onclick="riwayatPage=${i};renderRiwayat()">${i}</button>`;
      }
    }
    const pag = document.getElementById('riwayatPag');
    if (pag) pag.innerHTML = pagHtml;
  }

  function refreshCalendarEntries() {
    const day = document.querySelector('[data-day-modal]')?.dataset.dayModal;
    render();
    if (day) showDay(day);
  }

  async function deleteEntry(id) {
    const confirmed = await customConfirm('Hapus data lembur ini?');
    if (!confirmed) return;
    const data = getOvertime();
    const deleted = data.find(o => String(o.id) === String(id));
    if (!deleted) return;
    const newData = data.filter(o => String(o.id) !== String(id));
    await saveOvertime(newData);
    offerUndo([deleted]);
    if (currentView === 'kalender') refreshCalendarEntries();
    else if (currentView === 'riwayat') renderRiwayat();
  }

  // --- Settings ---
  function syncSalaryVisibility() {
    const bs = document.getElementById('baseSalary');
    const eyeBtn = document.getElementById('salaryEyeToggle');
    const hidden = isPayHidden();
    if (bs) {
      bs.type = hidden ? 'password' : 'text';
      if (!hidden) bs.value = formatThousandsID(bs.value);
    }
    if (eyeBtn) {
      eyeBtn.innerHTML = hidden ? EYE_SVG : EYE_OFF_SVG;
      eyeBtn.setAttribute('aria-label', hidden ? 'Tampilkan gaji pokok' : 'Sembunyikan gaji pokok');
      eyeBtn.setAttribute('title', hidden ? 'Tampilkan' : 'Sembunyikan');
    }
    renderSalaries();
    updateFormulaPreview();
  }

  function updateFormulaPreview() {
    const salary = parseCurrencyID(document.getElementById('baseSalary')?.value);
    const hidden = isPayHidden();
    const hourly = salary > 0 ? Math.round(salary / 173) : 0;
    const wd2 = calcOvertimePay(2, 'weekday', salary);
    const we4 = calcOvertimePay(4, 'weekend', salary);
    const elH = document.getElementById('fpHourly');
    const elWd = document.getElementById('fpWeekday');
    const elWe = document.getElementById('fpWeekend');
    if (elH) elH.textContent = hidden ? 'Rp ••••••' : 'Rp ' + hourly.toLocaleString('id-ID');
    if (elWd) elWd.textContent = hidden ? 'Rp ••••••' : 'Rp ' + wd2.toLocaleString('id-ID');
    if (elWe) elWe.textContent = hidden ? 'Rp ••••••' : 'Rp ' + we4.toLocaleString('id-ID');
  }

  function loadSettings() {
    const s = getSettings();
    const un = document.getElementById('userName');
    const bs = document.getElementById('baseSalary');
    if (un) un.value = s.userName || '';
    if (bs) {
      bs.value = formatThousandsID(salaryAt(getLocalDateISO(), s)) || '';
      bs.addEventListener('input', () => {
        if (!isPayHidden()) {
          bs.value = formatThousandsID(bs.value);
        } else {
          bs.value = bs.value.replace(/\D/g, '');
        }
        updateFormulaPreview();
      });
    }
    syncSalaryVisibility();
  }

  async function handleSaveSettings() {
    const s = getSettings();
    s.userName = (document.getElementById('userName')?.value || '').trim();
    if (!collectSettings(s)) return;
    await persistSettings(s);
    formDirty = false;
    byId('baseSalary').dataset.edited = '';
    syncSalaryVisibility();
    toast('Pengaturan disimpan', 'success');
  }

  async function clearAllData() {
    const confirmed = await customConfirm('Hapus SEMUA data lembur, pengaturan (nama & gaji pokok), draft, dan preferensi dari browser ini? Tindakan ini tidak bisa dibatalkan.');
    if (!confirmed) return;
    await commitData({overtime:[], settings:{}, dirty:false});
    formDirty = false;
    sessionStorage.removeItem(tabDraftKey);
    localStorage.setItem('lemboor_reset',genId());
    [aboutKey, backupVersionsKey, 'lemboor_timer', 'draft_changed', STORAGE_KEYS.overtime, STORAGE_KEYS.settings, 'ea_draft', 'ea_last_backup', 'lemboor_theme', 'lemboor_hide_pay'].forEach(k => {
      try { localStorage.removeItem(k); } catch (e) {}
    });
    document.documentElement.removeAttribute('data-theme');
    refreshReminder();
    syncThemeUI();
    toast('Semua data & pengaturan berhasil dihapus', 'success');
    navigateTo('ringkasan');
  }

  // --- Import/Export ---
  function initExportMonths() {
    const sel = document.getElementById('exportMonth');
    if (!sel) return;
    const currentYM = getLocalDateKey().slice(0, 6);
    const monthsSet = new Set([currentYM]);
    getOvertime().forEach(o => {
      if (o.date && /^\d{6}/.test(String(o.date))) monthsSet.add(String(o.date).slice(0, 6));
    });
    const months = Array.from(monthsSet).sort().reverse();
    sel.innerHTML = '';
    months.forEach(ym => {
      const d = new Date(parseInt(ym.slice(0, 4), 10), parseInt(ym.slice(4, 6), 10) - 1, 1);
      const opt = document.createElement('option');
      opt.value = ym;
      opt.textContent = d.toLocaleString('id-ID', { month: 'long', year: 'numeric' });
      sel.appendChild(opt);
    });
    sel.value = currentYM;
  }

  async function exportBackup() {
    try {
      const {settings:s,overtime} = await latestData();
      const ym = document.getElementById('exportMonth')?.value || getLocalDateKey().slice(0, 6);
      exportToXlsx(overtime, undefined, s.userName || '', ym);
      toast('Export Excel (.xlsx) berhasil', 'success');
    } catch (err) {
      toast('Gagal membuat file Excel', 'error');
    }
  }

  // --- Keyboard shortcuts ---
  document.addEventListener('keydown', function(e) {
    if (document.querySelector('dialog[open]')) return;
    if (!byId('noticePanel').hidden && e.key === 'Escape') return closeNotices(true);
    if (e.key === 'Escape') {
      if (byId('cc-cancel')) return byId('cc-cancel').click();
      if (!byId('timerPanel').hidden) return byId('timerMinimize').click();
      if (byId('editOvertimeForm')) return byId('editOvertimeForm').closest('.modal-overlay').querySelector('.modal-close').click();
      document.querySelectorAll('.modal-overlay').forEach(m => m.remove());
      return;
    }
    if (document.querySelector('.modal-overlay')) return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
    if (e.key === 'n' || e.key === 'N') { openEntry(); }
    else if (e.key === 'ArrowLeft' && currentView === 'kalender') { prevPeriod(); }
    else if (e.key === 'ArrowRight' && currentView === 'kalender') { nextPeriod(); }
  });

  // --- Initial load ---
  startApp();
