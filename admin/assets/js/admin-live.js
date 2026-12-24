(() => {
  "use strict";

  async function api(url, opts = {}) {
    const res = await fetch(url, {
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", ...(opts.headers || {}) },
      ...opts,
      body: opts.body && typeof opts.body !== "string" ? JSON.stringify(opts.body) : opts.body,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  }

  const page = document.body.dataset.page || "dashboard";
  const t = window.formatAdminToman || ((v) => `${v} تومان`);
  const fa = window.toPersianDigits || ((v) => String(v));

  async function loadHeaderRate() {
    try {
      const live = await api("/api/prices/live");
      const rateEl = document.getElementById("admin-live-18k");
      if (rateEl) rateEl.textContent = t(live.prices?.["gold-gerami-18"]?.price_irt || 0);
      return live;
    } catch {
      return null;
    }
  }

  async function ensureAdminSession() {
    try {
      const me = await api("/api/auth/me");
      if (me.user && (me.user.role === "admin" || me.user.role === "staff")) {
        const nameEl = document.getElementById("admin-profile-name");
        if (nameEl) nameEl.textContent = me.user.fullName;
        return true;
      }
    } catch {
      // fall through to auth gate
    }

    const gate = document.getElementById("admin-auth-gate");
    if (gate) {
      gate.classList.add("open");
      gate.setAttribute("aria-hidden", "false");

      const reqForm = document.getElementById("admin-gate-otp-req");
      const verifyForm = document.getElementById("admin-gate-otp-verify");
      const devCodeBox = document.getElementById("gate-dev-code");
      const phoneInput = document.getElementById("gate-phone");
      const codeInput = document.getElementById("gate-code");

      reqForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          const res = await api("/api/auth/otp/request", { method: "POST", body: { phone: phoneInput.value } });
          if (res.devCode && devCodeBox) {
            devCodeBox.style.display = "block";
            devCodeBox.innerHTML = `حالت توسعه (Mock SMS): کد مدیر <strong dir="ltr">${res.devCode}</strong>`;
            if (codeInput) codeInput.value = res.devCode;
          }
          if (verifyForm) verifyForm.style.display = "grid";
          window.showToast("کد تأیید ارسال شد");
        } catch (err) {
          window.showToast(err.message, "danger");
        }
      });

      verifyForm?.addEventListener("submit", async (e) => {
        e.preventDefault();
        try {
          const res = await api("/api/auth/otp/verify", {
            method: "POST",
            body: { phone: phoneInput.value, code: codeInput.value },
          });
          if (res.user?.role !== "admin" && res.user?.role !== "staff") {
            window.showToast("این حساب دسترسی مدیر ندارد.", "danger");
            return;
          }
          gate.classList.remove("open");
          window.location.reload();
        } catch (err) {
          window.showToast(err.message, "danger");
        }
      });
    }
    return false;
  }

  async function hydrateDashboard() {
    try {
      const data = await api("/api/admin/dashboard");
      const mapText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      mapText("kpi-users", fa(data.kpis.totalUsers));
      mapText("kpi-revenue", t(data.kpis.paidTotalIrt));
      mapText("kpi-active-orders", fa(data.kpis.activeOrdersCount));
      mapText("kpi-low-stock", fa(data.kpis.lowStockCount));

      const recentBody = document.getElementById("dash-recent-orders-body");
      if (recentBody) {
        recentBody.innerHTML = data.recentOrders.map((o) => `
          <tr>
            <td data-label="شماره"><strong>${o.order_code}</strong></td>
            <td data-label="مشتری">${o.customer_name}<br><small>${o.city}</small></td>
            <td data-label="مبلغ">${t(o.total_irt)}</td>
            <td data-label="وضعیت"><span class="badge ${o.order_status === "delivered" ? "success" : "warning"}">${o.order_status}</span></td>
          </tr>
        `).join("");
      }

      const topList = document.getElementById("dash-top-products");
      if (topList) {
        topList.innerHTML = data.topProducts.map((p) => `
          <div class="list-item">
            <span class="entity-avatar"><i class="fas fa-gem"></i></span>
            <div class="list-copy">
              <strong>${p.title_fa}</strong>
              <small>${fa(p.net_weight_grams)} گرم · ${fa(p.sales_count)} فروش</small>
            </div>
            <strong>${t(p.pricing.totalIrt)}</strong>
          </div>
        `).join("");
      }

      const evList = document.getElementById("dash-recent-events");
      if (evList) {
        evList.innerHTML = data.recentEvents.map((ev) => `
          <div class="list-item">
            <span class="list-icon"><i class="fas fa-shipping-fast"></i></span>
            <div class="list-copy"><strong>${ev.title_fa}</strong><small>${ev.location_fa}</small></div>
          </div>
        `).join("");
      }
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateProductsList() {
    try {
      const res = await api("/api/admin/products");
      const mapText = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
      mapText("prod-kpi-total", fa(res.items.length));
      mapText("prod-kpi-18k", t(res.gold18kRateIrt));
      mapText("prod-kpi-low", fa(res.items.filter((i) => i.stock_qty <= i.low_stock_threshold).length));
      const totalGrams = res.items.reduce((s, i) => s + Number(i.net_weight_grams) * Number(i.stock_qty), 0);
      mapText("prod-kpi-grams", `${fa(totalGrams.toFixed(2))} گرم`);

      const tbody = document.getElementById("admin-products-tbody");
      if (!tbody) return;
      tbody.innerHTML = res.items.map((p) => {
        const badge = p.stock_qty <= p.low_stock_threshold ? "warning" : "success";
        return `
          <tr data-status="${p.stock_qty <= p.low_stock_threshold ? "low" : "active"}">
            <td data-label="محصول">
              <div class="entity">
                <span class="entity-avatar"><i class="fas fa-gem"></i></span>
                <span><strong>${p.title_fa}</strong><br><small>${p.default_metal} · ${p.default_gem}</small></span>
              </div>
            </td>
            <td data-label="کد کالا">${p.sku}</td>
            <td data-label="وزن و عیار">${fa(p.net_weight_grams)} گرم (${fa(p.gold_karat)}K)</td>
            <td data-label="اجرت">${fa(p.ojrat_value)}${p.ojrat_type === "percent" ? "٪" : " ت"}</td>
            <td data-label="قیمت لحظه‌ای"><strong>${t(p.pricing.totalIrt)}</strong></td>
            <td data-label="موجودی"><span class="badge ${badge}">${fa(p.stock_qty)} عدد</span></td>
            <td data-label="عملیات">
              <div class="actions">
                <a class="action-btn" href="/product?slug=${encodeURIComponent(p.slug)}" target="_blank" title="نمایش 3D در فروشگاه" style="display:grid;place-items:center;"><i class="fas fa-eye"></i></a>
                <button class="action-btn" type="button" data-quick-stock="${p.id}" data-cur-stock="${p.stock_qty}" title="افزایش موجودی"><i class="fas fa-plus"></i></button>
                <button class="action-btn" type="button" data-del-prod="${p.id}" title="حذف"><i class="fas fa-trash"></i></button>
              </div>
            </td>
          </tr>
        `;
      }).join("");

      tbody.querySelectorAll("[data-quick-stock]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const nextQty = Number(btn.dataset.curStock) + 1;
          await api(`/api/admin/products/${btn.dataset.quickStock}`, { method: "PATCH", body: { stockQty: nextQty } });
          window.showToast("موجودی کالا +۱ افزایش یافت");
          hydrateProductsList();
        });
      });
      tbody.querySelectorAll("[data-del-prod]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          if (!window.confirm("این اثر از کاتالوگ حذف شود؟")) return;
          await api(`/api/admin/products/${btn.dataset.delProd}`, { method: "DELETE" });
          window.showToast("محصول حذف شد");
          hydrateProductsList();
        });
      });
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateProductCreate() {
    const form = document.getElementById("admin-product-create-form");
    const previewEl = document.getElementById("admin-live-price-preview");
    if (!form) return;

    const updatePreview = async () => {
      try {
        const calc = await api("/api/prices/calculate", {
          method: "POST",
          body: {
            karat: Number(document.getElementById("gold-karat").value),
            grams: Number(document.getElementById("net-weight").value),
            ojratType: document.getElementById("ojrat-type").value,
            ojratValue: Number(document.getElementById("ojrat-value").value),
            profitPercent: Number(document.getElementById("profit-percent").value),
            stonePriceIrt: Number(document.getElementById("stone-price").value || 0),
          },
        });
        if (previewEl) {
          previewEl.innerHTML = `
            <div style="display:grid;gap:6px;font-size:.86rem;">
              <div style="display:flex;justify-content:space-between;"><span>طلای خام:</span><strong>${t(calc.goldBaseIrt)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>اجرت + سود:</span><strong>${t(calc.ojratIrt + calc.profitIrt)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>مالیات:</span><strong>${t(calc.vatIrt)}</strong></div>
              <div style="display:flex;justify-content:space-between;color:var(--accent-soft);font-size:1rem;"><strong>قیمت فروش لحظه‌ای:</strong><strong>${t(calc.totalIrt)}</strong></div>
            </div>
          `;
        }
      } catch {
        // ignore
      }
    };

    form.addEventListener("input", updatePreview);
    updatePreview();

    document.getElementById("glb-upload")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const res = await api("/api/admin/products/upload-glb", {
            method: "POST",
            body: { filename: file.name, dataBase64: reader.result },
          });
          document.getElementById("uploaded-model-url").value = res.modelUrl;
          window.showToast(`مدل سه‌بعدی ${file.name} با موفقیت آپلود شد`);
        } catch (err) {
          window.showToast(err.message, "danger");
        }
      };
      reader.readAsDataURL(file);
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      try {
        await api("/api/admin/products", {
          method: "POST",
          body: {
            titleFa: document.getElementById("product-name").value,
            titleEn: document.getElementById("product-name-en").value,
            sku: document.getElementById("product-sku").value,
            categorySlug: document.getElementById("product-category").value,
            shortDescFa: document.getElementById("short-description").value,
            descriptionFa: document.getElementById("full-description").value,
            goldKarat: Number(document.getElementById("gold-karat").value),
            netWeightGrams: Number(document.getElementById("net-weight").value),
            stoneWeightGrams: Number(document.getElementById("stone-weight")?.value || 0),
            ojratType: document.getElementById("ojrat-type").value,
            ojratValue: Number(document.getElementById("ojrat-value").value),
            profitPercent: Number(document.getElementById("profit-percent").value),
            stonePriceIrt: Number(document.getElementById("stone-price").value || 0),
            stockQty: Number(document.getElementById("stock").value),
            defaultMetal: document.getElementById("default-metal").value,
            defaultGem: document.getElementById("default-gem").value,
            modelUrl: document.getElementById("uploaded-model-url")?.value || "/models/shadigold-solitaire-ring.glb",
            showcaseSlot: document.getElementById("showcase-slot")?.value || "",
            showcaseScale: Number(document.getElementById("showcase-scale")?.value || 1),
            isFeatured: document.getElementById("is-featured").checked,
          },
        });
        window.showToast("قطعه جدید با قیمت‌گذاری گرمی ذخیره شد");
        window.location.href = "index.html";
      } catch (err) {
        window.showToast(err.message, "danger");
      }
    });
  }

  async function hydrateOrders() {
    try {
      const res = await api("/api/admin/orders");
      const tbody = document.getElementById("admin-orders-tbody");
      if (!tbody) return;

      tbody.innerHTML = res.orders.map((o) => `
        <tr data-status="${o.order_status}">
          <td data-label="سفارش"><strong>${o.order_code}</strong><br><small>${o.tracking_barcode || "—"}</small></td>
          <td data-label="مشتری">${o.customer_name}<br><small dir="ltr">${o.customer_phone} · ${o.city}</small></td>
          <td data-label="مبلغ">${t(o.total_irt)}</td>
          <td data-label="روش ارسال">${o.shipping_method === "tabriz_vip" ? "پیک VIP تبریز" : o.shipping_method === "gallery_pickup" ? "تحویل حضوری" : "پست پیشتاز"}</td>
          <td data-label="وضعیت"><span class="badge ${o.order_status === "delivered" ? "success" : "warning"}">${o.order_status}</span></td>
          <td data-label="عملیات">
            <div class="actions">
              <button class="action-btn" type="button" data-dispatch-order="${o.order_code}" title="بروزرسانی وضعیت پیک / پست"><i class="fas fa-shipping-fast"></i></button>
              <a class="action-btn" href="/track?code=${encodeURIComponent(o.order_code)}" target="_blank" title="مشاهده نقشه زنده مشتری" style="display:grid;place-items:center;"><i class="fas fa-map-marker-alt"></i></a>
            </div>
          </td>
        </tr>
      `).join("");

      let activeOrderCode = "";
      tbody.querySelectorAll("[data-dispatch-order]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeOrderCode = btn.dataset.dispatchOrder;
          const ord = res.orders.find((x) => x.order_code === activeOrderCode);
          if (!ord) return;
          document.getElementById("dispatch-order-title").textContent = `مدیریت ارسال سفارش ${ord.order_code}`;
          document.getElementById("dispatch-status").value = ord.order_status;
          document.getElementById("dispatch-courier").value = ord.courier_name || "";
          document.getElementById("dispatch-eta").value = ord.estimated_arrival_text || "";
          document.getElementById("dispatch-location").value = `${ord.city}، ${ord.district || "تبریز"}`;
          window.openAdminModal("dispatch-modal");
        });
      });

      document.getElementById("dispatch-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        if (!activeOrderCode) return;
        try {
          await api(`/api/admin/orders/${encodeURIComponent(activeOrderCode)}/status`, {
            method: "PATCH",
            body: {
              orderStatus: document.getElementById("dispatch-status").value,
              courierName: document.getElementById("dispatch-courier").value,
              estimatedArrivalText: document.getElementById("dispatch-eta").value,
              locationFa: document.getElementById("dispatch-location").value,
              note: document.getElementById("dispatch-note").value,
            },
          });
          window.closeAdminModal(document.getElementById("dispatch-modal"));
          window.showToast("وضعیت ارسال زنده بروزرسانی شد و به صفحه مشتری ارسال گردید");
          hydrateOrders();
        } catch (err) {
          window.showToast(err.message, "danger");
        }
      });

      document.getElementById("dispatch-otp-btn")?.addEventListener("click", async () => {
        if (!activeOrderCode) return;
        try {
          const otp = document.getElementById("dispatch-delivery-otp").value;
          const r = await api(`/api/admin/orders/${encodeURIComponent(activeOrderCode)}/verify-delivery-otp`, {
            method: "POST",
            body: { otp },
          });
          window.closeAdminModal(document.getElementById("dispatch-modal"));
          window.showToast(r.message);
          hydrateOrders();
        } catch (err) {
          window.showToast(err.message, "danger");
        }
      });
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateUsers() {
    try {
      const res = await api("/api/admin/users");
      const tbody = document.getElementById("admin-users-tbody");
      if (!tbody) return;
      tbody.innerHTML = res.users.map((u) => `
        <tr data-status="${u.status}">
          <td data-label="کاربر"><strong>${u.full_name}</strong><br><small>سایز ${fa(u.ring_size || 54)}</small></td>
          <td data-label="موبایل / ایمیل"><span dir="ltr">${u.phone || "—"}</span><br><small>${u.email || ""}</small></td>
          <td data-label="نقش"><span class="badge info">${u.role}</span></td>
          <td data-label="خرید کل">${t(u.total_spent_irt)}</td>
          <td data-label="وضعیت"><span class="badge ${u.status === "active" ? "success" : "danger"}">${u.status}</span></td>
          <td data-label="عملیات">
            <button class="action-btn" type="button" data-toggle-block="${u.id}" data-cur-status="${u.status}" title="تغییر وضعیت"><i class="fas fa-user-shield"></i></button>
          </td>
        </tr>
      `).join("");

      tbody.querySelectorAll("[data-toggle-block]").forEach((btn) => {
        btn.addEventListener("click", async () => {
          const next = btn.dataset.curStatus === "active" ? "blocked" : "active";
          await api(`/api/admin/users/${btn.dataset.toggleBlock}`, { method: "PATCH", body: { status: next } });
          window.showToast("وضعیت کاربر بروزرسانی شد");
          hydrateUsers();
        });
      });
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateFinance() {
    try {
      const res = await api("/api/admin/finance");
      const rec = res.accounting?.reconciliation;
      const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
      if (rec) {
        setText("fin-net-profit-irt", t(rec.netProfitIrt));
        setText("fin-net-profit-grams", `${fa(rec.netProfitGoldGrams)} گرم`);
        setText("fin-inv-grams", `${fa(rec.inventoryGrams18k)} گرم`);
        setText("fin-inv-value", `ارزش روز: ${t(rec.inventoryValueIrt)}`);
        setText("fin-vat-payable", t(rec.vatPayableIrt));
      }

      // Card-to-Card Verification Queue
      const c2cBody = document.getElementById("admin-c2c-tbody");
      if (c2cBody) {
        c2cBody.innerHTML = res.transfers?.length
          ? res.transfers.map((tr) => `
            <tr>
              <td data-label="سفارش"><strong>${tr.order_code}</strong></td>
              <td data-label="مشتری">${tr.customer_name}<br><small dir="ltr">${tr.customer_phone}</small></td>
              <td data-label="پیگیری"><code>${tr.tracking_code}</code><br><small>کارت ****${tr.sender_card_last4 || "----"}</small></td>
              <td data-label="مبلغ"><strong>${t(tr.amount_irt)}</strong></td>
              <td data-label="رسید">${tr.receipt_data_url ? `<button class="btn btn-secondary btn-sm" type="button" data-view-receipt="${tr.id}">مشاهده رسید</button>` : "—"}</td>
              <td data-label="وضعیت"><span class="badge ${tr.status === "approved" ? "success" : tr.status === "rejected" ? "danger" : "warning"}">${tr.status}</span></td>
              <td data-label="عملیات">
                ${tr.status === "pending" ? `
                  <div class="actions">
                    <button class="btn btn-primary btn-sm" type="button" data-c2c-approve="${tr.id}">تأیید</button>
                    <button class="btn btn-danger btn-sm" type="button" data-c2c-reject="${tr.id}">رد</button>
                  </div>` : "بررسی‌شده"}
              </td>
            </tr>
          `).join("")
          : '<tr><td colspan="7" style="text-align:center;color:var(--muted);">رسید کارت به کارت در انتظار بررسی وجود ندارد.</td></tr>';

        c2cBody.querySelectorAll("[data-view-receipt]").forEach((b) => {
          b.addEventListener("click", () => {
            const found = res.transfers.find((x) => String(x.id) === b.dataset.viewReceipt);
            if (found?.receipt_data_url) {
              document.getElementById("receipt-preview-img").src = found.receipt_data_url;
              window.openAdminModal("receipt-preview-modal");
            }
          });
        });
        c2cBody.querySelectorAll("[data-c2c-approve]").forEach((b) => {
          b.addEventListener("click", async () => {
            const r = await api(`/api/admin/finance/transfers/${b.dataset.c2cApprove}/approve`, { method: "POST", body: {} });
            window.showToast(r.message);
            hydrateFinance();
          });
        });
        c2cBody.querySelectorAll("[data-c2c-reject]").forEach((b) => {
          b.addEventListener("click", async () => {
            const r = await api(`/api/admin/finance/transfers/${b.dataset.c2cReject}/reject`, { method: "POST", body: {} });
            window.showToast(r.message, "danger");
            hydrateFinance();
          });
        });
      }

      // Chart of Accounts
      const coaBody = document.getElementById("admin-coa-tbody");
      if (coaBody && res.accounting?.accounts) {
        coaBody.innerHTML = res.accounting.accounts.map((a) => `
          <tr>
            <td><code>${a.code}</code></td>
            <td><strong>${a.name_fa}</strong></td>
            <td><span class="badge info">${a.type}</span></td>
            <td>${a.unit === "grams_18k" ? `${fa(a.balance_grams)} گرم` : t(a.balance_irt)}</td>
          </tr>
        `).join("");
      }

      // Journal Ledger
      const ledBody = document.getElementById("admin-ledger-tbody");
      if (ledBody && res.accounting?.ledger) {
        ledBody.innerHTML = res.accounting.ledger.slice(0, 12).map((l) => `
          <tr>
            <td><code>${l.entry_code}</code></td>
            <td>${l.description_fa}</td>
            <td>${t(l.gold_rate_18k_irt)}</td>
            <td><strong>${t(l.flow_irt)}</strong></td>
          </tr>
        `).join("");
      }

      // Transactions + Invoice Links
      const tbody = document.getElementById("admin-finance-tbody");
      if (tbody) {
        tbody.innerHTML = res.transactions.map((tr) => `
          <tr data-status="${tr.paymentStatus}">
            <td data-label="سفارش"><strong>${tr.orderCode}</strong><br><small>${tr.paymentRef}</small></td>
            <td data-label="مشتری">${tr.customerName}</td>
            <td data-label="درگاه">${tr.gateway}</td>
            <td data-label="مالیات">${t(tr.vatIrt)}</td>
            <td data-label="مبلغ کل"><strong>${t(tr.totalIrt)}</strong></td>
            <td data-label="وضعیت"><span class="badge ${tr.paymentStatus === "paid" ? "success" : "warning"}">${tr.paymentStatus}</span></td>
            <td data-label="فاکتور">${tr.invoiceCode ? `<a class="btn btn-secondary btn-sm" href="/invoices/${encodeURIComponent(tr.invoiceCode)}" target="_blank">${tr.invoiceCode}</a>` : "—"}</td>
          </tr>
        `).join("");
      }

      const mjForm = document.getElementById("manual-journal-form");
      if (mjForm && !mjForm.dataset.bound) {
        mjForm.dataset.bound = "1";
        mjForm.addEventListener("submit", async (e) => {
          e.preventDefault();
          await api("/api/admin/finance/journal", {
            method: "POST",
            body: {
              descriptionFa: document.getElementById("mj-desc").value,
              direction: document.getElementById("mj-dir").value,
              amountIrt: Number(document.getElementById("mj-amount").value),
            },
          });
          window.closeAdminModal(document.getElementById("manual-journal-modal"));
          mjForm.reset();
          window.showToast("سند دستی در دفتر کل ثبت شد");
          hydrateFinance();
        });
      }
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateRepairs() {
    try {
      const res = await api("/api/admin/repairs");
      const tbody = document.getElementById("admin-repairs-tbody");
      if (!tbody) return;
      tbody.innerHTML = res.repairs.map((r) => `
        <tr>
          <td data-label="کد"><strong>${r.repair_code}</strong></td>
          <td data-label="مشتری">${r.customer_name}<br><small dir="ltr">${r.customer_phone}</small></td>
          <td data-label="قطعه">${r.item_type} · ${res.issues?.[r.issue_type]?.labelFa || r.issue_type}</td>
          <td data-label="طلا">${fa(r.estimated_gold_grams)} گرم</td>
          <td data-label="هزینه"><strong>${t(r.admin_quote_irt || r.estimated_total_irt)}</strong></td>
          <td data-label="وضعیت"><span class="badge ${r.status === "delivered" ? "success" : "warning"}">${r.status}</span></td>
          <td data-label="عملیات"><button class="btn btn-secondary btn-sm" type="button" data-edit-repair="${r.repair_code}">بررسی / قیمت‌گذاری</button></td>
        </tr>
      `).join("");

      let activeRepairCode = "";
      tbody.querySelectorAll("[data-edit-repair]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeRepairCode = btn.dataset.editRepair;
          const r = res.repairs.find((x) => x.repair_code === activeRepairCode);
          if (!r) return;
          document.getElementById("rep-modal-title").textContent = `مدیریت تعمیر ${r.repair_code}`;
          document.getElementById("rep-edit-status").value = r.status;
          document.getElementById("rep-edit-quote").value = r.admin_quote_irt || r.estimated_total_irt;
          document.getElementById("rep-edit-note").value = r.admin_note || "";
          const img = document.getElementById("rep-modal-photo");
          if (img) {
            if (r.photo_data_url) { img.src = r.photo_data_url; img.style.display = "block"; }
            else img.style.display = "none";
          }
          window.openAdminModal("repair-edit-modal");
        });
      });

      const form = document.getElementById("repair-edit-form");
      if (form && !form.dataset.bound) {
        form.dataset.bound = "1";
        form.addEventListener("submit", async (e) => {
          e.preventDefault();
          if (!activeRepairCode) return;
          const out = await api(`/api/admin/repairs/${encodeURIComponent(activeRepairCode)}`, {
            method: "PATCH",
            body: {
              status: document.getElementById("rep-edit-status").value,
              adminQuoteIrt: document.getElementById("rep-edit-quote").value,
              adminNote: document.getElementById("rep-edit-note").value,
            },
          });
          window.closeAdminModal(document.getElementById("repair-edit-modal"));
          window.showToast(out.message);
          hydrateRepairs();
        });
      }
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydrateSettings() {
    try {
      const res = await api("/api/admin/settings");
      const s = res.settings;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
      setVal("set-spread", s.spread_percent);
      setVal("set-profit", s.default_profit_percent);
      setVal("set-vat", s.default_vat_percent);
      setVal("set-lock", s.price_lock_minutes);
      setVal("set-tabriz-fee", s.tabriz_vip_fee_irt);
      setVal("set-post-fee", s.nationwide_post_fee_irt);
      setVal("set-free-thresh", s.free_shipping_threshold_irt);
      const c2cTaxEl = document.getElementById("set-c2c-tax");
      if (c2cTaxEl) c2cTaxEl.checked = Boolean(s.card_to_card_apply_tax);

      document.getElementById("admin-gold-settings-form")?.addEventListener("submit", async (e) => {
        e.preventDefault();
        await api("/api/admin/settings", {
          method: "PATCH",
          body: {
            spreadPercent: Number(document.getElementById("set-spread").value),
            defaultProfitPercent: Number(document.getElementById("set-profit").value),
            defaultVatPercent: Number(document.getElementById("set-vat").value),
            priceLockMinutes: Number(document.getElementById("set-lock").value),
            tabrizVipFeeIrt: Number(document.getElementById("set-tabriz-fee").value),
            nationwidePostFeeIrt: Number(document.getElementById("set-post-fee").value),
            freeShippingThresholdIrt: Number(document.getElementById("set-free-thresh").value),
            cardToCardApplyTax: Boolean(document.getElementById("set-c2c-tax")?.checked),
          },
        });
        window.showToast("تنظیمات فرمول طلا و ارسال ذخیره شد");
      });
    } catch (err) {
      window.showToast(err.message, "danger");
    }
  }

  async function hydratePricesPage() {
    const loadTable = async () => {
      try {
        const res = await api("/api/prices/live");
        const p = res.prices || {};
        const setText = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
        setText("ap-18k", t(p["gold-gerami-18"]?.price_irt || 0));
        setText("ap-24k", t(p["gold-gerami-24"]?.price_irt || 0));
        setText("ap-mithqal", t(p["melted-gold-mithqal"]?.price_irt || 0));
        setText("ap-emami", t(p["emami-gold"]?.price_irt || 0));
        setText("ap-source", res.source === "live_arzdigital" ? "نرخ زنده ارزدیجیتال" : res.source === "stale_cache" ? "کش نرخ اخیر" : "نرخ پایه نمایشی");
        setText("ap-updated-at", `آخرین بروزرسانی: ${new Date(res.updatedAt).toLocaleString("fa-IR")}`);
        if (res.settings) {
          const prof = document.getElementById("calc-profit");
          const vat = document.getElementById("calc-vat");
          if (prof && !prof.dataset.touched) prof.value = res.settings.defaultProfitPercent ?? 7;
          if (vat && !vat.dataset.touched) vat.value = res.settings.defaultVatPercent ?? 10;
        }
        const tbody = document.getElementById("admin-prices-tbody");
        if (tbody) {
          tbody.innerHTML = Object.values(p).map((item) => {
            const chg = Number(item.change_24h || 0);
            const color = chg >= 0 ? "var(--success,#10b981)" : "var(--danger,#ef4444)";
            return `<tr>
              <td><strong>${item.display_name || item.slug}</strong></td>
              <td dir="ltr" style="text-align:right;">${t(item.price_irt)}</td>
              <td dir="ltr" style="color:${color};font-weight:600;text-align:right;">${chg >= 0 ? "+" : ""}${chg.toFixed(2)}%</td>
            </tr>`;
          }).join("");
        }
      } catch (err) {
        window.showToast(err.message, "danger");
      }
    };

    const runCalc = async () => {
      try {
        const res = await api("/api/prices/calculate", {
          method: "POST",
          body: {
            grams: Number(document.getElementById("calc-grams").value),
            karat: Number(document.getElementById("calc-karat").value),
            ojratType: document.getElementById("calc-ojrat-type").value,
            ojratValue: Number(document.getElementById("calc-ojrat-val").value),
            profitPercent: Number(document.getElementById("calc-profit").value),
            vatPercent: Number(document.getElementById("calc-vat").value),
            stonePriceIrt: Number(document.getElementById("calc-stone").value),
          },
        });
        const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = t(v); };
        set("cr-gold", res.goldBaseIrt);
        set("cr-ojrat", res.ojratIrt);
        set("cr-profit", res.profitIrt);
        set("cr-vat", res.vatIrt);
        set("cr-stone", res.stoneIrt);
        set("cr-total", res.totalIrt);
      } catch (err) {
        window.showToast(err.message, "danger");
      }
    };

    await loadTable();
    await runCalc();
    document.getElementById("admin-gold-calc-form")?.addEventListener("submit", (e) => { e.preventDefault(); runCalc(); });
    ["calc-profit", "calc-vat"].forEach((id) => document.getElementById(id)?.addEventListener("input", (e) => { e.target.dataset.touched = "1"; }));
    document.getElementById("ap-force-refresh")?.addEventListener("click", async () => {
      try {
        await api("/api/prices/refresh", { method: "POST" });
        await loadHeaderRate();
        await loadTable();
        await runCalc();
        window.showToast("نرخ‌های لحظه‌ای بروزرسانی شد");
      } catch (err) {
        window.showToast(err.message, "danger");
      }
    });
  }

  async function boot() {
    await loadHeaderRate();
    document.getElementById("admin-refresh-gold-btn")?.addEventListener("click", async () => {
      try {
        await api("/api/prices/refresh", { method: "POST" });
        await loadHeaderRate();
        window.showToast("نرخ‌های ArzDigital بروزرسانی شد");
      } catch (err) {
        window.showToast(err.message, "danger");
      }
    });
    document.getElementById("admin-logout-btn")?.addEventListener("click", async () => {
      await api("/api/auth/logout", { method: "POST" });
      window.location.href = "/auth";
    });

    const ok = await ensureAdminSession();
    if (!ok) return;

    if (page === "dashboard") await hydrateDashboard();
    else if (page === "products-list") await hydrateProductsList();
    else if (page === "products-create") await hydrateProductCreate();
    else if (page === "orders-new" || page === "orders-history") await hydrateOrders();
    else if (page === "users-list") await hydrateUsers();
    else if (page === "finance-transactions") await hydrateFinance();
    else if (page === "prices") await hydratePricesPage();
    else if (page === "settings-config") await hydrateSettings();
  }

  boot();
})();
