const UI_VERSION = "v4.0";

const state = {
  data: null,
  isCloudStatic: false,
  editingTgCreds: false,
  editingCronCreds: false,
  region: "ES", // "ES" (Mercado España, default) | "EU" (Mercado Europa DE + PT)
  countryFilter: "all", // "all" | "DE" | "PT"
  category: "gpu", // "gpu" | "psu" | "trust"
  groupFilter: "all",
  condFilter: "all",
  sortMode: "value", // "value" (calidad/precio) | "price"
  includeShipping: true,
  intervalSec: 900,
  remainingSec: 900,
  refreshing: false,
  soundEnabled: localStorage.getItem("radar_alarm_sound") !== "false",
  lastAlertSignature: "",
  bannerDismissedSignature: "",
};

const els = {
  runtimeModeLabel: document.getElementById("runtime-mode-label"),
  versionBadgeBtn: document.getElementById("version-badge-btn"),
  tgTopPill: document.getElementById("tg-top-pill"),
  pcCompatPill: document.getElementById("pc-compat-pill"),
  heroTitle: document.getElementById("hero-title"),
  heroSubtitle: document.getElementById("hero-subtitle"),
  lastUpdated: document.getElementById("last-updated"),
  autoRefreshBox: document.getElementById("auto-refresh-box"),
  openAddModalBtn: document.getElementById("open-add-modal-btn"),
  cloudPushBtn: document.getElementById("cloud-push-btn"),
  cloudActionsBtn: document.getElementById("cloud-actions-btn"),
  refreshBtn: document.getElementById("refresh-btn"),
  refreshBtnLabel: document.getElementById("refresh-btn-label"),
  intervalSelect: document.getElementById("interval-select"),
  countdown: document.getElementById("countdown-label"),
  trackerView: document.getElementById("tracker-view"),
  trustView: document.getElementById("trust-view"),
  categoryTabsNav: document.getElementById("category-tabs-nav"),
  tabGpuBtn: document.getElementById("tab-gpu-btn"),
  tabGpuTitle: document.getElementById("tab-gpu-title"),
  tabGpuSub: document.getElementById("tab-gpu-sub"),
  tabPsuBtn: document.getElementById("tab-psu-btn"),
  marketEsPill: document.getElementById("market-es-pill"),
  marketEuPill: document.getElementById("market-eu-pill"),
  euCountrySegmented: document.getElementById("eu-country-segmented"),
  sortSegmented: document.getElementById("sort-segmented"),
  shippingToggle: document.getElementById("shipping-toggle"),
  shippingToggleText: document.getElementById("shipping-toggle-text"),
  modelChips: document.getElementById("model-chips"),
  offersHeading: document.getElementById("offers-heading"),
  offersList: document.getElementById("offers-list"),
  offersCount: document.getElementById("offers-count"),
  targetsForm: document.getElementById("targets-form"),
  targetsList: document.getElementById("targets-list"),
  targetsFooter: document.getElementById("targets-footer"),
  cloudReadonlyNote: document.getElementById("cloud-readonly-note"),
  manualPanel: document.getElementById("manual-panel"),
  manualList: document.getElementById("manual-list"),
  chart: document.getElementById("history-chart"),
  chartLegend: document.getElementById("chart-legend"),
  chartTooltip: document.getElementById("chart-tooltip"),
  toast: document.getElementById("toast"),
  alertBanner: document.getElementById("alert-banner"),
  alertBannerIcon: document.getElementById("alert-banner-icon"),
  alertBannerTitle: document.getElementById("alert-banner-title"),
  alertBannerBody: document.getElementById("alert-banner-body"),
  alertBannerLink: document.getElementById("alert-banner-link"),
  alertDismissBtn: document.getElementById("alert-dismiss-btn"),
  soundToggle: document.getElementById("sound-toggle"),
  notifyPermBtn: document.getElementById("notify-perm-btn"),
  testAlarmBtn: document.getElementById("test-alarm-btn"),
  tgStatusBadge: document.getElementById("tg-status-badge"),
  tgCloudInfo: document.getElementById("tg-cloud-info"),
  tgLocalConnected: document.getElementById("tg-local-connected"),
  tgLocalSummary: document.getElementById("tg-local-summary"),
  tgEditCredsBtn: document.getElementById("tg-edit-creds-btn"),
  tgForm: document.getElementById("tg-form"),
  tgTokenInput: document.getElementById("tg-token-input"),
  tgChatInput: document.getElementById("tg-chat-input"),
  tgTestBtn: document.getElementById("tg-test-btn"),
  tgEnableWrap: document.getElementById("tg-enable-wrap"),
  tgEnableToggle: document.getElementById("tg-enable-toggle"),
  // External Cron Panel
  cronStatusBadge: document.getElementById("cron-status-badge"),
  cronCloudInfo: document.getElementById("cron-cloud-info"),
  cronLocalConnected: document.getElementById("cron-local-connected"),
  cronLocalSummary: document.getElementById("cron-local-summary"),
  cronTriggerNowBtn: document.getElementById("cron-trigger-now-btn"),
  cronEnableToggle: document.getElementById("cron-enable-toggle"),
  cronEditBtn: document.getElementById("cron-edit-btn"),
  cronForm: document.getElementById("cron-form"),
  cronGhInput: document.getElementById("cron-gh-input"),
  cronCjoInput: document.getElementById("cron-cjo-input"),
  cronIntervalSelect: document.getElementById("cron-interval-select"),
  cronSubmitBtn: document.getElementById("cron-submit-btn"),
  // Changelog Modal
  changelogModal: document.getElementById("changelog-modal"),
  closeChangelogBtn: document.getElementById("close-changelog-btn"),
  // Trust View
  trustCheckInput: document.getElementById("trust-check-input"),
  trustCheckBtn: document.getElementById("trust-check-btn"),
  trustCheckResult: document.getElementById("trust-check-result"),
  trustListDirect: document.getElementById("trust-list-direct"),
  trustListHybrid: document.getElementById("trust-list-hybrid"),
  trustListAvoid: document.getElementById("trust-list-avoid"),
  // Add / Manage Modal
  addModal: document.getElementById("add-modal"),
  closeAddModalBtn: document.getElementById("close-add-modal-btn"),
  modalCloudWarning: document.getElementById("modal-cloud-warning"),
  addLinkForm: document.getElementById("add-link-form"),
  addEntryType: document.getElementById("add-entry-type"),
  addCondition: document.getElementById("add-condition"),
  addUrlInput: document.getElementById("add-url-input"),
  addUrlTrustPreview: document.getElementById("add-url-trust-preview"),
  addGroupSelect: document.getElementById("add-group-select"),
  addTitleWrap: document.getElementById("add-title-wrap"),
  addTitleInput: document.getElementById("add-title-input"),
  addKeywordWrap: document.getElementById("add-keyword-wrap"),
  addKeywordInput: document.getElementById("add-keyword-input"),
  addSubmitBtn: document.getElementById("add-submit-btn"),
  manageLinksList: document.getElementById("manage-links-list"),
};

function fmtEur(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "€—";
  return new Intl.NumberFormat("es-ES", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 2,
  }).format(value);
}

function fmtTime(iso) {
  if (!iso) return "Pendiente";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function offerRegion(offer) {
  return offer.region || "ES";
}

function vatBasePrice(offer) {
  if (offer.price === null || offer.price === undefined) return null;
  if (offerRegion(offer) === "EU" && offer.vat_adjusted_price !== null && offer.vat_adjusted_price !== undefined) {
    return offer.vat_adjusted_price;
  }
  return offer.price;
}

function effectivePrice(offer) {
  const base = vatBasePrice(offer);
  if (base === null || base === undefined) return null;
  if (state.includeShipping && offer.shipping !== null && offer.shipping !== undefined) {
    return Math.round((base + offer.shipping) * 100) / 100;
  }
  return base;
}

function bestSpainPriceForGroup(gid) {
  if (!state.data?.offers) return null;
  let best = null;
  for (const o of state.data.offers) {
    if (offerRegion(o) !== "ES") continue;
    if (o.group_id !== gid || o.price === null || o.availability === "out_of_stock") continue;
    const p = effectivePrice(o);
    if (p !== null && (best === null || p < best)) best = p;
  }
  return best;
}

function groupById(gid) {
  return (state.data?.groups || []).find((g) => g.id === gid) || null;
}

// --- Calidad/Precio (GPUs) ---
// Rendimiento relativo: tu GTX 1660 Super = 100. Una gráfica con +155% = 255.
function perfGainFor(offer) {
  const grp = groupById(offer.group_id);
  if (!grp || grp.category !== "gpu") return null;
  const title = String(offer.title || "");
  for (const v of grp.perf_variants || []) {
    try {
      if (new RegExp(v.pattern, "i").test(title)) return Number(v.perf_pct);
    } catch {
      // patrón inválido: ignorar
    }
  }
  if (typeof grp.perf_pct === "number") return grp.perf_pct;
  const m = String(grp.perf_gain || "").match(/\+(\d+)\s*%/);
  return m ? Number(m[1]) : null;
}

// € que pagas por cada +1% de FPS extra sobre tu GTX 1660 Super. Menor = mejor calidad/precio.
function costPerFrame(offer) {
  const price = effectivePrice(offer);
  const gain = perfGainFor(offer);
  if (price === null || !gain || Number.isNaN(gain) || gain <= 0) return Infinity;
  return price / gain;
}

// Índice dinámico C/P en 3 zonas: ideal ≤350 €, estirón 350-400 € (solo si hay salto grande), >400 € penalizado.
function smartValueScore(offer) {
  const price = effectivePrice(offer);
  const cpf = costPerFrame(offer);
  if (price === null || !Number.isFinite(cpf) || price <= 0) return Infinity;
  const idealMax = state.data?.pc_profile?.ideal_budget_eur || 350;
  const budgetMax = state.data?.pc_profile?.max_budget_eur || 400;
  const pocket = Math.pow(Math.max(price, 100) / 300, 0.25);
  let budgetPen = 1.0;
  if (price > budgetMax) {
    budgetPen = 1.12 + 1.8 * Math.pow((price - budgetMax) / budgetMax, 1.3);
  } else if (price > idealMax) {
    budgetPen = 1.0 + 0.12 * ((price - idealMax) / Math.max(budgetMax - idealMax, 1));
  }
  return cpf * pocket * budgetPen;
}

function compareByValue(a, b) {
  const sa = smartValueScore(a);
  const sb = smartValueScore(b);
  if (sa !== sb) return sa - sb;
  return effectivePrice(a) - effectivePrice(b);
}

function compareForCategory(a, b) {
  if (state.category === "gpu" && state.sortMode === "value") {
    return compareByValue(a, b);
  }
  return effectivePrice(a) - effectivePrice(b);
}

function getOfferAlertLevel(offer) {
  if (offer.price === null || offer.availability === "out_of_stock") return "none";
  const grpAlert = state.data?.alerts?.[offer.group_id];
  if (!grpAlert) return "none";
  const isEu = offerRegion(offer) === "EU";
  const evalPrice = isEu ? (offer.landed_price ?? effectivePrice(offer)) : offer.price;
  if (evalPrice === null || evalPrice === undefined) return "none";
  if (isEu) {
    const esBest = bestSpainPriceForGroup(offer.group_id);
    if (esBest !== null && esBest - evalPrice < 35) return "none";
  }
  if (evalPrice <= grpAlert.steal_below) return "steal";
  if (evalPrice <= grpAlert.good_below) return "good";
  return "none";
}

function classifyUrlClientSide(rawInput) {
  const raw = (rawInput || "").trim().toLowerCase();
  if (!raw) return null;
  let host = raw;
  try {
    host = raw.includes("://") ? new URL(raw).hostname.toLowerCase() : raw.split("/")[0].toLowerCase();
  } catch {
    host = raw.split("/")[0].toLowerCase();
  }
  host = host.replace(/^www\./, "");

  if (host === "amazon.com" || host === "amazon.co.uk") {
    return {
      domain: host,
      name: `Amazon Extranjero (${host})`,
      trust_tier: "avoid",
      type_label: "🔴 Importación Fuera de la UE · Evitar",
      new_warranty: "Sin los 3 años de garantía legal española y posibles cargos de aduana.",
      refurb_note: "Evitar.",
      warning: "Compra solo en Amazon.es verificando 'Vendido y enviado por Amazon'.",
    };
  }

  const db = state.data?.trusted_stores || [];
  for (const item of db) {
    if (host === item.domain || host.endsWith("." + item.domain)) return item;
    if (item.domain.startsWith("pixmania") && host.includes("pixmania")) return item;
  }

  return {
    domain: host,
    name: host || "Web no registrada",
    trust_tier: "unknown",
    type_label: "⚪ Web No Registrada en Lista Blanca · Precaución",
    new_warranty: "Comprueba en su Aviso Legal que tenga CIF español (S.L. / S.A.) y dirección física real.",
    refurb_note: "No compres GPUs reacondicionadas en tiendas sin reputación contrastada.",
    warning: "Desconfía si solo acepta transferencia/Bizum manual o si es >80 € más barata que Neobyte/Coolmod/PcComponentes.",
  };
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 3600);
}

function renderHeader() {
  const isEu = state.region === "EU";
  if (els.tabPsuBtn) els.tabPsuBtn.hidden = isEu;
  if (els.categoryTabsNav) {
    els.categoryTabsNav.classList.toggle("two-tabs", isEu);
    els.categoryTabsNav.classList.toggle("three-tabs", !isEu);
  }
  if (els.tabGpuTitle) {
    els.tabGpuTitle.textContent = isEu
      ? "GPUs Mercado Europa (🇩🇪 + 🇵🇹)"
      : "Tarjetas Gráficas (GPUs España)";
  }
  if (els.tabGpuSub) {
    els.tabGpuSub.textContent = isEu
      ? "Caseking · Alternate · CompUniverse · Geizhals · Globaldata"
      : "Nuevas + Reacondicionadas · 6 gamas";
  }
  if (els.shippingToggleText) {
    els.shippingToggleText.textContent = isEu
      ? "Precio Real en Madrid (IVA 21% + envío)"
      : "Sumar envío a Madrid";
  }

  // Live savings summary pill on Europe market button
  if (els.marketEuPill && state.data?.offers) {
    let maxSave = 0;
    const euInStock = state.data.offers.filter(
      (o) => offerRegion(o) === "EU" && o.price !== null && o.availability !== "out_of_stock"
    );
    for (const o of euInStock) {
      const esRef = bestSpainPriceForGroup(o.group_id);
      const euTot = effectivePrice(o);
      if (esRef !== null && euTot !== null && esRef - euTot > maxSave) {
        maxSave = Math.round(esRef - euTot);
      }
    }
    els.marketEuPill.textContent =
      maxSave > 0 ? `🔥 Hasta -${maxSave}€ vs ES` : `${euInStock.length} ofertas UE`;
  }
  if (els.marketEsPill && state.data?.offers) {
    const esInStock = state.data.offers.filter(
      (o) => offerRegion(o) === "ES" && o.category === "gpu" && o.price !== null && o.availability !== "out_of_stock"
    );
    els.marketEsPill.textContent = `${esInStock.length} GPUs ES`;
  }

  if (state.category === "gpu") {
    if (isEu) {
      els.heroTitle.textContent = "🌍 Radar Europa (🇩🇪 Alemania + 🇵🇹 Portugal) · Precio Real en Madrid";
      els.heroSubtitle.textContent =
        "IVA ajustado al 21% español + envío internacional o reenviador (~20€) incluidos · 0 € Aduanas UE · Objetivo ≤ 350–400 €";
      els.offersHeading.textContent =
        state.sortMode === "value"
          ? "Ofertas Europeas Puestas en Madrid · Orden Calidad/Precio"
          : "Ofertas Europeas Puestas en Madrid · Orden por Precio Final";
    } else {
      els.heroTitle.textContent = "🇪🇸 Radar Sniper España · Tarjetas Gráficas (Nuevas & Reacond.)";
      els.heroSubtitle.textContent =
        "Objetivo ≤ 350 € (techo máx. 400 € solo si el salto es basto) · Orden Calidad/Precio · Garantía española 3 años";
      els.offersHeading.textContent =
        state.sortMode === "value"
          ? "Ofertas en España · Orden Calidad/Precio"
          : "Ofertas en España · Orden por Precio";
    }
    els.trackerView.hidden = false;
    els.trustView.hidden = true;
    if (els.sortSegmented) els.sortSegmented.hidden = false;
    if (els.euCountrySegmented) els.euCountrySegmented.hidden = !isEu;
  } else if (state.category === "psu") {
    els.heroTitle.textContent = "Especial Reyes Magos · Fuentes 750W 80+ Gold ATX 3.1";
    els.heroSubtitle.textContent =
      "4 gamas de máxima fiabilidad (PCIe 5.1 / 12V-2×6) compatibles con tu caja y futuro AM5";
    els.offersHeading.textContent = "Ofertas de Fuentes 750W Gold en Tiempo Real";
    els.trackerView.hidden = false;
    els.trustView.hidden = true;
    if (els.sortSegmented) els.sortSegmented.hidden = true;
    if (els.euCountrySegmented) els.euCountrySegmented.hidden = true;
  } else {
    els.heroTitle.textContent = "🛡️ Guía y Verificador · Tiendas Oficiales (España + UE) vs. Marketplaces";
    els.heroSubtitle.textContent =
      "Comprueba al instante si una tienda española, alemana o portuguesa es venta directa segura o tiene marketplace";
    els.trackerView.hidden = true;
    els.trustView.hidden = false;
    if (els.euCountrySegmented) els.euCountrySegmented.hidden = true;
  }

  if (state.isCloudStatic) {
    els.runtimeModeLabel.textContent = "☁️ NUBE 24/7 · GITHUB PAGES";
    els.refreshBtnLabel.textContent = "Recargar Nube";
    els.targetsFooter.hidden = true;
    els.cloudReadonlyNote.hidden = false;
    els.cloudPushBtn.hidden = true;
    if (els.cloudActionsBtn) els.cloudActionsBtn.hidden = false;
    els.modalCloudWarning.hidden = false;
    els.addSubmitBtn.disabled = true;
  } else {
    els.runtimeModeLabel.textContent = "💻 SERVIDOR LOCAL EN VIVO";
    els.refreshBtnLabel.textContent = "Actualizar Precios";
    els.targetsFooter.hidden = false;
    els.cloudReadonlyNote.hidden = true;
    els.cloudPushBtn.hidden = false;
    if (els.cloudActionsBtn) els.cloudActionsBtn.hidden = true;
    els.modalCloudWarning.hidden = true;
    els.addSubmitBtn.disabled = false;
  }

  if (els.versionBadgeBtn) {
    const dataVer = state.data?.version || "";
    const dataCommit = state.data?.git_commit || "";
    if (dataVer && dataVer !== UI_VERSION) {
      els.versionBadgeBtn.textContent = `⚠️ UI ${UI_VERSION} vs datos ${dataVer} — Ctrl+F5`;
      els.versionBadgeBtn.className = "badge badge-version is-mismatch";
    } else {
      const commitPart = dataCommit ? ` · #${dataCommit}` : "";
      els.versionBadgeBtn.textContent = `🏷️ ${UI_VERSION}${commitPart} · Cambios`;
      els.versionBadgeBtn.className = "badge badge-version";
    }
  }
}

function renderTrustView(data) {
  const db = data.trusted_stores || [];
  const renderBucket = (container, tier) => {
    container.innerHTML = "";
    db.filter((s) => s.trust_tier === tier).forEach((s) => {
      const card = document.createElement("article");
      card.className = `trust-card tier-${tier}`;
      card.innerHTML = `
        <div class="trust-card-top">
          <strong>${s.name}</strong>
          <span class="trust-domain">${s.domain}</span>
        </div>
        <div class="trust-type">${s.type_label}</div>
        <p class="trust-line"><strong>Nuevas:</strong> ${s.new_warranty}</p>
        <p class="trust-line"><strong>Reacond.:</strong> ${s.refurb_note}</p>
        <p class="trust-warn">${s.warning}</p>
      `;
      container.appendChild(card);
    });
  };
  renderBucket(els.trustListDirect, "direct");
  renderBucket(els.trustListHybrid, "hybrid");
  renderBucket(els.trustListAvoid, "avoid");
}

function runTrustChecker() {
  const res = classifyUrlClientSide(els.trustCheckInput.value);
  if (!res) {
    els.trustCheckResult.hidden = true;
    return;
  }
  els.trustCheckResult.className = `trust-result-box tier-${res.trust_tier}`;
  els.trustCheckResult.innerHTML = `
    <div class="trust-res-title">
      <strong>${res.name}</strong> (<code>${res.domain}</code>) — <span>${res.type_label}</span>
    </div>
    <p><strong>Garantía en Nuevas:</strong> ${res.new_warranty}</p>
    <p><strong>Reacondicionados:</strong> ${res.refurb_note}</p>
    <p class="trust-warn"><strong>Regla antes de pagar:</strong> ${res.warning}</p>
  `;
  els.trustCheckResult.hidden = false;
}

function renderModelChips(data) {
  if (state.category === "trust") return;
  const catGroups = (data.groups || []).filter((g) => g.category === state.category);
  els.modelChips.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `chip-btn${state.groupFilter === "all" ? " active" : ""}`;
  allBtn.textContent = state.category === "gpu" ? "Todas las GPUs" : "Todas las Fuentes";
  allBtn.addEventListener("click", () => {
    state.groupFilter = "all";
    renderAll(false);
  });
  els.modelChips.appendChild(allBtn);

  catGroups.forEach((g) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `chip-btn${state.groupFilter === g.id ? " active" : ""}`;
    const targets = data.alerts?.[g.id];
    const stealTxt = targets ? ` · 🚨≤${Math.round(targets.steal_below)}€` : "";
    btn.textContent = `${g.short_name}${stealTxt}`;
    btn.addEventListener("click", () => {
      state.groupFilter = g.id;
      renderAll(false);
    });
    els.modelChips.appendChild(btn);
  });
}

function renderKpis(data) {
  if (state.category === "trust") return;
  const isEu = state.region === "EU";
  const catOffers = data.offers.filter(
    (o) =>
      o.category === state.category &&
      offerRegion(o) === state.region &&
      (!isEu || state.countryFilter === "all" || o.country === state.countryFilter)
  );
  const inStock = catOffers
    .filter((o) => o.price !== null && o.availability !== "out_of_stock")
    .sort(compareForCategory);

  if (isEu) {
    const best = inStock[0] || null;
    const flagOf = (c) => (c === "DE" ? "🇩🇪" : c === "PT" ? "🇵🇹" : "🌍");

    let bestSaver = null;
    let bestSaveAmt = -Infinity;
    for (const o of inStock) {
      const esRef = bestSpainPriceForGroup(o.group_id);
      const euTot = effectivePrice(o);
      if (esRef !== null && euTot !== null) {
        const diff = Math.round((esRef - euTot) * 100) / 100;
        if (diff > bestSaveAmt) {
          bestSaveAmt = diff;
          bestSaver = o;
        }
      }
    }

    const bestDe = inStock.filter((o) => o.country === "DE").sort(compareForCategory)[0] || null;
    const bestPt = inStock.filter((o) => o.country === "PT").sort(compareForCategory)[0] || null;

    document.getElementById("kpi-1-label").textContent = "Mejor C/P Europa (En Madrid)";
    document.getElementById("kpi-1-price").textContent = best ? fmtEur(effectivePrice(best)) : "€—";
    document.getElementById("kpi-1-badge").textContent = best ? `${flagOf(best.country)} ${best.country}` : "—";
    document.getElementById("kpi-1-sub").textContent = best
      ? `${best.store} · ${best.title.slice(0, 24)}…`
      : "Sin stock europeo";
    const l1 = document.getElementById("kpi-1-link");
    l1.href = best ? best.url : "#";
    l1.style.visibility = best ? "visible" : "hidden";

    document.getElementById("kpi-2-label").textContent = "Mayor Ahorro Hoy vs. España";
    document.getElementById("kpi-2-price").textContent =
      bestSaver && bestSaveAmt > 0
        ? `-${fmtEur(bestSaveAmt)}`
        : bestSaver
          ? `+${fmtEur(Math.abs(bestSaveAmt))}`
          : "€—";
    document.getElementById("kpi-2-sub").textContent = bestSaver
      ? `${flagOf(bestSaver.country)} ${bestSaver.store} (${fmtEur(effectivePrice(bestSaver))} en Madrid)`
      : "Comparando con España…";
    const l2 = document.getElementById("kpi-2-link");
    l2.href = bestSaver ? bestSaver.url : "#";
    l2.style.visibility = bestSaver ? "visible" : "hidden";

    const countryPick = state.countryFilter === "PT" ? bestPt : (bestDe || bestPt);
    document.getElementById("kpi-3-label").textContent =
      state.countryFilter === "PT" ? "Mejor en 🇵🇹 Portugal (Madrid)" : "Mejor en 🇩🇪 Alemania (Madrid)";
    document.getElementById("kpi-3-badge").textContent = countryPick ? `${flagOf(countryPick.country)} IVA 21%` : "UE";
    document.getElementById("kpi-3-price").textContent = countryPick ? fmtEur(effectivePrice(countryPick)) : "Sin stock";
    document.getElementById("kpi-3-sub").textContent = countryPick
      ? `${countryPick.store} · Web ${fmtEur(countryPick.price)}`
      : "Escaneando tiendas UE";
    const l3 = document.getElementById("kpi-3-link");
    l3.href = countryPick ? countryPick.url : "#";
    l3.style.visibility = countryPick ? "visible" : "hidden";

    const steals = inStock.filter((o) => getOfferAlertLevel(o) === "steal").length;
    const goods = inStock.filter((o) => getOfferAlertLevel(o) === "good").length;
    document.getElementById("kpi-live-count").textContent = `${inStock.length}/${catOffers.length} en stock UE`;
    if (steals > 0) {
      document.getElementById("kpi-alerts-active").textContent = `🚨 ${steals} CHOLLO${steals > 1 ? "S" : ""} UE`;
      document.getElementById("kpi-alerts-note").textContent = "≤Umbral y ahorra ≥35€ frente a España";
    } else if (goods > 0) {
      document.getElementById("kpi-alerts-active").textContent = `👀 ${goods} Buen precio UE`;
      document.getElementById("kpi-alerts-note").textContent = "≤400€ en Madrid y ahorra ≥35€ vs ES";
    } else {
      document.getElementById("kpi-alerts-active").textContent = "En espera";
      document.getElementById("kpi-alerts-note").textContent = "Solo avisa si ≤400€ y ahorra ≥35€ vs ES";
    }
    return;
  }

  document.getElementById("kpi-3-badge").textContent = "OCASIÓN";
  const best = inStock[0] || null;
  const bestNew = inStock.find((o) => o.condition === "Nueva") || null;
  const bestReacond = inStock.find((o) => o.condition === "Reacondicionada") || null;

  document.getElementById("kpi-1-label").textContent =
    state.category === "gpu" ? "Mejor Calidad/Precio en Stock" : "Mejor Fuente en Stock";
  document.getElementById("kpi-1-price").textContent = best ? fmtEur(effectivePrice(best)) : "€—";
  document.getElementById("kpi-1-badge").textContent = best ? best.condition : "—";
  document.getElementById("kpi-1-sub").textContent = best ? `${best.store} · ${best.title.slice(0, 25)}…` : "Sin stock";
  const l1 = document.getElementById("kpi-1-link");
  l1.href = best ? best.url : "#";
  l1.style.visibility = best ? "visible" : "hidden";

  document.getElementById("kpi-2-label").textContent =
    state.category === "gpu" ? "Mejor Nueva (Calidad/Precio)" : "Mejor ATX 3.1 Nueva";
  document.getElementById("kpi-2-price").textContent = bestNew ? fmtEur(effectivePrice(bestNew)) : "€—";
  document.getElementById("kpi-2-sub").textContent = bestNew
    ? `${bestNew.store} · ${(groupById(bestNew.group_id)?.short_name || "")}`
    : "Sin ofertas nuevas";
  const l2 = document.getElementById("kpi-2-link");
  l2.href = bestNew ? bestNew.url : "#";
  l2.style.visibility = bestNew ? "visible" : "hidden";

  document.getElementById("kpi-3-label").textContent = "Mejor Reacondicionada";
  document.getElementById("kpi-3-price").textContent = bestReacond ? fmtEur(effectivePrice(bestReacond)) : "Sin stock hoy";
  document.getElementById("kpi-3-sub").textContent = bestReacond
    ? `${bestReacond.store} · ${bestReacond.title.slice(0, 24)}…`
    : "Escaneando tiendas cada ciclo";
  const l3 = document.getElementById("kpi-3-link");
  l3.href = bestReacond ? bestReacond.url : "#";
  l3.style.visibility = bestReacond ? "visible" : "hidden";

  const steals = inStock.filter((o) => getOfferAlertLevel(o) === "steal").length;
  const goods = inStock.filter((o) => getOfferAlertLevel(o) === "good").length;
  document.getElementById("kpi-live-count").textContent = `${inStock.length}/${catOffers.length} en stock`;
  if (steals > 0) {
    document.getElementById("kpi-alerts-active").textContent = `🚨 ${steals} CHOLLO${steals > 1 ? "S" : ""}`;
    document.getElementById("kpi-alerts-note").textContent = "¡Precio de compra instantánea activo!";
  } else if (goods > 0) {
    document.getElementById("kpi-alerts-active").textContent = `👀 ${goods} Buen precio`;
    document.getElementById("kpi-alerts-note").textContent = "Por debajo del primer umbral";
  } else {
    document.getElementById("kpi-alerts-active").textContent = "En espera";
    document.getElementById("kpi-alerts-note").textContent =
      state.category === "gpu" ? "Mercado caro hoy · vigilando bajadas" : "Vigilando ofertas para Reyes";
  }
}

function renderTargetsEditor(data) {
  if (state.category === "trust") return;
  const catGroups = (data.groups || []).filter((g) => g.category === state.category);
  els.targetsList.innerHTML = "";

  catGroups.forEach((g) => {
    const t = data.alerts?.[g.id] || { good_below: g.good_below, steal_below: g.steal_below };
    const row = document.createElement("div");
    row.className = "target-row";
    const disabledAttr = state.isCloudStatic ? "disabled" : "";
    const perfHtml = g.perf_gain ? `<span class="perf-pill">${g.perf_gain}</span>` : "";
    row.innerHTML = `
      <div class="target-info">
        <div class="target-name-line">
          <strong>${g.short_name}</strong>
          ${perfHtml}
        </div>
        <span class="target-tier">${g.tier}${g.msrp_ref ? ` · PVP ref. ~${g.msrp_ref}€` : ""}</span>
      </div>
      <div class="target-inputs">
        <label class="alarm-field good-field" title="Aviso normal: Buen precio">
          <span>👀 ≤</span>
          <input type="number" step="1" min="10" max="3000" data-gid="${g.id}" data-kind="good_below" value="${t.good_below}" ${disabledAttr} required />
          <span class="unit">€</span>
        </label>
        <label class="alarm-field steal-field" title="Alerta urgente: Compra instantánea">
          <span>🚨 ≤</span>
          <input type="number" step="1" min="10" max="3000" data-gid="${g.id}" data-kind="steal_below" value="${t.steal_below}" ${disabledAttr} required />
          <span class="unit">€</span>
        </label>
      </div>
    `;
    els.targetsList.appendChild(row);
  });
}

function getFilteredOffers(data) {
  return data.offers.filter((o) => {
    if (offerRegion(o) !== state.region) return false;
    if (state.region === "EU" && state.countryFilter !== "all" && o.country !== state.countryFilter) return false;
    if (o.category !== state.category) return false;
    if (state.groupFilter !== "all" && o.group_id !== state.groupFilter) return false;
    if (state.condFilter !== "all" && o.condition !== state.condFilter) return false;
    return true;
  });
}

function trustBadgeHtml(offer) {
  const tier = offer.trust_tier || classifyUrlClientSide(offer.url)?.trust_tier || "unknown";
  if (tier === "direct") {
    return `<span class="trust-pill direct" title="Tienda oficial sin marketplace de terceros">🟢 Venta Directa</span>`;
  }
  if (tier === "hybrid") {
    return `<span class="trust-pill hybrid" title="¡Ojo! Esta web tiene Marketplace: verifica que ponga Vendido y enviado por la propia tienda">🟡 Ojo Marketplace</span>`;
  }
  if (tier === "avoid") {
    return `<span class="trust-pill avoid" title="Marketplace externo o importación de riesgo">🔴 Riesgo Marketplace</span>`;
  }
  return `<span class="trust-pill unknown" title="Dominio personalizado no registrado en lista blanca">⚪ Verificar tienda</span>`;
}

function renderOffers(data) {
  if (state.category === "trust") return;
  const filtered = getFilteredOffers(data);

  const priced = filtered
    .filter((o) => o.price !== null)
    .sort((a, b) => {
      const aOos = a.availability === "out_of_stock" ? 1 : 0;
      const bOos = b.availability === "out_of_stock" ? 1 : 0;
      if (aOos !== bOos) return aOos - bOos;
      return compareForCategory(a, b);
    });

  // Puntuación 0-100 relativa a la mejor calidad/precio dinámica en stock del listado actual
  const isGpu = state.category === "gpu";
  const bestSmartScore = isGpu
    ? Math.min(...priced.filter((o) => o.availability !== "out_of_stock").map(smartValueScore), Infinity)
    : Infinity;

  const blockedOrPortals = filtered.filter((o) => o.status !== "ok" && o.price === null);

  els.offersCount.textContent = `${priced.length} ofertas`;
  els.offersList.innerHTML = "";

  if (!priced.length) {
    els.offersList.innerHTML = `<p class="panel-sub">No hay ofertas con precio para este filtro ahora mismo.</p>`;
  }

  let firstInStockMarked = false;
  priced.forEach((offer, idx) => {
    const isOos = offer.availability === "out_of_stock";
    const isWinner = !isOos && !firstInStockMarked;
    if (isWinner) firstInStockMarked = true;

    const total = effectivePrice(offer);
    const grp = groupById(offer.group_id);
    const lvl = getOfferAlertLevel(offer);
    const targets = data.alerts?.[offer.group_id];

    const card = document.createElement("article");
    card.className = `offer-card${isWinner ? " is-winner" : ""}${isOos ? " is-oos" : ""}${lvl === "steal" ? " is-steal" : ""}`;
    card.style.setProperty("--accent", offer.accent || "#38bdf8");

    const condBadge =
      offer.condition === "Reacondicionada"
        ? `<span class="badge badge-reacond">REACONDICIONADA</span>`
        : `<span class="badge badge-box">NUEVA</span>`;

    const stockBadge = isOos
      ? `<span class="stock-pill oos">Agotado · Vigilando stock</span>`
      : offer.source === "cached_local"
        ? `<span class="stock-pill manual" title="${offer.reason || "Último dato sincronizado desde tu PC"}">💾 Caché local</span>`
        : offer.source === "manual"
          ? `<span class="stock-pill manual">Precio fijado</span>`
          : `<span class="stock-pill">En stock</span>`;

    const winnerBadge = isWinner
      ? `<span class="badge badge-best">${isGpu && state.sortMode === "value" ? "#1 Mejor Calidad/Precio" : "#1 Mejor Precio"}</span>`
      : "";
    const alertBadge =
      lvl === "steal"
        ? `<span class="badge badge-steal">🚨 COMPRA INSTANTÁNEA</span>`
        : lvl === "good"
          ? `<span class="badge badge-target">👀 BUEN PRECIO</span>`
          : "";

    const gainPct = isGpu ? perfGainFor(offer) : null;
    const perfBadge =
      gainPct !== null && isGpu
        ? `<span class="perf-pill">+${gainPct}% FPS vs GTX 1660S</span>`
        : grp?.perf_gain && isGpu
          ? `<span class="perf-pill">${grp.perf_gain}</span>`
          : "";

    let valueHtml = "";
    let budgetHtml = "";
    if (isGpu) {
      const cpf = costPerFrame(offer);
      const sv = smartValueScore(offer);
      const idealMax = state.data?.pc_profile?.ideal_budget_eur || 350;
      const budgetMax = state.data?.pc_profile?.max_budget_eur || 400;
      if (Number.isFinite(cpf) && Number.isFinite(sv)) {
        const score = Number.isFinite(bestSmartScore) ? Math.round((bestSmartScore / sv) * 100) : null;
        const scoreTxt = score !== null && !isOos ? `💎 C/P ${score}/100 · ` : "💎 ";
        const cpfFmt = cpf.toFixed(2).replace(".", ",");
        valueHtml = `<span class="value-pill" title="Índice dinámico C/P (${score ?? "—"}/100): combina rendimiento por euro (${cpfFmt} € por cada +1% FPS vs GTX 1660S) con tu objetivo ideal de ${idealMax} € y techo máximo de ${budgetMax} €. Una gráfica de ${budgetMax} € solo adelanta a una de ${idealMax} € si el salto de FPS es grande.">${scoreTxt}${cpfFmt} €/+1% FPS</span>`;
      }
      if (total <= idealMax) {
        budgetHtml = `<span>🎯 Objetivo ideal (≤${idealMax}€)</span>`;
      } else if (total <= budgetMax) {
        budgetHtml = `<span>⚡ Estirón ≤${budgetMax}€ (+${Math.round(total - idealMax)}€ vs ${idealMax}€)</span>`;
      } else {
        budgetHtml = `<span>⏳ +${Math.round(total - budgetMax)}€ sobre techo ${budgetMax}€</span>`;
      }
    }

    let dimsText = "";
    if (offer.category === "gpu" && (offer.gpu_length_mm || offer.gpu_width_mm || offer.gpu_psu_w)) {
      const parts = [];
      if (offer.gpu_length_mm && offer.gpu_width_mm) {
        parts.push(`✅ Cabe (${offer.gpu_length_mm}×${offer.gpu_width_mm} mm)`);
      } else if (offer.gpu_length_mm) {
        parts.push(`✅ Cabe (${offer.gpu_length_mm} mm)`);
      }
      if (offer.gpu_psu_w) {
        parts.push(`PSU rec. ${offer.gpu_psu_w}W`);
      }
      dimsText = `<span>${parts.join(" · ")}</span>`;
    }

    let deltaHtml = "";
    if (offer.delta !== null && offer.delta !== undefined && offer.delta !== 0) {
      const cls = offer.delta < 0 ? "delta-down" : "delta-up";
      const arrow = offer.delta < 0 ? "▼" : "▲";
      deltaHtml = `<span class="${cls}">${arrow} ${fmtEur(Math.abs(offer.delta))}</span>`;
    }

    const isEuCard = offerRegion(offer) === "EU";
    const countryBadge = isEuCard
      ? offer.country === "DE"
        ? `<span class="flag-pill">🇩🇪 Alemania</span>`
        : `<span class="flag-pill">🇵🇹 Portugal</span>`
      : "";
    const logisticsBadge = isEuCard
      ? offer.requires_forwarder
        ? `<span class="forwarder-pill" title="En Geizhals algunas tiendas alemanas baratas (como Mindfactory) no envían directo a particulares en España y usan reenviador como Mailboxde (~20€ ya sumados en el precio final)">📦 Puede pedir reenviador (~20€ incl.)</span>`
        : `<span class="direct-eu-pill" title="Esta tienda europea envía directamente por mensajería a tu dirección de Madrid sin intermediarios">✈️ Envío directo a España</span>`
      : "";

    let savingsHtml = "";
    if (isEuCard && isGpu && total !== null) {
      const esRef = bestSpainPriceForGroup(offer.group_id);
      if (esRef !== null) {
        const saved = Math.round((esRef - total) * 100) / 100;
        if (saved >= 35) {
          savingsHtml = `<span class="savings-pill hot" title="Más barata ya puesta en Madrid (IVA 21% + envío incluidos) frente a la mejor en stock en España (${fmtEur(esRef)}). Supera los 35 € de margen recomendado para importar.">🔥 Ahorras ${fmtEur(saved)} vs España</span>`;
        } else if (saved > 0) {
          savingsHtml = `<span class="savings-pill mild" title="Ahorro pequeño frente a España (${fmtEur(esRef)}). Con menos de 35 € de diferencia suele compensar comprar en España por los 3 años de garantía local.">⚖️ Ahorras ${fmtEur(saved)} vs España (&lt;35€)</span>`;
        } else if (saved < 0) {
          savingsHtml = `<span class="savings-pill worse" title="Puesta en Madrid sale más cara que la mejor oferta actual en España (${fmtEur(esRef)}).">➕ ${fmtEur(Math.abs(saved))} más cara que España</span>`;
        }
      }
    }

    let shipText =
      offer.shipping !== null && offer.shipping !== undefined
        ? offer.shipping === 0
          ? "Envío gratis"
          : `+ ${fmtEur(offer.shipping)} envío`
        : "Envío s/d";

    let priceSubText = state.includeShipping && offer.shipping ? `Base ${fmtEur(offer.price)}` : "IVA incl.";
    if (isEuCard && offer.price !== null) {
      const vatPct = Math.round((offer.local_vat || 0.19) * 100);
      const vatAdj = vatBasePrice(offer);
      const vatDiff = Math.round(((vatAdj ?? offer.price) - offer.price) * 100) / 100;
      const vatSign = vatDiff >= 0 ? "+" : "-";
      const shipLbl = offer.requires_forwarder ? "reenviador" : "envío";
      shipText = `Web ${fmtEur(offer.price)} (IVA ${vatPct}%) · ${vatSign}${fmtEur(Math.abs(vatDiff))} ajuste IVA 21% · +${fmtEur(offer.shipping || 0)} ${shipLbl}`;
      priceSubText = state.includeShipping ? "Total en Madrid (IVA 21% + envío)" : `IVA 21% (${fmtEur(offer.price)} en web)`;
    }

    const targetHint = targets
      ? `Objetivos: 👀 ≤${Math.round(targets.good_below)}€ · 🚨 ≤${Math.round(targets.steal_below)}€`
      : "";

    const delBtnHtml =
      offer.custom && !state.isCloudStatic
        ? `<button class="btn-del-mini" data-del-id="${offer.id}" title="Eliminar este enlace">🗑️</button>`
        : "";

    card.innerHTML = `
      <div>
        <div class="offer-title-row">
          <span class="rank-num">#${idx + 1}</span>
          ${countryBadge}
          <span class="store-name">${offer.store}</span>
          ${logisticsBadge}
          ${trustBadgeHtml(offer)}
          ${grp ? `<span class="badge badge-tray">${grp.short_name}</span>` : ""}
          ${condBadge}
          ${stockBadge}
          ${winnerBadge}
          ${alertBadge}
        </div>
        <div class="offer-product-name">${offer.title} ${perfBadge} ${valueHtml} ${savingsHtml}</div>
        <div class="offer-meta">
          <span>${shipText}</span>
          ${budgetHtml}
          ${dimsText}
          ${targetHint ? `<span>${targetHint}</span>` : ""}
          ${deltaHtml}
          <span>Rev. ${fmtTime(offer.checked_at)}</span>
        </div>
      </div>
      <div class="offer-right">
        <div class="price-stack">
          <div class="price-main">${fmtEur(total)}</div>
          <div class="price-sub">${priceSubText}</div>
        </div>
        <a class="btn-store" href="${offer.url}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
        ${delBtnHtml}
      </div>
    `;

    const delBtn = card.querySelector("[data-del-id]");
    if (delBtn) {
      delBtn.addEventListener("click", () => handleDeleteEntry(offer.id));
    }

    els.offersList.appendChild(card);
  });

  els.manualList.innerHTML = "";
  els.manualPanel.hidden = blockedOrPortals.length === 0;

  blockedOrPortals.forEach((offer) => {
    const item = document.createElement("div");
    item.className = "manual-card";
    const formHtml = state.isCloudStatic
      ? ""
      : `
      <form class="manual-form" data-store-id="${offer.id}">
        <input type="number" step="0.01" min="10" max="5000" placeholder="Fijar precio visto (€) ej. 389.90" required />
        <button class="btn-pin" type="submit">Fijar (€)</button>
      </form>`;

    item.innerHTML = `
      <div class="manual-top">
        <div>
          <div class="offer-title-row">
            <strong>${offer.store}</strong>
            ${trustBadgeHtml(offer)}
            <span class="badge badge-reacond">${offer.condition}</span>
          </div>
          <div class="offer-product-name">${offer.title}</div>
          <div class="manual-reason">${offer.reason || "Abrir directamente en navegador"}</div>
        </div>
        <a class="btn-store" href="${offer.url}" target="_blank" rel="noopener noreferrer">Abrir Web ↗</a>
      </div>
      ${formHtml}
    `;

    const form = item.querySelector("form");
    if (form) {
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const input = ev.currentTarget.querySelector("input");
        const val = parseFloat(input.value);
        if (Number.isNaN(val) || val <= 0) return;
        try {
          const res = await fetch("/api/manual-price", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ store_id: offer.id, price: val }),
          });
          if (!res.ok) throw new Error("No se pudo guardar el precio manual");
          state.data = await res.json();
          renderAll(true);
          showToast(`Fijado ${fmtEur(val)} en ${offer.store}`);
        } catch (err) {
          showToast(err.message);
        }
      });
    }

    els.manualList.appendChild(item);
  });
}

function renderChart(data) {
  if (state.category === "trust") return;
  const svg = els.chart;
  const legend = els.chartLegend;
  svg.innerHTML = "";
  legend.innerHTML = "";

  const visibleOffers = getFilteredOffers(data).filter((o) => o.price !== null);
  const visibleIds = new Set(visibleOffers.map((o) => o.id));
  const offerMap = Object.fromEntries(visibleOffers.map((o) => [o.id, o]));

  const seriesEntries = Object.entries(data.history || {})
    .filter(([id, pts]) => visibleIds.has(id) && pts.length > 0)
    .slice(0, 8);

  if (!seriesEntries.length) {
    svg.innerHTML = `<text x="280" y="128" text-anchor="middle" fill="#93a0b8" font-size="13">Aún no hay historial para este filtro</text>`;
    return;
  }

  const allPts = seriesEntries.flatMap(([, pts]) => pts);
  const allPrices = allPts.map((p) => p.price);
  const minP = Math.floor(Math.min(...allPrices) - 10);
  const maxP = Math.ceil(Math.max(...allPrices) + 10);
  const spanP = Math.max(15, maxP - minP);

  const W = 560;
  const H = 250;
  const pad = { top: 18, right: 20, bottom: 28, left: 56 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  for (let i = 0; i <= 4; i++) {
    const ratio = i / 4;
    const y = pad.top + ratio * plotH;
    const val = maxP - ratio * spanP;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    line.setAttribute("x1", pad.left);
    line.setAttribute("x2", W - pad.right);
    line.setAttribute("y1", y);
    line.setAttribute("y2", y);
    line.setAttribute("stroke", "rgba(255,255,255,0.08)");
    svg.appendChild(line);

    const lbl = document.createElementNS("http://www.w3.org/2000/svg", "text");
    lbl.setAttribute("x", pad.left - 8);
    lbl.setAttribute("y", y + 4);
    lbl.setAttribute("text-anchor", "end");
    lbl.setAttribute("fill", "#93a0b8");
    lbl.setAttribute("font-size", "10");
    lbl.textContent = `${Math.round(val)}€`;
    svg.appendChild(lbl);
  }

  seriesEntries.forEach(([storeId, pts]) => {
    const meta = offerMap[storeId];
    if (!meta) return;
    const color = meta.accent || "#38bdf8";

    const coords = pts.map((pt, idx) => {
      const x = pts.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (pts.length - 1)) * plotW;
      const y = pad.top + ((maxP - pt.price) / spanP) * plotH;
      return { x, y, pt };
    });

    if (coords.length > 1) {
      const d = coords.map((c, idx) => `${idx === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`).join(" ");
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", d);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", color);
      path.setAttribute("stroke-width", "2.3");
      path.setAttribute("stroke-linecap", "round");
      svg.appendChild(path);
    }

    coords.forEach(({ x, y, pt }) => {
      const dot = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      dot.setAttribute("cx", x);
      dot.setAttribute("cy", y);
      dot.setAttribute("r", "4.2");
      dot.setAttribute("fill", color);
      dot.setAttribute("stroke", "#07090e");
      dot.setAttribute("stroke-width", "1.5");
      dot.style.cursor = "pointer";
      dot.addEventListener("mouseenter", () => {
        els.chartTooltip.hidden = false;
        els.chartTooltip.innerHTML = `<strong>${meta.store}</strong> · ${meta.title.slice(0, 32)}<br/>${fmtEur(pt.price)} · ${fmtTime(pt.checked_at)}`;
        els.chartTooltip.style.left = `${Math.min(68, (x / W) * 100)}%`;
        els.chartTooltip.style.top = `${Math.max(6, (y / H) * 100 - 18)}%`;
      });
      dot.addEventListener("mouseleave", () => {
        els.chartTooltip.hidden = true;
      });
      svg.appendChild(dot);
    });

    const leg = document.createElement("span");
    leg.className = "legend-item";
    leg.innerHTML = `<span class="legend-dot" style="background:${color}"></span>${meta.store} · ${meta.title.slice(0, 22)}…`;
    legend.appendChild(leg);
  });
}

function populateAddModal(data) {
  const isSearch = els.addEntryType.value === "search";
  els.addGroupSelect.innerHTML = "";
  if (isSearch) {
    const autoOpt = document.createElement("option");
    autoOpt.value = "auto";
    autoOpt.textContent = "✨ Autodetectar todas mis gamas de GPUs y Fuentes";
    els.addGroupSelect.appendChild(autoOpt);
  }
  (data.groups || []).forEach((g) => {
    const opt = document.createElement("option");
    opt.value = g.id;
    opt.textContent = `[${g.category.toUpperCase()}] ${g.name}`;
    els.addGroupSelect.appendChild(opt);
  });

  els.addTitleWrap.hidden = isSearch;
  els.addKeywordWrap.hidden = !isSearch;

  // Render manageable feeds + custom product links
  els.manageLinksList.innerHTML = "";
  const items = [];
  (data.feeds || []).forEach((f) => {
    items.push({
      id: f.id,
      badge: "🔎 Búsqueda/Feed",
      label: `${f.store} — ${f.title || f.url}`,
      url: f.url,
      canDelete: !state.isCloudStatic,
    });
  });
  (data.offers || [])
    .filter((o) => o.custom && o.source !== "refurb_scan")
    .forEach((o) => {
      items.push({
        id: o.id,
        badge: "📦 Producto",
        label: `${o.store} — ${o.title}`,
        url: o.url,
        canDelete: !state.isCloudStatic,
      });
    });

  if (!items.length) {
    els.manageLinksList.innerHTML = `<p class="panel-sub">No hay búsquedas o enlaces personalizados todavía.</p>`;
    return;
  }

  items.forEach((it) => {
    const row = document.createElement("div");
    row.className = "manage-link-row";
    row.innerHTML = `
      <div class="manage-link-left">
        <span class="badge badge-neutral">${it.badge}</span>
        <a href="${it.url}" target="_blank" rel="noopener noreferrer">${it.label}</a>
      </div>
      ${it.canDelete ? `<button class="btn-del-mini" type="button" data-id="${it.id}">🗑️ Quitar</button>` : ""}
    `;
    const btn = row.querySelector("[data-id]");
    if (btn) {
      btn.addEventListener("click", () => handleDeleteEntry(it.id));
    }
    els.manageLinksList.appendChild(row);
  });
}

async function handleDeleteEntry(entryId) {
  if (state.isCloudStatic) return;
  try {
    const res = await fetch("/api/stores/delete", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: entryId }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "No se pudo eliminar");
    state.data = body;
    renderAll(false);
    populateAddModal(state.data);
    showToast("Enlace eliminado del radar");
  } catch (err) {
    showToast(err.message);
  }
}

function playAlarmChime(urgent = false) {
  if (!state.soundEnabled) return;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;
  try {
    const ctx = new AudioCtx();
    const notes = urgent ? [659.25, 880.0, 1174.66, 1318.51] : [587.33, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = urgent ? "sawtooth" : "triangle";
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.13;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.16, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.23);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
    });
  } catch {
    // Ignore autoplay restriction before user interaction.
  }
}

function sendDesktopNotification(title, body, url) {
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  const note = new Notification(title, { body });
  if (url) note.onclick = () => window.open(url, "_blank", "noopener,noreferrer");
}

function evaluateAlarms(triggerSound = false) {
  if (!state.data) return;
  const hits = state.data.offers
    .filter((o) => getOfferAlertLevel(o) !== "none")
    .sort((a, b) => {
      const rankA = getOfferAlertLevel(a) === "steal" ? 0 : 1;
      const rankB = getOfferAlertLevel(b) === "steal" ? 0 : 1;
      if (rankA !== rankB) return rankA - rankB;
      return effectivePrice(a) - effectivePrice(b);
    });

  if (!hits.length) {
    els.alertBanner.hidden = true;
    state.lastAlertSignature = "";
    return;
  }

  const best = hits[0];
  const isSteal = getOfferAlertLevel(best) === "steal";
  const signature = hits.map((h) => `${h.id}:${getOfferAlertLevel(h)}:${h.price}`).join("|");

  if (state.bannerDismissedSignature !== signature) {
    els.alertBannerIcon.textContent = isSteal ? "🚨" : "👀";
    els.alertBanner.classList.toggle("is-steal-banner", isSteal);
    els.alertBannerTitle.textContent = isSteal
      ? `¡CHOLLO DE COMPRA INSTANTÁNEA! (${best.store} — ${best.title.slice(0, 36)}: ${fmtEur(effectivePrice(best))})`
      : `Buen precio activo (${hits.length} oferta${hits.length > 1 ? "s" : ""} por debajo del objetivo)`;
    els.alertBannerBody.textContent = hits
      .slice(0, 4)
      .map((h) => `${h.store} — ${h.title.slice(0, 30)}: ${fmtEur(effectivePrice(h))}`)
      .join(" · ");
    els.alertBannerLink.href = best.url;
    els.alertBannerLink.hidden = false;
    els.alertBanner.hidden = false;
  }

  if (triggerSound && signature !== state.lastAlertSignature) {
    state.lastAlertSignature = signature;
    playAlarmChime(isSteal);
    sendDesktopNotification(
      isSteal ? `🚨 CHOLLO: ${fmtEur(effectivePrice(best))}` : `👀 Buen precio: ${fmtEur(effectivePrice(best))}`,
      `${best.store} — ${best.title}`,
      best.url
    );
  }
}

function renderTelegramStatus(data) {
  const tg = data.telegram || {};
  if (state.isCloudStatic) {
    els.tgCloudInfo.hidden = false;
    if (els.tgLocalConnected) els.tgLocalConnected.hidden = true;
    els.tgForm.hidden = true;
    if (tg.configured) {
      els.tgStatusBadge.textContent = tg.enabled ? "🟢 Activo en Privado (Secrets)" : "Pausado";
      els.tgStatusBadge.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
      els.tgTopPill.textContent = tg.enabled ? "Telegram: Activo 24/7 (Privado)" : "Telegram: Pausado";
      els.tgTopPill.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
    } else {
      els.tgStatusBadge.textContent = "Configurar Secrets";
      els.tgStatusBadge.className = "badge badge-neutral";
      els.tgTopPill.textContent = "☁️ Nube activa";
      els.tgTopPill.className = "badge badge-neutral";
    }
    return;
  }

  // Local interactive server mode
  els.tgCloudInfo.hidden = true;
  if (tg.configured) {
    const label = tg.enabled ? "Telegram: Activo (Privado)" : "Telegram: Pausado";
    els.tgStatusBadge.textContent = tg.enabled ? "Conectado (Privado)" : "Pausado";
    els.tgStatusBadge.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
    els.tgTopPill.textContent = label;
    els.tgTopPill.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
    if (els.tgLocalConnected) els.tgLocalConnected.hidden = false;
    if (els.tgLocalSummary) {
      els.tgLocalSummary.textContent = "🔒 Credenciales privadas guardadas en tu PC (100% ocultas). No se suben a GitHub.";
    }
    els.tgTokenInput.placeholder = "Token guardado en privado — vacío para mantener";
    els.tgChatInput.value = "";
    els.tgChatInput.placeholder = "Chat ID guardado en privado — vacío para mantener";
    els.tgEnableToggle.checked = Boolean(tg.enabled);
    els.tgForm.hidden = !state.editingTgCreds;
    if (els.tgEditCredsBtn) {
      els.tgEditCredsBtn.textContent = state.editingTgCreds ? "Ocultar formulario" : "⚙️ Cambiar token";
    }
  } else {
    els.tgStatusBadge.textContent = "Sin conectar";
    els.tgStatusBadge.className = "badge badge-neutral";
    els.tgTopPill.textContent = "Telegram: Sin conectar";
    els.tgTopPill.className = "badge badge-neutral";
    if (els.tgLocalConnected) els.tgLocalConnected.hidden = true;
    els.tgForm.hidden = false;
  }
}

function renderCronStatus(data) {
  if (!els.cronStatusBadge) return;
  const cron = data.cron_external || {};
  const trigger = data.summary?.trigger || "";
  if (state.isCloudStatic) {
    if (els.cronCloudInfo) {
      els.cronCloudInfo.hidden = false;
      if (trigger === "auto_cron") {
        els.cronCloudInfo.innerHTML =
          "🟢 <strong>Reloj Puntual 24/7 activo en privado.</strong> El último barrido automático se ejecutó puntualmente sin almacenar ni exponer ninguna clave en esta web pública.";
      } else {
        els.cronCloudInfo.innerHTML =
          "🔒 <strong>Reloj automático 24/7 gestionado en privado.</strong> Las claves y ajustes no residen ni se muestran en esta web pública.";
      }
    }
    if (els.cronLocalConnected) els.cronLocalConnected.hidden = true;
    if (els.cronForm) els.cronForm.hidden = true;
    els.cronStatusBadge.textContent = trigger === "auto_cron" ? "🟢 Activo 24/7 ⚡" : "Privado 24/7";
    els.cronStatusBadge.className = `badge ${trigger === "auto_cron" ? "badge-connected" : "badge-neutral"}`;
    return;
  }

  if (els.cronCloudInfo) els.cronCloudInfo.hidden = true;
  if (cron.configured) {
    els.cronStatusBadge.textContent = cron.enabled ? `🟢 Activo (cada ${cron.interval_min}m)` : "Pausado";
    els.cronStatusBadge.className = `badge ${cron.enabled ? "badge-connected" : "badge-neutral"}`;
    if (els.cronLocalConnected) els.cronLocalConnected.hidden = false;
    if (els.cronLocalSummary) {
      els.cronLocalSummary.textContent = `🔒 Reloj Puntual 24/7 conectado (cada ${cron.interval_min} min · claves e IDs 100% ocultos).`;
    }
    if (els.cronEnableToggle) els.cronEnableToggle.checked = Boolean(cron.enabled);
    if (els.cronIntervalSelect) els.cronIntervalSelect.value = String(cron.interval_min || 20);
    if (els.cronGhInput) els.cronGhInput.placeholder = "Token GitHub guardado en privado — vacío para mantener";
    if (els.cronCjoInput) els.cronCjoInput.placeholder = "API Key guardada en privado — vacío para mantener";
    if (els.cronForm) els.cronForm.hidden = !state.editingCronCreds;
    if (els.cronEditBtn) els.cronEditBtn.textContent = state.editingCronCreds ? "Ocultar formulario" : "⚙️ Cambiar claves";
  } else {
    els.cronStatusBadge.textContent = "Sin configurar";
    els.cronStatusBadge.className = "badge badge-neutral";
    if (els.cronLocalConnected) els.cronLocalConnected.hidden = true;
    if (els.cronForm) els.cronForm.hidden = false;
  }
}

function renderAll(triggerAlarm = false) {
  if (!state.data) return;
  renderHeader();
  if (els.pcCompatPill) {
    const prof = state.data.pc_profile || { max_gpu_length_mm: 355, max_gpu_width_mm: 145, max_psu_rec_watts: 750 };
    const rej = state.data.summary?.filtered_incompatible_count || 0;
    const rejList = (state.data.summary?.filtered_incompatible || [])
      .map((x) => `${x.title}: ${x.reason}`)
      .join("\n");
    els.pcCompatPill.textContent =
      rej > 0
        ? `🛡️ Filtro PC (${prof.max_gpu_length_mm}×${prof.max_gpu_width_mm}mm · ≤${prof.max_psu_rec_watts}W) · ${rej} descartada${rej > 1 ? "s" : ""}`
        : `🛡️ Filtro PC activo: máx. ${prof.max_gpu_length_mm}×${prof.max_gpu_width_mm}mm · ≤${prof.max_psu_rec_watts}W`;
    els.pcCompatPill.title = rejList || "Descarta automáticamente gráficas que no caben en tu Nox Hummer MC 2.0 o piden >750W";
  }
  const triggerMap = {
    auto_cron: " (Auto 24/7 ⚡)",
    manual_local: " (Disparo Local)",
    schedule: " (Auto GitHub)",
    workflow_dispatch: " (Manual)",
    push: " (Sync)",
  };
  const triggerSuffix = state.isCloudStatic ? (triggerMap[state.data.summary?.trigger] || "") : "";
  els.lastUpdated.textContent = `${fmtTime(state.data.summary.last_updated)}${triggerSuffix}`;
  renderTelegramStatus(state.data);
  renderCronStatus(state.data);
  renderTrustView(state.data);
  renderModelChips(state.data);
  renderKpis(state.data);
  renderTargetsEditor(state.data);
  renderOffers(state.data);
  renderChart(state.data);
  evaluateAlarms(triggerAlarm);
}

async function fetchPrices(isRefresh = false) {
  if (state.refreshing) return;
  state.refreshing = true;
  els.refreshBtn.disabled = true;
  els.refreshBtn.classList.add("loading");
  const prevUpdated = state.data?.summary?.last_updated || "";
  try {
    if (!state.isCloudStatic) {
      try {
        const res = await fetch(isRefresh ? "/api/refresh" : "/api/prices", {
          method: isRefresh ? "POST" : "GET",
          cache: "no-store",
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const ct = res.headers.get("content-type") || "";
        if (!ct.includes("application/json")) throw new Error("Not JSON API");
        state.data = await res.json();
        state.isCloudStatic = false;
      } catch {
        const staticRes = await fetch(`./data/prices.json?t=${Date.now()}`, { cache: "no-store" });
        if (!staticRes.ok) throw new Error(`No se pudo cargar ./data/prices.json (HTTP ${staticRes.status})`);
        state.data = await staticRes.json();
        state.isCloudStatic = true;
      }
    } else {
      const staticRes = await fetch(`./data/prices.json?t=${Date.now()}`, { cache: "no-store" });
      if (!staticRes.ok) throw new Error(`HTTP ${staticRes.status}`);
      state.data = await staticRes.json();
    }

    state.remainingSec = state.intervalSec;
    renderAll(true);
    if (isRefresh) {
      const newUpdated = state.data?.summary?.last_updated || "";
      if (state.isCloudStatic) {
        if (newUpdated && newUpdated !== prevUpdated) {
          showToast(`✅ Datos nuevos cargados (${fmtTime(newUpdated)})`);
        } else {
          showToast(`Sin escaneo nuevo aún (último: ${fmtTime(newUpdated)}). Pulsa ⚡ Forzar Escaneo Nube para ejecutar ahora.`);
        }
      } else {
        showToast("✅ Precios actualizados en vivo desde tu PC");
      }
    }
  } catch (err) {
    showToast(`Error al cargar precios: ${err.message}`);
  } finally {
    state.refreshing = false;
    els.refreshBtn.disabled = false;
    els.refreshBtn.classList.remove("loading");
  }
}

// Event Listeners
document.querySelectorAll(".cat-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.category = tab.dataset.category;
    state.groupFilter = "all";
    renderAll(false);
  });
});

document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.condFilter = btn.dataset.cond;
    renderAll(false);
  });
});

document.querySelectorAll(".sort-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".sort-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.sortMode = btn.dataset.sort || "value";
    renderAll(false);
  });
});

document.querySelectorAll(".market-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".market-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.region = btn.dataset.region || "ES";
    state.groupFilter = "all";
    if (state.region === "EU" && state.category === "psu") {
      state.category = "gpu";
      document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
      if (els.tabGpuBtn) els.tabGpuBtn.classList.add("active");
    }
    renderAll(false);
  });
});

document.querySelectorAll(".country-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".country-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.countryFilter = btn.dataset.country || "all";
    renderAll(false);
  });
});

els.trustCheckBtn.addEventListener("click", runTrustChecker);
els.trustCheckInput.addEventListener("keydown", (ev) => {
  if (ev.key === "Enter") {
    ev.preventDefault();
    runTrustChecker();
  }
});
els.trustCheckInput.addEventListener("input", () => {
  if (els.trustCheckInput.value.trim().length > 3) runTrustChecker();
});

// Modal handlers
els.openAddModalBtn.addEventListener("click", () => {
  if (state.data) populateAddModal(state.data);
  els.addModal.hidden = false;
});
els.closeAddModalBtn.addEventListener("click", () => {
  els.addModal.hidden = true;
});
els.addModal.addEventListener("click", (ev) => {
  if (ev.target === els.addModal) els.addModal.hidden = true;
});

els.addEntryType.addEventListener("change", () => {
  if (state.data) populateAddModal(state.data);
});

els.addUrlInput.addEventListener("input", () => {
  const info = classifyUrlClientSide(els.addUrlInput.value);
  if (!info || !els.addUrlInput.value.trim()) {
    els.addUrlTrustPreview.textContent = "";
    return;
  }
  els.addUrlTrustPreview.textContent = `${info.type_label} — ${info.warning}`;
});

els.addLinkForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (state.isCloudStatic) return;
  els.addSubmitBtn.disabled = true;
  els.addSubmitBtn.textContent = "Comprobando enlace en vivo…";
  try {
    const res = await fetch("/api/stores/add", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        url: els.addUrlInput.value.trim(),
        entry_type: els.addEntryType.value,
        group_id: els.addGroupSelect.value,
        condition: els.addCondition.value,
        title: els.addTitleInput.value.trim(),
        keyword_filter: els.addKeywordInput.value.trim(),
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "No se pudo añadir el enlace");
    state.data = body;
    els.addUrlInput.value = "";
    els.addTitleInput.value = "";
    els.addKeywordInput.value = "";
    els.addUrlTrustPreview.textContent = "";
    renderAll(true);
    populateAddModal(state.data);
    showToast("¡Enlace añadido y escaneado en vivo!");
  } catch (err) {
    showToast(err.message);
  } finally {
    els.addSubmitBtn.disabled = false;
    els.addSubmitBtn.textContent = "Guardar y Comprobar Precio Ahora";
  }
});

els.cloudPushBtn.addEventListener("click", async () => {
  els.cloudPushBtn.disabled = true;
  const orig = els.cloudPushBtn.textContent;
  els.cloudPushBtn.textContent = "☁️ Subiendo…";
  try {
    const res = await fetch("/api/cloud/push", { method: "POST" });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Error al sincronizar con GitHub");
    showToast(body.message || "☁️ ¡Cambios subidos a GitHub! La web en la nube se actualizará en ~45s.");
  } catch (err) {
    showToast(err.message);
  } finally {
    els.cloudPushBtn.disabled = false;
    els.cloudPushBtn.textContent = orig;
  }
});

els.shippingToggle.addEventListener("change", (ev) => {
  state.includeShipping = ev.target.checked;
  renderAll(false);
});

els.refreshBtn.addEventListener("click", () => fetchPrices(true));

els.intervalSelect.addEventListener("change", (ev) => {
  state.intervalSec = parseInt(ev.target.value, 10) || 0;
  state.remainingSec = state.intervalSec;
  updateCountdownLabel();
});

els.soundToggle.checked = state.soundEnabled;
els.soundToggle.addEventListener("change", (ev) => {
  state.soundEnabled = ev.target.checked;
  localStorage.setItem("radar_alarm_sound", String(state.soundEnabled));
});

els.alertDismissBtn.addEventListener("click", () => {
  state.bannerDismissedSignature = state.lastAlertSignature || "test";
  els.alertBanner.hidden = true;
});

els.targetsForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  if (state.isCloudStatic) return;
  const payloadAlerts = {};
  els.targetsList.querySelectorAll("input[data-gid]").forEach((inp) => {
    const gid = inp.dataset.gid;
    const kind = inp.dataset.kind;
    const val = parseFloat(inp.value);
    if (!Number.isNaN(val)) {
      if (!payloadAlerts[gid]) payloadAlerts[gid] = {};
      payloadAlerts[gid][kind] = val;
    }
  });

  try {
    const res = await fetch("/api/alerts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ alerts: payloadAlerts }),
    });
    if (!res.ok) throw new Error("Error guardando umbrales");
    state.data = await res.json();
    state.bannerDismissedSignature = "";
    renderAll(true);
    showToast("Umbrales personalizados guardados");
  } catch (err) {
    showToast(err.message);
  }
});

function updateNotifyButton() {
  if (!("Notification" in window)) {
    els.notifyPermBtn.textContent = "Avisos no soportados";
    els.notifyPermBtn.disabled = true;
    return;
  }
  if (Notification.permission === "granted") {
    els.notifyPermBtn.textContent = "Avisos PC: Activos";
  } else if (Notification.permission === "denied") {
    els.notifyPermBtn.textContent = "Avisos PC: Bloqueados";
  } else {
    els.notifyPermBtn.textContent = "Activar Avisos PC";
  }
}

els.notifyPermBtn.addEventListener("click", async () => {
  if (!("Notification" in window)) return;
  await Notification.requestPermission();
  updateNotifyButton();
  if (Notification.permission === "granted") showToast("Notificaciones de escritorio activadas");
});

els.testAlarmBtn.addEventListener("click", () => {
  els.alertBannerIcon.textContent = "🚨";
  els.alertBanner.classList.add("is-steal-banner");
  els.alertBannerTitle.textContent = "Simulación: ¡Alerta de Compra Instantánea!";
  els.alertBannerBody.textContent = "Así sonará y se verá cuando una GPU o Fuente 750W baje de tu umbral 🚨.";
  els.alertBannerLink.hidden = true;
  els.alertBanner.hidden = false;
  playAlarmChime(true);
  sendDesktopNotification("🚨 Prueba Radar Sniper v3", "Alertas de doble nivel operativas.");
  showToast("Alarma de prueba activada");
});

updateNotifyButton();

els.tgForm.addEventListener("submit", async (ev) => {
  ev.preventDefault();
  try {
    const res = await fetch("/api/telegram/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bot_token: els.tgTokenInput.value.trim(),
        chat_id: els.tgChatInput.value.trim(),
        enabled: true,
        send_test: true,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Error configurando Telegram");
    state.data = body;
    state.editingTgCreds = false;
    els.tgTokenInput.value = "";
    renderAll(false);
    showToast("Telegram conectado y mensaje de prueba enviado");
  } catch (err) {
    showToast(err.message);
  }
});

if (els.tgEditCredsBtn) {
  els.tgEditCredsBtn.addEventListener("click", () => {
    state.editingTgCreds = !state.editingTgCreds;
    if (state.data) renderTelegramStatus(state.data);
  });
}

if (els.versionBadgeBtn && els.changelogModal) {
  els.versionBadgeBtn.addEventListener("click", () => {
    els.changelogModal.hidden = false;
  });
  els.closeChangelogBtn.addEventListener("click", () => {
    els.changelogModal.hidden = true;
  });
  els.changelogModal.addEventListener("click", (ev) => {
    if (ev.target === els.changelogModal) els.changelogModal.hidden = true;
  });
}

els.tgTestBtn.addEventListener("click", async () => {
  try {
    const res = await fetch("/api/telegram/test", { method: "POST" });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Error enviando prueba");
    showToast("Mensaje de prueba enviado a tu Telegram");
  } catch (err) {
    showToast(err.message);
  }
});

els.tgEnableToggle.addEventListener("change", async (ev) => {
  try {
    const res = await fetch("/api/telegram/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        bot_token: "",
        chat_id: els.tgChatInput.value.trim(),
        enabled: ev.target.checked,
        send_test: false,
      }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || "Error actualizando Telegram");
    state.data = body;
    renderAll(false);
    showToast(ev.target.checked ? "Alertas Telegram activadas" : "Alertas Telegram en pausa");
  } catch (err) {
    showToast(err.message);
  }
});

if (els.cronForm) {
  els.cronForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (els.cronSubmitBtn) {
      els.cronSubmitBtn.disabled = true;
      els.cronSubmitBtn.textContent = "⏳ Conectando y disparando prueba…";
    }
    try {
      const res = await fetch("/api/cron/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gh_token: els.cronGhInput.value.trim(),
          cjo_api_key: els.cronCjoInput.value.trim(),
          interval_min: parseInt(els.cronIntervalSelect.value, 10) || 20,
          enabled: true,
          trigger_test: true,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Error configurando cron-job.org");
      state.data = body;
      state.editingCronCreds = false;
      els.cronGhInput.value = "";
      els.cronCjoInput.value = "";
      renderAll(false);
      showToast("✅ Reloj 24/7 creado en cron-job.org y escaneo lanzado en GitHub Actions (~45s).");
    } catch (err) {
      showToast(err.message);
    } finally {
      if (els.cronSubmitBtn) {
        els.cronSubmitBtn.disabled = false;
        els.cronSubmitBtn.textContent = "⚡ Activar Reloj 24/7 y Probar";
      }
    }
  });
}

if (els.cronEditBtn) {
  els.cronEditBtn.addEventListener("click", () => {
    state.editingCronCreds = !state.editingCronCreds;
    if (state.data) renderCronStatus(state.data);
  });
}

if (els.cronTriggerNowBtn) {
  els.cronTriggerNowBtn.addEventListener("click", async () => {
    els.cronTriggerNowBtn.disabled = true;
    const orig = els.cronTriggerNowBtn.textContent;
    els.cronTriggerNowBtn.textContent = "⏳ Disparando…";
    try {
      const res = await fetch("/api/cron/trigger", { method: "POST" });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Error lanzando escaneo en la nube");
      showToast(body.message || "⚡ Escaneo lanzado en GitHub Actions");
    } catch (err) {
      showToast(err.message);
    } finally {
      els.cronTriggerNowBtn.disabled = false;
      els.cronTriggerNowBtn.textContent = orig;
    }
  });
}

if (els.cronEnableToggle) {
  els.cronEnableToggle.addEventListener("change", async (ev) => {
    try {
      const res = await fetch("/api/cron/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          gh_token: "",
          cjo_api_key: "",
          interval_min: parseInt(els.cronIntervalSelect?.value || "20", 10) || 20,
          enabled: ev.target.checked,
          trigger_test: false,
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Error actualizando estado del reloj");
      state.data = body;
      renderAll(false);
      showToast(ev.target.checked ? "⏱️ Reloj Puntual 24/7 reactivado" : "⏱️ Reloj Puntual 24/7 pausado");
    } catch (err) {
      showToast(err.message);
    }
  });
}

function updateCountdownLabel() {
  if (state.intervalSec <= 0) {
    els.countdown.textContent = "Pausa";
    return;
  }
  const m = String(Math.floor(state.remainingSec / 60)).padStart(2, "0");
  const s = String(state.remainingSec % 60).padStart(2, "0");
  els.countdown.textContent = `${m}:${s}`;
}

setInterval(() => {
  if (state.intervalSec <= 0 || state.refreshing) return;
  state.remainingSec -= 1;
  if (state.remainingSec <= 0) fetchPrices(true);
  updateCountdownLabel();
}, 1000);

updateCountdownLabel();
fetchPrices(false);
