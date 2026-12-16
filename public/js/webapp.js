(() => {
    // PERBAIKAN: cegah script dimuat/dijalankan dua kali (dua IIFE = dua state,
    // dua render dan dua timer yang saling menimpa isi halaman).
    if (window.__kasflowAppLoaded) return;
    window.__kasflowAppLoaded = true;

    const API = (window.APP_CONFIG?.apiBase || "/api").replace(/\/$/, "");
    const app = document.getElementById("app");

    // Animated loader for financial activities (income, expense, receipt, report).
    const loaderRoot = document.getElementById("kasflow-loader");
    const loaderScene = document.getElementById("kasflow-loader-scene");
    const loaderMessage = document.getElementById("kasflow-loader-message");
    let loaderDepth = 0;
    let loaderHideTimer = null;

    function showKasFlowLoader(kind = "wallet", message = "Memproses...") {
        if (!loaderRoot) return;
        clearTimeout(loaderHideTimer);
        loaderDepth += 1;
        loaderScene.dataset.kind = kind;
        loaderMessage.textContent = message;
        loaderRoot.classList.add("is-visible");
        loaderRoot.setAttribute("aria-hidden", "false");
    }

    function hideKasFlowLoader(force = false) {
        if (!loaderRoot) return;
        loaderDepth = force ? 0 : Math.max(0, loaderDepth - 1);
        if (loaderDepth > 0) return;
        loaderHideTimer = setTimeout(() => {
            loaderRoot.classList.remove("is-visible");
            loaderRoot.setAttribute("aria-hidden", "true");
        }, 180);
    }

    window.KasFlowLoading = {
        show: showKasFlowLoader,
        hide: hideKasFlowLoader,
    };

    function readStoredUser() {
        try {
            return JSON.parse(localStorage.getItem("kasflow_user") || "null");
        } catch (error) {
            localStorage.removeItem("kasflow_user");
            return null;
        }
    }

    const state = {
        token: localStorage.getItem("kasflow_token"),
        user: readStoredUser(),
        page: "dashboard",
        transactions: [],
        categories: [],
        users: [],
        dashboard: null,
        report: null,
        pageNo: 1,
        meta: null,
        filters: {},
        chart: null,
    };

    // AUTO UPDATE
    const AUTO_UPDATE_INTERVAL = 3000;
    let autoUpdateTimer = null;
    let autoUpdateBusy = false;
    let lastUpdatePage = null;
    let lastUpdateSignature = null;

    // DARK MODE
    const savedTheme = localStorage.getItem("kasflow_theme") || "light";

    function applyTheme(theme) {
        const selectedTheme = theme === "dark" ? "dark" : "light";

        document.documentElement.setAttribute("data-theme", selectedTheme);
        localStorage.setItem("kasflow_theme", selectedTheme);

        const button = document.getElementById("theme-toggle");

        if (button) {
            button.innerHTML =
                selectedTheme === "dark"
                    ? '<i class="bi bi-sun"></i>'
                    : '<i class="bi bi-moon-stars"></i>';

            button.title =
                selectedTheme === "dark"
                    ? "Aktifkan mode terang"
                    : "Aktifkan mode gelap";
        }
    }

    function toggleTheme() {
        const currentTheme =
            document.documentElement.getAttribute("data-theme") || "light";

        applyTheme(currentTheme === "dark" ? "light" : "dark");
    }

    applyTheme(savedTheme);

    const money = (n) =>
        new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0,
        }).format(Number(n || 0));

    const formatAmount = (value) => {
        // API mengirim nominal decimal seperti 150000.00; buang .00 agar
        // tidak terbaca sebagai 15.000.000 saat form edit dibuka.
        const normalized = String(value ?? "")
            .trim()
            .replace(/[.,]00$/, "");
        const digits = normalized.replace(/\D/g, "");
        return digits ? Number(digits).toLocaleString("id-ID") : "";
    };

    const dateFmt = (d) =>
        d
            ? new Date(`${d}T00:00:00`).toLocaleDateString("id-ID", {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
              })
            : "-";

    const esc = (s) =>
        String(s ?? "").replace(
            /[&<>"']/g,
            (c) =>
                ({
                    "&": "&amp;",
                    "<": "&lt;",
                    ">": "&gt;",
                    '"': "&quot;",
                    "'": "&#39;",
                })[c],
        );

    const isAdmin = () => state.user?.role === "admin";
    const canEditTransaction = (transaction) => {
        if (isAdmin()) return true;
        const currentUserId = Number(state.user?.id || state.currentUser?.id || 0);
        const ownerId = Number(transaction?.user_id || transaction?.user?.id || 0);
        // Employee transaction list dari API sudah dibatasi ke transaksi miliknya.
        return currentUserId > 0 && (ownerId === currentUserId || (!ownerId && !isAdmin()));
    };

    const initials = (s) =>
        (s || "U")
            .split(" ")
            .map((x) => x[0])
            .slice(0, 2)
            .join("")
            .toUpperCase();

    const toast = (message, error = false) => {
        const el = document.createElement("div");
        el.className = "toast" + (error ? " error" : "");
        el.textContent = message;

        document.getElementById("toast-root")?.append(el);

        setTimeout(() => el.remove(), 3400);
    };

    async function api(path, options = {}) {
        const headers = {
            Accept: "application/json",
            ...(options.headers || {}),
        };

        if (state.token) {
            headers.Authorization = `Bearer ${state.token}`;
        }

        if (!(options.body instanceof FormData) && options.body) {
            headers["Content-Type"] = "application/json";
        }

        const method = String(options.method || "GET").toUpperCase();
        const shouldAnimate = ["POST", "PUT", "PATCH", "DELETE"].includes(method)
            && !/\/(login|logout)$/.test(path);
        let loaderKind = "wallet";
        let loaderText = "Menyimpan perubahan...";

        if (/receipt|ocr/i.test(path)) {
            loaderKind = "receipt";
            loaderText = "Membaca nota...";
        } else if (/report|export/i.test(path)) {
            loaderKind = "report";
            loaderText = "Menyiapkan laporan...";
        } else if (/transaction/i.test(path)) {
            const payload = options.body && !(options.body instanceof FormData)
                ? (() => { try { return JSON.parse(options.body); } catch (_) { return {}; } })()
                : {};
            loaderKind = payload.type === "expense" ? "expense" : "income";
            loaderText = method === "DELETE" ? "Menghapus transaksi..." : "Memproses transaksi...";
        }

        if (shouldAnimate) showKasFlowLoader(loaderKind, loaderText);

        try {
            const res = await fetch(`${API}${path}`, {
                cache: "no-store",
                ...options,
                headers,
            });

            const ct = res.headers.get("content-type") || "";
            const data = ct.includes("application/json")
                ? await res.json()
                : await res.blob();

            if (!res.ok) {
                if (res.status === 401 && state.token) {
                    logout(false);
                }

                throw new Error(data?.message || `Request gagal (${res.status})`);
            }

            return data;
        } finally {
            if (shouldAnimate) hideKasFlowLoader();
        }
    }

    const getData = (x) => x?.data ?? x;

    // PERBAIKAN: hash URL selalu disamakan dengan halaman yang sedang aktif,
    // supaya hash lama (misalnya #transactions) tidak membawa admin ke halaman
    // Transaksi ketika halaman dimuat ulang atau setelah login ulang.
    function syncHash() {
        try {
            history.replaceState(null, "", `#${state.page}`);
        } catch (e) {}
    }

    // AUTO UPDATE FUNCTIONS
    function isUserEditing() {
        if (document.getElementById("modal-root")) {
            return true;
        }

        const active = document.activeElement;

        return Boolean(
            active &&
            active.matches &&
            active.matches('input, textarea, select, [contenteditable="true"]'),
        );
    }

    async function getCurrentPageSnapshot() {
        let data = null;

        if (state.page === "dashboard") {
            const [dashboard, transactions] = await Promise.all([
                api("/dashboard"),
                api("/transactions?per_page=6"),
            ]);

            data = {
                dashboard: getData(dashboard),
                transactions: getData(transactions),
            };
        } else if (state.page === "transactions") {
            const params = new URLSearchParams({
                per_page: state.filters.per_page || 15,
                page: state.pageNo,
                ...state.filters,
            });

            const response = await api(`/transactions?${params}`);

            data = {
                transactions: getData(response),
                meta: response.meta || null,
            };
        } else if (state.page === "categories") {
            if (!isAdmin()) return null;

            data = getData(await api("/categories"));
        } else if (state.page === "users") {
            if (!isAdmin()) return null;

            data = getData(await api("/users"));
        } else if (state.page === "notifications") {
            data = getData(await api("/notifications"));
        } else if (state.page === "activity") {
            if (!isAdmin()) return null;
            data = getData(await api("/audit-logs"));
        } else if (state.page === "reports") {
            if (!isAdmin()) return null;

            const params = new URLSearchParams();

            if (state.filters.start_date) {
                params.set("start_date", state.filters.start_date);
            }

            if (state.filters.end_date) {
                params.set("end_date", state.filters.end_date);
            }

            if (state.filters.type) params.set("type", state.filters.type);
            if (state.filters.category_id) params.set("category_id", state.filters.category_id);
            if (state.filters.user_id) params.set("user_id", state.filters.user_id);
            if (state.filters.period) params.set("period", state.filters.period);

            data = getData(await api(`/reports?${params}`));
        }

        return JSON.stringify({
            page: state.page,
            pageNo: state.pageNo,
            filters: state.filters,
            data,
        });
    }

    // Auto-update HANYA membandingkan data dan merender ulang isi halaman aktif
    // lewat renderPage(). Fungsi ini tidak pernah mengubah state.page, tidak
    // memanggil go(), tidak mengubah hash, tidak memanggil renderShell(), dan
    // tidak memakai location.reload().
    async function checkForUpdates() {
        if (autoUpdateBusy) return;
        if (!state.token || !state.user) return;
        if (document.hidden) return;
        if (isUserEditing()) return;

        autoUpdateBusy = true;

        try {
            const currentPage = state.page;
            const currentPageNo = state.pageNo;

            const signature = await getCurrentPageSnapshot();

            // Batalkan jika kondisi berubah selama request berjalan.
            if (!state.token || !state.user) return;
            if (currentPage !== state.page) return;
            if (currentPageNo !== state.pageNo) return;
            if (isUserEditing()) return;
            if (signature === null) return;

            // Simpan data awal sebagai pembanding.
            if (lastUpdatePage !== currentPage) {
                lastUpdatePage = currentPage;
                lastUpdateSignature = signature;
                return;
            }

            // Tidak ada perubahan data.
            if (signature === lastUpdateSignature) {
                return;
            }

            // Ada perubahan data: perbarui isi halaman yang sedang dibuka saja.
            lastUpdateSignature = signature;

            const root = document.getElementById("page-content");

            if (root && state.page === currentPage) {
                await renderPage();
            }
        } catch (error) {
            console.warn("KasFlow auto-update:", error.message);
        } finally {
            autoUpdateBusy = false;
        }
    }

    function startAutoUpdate() {
        stopAutoUpdate();

        lastUpdatePage = null;
        lastUpdateSignature = null;

        autoUpdateTimer = setInterval(() => {
            checkForUpdates();
        }, AUTO_UPDATE_INTERVAL);
    }

    function stopAutoUpdate() {
        if (autoUpdateTimer) {
            clearInterval(autoUpdateTimer);
            autoUpdateTimer = null;
        }

        autoUpdateBusy = false;
        lastUpdatePage = null;
        lastUpdateSignature = null;
    }

    // Saat tab browser kembali aktif, langsung cek data lagi.
    document.addEventListener("visibilitychange", () => {
        if (!document.hidden && autoUpdateTimer) {
            checkForUpdates();
        }
    });

    function loginView() {
        app.innerHTML = `<div class="login-screen">
      <section class="login-art">
        <div class="brand">
          <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
          <div class="brand-name">Kas<span>Flow</span></div>
        </div>
        <div>
          <h1>Atur keuangan dengan mudah dan praktis.</h1>
          <p>Catat pemasukan, pengeluaran, dan bukti transaksi dalam satu sistem yang mudah digunakan.</p>
        </div>
        <small>© ${new Date().getFullYear()} KasFlow · Sistem Keuangan </small>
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
              placeholder="Masukkan Username" required
              autocomplete="username">
          </div>

          <div class="form-group">
            <label>Password</label>
            <input class="field" type="password" name="password"
              placeholder="Masukkan Password" required
              autocomplete="current-password">
          </div>

          <button class="btn btn-primary" type="submit">
            <i class="bi bi-box-arrow-in-right"></i> Masuk
          </button>

          <div class="login-note">
            Gunakan akun yang telah dibuat.
          </div>
        </form>
      </section>
    </div>`;

        document
            .getElementById("login-form")
            .addEventListener("submit", async (e) => {
                e.preventDefault();

                const btn = e.currentTarget.querySelector("button");
                btn.disabled = true;
                btn.textContent = "Memproses...";

                try {
                    const fd = new FormData(e.currentTarget);

                    const res = await api("/login", {
                        method: "POST",
                        body: JSON.stringify({
                            email: fd.get("email"),
                            password: fd.get("password"),
                            device_name: "KasFlow Web",
                        }),
                    });

                    const d = res?.data ?? res;
                    const token = d?.token ?? d?.data?.token;
                    const user = d?.user ?? d?.data?.user;

                    console.log("KASFLOW LOGIN DEBUG", {
                        responseKeys: Object.keys(res || {}),
                        dataKeys: Object.keys(res?.data || {}),
                        tokenFound: !!token,
                        userFound: !!user,
                        userId: user?.id,
                        userRole: user?.role
                    });

                    if (!token || !user || !user.id || !user.role) {
                        throw new Error("Data login tidak lengkap dari server.");
                    }

                    state.token = token;
                    state.user = user;

                    localStorage.setItem("kasflow_token", token);
                    localStorage.setItem("kasflow_user", JSON.stringify(user));
                    state.page = "dashboard";
                    state.pageNo = 1;
                    state.filters = {};

                    await renderShell();
                    startAutoUpdate();

                    toast("Login berhasil. Selamat datang!");
                } catch (err) {
                    toast(err.message, true);
                    btn.disabled = false;
                    btn.innerHTML =
                        '<i class="bi bi-box-arrow-in-right"></i> Masuk ke sistem';
                }
            });
    }

    function navItems() {
        const base = [
            ["dashboard", "grid-1x2", "Dashboard"],
            ["transactions", "arrow-left-right", "Transaksi"],
        ];

        if (isAdmin()) {
            base.push(
                ["categories", "tags", "Kategori"],
                ["users", "people", "Pengguna"],
                ["reports", "bar-chart-line", "Laporan"],
                ["activity", "clock-history", "Audit Log"],
            );
        }
        base.push(["notifications", "bell", "Notifikasi"]);
        return base;
    }

    function shell() {
        const name = esc(state.user?.name || "Pengguna");

        return `<div class="app-shell">
      <aside class="sidebar" id="sidebar">
        <div class="brand">
          <div class="brand-mark"><i class="bi bi-wallet2"></i></div>
          <div class="brand-name">Kas<span>Flow</span></div>
        </div>

        <div class="nav-label">MENU UTAMA</div>

        <nav class="nav-list">
          ${navItems()
              .map(
                  ([id, icon, label]) => `
            <a href="#${id}"
              class="nav-link ${state.page === id ? "active" : ""}"
              data-page="${id}">
              <i class="bi bi-${icon}"></i>${label}
            </a>
          `,
              )
              .join("")}
        </nav>

        <div class="sidebar-bottom">
          <div class="user-mini">
            <div class="avatar">${initials(name)}</div>

            <div style="min-width:0;flex:1">
              <strong>${name}</strong>
              <small>${isAdmin() ? "Admin" : "User"}</small>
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
              ${new Date().toLocaleDateString("id-ID", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
              })}
            </span>

            <button class="icon-btn notification-shortcut" id="notification-shortcut"
              data-page="notifications" title="Buka notifikasi" aria-label="Buka notifikasi">
              <i class="bi bi-bell"></i><span class="notification-badge" id="notification-badge" hidden>0</span>
            </button>

            <button class="icon-btn" id="theme-toggle"
              title="Aktifkan mode gelap" aria-label="Ganti tema">
              <i class="bi bi-moon-stars"></i>
            </button>

            <div class="user-mini">
              <div class="avatar">${initials(name)}</div>
              <div>
                <strong>${name}</strong>
                <small>${isAdmin() ? "Admin" : "User"}</small>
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

      <nav class="mobile-bottom-nav" aria-label="Navigasi utama">
        ${(isAdmin()
            ? [["dashboard", "grid-1x2", "Home"], ["transactions", "arrow-left-right", "Transaksi"], ["reports", "bar-chart-line", "Laporan"], ["notifications", "bell", "Notifikasi"]]
            : [["dashboard", "grid-1x2", "Home"], ["transactions", "arrow-left-right", "Transaksi"], ["notifications", "bell", "Notifikasi"]])
            .map(([id, icon, label]) => `<a href="#${id}" data-page="${id}" class="${state.page === id ? "active" : ""}"><i class="bi bi-${icon}"></i><span>${label}</span>${id === "notifications" ? '<b class="mobile-notification-badge" id="mobile-notification-badge" hidden>0</b>' : ""}</a>`)
            .join("")}
      </nav>
    </div>`;
    }

    function pageTitle() {
        return (
            {
                dashboard: "Dashboard",
                transactions: "Transaksi",
                categories: "Kategori",
                users: "Pengguna",
                reports: "Laporan",
                notifications: "Notifikasi",
                activity: "Audit Log",
            }[state.page] || "Dashboard"
        );
    }

    // renderShell hanya dipakai untuk navigasi manual, login, dan setelah
    // pengguna menyimpan/menghapus data. Auto-update tidak memanggilnya.
    async function renderShell() {
        app.innerHTML = shell();
        syncHash();
        bindShell();
        await renderPage();
    }

    async function updateNotificationBadge() {
        try {
            const response = await api("/notifications");
            const items = getData(response) || [];
            const unread = items.filter((item) => !item.read_at).length;
            ["notification-badge", "mobile-notification-badge"].forEach((id) => {
                const badge = document.getElementById(id);
                if (!badge) return;
                badge.textContent = unread > 99 ? "99+" : String(unread);
                badge.hidden = unread === 0;
            });
        } catch (error) {
            // Badge bersifat tambahan; kegagalan memuatnya tidak mengganggu navigasi.
        }
    }

    function bindShell() {
        document.querySelectorAll("[data-page]").forEach((a) => {
            a.addEventListener("click", (e) => {
                e.preventDefault();
                document.getElementById("sidebar")?.classList.remove("open");
                document.getElementById("overlay")?.classList.remove("show");
                go(a.dataset.page);
            });
        });

        document
            .getElementById("logout-btn")
            ?.addEventListener("click", () => logout());

        document
            .getElementById("theme-toggle")
            ?.addEventListener("click", toggleTheme);
        applyTheme(localStorage.getItem("kasflow_theme") || "light");
        updateNotificationBadge();

        document.getElementById("menu-btn")?.addEventListener("click", () => {
            document.getElementById("sidebar").classList.add("open");
            document.getElementById("overlay").classList.add("show");
        });

        document.getElementById("overlay")?.addEventListener("click", () => {
            document.getElementById("sidebar").classList.remove("open");
            document.getElementById("overlay").classList.remove("show");
        });
    }

    // go() hanya dipanggil oleh aksi pengguna (klik menu / tombol akses cepat).
    async function go(page) {
        if (!navItems().some((x) => x[0] === page)) {
            page = "dashboard";
        }

        state.page = page;
        state.pageNo = 1;

        lastUpdatePage = null;
        lastUpdateSignature = null;

        history.replaceState(null, "", `#${page}`);

        await renderShell();
    }

    // renderPage hanya MEMBACA state.page; tidak pernah mengubahnya.
    async function renderPage() {
        const root = document.getElementById("page-content");

        if (!root) return;

        try {
            if (state.page === "dashboard") {
                await dashboardPage(root);
            } else if (state.page === "transactions") {
                await transactionsPage(root);
            } else if (state.page === "categories") {
                await categoriesPage(root);
            } else if (state.page === "users") {
                await usersPage(root);
            } else if (state.page === "reports") {
                await reportsPage(root);
            } else if (state.page === "notifications") {
                await notificationsPage(root);
            } else if (state.page === "activity") {
                await activityPage(root);
            }
        } catch (e) {
            if (root !== document.getElementById("page-content")) return;

            root.innerHTML = `
        <div class="panel empty-state">
          <i class="bi bi-exclamation-circle"></i>
          <strong>Data belum dapat dimuat</strong>
          <p>${esc(e.message)}</p>
          <button class="btn btn-light" id="retry-page">Coba lagi</button>
        </div>`;

            document
                .getElementById("retry-page")
                ?.addEventListener("click", () => {
                    renderPage();
                });
        }
    }

    async function loadDashboard() {
        const requests = [
            api("/dashboard"),
            api("/transactions?per_page=6"),
            api("/transactions?per_page=100"),
        ];
        if (isAdmin()) requests.push(api("/user-performance"));
        const results = await Promise.all(requests);

        state.dashboard = getData(results[0]);
        state.transactions = getData(results[1]) || [];
        state.analyticsTransactions = getData(results[2]) || [];
        state.userPerformance = isAdmin() ? getData(results[3]) : null;
    }

    function dashboardPage(root) {
        const pageAtStart = state.page;

        return loadDashboard().then(() => {
            if (
                state.page !== pageAtStart ||
                root !== document.getElementById("page-content")
            )
                return;

            const d = state.dashboard || {};

            root.innerHTML = `
        <div class="welcome">
          <div>
            <h1>Halo, ${esc(state.user?.name?.split(" ")[0] || "Pengguna")}! 👋</h1>
            <p>Berikut ringkasan keuangan ${isAdmin() ? "perusahaan" : "akun"} saat ini.</p>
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
              ${Number(d.total_transactions || 0).toLocaleString("id-ID")}
            </div>
            <div class="stat-foot">Total transaksi tercatat</div>
          </div>
        </div>

        <div class="dashboard-grid">
          <div class="panel">
            <div class="panel-head">
              <div>
                <div class="panel-title">Aktivitas transaksi</div>
                <div class="panel-sub">Perbandingan pemasukan dan pengeluaran · 6 bulan terakhir</div>
              </div>

              <div class="legend">
                <span><i class="dot" style="background:#45a77c"></i>Pemasukan</span>
                <span><i class="dot" style="background:#ed9a91"></i>Pengeluaran</span>
              </div>
            </div>

            <div class="chart-wrap" id="chart-area">
              ${chartMarkup(state.analyticsTransactions || state.transactions)}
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
                data-goto="${isAdmin() ? "reports" : "transactions"}">
                <i class="bi bi-file-earmark-bar-graph"></i>
                <strong>${isAdmin() ? "Lihat laporan" : "Aktivitas saya"}</strong>
                <small>${isAdmin() ? "Ringkasan keuangan" : "Riwayat aktivitas"}</small>
              </button>
            </div>
          </div>
        </div>

        ${isAdmin() ? userPerformanceMarkup(state.userPerformance) : ""}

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

            document.getElementById("quick-add").onclick = () =>
                openTransactionModal();

            document.getElementById("see-all").onclick = () =>
                go("transactions");

            root.querySelectorAll("[data-quick]").forEach((b) => {
                b.onclick = () => openTransactionModal(b.dataset.quick);
            });

            root.querySelectorAll("[data-goto]").forEach((b) => {
                b.onclick = () => go(b.dataset.goto);
            });

            bindTableActions(root);
        });
    }

    function userPerformanceMarkup(payload) {
        const users = payload?.users || [];
        return `
          <div class="panel table-panel user-performance-panel">
            <div class="table-toolbar">
              <div>
                <div class="panel-title">Performa pengguna</div>
                <div class="panel-sub">Aktivitas pencatatan transaksi seluruh akun</div>
              </div>
              <div class="performance-summary">
                <span><strong>${Number(payload?.active_users || 0)}</strong> akun aktif</span>
                <span><strong>${Number(payload?.total_transactions || 0).toLocaleString("id-ID")}</strong> transaksi</span>
              </div>
            </div>
            <div class="table-wrap">
              <table>
                <thead><tr><th>Pengguna</th><th>Role</th><th>Transaksi</th><th>Pemasukan</th><th>Pengeluaran</th><th>Transaksi terakhir</th><th>Status</th></tr></thead>
                <tbody>${users.length ? users.map(u => `
                  <tr>
                    <td><strong>${esc(u.name)}</strong><div class="muted-cell">${esc(u.email)}</div></td>
                    <td>${u.role === "admin" ? "Admin" : "Pegawai"}</td>
                    <td><strong>${Number(u.total_transactions || 0).toLocaleString("id-ID")}</strong></td>
                    <td class="amount-income">${money(u.total_income)}</td>
                    <td class="amount-expense">${money(u.total_expense)}</td>
                    <td>${u.last_transaction_date ? new Date(u.last_transaction_date).toLocaleDateString("id-ID") : "Belum ada"}</td>
                    <td><span class="status-pill ${u.is_active ? "active" : "inactive"}">${u.is_active ? "Aktif" : "Nonaktif"}</span></td>
                  </tr>`).join("") : '<tr><td colspan="7"><div class="empty-state">Belum ada data pengguna.</div></td></tr>'}</tbody>
              </table>
            </div>
          </div>`;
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
                key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
                label: d.toLocaleDateString("id-ID", { month: "short" }),
                income: 0,
                expense: 0,
            });
        }

        items.forEach((t) => {
            const m = months.find(
                (x) => x.key === String(t.transaction_date || "").slice(0, 7),
            );

            if (m) {
                m[t.type === "income" ? "income" : "expense"] += Number(
                    t.amount || 0,
                );
            }
        });

        const max = Math.max(
            1,
            ...months.flatMap((m) => [m.income, m.expense]),
        );

        return `
      <div class="chart-bars">
        ${months
            .map(
                (m) => `
          <div class="bar-group">
            <div class="bar-pair">
              <div class="bar income"
                style="height:${Math.max(2, (m.income / max) * 100)}%"
                title="${m.label} · Pemasukan: ${money(m.income)}"
                aria-label="${m.label}, pemasukan ${money(m.income)}"
                tabindex="0"></div>

              <div class="bar expense"
                style="height:${Math.max(2, (m.expense / max) * 100)}%"
                title="${m.label} · Pengeluaran: ${money(m.expense)}"
                aria-label="${m.label}, pengeluaran ${money(m.expense)}"
                tabindex="0"></div>
            </div>

            <span class="bar-label">${m.label}</span>
          </div>
        `,
            )
            .join("")}
      </div>`;
    }

    async function transactionsPage(root) {
        const pageAtStart = state.page;
        const [categoryResponse, userResponse] = await Promise.all([
            api("/categories"),
            isAdmin()
                ? api("/users").catch(() => ({ data: [] }))
                : Promise.resolve({ data: [] }),
        ]);
        state.categories = getData(categoryResponse) || [];
        const users = getData(userResponse) || [];

        const params = new URLSearchParams({
            per_page: state.filters.per_page || 15,
            page: state.pageNo,
            ...state.filters,
        });
        const res = await api(`/transactions?${params}`);

        if (
            state.page !== pageAtStart ||
            root !== document.getElementById("page-content")
        )
            return;

        state.transactions = getData(res) || [];
        state.meta = res.meta || null;
        const summary = state.meta?.summary || {};
        const categoryOptions = state.categories
            .map(
                (c) =>
                    `<option value="${c.id}" ${String(state.filters.category_id || "") === String(c.id) ? "selected" : ""}>${esc(c.name)}</option>`,
            )
            .join("");
        const userOptions = users
            .map(
                (u) =>
                    `<option value="${u.id}" ${String(state.filters.user_id || "") === String(u.id) ? "selected" : ""}>${esc(u.name)}</option>`,
            )
            .join("");

        root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Transaksi</h1>
          <p>${isAdmin() ? "Pantau dan kelola seluruh pencatatan keuangan." : "Catat dan pantau transaksi yang kamu buat."}</p>
        </div>
        <button class="btn btn-primary" id="add-transaction"><i class="bi bi-plus-lg"></i> Tambah transaksi</button>
      </div>

      <div class="stats-grid transaction-stats">
        <div class="stat-card"><div class="stat-top">Total pemasukan <span class="stat-icon green"><i class="bi bi-arrow-down-left"></i></span></div><div class="stat-value amount-income">${money(summary.total_income)}</div><div class="stat-foot">Sesuai filter yang dipilih</div></div>
        <div class="stat-card"><div class="stat-top">Total pengeluaran <span class="stat-icon red"><i class="bi bi-arrow-up-right"></i></span></div><div class="stat-value amount-expense">${money(summary.total_expense)}</div><div class="stat-foot">Sesuai filter yang dipilih</div></div>
        <div class="stat-card"><div class="stat-top">Selisih transaksi <span class="stat-icon blue"><i class="bi bi-wallet2"></i></span></div><div class="stat-value">${money(summary.balance)}</div><div class="stat-foot">Pemasukan dikurangi pengeluaran</div></div>
        <div class="stat-card"><div class="stat-top">Jumlah transaksi <span class="stat-icon gold"><i class="bi bi-receipt"></i></span></div><div class="stat-value">${Number(summary.transaction_count || 0).toLocaleString("id-ID")}</div><div class="stat-foot">Total data sesuai filter</div></div>
      </div>

      <div class="panel table-panel">
        <div class="table-toolbar transaction-toolbar">
          <div><div class="panel-title">Daftar transaksi</div><div class="panel-sub">${Number(state.meta?.total || 0).toLocaleString("id-ID")} transaksi ditemukan</div></div>
          <div class="table-toolbar-actions">
            ${isAdmin() ? '<button class="btn btn-danger btn-sm" id="bulk-delete-transactions" disabled><i class="bi bi-trash"></i> Hapus terpilih (<span id="selected-tx-count">0</span>)</button>' : ''}
            <button class="btn btn-light btn-sm" id="export-transactions"><i class="bi bi-download"></i> Ekspor CSV</button>
          </div>
        </div>
        <div class="transaction-filters">
          <div class="transaction-search"><i class="bi bi-search"></i><input class="field" id="filter-search" placeholder="Cari ID, keterangan, kategori, atau pengguna..." value="${esc(state.filters.q || "")}"></div>
          <div class="filters">
            <input class="field" id="filter-start" type="date" aria-label="Dari tanggal" value="${esc(state.filters.start_date || "")}">
            <input class="field" id="filter-end" type="date" aria-label="Sampai tanggal" value="${esc(state.filters.end_date || "")}">
            <select class="select" id="filter-type"><option value="">Semua jenis</option><option value="income" ${state.filters.type === "income" ? "selected" : ""}>Pemasukan</option><option value="expense" ${state.filters.type === "expense" ? "selected" : ""}>Pengeluaran</option></select>
            <select class="select" id="filter-category"><option value="">Semua kategori</option>${categoryOptions}</select>
            ${isAdmin() ? `<select class="select" id="filter-user"><option value="">Semua pengguna</option>${userOptions}</select>` : ""}
            <select class="select" id="filter-sort"><option value="newest" ${!state.filters.sort || state.filters.sort === "newest" ? "selected" : ""}>Terbaru</option><option value="oldest" ${state.filters.sort === "oldest" ? "selected" : ""}>Terlama</option><option value="amount_high" ${state.filters.sort === "amount_high" ? "selected" : ""}>Nominal terbesar</option><option value="amount_low" ${state.filters.sort === "amount_low" ? "selected" : ""}>Nominal terkecil</option></select>
            <select class="select" id="filter-per-page"><option value="10" ${String(state.filters.per_page || 15) === "10" ? "selected" : ""}>10 data</option><option value="15" ${String(state.filters.per_page || 15) === "15" ? "selected" : ""}>15 data</option><option value="25" ${String(state.filters.per_page || 15) === "25" ? "selected" : ""}>25 data</option><option value="50" ${String(state.filters.per_page || 15) === "50" ? "selected" : ""}>50 data</option><option value="100" ${String(state.filters.per_page || 15) === "100" ? "selected" : ""}>100 data</option></select>
            <button class="btn btn-primary btn-sm" id="apply-filter"><i class="bi bi-funnel"></i> Terapkan</button><button class="btn btn-light btn-sm" id="reset-filter">Reset</button>
          </div>
        </div>
        ${transactionTable(state.transactions, true)}
        <div class="pagination transaction-pagination">
          <span>Menampilkan ${state.transactions.length ? (state.meta.current_page - 1) * state.meta.per_page + 1 : 0}–${Math.min(state.meta?.current_page * state.meta?.per_page || 0, state.meta?.total || 0)} dari ${state.meta?.total || 0}</span>
          <div><button id="prev-page" ${!state.meta || state.meta.current_page <= 1 ? "disabled" : ""}>Sebelumnya</button><span>Halaman ${state.meta?.current_page || 1} / ${state.meta?.last_page || 1}</span><button id="next-page" ${!state.meta || state.meta.current_page >= state.meta.last_page ? "disabled" : ""}>Selanjutnya</button></div>
        </div>
      </div>`;

        document.getElementById("add-transaction").onclick = () =>
            openTransactionModal();
        document.getElementById("apply-filter").onclick = () => {
            state.filters = {
                q: document.getElementById("filter-search").value.trim(),
                start_date: document.getElementById("filter-start").value,
                end_date: document.getElementById("filter-end").value,
                type: document.getElementById("filter-type").value,
                category_id: document.getElementById("filter-category").value,
                user_id: document.getElementById("filter-user")?.value || "",
                sort: document.getElementById("filter-sort").value,
                per_page: document.getElementById("filter-per-page").value,
            };
            Object.keys(state.filters).forEach((k) => {
                if (!state.filters[k]) delete state.filters[k];
            });
            state.pageNo = 1;
            lastUpdatePage = null;
            lastUpdateSignature = null;
            transactionsPage(root).catch((e) => toast(e.message, true));
        };
        document.getElementById("reset-filter").onclick = () => {
            state.filters = {};
            state.pageNo = 1;
            lastUpdatePage = null;
            lastUpdateSignature = null;
            transactionsPage(root).catch((e) => toast(e.message, true));
        };
        document.getElementById("prev-page").onclick = () => {
            if (state.pageNo > 1) {
                state.pageNo--;
                lastUpdatePage = null;
                lastUpdateSignature = null;
                transactionsPage(root).catch((e) => toast(e.message, true));
            }
        };
        document.getElementById("next-page").onclick = () => {
            if (state.pageNo < (state.meta?.last_page || 1)) {
                state.pageNo++;
                lastUpdatePage = null;
                lastUpdateSignature = null;
                transactionsPage(root).catch((e) => toast(e.message, true));
            }
        };
        document.getElementById("export-transactions").onclick = () =>
            exportFilteredTransactions();
        document
            .getElementById("filter-search")
            .addEventListener("keydown", (e) => {
                if (e.key === "Enter")
                    document.getElementById("apply-filter").click();
            });
        bindTableActions(root);
        if (isAdmin()) {
            const selectAll = root.querySelector('#select-all-transactions');
            const bulkButton = root.querySelector('#bulk-delete-transactions');
            const updateSelection = () => {
                const boxes = [...root.querySelectorAll('.transaction-select')];
                const selected = boxes.filter(x => x.checked).length;
                if (bulkButton) bulkButton.disabled = selected === 0;
                const count = root.querySelector('#selected-tx-count');
                if (count) count.textContent = selected;
                if (selectAll) {
                    selectAll.checked = boxes.length > 0 && selected === boxes.length;
                    selectAll.indeterminate = selected > 0 && selected < boxes.length;
                }
            };
            selectAll?.addEventListener('change', () => {
                root.querySelectorAll('.transaction-select').forEach(box => box.checked = selectAll.checked);
                updateSelection();
            });
            root.querySelectorAll('.transaction-select').forEach(box => box.addEventListener('change', updateSelection));
            bulkButton?.addEventListener('click', () => {
                const ids = [...root.querySelectorAll('.transaction-select:checked')].map(x => Number(x.value));
                if (ids.length) deleteTransactionsBulk(ids);
            });
        }
    }

    function transactionTable(items, actions) {
        if (!items?.length)
            return `<div class="empty-state"><i class="bi bi-receipt"></i><strong>Belum ada transaksi</strong><span>Coba ubah filter atau tambahkan transaksi baru.</span></div>`;
        return `<div class="table-wrap"><table class="transactions-table"><thead><tr>${actions && isAdmin() ? '<th><input type="checkbox" id="select-all-transactions" aria-label="Pilih semua transaksi di halaman"></th>' : ''}<th>ID / Tanggal</th><th>Jenis</th><th>Keterangan</th>${isAdmin() ? "<th>Dibuat oleh</th>" : ""}<th>Kategori</th><th>Nominal</th><th>Uang dibayar/diterima</th><th>Kembalian</th><th>Bukti</th><th>Detail</th>${actions ? "<th>Aksi</th>" : ""}</tr></thead><tbody>${items
            .map(
                (t) => `
      <tr>
        ${actions && isAdmin() ? `<td><input type="checkbox" class="transaction-select" value="${t.id}" aria-label="Pilih transaksi ${t.id}"></td>` : ''}
        <td><strong class="transaction-code">TRX-${String(t.id).padStart(5, "0")}</strong><small class="table-date">${dateFmt(t.transaction_date)}</small></td>
        <td><span class="type-pill ${t.type}"><i class="bi bi-${t.type === "income" ? "arrow-down-left" : "arrow-up-right"}"></i>${t.type === "income" ? "Pemasukan" : "Pengeluaran"}</span></td>
        <td class="transaction-description"><strong>${esc(t.description || "-")}</strong></td>
        ${isAdmin() ? `<td>${esc(t.user?.name || t.user_name || "-")}</td>` : ""}
        <td>${esc(t.category?.name || t.category_name || "-")}</td>
        <td class="${t.type === "income" ? "amount-income" : "amount-expense"}"><strong>${t.type === "income" ? "+" : "-"} ${money(t.amount)}</strong></td>
        <td>${t.cash_received !== null && t.cash_received !== undefined ? money(t.cash_received) : '<span class="muted-cell">-</span>'}</td>
        <td>${t.change_amount !== null && t.change_amount !== undefined ? `<strong class="amount-income">${money(t.change_amount)}</strong>` : '<span class="muted-cell">-</span>'}</td>
        <td>${Number(t.proofs_count || t.proofs?.length || 0) > 0 || t.has_proof ? `<button class="proof-link" data-proof="${t.id}"><i class="bi bi-image"></i> Lihat</button>` : '<span class="muted-cell">Belum ada</span>'}</td>
        <td><button class="btn btn-light btn-sm" data-view-tx="${t.id}" title="Lihat detail"><i class="bi bi-eye"></i></button></td>
        ${actions ? `<td><div class="table-actions">${canEditTransaction(t) ? `<button class="btn btn-light btn-sm" data-edit-tx="${t.id}" title="Edit transaksi"><i class="bi bi-pencil"></i></button>` : ""}${isAdmin() ? `<button class="btn btn-danger btn-sm" data-delete-tx="${t.id}" title="Hapus"><i class="bi bi-trash"></i></button>` : ""}</div></td>` : ""}
      </tr>`,
            )
            .join("")}</tbody></table></div>`;
    }

    async function viewTransaction(id) {
        try {
            const t = getData(await api(`/transactions/${id}`));
            const proofCount = Number(t.proofs_count || t.proofs?.length || 0);
            const body = `<div class="transaction-detail-grid">
        <div class="detail-field"><small>ID Transaksi</small><strong>TRX-${String(t.id).padStart(5, "0")}</strong></div>
        <div class="detail-field"><small>Tanggal</small><strong>${dateFmt(t.transaction_date)}</strong></div>
        <div class="detail-field"><small>Penginput</small><strong>${esc(t.user?.name || "-")}</strong></div>
        <div class="detail-field"><small>Jenis</small><strong>${t.type === "income" ? "Pemasukan" : "Pengeluaran"}</strong></div>
        <div class="detail-field"><small>Kategori</small><strong>${esc(t.category?.name || "-")}</strong></div>
        <div class="detail-field"><small>Nominal transaksi</small><strong class="${t.type === "income" ? "amount-income" : "amount-expense"}">${money(t.amount)}</strong></div>
        <div class="detail-field"><small>Uang dibayarkan / diterima</small><strong>${t.cash_received != null ? money(t.cash_received) : "-"}</strong></div>
        <div class="detail-field"><small>Kembalian</small><strong class="amount-income">${t.change_amount != null ? money(t.change_amount) : "-"}</strong></div>
        <div class="detail-field detail-full"><small>Keterangan</small><strong>${esc(t.description || "-")}</strong></div>
        ${Array.isArray(t.items) && t.items.length ? `<div class="detail-field detail-full"><small>Rincian item</small><div class="transaction-items-detail">${t.items.map((item) => {
    const quantity = Number(String(item.quantity ?? 1).trim().replace(",", "."));
    const displayQuantity = Number.isFinite(quantity) ? String(quantity) : "1";

    return `<div>
        <span>${esc(item.name)} × ${esc(displayQuantity)}</span>
        <strong>${item.subtotal != null
            ? money(item.subtotal)
            : item.unit_price != null
                ? money(Number(item.unit_price) * (Number.isFinite(quantity) ? quantity : 1))
                : "-"}</strong>
    </div>`;
}).join("")}</div></div>` : ""}
        <div class="detail-field detail-full"><small>Bukti transaksi</small><strong>${proofCount ? `<button class="proof-link" data-proof="${t.id}"><i class="bi bi-image"></i> Lihat bukti (${proofCount})</button>` : "Belum ada bukti"}</strong></div>
        <div class="detail-field detail-full"><small>Terakhir diperbarui</small><strong>${t.updated_at ? new Date(t.updated_at).toLocaleString("id-ID") : "-"}</strong></div>
      </div>`;
            const m = modal("Detail transaksi", body, "Tutup");
            m.querySelector(".modal-foot #modal-submit").onclick = () =>
                m.remove();
            m.querySelector(".modal-foot [data-close]").textContent = "Tutup";
            m.querySelector(".modal-foot [data-close]").style.display = "none";
            m.querySelector("[data-proof]")?.addEventListener("click", () =>
                showProof(t.id),
            );
        } catch (e) {
            toast(e.message, true);
        }
    }

    // Event delegation: listener tetap aktif meskipun tabel diganti
    // oleh auto-refresh atau halaman dirender ulang.
    function bindTableActions(root) {
        if (!root || root.dataset.tableActionsBound === "true") return;

        root.dataset.tableActionsBound = "true";

        root.addEventListener("click", (event) => {
            const target =
                event.target instanceof Element
                    ? event.target
                    : event.target.parentElement;

            if (!target) return;

            const proofButton = target.closest("[data-proof]");

            if (proofButton && root.contains(proofButton)) {
                event.preventDefault();
                showProof(proofButton.dataset.proof);
                return;
            }

            const viewButton = target.closest("[data-view-tx]");

            if (viewButton && root.contains(viewButton)) {
                event.preventDefault();
                viewTransaction(viewButton.dataset.viewTx);
                return;
            }

            const editButton = target.closest("[data-edit-tx]");

            if (editButton && root.contains(editButton)) {
                event.preventDefault();
                editTransaction(editButton.dataset.editTx);
                return;
            }

            const deleteButton = target.closest("[data-delete-tx]");

            if (deleteButton && root.contains(deleteButton)) {
                event.preventDefault();
                deleteTransaction(deleteButton.dataset.deleteTx);
            }
        });
    }

   async function getCategories(forceRefresh = false) {
    if (!forceRefresh && Array.isArray(state.categories)) {
        return state.categories;
    }

    const response = await api("/categories");
    const payload = getData(response);

    let categories = Array.isArray(payload)
        ? payload
        : Array.isArray(payload?.data)
            ? payload.data
            : null;

    if (!categories) {
        throw new Error(
            "Format respons kategori dari server tidak valid. Periksa API /categories."
        );
    }

    state.categories = categories;
    return categories;
}

    async function categoriesPage(root) {
        const pageAtStart = state.page;
        const cats = await getCategories();

        if (
            state.page !== pageAtStart ||
            root !== document.getElementById("page-content")
        )
            return;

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
              ${
                  cats
                      .map(
                          (c) => `
                <tr>
                  <td><strong>${esc(c.name)}</strong></td>
                  <td>${c.type === "income" ? "Pemasukan" : "Pengeluaran"}</td>
                  <td>
                    <span class="status-pill ${c.is_active ? "active" : "inactive"}">
                      ${c.is_active ? "Aktif" : "Nonaktif"}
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
              `,
                      )
                      .join("") ||
                  '<tr><td colspan="4">Belum ada kategori</td></tr>'
              }
            </tbody>
          </table>
        </div>
      </div>`;

        document.getElementById("add-category").onclick = () =>
            openCategoryModal();

        root.querySelectorAll("[data-edit-cat]").forEach((b) => {
            b.onclick = () =>
                openCategoryModal(cats.find((c) => c.id == b.dataset.editCat));
        });

        root.querySelectorAll("[data-delete-cat]").forEach((b) => {
            b.onclick = () => deleteCategory(b.dataset.deleteCat);
        });
    }

    async function usersPage(root) {
        const pageAtStart = state.page;
        const r = await api("/users");

        if (
            state.page !== pageAtStart ||
            root !== document.getElementById("page-content")
        )
            return;

        state.users = getData(r) || [];

        root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Pengguna</h1>
          <p>Kelola akun admin dan User yang dapat mengakses sistem.</p>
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
              ${state.users
                  .map(
                      (u) => `
                <tr>
                  <td><strong>${esc(u.name)}</strong></td>
                  <td>${esc(u.email)}</td>
                  <td>${u.role === "admin" ? "Admin" : "User"}</td>
                  <td>
                    <span class="status-pill ${u.is_active ? "active" : "inactive"}">
                      ${u.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button class="btn btn-light btn-sm" data-edit-user="${u.id}"><i class="bi bi-pencil"></i> Edit</button>
                      ${Number(u.id) !== Number(state.user?.id || state.currentUser?.id || 0) ? `<button class="btn btn-danger btn-sm" data-delete-user="${u.id}" title="Hapus akun"><i class="bi bi-trash"></i></button>` : '<span class="muted-cell">Akun Anda</span>'}
                    </div>
                  </td>
                </tr>
              `,
                  )
                  .join("")}
            </tbody>
          </table>
        </div>
      </div>`;

        document.getElementById("add-user").onclick = () => openUserModal();

        root.querySelectorAll("[data-edit-user]").forEach((b) => {
            b.onclick = () => openUserModal(state.users.find((u) => u.id == b.dataset.editUser));
        });
        root.querySelectorAll("[data-delete-user]").forEach((b) => {
            b.onclick = () => deleteUser(b.dataset.deleteUser);
        });
    }

    async function notificationsPage(root) {
        const response = await api('/notifications');
        const items = getData(response) || [];
        root.innerHTML = `<div class="welcome"><div><h1>Pusat notifikasi</h1><p>Informasi transaksi dan aktivitas terbaru.</p></div><button class="btn btn-light" id="read-all-notifications"><i class="bi bi-check2-all"></i> Tandai semua dibaca</button></div>
        <div class="activity-list">${items.length ? items.map(n => `<article class="activity-item ${n.read_at ? '' : 'unread'}"><span class="activity-icon"><i class="bi bi-${n.kind === 'expense' ? 'arrow-up-right' : n.kind === 'income' ? 'arrow-down-left' : 'bell'}"></i></span><div class="activity-copy"><strong>${esc(n.title)}</strong><p>${esc(n.message)}</p><small>${new Date(n.created_at).toLocaleString('id-ID')}</small></div>${n.read_at ? '<span class="read-label">Dibaca</span>' : `<button class="btn btn-light btn-sm" data-read-notification="${n.id}">Tandai dibaca</button>`}</article>`).join('') : '<div class="empty-state"><i class="bi bi-bell-slash"></i><strong>Belum ada notifikasi</strong><p>Aktivitas penting akan muncul di sini.</p></div>'}</div>`;
        document.getElementById('read-all-notifications')?.addEventListener('click', async () => { await api('/notifications/read-all', {method:'POST'}); await notificationsPage(root); updateNotificationBadge(); });
        root.querySelectorAll('[data-read-notification]').forEach(btn => btn.addEventListener('click', async () => { await api(`/notifications/${btn.dataset.readNotification}/read`, {method:'POST'}); await notificationsPage(root); updateNotificationBadge(); }));
    }

    async function activityPage(root) {
        const response = await api('/audit-logs');
        const payload = getData(response);
        const items = payload?.data || [];
        root.innerHTML = `<div class="welcome"><div><h1>Audit log</h1><p>Jejak perubahan data yang dilakukan pengguna.</p></div><span class="audit-count">${payload?.total || items.length} aktivitas</span></div><div class="panel table-panel"><div class="table-wrap"><table><thead><tr><th>Waktu</th><th>Pengguna</th><th>Aktivitas</th><th>Detail</th><th>Alamat IP</th></tr></thead><tbody>${items.length ? items.map(x => `<tr><td>${new Date(x.created_at).toLocaleString('id-ID')}</td><td><strong>${esc(x.user_name || 'Pengguna dihapus')}</strong></td><td><span class="audit-action">${esc(x.action)}</span></td><td>${esc(x.description)}</td><td>${esc(x.ip_address || '-')}</td></tr>`).join('') : '<tr><td colspan="5"><div class="empty-state">Belum ada aktivitas tercatat.</div></td></tr>'}</tbody></table></div></div>`;
    }

    async function reportsPage(root) {
        const pageAtStart = state.page;
        const p = new URLSearchParams({});

        if (state.filters.start_date) {
            p.set("start_date", state.filters.start_date);
        }

        if (state.filters.end_date) {
            p.set("end_date", state.filters.end_date);
        }

        if (state.filters.type) {
            p.set("type", state.filters.type);
        }

        if (state.filters.category_id) p.set('category_id', state.filters.category_id);
        if (state.filters.user_id) p.set('user_id', state.filters.user_id);
        if (state.filters.period) p.set('period', state.filters.period);
        const [r, categoryResponse, userResponse] = await Promise.all([
            api(`/reports?${p}`), api('/categories'), api('/users')
        ]);
        const reportCategories = getData(categoryResponse) || [];
        const reportUsers = getData(userResponse) || [];

        if (
            state.page !== pageAtStart ||
            root !== document.getElementById("page-content")
        )
            return;

        state.report = getData(r);

        const s = state.report?.summary || {};
        const tx = state.report?.transactions || [];

        root.innerHTML = `
      <div class="welcome">
        <div>
          <h1>Laporan keuangan</h1>
          <p>Ringkasan dan daftar transaksi berdasarkan periode.</p>
        </div>

        <div class="report-actions"><button class="btn btn-light" id="export-report">
          <i class="bi bi-file-earmark-spreadsheet"></i> Unduh Excel (.xls)
        </button><button class="btn btn-primary" id="print-report"><i class="bi bi-file-earmark-pdf"></i> Cetak PDF</button></div>
      </div>

      <div class="panel" style="margin-bottom:17px">
        <div class="filters">
          <div class="form-group">
            <label>Dari tanggal</label>
            <input class="field" id="report-start" type="date"
              value="${esc(state.filters.start_date || "")}">
          </div>

          <div class="form-group">
            <label>Sampai tanggal</label>
            <input class="field" id="report-end" type="date"
              value="${esc(state.filters.end_date || "")}">
          </div>

          <div class="form-group">
            <label>Kategori</label>
            <select class="select" id="report-category"><option value="">Semua kategori</option>${reportCategories.map(c => `<option value="${c.id}" ${state.filters.category_id == c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
          </div>
          <div class="form-group">
            <label>Pengguna</label>
            <select class="select" id="report-user"><option value="">Semua pengguna</option>${reportUsers.map(u => `<option value="${u.id}" ${state.filters.user_id == u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select>
          </div>
          <div class="form-group">
            <label>Kelompok waktu</label>
            <select class="select" id="report-period"><option value="day" ${state.filters.period === 'day' ? 'selected' : ''}>Harian</option><option value="month" ${!state.filters.period || state.filters.period === 'month' ? 'selected' : ''}>Bulanan</option><option value="year" ${state.filters.period === 'year' ? 'selected' : ''}>Tahunan</option></select>
          </div>
          <div class="form-group">
            <label>Jenis transaksi</label>
            <select class="select" id="report-type">
              <option value="">Semua jenis</option>
              <option value="income" ${state.filters.type === "income" ? "selected" : ""}>
                Pemasukan
              </option>
              <option value="expense" ${state.filters.type === "expense" ? "selected" : ""}>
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

      <div class="panel trend-panel" style="margin-bottom:17px">
        <div class="panel-head"><div><div class="panel-title">Tren keuangan</div><div class="panel-sub">Perbandingan pemasukan dan pengeluaran</div></div></div>
        <div class="trend-list">${(state.report?.series || []).length ? state.report.series.map(point => { const max = Math.max(...state.report.series.map(x => Math.max(Number(x.income), Number(x.expense))), 1); return `<div class="trend-row"><span>${esc(point.period)}</span><div class="trend-track"><i class="trend-income" style="width:${Math.max(0, Number(point.income) / max * 100)}%"></i><i class="trend-expense" style="width:${Math.max(0, Number(point.expense) / max * 100)}%"></i></div><small>${money(point.income)} / ${money(point.expense)}</small></div>`; }).join('') : '<div class="empty-state">Belum ada data untuk periode ini.</div>'}</div>
        <div class="trend-legend"><span><i class="dot" style="background:#16845b"></i>Pemasukan</span><span><i class="dot" style="background:#d95d58"></i>Pengeluaran</span></div>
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

        document.getElementById("run-report").onclick = () => {
            state.filters = {
                start_date: document.getElementById("report-start").value,
                end_date: document.getElementById("report-end").value,
                type: document.getElementById("report-type").value,
                category_id: document.getElementById("report-category").value,
                user_id: document.getElementById("report-user").value,
                period: document.getElementById("report-period").value,
            };

            lastUpdatePage = null;
            lastUpdateSignature = null;

            reportsPage(root).catch((e) => toast(e.message, true));
        };

        document.getElementById("clear-report").onclick = () => {
            state.filters = {};
            lastUpdatePage = null;
            lastUpdateSignature = null;

            reportsPage(root).catch((e) => toast(e.message, true));
        };

        document.getElementById("export-report").onclick = () => exportExcelReport(tx, s, state.report?.filters || state.filters);
        document.getElementById("print-report").onclick = () => window.print();

        bindTableActions(root);
    }

    async function exportFilteredTransactions() {
        const button = document.getElementById("export-transactions");
        if (button) {
            button.disabled = true;
            button.innerHTML =
                '<i class="bi bi-hourglass-split"></i> Menyiapkan...';
        }
        try {
            const allRows = [];
            const perPage = 100;
            let page = 1;
            let lastPage = 1;
            do {
                const params = new URLSearchParams({
                    ...state.filters,
                    per_page: perPage,
                    page,
                });
                const response = await api(`/transactions?${params}`);
                allRows.push(...(getData(response) || []));
                lastPage = Number(response.meta?.last_page || 1);
                page++;
            } while (page <= lastPage);
            exportCSV(allRows);
            toast(
                `${allRows.length.toLocaleString("id-ID")} transaksi berhasil diekspor.`,
            );
        } catch (e) {
            toast(e.message, true);
        } finally {
            if (button && button.isConnected) {
                button.disabled = false;
                button.innerHTML = '<i class="bi bi-download"></i> Ekspor CSV';
            }
        }
    }

    function exportExcelReport(rows, summary, filters) {
        const escapeXml = (value) => String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
        const cell = (value, type = "String", style = "") => `<Cell${style ? ` ss:StyleID="${style}"` : ""}><Data ss:Type="${type}">${escapeXml(value)}</Data></Cell>`;
        const row = (cells) => `<Row>${cells.join("")}</Row>`;
        const detailRows = [
            row(["Tanggal", "Jenis", "Keterangan", "Kategori", "Pengguna", "Nominal", "Uang Dibayar/Diterima", "Kembalian"].map(v => cell(v, "String", "Header"))),
            ...rows.map(t => row([
                cell(t.transaction_date || ""),
                cell(t.type === "income" ? "Pemasukan" : "Pengeluaran"),
                cell(t.description || ""),
                cell(t.category?.name || ""),
                cell(t.user?.name || ""),
                cell(Number(t.amount || 0), "Number", t.type === "income" ? "Income" : "Expense"),
                cell(t.cash_received == null ? "" : Number(t.cash_received), t.cash_received == null ? "String" : "Number"),
                cell(t.change_amount == null ? "" : Number(t.change_amount), t.change_amount == null ? "String" : "Number"),
            ]))
        ].join("");
        const summaryRows = [
            row([cell("KASFLOW — LAPORAN KEUANGAN", "String", "Title")]),
            row([cell("Dibuat pada"), cell(new Date().toLocaleString("id-ID"))]),
            row([cell("Tanggal mulai"), cell(filters?.start_date || "Semua tanggal")]),
            row([cell("Tanggal akhir"), cell(filters?.end_date || "Semua tanggal")]),
            row([cell("Jenis transaksi"), cell(filters?.type === "income" ? "Pemasukan" : filters?.type === "expense" ? "Pengeluaran" : "Semua jenis")]),
            row([cell("Kategori"), cell(filters?.category_id || "Semua kategori")]),
            row([cell("Pengguna"), cell(filters?.user_id || "Semua pengguna")]),
            row([cell("Total pemasukan"), cell(Number(summary?.total_income || 0), "Number", "Income")]),
            row([cell("Total pengeluaran"), cell(Number(summary?.total_expense || 0), "Number", "Expense")]),
            row([cell("Saldo bersih"), cell(Number(summary?.balance || 0), "Number", "Total")]),
            row([cell("Jumlah transaksi"), cell(rows.length, "Number", "Total")]),
        ].join("");
        const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Styles><Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Center"/><Font ss:FontName="Arial" ss:Size="10"/></Style><Style ss:ID="Title"><Font ss:Bold="1" ss:Size="16" ss:Color="#172554"/></Style><Style ss:ID="Header"><Font ss:Bold="1" ss:Color="#FFFFFF"/><Interior ss:Color="#172554" ss:Pattern="Solid"/></Style><Style ss:ID="Income"><Font ss:Color="#047857" ss:Bold="1"/><NumberFormat ss:Format="&quot;Rp&quot; #,##0.00"/></Style><Style ss:ID="Expense"><Font ss:Color="#B91C1C" ss:Bold="1"/><NumberFormat ss:Format="&quot;Rp&quot; #,##0.00"/></Style><Style ss:ID="Total"><Font ss:Bold="1"/><Interior ss:Color="#DBEAFE" ss:Pattern="Solid"/><NumberFormat ss:Format="&quot;Rp&quot; #,##0.00"/></Style></Styles><Worksheet ss:Name="Ringkasan"><Table>${summaryRows}</Table></Worksheet><Worksheet ss:Name="Rincian Transaksi"><Table>${detailRows}</Table></Worksheet></Workbook>`;
        const blob = new Blob(["\uFEFF", xml], { type: "application/vnd.ms-excel;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `laporan-kasflow-${new Date().toISOString().slice(0, 10)}.xls`;
        a.click();
        URL.revokeObjectURL(url);
        toast("Laporan Excel berhasil disiapkan.");
    }

    function exportCSV(rows) {
        const head = [
            "Tanggal",
            "Jenis",
            "Keterangan",
            "Kategori",
            "Pengguna",
            "Nominal",
            "Uang Dibayar/Diterima",
            "Kembalian",
        ];

        const lines = [
            head,
            ...rows.map((t) => [
                t.transaction_date,
                t.type === "income" ? "Pemasukan" : "Pengeluaran",
                t.description,
                t.category?.name || "",
                t.user?.name || "",
                t.amount,
                t.cash_received ?? "",
                t.change_amount ?? "",
            ]),
        ];

        const csv =
            "\uFEFF" +
            lines
                .map((row) =>
                    row
                        .map(
                            (v) =>
                                '"' + String(v ?? "").replace(/"/g, '""') + '"',
                        )
                        .join(";"),
                )
                .join("\n");

        const a = document.createElement("a");

        a.href = URL.createObjectURL(
            new Blob([csv], { type: "text/csv;charset=utf-8" }),
        );

        a.download = "laporan-keuangan.csv";
        a.click();

        URL.revokeObjectURL(a.href);
    }

    function modal(title, body, submitLabel = "Simpan") {
        const old = document.getElementById("modal-root");
        old?.remove();

        const wrap = document.createElement("div");
        wrap.id = "modal-root";
        wrap.className = "modal-backdrop";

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

        wrap.querySelectorAll("[data-close]").forEach((b) => {
            b.onclick = () => wrap.remove();
        });

        wrap.addEventListener("click", (e) => {
            if (e.target === wrap) wrap.remove();
        });

        return wrap;
    }

    async function openTransactionModal(type = "income", existing = null) {
        const cats = await getCategories();

        const m = modal(
            existing ? "Edit transaksi" : "Catat transaksi",
            `<form id="transaction-form" class="form-grid">

        <div class="form-group">
          <label>Jenis transaksi *</label>
          <select class="select" name="type" id="tx-type">
            <option value="income" ${type === "income" ? "selected" : ""}>
              Pemasukan
            </option>
            <option value="expense" ${type === "expense" ? "selected" : ""}>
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
            ${cats
                .filter((c) => c.is_active && c.type === type)
                .map(
                    (c) =>
                        `<option value="${c.id}" ${existing?.category_id == c.id ? "selected" : ""}>
                ${esc(c.name)}
              </option>`,
                )
                .join("")}
          </select>
        </div>

        <div class="form-group">
          <label>Nominal (Rp) *</label>
          <input class="field" type="text" id="tx-amount" name="amount"
            inputmode="numeric" autocomplete="off"
            placeholder="Contoh: 150.000"
            value="${esc(formatAmount(existing?.amount || ""))}" required>
        </div>

        <div class="form-group" id="cash-received-group">
          <label id="cash-received-label">Uang dibayarkan (Rp)</label>
          <input class="field" type="text" id="tx-cash-received"
            name="cash_received" inputmode="numeric" autocomplete="off"
            placeholder="Contoh: 100.000"
            value="${existing?.cash_received ? esc(formatAmount(existing.cash_received)) : ""}">
          <span class="hint" id="cash-received-hint">Masukkan uang tunai yang diserahkan untuk transaksi ini.</span>
        </div>

        <div class="form-group" id="change-group">
          <label id="change-label">Uang kembalian</label>
          <div class="field" id="tx-change-display" aria-live="polite"
            style="font-weight:800;background:var(--surface-soft,#f5f7f5)">Rp0</div>
          <span class="hint" id="tx-change-hint">Otomatis dihitung dari uang diterima dikurangi nominal.</span>
        </div>

        <div class="form-group full">
          <label>Keterangan *</label>
          <textarea class="field" name="description"
            placeholder="Jelaskan transaksi..." required>${esc(existing?.description || "")}</textarea>
        </div>

        <div class="form-group full">
          <div class="ocr-card">
            <div class="ocr-card-head">
              <div class="ocr-icon"><i class="bi bi-upc-scan"></i></div>
              <div class="ocr-heading">
                <strong>Scan nota otomatis</strong>
                <span>OCR membaca nominal dari foto nota untuk mengisi transaksi.</span>
              </div>
              <span class="ocr-chip">OCR</span>
            </div>
            <div class="form-group" style="margin:12px 0">
              <label for="ocr-mode">Metode pembacaan</label>
              <select class="select" id="ocr-mode">
                <option value="auto" selected> Tesseract + AI</option>
                <option value="tesseract">Tesseract</option>
                <option value="ai">AI</option>
              </select>
              <span class="hint">Mode otomatis memakai Tesseract lalu AI untuk memeriksa hasilnya. AI membutuhkan koneksi internet.</span>
            </div>
            <div class="ocr-actions" style="display:flex;gap:10px;flex-wrap:wrap">
              <button type="button" class="btn btn-light" id="ocr-gallery">
                <i class="bi bi-images"></i> Pilih dari Galeri
              </button>
              <button type="button" class="btn btn-primary" id="ocr-camera">
                <i class="bi bi-camera"></i> Ambil Foto
              </button>
              <span class="hint">Jaga nota tetap terang, fokus, dan tidak terpotong.</span>
            </div>
            <input type="file" id="ocr-gallery-input" accept="image/*" hidden>
            <input type="file" id="ocr-camera-input" accept="image/*" capture="environment" hidden>
            <div class="ocr-progress" id="ocr-progress" hidden><span></span></div>
            <div id="ocr-status" class="ocr-status" aria-live="polite">Belum ada nota yang dipindai.</div>
            <button type="button" class="btn btn-light btn-sm" id="ocr-history" style="margin-top:9px"><i class="bi bi-clock-history"></i> Riwayat hasil scan</button>
            <div id="ocr-history-list" class="ocr-history-list" hidden></div>
            <details class="ocr-details" id="ocr-details" hidden>
              <summary>Lihat teks hasil pembacaan</summary>
              <pre id="ocr-raw-text"></pre>
            </details>
          </div>
        </div>

        <div class="form-group full">
          <section class="receipt-items-card" aria-label="Rincian item nota">
            <div class="receipt-items-head">
              <div><strong>Rincian item nota</strong><span>Periksa hasil scan. Kamu bisa mengubah, menambah, atau menghapus item.</span></div>
              <button type="button" class="btn btn-light btn-sm" id="add-receipt-item"><i class="bi bi-plus-lg"></i> Tambah item</button>
            </div>
            <div id="receipt-items-empty" class="receipt-items-empty">Belum ada item. Scan nota atau tambahkan secara manual.</div>
            <div id="receipt-items-list" class="receipt-items-list"></div>
            <div class="receipt-items-total"><div><span>Total rincian item</span><strong id="receipt-items-total">Rp0</strong></div><button type="button" class="btn btn-light btn-sm" id="use-items-total">Gunakan total item</button></div>
            <span class="hint">Total item akan mengisi nominal transaksi. Periksa kembali diskon, pajak, atau biaya tambahan pada nota sebelum menyimpan.</span>
          </section>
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
            "Simpan transaksi",
        );

        const form = m.querySelector("#transaction-form");
        const amountInput = m.querySelector("#tx-amount");
        const cashReceivedInput = m.querySelector("#tx-cash-received");
        const changeDisplay = m.querySelector("#tx-change-display");
        const changeHint = m.querySelector("#tx-change-hint");
        const cashReceivedLabel = m.querySelector("#cash-received-label");
        const cashReceivedHint = m.querySelector("#cash-received-hint");
        const ocrProgress = m.querySelector("#ocr-progress");
        const ocrDetails = m.querySelector("#ocr-details");
        const ocrRawText = m.querySelector("#ocr-raw-text");
        const ocrGalleryInput = m.querySelector("#ocr-gallery-input");
        const ocrCameraInput = m.querySelector("#ocr-camera-input");
        const ocrStatus = m.querySelector("#ocr-status");
        const typeEl = m.querySelector("#tx-type");
        const categoryEl = m.querySelector("#tx-category");

        const galleryInput = m.querySelector("#proof-gallery");
        const cameraInput = m.querySelector("#proof-camera");

        const cameraBox = m.querySelector("#camera-box");
        const video = m.querySelector("#camera-preview");
        const previewBox = m.querySelector("#proof-preview-box");
        const preview = m.querySelector("#proof-preview");

        let selectedFile = null;
        let cameraStream = null;
        let previewUrl = null;
        let facingMode = "environment";
        let receiptItems = Array.isArray(existing?.items) ? existing.items.map((item) => ({
            name: item.name || "",
            quantity: Number(item.quantity || 1),
            unit_price: item.unit_price === null ? "" : String(item.unit_price ?? ""),
            subtotal: item.subtotal === null ? "" : String(item.subtotal ?? ""),
        })) : [];

        const itemList = m.querySelector("#receipt-items-list");
        const itemEmpty = m.querySelector("#receipt-items-empty");
        const itemTotalDisplay = m.querySelector("#receipt-items-total");

        function normalizeReceiptQuantity(value) {
            if (value === null || value === undefined || value === "") return 1;

            let quantity = Number(String(value).trim().replace(",", "."));
            if (!Number.isFinite(quantity) || quantity <= 0) return 1;

            // Pada nota Indonesia, hasil OCR kadang mengubah "1.000" menjadi 1000.
            // Kuantitas bulat kelipatan 1.000 dikoreksi menjadi satuan desimal.
            // Contoh: 1000 -> 1, 2000 -> 2.
            if (Number.isInteger(quantity) && quantity >= 1000 && quantity <= 100000
                && quantity % 1000 === 0) {
                quantity = quantity / 1000;
            }

            return quantity;
        }

        function itemNumber(value) {
            const parsed = Number(String(value ?? "").replace(/[^0-9.]/g, ""));
            return Number.isFinite(parsed) ? parsed : 0;
        }

        function itemMoney(value) {
            return Number(String(value ?? "").replace(/\D/g, "")) || 0;
        }

        function renderReceiptItems() {
            itemEmpty.hidden = receiptItems.length > 0;
            itemList.innerHTML = receiptItems.map((item, index) => `
              <div class="receipt-item-row" data-item-index="${index}">
                <div class="receipt-item-main">
                  <label>Nama item</label>
                  <input class="field" data-item-field="name" value="${esc(item.name)}" maxlength="180" placeholder="Nama barang">
                </div>
                <div class="receipt-item-grid">
                  <div><label>Qty</label><input class="field" data-item-field="quantity" type="number" min="0.001" step="0.001" value="${esc(normalizeReceiptQuantity(item.quantity))}"></div>
                  <div><label>Harga satuan</label><input class="field" data-item-field="unit_price" inputmode="numeric" value="${esc(item.unit_price === "" ? "" : formatAmount(item.unit_price))}" placeholder="Opsional"></div>
                  <div><label>Subtotal</label><input class="field" data-item-field="subtotal" inputmode="numeric" value="${esc(item.subtotal === "" ? "" : formatAmount(item.subtotal))}" placeholder="Opsional"></div>
                  <button type="button" class="btn btn-danger btn-sm receipt-item-remove" data-remove-item="${index}" aria-label="Hapus item"><i class="bi bi-trash"></i></button>
                </div>
              </div>`).join("");
            updateReceiptItemTotal(false);
        }

        function updateReceiptItemTotal(syncAmount = true) {
            const total = receiptItems.reduce((sum, item) => {
                const subtotal = item.subtotal !== "" && item.subtotal !== null
                    ? itemMoney(item.subtotal)
                    : itemNumber(item.quantity) * itemMoney(item.unit_price);
                return sum + subtotal;
            }, 0);
            itemTotalDisplay.textContent = money(total);
            if (syncAmount && receiptItems.length && total > 0) {
                amountInput.value = formatAmount(Math.round(total));
                updateChange();
            }
        }

        function setReceiptItems(items) {
            receiptItems = (Array.isArray(items) ? items : []).filter((item) => item && String(item.name || "").trim()).map((item) => ({
                name: String(item.name || "").trim(),
                quantity: normalizeReceiptQuantity(item.quantity),
                unit_price: item.unit_price === null || item.unit_price === undefined ? "" : String(item.unit_price),
                subtotal: item.subtotal === null || item.subtotal === undefined ? "" : String(item.subtotal),
            }));
            renderReceiptItems();
            updateReceiptItemTotal(false);
        }

        itemList.addEventListener("input", (event) => {
            const field = event.target.dataset.itemField;
            const row = event.target.closest("[data-item-index]");
            if (!field || !row) return;
            const index = Number(row.dataset.itemIndex);
            if (!receiptItems[index]) return;
            if (field === "unit_price" || field === "subtotal") {
                const formatted = formatAmount(event.target.value);
                event.target.value = formatted;
                receiptItems[index][field] = formatted;
            } else if (field === "quantity") {
                receiptItems[index][field] = event.target.value;
            } else {
                receiptItems[index][field] = event.target.value;
            }
            if (field === "quantity" || field === "unit_price") {
                const quantity = normalizeReceiptQuantity(receiptItems[index].quantity);
                const unitPrice = itemMoney(receiptItems[index].unit_price);
                if (receiptItems[index].unit_price !== "") receiptItems[index].subtotal = formatAmount(Math.round(quantity * unitPrice));
                const subtotalInput = row.querySelector('[data-item-field="subtotal"]');
                if (subtotalInput && receiptItems[index].unit_price !== "") subtotalInput.value = receiptItems[index].subtotal;
            }
            updateReceiptItemTotal(false);
        });

        itemList.addEventListener("click", (event) => {
            const button = event.target.closest("[data-remove-item]");
            if (!button) return;
            receiptItems.splice(Number(button.dataset.removeItem), 1);
            renderReceiptItems();
            updateReceiptItemTotal(false);
        });

        m.querySelector("#add-receipt-item").addEventListener("click", () => {
            receiptItems.push({ name: "", quantity: 1, unit_price: "", subtotal: "" });
            renderReceiptItems();
            const inputs = itemList.querySelectorAll('[data-item-field="name"]');
            inputs[inputs.length - 1]?.focus();
        });

        m.querySelector("#use-items-total").addEventListener("click", () => {
            const total = receiptItems.reduce((sum, item) => sum + (item.subtotal !== "" ? itemMoney(item.subtotal) : itemNumber(item.quantity) * itemMoney(item.unit_price)), 0);
            if (!total) { toast("Belum ada subtotal item yang bisa digunakan.", true); return; }
            amountInput.value = formatAmount(Math.round(total));
            updateChange();
            toast("Nominal transaksi diperbarui dari total item.");
        });

        renderReceiptItems();

        function stopCamera() {
            if (cameraStream) {
                cameraStream.getTracks().forEach((track) => track.stop());
                cameraStream = null;
            }

            video.srcObject = null;
            cameraBox.style.display = "none";
        }

        function clearPreview() {
            if (previewUrl) {
                URL.revokeObjectURL(previewUrl);
                previewUrl = null;
            }
        }

        function showPreview(file) {
            if (!file || !file.type.startsWith("image/")) {
                toast("File harus berupa gambar.", true);
                return;
            }

            clearPreview();

            selectedFile = file;
            previewUrl = URL.createObjectURL(file);
            preview.src = previewUrl;
            previewBox.style.display = "block";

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
            galleryInput.value = "";
            cameraInput.value = "";

            clearPreview();
            preview.removeAttribute("src");
            previewBox.style.display = "none";
        }

        function numericValue(value) {
            return Number(String(value ?? "").replace(/\D/g, "")) || 0;
        }

        function updateChange() {
            const amount = numericValue(amountInput.value);
            const receivedText = cashReceivedInput.value.trim();
            const received = numericValue(receivedText);

            if (!receivedText) {
                changeDisplay.textContent = money(0);
                changeHint.textContent =
                    "Masukkan uang diterima untuk menghitung kembalian.";
                changeHint.style.color = "";
                return;
            }

            if (received < amount) {
                changeDisplay.textContent = money(0);
                changeHint.textContent = `Uang masih kurang ${money(amount - received)}.`;
                changeHint.style.color = "#d97706";
                return;
            }

            changeDisplay.textContent = money(received - amount);
            changeHint.textContent = "Kembalian dihitung otomatis.";
            changeHint.style.color = "#16a34a";
        }

        amountInput.addEventListener("input", () => {
            amountInput.value = formatAmount(amountInput.value);
            updateChange();
        });

        cashReceivedInput.addEventListener("input", () => {
            cashReceivedInput.value = formatAmount(cashReceivedInput.value);
            updateChange();
        });

        updateChange();
        updateCashLabels();

        function updateCashLabels() {
            const isExpense = typeEl.value === "expense";
            cashReceivedLabel.textContent = isExpense
                ? "Uang dibayarkan (Rp)"
                : "Uang diterima (Rp)";
            cashReceivedHint.textContent = isExpense
                ? "Masukkan uang yang diserahkan untuk membayar transaksi."
                : "Masukkan uang yang diterima dari transaksi.";
            changeHint.textContent = cashReceivedInput.value.trim()
                ? changeHint.textContent
                : isExpense
                  ? "Kembalian dari pembayaran akan dihitung otomatis."
                  : "Selisih uang yang diterima dan nominal dihitung otomatis.";
        }

        function loadTesseract() {
            if (window.Tesseract) return Promise.resolve(window.Tesseract);
            if (window.__kasflowTesseractLoading)
                return window.__kasflowTesseractLoading;

            window.__kasflowTesseractLoading = new Promise(
                (resolve, reject) => {
                    const script = document.createElement("script");
                    script.src =
                        "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
                    script.async = true;
                    script.onload = () =>
                        window.Tesseract
                            ? resolve(window.Tesseract)
                            : reject(
                                  new Error(
                                      "Library OCR tidak berhasil dimuat.",
                                  ),
                              );
                    script.onerror = () =>
                        reject(
                            new Error(
                                "Gagal memuat library OCR. Periksa koneksi internet.",
                            ),
                        );
                    document.head.appendChild(script);
                },
            );

            return window.__kasflowTesseractLoading;
        }

        function findReceiptAmount(text) {
            const lines = String(text || "")
                .split(/\r?\n/)
                .map((line) => line.trim())
                .filter(Boolean);

            function parseAmount(value) {
                const cleaned = String(value).replace(/[^\d.,]/g, "");
                if (!cleaned) return 0;

                // Format Indonesia: 30.200 atau 30,200
                if (/^\d{1,3}(?:[.,]\d{3})+$/.test(cleaned)) {
                    return Number(cleaned.replace(/[.,]/g, ""));
                }

                // Format tanpa pemisah: 30200
                if (/^\d{4,}$/.test(cleaned)) {
                    return Number(cleaned);
                }

                return 0;
            }

            const amountPattern =
                /(?:rp\.?\s*)?\d{1,3}(?:[.,]\d{3})+|(?:rp\.?\s*)?\d{4,}/gi;

            const totalKeywords =
  /\b(total|tofal|grand\s*total|jumlah|total\s*bayar|amount\s*due|net\s*total|tagihan|harus\s*dibayar)\b/i;

            const excludedKeywords =
  /\b(dpp|ppn|pajak|tax|hemat|diskon|discount|kembali|change|tunai|cash|subtotal|nomor|no\.?|invoice|trx|transaksi|tanggal|telp|telepon|sms|wa|hp|phone|kontak|customer\s*service)\b/i;

            const candidates = [];

            for (const line of lines) {
                if (!totalKeywords.test(line) || excludedKeywords.test(line)) {
                    continue;
                }

                const matches = line.match(amountPattern);
                if (!matches?.length) continue;

                const amount = parseAmount(matches[matches.length - 1]);

                if (amount >= 100) {
                    candidates.push({
                        amount,
                        score: /grand\s*total|total\s*bayar|harus\s*dibayar|amount\s*due/i.test(
                            line,
                        )
                            ? 3
                            : 2,
                    });
                }
            }

            candidates.sort((a, b) => b.score - a.score);

            return candidates[0]?.amount || 0;
        }

        async function requestAiReceiptOcr(file) {
            const formData = new FormData();
            formData.append("image", file);

            const response = await api("/ocr/receipt", {
                method: "POST",
                body: formData,
            });

            return getData(response);
        }

        async function runReceiptOcr(file) {
            if (!file) return;
            if (!file.type.startsWith("image/")) {
                toast("File nota harus berupa gambar.", true);
                return;
            }
            if (file.size > 12 * 1024 * 1024) {
                toast("Ukuran foto maksimal 12 MB.", true);
                return;
            }

            const mode = m.querySelector("#ocr-mode")?.value || "auto";
            showPreview(file);
            ocrStatus.textContent = "Menyiapkan pembacaan nota...";
            ocrStatus.classList.remove("success", "error");
            ocrProgress.hidden = false;
            ocrProgress.style.setProperty("--progress", "0%");
            ocrDetails.hidden = true;
            ocrRawText.textContent = "";

            let tesseractAmount = null;
            let tesseractText = "";
            let tesseractConfidence = 0;
            let aiResult = null;
            let aiError = null;

            try {
                if (mode !== "ai") {
                    ocrStatus.textContent = "Membaca nota dengan Tesseract...";
                    const Tesseract = await loadTesseract();
                    const result = await Tesseract.recognize(file, "ind+eng", {
                        logger: (info) => {
                            if (info.status === "recognizing text") {
                                const percent = Math.round((info.progress || 0) * 100);
                                ocrStatus.textContent = `Tesseract membaca nota... ${percent}%`;
                                ocrProgress.style.setProperty("--progress", `${percent}%`);
                            }
                        },
                    });

                    tesseractText = result.data?.text || "";
                    tesseractAmount = findReceiptAmount(tesseractText) || null;
                    tesseractConfidence = Number(result.data?.confidence || 0);
                }

                if (mode === "ai" || mode === "auto") {
                    ocrStatus.textContent = mode === "ai"
                        ? "AI sedang membaca nota..."
                        : "AI sedang memeriksa hasil Tesseract...";
                    ocrProgress.style.setProperty("--progress", "75%");

                    try {
                        aiResult = await requestAiReceiptOcr(file);
                    } catch (error) {
                        aiError = error;
                    }
                }

                const aiAmount =
                    Number(aiResult?.amount) ||
                    findReceiptAmount(aiResult?.raw_text || "") ||
                    null;
                const aiConfidence = Number(aiResult?.confidence || 0);
                let detected = null;
                let sourceLabel = "";

                // Isi rincian item segera setelah AI selesai, walaupun nominal total nota
                // belum berhasil dikenali. User tetap dapat memeriksa dan mengoreksi item.
                if (Array.isArray(aiResult?.items) && aiResult.items.length) {
                    setReceiptItems(aiResult.items);
                }

                if (mode === "ai") {
                    detected = aiAmount;
                    sourceLabel = "AI";
                } else if (mode === "tesseract") {
                    detected = tesseractAmount;
                    sourceLabel = "Tesseract";
                } else {
                    // AI menjadi pemeriksa kedua. Gunakan hasil AI hanya jika model
                    // menyatakan nominalnya cukup yakin; jika tidak, pertahankan OCR lokal.
                    if (aiAmount && aiConfidence >= 0.65) {
                        detected = aiAmount;
                        sourceLabel = "AI (verifikasi)";
                    } else {
                        detected = tesseractAmount;
                        sourceLabel = "Tesseract";
                    }
                }

                const combinedText = [
                    tesseractText ? "HASIL TESSERACT:\n" + tesseractText : "",
                    aiResult?.raw_text ? "HASIL AI:\n" + aiResult.raw_text : "",
                ].filter(Boolean).join("\n\n");

                ocrRawText.textContent = combinedText || "Tidak ada teks yang berhasil dibaca.";
                ocrDetails.hidden = false;
                ocrProgress.style.setProperty("--progress", "100%");
                ocrProgress.hidden = true;

                if (!detected && receiptItems.length) {
                    const itemsTotal = receiptItems.reduce((sum, item) => {
                        const subtotal = item.subtotal !== "" && item.subtotal !== null
                            ? itemMoney(item.subtotal)
                            : itemNumber(item.quantity) * itemMoney(item.unit_price);
                        return sum + subtotal;
                    }, 0);
                    if (itemsTotal > 0) {
                        detected = Math.round(itemsTotal);
                        sourceLabel = "total rincian item (perkiraan)";
                    }
                }

                if (!detected) {
                    ocrStatus.textContent = aiError
                        ? `${aiError.message} Item yang berhasil dibaca tetap ditampilkan jika ada. Isi nominal manual atau coba foto ulang.`
                        : `Nominal total belum ditemukan. ${receiptItems.length ? "Item sudah diisi; periksa dan isi nominal transaksi secara manual." : "Isi secara manual atau coba foto nota yang lebih jelas."}`;
                    ocrStatus.classList.add("error");
                    toast(receiptItems.length ? "Item berhasil dibaca, tetapi nominal total perlu diperiksa." : "OCR belum menemukan nominal. Silakan periksa foto.", true);
                    return;
                }

                amountInput.value = formatAmount(detected);
                if (aiResult?.merchant && !form.elements.description.value.trim()) {
                    form.elements.description.value = `Pembelian di ${aiResult.merchant}`;
                }
                if (aiResult?.date && /^\d{4}-\d{2}-\d{2}$/.test(aiResult.date)) {
                    form.elements.transaction_date.value = aiResult.date;
                }
                updateChange();

                let statusText = `Nominal ${money(detected)} terdeteksi melalui ${sourceLabel}. ${receiptItems.length ? `${receiptItems.length} item ditemukan.` : "Item belum terbaca; bisa ditambahkan manual."} Periksa sebelum menyimpan.`;
                if (mode === "auto" && aiError) {
                    statusText += " AI tidak tersedia; hasil Tesseract digunakan.";
                } else if (mode === "auto" && aiAmount && aiConfidence < 0.65) {
                    statusText += " Keyakinan AI rendah; hasil Tesseract dipertahankan.";
                }

                ocrStatus.textContent = statusText;
                ocrStatus.classList.add("success");
                toast("Scan selesai. Periksa nominal sebelum menyimpan.");
            } catch (error) {
                console.error("OCR error:", error);
                ocrProgress.hidden = true;
                ocrStatus.textContent = error.message || "OCR gagal dijalankan.";
                ocrStatus.classList.add("error");
                toast(error.message || "Gagal membaca nota.", true);
            }
        }

        m.querySelector("#ocr-gallery").addEventListener("click", () => {
            ocrGalleryInput.click();
        });

        m.querySelector("#ocr-camera").addEventListener("click", () => {
            ocrCameraInput.click();
        });

        async function handleOcrFile(input) {
            const file = input.files?.[0];
            if (file) await runReceiptOcr(file);
            input.value = "";
        }

        ocrGalleryInput.addEventListener("change", () => handleOcrFile(ocrGalleryInput));
        ocrCameraInput.addEventListener("change", () => handleOcrFile(ocrCameraInput));
        m.querySelector("#ocr-history").addEventListener("click", async () => {
            const list = m.querySelector("#ocr-history-list");
            list.hidden = false;
            list.innerHTML = '<div class="hint">Memuat riwayat...</div>';
            try {
                const history = getData(await api('/ocr/history')) || [];
                list.innerHTML = history.length ? history.map(item => `<div class="ocr-history-row"><strong>${money(item.amount)}</strong><span>${esc(item.merchant || 'Nama toko tidak terbaca')}</span><small>${new Date(item.created_at).toLocaleString('id-ID')}</small></div>`).join('') : '<div class="hint">Belum ada riwayat scan.</div>';
            } catch (error) { list.innerHTML = `<div class="hint">${esc(error.message)}</div>`; }
        });


        typeEl.addEventListener("change", () => {
            updateCashLabels();
            updateChange();
            categoryEl.innerHTML = cats
                .filter((c) => c.is_active && c.type === typeEl.value)
                .map((c) => `<option value="${c.id}">${esc(c.name)}</option>`)
                .join("");
        });

        m.querySelector("#choose-gallery").addEventListener("click", () => {
            galleryInput.click();
        });

        m.querySelector("#choose-camera").addEventListener(
            "click",
            async () => {
                if (!navigator.mediaDevices?.getUserMedia) {
                    cameraInput.click();
                    return;
                }

                try {
                    stopCamera();

                    cameraStream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: { ideal: facingMode } },
                        audio: false,
                    });

                    video.srcObject = cameraStream;
                    cameraBox.style.display = "block";

                    await video.play();
                } catch (error) {
                    stopCamera();

                    if (
                        error.name === "NotAllowedError" ||
                        error.name === "PermissionDeniedError"
                    ) {
                        toast(
                            "Izin kamera ditolak. Periksa izin kamera browser.",
                            true,
                        );
                    } else {
                        toast(
                            "Kamera langsung tidak tersedia. Membuka kamera perangkat...",
                        );
                        cameraInput.click();
                    }
                }
            },
        );

        galleryInput.addEventListener("change", () => handleFile(galleryInput));
        cameraInput.addEventListener("change", () => handleFile(cameraInput));

        m.querySelector("#switch-camera").addEventListener(
            "click",
            async () => {
                facingMode =
                    facingMode === "environment" ? "user" : "environment";

                stopCamera();

                try {
                    cameraStream = await navigator.mediaDevices.getUserMedia({
                        video: { facingMode: { ideal: facingMode } },
                        audio: false,
                    });

                    video.srcObject = cameraStream;
                    cameraBox.style.display = "block";

                    await video.play();
                } catch (error) {
                    stopCamera();
                    toast("Kamera lain tidak tersedia.", true);
                }
            },
        );

        m.querySelector("#close-camera").addEventListener("click", stopCamera);

        m.querySelector("#capture-photo").addEventListener("click", () => {
            if (!video.videoWidth || !video.videoHeight) {
                toast("Kamera belum siap.", true);
                return;
            }

            const canvas = document.createElement("canvas");
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;

            canvas
                .getContext("2d")
                .drawImage(video, 0, 0, canvas.width, canvas.height);

            canvas.toBlob(
                (blob) => {
                    if (!blob) {
                        toast("Gagal mengambil foto.", true);
                        return;
                    }

                    const file = new File(
                        [blob],
                        `bukti-transaksi-${Date.now()}.jpg`,
                        { type: "image/jpeg" },
                    );

                    showPreview(file);
                },
                "image/jpeg",
                0.85,
            );
        });

        m.querySelector("#remove-proof").addEventListener("click", removePhoto);

        m.querySelectorAll("[data-close]").forEach((button) => {
            button.addEventListener("click", () => {
                stopCamera();
                clearPreview();
            });
        });

        m.addEventListener("click", (event) => {
            if (event.target === m) {
                stopCamera();
                clearPreview();
            }
        });

        m.querySelector("#modal-submit").addEventListener("click", async () => {
            if (!form.reportValidity()) return;

            const fd = new FormData(form);

            const payload = {
                type: fd.get("type"),
                transaction_date: fd.get("transaction_date"),
                category_id: Number(fd.get("category_id")),
                amount: Number(
                    String(fd.get("amount") || "").replace(/\D/g, ""),
                ),
                cash_received: String(fd.get("cash_received") || "").trim()
                    ? Number(String(fd.get("cash_received")).replace(/\D/g, ""))
                    : null,
                description: fd.get("description"),
                items: receiptItems.filter((item) => String(item.name || "").trim()).map((item) => ({
                    name: String(item.name).trim(),
                    quantity: normalizeReceiptQuantity(item.quantity),
                    unit_price: item.unit_price === "" ? null : itemMoney(item.unit_price),
                    subtotal: item.subtotal === "" ? null : itemMoney(item.subtotal),
                })),
            };

            const submitButton = m.querySelector("#modal-submit");
            submitButton.disabled = true;
            submitButton.textContent = "Menyimpan...";

            try {
                let result;

                if (existing) {
                    result = await api(`/transactions/${existing.id}`, {
                        method: "PUT",
                        body: JSON.stringify(payload),
                    });
                } else {
                    result = await api("/transactions", {
                        method: "POST",
                        body: JSON.stringify(payload),
                    });
                }

                const transaction = getData(result);
                const transactionId = existing?.id || transaction?.id;

                if (selectedFile && transactionId) {
                    const proofData = new FormData();
                    proofData.append("proof", selectedFile);

                    await api(`/transactions/${transactionId}/proof`, {
                        method: "POST",
                        body: proofData,
                    });
                }

                stopCamera();
                clearPreview();
                m.remove();

                toast("Transaksi berhasil disimpan.");

                await refreshCurrent();
            } catch (error) {
                toast(error.message, true);
                submitButton.disabled = false;
                submitButton.textContent = "Simpan transaksi";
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

    // Pop-up konfirmasi hapus (pengganti confirm() bawaan browser)
    function confirmDelete({
        title,
        message,
        detail = "",
        confirmLabel = "Ya, hapus",
        onConfirm,
    }) {
        const m = modal(
            title,
            `<div style="text-align:center;padding:6px 0">
        <div style="font-size:42px;color:#d9534f;line-height:1">
          <i class="bi bi-exclamation-triangle"></i>
        </div>
        <p style="margin:12px 0 4px;font-weight:600">${message}</p>
        ${detail ? `<p style="margin:0;color:var(--muted)">${detail}</p>` : ""}
        <p style="margin:10px 0 0;font-size:12px;color:var(--muted)">
          Tindakan ini tidak dapat dibatalkan.
        </p>
      </div>`,
            confirmLabel,
        );

        const submit = m.querySelector("#modal-submit");
        submit.classList.remove("btn-primary");
        submit.classList.add("btn-danger");

        submit.onclick = async () => {
            submit.disabled = true;
            submit.textContent = "Menghapus...";

            try {
                await onConfirm();
                m.remove();
            } catch (e) {
                toast(e.message, true);
                submit.disabled = false;
                submit.textContent = confirmLabel;
            }
        };
    }

    async function deleteTransactionsBulk(ids) {
        confirmDelete({
            title: "Hapus banyak transaksi?",
            message: `Kamu akan menghapus ${ids.length} transaksi sekaligus.`,
            detail: "Transaksi dan bukti yang terlampir akan ikut dihapus. Tindakan ini tidak dapat dibatalkan.",
            confirmLabel: `Hapus ${ids.length} transaksi`,
            onConfirm: async () => {
                const result = getData(await api('/transactions/bulk', { method: 'DELETE', body: JSON.stringify({ ids }) }));
                toast(`${result?.deleted_count ?? ids.length} transaksi berhasil dihapus.`);
                await refreshCurrent();
            },
        });
    }

    async function deleteUser(id) {
        const user = state.users.find(u => String(u.id) === String(id));
        if (!user) return;
        confirmDelete({
            title: "Hapus akun pengguna?",
            message: `Yakin ingin menghapus akun ${esc(user.name)}?`,
            detail: "Akun yang masih memiliki riwayat transaksi atau bukti transaksi tidak dapat dihapus. Nonaktifkan akun tersebut jika ingin mencabut aksesnya.",
            onConfirm: async () => {
                await api(`/users/${id}`, { method: 'DELETE' });
                toast('Akun pengguna berhasil dihapus.');
                await refreshCurrent();
            },
        });
    }

    async function deleteTransaction(id) {
        const t = state.transactions.find((x) => String(x.id) === String(id));

        confirmDelete({
            title: "Hapus transaksi?",
            message: "Apakah kamu yakin ingin menghapus transaksi ini?",
            detail: t
                ? `${esc(t.description || "-")} · ${money(t.amount)}`
                : "",
            onConfirm: async () => {
                await api(`/transactions/${id}`, { method: "DELETE" });
                toast("Transaksi dihapus.");
                await refreshCurrent();
            },
        });
    }

    async function showProof(id) {
        try {
            const blob = await api(`/transactions/${id}/proof`);

            if (!(blob instanceof Blob)) {
                throw new Error(
                    "Format bukti transaksi dari server tidak sesuai.",
                );
            }

            const url = URL.createObjectURL(blob);

            const m = modal(
                "Bukti transaksi",
                `<img src="${url}" alt="Bukti transaksi"
          style="width:100%;max-height:65vh;object-fit:contain;border-radius:12px;background:#f5f7f5">`,
                "Tutup",
            );

            m.querySelector("#modal-submit").onclick = () => {
                m.remove();
                URL.revokeObjectURL(url);
            };

            m.querySelectorAll("[data-close]").forEach((button) => {
                button.addEventListener("click", () =>
                    URL.revokeObjectURL(url),
                );
            });
        } catch (e) {
            toast(e.message, true);
        }
    }

    function openCategoryModal(cat = null) {
        const m = modal(
            cat ? "Edit kategori" : "Tambah kategori",
            `<form id="category-form" class="form-grid">
        <div class="form-group full">
          <label>Nama kategori *</label>
          <input class="field" name="name"
            value="${esc(cat?.name || "")}"
            placeholder="Contoh: Operasional" required>
        </div>

        <div class="form-group">
          <label>Jenis *</label>
          <select class="select" name="type">
            <option value="income" ${cat?.type === "income" ? "selected" : ""}>
              Pemasukan
            </option>
            <option value="expense" ${cat?.type === "expense" ? "selected" : ""}>
              Pengeluaran
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Status</label>
          <select class="select" name="is_active">
            <option value="1" ${cat?.is_active !== false ? "selected" : ""}>
              Aktif
            </option>
            <option value="0" ${cat?.is_active === false ? "selected" : ""}>
              Nonaktif
            </option>
          </select>
        </div>

        <div class="form-group full">
          <label>Deskripsi</label>
          <textarea class="field" name="description"
            placeholder="Deskripsi kategori">${esc(cat?.description || "")}</textarea>
        </div>
      </form>`,
        );

        m.querySelector("#modal-submit").onclick = async () => {
            const f = m.querySelector("form");

            if (!f.reportValidity()) return;

            const fd = new FormData(f);

            const data = {
                name: fd.get("name"),
                type: fd.get("type"),
                is_active: fd.get("is_active") === "1",
                description: fd.get("description") || null,
            };

            try {
                await api(cat ? `/categories/${cat.id}` : "/categories", {
                    method: cat ? "PUT" : "POST",
                    body: JSON.stringify(data),
                });

                m.remove();
                toast("Kategori berhasil disimpan.");

                await refreshCurrent();
            } catch (e) {
                toast(e.message, true);
            }
        };
    }

    async function deleteCategory(id) {
        confirmDelete({
            title: "Hapus kategori?",
            message: "Apakah kamu yakin ingin menghapus kategori ini?",
            detail: "Kategori yang sudah dipakai transaksi tidak dapat dihapus.",
            onConfirm: async () => {
                await api(`/categories/${id}`, { method: "DELETE" });
                toast("Kategori dihapus.");
                await refreshCurrent();
            },
        });
    }

    function openUserModal(user = null) {
        const m = modal(
            user ? "Edit pengguna" : "Tambah pengguna",
            `<form id="user-form" class="form-grid">
        <div class="form-group full">
          <label>Nama lengkap *</label>
          <input class="field" name="name"
            value="${esc(user?.name || "")}" required>
        </div>

        <div class="form-group full">
          <label>Email *</label>
          <input class="field" type="email" name="email"
            value="${esc(user?.email || "")}" required>
        </div>

        <div class="form-group">
          <label>Role *</label>
          <select class="select" name="role">
            <option value="employee" ${user?.role !== "admin" ? "selected" : ""}>
              User
            </option>
            <option value="admin" ${user?.role === "admin" ? "selected" : ""}>
              Admin
            </option>
          </select>
        </div>

        <div class="form-group">
          <label>Status</label>
          <select class="select" name="is_active">
            <option value="1" ${user?.is_active !== false ? "selected" : ""}>
              Aktif
            </option>
            <option value="0" ${user?.is_active === false ? "selected" : ""}>
              Nonaktif
            </option>
          </select>
        </div>

        <div class="form-group full">
          <label>Password ${user ? "(kosongkan jika tidak diubah)" : "*"}</label>
          <input class="field" type="password" name="password"
            ${user ? "" : "required"}
            minlength="8" autocomplete="new-password">
        </div>
      </form>`,
        );

        m.querySelector("#modal-submit").onclick = async () => {
            const f = m.querySelector("form");

            if (!f.reportValidity()) return;

            const fd = new FormData(f);

            const data = {
                name: fd.get("name"),
                email: fd.get("email"),
                role: fd.get("role"),
                is_active: fd.get("is_active") === "1",
            };

            if (fd.get("password")) {
                data.password = fd.get("password");
                data.password_confirmation = fd.get("password");
            }

            try {
                await api(user ? `/users/${user.id}` : "/users", {
                    method: user ? "PUT" : "POST",
                    body: JSON.stringify(data),
                });

                m.remove();
                toast("Data pengguna berhasil disimpan.");

                await refreshCurrent();
            } catch (e) {
                toast(e.message, true);
            }
        };
    }

    // Dipanggil setelah pengguna menyimpan/menghapus data. Halaman tetap sama
    // (state.page tidak diubah), hanya data dimuat ulang.
    async function refreshCurrent() {
        lastUpdatePage = null;
        lastUpdateSignature = null;

        await renderShell();
    }

    async function logout(callApi = true) {
        stopAutoUpdate();

        try {
            if (callApi && state.token) {
                await api("/logout", { method: "POST" });
            }
        } catch (e) {}

        state.token = null;
        state.user = null;
        state.page = "dashboard";
        state.pageNo = 1;
        state.filters = {};

        localStorage.removeItem("kasflow_token");
        localStorage.removeItem("kasflow_user");

        loginView();
    }

    async function start() {
        showKasFlowLoader("wallet", "Menyiapkan KasFlow...");
        try {
            if (!state.token || !state.user) {
                loginView();
                return;
            }

            try {
                const me = getData(await api("/user"));

                state.user = me;

                localStorage.setItem("kasflow_user", JSON.stringify(me));

                const hash = location.hash.replace("#", "");

                state.page = navItems().some((x) => x[0] === hash)
                    ? hash
                    : "dashboard";

                await renderShell();

                startAutoUpdate();
            } catch (e) {
                logout(false);
            }
        } finally {
            hideKasFlowLoader(true);
        }
    }

    start();
})();


