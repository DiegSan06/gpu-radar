const state = {
  data: null,
  isCloudStatic: false,
  category: "gpu", // "gpu" | "psu"
  groupFilter: "all",
  condFilter: "all", // "all" | "Nueva" | "Reacondicionada"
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
  tgTopPill: document.getElementById("tg-top-pill"),
  heroTitle: document.getElementById("hero-title"),
  heroSubtitle: document.getElementById("hero-subtitle"),
  lastUpdated: document.getElementById("last-updated"),
  autoRefreshBox: document.getElementById("auto-refresh-box"),
  refreshBtn: document.getElementById("refresh-btn"),
  refreshBtnLabel: document.getElementById("refresh-btn-label"),
  intervalSelect: document.getElementById("interval-select"),
  countdown: document.getElementById("countdown-label"),
  shippingToggle: document.getElementById("shipping-toggle"),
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
  tgForm: document.getElementById("tg-form"),
  tgTokenInput: document.getElementById("tg-token-input"),
  tgChatInput: document.getElementById("tg-chat-input"),
  tgTestBtn: document.getElementById("tg-test-btn"),
  tgEnableWrap: document.getElementById("tg-enable-wrap"),
  tgEnableToggle: document.getElementById("tg-enable-toggle"),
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

function effectivePrice(offer) {
  if (offer.price === null || offer.price === undefined) return null;
  if (state.includeShipping && offer.shipping !== null && offer.shipping !== undefined) {
    return Math.round((offer.price + offer.shipping) * 100) / 100;
  }
  return offer.price;
}

function groupById(gid) {
  return (state.data?.groups || []).find((g) => g.id === gid) || null;
}

function getOfferAlertLevel(offer) {
  if (offer.price === null || offer.availability === "out_of_stock") return "none";
  const grpAlert = state.data?.alerts?.[offer.group_id];
  if (!grpAlert) return "none";
  if (offer.price <= grpAlert.steal_below) return "steal";
  if (offer.price <= grpAlert.good_below) return "good";
  return "none";
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.hidden = false;
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.hidden = true;
  }, 3400);
}

function renderHeader() {
  if (state.category === "gpu") {
    els.heroTitle.textContent = "Radar Sniper · Tarjetas Gráficas (Nuevas & Reacond.)";
    els.heroSubtitle.textContent =
      "Objetivo 1080p Ultra / 1440p + salto futuro a AM5 · Techo ≤ 500 € · Alertas doble nivel por modelo";
    els.offersHeading.textContent = "Ofertas de Tarjetas Gráficas en Tiempo Real";
  } else {
    els.heroTitle.textContent = "Especial Reyes Magos · Fuentes 750W 80+ Gold ATX 3.1";
    els.heroSubtitle.textContent =
      "4 modelos modulares de máxima fiabilidad (PCIe 5.1 / 12V-2×6) compatibles con tu caja y futuro AM5";
    els.offersHeading.textContent = "Ofertas de Fuentes 750W Gold en Tiempo Real";
  }

  if (state.isCloudStatic) {
    els.runtimeModeLabel.textContent = "☁️ NUBE 24/7 · GITHUB PAGES";
    els.refreshBtnLabel.textContent = "Recargar Datos Nube";
    els.targetsFooter.hidden = true;
    els.cloudReadonlyNote.hidden = false;
    els.tgForm.hidden = true;
    els.tgCloudInfo.hidden = false;
  } else {
    els.runtimeModeLabel.textContent = "💻 SERVIDOR LOCAL EN VIVO";
    els.refreshBtnLabel.textContent = "Actualizar Tiendas Ahora";
    els.targetsFooter.hidden = false;
    els.cloudReadonlyNote.hidden = true;
    els.tgForm.hidden = false;
    els.tgCloudInfo.hidden = true;
  }
}

function renderModelChips(data) {
  const catGroups = (data.groups || []).filter((g) => g.category === state.category);
  els.modelChips.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `chip-btn${state.groupFilter === "all" ? " active" : ""}`;
  allBtn.textContent = state.category === "gpu" ? "Todas las GPUs" : "Todas las Fuentes";
  allBtn.addEventListener("click", () => {
    state.groupFilter = "all";
    renderAll();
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
      renderAll();
    });
    els.modelChips.appendChild(btn);
  });
}

function renderKpis(data) {
  const catOffers = data.offers.filter((o) => o.category === state.category);
  const inStock = catOffers
    .filter((o) => o.price !== null && o.availability !== "out_of_stock")
    .sort((a, b) => effectivePrice(a) - effectivePrice(b));

  const best = inStock[0] || null;
  const bestNew = inStock.find((o) => o.condition === "Nueva") || null;
  const bestReacond = inStock.find((o) => o.condition === "Reacondicionada") || null;

  document.getElementById("kpi-1-label").textContent =
    state.category === "gpu" ? "Mejor GPU en Stock" : "Mejor Fuente en Stock";
  document.getElementById("kpi-1-price").textContent = best ? fmtEur(effectivePrice(best)) : "€—";
  document.getElementById("kpi-1-badge").textContent = best ? best.condition : "—";
  document.getElementById("kpi-1-sub").textContent = best ? `${best.store} · ${best.title.slice(0, 26)}…` : "Sin stock";
  const l1 = document.getElementById("kpi-1-link");
  l1.href = best ? best.url : "#";
  l1.style.visibility = best ? "visible" : "hidden";

  document.getElementById("kpi-2-label").textContent =
    state.category === "gpu" ? "Mejor Nueva en Stock" : "Mejor ATX 3.1 Nueva";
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
      state.category === "gpu" ? "Precios altos hoy · radar vigilando" : "Vigilando bajadas para Reyes";
  }
}

function renderTargetsEditor(data) {
  const catGroups = (data.groups || []).filter((g) => g.category === state.category);
  els.targetsList.innerHTML = "";

  catGroups.forEach((g) => {
    const t = data.alerts?.[g.id] || { good_below: g.good_below, steal_below: g.steal_below };
    const row = document.createElement("div");
    row.className = "target-row";
    const disabledAttr = state.isCloudStatic ? "disabled" : "";
    row.innerHTML = `
      <div class="target-info">
        <strong>${g.short_name}</strong>
        <span class="target-tier">${g.tier}</span>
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
    if (o.category !== state.category) return false;
    if (state.groupFilter !== "all" && o.group_id !== state.groupFilter) return false;
    if (state.condFilter !== "all" && o.condition !== state.condFilter) return false;
    return true;
  });
}

function renderOffers(data) {
  const filtered = getFilteredOffers(data);

  const priced = filtered
    .filter((o) => o.price !== null)
    .sort((a, b) => {
      const aOos = a.availability === "out_of_stock" ? 1 : 0;
      const bOos = b.availability === "out_of_stock" ? 1 : 0;
      if (aOos !== bOos) return aOos - bOos;
      return effectivePrice(a) - effectivePrice(b);
    });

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
      : offer.source === "manual"
        ? `<span class="stock-pill manual">Precio fijado</span>`
        : `<span class="stock-pill">En stock</span>`;

    const winnerBadge = isWinner ? `<span class="badge badge-best">#1 Mejor Opción</span>` : "";
    const alertBadge =
      lvl === "steal"
        ? `<span class="badge badge-steal">🚨 COMPRA INSTANTÁNEA</span>`
        : lvl === "good"
          ? `<span class="badge badge-target">👀 BUEN PRECIO</span>`
          : "";

    let deltaHtml = "";
    if (offer.delta !== null && offer.delta !== undefined && offer.delta !== 0) {
      const cls = offer.delta < 0 ? "delta-down" : "delta-up";
      const arrow = offer.delta < 0 ? "▼" : "▲";
      deltaHtml = `<span class="${cls}">${arrow} ${fmtEur(Math.abs(offer.delta))}</span>`;
    }

    const shipText =
      offer.shipping !== null && offer.shipping !== undefined
        ? offer.shipping === 0
          ? "Envío gratis"
          : `+ ${fmtEur(offer.shipping)} envío`
        : "Envío s/d";

    const targetHint = targets
      ? `Objetivos: 👀 ≤${Math.round(targets.good_below)}€ · 🚨 ≤${Math.round(targets.steal_below)}€`
      : "";

    card.innerHTML = `
      <div>
        <div class="offer-title-row">
          <span class="rank-num">#${idx + 1}</span>
          <span class="store-name">${offer.store}</span>
          ${grp ? `<span class="badge badge-tray">${grp.short_name}</span>` : ""}
          ${condBadge}
          ${stockBadge}
          ${winnerBadge}
          ${alertBadge}
        </div>
        <div class="offer-product-name">${offer.title}</div>
        <div class="offer-meta">
          <span>${shipText}</span>
          ${targetHint ? `<span>${targetHint}</span>` : ""}
          ${deltaHtml}
          <span>Rev. ${fmtTime(offer.checked_at)}</span>
        </div>
      </div>
      <div class="offer-right">
        <div class="price-stack">
          <div class="price-main">${fmtEur(total)}</div>
          <div class="price-sub">${state.includeShipping && offer.shipping ? `Base ${fmtEur(offer.price)}` : "IVA incl."}</div>
        </div>
        <a class="btn-store" href="${offer.url}" target="_blank" rel="noopener noreferrer">Abrir ↗</a>
      </div>
    `;
    els.offersList.appendChild(card);
  });

  // Render manual/portal links cleanly
  els.manualList.innerHTML = "";
  els.manualPanel.hidden = blockedOrPortals.length === 0;

  blockedOrPortals.forEach((offer) => {
    const item = document.createElement("div");
    item.className = "manual-card";
    const formHtml = state.isCloudStatic
      ? ""
      : `
      <form class="manual-form" data-store-id="${offer.id}">
        <input type="number" step="0.01" min="10" max="5000" placeholder="Fijar chollo visto (€) ej. 349.90" required />
        <button class="btn-pin" type="submit">Fijar (€)</button>
      </form>`;

    item.innerHTML = `
      <div class="manual-top">
        <div>
          <strong>${offer.store} — ${offer.title}</strong>
          <span class="badge badge-reacond">${offer.condition}</span>
          <div class="manual-reason">${offer.reason || "Abrir directamente en navegador"}</div>
        </div>
        <a class="btn-store" href="${offer.url}" target="_blank" rel="noopener noreferrer">Explorar ↗</a>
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
  if (url) {
    note.onclick = () => window.open(url, "_blank", "noopener,noreferrer");
  }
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
      ? `¡CHOLLO DE COMPRA INSTANTÁNEA DETECTADO! (${best.store}: ${fmtEur(effectivePrice(best))})`
      : `Buen precio activo (${hits.length} oferta${hits.length > 1 ? "s" : ""} por debajo del objetivo)`;
    els.alertBannerBody.textContent = hits
      .slice(0, 4)
      .map((h) => `${h.store} — ${h.title.slice(0, 34)}: ${fmtEur(effectivePrice(h))}`)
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
  if (tg.configured) {
    const label = tg.enabled ? `Telegram: Activo (${tg.chat_label || "OK"})` : "Telegram: Pausado";
    els.tgStatusBadge.textContent = tg.enabled ? `Conectado (${tg.chat_label || "OK"})` : "Pausado";
    els.tgStatusBadge.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
    els.tgTopPill.textContent = label;
    els.tgTopPill.className = `badge ${tg.enabled ? "badge-connected" : "badge-neutral"}`;
    if (!state.isCloudStatic) {
      els.tgTokenInput.placeholder = `Token guardado (${tg.masked_token}) — vacío para mantener`;
      els.tgChatInput.value = tg.chat_id || "";
      els.tgTestBtn.hidden = false;
      els.tgEnableWrap.hidden = false;
      els.tgEnableToggle.checked = Boolean(tg.enabled);
    }
  } else {
    els.tgStatusBadge.textContent = state.isCloudStatic ? "Configurar Secrets en GitHub" : "Sin conectar";
    els.tgStatusBadge.className = "badge badge-neutral";
    els.tgTopPill.textContent = state.isCloudStatic ? "☁️ Nube activa" : "Telegram: Sin conectar";
    els.tgTopPill.className = "badge badge-neutral";
    els.tgTestBtn.hidden = true;
    els.tgEnableWrap.hidden = true;
  }
}

function renderAll(triggerAlarm = false) {
  if (!state.data) return;
  renderHeader();
  els.lastUpdated.textContent = fmtTime(state.data.summary.last_updated);
  renderTelegramStatus(state.data);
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
        // Fallback seamlessly to static GitHub Pages JSON bundle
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
    if (isRefresh) showToast("Precios actualizados");
  } catch (err) {
    showToast(`Error al cargar precios: ${err.message}`);
  } finally {
    state.refreshing = false;
    els.refreshBtn.disabled = false;
    els.refreshBtn.classList.remove("loading");
  }
}

// Category tab switching
document.querySelectorAll(".cat-tab").forEach((tab) => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".cat-tab").forEach((t) => t.classList.remove("active"));
    tab.classList.add("active");
    state.category = tab.dataset.category;
    state.groupFilter = "all";
    renderAll(false);
  });
});

// Condition filter switching
document.querySelectorAll(".seg-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".seg-btn").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    state.condFilter = btn.dataset.cond;
    renderAll(false);
  });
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
  if (Notification.permission === "granted") {
    showToast("Notificaciones de escritorio activadas");
  }
});

els.testAlarmBtn.addEventListener("click", () => {
  els.alertBannerIcon.textContent = "🚨";
  els.alertBanner.classList.add("is-steal-banner");
  els.alertBannerTitle.textContent = "Simulación: ¡Alerta de Compra Instantánea!";
  els.alertBannerBody.textContent = "Así sonará y se verá cuando una GPU o Fuente 750W baje de tu umbral 🚨.";
  els.alertBannerLink.hidden = true;
  els.alertBanner.hidden = false;
  playAlarmChime(true);
  sendDesktopNotification(
    "🚨 Prueba Radar de Chollos",
    "Las alertas de doble nivel están listas y funcionando."
  );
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
    els.tgTokenInput.value = "";
    renderAll(false);
    showToast("Telegram conectado y mensaje de prueba enviado");
  } catch (err) {
    showToast(err.message);
  }
});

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
  if (state.remainingSec <= 0) {
    fetchPrices(true);
  }
  updateCountdownLabel();
}, 1000);

updateCountdownLabel();
fetchPrices(false);
