/**
 * Real Survival Math Web v1.0.1 — Interactive Physics Lab, Unit Engine & UI Controller
 * Pure client-side JavaScript (zero external runtime dependencies).
 */
(() => {
  "use strict";

  const CONTACT_ENDPOINT = "https://api.realsurvivalmath.com/api/contact";

  // Conversion constants (canonical slider state is stored in SI / Metric)
  const M2_TO_FT2 = 10.7639104;
  const L_TO_GAL = 0.264172052;
  const TON_TO_SHORT_TON = 1.10231131;
  const K_TO_F_DELTA = 1.8;
  const W_TO_BTU_HR = 3.41214163;

  // Fallback archive manifest matching assets/cards_manifest.json
  const FALLBACK_ARCHIVE = [
    {
      id: "bp_archive_01",
      src: "assets/bp_archive_01.webp",
      episode_code: "EP08",
      episode_label: "EP08 · Survival Myths Under Physics Audit",
      title: "GAS DENSITY AT 20°C, 1 ATM (GRAMS / M3)",
      header: "MYTH 04 // GAS DENSITY & 50 M3 MIXING // CO: 1,165 G/M3 VS AIR: 1,200 G/M3",
      callout: "BUOYANCY DELTA: -35 g/m3",
      source_note: "REF: NIST FLUID PROPERTIES (CO 1.165 KG/M3 @ 20°C) · NIOSH IDLH = 1,200 PPM",
      width: 1920,
      height: 1080
    },
    {
      id: "bp_archive_02",
      src: "assets/bp_archive_02.webp",
      episode_code: "EP08",
      episode_label: "EP08 · Survival Myths Under Physics Audit",
      title: "HORIZONTAL FORCE AT DOOR PANEL (NEWTONS)",
      header: "MYTH 06 // DOOR BARRICADE FORCE BALANCE // 60 KG SOFA (μ = 0.30) VS 15-BODY CRUSH",
      callout: "UNRESISTED SURGE: -4323 N",
      source_note: "REF: ASCE 7 CROWD CRUSH LOADS · AWC NDS WOOD FASTENER WITHDRAWAL",
      width: 1920,
      height: 1080
    }
  ];

  let unitSystem = "imperial"; // "imperial" | "metric"

  const $ = (id) => document.getElementById(id);

  function cToF(c) {
    return c * 1.8 + 32;
  }

  function fmtNum(val, decimals = 0) {
    return Number(val).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
  }

  function fmtTemp(c, decimals = 1) {
    return unitSystem === "imperial"
      ? `${fmtNum(cToF(c), decimals)}°F`
      : `${fmtNum(c, decimals)}°C`;
  }

  function fmtDeltaTemp(k, decimals = 1) {
    return unitSystem === "imperial"
      ? `${fmtNum(k * K_TO_F_DELTA, decimals)}°F`
      : `${fmtNum(k, decimals)} K`;
  }

  function fmtDeltaTempDeg(cDelta, decimals = 2) {
    const sign = cDelta > 0 ? "+" : "";
    return unitSystem === "imperial"
      ? `${sign}${fmtNum(cDelta * K_TO_F_DELTA, decimals)}°F`
      : `${sign}${fmtNum(cDelta, decimals)}°C`;
  }

  function fmtArea(m2, decimals = 1) {
    return unitSystem === "imperial"
      ? `${fmtNum(m2 * M2_TO_FT2, decimals)} ft²`
      : `${fmtNum(m2, decimals)} m²`;
  }

  function fmtVolume(liters, decimals = 1) {
    return unitSystem === "imperial"
      ? `${fmtNum(liters * L_TO_GAL, decimals)} gal`
      : `${fmtNum(liters, decimals)} L`;
  }

  function fmtMassTons(metricTons) {
    if (unitSystem === "imperial") {
      const shortTons = metricTons * TON_TO_SHORT_TON;
      const lbs = metricTons * 2204.62262;
      return `${fmtNum(shortTons, 1)} US tons (${fmtNum(lbs, 0)} lb)`;
    }
    return `${fmtNum(metricTons, 1)} t (${fmtNum(metricTons * 1000, 0)} kg)`;
  }

  function setVerdict(el, level, label) {
    if (!el) return;
    el.className = `verdict-badge verdict-${level}`;
    el.textContent = label;
  }

  // =========================================================================
  // SCENARIO 01: Solar Gain, Exterior Shielding & Concrete Thermal Mass
  // =========================================================================
  function updateScenario01() {
    const winAreaM2 = parseFloat($("sc1-win-area").value);
    const shieldMode = $("sc1-shield-mode").value;
    const floorAreaM2 = parseFloat($("sc1-floor-area").value);
    const baseDtK = parseFloat($("sc1-dt").value);
    const massTons = parseFloat($("sc1-mass").value);

    // Shielding parameters
    const shieldSpecs = {
      bare: { flux: 700, dtFactor: 1.0, tag: "UNSHIELDED" },
      interior: { flux: 620, dtFactor: 0.90, tag: "INTERIOR FOIL TRAP" },
      exterior: { flux: 70, dtFactor: 0.50, tag: "EXTERIOR SHIELD" }
    };
    const spec = shieldSpecs[shieldMode] || shieldSpecs.bare;

    // Update select option labels for active unit system
    const sel = $("sc1-shield-mode");
    if (unitSystem === "imperial") {
      sel.options[0].textContent = "Bare Double-Pane [222 BTU/h·ft² · 700 W/m²]";
      sel.options[1].textContent = "Interior Foil Trap [197 BTU/h·ft² + Glass Stress Warning]";
      sel.options[2].textContent = "Exterior Foil Shield [22 BTU/h·ft² · >90% Reflected]";
    } else {
      sel.options[0].textContent = "Bare Double-Pane [700 W/m² Transmitted]";
      sel.options[1].textContent = "Interior Foil Trap [620 W/m² + Glass Stress Warning]";
      sel.options[2].textContent = "Exterior Foil Shield [70 W/m² · >90% Reflected]";
    }

    const effDtK = baseDtK * spec.dtFactor;
    const U_SUBFLOOR = 0.4; // W/(m²·K)
    const CP_CONCRETE_KJ = 0.88; // kJ/(kg·K)

    const solarLoadW = winAreaM2 * spec.flux;
    const heatersEq = solarLoadW / 1500.0;
    const subfloorW = U_SUBFLOOR * floorAreaM2 * effDtK;

    const capMjPerC = massTons * 1000 * CP_CONCRETE_KJ / 1000.0; // MJ per K (°C)
    const capKwhPerC = capMjPerC / 3.6;
    const hoursPer1C = subfloorW > 0 ? (capKwhPerC * 1000.0) / subfloorW : Infinity;

    // Slider value & bound readouts
    $("sc1-win-area-val").textContent = fmtArea(winAreaM2, 1);
    $("sc1-win-min").textContent = fmtArea(2, 0);
    $("sc1-win-max").textContent = fmtArea(24, 0);

    $("sc1-floor-area-val").textContent = fmtArea(floorAreaM2, 0);
    $("sc1-floor-min").textContent = fmtArea(40, 0);
    $("sc1-floor-max").textContent = fmtArea(160, 0);

    $("sc1-dt-val").textContent = `${fmtDeltaTemp(baseDtK, 0)} (Eff: ${fmtDeltaTemp(effDtK, 0)})`;
    $("sc1-dt-min").textContent = fmtDeltaTemp(10, 0);
    $("sc1-dt-max").textContent = fmtDeltaTemp(50, 0);

    $("sc1-mass-val").textContent = fmtMassTons(massTons);
    $("sc1-mass-min").textContent = unitSystem === "imperial" ? "5.5 US t" : "5 t";
    $("sc1-mass-max").textContent = unitSystem === "imperial" ? "44.1 US t" : "40 t";

    // Output tiles
    if (unitSystem === "imperial") {
      $("sc1-out-solar").textContent = `${fmtNum(solarLoadW, 0)} W (${fmtNum(solarLoadW * W_TO_BTU_HR, 0)} BTU/h)`;
      $("sc1-out-subfloor").textContent = `${fmtNum(subfloorW, 0)} W (${fmtNum(subfloorW * W_TO_BTU_HR, 0)} BTU/h)`;
      $("sc1-out-subfloor-sub").textContent = "U = 0.070 BTU/h·ft²·°F (0.40 W/m²·K)";
      const capMjPerF = capMjPerC / 1.8;
      const capKwhPerF = capKwhPerC / 1.8;
      $("sc1-out-cap").textContent = `${fmtNum(capMjPerF, 2)} MJ/°F`;
      $("sc1-out-cap-wh").textContent = `${fmtNum(capKwhPerF, 2)} kWh per +1.0°F (${fmtNum(capKwhPerC, 2)} kWh/+1.8°F)`;
      $("sc1-out-drift").textContent = `${fmtNum(hoursPer1C, 1)} hrs / +1.8°F`;
      $("sc1-out-drift-sub").textContent = `${fmtNum(hoursPer1C / 1.8, 1)} hrs per +1.0°F before 58°F earth sink`;
    } else {
      $("sc1-out-solar").textContent = `${fmtNum(solarLoadW, 0)} W`;
      $("sc1-out-subfloor").textContent = `${fmtNum(subfloorW, 0)} W`;
      $("sc1-out-subfloor-sub").textContent = "U = 0.40 W/m²·K ceiling assembly";
      $("sc1-out-cap").textContent = `${fmtNum(capMjPerC, 2)} MJ/°C`;
      $("sc1-out-cap-wh").textContent = `${fmtNum(capKwhPerC, 2)} kWh per +1.0°C slab rise`;
      $("sc1-out-drift").textContent = `${fmtNum(hoursPer1C, 1)} hrs / +1°C`;
      $("sc1-out-drift-sub").textContent = "Before 14.5°C deep-earth coupling";
    }
    $("sc1-out-heaters").textContent = `≈ ${fmtNum(heatersEq, 2)} × 1,500 W space heaters`;

    $("sc1-glass-note").hidden = shieldMode !== "interior";

    $("sc1-formula").textContent =
      `Q_sub = U · A · ΔT_eff = 0.4 × ${fmtNum(floorAreaM2, 0)} m² × ${fmtNum(effDtK, 1)} K = ${fmtNum(subfloorW, 0)} W   |   ` +
      `C_slab = m · c_p = ${fmtNum(massTons * 1000, 0)} kg × 0.88 kJ/kg·K = ${fmtNum(capMjPerC, 2)} MJ/K`;

    const verdictEl = $("sc1-verdict");
    if (shieldMode === "exterior" && subfloorW <= 800 && hoursPer1C >= 5.5) {
      setVerdict(verdictEl, "safe", `SAFE // ${fmtNum(subfloorW, 0)} W DRIFT`);
    } else if (subfloorW >= 1200 || hoursPer1C < 3.6 || (shieldMode === "bare" && solarLoadW >= 4500)) {
      setVerdict(verdictEl, "critical", `CRITICAL // ${fmtNum(subfloorW, 0)} W BLEED`);
    } else {
      setVerdict(verdictEl, "warning", `WARNING // ${spec.tag}`);
    }
  }

  // =========================================================================
  // SCENARIO 02: Psychrometric Wet-Bulb (Stull 2011) & Swamp Cooler Trap
  // =========================================================================
  function calcWetBulbStull(tempC, rhPct) {
    const T = tempC;
    const RH = Math.min(99.0, Math.max(5.0, rhPct));
    return (
      T * Math.atan(0.151977 * Math.sqrt(RH + 8.313659)) +
      Math.atan(T + RH) -
      Math.atan(RH - 1.676331) +
      0.00391838 * Math.pow(RH, 1.5) * Math.atan(0.023101 * RH) -
      4.686035
    );
  }

  function updateScenario02() {
    const baseTdbC = parseFloat($("sc2-tdb").value);
    const baseRh = parseFloat($("sc2-rh").value);
    const swampOn = $("sc2-swamp").checked;

    const twbBaseC = calcWetBulbStull(baseTdbC, baseRh);
    const effTdbC = swampOn ? baseTdbC - 2.0 : baseTdbC;
    const effRh = swampOn ? Math.min(99, baseRh + 37) : baseRh;
    const twbEffC = calcWetBulbStull(effTdbC, effRh);
    const deltaTwbC = twbEffC - twbBaseC;

    const DOG_LIMIT_C = 28.5;
    const HUMAN_LIMIT_C = 31.0;

    const dogMarginC = DOG_LIMIT_C - twbEffC;
    const humanMarginC = HUMAN_LIMIT_C - twbEffC;

    // Slider & unit labels
    $("sc2-tdb-val").textContent = fmtTemp(baseTdbC, 1);
    $("sc2-tdb-min").textContent = fmtTemp(20, 0);
    $("sc2-tdb-max").textContent = fmtTemp(57, 0);
    $("sc2-rh-val").textContent = `${fmtNum(baseRh, 0)}%`;

    $("sc2-swamp-label").textContent = unitSystem === "imperial"
      ? "Simulate Unvented DIY Swamp Cooler (-3.6°F Dry Air / +37% RH Spike)"
      : "Simulate Unvented DIY Swamp Cooler (-2.0°C Dry Air / +37% RH Spike)";

    // Output metrics
    $("sc2-out-twb").textContent = fmtTemp(twbEffC, 2);
    $("sc2-out-eff-state").textContent = `At ${fmtTemp(effTdbC, 1)} dry-bulb · ${fmtNum(effRh, 0)}% RH`;

    if (swampOn) {
      $("sc2-out-delta").textContent = `${fmtDeltaTempDeg(deltaTwbC, 2)} T_wb`;
      $("sc2-out-delta-sub").textContent = `Baseline was ${fmtTemp(twbBaseC, 2)} at ${fmtNum(baseRh, 0)}% RH`;
    } else {
      $("sc2-out-delta").textContent = unitSystem === "imperial" ? "0.00°F (OFF)" : "0.00°C (OFF)";
      $("sc2-out-delta-sub").textContent = "Toggle above to test closed-room humidity spike";
    }

    $("sc2-out-dog").textContent = dogMarginC >= 0
      ? `${fmtDeltaTempDeg(dogMarginC, 2)} buffer`
      : `${fmtDeltaTempDeg(dogMarginC, 2)} EXCEEDED`;

    $("sc2-out-human").textContent = humanMarginC >= 0
      ? `${fmtDeltaTempDeg(humanMarginC, 2)} buffer`
      : `${fmtDeltaTempDeg(humanMarginC, 2)} EXCEEDED`;

    // Scale labels & live needle position (15°C to 36°C span = 21 K)
    const pct = Math.min(100, Math.max(0, ((twbEffC - 15.0) / 21.0) * 100.0));
    $("sc2-needle").style.left = `${pct.toFixed(2)}%`;

    $("sc2-scale-range-lbl").textContent = unitSystem === "imperial"
      ? "59.0°F — 96.8°F T_wb"
      : "15.0°C — 36.0°C T_wb";
    $("sc2-tick-dog").textContent = unitSystem === "imperial" ? "DOG 83.3°F" : "DOG 28.5°C";
    $("sc2-tick-human").textContent = unitSystem === "imperial" ? "HUMAN 87.8°F" : "HUMAN 31.0°C";

    const axisC = [15, 20, 25, 30, 36];
    axisC.forEach((cVal, idx) => {
      const el = $(`sc2-ax-${idx}`);
      if (el) el.textContent = fmtTemp(cVal, 0);
    });

    $("sc2-txt-human-lim").textContent = unitSystem === "imperial" ? "~87.8°F (31.0°C) T_wb" : "~31.0°C (87.8°F) T_wb";
    $("sc2-txt-dog-lim").textContent = unitSystem === "imperial" ? "~83.3°F (28.5°C) T_wb" : "~28.5°C (83.3°F) T_wb";
    $("sc2-txt-slab-temp").textContent = unitSystem === "imperial" ? "58°F–64°F" : "14.5°C–18°C";

    const verdictEl = $("sc2-verdict");
    if (twbEffC >= HUMAN_LIMIT_C) {
      setVerdict(verdictEl, "critical", `CRITICAL // ${fmtTemp(twbEffC, 1)} T_wb`);
    } else if (twbEffC >= DOG_LIMIT_C) {
      setVerdict(verdictEl, "warning", `WARNING // CANINE LIMIT (${fmtTemp(twbEffC, 1)})`);
    } else if (twbEffC >= 26.8) {
      setVerdict(verdictEl, "warning", `WARNING // ELEVATED T_wb (${fmtTemp(twbEffC, 1)})`);
    } else {
      setVerdict(verdictEl, "safe", `SAFE // ${fmtTemp(twbEffC, 1)} T_wb`);
    }
  }

  // =========================================================================
  // SCENARIO 03: Zero-Pressure Hydration, Back-Siphon & WHO ORS Balance
  // =========================================================================
  function updateScenario03() {
    const days = parseInt($("sc3-days").value, 10);
    const adults = parseInt($("sc3-adults").value, 10);
    const dogs = parseInt($("sc3-dogs").value, 10);
    const heaterL = parseFloat($("sc3-heater").value);
    const auxL = parseFloat($("sc3-aux").value);
    const valveState = $("sc3-valve").value; // "locked" | "open"

    const valveSel = $("sc3-valve");
    if (unitSystem === "imperial") {
      valveSel.options[0].textContent = "LOCKED SHUT — Isolates 100% of Water Heater Tank";
      valveSel.options[1].textContent = "LEFT OPEN — Street Vacuum Back-Siphons Heater Tank to 0 gal";
    } else {
      valveSel.options[0].textContent = "LOCKED SHUT — Isolates 100% of Water Heater Tank";
      valveSel.options[1].textContent = "LEFT OPEN — Street Vacuum Back-Siphons Heater Tank to 0 L";
    }

    const dailyL = adults * 3.0 + dogs * 1.2;
    const floorL = days * dailyL;
    const securedHeaterL = valveState === "locked" ? heaterL : 0.0;
    const stockL = securedHeaterL + auxL;
    const marginL = stockL - floorL;
    const autonomyDays = dailyL > 0 ? stockL / dailyL : 0;

    // Labels & sliders
    $("sc3-days-val").textContent = `${days} days`;
    $("sc3-adult-rate").textContent = `${fmtVolume(3.0, 2)}/day`;
    $("sc3-adults-val").textContent = `${adults} ${adults === 1 ? "adult" : "adults"}`;
    $("sc3-dog-rate").textContent = `${fmtVolume(1.2, 2)}/day`;
    $("sc3-dogs-val").textContent = `${dogs} ${dogs === 1 ? "dog" : "dogs"}`;

    $("sc3-heater-val").textContent = fmtVolume(heaterL, 0);
    $("sc3-heater-min").textContent = fmtVolume(0, 0);
    $("sc3-heater-max").textContent = fmtVolume(300, 0);

    $("sc3-aux-val").textContent = fmtVolume(auxL, 0);
    $("sc3-aux-min").textContent = fmtVolume(0, 0);
    $("sc3-aux-max").textContent = fmtVolume(300, 0);

    // Output metrics
    $("sc3-out-floor").textContent = fmtVolume(floorL, 1);
    $("sc3-out-daily").textContent = `${fmtVolume(dailyL, 2)}/day combined draw`;
    $("sc3-out-stock").textContent = fmtVolume(stockL, 1);
    $("sc3-out-stock-sub").textContent = valveState === "locked"
      ? `Main shutoff saved ${fmtVolume(heaterL, 0)} heater reserve`
      : `BACK-SIPHON LOSS: -${fmtVolume(heaterL, 0)} drained to street main`;

    const sign = marginL >= 0 ? "+" : "";
    $("sc3-out-margin").textContent = `${sign}${fmtVolume(marginL, 1)}`;
    $("sc3-out-autonomy").textContent = `${fmtNum(autonomyDays, 1)} days total autonomy`;

    if (unitSystem === "imperial") {
      $("sc3-out-ors").textContent = "1.9 tsp NaCl + 22.7 tsp sugar";
      $("sc3-out-ors-sub").textContent = "Per 1.0 US gal (0.5 tsp + 6 tsp per Liter) · Human only";
    } else {
      $("sc3-out-ors").textContent = "0.5 tsp NaCl + 6 tsp sugar";
      $("sc3-out-ors-sub").textContent = "Per 1.0 L human sweat-replacement water";
    }

    $("sc3-formula").textContent =
      `V_margin = (${fmtVolume(heaterL, 0)} × ${valveState === "locked" ? "1" : "0"} + ${fmtVolume(auxL, 0)}) − ` +
      `${days} d × ${fmtVolume(dailyL, 2)}/d = ${fmtVolume(stockL, 1)} − ${fmtVolume(floorL, 1)} = ${sign}${fmtVolume(marginL, 1)}`;

    const verdictEl = $("sc3-verdict");
    if (marginL < 0) {
      setVerdict(verdictEl, "critical", `CRITICAL // ${fmtVolume(marginL, 0)} DEFICIT`);
    } else if (marginL < floorL * 0.15 || valveState === "open") {
      setVerdict(verdictEl, "warning", `WARNING // THIN MARGIN (${sign}${fmtVolume(marginL, 0)})`);
    } else {
      setVerdict(verdictEl, "safe", `SAFE // +${fmtVolume(marginL, 0)} RESERVE`);
    }
  }

  function updateAllScenarios() {
    updateScenario01();
    updateScenario02();
    updateScenario03();
  }

  // =========================================================================
  // GLOBAL UNIT SWITCHER & SCENARIO TAB FILTER
  // =========================================================================
  function setUnitSystem(nextUnit) {
    unitSystem = nextUnit === "imperial" ? "imperial" : "metric";
    const btnImp = $("btn-unit-imperial");
    const btnMet = $("btn-unit-metric");
    if (btnImp && btnMet) {
      btnImp.setAttribute("aria-pressed", String(unitSystem === "imperial"));
      btnMet.setAttribute("aria-pressed", String(unitSystem === "metric"));
    }
    try {
      localStorage.setItem("rsm_unit_system", unitSystem);
    } catch (_) {
      // Ignore storage failures in private browsing
    }
    updateAllScenarios();
  }

  function initTabs() {
    const tabBtns = document.querySelectorAll("[data-lab-tab]");
    const panels = document.querySelectorAll("[data-scenario-panel]");
    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.getAttribute("data-lab-tab");
        tabBtns.forEach((b) => b.setAttribute("aria-selected", String(b === btn)));
        panels.forEach((panel) => {
          const id = panel.getAttribute("data-scenario-panel");
          panel.hidden = !(target === "all" || target === id);
        });
      });
    });
  }

  // =========================================================================
  // FULLSCREEN LIGHTBOX & ARCHIVE GALLERY
  // =========================================================================
  function openLightbox(src, title, refText, altText) {
    const modal = $("lightbox");
    const img = $("lightbox-img");
    $("lightbox-title").textContent = title || "TELEMETRY BLUEPRINT";
    $("lightbox-ref").textContent = refText || "";
    img.src = src;
    img.alt = altText || title || "Real Survival Math telemetry card";
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    $("lightbox-close").focus();
  }

  function closeLightbox() {
    const modal = $("lightbox");
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    $("lightbox-img").src = "";
    document.body.style.overflow = "";
  }

  function bindLightboxTrigger(btn) {
    if (!btn || btn.dataset.lbBound === "1") return;
    btn.dataset.lbBound = "1";
    btn.addEventListener("click", () => {
      const img = btn.querySelector("img");
      openLightbox(
        btn.getAttribute("data-lightbox-src"),
        btn.getAttribute("data-lightbox-title"),
        btn.getAttribute("data-lightbox-ref"),
        img ? img.alt : ""
      );
    });
  }

  function renderArchiveCards(cards) {
    const wrap = $("archive-gallery-wrap");
    const grid = $("archive-cards-grid");
    if (!wrap || !grid) return;
    if (!Array.isArray(cards) || cards.length === 0) {
      wrap.hidden = true;
      return;
    }

    grid.innerHTML = "";
    cards.forEach((card) => {
      const art = document.createElement("article");
      art.className = "rsm-card has-stripe accent-cyan archive-card";

      const badge = document.createElement("span");
      badge.className = "scenario-ep-badge";
      badge.textContent = card.episode_label || card.episode_code || "PUBLISHED TELEMETRY";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "zoomable-trigger";
      btn.setAttribute("data-lightbox-src", card.src);
      btn.setAttribute("data-lightbox-title", `${card.episode_code || "RSM"} // ${card.title}`);
      btn.setAttribute("data-lightbox-ref", card.source_note || "");
      btn.setAttribute("aria-label", `Enlarge ${card.title} telemetry card`);

      const img = document.createElement("img");
      img.src = card.src;
      img.alt = `${card.episode_label || "Real Survival Math"} Python telemetry card: ${card.title}`;
      img.width = card.width || 1920;
      img.height = card.height || 1080;
      img.loading = "lazy";

      const pill = document.createElement("span");
      pill.className = "zoom-pill";
      pill.textContent = "CLICK TO INSPECT 1080P";

      btn.appendChild(img);
      btn.appendChild(pill);

      const h4 = document.createElement("h4");
      h4.textContent = card.title;

      const ref = document.createElement("div");
      ref.className = "ref-stamp";
      ref.style.marginTop = "8px";
      ref.textContent = card.source_note || "";

      art.appendChild(badge);
      art.appendChild(btn);
      art.appendChild(h4);
      art.appendChild(ref);
      grid.appendChild(art);

      bindLightboxTrigger(btn);
    });
  }

  async function loadArchiveManifest() {
    try {
      const res = await fetch("assets/cards_manifest.json", { cache: "no-cache" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const manifest = await res.json();
      renderArchiveCards(manifest.archive || FALLBACK_ARCHIVE);
    } catch (_) {
      renderArchiveCards(FALLBACK_ARCHIVE);
    }
  }

  // =========================================================================
  // COPY EMAIL & BUSINESS INQUIRY FORM
  // =========================================================================
  function initContactSection() {
    const copyBtn = $("btn-copy-email");
    if (copyBtn) {
      copyBtn.addEventListener("click", async () => {
        const addr = "business@realsurvivalmath.com";
        try {
          await navigator.clipboard.writeText(addr);
          copyBtn.textContent = "Copied ✓";
        } catch (_) {
          const ta = document.createElement("textarea");
          ta.value = addr;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          copyBtn.textContent = "Copied ✓";
        }
        setTimeout(() => {
          copyBtn.textContent = "Copy Email";
        }, 2200);
      });
    }

    const form = $("contact-form");
    const statusEl = $("cf-status");
    const submitBtn = $("cf-submit-btn");
    if (!form) return;

    function showStatus(ok, msg) {
      statusEl.hidden = false;
      statusEl.className = `form-status ${ok ? "ok" : "err"}`;
      statusEl.textContent = msg;
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const payload = {
        name: $("cf-name").value.trim(),
        email: $("cf-email").value.trim(),
        category: $("cf-category").value,
        message: $("cf-message").value.trim(),
        _gotcha: $("cf-gotcha").value
      };

      if (payload.name.length < 2) {
        showStatus(false, "Please enter your name or organization.");
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
        showStatus(false, "Please enter a valid return email address.");
        return;
      }
      if (payload.message.length < 10) {
        showStatus(false, "Please include a brief inquiry message (at least 10 characters).");
        return;
      }

      submitBtn.disabled = true;
      submitBtn.textContent = "Transmitting...";
      statusEl.hidden = true;

      try {
        const res = await fetch(CONTACT_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.ok === false) {
          throw new Error(data.error || `Request returned status ${res.status}`);
        }
        form.reset();
        showStatus(
          true,
          "Inquiry logged. Confirmation transmitted to Real Survival Math Commercial Desk (business@realsurvivalmath.com)."
        );
      } catch (err) {
        showStatus(
          false,
          `Could not reach api.realsurvivalmath.com (${err.message || "network unavailable"}). Please use direct email: business@realsurvivalmath.com.`
        );
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = "Send Inquiry";
      }
    });
  }

  // =========================================================================
  // BOOTSTRAP
  // =========================================================================
  document.addEventListener("DOMContentLoaded", () => {
    // Unit toggle buttons
    document.querySelectorAll("[data-unit-select]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setUnitSystem(btn.getAttribute("data-unit-select"));
      });
    });

    // Bind all calculator inputs
    [
      "sc1-win-area", "sc1-shield-mode", "sc1-floor-area", "sc1-dt", "sc1-mass",
      "sc2-tdb", "sc2-rh", "sc2-swamp",
      "sc3-days", "sc3-adults", "sc3-dogs", "sc3-heater", "sc3-aux", "sc3-valve"
    ].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", updateAllScenarios);
      el.addEventListener("change", updateAllScenarios);
    });

    // Lightbox bindings
    document.querySelectorAll(".zoomable-trigger").forEach(bindLightboxTrigger);
    $("lightbox-close").addEventListener("click", closeLightbox);
    $("lightbox").addEventListener("click", (e) => {
      if (e.target === $("lightbox")) closeLightbox();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeLightbox();
    });

    initTabs();
    initContactSection();
    loadArchiveManifest();

    let savedUnit = "imperial";
    try {
      const stored = localStorage.getItem("rsm_unit_system");
      if (stored === "imperial" || stored === "metric") savedUnit = stored;
    } catch (_) {
      // Default to imperial
    }
    setUnitSystem(savedUnit);
  });
})();
