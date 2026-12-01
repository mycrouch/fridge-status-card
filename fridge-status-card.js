// Fridge Status Card
// Several fridges in one card: door, freezer/fridge set temperatures with
// steppers, express freeze, power draw and filters that need replacing.
const FSC_VERSION = "1.0.1";
console.info(`%c FRIDGE-STATUS-CARD %c v${FSC_VERSION} `, "color:#fff;background:#5fb7c9;font-weight:bold", "color:#2a7f91;background:#fff;font-weight:bold");

const FSC_DUE = ["replace", "change", "needed", "need_replace", "bad", "expired", "due", "on"];

class FridgeStatusCard extends HTMLElement {
  static getConfigElement() { return document.createElement("fridge-status-card-editor"); }
  static getStubConfig(hass) {
    const ids = Object.keys((hass && hass.states) || {});
    const fz = ids.filter(id => /^number\..*freezer_temperature$/.test(id));
    const fridges = fz.map(f => {
      const base = f.slice(7).replace(/_freezer_temperature$/, "");
      const pick = (re) => ids.find(id => re.test(id)) || undefined;
      const out = { name: base.replace(/_fridge$/, "").replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase()), freezer: f,
        fridge: pick(new RegExp(`^number\\.${base}_fridge_temperature$`)), door: pick(new RegExp(`^binary_sensor\\.${base}_door$`)),
        express: pick(new RegExp(`^switch\\.${base}_express_mode`)) };
      const filters = ids.filter(id => new RegExp(`^sensor\\.${base}_.*filter$`).test(id));
      if (filters.length) out.filters = filters;
      Object.keys(out).forEach(k => out[k] === undefined && delete out[k]);
      return out;
    });
    return { type: "custom:fridge-status-card", title: "Fridges", fridges };
  }

  setConfig(config) {
    if (!Array.isArray(config.fridges) || !config.fridges.length) throw new Error("fridge-status-card: add at least one fridge");
    const norm = JSON.stringify({ ...config, type: undefined });
    if (norm === this._norm) return;
    this._norm = norm;
    this._config = { ...config };
    this._built = false;
    this._lastKey = null;
    if (this._hass) this.hass = this._hass;
  }
  getCardSize() { return 2 + 3 * this._config.fridges.length; }
  getGridOptions() { return { columns: 12, rows: "auto", min_columns: 6 }; }

  connectedCallback() { this._tick = setInterval(() => { this._lastKey = null; if (this._hass) this.hass = this._hass; }, 30000); }
  disconnectedCallback() { clearInterval(this._tick); }

  _st(id) { return id ? this._hass.states[id] : undefined; }
  _num(id) {
    const st = this._st(id);
    if (!st || ["unavailable", "unknown", ""].includes(st.state)) return null;
    const v = parseFloat(st.state);
    return isNaN(v) ? null : v;
  }
  _filterLabel(f, id) {
    const st = this._st(id);
    let n = (st && st.attributes.friendly_name) || id.split(".")[1].replace(/_/g, " ");
    if (f.name) n = n.replace(new RegExp(f.name, "i"), "");
    n = n.replace(/.*fridge\s*/i, "").replace(/filter/i, "").replace(/\s+/g, " ").trim();
    return n ? n.charAt(0).toUpperCase() + n.slice(1).toLowerCase() : "Filter";
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._config) return;
    if (!this._built) { this._build(); this._built = true; }
    const ids = [];
    this._config.fridges.forEach(f => ids.push(f.door, f.freezer, f.fridge, f.express, f.power, ...(f.filters || [])));
    const key = JSON.stringify(ids.map(id => { const s = this._st(id); return s ? [s.state, s.last_changed] : null; }));
    if (key !== this._lastKey) { this._lastKey = key; this._render(); }
  }

  _more(id) {
    if (!id) return;
    const ev = new Event("hass-more-info", { bubbles: true, composed: true });
    ev.detail = { entityId: id };
    this.dispatchEvent(ev);
  }
  _step(id, dir) {
    const st = this._st(id), v = this._num(id);
    if (!st || v === null) return;
    const a = st.attributes, step = a.step || 1;
    const nv = Math.min(a.max ?? Infinity, Math.max(a.min ?? -Infinity, Math.round((v + dir * step) / step) * step));
    if (nv !== v) this._hass.callService("number", "set_value", { entity_id: id, value: nv });
  }

  _build() {
    const root = this.shadowRoot || this.attachShadow({ mode: "open" });
    root.innerHTML = `<style>
      :host{display:block}
      ha-card{display:block;container-type:inline-size;padding:14px 16px 8px;color:var(--primary-text-color,#212121)}
      .head{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
      .t{font-size:16px}.sub{font-size:12px;color:var(--secondary-text-color,#727272)}
      .sub.open{color:#c2410c}
      .f{display:grid;grid-template-columns:62px 1fr;gap:14px;padding:14px 0;border-top:1px solid var(--divider-color,#eef0f2)}
      .head+.f{border-top:0;padding-top:10px}
      button{all:unset;cursor:pointer;-webkit-tap-highlight-color:transparent}
      .artb{display:block;align-self:start}
      .art{display:block;width:62px;height:104px}
      .nm{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
      .nm b{font-weight:500;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
      .st{font-size:12px;color:var(--secondary-text-color,#727272);white-space:nowrap}
      .st.open{color:#c2410c}
      .temps{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
      .tp{background:rgba(127,127,127,.07);border-radius:12px;padding:7px 8px 8px;min-width:0}
      .tp .k{font-size:11.5px;color:var(--secondary-text-color,#727272);display:flex;align-items:center;gap:5px}
      .tp .k i{width:7px;height:7px;border-radius:50%}
      .tp .row{display:flex;align-items:center;justify-content:space-between;gap:4px;margin-top:2px}
      .tp .v{font-size:22px;white-space:nowrap}.tp .v small{font-size:12px;color:var(--secondary-text-color,#727272)}
      .step{display:flex;gap:4px}
      .step button{width:24px;height:24px;border-radius:50%;background:var(--card-background-color,#fff);box-shadow:inset 0 0 0 1px var(--divider-color,#dde1e6);
        display:flex;align-items:center;justify-content:center;color:var(--secondary-text-color,#555);font-size:15px;line-height:1}
      .step button:active{background:rgba(127,127,127,.15)}
      .chips{display:flex;flex-wrap:nowrap;gap:6px;margin-top:8px;min-width:0}
      .chip{font-size:11.5px;padding:4px 9px;border-radius:999px;white-space:nowrap;min-width:0;background:rgba(127,127,127,.09);color:var(--secondary-text-color,#555);display:inline-flex;align-items:center;gap:5px}
      .chip.on{background:rgba(61,127,217,.14);color:#2a63b0}
      .chip.warn{background:rgba(240,164,0,.15);color:#8a5a00}
      .chip svg{width:13px;height:13px;flex:none}
      .chip span{overflow:hidden;text-overflow:ellipsis}
      .chip.ex{flex:none}
      [hidden]{display:none!important}
      @container (max-width:340px){.f{grid-template-columns:48px 1fr;gap:10px}.art{width:48px;height:80px}.tp .v{font-size:19px}.step button{width:22px;height:22px}}
    </style>
    <ha-card><div class="head"><span class="t" id="title"></span><span class="sub" id="sum"></span></div></ha-card>`;
    this._root = root;
    root.getElementById("title").textContent = this._config.title || "Fridges";
    const card = root.querySelector("ha-card");
    this._rows = this._config.fridges.map((f) => {
      const el = document.createElement("div");
      el.className = "f";
      el.innerHTML = `<button class="artb"></button><div>
        <div class="nm"><b></b><span class="st"></span></div>
        <div class="temps">
          <div class="tp tz"><div class="k"><i style="background:#3d7fd9"></i>Freezer</div><div class="row"><button class="v"></button><span class="step"><button data-d="-1">−</button><button data-d="1">+</button></span></div></div>
          <div class="tp tr"><div class="k"><i style="background:#5fb7c9"></i>Fridge</div><div class="row"><button class="v"></button><span class="step"><button data-d="-1">−</button><button data-d="1">+</button></span></div></div>
        </div>
        <div class="chips"><button class="chip ex"></button><button class="chip warn fl"></button></div></div>`;
      el.querySelector(".artb").addEventListener("click", () => this._more(f.door || f.fridge));
      [["tz", f.freezer], ["tr", f.fridge]].forEach(([cls, id]) => {
        const box = el.querySelector("." + cls);
        if (!id) { box.hidden = true; return; }
        box.querySelector(".v").addEventListener("click", () => this._more(id));
        box.querySelectorAll(".step button").forEach(b => b.addEventListener("click", () => this._step(id, +b.dataset.d)));
        if (this._config.controls === false) box.querySelector(".step").hidden = true;
      });
      el.querySelector(".ex").addEventListener("click", () => f.express && this._hass.callService("switch", "toggle", { entity_id: f.express }));
      el.querySelector(".fl").addEventListener("click", () => {
        const due = (f.filters || []).find(id => this._due(id));
        this._more(due || (f.filters || [])[0]);
      });
      card.appendChild(el);
      return el;
    });
  }

  _due(id) {
    const st = this._st(id);
    if (!st) return false;
    const s = String(st.state).toLowerCase();
    if (FSC_DUE.includes(s)) return true;
    const v = parseFloat(s);
    return !isNaN(v) && String(st.attributes.unit_of_measurement || "") === "%" && v <= (this._config.filter_low ?? 5);
  }

  // French-door fridge with a freezer drawer; left door swings open when the door sensor is on
  _art(open, t) {
    const u = this._uid || (this._uid = Math.random().toString(36).slice(2, 7));
    return `<svg class="art" viewBox="0 0 62 104"><defs>
      <linearGradient id="ss${u}" x1="0" x2="1"><stop offset="0" stop-color="#c9ced4"/><stop offset=".4" stop-color="#f3f5f7"/><stop offset="1" stop-color="#b9c0c8"/></linearGradient></defs>
      <ellipse cx="31" cy="101" rx="27" ry="2.5" fill="#000" opacity=".08"/>
      <rect x="3" y="2" width="56" height="97" rx="4" fill="url(#ss${u})" stroke="#9aa2ab" stroke-width=".8"/>
      ${open ? `<rect x="6" y="5" width="25" height="55" fill="#fff8f0"/><line x1="7" y1="22" x2="30" y2="22" stroke="#e7c9a9"/><line x1="7" y1="38" x2="30" y2="38" stroke="#e7c9a9"/>
        <path d="M31 5 L31 60 L18 64 L18 9z" fill="#fff4ea" stroke="#d9a27a" stroke-width=".8"/>`
        : `<line x1="31" y1="5" x2="31" y2="60" stroke="#9aa2ab" stroke-width=".8"/>`}
      <line x1="3" y1="62" x2="59" y2="62" stroke="#9aa2ab" stroke-width=".8"/>
      <rect x="${open ? 14 : 26}" y="22" width="2" height="22" rx="1" fill="#8b939d"/><rect x="34" y="22" width="2" height="22" rx="1" fill="#8b939d"/>
      <rect x="20" y="66" width="22" height="2" rx="1" fill="#8b939d"/>
      <rect x="38" y="9" width="14" height="9" rx="1.5" fill="#2b3440"/><text x="45" y="15.5" font-size="5" fill="#7fd0ff" text-anchor="middle" font-family="sans-serif">${t === null ? "--" : Math.round(t) + "°"}</text>
    </svg>`;
  }

  _render() {
    if (!this._root) return;
    const snow = `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M20.79 13.95 18.46 14.57 16.46 13.44V10.56L18.46 9.43 20.79 10.05 21.31 8.12 19.54 7.65 20 5.88 18.07 5.36 17.45 7.69 15.45 8.82 13 7.38V5.12L14.71 3.41 13.29 2 12 3.29 10.71 2 9.29 3.41 11 5.12V7.38L8.5 8.82 6.5 7.69 5.92 5.36 4 5.88 4.47 7.65 2.7 8.12 3.22 10.05 5.55 9.43 7.55 10.56V13.45L5.55 14.58 3.22 13.96 2.7 15.89 4.47 16.36 4 18.12 5.93 18.64 6.55 16.31 8.55 15.18 11 16.62V18.88L9.29 20.59 10.71 22 12 20.71 13.29 22 14.7 20.59 13 18.88V16.62L15.5 15.17 17.5 16.3 18.12 18.63 20 18.12 19.53 16.35 21.3 15.88 20.79 13.95M9.5 10.56 12 9.11 14.5 10.56V13.44L12 14.89 9.5 13.44V10.56Z"/></svg>`;
    const warn = `<svg viewBox="0 0 24 24"><path fill="currentColor" d="M13 14h-2V9h2m0 9h-2v-2h2M1 21h22L12 2 1 21z"/></svg>`;
    let openCount = 0;
    this._config.fridges.forEach((f, i) => {
      const el = this._rows[i];
      const door = this._st(f.door);
      const open = !!door && door.state === "on";
      if (open) openCount++;
      el.querySelector(".artb").innerHTML = this._art(open, this._num(f.fridge));
      el.querySelector(".nm b").textContent = f.name || `Fridge ${i + 1}`;
      let st;
      if (!door) st = f.door ? "Door unavailable" : "";
      else if (open) {
        const mins = Math.max(0, Math.floor((Date.now() - new Date(door.last_changed).getTime()) / 60000));
        st = mins < 1 ? "Door open" : `Door open ${mins < 60 ? mins + " min" : Math.floor(mins / 60) + " h " + (mins % 60) + " min"}`;
      } else st = "Door closed";
      const w = this._num(f.power);
      if (w !== null) st += `${st ? " · " : ""}${Math.round(w)} W`;
      const se = el.querySelector(".st");
      se.textContent = st;
      se.classList.toggle("open", open);
      [["tz", f.freezer], ["tr", f.fridge]].forEach(([cls, id]) => {
        if (!id) return;
        const v = this._num(id), st2 = this._st(id);
        const unit = (st2 && st2.attributes.unit_of_measurement) || "°C";
        el.querySelector(`.${cls} .v`).innerHTML = v === null ? "—" : `${v}<small>${unit}</small>`;
      });
      const ex = el.querySelector(".ex"), exs = this._st(f.express);
      ex.hidden = !f.express;
      if (f.express) {
        const on = !!exs && exs.state === "on";
        ex.className = `chip ex${on ? " on" : ""}`;
        ex.innerHTML = `${snow}<span>Express${on ? " on" : ""}</span>`;
        ex.title = `Express freeze ${on ? "on" : "off"}`;
      }
      const due = (f.filters || []).filter(id => this._due(id)).map(id => this._filterLabel(f, id));
      const fl = el.querySelector(".fl");
      fl.hidden = !due.length;
      if (due.length) {
        fl.innerHTML = `${warn}<span>${due.length === 1 ? `${due[0]} filter due` : `${due.length} filters due`}</span>`;
        fl.title = due.map(d => `${d} filter`).join(", ") + " due";
      }
    });
    const sum = this._root.getElementById("sum");
    sum.textContent = openCount ? `${openCount} door${openCount > 1 ? "s" : ""} open` : "All doors closed";
    sum.classList.toggle("open", openCount > 0);
  }
}

const FSC_FRIDGE_SCHEMA = [
  { name: "name", selector: { text: {} } },
  { name: "door", selector: { entity: { domain: "binary_sensor" } } },
  { name: "freezer", selector: { entity: { domain: ["number", "sensor"] } } },
  { name: "fridge", selector: { entity: { domain: ["number", "sensor"] } } },
  { name: "express", selector: { entity: { domain: "switch" } } },
  { name: "power", selector: { entity: { domain: "sensor", device_class: "power" } } },
  { name: "filters", selector: { entity: { multiple: true, domain: "sensor" } } },
];
const FSC_LABELS = {
  title: "Title", controls: "Show − / + buttons", name: "Name", door: "Door sensor", freezer: "Freezer temperature",
  fridge: "Fridge temperature", express: "Express freeze switch", power: "Power sensor", filters: "Filter sensors",
};

class FridgeStatusCardEditor extends HTMLElement {
  setConfig(config) {
    const norm = JSON.stringify({ ...config, type: undefined });
    if (norm === this._norm) return;
    this._norm = norm;
    this._config = { ...config };
    this._render();
  }
  set hass(hass) { this._hass = hass; if (this._forms) this._forms.forEach(f => (f.hass = hass)); }
  _emit() {
    const out = { ...this._config, type: this._config.type || "custom:fridge-status-card" };
    this._norm = JSON.stringify({ ...out, type: undefined });
    this.dispatchEvent(new CustomEvent("config-changed", { detail: { config: out }, bubbles: true, composed: true }));
  }
  _render() {
    this.innerHTML = "";
    this._forms = [];
    const top = document.createElement("ha-form");
    top.computeLabel = (s) => FSC_LABELS[s.name] || s.name;
    top.schema = [{ name: "title", selector: { text: {} } }, { name: "controls", selector: { boolean: {} } }];
    top.data = { controls: true, ...this._config };
    top.hass = this._hass;
    top.addEventListener("value-changed", (e) => {
      this._config = { ...this._config, ...e.detail.value };
      if (this._config.controls !== false) delete this._config.controls;
      this._emit();
    });
    this.appendChild(top);
    this._forms.push(top);
    (this._config.fridges || []).forEach((f, i) => {
      const box = document.createElement("div");
      box.style.cssText = "border:1px solid var(--divider-color);border-radius:12px;padding:8px 12px 12px;margin-top:12px";
      const h = document.createElement("div");
      h.style.cssText = "display:flex;justify-content:space-between;align-items:center;font-weight:500;margin-bottom:4px";
      h.innerHTML = `<span>Fridge ${i + 1}</span>`;
      const del = document.createElement("mwc-button");
      del.textContent = "Remove";
      del.addEventListener("click", () => { this._config.fridges = this._config.fridges.filter((_, k) => k !== i); this._emit(); this._render(); });
      h.appendChild(del);
      box.appendChild(h);
      const form = document.createElement("ha-form");
      form.computeLabel = (s) => FSC_LABELS[s.name] || s.name;
      form.schema = FSC_FRIDGE_SCHEMA;
      form.data = f;
      form.hass = this._hass;
      form.addEventListener("value-changed", (e) => {
        const nf = { ...e.detail.value };
        Object.keys(nf).forEach(k => { if (nf[k] === "" || nf[k] == null || (Array.isArray(nf[k]) && !nf[k].length)) delete nf[k]; });
        this._config.fridges = this._config.fridges.map((x, k) => (k === i ? nf : x));
        this._emit();
      });
      box.appendChild(form);
      this._forms.push(form);
      this.appendChild(box);
    });
    const add = document.createElement("mwc-button");
    add.textContent = "Add fridge";
    add.style.marginTop = "8px";
    add.addEventListener("click", () => { this._config.fridges = [...(this._config.fridges || []), { name: "Fridge" }]; this._emit(); this._render(); });
    this.appendChild(add);
  }
}

if (!customElements.get("fridge-status-card")) customElements.define("fridge-status-card", FridgeStatusCard);
if (!customElements.get("fridge-status-card-editor")) customElements.define("fridge-status-card-editor", FridgeStatusCardEditor);
window.customCards = window.customCards || [];
if (!window.customCards.find(c => c.type === "fridge-status-card")) {
  window.customCards.push({
    type: "fridge-status-card",
    name: "Fridge Status Card",
    description: "Fridges in one card: door, freezer and fridge temperatures with steppers, express freeze, power and filters due.",
    preview: true,
    documentationURL: "https://github.com/mycrouch/fridge-status-card",
  });
}
