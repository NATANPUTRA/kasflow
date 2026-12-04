(() => {
  const API = (window.APP_CONFIG?.apiBase || '/api').replace(/\/$/, '');
  const app = document.getElementById('app');

  const state = {
    token: localStorage.getItem('kasflow_token'),
    user: JSON.parse(localStorage.getItem('kasflow_user') || 'null'),
    page: 'dashboard',
    transactions: [],
    categories: [],
    users: [],
    dashboard: null,
    report: null,
    pageNo: 1,
    meta: null,
    filters: {},
    chart: null
  };

  let autoRefreshTimer = null;
  let autoRefreshBusy = false;

  // DARK MODE
  const savedTheme = localStorage.getItem('kasflow_theme') || 'light';

  function applyTheme(theme) {
    const selectedTheme = theme === 'dark' ? 'dark' : 'light';

    document.documentElement.setAttribute('data-theme', selectedTheme);
    localStorage.setItem('kasflow_theme', selectedTheme);

    const button = document.getElementById('theme-toggle');

    if (button) {
      button.innerHTML = selectedTheme === 'dark'
        ? '<i class="bi bi-sun"></i>'
        : '<i class="bi bi-moon-stars"></i>';

      button.title = selectedTheme === 'dark'
        ? 'Aktifkan mode terang'
        : 'Aktifkan mode gelap';
    }
  }

  function toggleTheme() {
    const currentTheme =
      document.documentElement.getAttribute('data-theme') || 'light';

    applyTheme(currentTheme === 'dark' ? 'light' : 'dark');
  }

  applyTheme(savedTheme);

  const money = n => new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0
  }).format(Number(n || 0));

  const formatAmount = value => {
    const digits = String(value ?? '').replace(/\D/g, '');
    return digits ? Number(digits).toLocaleString('id-ID') : '';
  };

  const dateFmt = d => d
    ? new Date(`${d}T00:00:00`).toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      })
    : '-';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

  const isAdmin = () => state.user?.role === 'admin';

  const initials = s => (s || 'U')
    .split(' ')
    .map(x => x[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  const toast = (message, error = false) => {
    const el = document.createElement('div');
    el.className = 'toast' + (error ? ' error' : '');
    el.textContent = message;
    document.getElementById('toast-root').append(el);
    setTimeout(() => el.remove(), 3400);
  };

  // Membandingkan data tanpa mengubah referensi state.
  function sameData(a, b) {
    return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
  }

  async function api(path, options = {}) {
    const headers = {
      'Accept': 'application/json',
      ...(options.headers || {})
    };

    if (state.token) {
      headers.Authorization = `Bearer ${state.token}`;
    }

    if (!(options.body instanceof FormData) && options.body) {
      headers['Content-Type'] = 'application/json';
    }

    const res = await fetch(`${API}${path}`, {
      ...options,
      headers
    });

    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('application/json')
      ? await res.json()
      : await res.blob();

    if (!res.ok) {
      if (res.status === 401 && state.token) {
        logout(false);
      }

      throw new Error(data?.message || `Request gagal (${res.status})`);
    }

    return data;
  }

  const getData = x => x?.data ?? x;

  function loginView() {
    app.innerHTML = `<div class="login-screen">
      <section class="login-art">
        <div class="brand">
          <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
          <div class="brand-name">Kas<span>Flow</span></div>
        </div>
        <div>
          <h1>Kelola keuangan perusahaan dengan lebih teratur.</h1>
          <p>Catat pemasukan, pengeluaran, dan bukti transaksi dalam satu sistem yang mudah digunakan.</p>
        </div>
        <small>© ${new Date().getFullYear()} KasFlow · Sistem Keuangan Internal</small>
      </section>

      <section class="login-form-side">
        <form class="login-box" id="login-form">
          <div class="brand" style="padding:0 0 28px">
            <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
            <div class="brand-name">Kas<span>Flow</span></div>
          </div>

          <h2>Selamat datang</h2>
          <p>Masuk untuk melanjutkan ke dashboard.</p>

          <div class="form-group">
            <label>Email</label>
            <input class="field" type="email" name="email"
              placeholder="nama@perusahaan.com" required
              autocomplete="username">
          </div>

          <div class="form-group">
            <label>Password</label>
            <input class="field" type="password" name="password"
              placeholder="Masukkan password" required
              autocomplete="current-password">
          </div>

          <button class="btn btn-primary" type="submit">
            <i class="bi bi-box-arrow-in-right"></i> Masuk ke sistem
          </button>

          <div class="login-note">
            Gunakan akun yang telah dibuat oleh administrator.<br>
            Jika belum memiliki akun, hubungi admin perusahaan.
          </div>
        </form>
      </section>
    </div>`;

    document.getElementById('login-form').addEventListener('submit', async e => {
      e.preventDefault();

      const btn = e.currentTarget.querySelector('button');
      btn.disabled = true;
      btn.textContent = 'Memproses...';

      try {
        const fd = new FormData(e.currentTarget);

        const res = await api('/login', {
          method: 'POST',
          body: JSON.stringify({
            email: fd.get('email'),
            password: fd.get('password'),
            device_name: 'KasFlow Web'
          })
        });

        const d = getData(res);

        state.token = d.token;
        state.user = d.user;
        state.page = 'dashboard';

        localStorage.setItem('kasflow_token', state.token);
        localStorage.setItem('kasflow_user', JSON.stringify(state.user));

        await renderShell();
        startAutoRefresh();

        toast('Login berhasil. Selamat datang!');
      } catch (err) {
        toast(err.message, true);
        btn.disabled = false;
        btn.innerHTML = '<i class="bi bi-box-arrow-in-right"></i> Masuk ke sistem';
      }
    });
  }

  function navItems() {
    const base = [
      ['dashboard', 'grid-1x2', 'Dashboard'],
      ['transactions', 'arrow-left-right', 'Transaksi']
    ];

    if (isAdmin()) {
      base.push(
        ['categories', 'tags', 'Kategori'],
        ['users', 'people', 'Pengguna'],
        ['reports', 'bar-chart-line', 'Laporan']
      );
    }

    return base;
  }

  function shell() {
    const name = esc(state.user?.name || 'Pengguna');

    return `<div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
          <div class="brand-name">Kas<span>Flow</span></div>
        </div>

        <div class="nav-label">MENU UTAMA</div>

        <nav class="nav-list">
          ${navItems().map(([id, icon, label]) => `
            <a href="#${id}"
              class="nav-link ${state.page === id ? 'active' : ''}"
              data-page="${id}">
              <i class="bi bi-${icon}"></i>${label}
            </a>
          `).join('')}
        </nav>

        <div class="sidebar-bottom">
          <div class="user-mini">
            <div class="avatar">${initials(name)}</div>

            <div style="min-width:0;flex:1">
              <strong>${name}</strong>
              <small>${isAdmin() ? 'Administrator' : 'Karyawan'}</small>
            </div>

            <button class="icon-btn" id="logout-btn" title="Keluar">
              <i class="bi bi-box-arrow-right"></i>
            </button>
          </div>
        </div>
      </aside>

      <div class="overlay" id="overlay"></div>

      <main class="main">
        <header class="topbar">
          <div class="top-left">
            <button class="icon-btn mobile-menu" id="menu-btn">
              <i class="bi bi-list"></i>
            </button>

            <div>
              <div class="page-heading">${pageTitle()}</div>
              <div class="page-sub">Sistem informasi pemasukan dan pengeluaran</div>
            </div>
          </div>

          <div class="top-actions">
            <span class="hide-mobile" style="font-size:11px;color:var(--muted)">
              ${new Date().toLocaleDateString('id-ID', {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
                year: 'numeric'
              })}
            </span>

            <button class="icon-btn" id="theme-toggle"
              title="Aktifkan mode gelap" aria-label="Ganti tema">
              <i class="bi bi-moon-stars"></i>
            </button>

            <div class="user-mini">
              <div class="avatar">${initials(name)}</div>
              <div>
                <strong>${name}</strong>
                <small>${isAdmin() ? 'Admin' : 'Karyawan'}</small>
              </div>
            </div>
          </div>
        </header>

        <section class="content" id="page-content">
          <div class="empty-state">
            <i class="bi bi-arrow-repeat"></i>
            <strong>Memuat data...</strong>
          </div>
        </section>
      </main>
    </div>`;
  }

  function pageTitle() {
    return ({
      dashboard: 'Dashboard',
      transactions: 'Transaksi',
      categories: 'Kategori',
      users: 'Pengguna',
      reports: 'Laporan'
    })[state.page] || 'Dashboard';
  }

  async function renderShell() {
    app.innerHTML = shell();
    bindShell();
    await renderPage();
  }

  function bindShell() {
    document.querySelectorAll('[data-page]').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        go(a.dataset.page);
      });
    });

    document.getElementById('logout-btn')?.addEventListener('click', () => logout());

    document.getElementById('theme-toggle')?.addEventListener('click', toggleTheme);
    applyTheme(localStorage.getItem('kasflow_theme') || 'light');

    document.getElementById('menu-btn')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('overlay').classList.add('show');
    });

    document.getElementById('overlay')?.addEventListener('click', () => {
      document.getElementById('sidebar').classList.remove('open');
      document.getElementById('overlay').classList.remove('show');
    });
  }

  async function go(page) {
    if (!navItems().some(x => x[0] === page)) {
      page = 'dashboard';
    }

    state.page = page;
    state.pageNo = 1;

    history.replaceState(null, '', `#${page}`);

    await renderShell();
  }

  async function renderPage() {
    const root = document.getElementById('page-content');

    try {
      if (state.page === 'dashboard') {
        await dashboardPage(root);
      } else if (state.page === 'transactions') {
        await transactionsPage(root);
      } else if (state.page === 'categories') {
        await categoriesPage(root);
      } else if (state.page === 'users') {
        await usersPage(root);
      } else if (state.page === 'reports') {
        await reportsPage(root);
      }
    } catch (e) {
      if (root !== document.getElementById('page-content')) return;

      root.innerHTML = `
        <div class="panel empty-state">
          <i class="bi bi-exclamation-circle"></i>
          <strong>Data belum dapat dimuat</strong>
          <p>${esc(e.message)}</p>
          <button class="btn btn-light" onclick="location.reload()">Coba lagi</button>
        </div>`;
    }
  }

  async function loadDashboard() {
    const [dash, tx] = await Promise.all([
      api('/dashboard'),
      api('/transactions?per_page=6')
    ]);

    state.dashboard = getData(dash);
    state.transactions = getData(tx) || [];
  }

  function dashboardPage(root) {
    const pageAtStart = state.page;

    return loadDashboard().then(() => {
      if (
        state.page !== pageAtStart ||
        root !== document.getElementById('page-content')
      ) return;

      const d = state.dashboard || {};

      root.innerHTML = `
        <div class="welcome">
          <div>
            <h1>Halo, ${esc(state.user?.name?.split(' ')[0] || 'Pengguna')}! 👋</h1>
            <p>Berikut ringkasan keuangan ${isAdmin() ? 'perusahaan' : 'akun'} saat ini.</p>
          </div>
          <button class="btn btn-primary" id="quick-add">
            <i class="bi bi-plus-lg"></i> Catat transaksi
          </button>
        </div>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-top">
              Total Pemasukan
              <span class="stat-icon green"><i class="bi bi-arrow-down-left"></i></span>
            </div>
            <div class="stat-value">${money(d.total_income)}</div>
            <div class="stat-foot">Akumulasi pemasukan</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              Total Pengeluaran
              <span class="stat-icon red"><i class="bi bi-arrow-up-right"></i></span>
            </div>
            <div class="stat-value">${money(d.total_expense)}</div>
            <div class="stat-foot">Akumulasi pengeluaran</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              Saldo Bersih
              <span class="stat-icon blue"><i class="bi bi-wallet2"></i></span>
            </div>
            <div class="stat-value">${money(d.balance)}</div>
            <div class="stat-foot">Pemasukan dikurangi pengeluaran</div>
          </div>

          <div class="stat-card">
            <div class="stat-top">
              Jumlah Transaksi
              <span class="stat-icon gold"><i class="bi bi-receipt"></i></span>
            </div>
            <div class="stat-value">
              ${Number(d.total_transactions || 0).toLocaleString('id-ID')}
            </div>
            <div class="stat-foot">Total transaksi tercatat</div>
          </div>
        </div>

        <div class="dashboard-grid">
          <div class="panel">
            <div class="panel-head">
              <div>
                <div class="panel-title">Aktivitas transaksi</div>
                <div class="panel-sub">Ringkasan transaksi terbaru</div>
              </div>

              <div class="legend">
                <span><i class="dot" style="background:#45a77c"></i>Pemasukan</span>
                <span><i class="dot" style="background:#ed9a91"></i>Pengeluaran</span>
              </div>
            </div>

            <div class="chart-wrap" id="chart-area">
              ${chartMarkup(state.transactions)}
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div>
                <div class="panel-title">Akses cepat</div>
                <div class="panel-sub">Pilih aktivitas yang ingin dilakukan</div>
              </div>
            </div>

            <div class="quick-actions">
              <button class="quick-action" data-quick="income">
                <i class="bi bi-plus-circle"></i>
                <strong>Tambah pemasukan</strong>
                <small>Catat uang masuk</small>
              </button>

              <button class="quick-action" data-quick="expense">
                <i class="bi bi-dash-circle"></i>
                <strong>Tambah pengeluaran</strong>
                <small>Catat uang keluar</small>
              </button>

              <button class="quick-action" data-goto="transactions">
                <i class="bi bi-clock-history"></i>
                <strong>Riwayat transaksi</strong>
                <small>Lihat catatan transaksi</small>
              </button>

              <button class="quick-action"
                data-goto="${isAdmin() ? 'reports' : 'transactions'}">
                <i class="bi bi-file-earmark-bar-graph"></i>
                <strong>${isAdmin() ? 'Lihat laporan' : 'Aktivitas saya'}</strong>
                <small>${isAdmin() ? 'Ringkasan keuangan' : 'Riwayat aktivitas'}</small>
              </button>
            </div>
          </div>
        </div>

        <div class="panel table-panel">
          <div class="table-toolbar">
            <div>
              <div class="panel-title">Transaksi terbaru</div>
              <div class="panel-sub">Aktivitas keuangan yang baru dicatat</div>
            </div>

            <button class="btn btn-light btn-sm" id="see-all">
              Lihat semua <i class="bi bi-arrow-right"></i>
            </button>
          </div>

          ${transactionTable(state.transactions, false)}
        </div>`;

      document.getElementById('quick-add').onclick = () => openTransactionModal();

      document.getElementById('see-all').onclick = () => go('transactions');

      root.querySelectorAll('[data-quick]').forEach(b => {
        b.onclick = () => openTransactionModal(b.dataset.quick);
      });

      root.querySelectorAll('[data-goto]').forEach(b => {
        b.onclick = () => go(b.dataset.goto);
      });

      // Memasang event tombol bukti transaksi pada dashboard.
      bindTableActions(root);
    });
  }

  function chartMarkup(items) {
    if (!items?.length) {
      return `
        <div class="empty-state">
          <i class="bi bi-bar-chart"></i>
          <strong>Belum ada aktivitas</strong>
          <span>Grafik akan muncul setelah transaksi dicatat.</span>
        </div>`;
    }

    const months = [];
    const now = new Date();

    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);

      months.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: d.toLocaleDateString('id-ID', { month: 'short' }),
        income: 0,
        expense: 0
      });
    }

    items.forEach(t => {
      const m = months.find(x =>
        x.key === String(t.transaction_date || '').slice(0, 7)
      );

      if (m) {
        m[t.type === 'income' ? 'income' : 'expense'] += Number(t.amount || 0);
      }
    });

    const max = Math.max(
      1,
      ...months.flatMap(m => [m.income, m.expense])
    );

    return `
      <div class="chart-bars">
        ${months.map(m => `
          <div class="bar-group">
            <div class="bar-pair">
              <div class="bar income"
                style="height:${Math.max(2, m.income / max * 100)}%"
                title="${money(m.income)}"></div>

              <div class="bar expense"
                style="height:${Math.max(2, m.expense / max * 100)}%"
                title="${money(m.expense)}"></div>
            </div>

            <span class="bar-label">${m.label}</span>
          </div>
        `).join('')}
      </div>`;
  }

  async function transactionsPage(root) {
    const pageAtStart = state.page;

    const params = new URLSearchParams({
      per_page: 15,
      page: state.pageNo,
      ...state.filters
    });

    const res = await api(`/transactions?${params}`);

    if (
      state.page !== pageAtStart ||
      root !== document.getElementById('page-content')
    ) return;

    state.transactions = getData(res) || [];
    state.meta = res.meta || null;

    root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Transaksi</h1>
          <p>
            ${isAdmin()
              ? 'Pantau dan kelola seluruh transaksi perusahaan.'
              : 'Catat dan pantau transaksi yang kamu buat.'}
          </p>
        </div>

        <button class="btn btn-primary" id="add-transaction">
          <i class="bi bi-plus-lg"></i> Tambah transaksi
        </button>
      </div>

      <div class="panel table-panel">
        <div class="table-toolbar">
          <div>
            <div class="panel-title">Daftar transaksi</div>
            <div class="panel-sub">
              ${state.meta?.total ?? state.transactions.length} transaksi ditemukan
            </div>
          </div>

          <div class="filters">
            <input class="field" id="filter-start" type="date"
              aria-label="Dari tanggal"
              value="${esc(state.filters.start_date || '')}">

            <input class="field" id="filter-end" type="date"
              aria-label="Sampai tanggal"
              value="${esc(state.filters.end_date || '')}">

            <select class="select" id="filter-type">
              <option value="">Semua jenis</option>
              <option value="income" ${state.filters.type === 'income' ? 'selected' : ''}>
                Pemasukan
              </option>
              <option value="expense" ${state.filters.type === 'expense' ? 'selected' : ''}>
                Pengeluaran
              </option>
            </select>

            <button class="btn btn-light btn-sm" id="apply-filter">Filter</button>
            <button class="btn btn-light btn-sm" id="reset-filter">Reset</button>
          </div>
        </div>

        ${transactionTable(state.transactions, true)}

        <div class="pagination">
          <button id="prev-page"
            ${!state.meta || state.meta.current_page <= 1 ? 'disabled' : ''}>
            Sebelumnya
          </button>

          <span>
            Halaman ${state.meta?.current_page || 1}
            dari ${state.meta?.last_page || 1}
          </span>

          <button id="next-page"
            ${!state.meta || state.meta.current_page >= state.meta.last_page ? 'disabled' : ''}>
            Selanjutnya
          </button>
        </div>
      </div>`;

    document.getElementById('add-transaction').onclick = () => openTransactionModal();

    document.getElementById('apply-filter').onclick = () => {
      state.filters = {
        start_date: document.getElementById('filter-start').value,
        end_date: document.getElementById('filter-end').value,
        type: document.getElementById('filter-type').value
      };

      state.pageNo = 1;
      transactionsPage(root).catch(e => toast(e.message, true));
    };

    document.getElementById('reset-filter').onclick = () => {
      state.filters = {};
      state.pageNo = 1;
      transactionsPage(root).catch(e => toast(e.message, true));
    };

    document.getElementById('prev-page').onclick = () => {
      if (state.pageNo > 1) {
        state.pageNo--;
        transactionsPage(root).catch(e => toast(e.message, true));
      }
    };

    document.getElementById('next-page').onclick = () => {
      if (state.pageNo < (state.meta?.last_page || 1)) {
        state.pageNo++;
        transactionsPage(root).catch(e => toast(e.message, true));
      }
    };

    bindTableActions(root);
  }

  function transactionTable(items, actions) {
    if (!items?.length) {
      return `
        <div class="empty-state">
          <i class="bi bi-receipt"></i>
          <strong>Belum ada transaksi</strong>
          <span>Transaksi yang dicatat akan tampil di sini.</span>
        </div>`;
    }

    return `
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Tanggal</th>
              <th>Jenis</th>
              <th>Keterangan</th>
              ${isAdmin() ? '<th>Dibuat oleh</th>' : ''}
              <th>Kategori</th>
              <th>Nominal</th>
              <th>Bukti</th>
              ${actions && isAdmin() ? '<th>Aksi</th>' : ''}
            </tr>
          </thead>

          <tbody>
            ${items.map(t => `
              <tr>
                <td>${dateFmt(t.transaction_date)}</td>

                <td>
                  <span class="type-pill ${t.type}">
                    <i class="bi bi-${t.type === 'income' ? 'arrow-down-left' : 'arrow-up-right'}"></i>
                    ${t.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                  </span>
                </td>

                <td><strong>${esc(t.description || '-')}</strong></td>

                ${isAdmin()
                  ? `<td>${esc(t.user?.name || t.user_name || '-')}</td>`
                  : ''}

                <td>${esc(t.category?.name || t.category_name || '-')}</td>

                <td class="${t.type === 'income' ? 'amount-income' : 'amount-expense'}">
                  ${t.type === 'income' ? '+' : '−'} ${money(t.amount)}
                </td>

                <td>
                  ${Number(t.proofs_count || t.proofs?.length || 0) > 0 || t.has_proof
                    ? `<button class="proof-link" data-proof="${t.id}">
                        <i class="bi bi-image"></i> Lihat
                      </button>`
                    : '<span style="color:#aab4ad">Belum ada</span>'}
                </td>

                ${actions && isAdmin()
                  ? `<td>
                      <button class="btn btn-light btn-sm" data-edit-tx="${t.id}">
                        <i class="bi bi-pencil"></i>
                      </button>

                      <button class="btn btn-danger btn-sm" data-delete-tx="${t.id}">
                        <i class="bi bi-trash"></i>
                      </button>
                    </td>`
                  : ''}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>`;
  }

  // Event delegation: listener tetap aktif meskipun tabel diganti
  // oleh auto-refresh atau halaman dirender ulang.
  function bindTableActions(root) {
    if (!root || root.dataset.tableActionsBound === 'true') return;

    root.dataset.tableActionsBound = 'true';

    root.addEventListener('click', event => {
      const target = event.target instanceof Element
        ? event.target
        : event.target.parentElement;

      if (!target) return;

      const proofButton = target.closest('[data-proof]');
      if (proofButton && root.contains(proofButton)) {
        event.preventDefault();
        showProof(proofButton.dataset.proof);
        return;
      }

      const editButton = target.closest('[data-edit-tx]');
      if (editButton && root.contains(editButton)) {
        event.preventDefault();
        editTransaction(editButton.dataset.editTx);
        return;
      }

      const deleteButton = target.closest('[data-delete-tx]');
      if (deleteButton && root.contains(deleteButton)) {
        event.preventDefault();
        deleteTransaction(deleteButton.dataset.deleteTx);
      }
    });
  }

  async function getCategories() {
    const r = await api('/categories');
    state.categories = getData(r) || [];
    return state.categories;
  }

  async function categoriesPage(root) {
    const pageAtStart = state.page;
    const cats = await getCategories();

    if (
      state.page !== pageAtStart ||
      root !== document.getElementById('page-content')
    ) return;

    root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Kategori</h1>
          <p>Kelola kategori pemasukan dan pengeluaran.</p>
        </div>

        <button class="btn btn-primary" id="add-category">
          <i class="bi bi-plus-lg"></i> Tambah kategori
        </button>
      </div>

      <div class="panel table-panel">
        <div class="table-toolbar">
          <div>
            <div class="panel-title">Daftar kategori</div>
            <div class="panel-sub">${cats.length} kategori tersedia</div>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama kategori</th>
                <th>Jenis</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              ${cats.map(c => `
                <tr>
                  <td><strong>${esc(c.name)}</strong></td>
                  <td>${c.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}</td>
                  <td>
                    <span class="status-pill ${c.is_active ? 'active' : 'inactive'}">
                      ${c.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-light btn-sm" data-edit-cat="${c.id}">
                      <i class="bi bi-pencil"></i> Edit
                    </button>

                    <button class="btn btn-danger btn-sm" data-delete-cat="${c.id}">
                      <i class="bi bi-trash"></i>
                    </button>
                  </td>
                </tr>
              `).join('') || '<tr><td colspan="4">Belum ada kategori</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById('add-category').onclick = () => openCategoryModal();

    root.querySelectorAll('[data-edit-cat]').forEach(b => {
      b.onclick = () => openCategoryModal(
        cats.find(c => c.id == b.dataset.editCat)
      );
    });

    root.querySelectorAll('[data-delete-cat]').forEach(b => {
      b.onclick = () => deleteCategory(b.dataset.deleteCat);
    });
  }

  async function usersPage(root) {
    const pageAtStart = state.page;
    const r = await api('/users');

    if (
      state.page !== pageAtStart ||
      root !== document.getElementById('page-content')
    ) return;

    state.users = getData(r) || [];

    root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Pengguna</h1>
          <p>Kelola akun admin dan karyawan yang dapat mengakses sistem.</p>
        </div>

        <button class="btn btn-primary" id="add-user">
          <i class="bi bi-person-plus"></i> Tambah pengguna
        </button>
      </div>

      <div class="panel table-panel">
        <div class="table-toolbar">
          <div>
            <div class="panel-title">Daftar pengguna</div>
            <div class="panel-sub">${state.users.length} akun terdaftar</div>
          </div>
        </div>

        <div class="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>

            <tbody>
              ${state.users.map(u => `
                <tr>
                  <td><strong>${esc(u.name)}</strong></td>
                  <td>${esc(u.email)}</td>
                  <td>${u.role === 'admin' ? 'Administrator' : 'Karyawan'}</td>
                  <td>
                    <span class="status-pill ${u.is_active ? 'active' : 'inactive'}">
                      ${u.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </td>
                  <td>
                    <button class="btn btn-light btn-sm" data-edit-user="${u.id}">
                      <i class="bi bi-pencil"></i> Edit
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>`;

    document.getElementById('add-user').onclick = () => openUserModal();

    root.querySelectorAll('[data-edit-user]').forEach(b => {
      b.onclick = () => openUserModal(
        state.users.find(u => u.id == b.dataset.editUser)
      );
    });
  }

  async function reportsPage(root) {
    const pageAtStart = state.page;
    const p = new URLSearchParams({});

    if (state.filters.start_date) {
      p.set('start_date', state.filters.start_date);
    }

    if (state.filters.end_date) {
      p.set('end_date', state.filters.end_date);
    }

    if (state.filters.type) {
      p.set('type', state.filters.type);
    }

    const r = await api(`/reports?${p}`);

    if (
      state.page !== pageAtStart ||
      root !== document.getElementById('page-content')
    ) return;

    state.report = getData(r);

    const s = state.report?.summary || {};
    const tx = state.report?.transactions || [];

    root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Laporan keuangan</h1>
          <p>Ringkasan dan daftar transaksi perusahaan berdasarkan periode.</p>
        </div>

        <button class="btn btn-light" id="export-report">
          <i class="bi bi-download"></i> Ekspor CSV
        </button>
      </div>

      <div class="panel" style="margin-bottom:17px">
        <div class="filters">
          <div class="form-group">
            <label>Dari tanggal</label>
            <input class="field" id="report-start" type="date"
              value="${esc(state.filters.start_date || '')}">
          </div>

          <div class="form-group">
            <label>Sampai tanggal</label>
            <input class="field" id="report-end" type="date"
              value="${esc(state.filters.end_date || '')}">
          </div>

          <div class="form-group">
            <label>Jenis transaksi</label>
            <select class="select" id="report-type">
              <option value="">Semua jenis</option>
              <option value="income" ${state.filters.type === 'income' ? 'selected' : ''}>
                Pemasukan
              </option>
              <option value="expense" ${state.filters.type === 'expense' ? 'selected' : ''}>
                Pengeluaran
              </option>
            </select>
          </div>

          <button class="btn btn-primary" id="run-report">
            Tampilkan laporan
          </button>

          <button class="btn btn-light" id="clear-report">
            Reset
          </button>
        </div>
      </div>

      <div class="report-summary">
        <div class="report-box">
          <small>Total pemasukan</small>
          <strong class="amount-income">${money(s.total_income)}</strong>
        </div>

        <div class="report-box">
          <small>Total pengeluaran</small>
          <strong class="amount-expense">${money(s.total_expense)}</strong>
        </div>

        <div class="report-box">
          <small>Saldo bersih</small>
          <strong>${money(s.balance)}</strong>
        </div>
      </div>

      <div class="panel table-panel">
        <div class="table-toolbar">
          <div>
            <div class="panel-title">Rincian transaksi</div>
            <div class="panel-sub">${tx.length} transaksi dalam laporan</div>
          </div>
        </div>

        ${transactionTable(tx, false)}
      </div>`;

    document.getElementById('run-report').onclick = () => {
      state.filters = {
        start_date: document.getElementById('report-start').value,
        end_date: document.getElementById('report-end').value,
        type: document.getElementById('report-type').value
      };

      reportsPage(root).catch(e => toast(e.message, true));
    };

    document.getElementById('clear-report').onclick = () => {
      state.filters = {};
      reportsPage(root).catch(e => toast(e.message, true));
    };

    document.getElementById('export-report').onclick = () => exportCSV(tx);

    bindTableActions(root);
  }

  function exportCSV(rows) {
    const head = [
      'Tanggal',
      'Jenis',
      'Keterangan',
      'Kategori',
      'Pengguna',
      'Nominal'
    ];

    const lines = [
      head,
      ...rows.map(t => [
        t.transaction_date,
        t.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        t.description,
        t.category?.name || '',
        t.user?.name || '',
        t.amount
      ])
    ];

    const csv = '\uFEFF' + lines.map(row =>
      row.map(v =>
        '"' + String(v ?? '').replace(/"/g, '""') + '"'
      ).join(';')
    ).join('\n');

    const a = document.createElement('a');

    a.href = URL.createObjectURL(
      new Blob([csv], { type: 'text/csv;charset=utf-8' })
    );

    a.download = 'laporan-keuangan.csv';
    a.click();

    URL.revokeObjectURL(a.href);
  }

  function modal(title, body, submitLabel = 'Simpan') {
    const old = document.getElementById('modal-root');
    old?.remove();

    const wrap = document.createElement('div');
    wrap.id = 'modal-root';
    wrap.className = 'modal-backdrop';

    wrap.innerHTML = `
      <div class="modal-card">
        <div class="modal-head">
          <h3>${title}</h3>
          <button class="icon-btn" type="button" data-close>
            <i class="bi bi-x-lg"></i>
          </button>
        </div>

        <div class="modal-body">${body}</div>

        <div class="modal-foot">
          <button class="btn btn-light" type="button" data-close>Batal</button>
          <button class="btn btn-primary" type="button" id="modal-submit">
            ${submitLabel}
          </button>
        </div>
      </div>`;

    document.body.append(wrap);

    wrap.querySelectorAll('[data-close]').forEach(b => {
      b.onclick = () => wrap.remove();
    });

    wrap.addEventListener('click', e => {
      if (e.target === wrap) wrap.remove();
    });

    return wrap;
  }

  async function openTransactionModal(type = 'income', existing = null) {
    const cats = await getCategories();

    const m = modal(
      existing ? 'Edit transaksi' : 'Catat transaksi',
      `<form id="transaction-form" class="form-grid">

        <div class="form-group">
          <label>Jenis transaksi *</label>
          <select class="select" name="type" id="tx-type">
            <option value="income" ${type === 'income' ? 'selected' : ''}>
              Pemasukan
            </option>
            <option value="expense" ${type === 'expense' ? 'selected' : ''}>
              Pengeluaran
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Tanggal *</label>
          <input class="field" type="date" name="transaction_date"
            value="${esc(existing?.transaction_date || new Date().toISOString().slice(0, 10))}"
            required>
        </div>

        <div class="form-group">
          <label>Kategori *</label>
          <select class="select" name="category_id" id="tx-category" required>
            ${cats.filter(c => c.is_active && c.type === type).map(c =>
              `<option value="${c.id}" ${existing?.category_id == c.id ? 'selected' : ''}>
                ${esc(c.name)}
              </option>`
            ).join('')}
          </select>
        </div>

        <div class="form-group">
          <label>Nominal (Rp) *</label>
          <input class="field" type="text" id="tx-amount" name="amount"
            inputmode="numeric" autocomplete="off"
            placeholder="Contoh: 150.000"
            value="${esc(formatAmount(existing?.amount || ''))}" required>
        </div>

        <div class="form-group full">
          <label>Keterangan *</label>
          <textarea class="field" name="description"
            placeholder="Jelaskan transaksi..." required>${esc(existing?.description || '')}</textarea>
        </div>

        <div class="form-group full">
          <label>Foto bukti transaksi</label>

          <div style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0">
            <button type="button" class="btn btn-primary" id="choose-camera">
              <i class="bi bi-camera"></i> Ambil Foto
            </button>

            <button type="button" class="btn btn-light" id="choose-gallery">
              <i class="bi bi-images"></i> Pilih Galeri
            </button>
          </div>

          <input type="file" id="proof-gallery" accept="image/*" hidden>
          <input type="file" id="proof-camera"
            accept="image/*" capture="environment" hidden>

          <div id="camera-box" style="display:none;margin:12px 0">
            <video id="camera-preview" autoplay playsinline muted
              style="width:100%;max-height:300px;object-fit:contain;background:#111;border-radius:12px">
            </video>

            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">
              <button type="button" class="btn btn-primary" id="capture-photo">
                Ambil Foto
              </button>

              <button type="button" class="btn btn-light" id="switch-camera">
                Ganti Kamera
              </button>

              <button type="button" class="btn btn-light" id="close-camera">
                Tutup Kamera
              </button>
            </div>
          </div>

          <div id="proof-preview-box" style="display:none;margin-top:12px">
            <img id="proof-preview" alt="Preview foto"
              style="width:100%;max-height:260px;object-fit:contain;border-radius:12px;background:#f5f7f5">

            <button type="button" class="btn btn-danger btn-sm"
              id="remove-proof" style="margin-top:9px">
              <i class="bi bi-trash"></i> Hapus Foto
            </button>
          </div>

          <span class="hint">
            Pilih foto dari galeri atau ambil langsung menggunakan kamera.
          </span>
        </div>
      </form>`,
      'Simpan transaksi'
    );

    const form = m.querySelector('#transaction-form');
    const amountInput = m.querySelector('#tx-amount');
    const typeEl = m.querySelector('#tx-type');
    const categoryEl = m.querySelector('#tx-category');

    const galleryInput = m.querySelector('#proof-gallery');
    const cameraInput = m.querySelector('#proof-camera');

    const cameraBox = m.querySelector('#camera-box');
    const video = m.querySelector('#camera-preview');
    const previewBox = m.querySelector('#proof-preview-box');
    const preview = m.querySelector('#proof-preview');

    let selectedFile = null;
    let cameraStream = null;
    let previewUrl = null;
    let facingMode = 'environment';

    function stopCamera() {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
        cameraStream = null;
      }

      video.srcObject = null;
      cameraBox.style.display = 'none';
    }

    function clearPreview() {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        previewUrl = null;
      }
    }

    function showPreview(file) {
      if (!file || !file.type.startsWith('image/')) {
        toast('File harus berupa gambar.', true);
        return;
      }

      clearPreview();

      selectedFile = file;
      previewUrl = URL.createObjectURL(file);
      preview.src = previewUrl;
      previewBox.style.display = 'block';

      stopCamera();
    }

    function handleFile(input) {
      const file = input.files?.[0];

      if (file) {
        showPreview(file);
      }
    }

    function removePhoto() {
      selectedFile = null;
      galleryInput.value = '';
      cameraInput.value = '';

      clearPreview();
      preview.removeAttribute('src');
      previewBox.style.display = 'none';
    }

    amountInput.addEventListener('input', () => {
      amountInput.value = formatAmount(amountInput.value);
    });

    typeEl.addEventListener('change', () => {
      categoryEl.innerHTML = cats
        .filter(c => c.is_active && c.type === typeEl.value)
        .map(c => `<option value="${c.id}">${esc(c.name)}</option>`)
        .join('');
    });

    m.querySelector('#choose-gallery').addEventListener('click', () => {
      galleryInput.click();
    });

    m.querySelector('#choose-camera').addEventListener('click', async () => {
      if (!navigator.mediaDevices?.getUserMedia) {
        cameraInput.click();
        return;
      }

      try {
        stopCamera();

        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false
        });

        video.srcObject = cameraStream;
        cameraBox.style.display = 'block';

        await video.play();
      } catch (error) {
        stopCamera();

        if (
          error.name === 'NotAllowedError' ||
          error.name === 'PermissionDeniedError'
        ) {
          toast('Izin kamera ditolak. Periksa izin kamera browser.', true);
        } else {
          toast('Kamera langsung tidak tersedia. Membuka kamera perangkat...');
          cameraInput.click();
        }
      }
    });

    galleryInput.addEventListener('change', () => handleFile(galleryInput));
    cameraInput.addEventListener('change', () => handleFile(cameraInput));

    m.querySelector('#switch-camera').addEventListener('click', async () => {
      facingMode = facingMode === 'environment' ? 'user' : 'environment';

      stopCamera();

      try {
        cameraStream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facingMode } },
          audio: false
        });

        video.srcObject = cameraStream;
        cameraBox.style.display = 'block';

        await video.play();
      } catch (error) {
        stopCamera();
        toast('Kamera lain tidak tersedia.', true);
      }
    });

    m.querySelector('#close-camera').addEventListener('click', stopCamera);

    m.querySelector('#capture-photo').addEventListener('click', () => {
      if (!video.videoWidth || !video.videoHeight) {
        toast('Kamera belum siap.', true);
        return;
      }

      const canvas = document.createElement('canvas');
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;

      canvas.getContext('2d').drawImage(
        video,
        0,
        0,
        canvas.width,
        canvas.height
      );

      canvas.toBlob(blob => {
        if (!blob) {
          toast('Gagal mengambil foto.', true);
          return;
        }

        const file = new File(
          [blob],
          `bukti-transaksi-${Date.now()}.jpg`,
          { type: 'image/jpeg' }
        );

        showPreview(file);
      }, 'image/jpeg', 0.85);
    });

    m.querySelector('#remove-proof').addEventListener('click', removePhoto);

    m.querySelectorAll('[data-close]').forEach(button => {
      button.addEventListener('click', () => {
        stopCamera();
        clearPreview();
      });
    });

    m.addEventListener('click', event => {
      if (event.target === m) {
        stopCamera();
        clearPreview();
      }
    });

    m.querySelector('#modal-submit').addEventListener('click', async () => {
      if (!form.reportValidity()) return;

      const fd = new FormData(form);

      const payload = {
        type: fd.get('type'),
        transaction_date: fd.get('transaction_date'),
        category_id: Number(fd.get('category_id')),
        amount: Number(String(fd.get('amount') || '').replace(/\D/g, '')),
        description: fd.get('description')
      };

      const submitButton = m.querySelector('#modal-submit');
      submitButton.disabled = true;
      submitButton.textContent = 'Menyimpan...';

      try {
        let result;

        if (existing) {
          result = await api(`/transactions/${existing.id}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
        } else {
          result = await api('/transactions', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
        }

        const transaction = getData(result);
        const transactionId = existing?.id || transaction?.id;

        if (selectedFile && transactionId) {
          const proofData = new FormData();
          proofData.append('proof', selectedFile);

          await api(`/transactions/${transactionId}/proof`, {
            method: 'POST',
            body: proofData
          });
        }

        stopCamera();
        clearPreview();
        m.remove();

        toast('Transaksi berhasil disimpan.');

        await refreshCurrent();
      } catch (error) {
        toast(error.message, true);
        submitButton.disabled = false;
        submitButton.textContent = 'Simpan transaksi';
      }
    });
  }

  async function editTransaction(id) {
    try {
      const t = getData(await api(`/transactions/${id}`));
      openTransactionModal(t.type, t);
    } catch (e) {
      toast(e.message, true);
    }
  }

  async function deleteTransaction(id) {
    if (!confirm('Hapus transaksi ini? Tindakan ini tidak dapat dibatalkan.')) {
      return;
    }

    try {
      await api(`/transactions/${id}`, { method: 'DELETE' });
      toast('Transaksi dihapus.');
      await refreshCurrent();
    } catch (e) {
      toast(e.message, true);
    }
  }

  async function showProof(id) {
    try {
      const blob = await api(`/transactions/${id}/proof`);

      if (!(blob instanceof Blob)) {
        throw new Error('Format bukti transaksi dari server tidak sesuai.');
      }

      const url = URL.createObjectURL(blob);

      const m = modal(
        'Bukti transaksi',
        `<img src="${url}" alt="Bukti transaksi"
          style="width:100%;max-height:65vh;object-fit:contain;border-radius:12px;background:#f5f7f5">`,
        'Tutup'
      );

      m.querySelector('#modal-submit').onclick = () => {
        m.remove();
        URL.revokeObjectURL(url);
      };

      m.querySelectorAll('[data-close]').forEach(button => {
        button.addEventListener('click', () => URL.revokeObjectURL(url));
      });
    } catch (e) {
      toast(e.message, true);
    }
  }

  function openCategoryModal(cat = null) {
    const m = modal(
      cat ? 'Edit kategori' : 'Tambah kategori',
      `<form id="category-form" class="form-grid">
        <div class="form-group full">
          <label>Nama kategori *</label>
          <input class="field" name="name"
            value="${esc(cat?.name || '')}"
            placeholder="Contoh: Operasional" required>
        </div>

        <div class="form-group">
          <label>Jenis *</label>
          <select class="select" name="type">
            <option value="income" ${cat?.type === 'income' ? 'selected' : ''}>
              Pemasukan
            </option>
            <option value="expense" ${cat?.type === 'expense' ? 'selected' : ''}>
              Pengeluaran
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Status</label>
          <select class="select" name="is_active">
            <option value="1" ${cat?.is_active !== false ? 'selected' : ''}>
              Aktif
            </option>
            <option value="0" ${cat?.is_active === false ? 'selected' : ''}>
              Nonaktif
            </option>
          </select>
        </div>

        <div class="form-group full">
          <label>Deskripsi</label>
          <textarea class="field" name="description"
            placeholder="Deskripsi kategori">${esc(cat?.description || '')}</textarea>
        </div>
      </form>`
    );

    m.querySelector('#modal-submit').onclick = async () => {
      const f = m.querySelector('form');

      if (!f.reportValidity()) return;

      const fd = new FormData(f);

      const data = {
        name: fd.get('name'),
        type: fd.get('type'),
        is_active: fd.get('is_active') === '1',
        description: fd.get('description') || null
      };

      try {
        await api(cat ? `/categories/${cat.id}` : '/categories', {
          method: cat ? 'PUT' : 'POST',
          body: JSON.stringify(data)
        });

        m.remove();
        toast('Kategori berhasil disimpan.');

        await categoriesPage(document.getElementById('page-content'));
      } catch (e) {
        toast(e.message, true);
      }
    };
  }

  async function deleteCategory(id) {
    if (!confirm('Hapus kategori ini? Kategori yang sudah dipakai transaksi tidak dapat dihapus.')) {
      return;
    }

    try {
      await api(`/categories/${id}`, { method: 'DELETE' });
      toast('Kategori dihapus.');

      await categoriesPage(document.getElementById('page-content'));
    } catch (e) {
      toast(e.message, true);
    }
  }

  function openUserModal(user = null) {
    const m = modal(
      user ? 'Edit pengguna' : 'Tambah pengguna',
      `<form id="user-form" class="form-grid">
        <div class="form-group full">
          <label>Nama lengkap *</label>
          <input class="field" name="name"
            value="${esc(user?.name || '')}" required>
        </div>

        <div class="form-group full">
          <label>Email *</label>
          <input class="field" type="email" name="email"
            value="${esc(user?.email || '')}" required>
        </div>

        <div class="form-group">
          <label>Role *</label>
          <select class="select" name="role">
            <option value="employee" ${user?.role !== 'admin' ? 'selected' : ''}>
              Karyawan
            </option>
            <option value="admin" ${user?.role === 'admin' ? 'selected' : ''}>
              Admin
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Status</label>
          <select class="select" name="is_active">
            <option value="1" ${user?.is_active !== false ? 'selected' : ''}>
              Aktif
            </option>
            <option value="0" ${user?.is_active === false ? 'selected' : ''}>
              Nonaktif
            </option>
          </select>
        </div>

        <div class="form-group full">
          <label>Password ${user ? '(kosongkan jika tidak diubah)' : '*'}</label>
          <input class="field" type="password" name="password"
            ${user ? '' : 'required'}
            minlength="8" autocomplete="new-password">
        </div>
      </form>`
    );

    m.querySelector('#modal-submit').onclick = async () => {
      const f = m.querySelector('form');

      if (!f.reportValidity()) return;

      const fd = new FormData(f);

      const data = {
        name: fd.get('name'),
        email: fd.get('email'),
        role: fd.get('role'),
        is_active: fd.get('is_active') === '1'
      };

      if (fd.get('password')) {
        data.password = fd.get('password');
        data.password_confirmation = fd.get('password');
      }

      try {
        await api(user ? `/users/${user.id}` : '/users', {
          method: user ? 'PUT' : 'POST',
          body: JSON.stringify(data)
        });

        m.remove();
        toast('Data pengguna berhasil disimpan.');

        await usersPage(document.getElementById('page-content'));
      } catch (e) {
        toast(e.message, true);
      }
    };
  }

  // AUTO-REFRESH TANPA MEMBUAT ULANG TOMBOL JIKA DATA TIDAK BERUBAH.
  function startAutoRefresh() {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;

    if (!state.token) return;

    autoRefreshTimer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      if (autoRefreshBusy) return;
      if (document.getElementById('modal-root')) return;

      const currentPage = state.page;
      const root = document.getElementById('page-content');

      if (!root) return;

      const allowedPages = [
        'dashboard',
        'transactions',
        'categories',
        'users',
        'reports'
      ];

      if (!allowedPages.includes(currentPage)) return;

      if (
        !isAdmin() &&
        ['categories', 'users', 'reports'].includes(currentPage)
      ) {
        return;
      }

      // Jangan refresh saat pengguna sedang mengetik atau memilih filter.
      const active = document.activeElement;

      if (
        active &&
        root.contains(active) &&
        ['INPUT', 'SELECT', 'TEXTAREA'].includes(active.tagName)
      ) {
        return;
      }

      autoRefreshBusy = true;

      try {
        // DASHBOARD
        if (currentPage === 'dashboard') {
          const oldDashboard = JSON.stringify(state.dashboard ?? null);
          const oldTransactions = JSON.stringify(state.transactions ?? []);

          await loadDashboard();

          if (
            state.page !== currentPage ||
            root !== document.getElementById('page-content')
          ) return;

          const dashboardChanged =
            oldDashboard !== JSON.stringify(state.dashboard ?? null);

          const transactionsChanged =
            oldTransactions !== JSON.stringify(state.transactions ?? []);

          if (dashboardChanged) {
            const d = state.dashboard || {};
            const stats = root.querySelectorAll('.stat-value');

            if (stats.length >= 4) {
              stats[0].textContent = money(d.total_income);
              stats[1].textContent = money(d.total_expense);
              stats[2].textContent = money(d.balance);
              stats[3].textContent = Number(
                d.total_transactions || 0
              ).toLocaleString('id-ID');
            }
          }

          if (transactionsChanged) {
            const chart = root.querySelector('#chart-area');

            if (chart) {
              chart.innerHTML = chartMarkup(state.transactions);
            }

            const panel = root.querySelector('.table-panel');

            if (panel) {
              const oldTable = panel.querySelector(
                '.table-wrap, .empty-state'
              );

              const temp = document.createElement('div');

              temp.innerHTML = transactionTable(
                state.transactions,
                false
              );

              if (oldTable && temp.firstElementChild) {
                oldTable.replaceWith(temp.firstElementChild);
              }

              // Event tombol bukti dipasang lagi setelah tabel berubah.
              bindTableActions(root);
            }
          }
        }

        // TRANSAKSI
        else if (currentPage === 'transactions') {
          const params = new URLSearchParams({
            per_page: 15,
            page: state.pageNo,
            ...state.filters
          });

          const res = await api(`/transactions?${params}`);

          if (
            state.page !== currentPage ||
            root !== document.getElementById('page-content')
          ) return;

          const newTransactions = getData(res) || [];
          const newMeta = res.meta || null;

          const transactionsChanged =
            !sameData(state.transactions, newTransactions);

          const metaChanged =
            !sameData(state.meta, newMeta);

          state.transactions = newTransactions;
          state.meta = newMeta;

          const panel = root.querySelector('.table-panel');

          if (!panel) return;

          if (metaChanged) {
            const subtitle = panel.querySelector(
              '.table-toolbar .panel-sub'
            );

            if (subtitle) {
              subtitle.textContent =
                `${state.meta?.total ?? state.transactions.length} transaksi ditemukan`;
            }
          }

          if (transactionsChanged) {
            const oldTable = panel.querySelector(
              '.table-wrap, .empty-state'
            );

            const temp = document.createElement('div');

            temp.innerHTML = transactionTable(
              state.transactions,
              true
            );

            if (oldTable && temp.firstElementChild) {
              oldTable.replaceWith(temp.firstElementChild);
            }

            bindTableActions(root);
          }

          if (metaChanged) {
            const pagination = panel.querySelector('.pagination');

            if (pagination) {
              pagination.innerHTML = `
                <button id="prev-page"
                  ${!state.meta || state.meta.current_page <= 1 ? 'disabled' : ''}>
                  Sebelumnya
                </button>

                <span>
                  Halaman ${state.meta?.current_page || 1}
                  dari ${state.meta?.last_page || 1}
                </span>

                <button id="next-page"
                  ${!state.meta || state.meta.current_page >= state.meta.last_page ? 'disabled' : ''}>
                  Selanjutnya
                </button>
              `;

              pagination.querySelector('#prev-page').onclick = () => {
                if (state.pageNo > 1) {
                  state.pageNo--;
                  transactionsPage(root).catch(e => toast(e.message, true));
                }
              };

              pagination.querySelector('#next-page').onclick = () => {
                if (state.pageNo < (state.meta?.last_page || 1)) {
                  state.pageNo++;
                  transactionsPage(root).catch(e => toast(e.message, true));
                }
              };
            }
          }
        }

        // KATEGORI
        else if (currentPage === 'categories' && isAdmin()) {
          const oldCategories = JSON.stringify(state.categories ?? []);

          const response = await api('/categories');
          const newCategories = getData(response) || [];

          if (
            state.page !== currentPage ||
            root !== document.getElementById('page-content')
          ) return;

          if (oldCategories !== JSON.stringify(newCategories)) {
            state.categories = newCategories;
            await categoriesPage(root);
          }
        }

        // PENGGUNA
        else if (currentPage === 'users' && isAdmin()) {
          const oldUsers = JSON.stringify(state.users ?? []);

          const response = await api('/users');
          const newUsers = getData(response) || [];

          if (
            state.page !== currentPage ||
            root !== document.getElementById('page-content')
          ) return;

          if (oldUsers !== JSON.stringify(newUsers)) {
            state.users = newUsers;
            await usersPage(root);
          }
        }

        // LAPORAN
        else if (currentPage === 'reports' && isAdmin()) {
          const oldReport = JSON.stringify(state.report ?? null);

          const p = new URLSearchParams();

          if (state.filters.start_date) {
            p.set('start_date', state.filters.start_date);
          }

          if (state.filters.end_date) {
            p.set('end_date', state.filters.end_date);
          }

          if (state.filters.type) {
            p.set('type', state.filters.type);
          }

          const response = await api(`/reports?${p}`);
          const newReport = getData(response);

          if (
            state.page !== currentPage ||
            root !== document.getElementById('page-content')
          ) return;

          if (oldReport !== JSON.stringify(newReport ?? null)) {
            state.report = newReport;
            await reportsPage(root);
          }
        }

      } catch (error) {
        console.warn('Auto-refresh gagal:', error);
      } finally {
        autoRefreshBusy = false;
      }
    }, 5000);
  }

  async function refreshCurrent() {
    await renderShell();
  }

  async function logout(callApi = true) {
    clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
    autoRefreshBusy = false;

    try {
      if (callApi && state.token) {
        await api('/logout', { method: 'POST' });
      }
    } catch (e) {}

    state.token = null;
    state.user = null;

    localStorage.removeItem('kasflow_token');
    localStorage.removeItem('kasflow_user');

    loginView();
  }

  async function start() {
    if (!state.token || !state.user) {
      loginView();
      return;
    }

    try {
      const me = getData(await api('/user'));

      state.user = me;

      localStorage.setItem(
        'kasflow_user',
        JSON.stringify(me)
      );

      const hash = location.hash.replace('#', '');

      state.page = navItems().some(x => x[0] === hash)
        ? hash
        : 'dashboard';

      await renderShell();
      startAutoRefresh();
    } catch (e) {
      logout(false);
    }
  }

  start();
})();




