(() => {
  "use strict";

  if (document.body.dataset.appInitialized === "true" || document.querySelector(".app-main")) {
    return;
  }
  document.body.dataset.appInitialized = "true";

  const body = document.body;
  const root = body.dataset.root || "";
  const page = body.dataset.page || "dashboard";
  const title = body.dataset.title || "داشبورد مدیریت شادی‌گلد";
  const subtitle = body.dataset.subtitle || "مرکز کنترل موجودی گرمی، نرخ لحظه‌ای و پیک VIP تبریز";

  const nav = [
    { id: "dashboard", label: "داشبورد شادی‌گلد", icon: "fa-tachometer-alt", href: `${root}index.html` },
    { id: "products", label: "کاتالوگ طلا و جواهر", icon: "fa-gem", children: [
      ["products-list", "فهرست گرمی و کاتالوگ", `${root}pages/products/index.html`],
      ["products-create", "افزودن قطعه + پیش‌نمایش 3D", `${root}pages/products/create.html`],
      ["products-categories", "دسته‌بندی‌ها", `${root}pages/products/categories.html`]
    ]},
    { id: "orders", label: "سفارشات و پیک تبریز", icon: "fa-shipping-fast", children: [
      ["orders-new", "مدیریت ارسال و کد تحویل", `${root}pages/orders/new.html`],
      ["orders-history", "تاریخچه سفارشات", `${root}pages/orders/history.html`],
      ["orders-reports", "گزارشات ارسال", `${root}pages/orders/reports.html`]
    ]},
    { id: "users", label: "مشتریان و کاربران", icon: "fa-users", children: [
      ["users-list", "مدیریت کاربران", `${root}pages/users/index.html`],
      ["users-create", "افزودن کاربر", `${root}pages/users/create.html`],
      ["users-roles", "نقش‌ها", `${root}pages/users/roles.html`]
    ]},
    { id: "prices", label: "قیمت لحظه‌ای و ماشین‌حساب", icon: "fa-calculator", href: `${root}pages/prices/index.html` },
    { id: "analytics", label: "آمار و طراحی اختصاصی", icon: "fa-chart-bar", href: `${root}pages/analytics.html` },
    { id: "finance", label: "حسابداری و مالی", icon: "fa-coins", children: [
      ["finance-transactions", "حسابداری، دفتر کل و کارت‌به‌کارت", `${root}pages/finance/transactions.html`],
      ["finance-revenue", "گزارش درآمد", `${root}pages/finance/revenue.html`],
      ["finance-invoices", "صورتحساب‌ها و مهر دیجیتال", `${root}pages/finance/invoices.html`]
    ]},
    { id: "settings", label: "تنظیمات طلا و API", icon: "fa-cog", children: [
      ["settings-config", "پیکربندی نرخ، سود و ارسال", `${root}pages/settings/config.html`],
      ["settings-general", "تنظیمات عمومی", `${root}pages/settings/general.html`],
      ["settings-backup", "پشتیبان‌گیری", `${root}pages/settings/backup.html`]
    ]}
  ];

  const activeGroup = nav.find(item => item.children?.some(child => child[0] === page))?.id;
  const navMarkup = nav.map(item => {
    if (item.href) {
      return `<a class="nav-link ${item.id === page ? "active" : ""}" href="${item.href}">
        <i class="fas ${item.icon}" aria-hidden="true"></i><span>${item.label}</span>
      </a>`;
    }
    const open = activeGroup === item.id;
    return `<div class="nav-group ${open ? "open" : ""}">
      <button class="nav-group-toggle" type="button" aria-expanded="${open}" data-nav-group="${item.id}">
        <i class="fas ${item.icon}" aria-hidden="true"></i><span>${item.label}</span>
        <i class="fas fa-chevron-down chevron" aria-hidden="true"></i>
      </button>
      <div class="nav-submenu"><div>
        ${item.children.map(child => `<a class="nav-link ${child[0] === page ? "active" : ""}" href="${child[2]}">${child[1]}</a>`).join("")}
      </div></div>
    </div>`;
  }).join("");

  const shell = document.querySelector("[data-app-shell]");
  if (shell) {
    shell.insertAdjacentHTML("beforebegin", `
      <button class="menu-button" type="button" aria-label="باز کردن منو" aria-controls="app-sidebar" aria-expanded="false">
        <i class="fas fa-bars" aria-hidden="true"></i>
      </button>
      <div class="sidebar-overlay" data-close-sidebar></div>
      <aside class="app-sidebar" id="app-sidebar" aria-label="منوی اصلی">
        <a class="brand" href="${root}index.html">
          <span class="brand-mark"><img src="/brand-assets/svg/logos/ring-monogram-emerald.svg" alt="SG"></span>
          <span><strong>SHADIGOLD ادمین</strong><small>پلاک ۴۰ · مجتمع کوه نور</small></span>
        </a>
        <nav class="sidebar-nav">${navMarkup}</nav>
        <div style="padding:0 .75rem .5rem;">
          <a class="btn btn-secondary" style="width:100%;" href="/"><i class="fas fa-store"></i><span>مشاهده فروشگاه 3D</span></a>
        </div>
        <div class="sidebar-profile">
          <img src="${root}assets/images/avatar.svg" alt="تصویر ادمین">
          <span class="profile"><strong id="admin-profile-name">رنجبر خطیب</strong><small>مدیر ارشد گالری</small></span>
          <span class="profile-status" title="آنلاین"></span>
        </div>
      </aside>
      <div class="app-main">
        <header class="app-header">
          <div class="page-title"><h1>${title}</h1><p>${subtitle}</p></div>
          <div class="header-actions">
            <span class="gold-rate-chip"><i class="fas fa-coins"></i> <span>طلای ۱۸ عیار:</span> <strong id="admin-live-18k">...</strong></span>
            <button class="btn btn-secondary btn-sm" id="admin-refresh-gold-btn" type="button"><i class="fas fa-sync-alt"></i> بروزرسانی نرخ</button>
            <button class="btn btn-primary btn-sm" id="admin-logout-btn" type="button"><i class="fas fa-sign-out-alt"></i> خروج</button>
          </div>
        </header>
      </div>
      <div class="toast-stack" aria-live="polite" aria-atomic="true"></div>
      <div class="modal-backdrop" id="admin-auth-gate" aria-hidden="true">
        <div class="modal" role="dialog" aria-modal="true">
          <div class="modal-head"><h2>ورود مدیر گالری شادی‌گلد</h2></div>
          <p style="color:var(--muted);font-size:.86rem;">برای دسترسی به پنل مدیریت واقعی، با شماره مدیر (<code dir="ltr">09149145942</code>) کد یک‌بارمصرف دریافت کنید.</p>
          <form id="admin-gate-otp-req" class="form-grid mb-1">
            <div class="field field-full"><label for="gate-phone">شماره موبایل مدیر</label><input id="gate-phone" class="input" dir="ltr" value="09149145942" required></div>
            <div class="field-full"><button class="btn btn-primary" type="submit" style="width:100%;">دریافت کد تأیید OTP</button></div>
          </form>
          <div id="gate-dev-code" style="display:none;margin-bottom:.8rem;padding:.7rem;border-radius:.6rem;border:1px solid var(--success);color:var(--success);font-size:.86rem;"></div>
          <form id="admin-gate-otp-verify" class="form-grid" style="display:none;">
            <div class="field field-full"><label for="gate-code">کد ۶ رقمی تأیید</label><input id="gate-code" class="input" dir="ltr" maxlength="6" placeholder="123456" required></div>
            <div class="field-full"><button class="btn btn-primary" type="submit" style="width:100%;">تأیید و ورود به پنل</button></div>
          </form>
        </div>
      </div>
    `);
    document.querySelector(".app-main").append(shell);
  }

  const menuButton = document.querySelector(".menu-button");
  const closeSidebar = () => {
    body.classList.remove("sidebar-open");
    menuButton?.setAttribute("aria-expanded", "false");
  };
  menuButton?.addEventListener("click", () => {
    const open = body.classList.toggle("sidebar-open");
    menuButton.setAttribute("aria-expanded", String(open));
  });
  document.querySelector("[data-close-sidebar]")?.addEventListener("click", closeSidebar);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      closeSidebar();
      document.querySelectorAll(".modal-backdrop.open").forEach(modal => {
        if (modal.id !== "admin-auth-gate") closeModal(modal);
      });
    }
  });

  document.querySelectorAll("[data-nav-group]").forEach(toggle => {
    toggle.addEventListener("click", () => {
      const group = toggle.closest(".nav-group");
      const willOpen = !group.classList.contains("open");
      document.querySelectorAll(".nav-group.open").forEach(openGroup => {
        if (openGroup !== group) {
          openGroup.classList.remove("open");
          openGroup.querySelector("[data-nav-group]")?.setAttribute("aria-expanded", "false");
        }
      });
      group.classList.toggle("open", willOpen);
      toggle.setAttribute("aria-expanded", String(willOpen));
    });
  });
  document.querySelectorAll(".nav-link").forEach(link => link.addEventListener("click", closeSidebar));

  function toPersianDigits(value) {
    return String(value).replace(/\d/g, digit => "۰۱۲۳۴۵۶۷۸۹"[digit]);
  }
  window.toPersianDigits = toPersianDigits;
  window.formatAdminToman = (amount) => `${toPersianDigits(Math.round(Number(amount || 0)).toLocaleString("en-US"))} تومان`;

  document.querySelectorAll("[data-persian-number]").forEach(node => {
    node.textContent = toPersianDigits(node.textContent);
  });

  window.showToast = (message, type = "success") => {
    const stack = document.querySelector(".toast-stack");
    if (!stack) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<i class="fas ${type === "danger" ? "fa-exclamation-circle" : "fa-check-circle"}" aria-hidden="true"></i><span>${message}</span>`;
    stack.append(toast);
    setTimeout(() => toast.remove(), 3600);
  };
  document.addEventListener("click", event => {
    const trigger = event.target.closest("[data-toast-message]");
    if (trigger) showToast(trigger.dataset.toastMessage);
  });

  function closeModal(modal) {
    if (!modal) return;
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");
  }
  window.openAdminModal = (id) => {
    const modal = document.getElementById(id);
    if (!modal) return;
    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
  };
  window.closeAdminModal = closeModal;

  document.querySelectorAll("[data-modal-open]").forEach(trigger => {
    trigger.addEventListener("click", () => window.openAdminModal(trigger.dataset.modalOpen));
  });
  document.querySelectorAll("[data-modal-close]").forEach(trigger => {
    trigger.addEventListener("click", () => closeModal(trigger.closest(".modal-backdrop")));
  });
  document.querySelectorAll(".modal-backdrop").forEach(backdrop => {
    backdrop.addEventListener("click", event => {
      if (event.target === backdrop && backdrop.id !== "admin-auth-gate") closeModal(backdrop);
    });
  });

  document.querySelectorAll("[data-table-search]").forEach(input => {
    const table = document.querySelector(input.dataset.tableSearch);
    if (!table) return;
    input.addEventListener("input", () => {
      const query = input.value.trim().toLocaleLowerCase("fa");
      table.querySelectorAll("tbody tr").forEach(row => {
        row.hidden = query && !row.textContent.toLocaleLowerCase("fa").includes(query);
      });
    });
  });
  document.querySelectorAll("[data-table-filter]").forEach(select => {
    const table = document.querySelector(select.dataset.tableFilter);
    if (!table) return;
    select.addEventListener("change", () => {
      table.querySelectorAll("tbody tr").forEach(row => {
        row.hidden = select.value && row.dataset.status !== select.value;
      });
    });
  });

  // Load admin live API bridge dynamically so every page shares real backend hydration
  const liveScript = document.createElement("script");
  liveScript.src = `${root}assets/js/admin-live.js`;
  document.body.appendChild(liveScript);
})();
