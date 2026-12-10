const UI_VERSION = "v5.2";

const KEEPA_PALETTE = [
  "#38bdf8", "#22c55e", "#f59e0b", "#a855f7", "#fb7185",
  "#2dd4bf", "#f97316", "#818cf8", "#a3e635", "#e879f9",
  "#facc15", "#60a5fa", "#34d399", "#f43f5e", "#c084fc",
  "#fb923c", "#4ade80", "#22d3ee", "#f472b6", "#fde047",
];

function loadSavedFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem("radar_favorites") || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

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
  searchQuery: "",
  storeFilter: "all",
  favOnly: false,
  showArchivedCards: false,
  viewMode: localStorage.getItem("radar_view_mode") === "table" ? "table" : "cards",
  hidePsu: localStorage.getItem("radar_hide_psu") === "true",
  moversOnlyDrops: false,
  expandedFpsIds: new Set(),
  favorites: loadSavedFavorites(),
  intervalSec: 900,
  remainingSec: 900,
  refreshing: false,
  soundEnabled: localStorage.getItem("radar_alarm_sound") !== "false",
  lastAlertSignature: "",
  bannerDismissedSignature: "",
  keepa: {
    mode: "offers", // "offers" | "groups" | "es_eu"
    range: "all", // "24h" | "3d" | "7d" | "1M" | "3M" | "6M" | "1A" | "all"
    guideMode: "smart", // "smart" | "fit" | "off"
    freeNav: false, // Fixed Keepa by default; toggleable clamped pan/zoom
    showArchived: false,
    boxZoomMode: false,
    expanded: false,
    collapsed: false,
    selectPreset: "top5", // "top5" | "all" | "none" | "favs" | "custom"
    enabledIds: new Set(),
    soloId: null,
    hoverId: null,
    seriesQuery: "",
    viewX: null, // [minMs, maxMs]
    viewY: null, // [minEur, maxEur]
    drag: null,
    mouse: null,
    lastLayout: null,
    cachedSeries: [],
  },
};

const els = {
  runtimeModeLabel: document.getElementById("runtime-mode-label"),
  versionBadgeBtn: document.getElementById("version-badge-btn"),
  tgTopPill: document.getElementById("tg-top-pill"),
  rewardsTopPill: document.getElementById("rewards-top-pill"),
  rewardsPanel: document.getElementById("rewards-panel"),
  rewardsStatusBadge: document.getElementById("rewards-status-badge"),
  rewardsSummaryLine: document.getElementById("rewards-summary-line"),
  rewardsMetaLine: document.getElementById("rewards-meta-line"),
  rewardsOpenLink: document.getElementById("rewards-open-link"),
  rewardsToggleWrap: document.getElementById("rewards-toggle-wrap"),
  rewardsWatchToggle: document.getElementById("rewards-watch-toggle"),
  pcCompatPill: document.getElementById("pc-compat-pill"),
  restorePsuPill: document.getElementById("restore-psu-pill"),
  // Insights Row (v5.1)
  insightsGrid: document.getElementById("insights-grid"),
  thermoTitle: document.getElementById("thermo-title"),
  thermoMsrpText: document.getElementById("thermo-msrp-text"),
  thermoBadge: document.getElementById("thermo-badge"),
  thermoGpuBody: document.getElementById("thermo-gpu-body"),
  thermoBudgetText: document.getElementById("thermo-budget-text"),
  thermoBarFill: document.getElementById("thermo-bar-fill"),
  thermoPsuBody: document.getElementById("thermo-psu-body"),
  thermoPsuNote: document.getElementById("thermo-psu-note"),
  hidePsuBtn: document.getElementById("hide-psu-btn"),
  moversSub: document.getElementById("movers-sub"),
  moversList: document.getElementById("movers-list"),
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
  // Keepa Interactive Chart (v5.0)
  keepaPanel: document.getElementById("keepa-panel"),
  keepaBody: document.getElementById("keepa-body"),
  keepaSubtitle: document.getElementById("keepa-subtitle"),
  keepaActiveBadge: document.getElementById("keepa-active-badge"),
  keepaModeSeg: document.getElementById("keepa-mode-seg"),
  keepaRangeSeg: document.getElementById("keepa-range-seg"),
  keepaFreeNavBtn: document.getElementById("keepa-freenav-btn"),
  keepaHintBar: document.getElementById("keepa-hint-bar"),
  keepaBoxZoomBtn: document.getElementById("keepa-boxzoom-btn"),
  keepaGuidesBtn: document.getElementById("keepa-guides-btn"),
  keepaArchivedBtn: document.getElementById("keepa-archived-btn"),
  keepaArchivedCount: document.getElementById("keepa-archived-count"),
  keepaResetBtn: document.getElementById("keepa-reset-btn"),
  keepaExpandBtn: document.getElementById("keepa-expand-btn"),
  keepaCollapseBtn: document.getElementById("keepa-collapse-btn"),
  keepaLegendToolbar: document.getElementById("keepa-legend-toolbar"),
  keepaSeriesSearch: document.getElementById("keepa-series-search"),
  keepaSelTop: document.getElementById("keepa-sel-top"),
  keepaSelAll: document.getElementById("keepa-sel-all"),
  keepaSelNone: document.getElementById("keepa-sel-none"),
  keepaSelFavs: document.getElementById("keepa-sel-favs"),
  chartWrap: document.getElementById("chart-wrap"),
  chartCanvas: document.getElementById("history-chart-canvas"),
  chartLegend: document.getElementById("chart-legend"),
  chartTooltip: document.getElementById("chart-tooltip"),
  // Offer List Filters (v5.0)
  offersSearchInput: document.getElementById("offers-search-input"),
  offersStoreSelect: document.getElementById("offers-store-select"),
  offersFavOnlyBtn: document.getElementById("offers-fav-only-btn"),
  offersArchivedBtn: document.getElementById("offers-archived-btn"),
  offersArchivedCount: document.getElementById("offers-archived-count"),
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

function chartPointPrice(meta, rawPrice) {
  if (rawPrice === null || rawPrice === undefined || Number.isNaN(Number(rawPrice))) return null;
  let val = Number(rawPrice);
  if (offerRegion(meta) === "EU") {
    const localVat = Number(meta.local_vat || (meta.country === "PT" ? 0.23 : 0.19));
    val = val * (1.21 / (1 + localVat));
  }
  if (state.includeShipping && meta.shipping !== null && meta.shipping !== undefined) {
    val += Number(meta.shipping);
  }
  return Math.round(val * 100) / 100;
}

function saveFavorites() {
  try {
    localStorage.setItem("radar_favorites", JSON.stringify([...state.favorites]));
  } catch {
    // ignore storage quota errors
  }
}

function toggleFavorite(offerId) {
  if (state.favorites.has(offerId)) {
    state.favorites.delete(offerId);
  } else {
    state.favorites.add(offerId);
  }
  saveFavorites();
  renderAll(false);
}

function seriesColorFor(id, index) {
  if (typeof index === "number" && index >= 0 && index < KEEPA_PALETTE.length) {
    return KEEPA_PALETTE[index];
  }
  let hash = 0;
  const s = String(id || "");
  for (let i = 0; i < s.length; i++) {
    hash = ((hash << 5) - hash + s.charCodeAt(i)) | 0;
  }
  return KEEPA_PALETTE[Math.abs(hash) % KEEPA_PALETTE.length];
}

function fmtDateFull(msOrIso) {
  const d = typeof msOrIso === "number" ? new Date(msOrIso) : new Date(msOrIso);
  if (Number.isNaN(d.getTime())) return String(msOrIso || "");
  return d.toLocaleString("es-ES", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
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
  const hidePsuTab = isEu || state.hidePsu;
  if (state.hidePsu && state.category === "psu") {
    state.category = "gpu";
    document.querySelectorAll(".cat-tab").forEach((t) => t.classList.toggle("active", t.dataset.category === "gpu"));
  }
  if (els.tabPsuBtn) els.tabPsuBtn.hidden = hidePsuTab;
  if (els.restorePsuPill) els.restorePsuPill.hidden = !state.hidePsu;
  if (els.categoryTabsNav) {
    els.categoryTabsNav.classList.toggle("two-tabs", hidePsuTab);
    els.categoryTabsNav.classList.toggle("three-tabs", !hidePsuTab);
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
    state.keepa.viewY = null;
    state.keepa.soloId = null;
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
      state.keepa.viewY = null;
      state.keepa.soloId = null;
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
  return (data.offers || []).filter((o) => {
    if (offerRegion(o) !== state.region) return false;
    if (state.region === "EU" && state.countryFilter !== "all" && o.country !== state.countryFilter) return false;
    if (o.category !== state.category) return false;
    if (state.groupFilter !== "all" && o.group_id !== state.groupFilter) return false;
    if (state.condFilter !== "all" && o.condition !== state.condFilter) return false;
    return true;
  });
}

function getFilteredArchivedOffers(data) {
  return (data.archived_offers || []).filter((o) => {
    if (offerRegion(o) !== state.region) return false;
    if (state.region === "EU" && state.countryFilter !== "all" && o.country !== state.countryFilter) return false;
    if (o.category !== state.category) return false;
    if (state.groupFilter !== "all" && o.group_id !== state.groupFilter) return false;
    if (state.condFilter !== "all" && o.condition !== state.condFilter) return false;
    return true;
  });
}

function matchesCardSearchFilters(o) {
  if (state.storeFilter !== "all" && o.store !== state.storeFilter) return false;
  if (state.favOnly && !state.favorites.has(o.id)) return false;
  if (state.searchQuery) {
    const q = state.searchQuery.toLowerCase();
    const grpName = groupById(o.group_id)?.short_name || "";
    const hay = `${o.title || ""} ${o.store || ""} ${grpName} ${o.country || ""}`.toLowerCase();
    if (!hay.includes(q)) return false;
  }
  return true;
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

function estimatePcFpsSpecs(offer) {
  const gainPct = perfGainFor(offer);
  if (gainPct === null) return null;
  const titleLow = String(offer.title || "").toLowerCase();
  const base1080 = 50; // MSI GTX 1660 Super 6GB avg AAA 1080p Ultra
  const base1440 = 31; // MSI GTX 1660 Super 6GB avg AAA 1440p High
  const mult = 1 + gainPct / 100;
  const fps1080 = Math.round(base1080 * (1 + (mult - 1) * 0.88));
  const fps1440 = Math.round(base1440 * mult);

  let vram = 12;
  if (/7900\s*xt/.test(titleLow)) vram = 20;
  else if (/16\s*gb|16384|16g\b|7800\s*xt|9060\s*xt|5060\s*ti/.test(titleLow) || (offer.group_id === "rx-9070-16g" && !/gre/.test(titleLow))) vram = 16;

  let gpuW = 200;
  if (/b580/.test(titleLow) || offer.group_id === "arc-b580-12g") gpuW = 190;
  else if (/9060\s*xt/.test(titleLow) || offer.group_id === "rx-9060-xt-16g") gpuW = 182;
  else if (/5060\s*ti/.test(titleLow) || offer.group_id === "rtx-5060-ti-16g") gpuW = 180;
  else if (/9070\s*xt/.test(titleLow)) gpuW = 304;
  else if (/7900\s*xt/.test(titleLow)) gpuW = 300;
  else if (/7800\s*xt/.test(titleLow)) gpuW = 263;
  else if (/9070/.test(titleLow)) gpuW = 220;
  else if (/5070/.test(titleLow)) gpuW = 250;
  else if (/4070\s*super/.test(titleLow)) gpuW = 220;
  else if (/4070/.test(titleLow)) gpuW = 200;

  const pcW = gpuW + 145; // Ryzen 7 5700X (~75W) + placa/RAM/NVMe/ventiladores (~70W)
  const loadPct = Math.round((pcW / 750) * 100);
  return { gainPct, base1080, base1440, fps1080, fps1440, vram, gpuW, pcW, loadPct };
}

function fmtRelativeTime(iso) {
  const t = Date.parse(iso || "");
  if (Number.isNaN(t)) return "";
  const diffMin = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (diffMin < 60) return `hace ${diffMin}m`;
  const diffH = Math.round(diffMin / 60);
  if (diffH < 24) return `hace ${diffH}h`;
  const diffD = Math.round(diffH / 24);
  if (diffD === 1) return "ayer";
  if (diffD < 7) return `hace ${diffD}d`;
  return fmtTime(iso).slice(0, 5);
}

function renderInsights(data) {
  if (!data || !els.insightsGrid || state.category === "trust") return;
  const isGpu = state.category === "gpu";
  const inStock = getFilteredOffers(data).filter((o) => o.price !== null && o.availability !== "out_of_stock");

  if (els.thermoGpuBody) els.thermoGpuBody.hidden = !isGpu;
  if (els.thermoPsuBody) els.thermoPsuBody.hidden = isGpu;

  if (isGpu) {
    if (els.thermoTitle) {
      els.thermoTitle.textContent =
        state.region === "EU"
          ? "🎯 Termómetro Europa (En Madrid) y Presupuesto"
          : "🎯 Termómetro España y Distancia a tu Presupuesto";
    }
    // Average inflation over official MSRP across available tiers
    const ratios = [];
    const groups = (data.groups || []).filter((g) => g.category === "gpu" && g.msrp_ref > 0);
    for (const g of groups) {
      const grpItems = inStock.filter((o) => o.group_id === g.id);
      if (!grpItems.length) continue;
      const cheapest = Math.min(...grpItems.map((o) => effectivePrice(o)));
      ratios.push(((cheapest - g.msrp_ref) / g.msrp_ref) * 100);
    }
    const avgOverPct = ratios.length ? Math.round(ratios.reduce((a, b) => a + b, 0) / ratios.length) : null;

    const cheapestOverall = inStock.length ? inStock.reduce((best, o) => (effectivePrice(o) < effectivePrice(best) ? o : best), inStock[0]) : null;
    const minPrice = cheapestOverall ? effectivePrice(cheapestOverall) : null;
    const ideal = data.pc_profile?.ideal_budget_eur || 350;
    const maxB = data.pc_profile?.max_budget_eur || 400;

    if (els.thermoBadge && els.thermoMsrpText) {
      if (minPrice !== null && minPrice <= maxB) {
        els.thermoBadge.textContent = "🟢 ZONA DE COMPRA";
        els.thermoBadge.className = "badge badge-best";
        els.thermoMsrpText.textContent = `¡Hay stock dentro de tu presupuesto ≤ ${maxB} €!`;
      } else if (avgOverPct !== null && avgOverPct <= 25) {
        els.thermoBadge.textContent = `🟡 +${avgOverPct}% vs PVP`;
        els.thermoBadge.className = "badge badge-fav";
        els.thermoMsrpText.textContent = `Mercado templado (+${avgOverPct}% sobre PVP de referencia) · Vigilar bajadas`;
      } else if (avgOverPct !== null) {
        els.thermoBadge.textContent = `🔴 INFLADO (+${avgOverPct}% vs PVP)`;
        els.thermoBadge.className = "badge badge-archived";
        els.thermoMsrpText.textContent = `Sobreprecio medio de +${avgOverPct}% frente al PVP normal · Recomendación: ESPERAR`;
      } else {
        els.thermoBadge.textContent = "Sin stock";
        els.thermoBadge.className = "badge badge-neutral";
        els.thermoMsrpText.textContent = "No hay GPUs con stock en este filtro";
      }
    }

    if (els.thermoBudgetText && els.thermoBarFill) {
      if (minPrice === null) {
        els.thermoBudgetText.textContent = "Sin ofertas con stock para calcular distancia al presupuesto.";
        els.thermoBarFill.style.width = "0%";
      } else if (minPrice <= ideal) {
        els.thermoBudgetText.innerHTML = `🎯 <strong>¡Objetivo ideal alcanzado!</strong> ${cheapestOverall.store} a <strong>${fmtEur(minPrice)}</strong> (≤ ${ideal} €).`;
        els.thermoBarFill.style.width = "100%";
      } else if (minPrice <= maxB) {
        const toIdeal = Math.round(minPrice - ideal);
        const pct = Math.min(99, Math.round(87.5 + ((maxB - minPrice) / Math.max(1, maxB - ideal)) * 12.5));
        els.thermoBudgetText.innerHTML = `⚡ <strong>¡Dentro de tu techo de ${maxB} €!</strong> Mejor hoy: <strong>${fmtEur(minPrice)}</strong> (${cheapestOverall.store}) — a solo ${toIdeal} € de los ${ideal} € ideales.`;
        els.thermoBarFill.style.width = `${pct}%`;
      } else {
        const toMax = Math.round(minPrice - maxB);
        const toIdeal = Math.round(minPrice - ideal);
        const pct = Math.max(12, Math.min(86, Math.round((maxB / minPrice) * 87.5)));
        els.thermoBudgetText.innerHTML = `⏳ Mejor hoy: <strong>${fmtEur(minPrice)}</strong> (${cheapestOverall.store}) · Faltan <strong>-${toMax} €</strong> para tu techo de ${maxB} € (<strong>-${toIdeal} €</strong> para ${ideal} €).`;
        els.thermoBarFill.style.width = `${pct}%`;
      }
    }
  } else {
    if (els.thermoTitle) els.thermoTitle.textContent = "👑 Especial Reyes Magos · Fuentes 750W ATX 3.1";
    const bestPsu = inStock.length ? inStock.reduce((b, o) => (effectivePrice(o) < effectivePrice(b) ? o : b), inStock[0]) : null;
    if (els.thermoBadge) {
      els.thermoBadge.textContent = bestPsu ? `Desde ${fmtEur(effectivePrice(bestPsu))}` : "Reyes";
      els.thermoBadge.className = "badge badge-best";
    }
    if (els.thermoMsrpText) {
      els.thermoMsrpText.textContent = bestPsu
        ? `Mejor opción hoy: ${bestPsu.store} — ${bestPsu.title}`
        : "Vigilando 5 gamas 750W Gold ATX 3.1";
    }
    if (els.thermoPsuNote) {
      els.thermoPsuNote.textContent =
        "Incluye la nueva Corsair CX750 ATX 3.1 Cybenetics Gold (~69,90 €). Cuando ya tengáis comprada la fuente de Reyes, ocúltala en 1 clic:";
    }
  }

  renderMovers(data);
}

function renderMovers(data) {
  if (!els.moversList || !data) return;
  const histMap = data.history || {};
  const pool = [...getFilteredOffers(data), ...getFilteredArchivedOffers(data)];
  const moves = [];

  for (const o of pool) {
    const pts = parsePointsForOffer(o, histMap[o.id]);
    if (pts.length < 2) continue;
    let prevP = null;
    for (const pt of pts) {
      if (pt.price === null) continue;
      if (prevP !== null && Math.abs(pt.price - prevP) >= 0.5) {
        moves.push({
          offer: o,
          t: pt.t,
          iso: pt.checked_at,
          from: prevP,
          to: pt.price,
          diff: Math.round((pt.price - prevP) * 100) / 100,
        });
      }
      prevP = pt.price;
    }
  }

  moves.sort((a, b) => b.t - a.t);
  const filteredMoves = state.moversOnlyDrops ? moves.filter((m) => m.diff < 0) : moves;
  const topMoves = filteredMoves.slice(0, 12);

  els.moversList.innerHTML = "";
  if (!topMoves.length) {
    els.moversList.innerHTML = `<p class="panel-sub">${state.moversOnlyDrops ? "Sin bajadas ≥ 0,50 € registradas aún en este filtro." : "Sin cambios de precio ≥ 0,50 € en este filtro todavía — precios estables."}</p>`;
    return;
  }

  topMoves.forEach((m) => {
    const isDrop = m.diff < 0;
    const row = document.createElement("div");
    row.className = "mover-row";
    const flag = offerRegion(m.offer) === "EU" ? (m.offer.country === "DE" ? "🇩🇪 " : "🇵🇹 ") : "";
    row.innerHTML = `
      <div class="mover-left">
        <span class="mover-delta ${isDrop ? "down" : "up"}">${isDrop ? "📉 " : "📈 + "}${fmtEur(m.diff)}</span>
        <span class="mover-title">${flag}<strong>${m.offer.store}</strong> · ${m.offer.title}</span>
      </div>
      <span class="mover-right">${fmtEur(m.from)} → ${fmtEur(m.to)} · ${fmtRelativeTime(m.iso)}</span>
    `;
    row.addEventListener("click", () => focusOfferInKeepa(m.offer));
    els.moversList.appendChild(row);
  });
}

async function setHidePsu(flag) {
  state.hidePsu = Boolean(flag);
  try {
    localStorage.setItem("radar_hide_psu", String(state.hidePsu));
  } catch {
    // ignore storage errors
  }
  if (!state.isCloudStatic) {
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hide_psu: state.hidePsu }),
      });
      if (res.ok) {
        state.data = await res.json();
      }
    } catch {
      // keep localStorage toggle even if local request fails
    }
  }
  renderAll(false);
  showToast(
    state.hidePsu
      ? "👑 Fuentes 750W ocultadas y silenciadas (puedes volver a mostrarlas arriba cuando quieras)"
      : "👑 Pestaña de Fuentes 750W reactivada"
  );
}

function renderOffersTable(allCardsToRender, rankMap, isGpu) {
  const isEu = state.region === "EU";
  const wrap = document.createElement("div");
  wrap.className = "offers-table-wrap";
  const tbl = document.createElement("table");
  tbl.className = "offers-table";
  tbl.innerHTML = `
    <thead>
      <tr>
        <th>#</th>
        <th>Tienda</th>
        <th>Modelo</th>
        <th>${isGpu ? "🎮 Tu PC (1080p / 1440p)" : "Gama"}</th>
        ${isGpu ? "<th>💎 C/P</th>" : ""}
        <th>📊 Mín. Keepa</th>
        ${isEu && isGpu ? "<th>🔥 vs ES</th>" : ""}
        <th>💶 Precio</th>
        <th>Acciones</th>
      </tr>
    </thead>
    <tbody></tbody>
  `;
  const tbody = tbl.querySelector("tbody");
  allCardsToRender.forEach((offer) => {
    const isArchived = Boolean(offer.archived);
    const isFav = state.favorites.has(offer.id);
    const trueRank = rankMap.get(offer.id);
    const total = effectivePrice(offer);
    const grp = groupById(offer.group_id);
    const fps = isGpu ? estimatePcFpsSpecs(offer) : null;
    const minAdj = offer.min_price !== null && offer.min_price !== undefined ? chartPointPrice(offer, offer.min_price) : null;
    const cpf = isGpu ? costPerFrame(offer) : Infinity;

    let vsEsCell = "";
    if (isEu && isGpu) {
      const esRef = bestSpainPriceForGroup(offer.group_id);
      if (esRef !== null && total !== null && !isArchived) {
        const saved = Math.round((esRef - total) * 100) / 100;
        vsEsCell = saved > 0
          ? `<td class="tbl-mono" style="color:${saved >= 35 ? "#86efac" : "#fde68a"}">-${fmtEur(saved)}</td>`
          : `<td class="tbl-mono" style="color:#94a3b8">+${fmtEur(Math.abs(saved))}</td>`;
      } else {
        vsEsCell = `<td class="tbl-mono">—</td>`;
      }
    }

    const flag = offerRegion(offer) === "EU" ? (offer.country === "DE" ? "🇩🇪 " : "🇵🇹 ") : "";
    const tr = document.createElement("tr");
    tr.className = `${isFav ? "is-fav" : ""}${isArchived ? " is-archived" : ""}`;
    tr.innerHTML = `
      <td class="tbl-mono">${isFav ? "⭐" : ""}${trueRank ? `#${trueRank}` : "⛔"}</td>
      <td><strong>${flag}${offer.store}</strong>${offer.condition === "Reacondicionada" ? " <span class='badge badge-reacond'>REAC</span>" : ""}</td>
      <td class="tbl-model">${offer.title}${offer.is_historical_low && !isArchived ? " <span class='hist-low-pill'>📉 Mín</span>" : ""}${isArchived ? ` <span class='badge badge-archived'>⛔ ${fmtTime(offer.discontinued_at || offer.checked_at)}</span>` : ""}</td>
      <td class="tbl-mono">${fps ? `~${fps.fps1080} / ~${fps.fps1440} FPS` : (grp?.short_name || "—")}</td>
      ${isGpu ? `<td class="tbl-mono">${Number.isFinite(cpf) ? `${cpf.toFixed(2).replace(".", ",")} €/%` : "—"}</td>` : ""}
      <td class="tbl-mono">${minAdj !== null ? fmtEur(minAdj) : "—"}</td>
      ${vsEsCell}
      <td class="tbl-price">${fmtEur(total)}</td>
      <td>
        <div class="card-action-btns">
          <button class="btn-icon-action${isFav ? " is-fav-active" : ""}" data-fav-id="${offer.id}" type="button" title="Favorita">⭐</button>
          <button class="btn-icon-action" data-chart-id="${offer.id}" type="button" title="Aislar en Keepa">📈</button>
          <a class="btn-store" style="padding:5px 9px;font-size:0.76rem" href="${offer.url}" target="_blank" rel="noopener noreferrer">↗</a>
        </div>
      </td>
    `;
    tr.querySelector("[data-fav-id]")?.addEventListener("click", () => toggleFavorite(offer.id));
    tr.querySelector("[data-chart-id]")?.addEventListener("click", () => focusOfferInKeepa(offer));
    tbody.appendChild(tr);
  });
  wrap.appendChild(tbl);
  els.offersList.appendChild(wrap);
}

function renderOffers(data) {
  if (state.category === "trust") return;
  const baseFiltered = getFilteredOffers(data);
  const archivedFiltered = getFilteredArchivedOffers(data);

  // Update Store filter dropdown dynamically for the active region/category
  if (els.offersStoreSelect) {
    const storesSet = new Set();
    baseFiltered.forEach((o) => { if (o.store) storesSet.add(o.store); });
    archivedFiltered.forEach((o) => { if (o.store) storesSet.add(o.store); });
    const sortedStores = [...storesSet].sort((a, b) => a.localeCompare(b, "es"));
    const curVal = state.storeFilter;
    els.offersStoreSelect.innerHTML = `<option value="all">🏪 Todas las tiendas (${sortedStores.length})</option>`;
    sortedStores.forEach((st) => {
      const opt = document.createElement("option");
      opt.value = st;
      opt.textContent = st;
      els.offersStoreSelect.appendChild(opt);
    });
    if (curVal !== "all" && storesSet.has(curVal)) {
      els.offersStoreSelect.value = curVal;
    } else {
      state.storeFilter = "all";
      els.offersStoreSelect.value = "all";
    }
  }
  if (els.offersArchivedCount) els.offersArchivedCount.textContent = String(archivedFiltered.length);
  if (els.offersFavOnlyBtn) els.offersFavOnlyBtn.classList.toggle("active", state.favOnly);
  if (els.offersArchivedBtn) els.offersArchivedBtn.classList.toggle("active", state.showArchivedCards);

  const rankedActive = baseFiltered
    .filter((o) => o.price !== null)
    .sort((a, b) => {
      const aOos = a.availability === "out_of_stock" ? 1 : 0;
      const bOos = b.availability === "out_of_stock" ? 1 : 0;
      if (aOos !== bOos) return aOos - bOos;
      return compareForCategory(a, b);
    });

  // Preserve true rank (#1, #2, ...) before pinning Favorites to the top
  const rankMap = new Map();
  rankedActive.forEach((o, i) => rankMap.set(o.id, i + 1));

  // Puntuación 0-100 relativa a la mejor calidad/precio dinámica en stock del listado actual
  const isGpu = state.category === "gpu";
  const bestSmartScore = isGpu
    ? Math.min(...rankedActive.filter((o) => o.availability !== "out_of_stock").map(smartValueScore), Infinity)
    : Infinity;

  let priced = rankedActive.filter(matchesCardSearchFilters);
  // Pin ⭐ Favoritas to the top of in-stock cards
  priced.sort((a, b) => {
    const aOos = a.availability === "out_of_stock" ? 1 : 0;
    const bOos = b.availability === "out_of_stock" ? 1 : 0;
    if (aOos !== bOos) return aOos - bOos;
    const aFav = state.favorites.has(a.id) ? 0 : 1;
    const bFav = state.favorites.has(b.id) ? 0 : 1;
    if (aFav !== bFav) return aFav - bFav;
    return (rankMap.get(a.id) || 999) - (rankMap.get(b.id) || 999);
  });

  const archivedCards = state.showArchivedCards
    ? archivedFiltered.filter((o) => o.price !== null && matchesCardSearchFilters(o))
    : [];

  const allCardsToRender = [...priced, ...archivedCards];
  const blockedOrPortals = baseFiltered.filter((o) => o.status !== "ok" && o.price === null);

  els.offersCount.textContent = archivedCards.length
    ? `${priced.length} activas · ${archivedCards.length} retiradas`
    : `${priced.length} ofertas`;
  els.offersList.innerHTML = "";

  if (!allCardsToRender.length) {
    els.offersList.innerHTML = `<p class="panel-sub">No hay ofertas que coincidan con este filtro ahora mismo.</p>`;
  } else if (state.viewMode === "table") {
    renderOffersTable(allCardsToRender, rankMap, isGpu);
  } else {
  allCardsToRender.forEach((offer) => {
    const isArchived = Boolean(offer.archived);
    const isOos = isArchived || offer.availability === "out_of_stock";
    const trueRank = rankMap.get(offer.id) || null;
    const isWinner = !isArchived && !isOos && trueRank === 1;
    const isFav = state.favorites.has(offer.id);

    const total = effectivePrice(offer);
    const grp = groupById(offer.group_id);
    const lvl = isArchived ? "none" : getOfferAlertLevel(offer);
    const targets = data.alerts?.[offer.group_id];

    const card = document.createElement("article");
    card.className = `offer-card${isWinner ? " is-winner" : ""}${isOos ? " is-oos" : ""}${isArchived ? " is-archived" : ""}${isFav ? " is-fav" : ""}${lvl === "steal" ? " is-steal" : ""}`;
    card.style.setProperty("--accent", offer.accent || "#38bdf8");

    const condBadge =
      offer.condition === "Reacondicionada"
        ? `<span class="badge badge-reacond">REACONDICIONADA</span>`
        : `<span class="badge badge-box">NUEVA</span>`;

    const stockBadge = isArchived
      ? `<span class="badge badge-archived">⛔ RETIRADA · ${fmtTime(offer.discontinued_at || offer.checked_at)}</span>`
      : isOos
        ? `<span class="stock-pill oos">Agotado · Vigilando stock</span>`
        : offer.source === "cached_local"
          ? `<span class="stock-pill manual" title="${offer.reason || "Último dato sincronizado desde tu PC"}">💾 Caché local</span>`
          : offer.source === "manual"
            ? `<span class="stock-pill manual">Precio fijado</span>`
            : `<span class="stock-pill">En stock</span>`;

    const favBadge = isFav ? `<span class="badge badge-fav">⭐ FIJADA</span>` : "";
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

    const histLowBadge =
      !isArchived && offer.is_historical_low
        ? `<span class="hist-low-pill" title="Precio más bajo registrado en el historial de esta oferta">📉 Mínimo histórico hoy</span>`
        : "";

    let valueHtml = "";
    let budgetHtml = "";
    if (isGpu && !isArchived) {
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

    let keepaStatsHtml = "";
    if (offer.min_price !== null && offer.min_price !== undefined) {
      const minAdj = chartPointPrice(offer, offer.min_price);
      const maxAdj = offer.max_price !== null && offer.max_price !== undefined ? chartPointPrice(offer, offer.max_price) : null;
      const avgAdj = offer.avg_price_30d !== null && offer.avg_price_30d !== undefined ? chartPointPrice(offer, offer.avg_price_30d) : null;
      const parts = [`📊 Mín. ${fmtEur(minAdj)}`];
      if (avgAdj !== null) parts.push(`Media 30d ${fmtEur(avgAdj)}`);
      if (maxAdj !== null && maxAdj !== minAdj) parts.push(`Máx. ${fmtEur(maxAdj)}`);
      keepaStatsHtml = `<span>${parts.join(" · ")}</span>`;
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
    if (!isArchived && offer.delta !== null && offer.delta !== undefined && offer.delta !== 0) {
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
    if (isEuCard && isGpu && !isArchived && total !== null) {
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

    let priceSubText = isArchived
      ? "Último precio visto"
      : state.includeShipping && offer.shipping
        ? `Base ${fmtEur(offer.price)}`
        : "IVA incl.";
    if (isEuCard && offer.price !== null) {
      const vatPct = Math.round((offer.local_vat || 0.19) * 100);
      const vatAdj = vatBasePrice(offer);
      const vatDiff = Math.round(((vatAdj ?? offer.price) - offer.price) * 100) / 100;
      const vatSign = vatDiff >= 0 ? "+" : "-";
      const shipLbl = offer.requires_forwarder ? "reenviador" : "envío";
      shipText = `Web ${fmtEur(offer.price)} (IVA ${vatPct}%) · ${vatSign}${fmtEur(Math.abs(vatDiff))} ajuste IVA 21% · +${fmtEur(offer.shipping || 0)} ${shipLbl}`;
      priceSubText = isArchived
        ? "Último precio en Madrid"
        : state.includeShipping
          ? "Total en Madrid (IVA 21% + envío)"
          : `IVA 21% (${fmtEur(offer.price)} en web)`;
    }

    const targetHint =
      !isArchived && targets
        ? `Objetivos: 👀 ≤${Math.round(targets.good_below)}€ · 🚨 ≤${Math.round(targets.steal_below)}€`
        : "";

    const delBtnHtml =
      offer.custom && !state.isCloudStatic && !isArchived
        ? `<button class="btn-del-mini" data-del-id="${offer.id}" title="Eliminar este enlace">🗑️</button>`
        : "";

    const rankText = trueRank ? `#${trueRank}` : "⛔";

    const fpsSpecs = isGpu ? estimatePcFpsSpecs(offer) : null;
    const isFpsOpen = state.expandedFpsIds.has(offer.id);
    const fpsPillHtml = fpsSpecs
      ? `<button class="fps-pill-btn${isFpsOpen ? " active" : ""}" data-fps-id="${offer.id}" type="button" title="Ver comparativa visual de FPS estimados en tu Ryzen 7 5700X frente a tu GTX 1660 Super 6GB">🎮 ~${fpsSpecs.fps1080} FPS 1080p · ~${fpsSpecs.fps1440} FPS 1440p ${isFpsOpen ? "▴" : "▾"}</button>`
      : "";
    const fpsDrawerHtml =
      fpsSpecs && isFpsOpen
        ? `
        <div class="fps-drawer">
          <div class="fps-drawer-head">
            <span>🎮 Salto estimado en tu PC (Ryzen 7 5700X · AAA promedio)</span>
            <span>VRAM: 6 GB → <strong>${fpsSpecs.vram} GB</strong></span>
          </div>
          <div class="fps-bar-grid">
            <div class="fps-metric-box">
              <div class="fps-metric-lbl"><span>1080p Ultra (GTX 1660S: ~${fpsSpecs.base1080} FPS)</span><strong>~${fpsSpecs.fps1080} FPS</strong></div>
              <div class="fps-track"><div class="fps-fill-old" style="width:${Math.min(100, Math.round((fpsSpecs.base1080 / 160) * 100))}%"></div></div>
              <div class="fps-track"><div class="fps-fill-new" style="width:${Math.min(100, Math.round((fpsSpecs.fps1080 / 160) * 100))}%"></div></div>
            </div>
            <div class="fps-metric-box">
              <div class="fps-metric-lbl"><span>1440p Alto (GTX 1660S: ~${fpsSpecs.base1440} FPS)</span><strong>~${fpsSpecs.fps1440} FPS</strong></div>
              <div class="fps-track"><div class="fps-fill-old" style="width:${Math.min(100, Math.round((fpsSpecs.base1440 / 120) * 100))}%"></div></div>
              <div class="fps-track"><div class="fps-fill-new" style="width:${Math.min(100, Math.round((fpsSpecs.fps1440 / 120) * 100))}%"></div></div>
            </div>
          </div>
          <div class="fps-psu-foot">
            <span>⚡ GPU típica: ~${fpsSpecs.gpuW} W</span>
            <span>🔌 Consumo PC completo: ~${fpsSpecs.pcW} W (<strong>${fpsSpecs.loadPct}%</strong> de una fuente 750W ATX 3.1 — margen sobrado)</span>
          </div>
        </div>`
        : "";

    card.innerHTML = `
      <div>
        <div class="offer-title-row">
          <span class="rank-num">${rankText}</span>
          ${favBadge}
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
        <div class="offer-product-name">${offer.title} ${perfBadge} ${fpsPillHtml} ${valueHtml} ${histLowBadge} ${savingsHtml}</div>
        <div class="offer-meta">
          <span>${shipText}</span>
          ${keepaStatsHtml}
          ${budgetHtml}
          ${dimsText}
          ${targetHint ? `<span>${targetHint}</span>` : ""}
          ${deltaHtml}
          <span>${isArchived ? `Dejó de venderse: ${fmtDateFull(offer.discontinued_at || offer.checked_at)}` : `Rev. ${fmtTime(offer.checked_at)}`}</span>
        </div>
        ${fpsDrawerHtml}
      </div>
      <div class="offer-right">
        <div class="price-stack">
          <div class="price-main">${fmtEur(total)}</div>
          <div class="price-sub">${priceSubText}</div>
        </div>
        <div class="card-action-btns">
          <button class="btn-icon-action${isFav ? " is-fav-active" : ""}" data-fav-id="${offer.id}" type="button" title="${isFav ? "Quitar de Favoritas" : "Fijar arriba y en la gráfica (Favorita)"}">⭐</button>
          <button class="btn-icon-action" data-chart-id="${offer.id}" type="button" title="Aislar esta gráfica en el historial Keepa">📈</button>
          <a class="btn-store" href="${offer.url}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
          ${delBtnHtml}
        </div>
      </div>
    `;

    const fpsBtn = card.querySelector("[data-fps-id]");
    if (fpsBtn) {
      fpsBtn.addEventListener("click", () => {
        if (state.expandedFpsIds.has(offer.id)) state.expandedFpsIds.delete(offer.id);
        else state.expandedFpsIds.add(offer.id);
        renderOffers(data);
      });
    }
    const favBtn = card.querySelector("[data-fav-id]");
    if (favBtn) {
      favBtn.addEventListener("click", () => toggleFavorite(offer.id));
    }
    const chartBtn = card.querySelector("[data-chart-id]");
    if (chartBtn) {
      chartBtn.addEventListener("click", () => focusOfferInKeepa(offer));
    }
    const delBtn = card.querySelector("[data-del-id]");
    if (delBtn) {
      delBtn.addEventListener("click", () => handleDeleteEntry(offer.id));
    }

    els.offersList.appendChild(card);
  });
  }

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

// === KEEPA INTERACTIVE CANVAS 2D ENGINE (v5.0) ===
function focusOfferInKeepa(offer) {
  state.keepa.mode = "offers";
  state.keepa.soloId = offer.id;
  state.keepa.collapsed = false;
  if (offer.archived) state.keepa.showArchived = true;
  state.keepa.viewX = null;
  state.keepa.viewY = null;
  document.querySelectorAll(".kmode-btn").forEach((b) => b.classList.toggle("active", b.dataset.kmode === "offers"));
  if (els.keepaBody) els.keepaBody.hidden = false;
  if (els.keepaCollapseBtn) els.keepaCollapseBtn.textContent = "▼";
  renderChart(state.data);
  if (els.keepaPanel) {
    els.keepaPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  }
  showToast(`📈 Mostrando solo: ${offer.store} — ${offer.title.slice(0, 34)}`);
}

function parsePointsForOffer(meta, rawPts) {
  const pts = [];
  for (const p of rawPts || []) {
    if (!p || !p.checked_at) continue;
    const t = Date.parse(p.checked_at);
    if (Number.isNaN(t)) continue;
    const price = p.price !== null && p.price !== undefined ? chartPointPrice(meta, p.price) : null;
    pts.push({
      t,
      price,
      avail: p.avail || p.availability || "in_stock",
      source: p.source || "live",
      checked_at: p.checked_at,
    });
  }
  pts.sort((a, b) => a.t - b.t);
  return pts;
}

function buildEnvelopeSeries(id, label, color, offerList, historyMap) {
  const perOffer = [];
  const allTimes = new Set();
  for (const o of offerList) {
    const pts = parsePointsForOffer(o, historyMap[o.id]);
    if (!pts.length) continue;
    perOffer.push({ meta: o, pts });
    pts.forEach((p) => allTimes.add(p.t));
  }
  if (!perOffer.length) return null;
  const sortedT = [...allTimes].sort((a, b) => a - b);
  const envPts = [];
  let prevP = null;
  for (const t of sortedT) {
    let bestP = null;
    for (const item of perOffer) {
      // Find latest point <= t
      let last = null;
      for (let i = item.pts.length - 1; i >= 0; i--) {
        if (item.pts[i].t <= t) {
          last = item.pts[i];
          break;
        }
      }
      if (!last || last.price === null || last.avail === "out_of_stock" || last.avail === "discontinued") continue;
      if (bestP === null || last.price < bestP) bestP = last.price;
    }
    if (bestP !== null && (prevP === null || Math.abs(bestP - prevP) >= 0.01 || t === sortedT[sortedT.length - 1])) {
      envPts.push({ t, price: bestP, avail: "in_stock", checked_at: new Date(t).toISOString() });
      prevP = bestP;
    }
  }
  if (!envPts.length) return null;
  const prices = envPts.map((p) => p.price);
  const latest = envPts[envPts.length - 1].price;
  return {
    id,
    label,
    shortLabel: label,
    store: label,
    color,
    archived: false,
    discontinuedAtMs: null,
    discontinuedAtIso: "",
    latestPrice: latest,
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    avgPrice30d: Math.round((prices.reduce((a, b) => a + b, 0) / prices.length) * 100) / 100,
    pts: envPts,
  };
}

function buildKeepaSeries(data) {
  const historyMap = data.history || {};
  const mode = state.keepa.mode;

  if (mode === "groups") {
    const groups = (data.groups || []).filter((g) => g.category === state.category);
    const activeBase = getFilteredOffers(data).filter((o) => o.price !== null);
    const res = [];
    groups.forEach((g, idx) => {
      const grpOffers = activeBase.filter((o) => o.group_id === g.id);
      const env = buildEnvelopeSeries(`grp:${g.id}`, g.short_name, seriesColorFor(g.id, idx), grpOffers, historyMap);
      if (env) res.push(env);
    });
    return res;
  }

  if (mode === "es_eu") {
    const allCat = (data.offers || []).filter(
      (o) =>
        o.category === state.category &&
        o.price !== null &&
        (state.groupFilter === "all" || o.group_id === state.groupFilter) &&
        (state.condFilter === "all" || o.condition === state.condFilter)
    );
    const esOffers = allCat.filter((o) => offerRegion(o) === "ES");
    const euOffers = allCat.filter((o) => offerRegion(o) === "EU");
    const grpTitle = state.groupFilter !== "all" ? ` (${groupById(state.groupFilter)?.short_name || ""})` : "";
    const res = [];
    const esEnv = buildEnvelopeSeries("cmp:ES", `🇪🇸 Mejor en España${grpTitle}`, "#22c55e", esOffers, historyMap);
    const euEnv = buildEnvelopeSeries("cmp:EU", `🌍 Mejor en Europa (Madrid)${grpTitle}`, "#38bdf8", euOffers, historyMap);
    if (esEnv) res.push(esEnv);
    if (euEnv) res.push(euEnv);
    return res;
  }

  // Default "offers" mode: ALL matching active offers + archived offers when toggled or soloed
  const activeOffers = getFilteredOffers(data)
    .filter((o) => o.price !== null)
    .sort((a, b) => {
      const aOos = a.availability === "out_of_stock" ? 1 : 0;
      const bOos = b.availability === "out_of_stock" ? 1 : 0;
      if (aOos !== bOos) return aOos - bOos;
      return compareForCategory(a, b);
    });

  const archivedOffers = getFilteredArchivedOffers(data).filter((o) => o.price !== null);
  const includeArch = state.keepa.showArchived || archivedOffers.some((a) => a.id === state.keepa.soloId);

  const combined = includeArch ? [...activeOffers, ...archivedOffers] : activeOffers;
  const series = [];
  combined.forEach((o, idx) => {
    let pts = parsePointsForOffer(o, historyMap[o.id]);
    if (!pts.length && o.price !== null && o.checked_at) {
      const t = Date.parse(o.checked_at);
      if (!Number.isNaN(t)) {
        pts = [{ t, price: effectivePrice(o), avail: o.availability || "in_stock", checked_at: o.checked_at }];
      }
    }
    if (!pts.length) return;
    const numericPrices = pts.filter((p) => p.price !== null).map((p) => p.price);
    const flagPrefix = offerRegion(o) === "EU" ? (o.country === "DE" ? "🇩🇪 " : "🇵🇹 ") : "";
    const discIso = o.archived ? o.discontinued_at || o.checked_at || "" : "";
    const discMs = discIso ? Date.parse(discIso) : null;
    series.push({
      id: o.id,
      label: `${flagPrefix}${o.store} · ${o.title}`,
      shortLabel: `${flagPrefix}${o.store} · ${o.title.slice(0, 26)}${o.title.length > 26 ? "…" : ""}`,
      store: o.store,
      title: o.title,
      groupId: o.group_id,
      color: seriesColorFor(o.id, idx),
      archived: Boolean(o.archived),
      discontinuedAtMs: discMs && !Number.isNaN(discMs) ? discMs : null,
      discontinuedAtIso: discIso,
      latestPrice: effectivePrice(o),
      minPrice: numericPrices.length ? Math.min(...numericPrices) : effectivePrice(o),
      maxPrice: numericPrices.length ? Math.max(...numericPrices) : effectivePrice(o),
      avgPrice30d:
        o.avg_price_30d !== null && o.avg_price_30d !== undefined
          ? chartPointPrice(o, o.avg_price_30d)
          : numericPrices.length
            ? Math.round((numericPrices.reduce((a, b) => a + b, 0) / numericPrices.length) * 100) / 100
            : null,
      pts,
    });
  });
  return series;
}

function isSeriesEnabled(s, idx) {
  const k = state.keepa;
  if (k.soloId) return s.id === k.soloId;
  if (k.mode !== "offers") {
    if (k.selectPreset === "custom") return k.enabledIds.has(s.id);
    if (k.selectPreset === "none") return false;
    return true;
  }
  if (k.selectPreset === "all") return true;
  if (k.selectPreset === "none") return false;
  if (k.selectPreset === "favs") return state.favorites.has(s.id);
  if (k.selectPreset === "custom") return k.enabledIds.has(s.id);
  // Default "top5": top 5 active + ALL favorites + archived if user explicitly toggled 👻 Retiradas
  if (state.favorites.has(s.id)) return true;
  if (s.archived && k.showArchived) return true;
  return !s.archived && idx < 5;
}

function stepValueAtTime(series, tMs) {
  const pts = series.pts;
  if (!pts.length) return null;
  if (tMs < pts[0].t) return null;
  if (series.archived && series.discontinuedAtMs && tMs > series.discontinuedAtMs) {
    const lastValid = [...pts].reverse().find((p) => p.price !== null);
    return {
      price: lastValid ? lastValid.price : series.latestPrice,
      avail: "discontinued",
      afterDiscontinued: true,
      atT: series.discontinuedAtMs,
    };
  }
  let chosen = pts[0];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].t <= tMs) {
      chosen = pts[i];
    } else {
      break;
    }
  }
  if (chosen.price === null) {
    const fallback = [...pts].reverse().find((p) => p.t <= tMs && p.price !== null);
    return {
      price: fallback ? fallback.price : null,
      avail: chosen.avail || "out_of_stock",
      afterDiscontinued: chosen.avail === "discontinued",
      atT: chosen.t,
    };
  }
  return {
    price: chosen.price,
    avail: chosen.avail || "in_stock",
    afterDiscontinued: chosen.avail === "discontinued",
    atT: chosen.t,
  };
}

function getKeepaGuides() {
  if (!state.data || state.keepa.guideMode === "off") return [];
  const guides = [];
  if (state.category === "gpu") {
    const ideal = state.data.pc_profile?.ideal_budget_eur || 350;
    const maxB = state.data.pc_profile?.max_budget_eur || 400;
    guides.push({ price: ideal, label: `🎯 Objetivo ideal ${ideal}€`, color: "#22c55e" });
    guides.push({ price: maxB, label: `⚡ Techo máx. ${maxB}€`, color: "#f59e0b" });
    if (state.groupFilter !== "all" && state.data.alerts?.[state.groupFilter]) {
      const a = state.data.alerts[state.groupFilter];
      if (a.steal_below && a.steal_below !== ideal && a.steal_below !== maxB) {
        guides.push({ price: a.steal_below, label: `🚨 Chollo ≤${Math.round(a.steal_below)}€`, color: "#ef4444" });
      }
    }
  } else if (state.category === "psu") {
    const al = state.data.alerts || {};
    if (state.groupFilter !== "all" && al[state.groupFilter]) {
      guides.push({ price: al[state.groupFilter].good_below, label: `👀 Buen precio ≤${Math.round(al[state.groupFilter].good_below)}€`, color: "#38bdf8" });
      guides.push({ price: al[state.groupFilter].steal_below, label: `🚨 Chollo ≤${Math.round(al[state.groupFilter].steal_below)}€`, color: "#ef4444" });
    } else {
      guides.push({ price: 95, label: "👀 Buen precio ~95€", color: "#38bdf8" });
      guides.push({ price: 75, label: "🚨 Chollo ≤75€", color: "#ef4444" });
    }
  }
  return guides;
}

function getRangeWindowMs(enabledSeries) {
  const now = Date.now();
  let earliest = now - 24 * 3600 * 1000;
  let found = false;
  for (const s of enabledSeries) {
    if (s.pts.length) {
      if (!found || s.pts[0].t < earliest) {
        earliest = s.pts[0].t;
        found = true;
      }
    }
  }
  const rangeMap = {
    "24h": 1 * 86400000,
    "3d": 3 * 86400000,
    "7d": 7 * 86400000,
    "1M": 30 * 86400000,
    "3M": 90 * 86400000,
    "6M": 180 * 86400000,
    "1A": 365 * 86400000,
  };
  const r = state.keepa.range;
  if (r === "all") {
    const span = Math.max(3600 * 1000, now - earliest);
    return [earliest - span * 0.02, now + span * 0.015];
  }
  const dur = rangeMap[r] || 7 * 86400000;
  return [now - dur, now + dur * 0.015];
}

function fmtAxisDate(ms, spanMs) {
  const d = new Date(ms);
  if (spanMs <= 2 * 86400000) {
    return d.toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  if (spanMs <= 20 * 86400000) {
    return d.toLocaleString("es-ES", { day: "2-digit", month: "2-digit", hour: "2-digit" }) + "h";
  }
  if (spanMs <= 200 * 86400000) {
    return d.toLocaleDateString("es-ES", { day: "2-digit", month: "short" });
  }
  return d.toLocaleDateString("es-ES", { month: "short", year: "2-digit" });
}

function renderKeepaLegend(allSeries) {
  const legend = els.chartLegend;
  if (!legend) return;
  legend.innerHTML = "";
  const q = (state.keepa.seriesQuery || "").trim().toLowerCase();

  let enabledCount = 0;
  allSeries.forEach((s, idx) => {
    const on = isSeriesEnabled(s, idx);
    if (on) enabledCount += 1;
    if (q && !s.label.toLowerCase().includes(q)) return;

    const chip = document.createElement("div");
    const isSolo = state.keepa.soloId === s.id;
    const isFav = state.favorites.has(s.id);
    chip.className = `keepa-chip${on ? "" : " is-off"}${isSolo ? " is-solo" : ""}${s.archived ? " is-archived" : ""}`;
    const priceTag = s.archived
      ? `⛔ ${fmtTime(s.discontinuedAtIso)} · ${fmtEur(s.latestPrice)}`
      : fmtEur(s.latestPrice);
    chip.innerHTML = `
      <span class="legend-dot" style="background:${s.color}"></span>
      <span>${isFav ? "⭐ " : ""}${s.shortLabel}</span>
      <span class="keepa-chip-price">${priceTag}</span>
      <button class="keepa-solo-btn" type="button" title="Aislar: ver solo esta gráfica">🎯</button>
    `;

    chip.addEventListener("click", (ev) => {
      if (ev.target.closest(".keepa-solo-btn")) return;
      if (state.keepa.soloId) {
        state.keepa.soloId = null;
        state.keepa.selectPreset = "custom";
        state.keepa.enabledIds = new Set([s.id]);
      } else {
        if (state.keepa.selectPreset !== "custom") {
          const cur = new Set();
          allSeries.forEach((x, i) => { if (isSeriesEnabled(x, i)) cur.add(x.id); });
          state.keepa.enabledIds = cur;
          state.keepa.selectPreset = "custom";
        }
        if (state.keepa.enabledIds.has(s.id)) {
          state.keepa.enabledIds.delete(s.id);
        } else {
          state.keepa.enabledIds.add(s.id);
        }
      }
      state.keepa.viewY = null;
      renderKeepaLegend(allSeries);
      drawKeepaCanvas();
    });

    chip.addEventListener("dblclick", () => {
      state.keepa.soloId = state.keepa.soloId === s.id ? null : s.id;
      state.keepa.viewY = null;
      renderKeepaLegend(allSeries);
      drawKeepaCanvas();
    });

    const soloBtn = chip.querySelector(".keepa-solo-btn");
    if (soloBtn) {
      soloBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        state.keepa.soloId = state.keepa.soloId === s.id ? null : s.id;
        state.keepa.viewY = null;
        renderKeepaLegend(allSeries);
        drawKeepaCanvas();
      });
    }

    chip.addEventListener("mouseenter", () => {
      state.keepa.hoverId = s.id;
      drawKeepaCanvas();
    });
    chip.addEventListener("mouseleave", () => {
      if (state.keepa.hoverId === s.id) {
        state.keepa.hoverId = null;
        drawKeepaCanvas();
      }
    });

    legend.appendChild(chip);
  });

  if (els.keepaActiveBadge) {
    els.keepaActiveBadge.textContent = state.keepa.soloId
      ? `🎯 Aislada (1/${allSeries.length})`
      : `${enabledCount}/${allSeries.length} visibles`;
  }
}

function drawKeepaCanvas() {
  const canvas = els.chartCanvas;
  const wrap = els.chartWrap;
  if (!canvas || !wrap || state.keepa.collapsed || state.category === "trust") return;

  const rect = wrap.getBoundingClientRect();
  const W = Math.max(300, Math.floor(rect.width));
  const H = Math.max(220, Math.floor(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  const allSeries = state.keepa.cachedSeries || [];
  const enabledSeries = allSeries.filter((s, idx) => isSeriesEnabled(s, idx));

  const pad = { top: 20, right: 20, bottom: 34, left: 66 };
  const plotW = Math.max(60, W - pad.left - pad.right);
  const plotH = Math.max(60, H - pad.top - pad.bottom);

  if (!enabledSeries.length) {
    ctx.fillStyle = "#93a0b8";
    ctx.font = "600 13px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      allSeries.length ? "Selecciona una o más ofertas abajo para ver su historial" : "Aún no hay historial registrado para este filtro",
      W / 2,
      H / 2
    );
    if (els.chartTooltip) els.chartTooltip.hidden = true;
    return;
  }

  const [autoMinT, autoMaxT] = getRangeWindowMs(enabledSeries);
  // Compute full data time bounds for anti-GeoGebra walls
  const nowBound = Date.now();
  let earliestDataT = autoMinT;
  for (const s of enabledSeries) {
    if (s.pts.length && s.pts[0].t < earliestDataT) earliestDataT = s.pts[0].t;
  }

  const minT = state.keepa.viewX ? state.keepa.viewX[0] : autoMinT;
  const maxT = state.keepa.viewX ? state.keepa.viewX[1] : autoMaxT;
  const spanT = Math.max(60000, maxT - minT);

  // Compute auto Y range from ONLY enabled series inside [minT, maxT]
  let rawMinY = Infinity;
  let rawMaxY = -Infinity;
  let globalMinY = Infinity;
  let globalMaxY = -Infinity;
  for (const s of enabledSeries) {
    const startVal = stepValueAtTime(s, minT);
    if (startVal && startVal.price !== null) {
      rawMinY = Math.min(rawMinY, startVal.price);
      rawMaxY = Math.max(rawMaxY, startVal.price);
    }
    for (const p of s.pts) {
      if (p.price === null) continue;
      globalMinY = Math.min(globalMinY, p.price);
      globalMaxY = Math.max(globalMaxY, p.price);
      if (p.t >= minT && p.t <= maxT) {
        rawMinY = Math.min(rawMinY, p.price);
        rawMaxY = Math.max(rawMaxY, p.price);
      }
    }
    if (!Number.isFinite(rawMinY) && s.latestPrice !== null) {
      rawMinY = Math.min(rawMinY, s.latestPrice);
      rawMaxY = Math.max(rawMaxY, s.latestPrice);
    }
    if (!Number.isFinite(globalMinY) && s.latestPrice !== null) {
      globalMinY = Math.min(globalMinY, s.latestPrice);
      globalMaxY = Math.max(globalMaxY, s.latestPrice);
    }
  }
  if (!Number.isFinite(rawMinY) || !Number.isFinite(rawMaxY)) {
    rawMinY = Number.isFinite(globalMinY) ? globalMinY : 0;
    rawMaxY = Number.isFinite(globalMaxY) ? globalMaxY : 1000;
  }
  if (!Number.isFinite(globalMinY)) globalMinY = rawMinY;
  if (!Number.isFinite(globalMaxY)) globalMaxY = rawMaxY;

  const guides = getKeepaGuides();
  if (state.keepa.guideMode === "fit") {
    guides.forEach((g) => {
      rawMinY = Math.min(rawMinY, g.price);
      rawMaxY = Math.max(rawMaxY, g.price);
    });
  }

  const yMargin = Math.max(8, (rawMaxY - rawMinY) * 0.08);
  const autoMinY = Math.max(0, Math.floor(rawMinY - yMargin));
  const autoMaxY = Math.ceil(rawMaxY + yMargin);

  const minY = state.keepa.viewY ? state.keepa.viewY[0] : autoMinY;
  const maxY = state.keepa.viewY ? state.keepa.viewY[1] : autoMaxY;
  const spanY = Math.max(5, maxY - minY);

  const xOf = (t) => pad.left + ((t - minT) / spanT) * plotW;
  const yOf = (p) => pad.top + ((maxY - p) / spanY) * plotH;
  const tOf = (x) => minT + ((x - pad.left) / plotW) * spanT;
  const pOf = (y) => maxY - ((y - pad.top) / plotH) * spanY;

  state.keepa.lastLayout = {
    W, H, pad, plotW, plotH, minT, maxT, minY, maxY, xOf, yOf, tOf, pOf, enabledSeries,
    bounds: { earliestT: Math.min(earliestDataT, autoMinT), nowT: Math.max(nowBound, autoMaxT), globalMinY, globalMaxY, autoMinY, autoMaxY },
  };
  if (els.keepaResetBtn) els.keepaResetBtn.hidden = !(state.keepa.viewX || state.keepa.viewY);

  // Subtle background bands & Y grid
  const yTicks = 6;
  ctx.font = "500 11px 'JetBrains Mono', monospace";
  for (let i = 0; i <= yTicks; i++) {
    const ratio = i / yTicks;
    const y = pad.top + ratio * plotH;
    const val = maxY - ratio * spanY;
    ctx.strokeStyle = "rgba(255,255,255,0.065)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();

    ctx.fillStyle = "#93a0b8";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.round(val)}€`, pad.left - 8, y + 4);
  }

  // X grid & real-time date labels
  const xTicks = Math.max(4, Math.min(8, Math.floor(plotW / 115)));
  for (let i = 0; i <= xTicks; i++) {
    const ratio = i / xTicks;
    const t = minT + ratio * spanT;
    const x = pad.left + ratio * plotW;
    ctx.strokeStyle = "rgba(255,255,255,0.045)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, pad.top);
    ctx.lineTo(x, pad.top + plotH);
    ctx.stroke();

    ctx.fillStyle = "#93a0b8";
    ctx.textAlign = i === 0 ? "left" : i === xTicks ? "right" : "center";
    ctx.fillText(fmtAxisDate(t, spanT), x, pad.top + plotH + 18);
  }

  // Clip plot area for guide lines & series
  ctx.save();
  ctx.beginPath();
  ctx.rect(pad.left, pad.top, plotW, plotH);
  ctx.clip();

  // Horizontal budget / alert guide lines
  const offscreenGuidesBelow = [];
  for (const g of guides) {
    if (g.price < minY) {
      offscreenGuidesBelow.push(g);
      continue;
    }
    if (g.price > maxY) continue;
    const gy = yOf(g.price);
    ctx.save();
    ctx.strokeStyle = g.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 1.3;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(pad.left, gy);
    ctx.lineTo(pad.left + plotW, gy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = g.color;
    ctx.font = "600 10.5px Inter, sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(g.label, pad.left + 8, gy - 5);
    ctx.restore();
  }

  const nowMs = Date.now();
  const hoverId = state.keepa.hoverId;

  // Draw each enabled Keepa step-line
  for (const s of enabledSeries) {
    const isSpot = hoverId ? hoverId === s.id : false;
    const alpha = hoverId ? (isSpot ? 1.0 : 0.16) : s.archived ? 0.62 : 0.92;
    const lineW = isSpot || state.keepa.soloId === s.id ? 3.2 : 2.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = s.color;
    ctx.lineWidth = lineW;
    ctx.lineJoin = "round";
    if (s.archived) ctx.setLineDash([5, 4]);

    const pts = s.pts;
    const changeMarkers = [];
    let started = false;
    let prevX = null;
    let prevY = null;
    let prevPrice = null;

    // Seed line from left viewport edge if series started before minT
    if (pts[0].t < minT) {
      const startSt = stepValueAtTime(s, minT);
      if (startSt && startSt.price !== null && !startSt.afterDiscontinued) {
        prevX = xOf(minT);
        prevY = yOf(startSt.price);
        prevPrice = startSt.price;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        started = true;
      }
    }

    for (let i = 0; i < pts.length; i++) {
      const pt = pts[i];
      if (pt.t < minT) continue;
      if (pt.t > maxT) break;
      if (pt.price === null) continue;
      const cx = xOf(pt.t);
      const cy = yOf(pt.price);

      if (!started) {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        started = true;
        changeMarkers.push({ x: cx, y: cy });
      } else {
        // Keepa step-after: horizontal to new timestamp, then vertical jump
        ctx.lineTo(cx, prevY);
        if (prevPrice !== null && Math.abs(pt.price - prevPrice) >= 0.01) {
          ctx.lineTo(cx, cy);
          changeMarkers.push({ x: cx, y: cy });
        }
      }
      prevX = cx;
      prevY = cy;
      prevPrice = pt.price;
    }

    // Extend active line horizontally to min(now, maxT); stop archived right at discontinuedAtMs
    if (started && prevY !== null) {
      const endT = s.archived && s.discontinuedAtMs ? Math.min(s.discontinuedAtMs, maxT) : Math.min(nowMs, maxT);
      const endX = xOf(endT);
      if (endX > prevX) {
        ctx.lineTo(endX, prevY);
        prevX = endX;
      }
      ctx.stroke();

      // Subtle markers ONLY on real price changes + endpoint (zero 20-min bead clutter!)
      ctx.setLineDash([]);
      for (const m of changeMarkers) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, isSpot ? 3.5 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
      }

      if (s.archived && s.discontinuedAtMs && s.discontinuedAtMs >= minT && s.discontinuedAtMs <= maxT) {
        // Distinct red/amber stop cross marker at exact discontinuation date
        const ex = xOf(s.discontinuedAtMs);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(ex - 4.5, prevY - 4.5);
        ctx.lineTo(ex + 4.5, prevY + 4.5);
        ctx.moveTo(ex + 4.5, prevY - 4.5);
        ctx.lineTo(ex - 4.5, prevY + 4.5);
        ctx.stroke();
      } else if (prevX !== null) {
        ctx.beginPath();
        ctx.arc(prevX, prevY, isSpot ? 4.2 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
        ctx.strokeStyle = "#070a11";
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Subtle notice at bottom-left when guide lines (350€/400€) sit below the auto-fitted Y window
  if (offscreenGuidesBelow.length && state.keepa.guideMode === "smart" && !state.keepa.viewY) {
    const txt = `▼ ${offscreenGuidesBelow.map((g) => g.label.split(" ")[0] + " " + Math.round(g.price) + "€").join(" · ")} más abajo (pulsa 🎯 Guías para encuadrar)`;
    ctx.save();
    ctx.font = "600 10.5px Inter, sans-serif";
    const tw = ctx.measureText(txt).width + 14;
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.strokeStyle = "rgba(34, 197, 94, 0.4)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(pad.left + 8, pad.top + plotH - 24, tw, 19, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#86efac";
    ctx.textAlign = "left";
    ctx.fillText(txt, pad.left + 15, pad.top + plotH - 11);
    ctx.restore();
  }

  // Box-zoom selection overlay
  if (state.keepa.drag?.mode === "box") {
    const d = state.keepa.drag;
    const rx = Math.min(d.x0, d.x1);
    const ry = Math.min(d.y0, d.y1);
    const rw = Math.abs(d.x1 - d.x0);
    const rh = Math.abs(d.y1 - d.y0);
    ctx.fillStyle = "rgba(56, 189, 248, 0.16)";
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 1.4;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);
  }

  ctx.restore(); // end plot clip

  // Crosshair & Floating Keepa Multi-Series Inspector
  const mouse = state.keepa.mouse;
  if (
    mouse &&
    !state.keepa.drag &&
    mouse.x >= pad.left &&
    mouse.x <= pad.left + plotW &&
    mouse.y >= pad.top &&
    mouse.y <= pad.top + plotH
  ) {
    const curT = tOf(mouse.x);
    const curP = pOf(mouse.y);

    ctx.save();
    ctx.strokeStyle = "rgba(148, 163, 184, 0.45)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(mouse.x, pad.top);
    ctx.lineTo(mouse.x, pad.top + plotH);
    ctx.moveTo(pad.left, mouse.y);
    ctx.lineTo(pad.left + plotW, mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);

    // Y-axis euro badge
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(2, mouse.y - 10, pad.left - 6, 20);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 10.5px 'JetBrains Mono', monospace";
    ctx.textAlign = "right";
    ctx.fillText(`${Math.round(curP)}€`, pad.left - 8, mouse.y + 4);

    // X-axis date badge
    const xLbl = fmtDateFull(curT).slice(0, 16);
    const xLw = ctx.measureText(xLbl).width + 12;
    const xBx = Math.max(pad.left, Math.min(W - pad.right - xLw, mouse.x - xLw / 2));
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(xBx, pad.top + plotH + 4, xLw, 20);
    ctx.fillStyle = "#38bdf8";
    ctx.textAlign = "center";
    ctx.fillText(xLbl, xBx + xLw / 2, pad.top + plotH + 18);

    // Evaluate all enabled series at curT & find nearest series to cursor Y
    const rows = [];
    for (const s of enabledSeries) {
      const st = stepValueAtTime(s, curT);
      if (!st || st.price === null) continue;
      const sy = yOf(st.price);
      rows.push({ s, st, sy, dist: Math.abs(sy - mouse.y) });
    }
    rows.sort((a, b) => a.dist - b.dist);

    if (rows.length) {
      const nearest = rows[0];
      // Highlight dot on nearest series
      ctx.beginPath();
      ctx.arc(mouse.x, nearest.sy, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = nearest.s.color;
      ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.stroke();

      if (els.chartTooltip) {
        const ns = nearest.s;
        const nst = nearest.st;
        const discBanner =
          ns.archived && ns.discontinuedAtIso
            ? `<div class="kt-disc-banner">⛔ Dejó de estar disponible: ${fmtDateFull(ns.discontinuedAtIso)}</div>`
            : nst.avail === "out_of_stock"
              ? `<div class="kt-disc-banner">⚠️ Sin stock en este punto</div>`
              : "";
        const statsParts = [];
        if (ns.minPrice !== null) statsParts.push(`Mín ${fmtEur(ns.minPrice)}`);
        if (ns.avgPrice30d !== null) statsParts.push(`Media ${fmtEur(ns.avgPrice30d)}`);
        if (ns.maxPrice !== null) statsParts.push(`Máx ${fmtEur(ns.maxPrice)}`);

        const othersHtml = rows
          .slice(1, 6)
          .sort((a, b) => a.st.price - b.st.price)
          .map(
            (r) => `
            <div class="kt-row">
              <span class="kt-row-left"><span class="legend-dot" style="background:${r.s.color}"></span>${r.s.shortLabel}</span>
              <span class="kt-row-price">${r.st.afterDiscontinued ? "⛔ " : ""}${fmtEur(r.st.price)}</span>
            </div>`
          )
          .join("");

        els.chartTooltip.innerHTML = `
          <div class="kt-time">🕒 ${fmtDateFull(curT)}</div>
          <div class="kt-focus" style="border-left-color:${ns.color}">
            <div class="kt-focus-head">
              <span>${ns.store}</span>
              <span>${fmtEur(nst.price)}</span>
            </div>
            <div class="kt-focus-title">${ns.title || ns.label}</div>
            <div class="kt-focus-stats">${statsParts.join(" · ")}</div>
            ${discBanner}
          </div>
          ${othersHtml ? `<div class="kt-others">${othersHtml}</div>` : ""}
        `;
        els.chartTooltip.hidden = false;
        const tipW = els.chartTooltip.offsetWidth || 270;
        const tipH = els.chartTooltip.offsetHeight || 130;
        const leftPx = mouse.x + 16 + tipW > W ? Math.max(8, mouse.x - tipW - 16) : mouse.x + 16;
        const topPx = Math.max(8, Math.min(H - tipH - 8, mouse.y - tipH / 2));
        els.chartTooltip.style.left = `${leftPx}px`;
        els.chartTooltip.style.top = `${topPx}px`;
      }
    } else if (els.chartTooltip) {
      els.chartTooltip.hidden = true;
    }
    ctx.restore();
  } else if (els.chartTooltip) {
    els.chartTooltip.hidden = true;
  }
}

function renderChart(data) {
  if (!data || state.category === "trust") return;
  const archivedFiltered = getFilteredArchivedOffers(data);
  if (els.keepaArchivedCount) els.keepaArchivedCount.textContent = String(archivedFiltered.length);
  if (els.keepaArchivedBtn) els.keepaArchivedBtn.classList.toggle("active", state.keepa.showArchived);

  // Update guide button label cleanly
  if (els.keepaGuidesBtn) {
    const gm = state.keepa.guideMode;
    els.keepaGuidesBtn.classList.toggle("active", gm !== "off");
    els.keepaGuidesBtn.textContent = gm === "fit" ? "🎯 Guías (Escala)" : gm === "smart" ? "🎯 Guías" : "🎯 Guías (Off)";
  }

  // Hide 🇪🇸 vs 🌍 button when viewing PSUs (Spain-only)
  const esEuBtn = els.keepaModeSeg?.querySelector('[data-kmode="es_eu"]');
  if (esEuBtn) {
    esEuBtn.hidden = state.category !== "gpu";
    if (state.category !== "gpu" && state.keepa.mode === "es_eu") {
      state.keepa.mode = "offers";
      document.querySelectorAll(".kmode-btn").forEach((b) => b.classList.toggle("active", b.dataset.kmode === "offers"));
    }
  }

  const allSeries = buildKeepaSeries(data);
  state.keepa.cachedSeries = allSeries;

  // Validate soloId still exists in current series
  if (state.keepa.soloId && !allSeries.some((s) => s.id === state.keepa.soloId)) {
    state.keepa.soloId = null;
  }

  if (els.keepaSubtitle) {
    const priceLbl = state.region === "EU"
      ? (state.includeShipping ? "Precio real puesto en Madrid (IVA 21% + envío)" : "Precio ajustado a IVA 21% sin envío")
      : (state.includeShipping ? "Precio con envío a Madrid" : "Precio base en web");
    els.keepaSubtitle.textContent = `${priceLbl} · Escalón real Keepa sin puntos innecesarios`;
  }

  renderKeepaLegend(allSeries);
  drawKeepaCanvas();
}

function clampKeepaView(candX, candY, lay) {
  const b = lay?.bounds;
  if (!b) return { x: candX, y: candY };

  let outX = candX;
  if (candX) {
    const dataSpan = Math.max(3600000, b.nowT - b.earliestT);
    const wallMinT = b.earliestT - dataSpan * 0.05;
    const wallMaxT = b.nowT + Math.max(900000, dataSpan * 0.03);
    const maxAllowedSpan = Math.max(3600000, wallMaxT - wallMinT);
    const span = Math.max(15 * 60 * 1000, Math.min(maxAllowedSpan, candX[1] - candX[0]));
    let x0 = candX[0];
    let x1 = x0 + span;
    if (x0 < wallMinT) {
      x0 = wallMinT;
      x1 = wallMinT + span;
    }
    if (x1 > wallMaxT) {
      x1 = wallMaxT;
      x0 = Math.max(wallMinT, wallMaxT - span);
    }
    outX = [x0, x1];
  }

  let outY = candY;
  if (candY) {
    const floorY = Math.max(0, Math.floor(Math.min(b.globalMinY, b.autoMinY) * 0.55));
    const ceilY = Math.ceil(Math.max(b.globalMaxY * 1.22, b.autoMaxY + 35));
    const maxSpanY = Math.max(20, ceilY - floorY);
    const spanY = Math.max(10, Math.min(maxSpanY, candY[1] - candY[0]));
    let y0 = candY[0];
    let y1 = y0 + spanY;
    // Guarantee at least one real price band stays inside viewport (never drift into blank space!)
    if (y1 < b.globalMinY + 6) {
      y1 = b.globalMinY + 6;
      y0 = y1 - spanY;
    }
    if (y0 > b.globalMaxY - 6) {
      y0 = b.globalMaxY - 6;
      y1 = y0 + spanY;
    }
    if (y0 < floorY) {
      y0 = floorY;
      y1 = floorY + spanY;
    }
    if (y1 > ceilY) {
      y1 = ceilY;
      y0 = Math.max(floorY, ceilY - spanY);
    }
    outY = [y0, y1];
  }

  return { x: outX, y: outY };
}

function updateFreeNavUi() {
  const on = state.keepa.freeNav;
  els.keepaFreeNavBtn?.classList.toggle("active", on);
  if (els.keepaFreeNavBtn) els.keepaFreeNavBtn.textContent = on ? "🖐️ Mover / Zoom: ON" : "🖐️ Mover / Zoom";
  els.chartWrap?.classList.toggle("is-freenav", on);
  if (els.keepaHintBar) {
    els.keepaHintBar.textContent = on
      ? "🖐️ Modo libre con topes: rueda zoom · Shift+Rueda (o eje €) zoom precios · arrastrar mover · doble clic auto-ajustar"
      : "🔒 Modo fijo Keepa (scroll normal de página) · Pulsa «🖐️ Mover / Zoom» para explorar con topes";
  }
}

function initKeepaInteractions() {
  const canvas = els.chartCanvas;
  const wrap = els.chartWrap;
  if (!canvas || !wrap) return;

  updateFreeNavUi();
  document.querySelectorAll(".vmode-btn").forEach((b) => b.classList.toggle("active", b.dataset.vmode === state.viewMode));

  if (typeof ResizeObserver !== "undefined") {
    new ResizeObserver(() => drawKeepaCanvas()).observe(wrap);
  }

  const getLocalPos = (ev) => {
    const r = canvas.getBoundingClientRect();
    return { x: ev.clientX - r.left, y: ev.clientY - r.top };
  };

  canvas.addEventListener("wheel", (ev) => {
    // Fixed Keepa mode by default: NEVER hijack normal page scroll unless 🖐️ Mover / Zoom is active!
    if (!state.keepa.freeNav) return;
    const lay = state.keepa.lastLayout;
    if (!lay) return;
    ev.preventDefault();
    const pos = getLocalPos(ev);
    const factor = ev.deltaY < 0 ? 0.82 : 1.22;

    const zoomYOnly = ev.shiftKey || pos.x < lay.pad.left;
    const zoomXOnly = !zoomYOnly && pos.y > lay.pad.top + lay.plotH;

    let nextX = state.keepa.viewX;
    let nextY = state.keepa.viewY;

    if (!zoomYOnly) {
      const curT = lay.tOf(Math.max(lay.pad.left, Math.min(lay.pad.left + lay.plotW, pos.x)));
      const newSpanT = Math.max(15 * 60 * 1000, (lay.maxT - lay.minT) * factor);
      const ratioX = Math.max(0, Math.min(1, (curT - lay.minT) / Math.max(1, lay.maxT - lay.minT)));
      nextX = [curT - ratioX * newSpanT, curT + (1 - ratioX) * newSpanT];
    }
    if (!zoomXOnly) {
      const curP = lay.pOf(Math.max(lay.pad.top, Math.min(lay.pad.top + lay.plotH, pos.y)));
      const newSpanY = Math.max(10, (lay.maxY - lay.minY) * factor);
      const ratioY = Math.max(0, Math.min(1, (lay.maxY - curP) / Math.max(1, lay.maxY - lay.minY)));
      const nMax = curP + ratioY * newSpanY;
      nextY = [Math.max(0, nMax - newSpanY), nMax];
    }
    const clamped = clampKeepaView(nextX, nextY, lay);
    state.keepa.viewX = clamped.x;
    state.keepa.viewY = clamped.y;
    drawKeepaCanvas();
  }, { passive: false });

  canvas.addEventListener("mousedown", (ev) => {
    if (ev.button !== 0) return;
    const lay = state.keepa.lastLayout;
    if (!lay) return;
    const pos = getLocalPos(ev);
    if (state.keepa.boxZoomMode || (state.keepa.freeNav && ev.altKey)) {
      state.keepa.drag = { mode: "box", x0: pos.x, y0: pos.y, x1: pos.x, y1: pos.y };
      if (els.chartTooltip) els.chartTooltip.hidden = true;
    } else if (state.keepa.freeNav) {
      state.keepa.drag = {
        mode: "pan",
        startX: pos.x,
        startY: pos.y,
        origX: [lay.minT, lay.maxT],
        origY: [lay.minY, lay.maxY],
      };
      if (els.chartTooltip) els.chartTooltip.hidden = true;
    }
  });

  window.addEventListener("mousemove", (ev) => {
    const pos = getLocalPos(ev);
    const drag = state.keepa.drag;
    if (drag) {
      const lay = state.keepa.lastLayout;
      if (!lay) return;
      if (drag.mode === "box") {
        drag.x1 = pos.x;
        drag.y1 = pos.y;
      } else if (drag.mode === "pan") {
        const dx = pos.x - drag.startX;
        const dy = pos.y - drag.startY;
        const spanT = drag.origX[1] - drag.origX[0];
        const spanY = drag.origY[1] - drag.origY[0];
        const dt = -(dx / lay.plotW) * spanT;
        const dp = (dy / lay.plotH) * spanY;
        const clamped = clampKeepaView(
          [drag.origX[0] + dt, drag.origX[1] + dt],
          [drag.origY[0] + dp, drag.origY[1] + dp],
          lay
        );
        state.keepa.viewX = clamped.x;
        state.keepa.viewY = clamped.y;
      }
      drawKeepaCanvas();
      return;
    }
    const r = canvas.getBoundingClientRect();
    if (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      state.keepa.mouse = pos;
      drawKeepaCanvas();
    } else if (state.keepa.mouse) {
      state.keepa.mouse = null;
      drawKeepaCanvas();
    }
  });

  window.addEventListener("mouseup", () => {
    const drag = state.keepa.drag;
    if (!drag) return;
    if (drag.mode === "box" && state.keepa.lastLayout) {
      const lay = state.keepa.lastLayout;
      if (Math.abs(drag.x1 - drag.x0) > 12 && Math.abs(drag.y1 - drag.y0) > 12) {
        const tA = lay.tOf(Math.min(drag.x0, drag.x1));
        const tB = lay.tOf(Math.max(drag.x0, drag.x1));
        const pHigh = lay.pOf(Math.min(drag.y0, drag.y1));
        const pLow = Math.max(0, lay.pOf(Math.max(drag.y0, drag.y1)));
        const clamped = clampKeepaView([tA, Math.max(tA + 60000, tB)], [pLow, Math.max(pLow + 10, pHigh)], lay);
        state.keepa.viewX = clamped.x;
        state.keepa.viewY = clamped.y;
      }
      state.keepa.boxZoomMode = false;
      els.keepaBoxZoomBtn?.classList.remove("active");
      els.chartWrap?.classList.remove("is-boxzoom");
    }
    state.keepa.drag = null;
    drawKeepaCanvas();
  });

  canvas.addEventListener("dblclick", () => {
    state.keepa.viewX = null;
    state.keepa.viewY = null;
    drawKeepaCanvas();
  });

  els.keepaFreeNavBtn?.addEventListener("click", () => {
    state.keepa.freeNav = !state.keepa.freeNav;
    if (!state.keepa.freeNav) {
      state.keepa.viewX = null;
      state.keepa.viewY = null;
      state.keepa.boxZoomMode = false;
      els.keepaBoxZoomBtn?.classList.remove("active");
      els.chartWrap?.classList.remove("is-boxzoom");
    }
    updateFreeNavUi();
    drawKeepaCanvas();
  });

  // Toolbar controls
  document.querySelectorAll(".kmode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".kmode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.keepa.mode = btn.dataset.kmode || "offers";
      state.keepa.soloId = null;
      state.keepa.selectPreset = "top5";
      state.keepa.viewX = null;
      state.keepa.viewY = null;
      renderChart(state.data);
    });
  });

  document.querySelectorAll(".krange-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".krange-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.keepa.range = btn.dataset.krange || "all";
      state.keepa.viewX = null;
      state.keepa.viewY = null;
      drawKeepaCanvas();
    });
  });

  els.keepaBoxZoomBtn?.addEventListener("click", () => {
    state.keepa.boxZoomMode = !state.keepa.boxZoomMode;
    els.keepaBoxZoomBtn.classList.toggle("active", state.keepa.boxZoomMode);
    els.chartWrap?.classList.toggle("is-boxzoom", state.keepa.boxZoomMode);
    if (state.keepa.boxZoomMode) showToast("🔍 Arrastra un recuadro sobre la gráfica para ampliar esa franja");
  });

  els.keepaGuidesBtn?.addEventListener("click", () => {
    const order = ["smart", "fit", "off"];
    const next = order[(order.indexOf(state.keepa.guideMode) + 1) % order.length];
    state.keepa.guideMode = next;
    state.keepa.viewY = null;
    renderChart(state.data);
  });

  els.keepaArchivedBtn?.addEventListener("click", () => {
    state.keepa.showArchived = !state.keepa.showArchived;
    state.keepa.viewY = null;
    renderChart(state.data);
  });

  els.keepaResetBtn?.addEventListener("click", () => {
    state.keepa.viewX = null;
    state.keepa.viewY = null;
    drawKeepaCanvas();
  });

  els.keepaExpandBtn?.addEventListener("click", () => {
    state.keepa.expanded = !state.keepa.expanded;
    els.keepaPanel?.classList.toggle("is-expanded", state.keepa.expanded);
    els.keepaExpandBtn.textContent = state.keepa.expanded ? "✕ Contraer" : "⛶ Ampliar";
    if (state.keepa.expanded && state.keepa.collapsed) {
      state.keepa.collapsed = false;
      if (els.keepaBody) els.keepaBody.hidden = false;
    }
    setTimeout(() => drawKeepaCanvas(), 30);
  });

  els.keepaCollapseBtn?.addEventListener("click", () => {
    state.keepa.collapsed = !state.keepa.collapsed;
    if (els.keepaBody) els.keepaBody.hidden = state.keepa.collapsed;
    els.keepaCollapseBtn.textContent = state.keepa.collapsed ? "▶" : "▼";
    if (!state.keepa.collapsed) setTimeout(() => drawKeepaCanvas(), 30);
  });

  window.addEventListener("keydown", (ev) => {
    if (ev.key === "Escape" && state.keepa.expanded) {
      state.keepa.expanded = false;
      els.keepaPanel?.classList.remove("is-expanded");
      if (els.keepaExpandBtn) els.keepaExpandBtn.textContent = "⛶ Ampliar";
      setTimeout(() => drawKeepaCanvas(), 30);
    }
  });

  els.keepaSeriesSearch?.addEventListener("input", (ev) => {
    state.keepa.seriesQuery = ev.target.value || "";
    renderKeepaLegend(state.keepa.cachedSeries || []);
  });

  els.keepaSelTop?.addEventListener("click", () => {
    state.keepa.soloId = null;
    state.keepa.selectPreset = "top5";
    state.keepa.viewY = null;
    renderKeepaLegend(state.keepa.cachedSeries || []);
    drawKeepaCanvas();
  });
  els.keepaSelAll?.addEventListener("click", () => {
    state.keepa.soloId = null;
    state.keepa.selectPreset = "all";
    state.keepa.viewY = null;
    renderKeepaLegend(state.keepa.cachedSeries || []);
    drawKeepaCanvas();
  });
  els.keepaSelNone?.addEventListener("click", () => {
    state.keepa.soloId = null;
    state.keepa.selectPreset = "none";
    state.keepa.viewY = null;
    renderKeepaLegend(state.keepa.cachedSeries || []);
    drawKeepaCanvas();
  });
  els.keepaSelFavs?.addEventListener("click", () => {
    state.keepa.soloId = null;
    state.keepa.selectPreset = "favs";
    state.keepa.viewY = null;
    renderKeepaLegend(state.keepa.cachedSeries || []);
    drawKeepaCanvas();
  });

  // Offer List Search / Store / Favorites / Archived controls
  els.offersSearchInput?.addEventListener("input", (ev) => {
    state.searchQuery = ev.target.value || "";
    if (state.data) renderOffers(state.data);
  });
  els.offersStoreSelect?.addEventListener("change", (ev) => {
    state.storeFilter = ev.target.value || "all";
    if (state.data) renderOffers(state.data);
  });
  els.offersFavOnlyBtn?.addEventListener("click", () => {
    state.favOnly = !state.favOnly;
    if (state.data) renderOffers(state.data);
  });
  els.offersArchivedBtn?.addEventListener("click", () => {
    state.showArchivedCards = !state.showArchivedCards;
    if (state.data) renderOffers(state.data);
  });

  // View mode toggle (Tarjetas vs Tabla), Movers filter & Hide-PSU buttons (v5.1)
  document.querySelectorAll(".vmode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".vmode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.viewMode = btn.dataset.vmode === "table" ? "table" : "cards";
      try { localStorage.setItem("radar_view_mode", state.viewMode); } catch {}
      if (state.data) renderOffers(state.data);
    });
  });

  document.querySelectorAll(".mover-fbtn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mover-fbtn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.moversOnlyDrops = btn.dataset.mfilter === "drops";
      if (state.data) renderMovers(state.data);
    });
  });

  els.hidePsuBtn?.addEventListener("click", () => setHidePsu(true));
  els.restorePsuPill?.addEventListener("click", () => setHidePsu(false));
  els.rewardsWatchToggle?.addEventListener("change", async (ev) => {
    if (state.isCloudStatic) return;
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ watch_lol_rp: Boolean(ev.target.checked) }),
      });
      if (res.ok) {
        state.data = await res.json();
        renderRewardsWatch(state.data);
        showToast(ev.target.checked ? "🎮 Avisos de LoL RP activados" : "🎮 Avisos de LoL RP en pausa");
      }
    } catch {
      showToast("Error guardando ajuste de Microsoft Rewards");
    }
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
    .filter((o) => !(state.hidePsu && o.category === "psu") && getOfferAlertLevel(o) !== "none")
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

function renderRewardsWatch(data) {
  const rw = data?.rewards_watch;
  if (!rw) return;
  const inStock = Boolean(rw.in_stock);
  const enabled = rw.enabled !== false;
  const ptsTxt = rw.points ? `${Number(rw.points).toLocaleString("es-ES")} ptos.` : "6.500 ptos.";
  const denom = rw.denomination || "575 RP";
  const url = rw.url || "https://rewards.bing.com/redeem/sku/000413000067";

  if (els.rewardsTopPill) {
    els.rewardsTopPill.href = url;
    if (inStock) {
      els.rewardsTopPill.textContent = `🎮 LoL ${denom}: 🟢 ¡EN STOCK! ↗`;
      els.rewardsTopPill.className = "badge badge-best";
    } else if (!enabled) {
      els.rewardsTopPill.textContent = `🎮 LoL ${denom}: Pausado`;
      els.rewardsTopPill.className = "badge badge-neutral";
    } else {
      els.rewardsTopPill.textContent = `🎮 LoL ${denom}: 🔴 Agotada (${ptsTxt})`;
      els.rewardsTopPill.className = "badge badge-neutral";
    }
  }

  if (els.rewardsPanel) {
    els.rewardsPanel.classList.toggle("is-instock", inStock);
  }
  if (els.rewardsStatusBadge) {
    if (inStock) {
      els.rewardsStatusBadge.textContent = "🟢 ¡EN STOCK!";
      els.rewardsStatusBadge.className = "badge badge-best";
    } else if (rw.status === "error") {
      els.rewardsStatusBadge.textContent = "⚠️ Error red";
      els.rewardsStatusBadge.className = "badge badge-neutral";
    } else {
      els.rewardsStatusBadge.textContent = "🔴 Agotada";
      els.rewardsStatusBadge.className = "badge badge-archived";
    }
  }
  if (els.rewardsSummaryLine) {
    els.rewardsSummaryLine.textContent = `${rw.title || "Tarjeta regalo de League of Legends: 575 RP"} · ${ptsTxt}`;
  }
  if (els.rewardsMetaLine) {
    const revTxt = rw.checked_at ? `Rev. ${fmtTime(rw.checked_at)}` : "Pendiente";
    els.rewardsMetaLine.textContent = inStock
      ? `${revTxt} · ¡Repuesta en España! Entra ya a canjear antes de que vuele.`
      : `${revTxt} · Vigilando stock en España 24/7 por el mismo bot de Telegram (sin login).`;
  }
  if (els.rewardsOpenLink) els.rewardsOpenLink.href = url;
  if (els.rewardsToggleWrap) els.rewardsToggleWrap.hidden = state.isCloudStatic;
  if (els.rewardsWatchToggle) els.rewardsWatchToggle.checked = enabled;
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
  renderRewardsWatch(state.data);
  renderCronStatus(state.data);
  renderTrustView(state.data);
  renderModelChips(state.data);
  renderKpis(state.data);
  renderInsights(state.data);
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
    state.keepa.viewX = null;
    state.keepa.viewY = null;
    state.keepa.soloId = null;
    renderAll(false);
  });
});

document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.condFilter = btn.dataset.cond;
    state.keepa.viewY = null;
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
    state.storeFilter = "all";
    state.keepa.viewX = null;
    state.keepa.viewY = null;
    state.keepa.soloId = null;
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
    state.keepa.viewY = null;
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

initKeepaInteractions();
updateCountdownLabel();
fetchPrices(false);
