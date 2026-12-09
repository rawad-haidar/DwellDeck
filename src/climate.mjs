// Climate page: what is running first (with one action to turn everything off), the heating system beside it,
// then the air conditioners, floor heating, scenes and history.
import {ROOM_COLORS} from './rooms.mjs';
import {touchSafe} from './util.mjs';

const CL_C = ROOM_COLORS;
const CLIMATE_TOP = 320;
const clHeading = (text, icon) => ({type: 'heading', heading: text, icon, heading_style: 'title'});

// Runs inside a button-card template: house temperature, what is heating or cooling, and a two-tap
// "turn all off". Self-contained: serialised with toString.
function dwellClimateStatus(states, cfg) {
  const esc = v => String(v).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
  window.__dwellClimate = window.__dwellClimate || {
    hass: () => document.querySelector('home-assistant')?.hass,
    info(el) { el.dispatchEvent(new CustomEvent('hass-more-info', {detail: {entityId: el.dataset.entity}, bubbles: true, composed: true})); },
    // First tap asks, second tap within four seconds turns everything off.
    off(el) {
      if (el.dataset.armed !== '1') {
        el.dataset.armed = '1'; el.textContent = 'Tap again to turn all off';
        clearTimeout(el._t); el._t = setTimeout(() => { el.dataset.armed = ''; el.textContent = el.dataset.label; }, 4000);
        return;
      }
      clearTimeout(el._t); el.dataset.armed = ''; el.textContent = 'Turning off…';
      const ids = JSON.parse(el.dataset.ids);
      const hass = this.hass();
      Promise.all([
        ids.climate.length ? hass?.callService('climate', 'turn_off', {entity_id: ids.climate}) : null,
        ids.other.length ? hass?.callService('homeassistant', 'turn_off', {entity_id: ids.other}) : null
      ]).finally(() => { el.textContent = el.dataset.label; });
    }
  };
  const running = id => {
    const e = states[id];
    if (!e || ['unavailable', 'unknown'].includes(e.state)) return false;
    if (id.startsWith('climate.')) {
      const a = e.attributes?.hvac_action;
      return a ? !['off', 'idle'].includes(a) : e.state !== 'off';
    }
    return e.state === 'on';
  };
  const on = cfg.climates.filter(id => states[id] && !['off', 'unavailable', 'unknown'].includes(states[id].state));
  const heatOn = cfg.heating.filter(running);
  const temps = cfg.climates.map(id => Number(states[id]?.attributes?.current_temperature)).filter(Number.isFinite);
  const inside = temps.length ? (temps.reduce((a, b) => a + b, 0) / temps.length) : null;
  const w = cfg.weather && states[cfg.weather];
  const outside = Number(w?.attributes?.temperature);
  const unit = states[cfg.climates[0]]?.attributes?.temperature_unit || '°C';
  const name = id => states[id]?.attributes?.friendly_name || id.split('.')[1].replaceAll('_', ' ');
  const mode = e => {
    const a = e.attributes?.hvac_action, m = e.state;
    const word = a === 'cooling' ? 'Cooling' : a === 'heating' ? 'Heating' : a === 'drying' ? 'Drying' : a === 'fan' ? 'Fan' : a === 'idle' ? 'Idle'
      : m === 'cool' ? 'Cool' : m === 'heat' ? 'Heat' : m === 'dry' ? 'Dry' : m === 'fan_only' ? 'Fan' : m === 'heat_cool' || m === 'auto' ? 'Auto' : m;
    const icon = /cool/i.test(word) ? 'mdi:snowflake' : /heat/i.test(word) ? 'mdi:fire' : /dry/i.test(word) ? 'mdi:water-percent' : /fan/i.test(word) ? 'mdi:fan' : 'mdi:thermostat';
    return {word, icon, tone: /heat/i.test(word) ? 'heat' : /cool/i.test(word) ? 'cool' : 'other'};
  };
  const row = id => {
    // A heating thermostat with a floor average shows the floor's temperature.
    const avg = cfg.floorOf?.[id] ? Number(states[cfg.floorOf[id]]?.state) : NaN;
    const e = states[id], m = mode(e), cur = Number.isFinite(avg) ? avg.toFixed(1) : e.attributes?.current_temperature, set = e.attributes?.temperature;
    return `<button class="row" data-entity="${id}" onclick="event.stopPropagation();window.__dwellClimate.info(this)"><ha-icon icon="${m.icon}" class="${m.tone}"></ha-icon>
      <span class="nm">${esc(name(id))}</span><span class="md ${m.tone}">${esc(m.word)}</span><span class="tp">${cur ?? '—'}° <span class="ar">→</span> ${set ?? '—'}°</span></button>`;
  };
  const heatRow = id => `<button class="row" data-entity="${id}" onclick="event.stopPropagation();window.__dwellClimate.info(this)"><ha-icon icon="mdi:fire" class="heat"></ha-icon>
    <span class="nm">${esc(name(id))}</span><span class="md heat">On</span><span class="tp"></span></button>`;
  const ids = {climate: on, other: heatOn.filter(id => !id.startsWith('climate.'))};
  const anything = on.length || heatOn.length;
  const label = 'Turn everything off';
  return `<style>
    .cs{display:grid;gap:16px;text-align:left}
    .top{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 24px}
    .big{font-size:44px;line-height:1;font-weight:600;letter-spacing:-1px;color:${cfg.c.text};font-variant-numeric:tabular-nums}
    .lbl{font-size:14px;color:${cfg.c.muted};margin-bottom:6px}
    .out{font-size:14px;color:${cfg.c.muted};margin-top:6px}
    .fl{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}
    .flc{all:unset;cursor:pointer;display:flex;align-items:baseline;gap:6px;padding:5px 10px;border-radius:10px;background:rgba(0,0,0,.18);border:1px solid ${cfg.c.line};font-size:13px;color:${cfg.c.muted}}
    .flc b{font-size:15px;font-weight:600;color:${cfg.c.text};font-variant-numeric:tabular-nums}
    .flc:focus-visible{outline:2px solid ${cfg.c.onText};outline-offset:2px}
    .vl{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13px;color:${cfg.c.muted}}
    .vlc{all:unset;cursor:pointer;display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:10px;background:rgba(0,0,0,.18);border:1px solid ${cfg.c.line};color:${cfg.c.muted}}
    .vlc.open{color:${cfg.c.onText};border-color:${cfg.c.on};background:rgba(213,167,76,.12)}
    .vlc i{width:8px;height:8px;border-radius:50%;background:currentColor;opacity:.35}.vlc.open i{opacity:1}
    .sum{display:flex;flex-wrap:wrap;gap:8px}
    .pill{display:flex;align-items:center;gap:8px;height:38px;padding:0 14px;border-radius:999px;font-size:14px;color:${cfg.c.muted};background:rgba(0,0,0,.18);border:1px solid ${cfg.c.line}}
    .pill.on{color:${cfg.c.onText};border-color:${cfg.c.on};background:rgba(213,167,76,.12)}
    .pill ha-icon,.row ha-icon{--mdc-icon-size:18px;width:18px;height:18px;display:block}
    .list{display:grid;gap:4px;max-height:${cfg.listHeight}px;overflow-y:auto}
    .row{all:unset;box-sizing:border-box;display:grid;grid-template-columns:22px minmax(0,1fr) auto auto;align-items:center;gap:10px;min-height:44px;padding:0 12px;border-radius:12px;background:rgba(0,0,0,.18);cursor:pointer;font-size:14px}
    .nm{color:${cfg.c.text};white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .md{font-weight:600}
    .tp{color:${cfg.c.text};font-variant-numeric:tabular-nums;min-width:84px;text-align:right}
    .ar{color:${cfg.c.muted}}
    .cool{color:#8fc8e8}.heat{color:#f0a36b}.other{color:${cfg.c.onText}}
    .none{display:flex;align-items:center;gap:10px;min-height:44px;padding:0 12px;border-radius:12px;background:rgba(0,0,0,.18);color:${cfg.c.muted};font-size:14px}
    .alloff{all:unset;cursor:pointer;height:38px;padding:0 14px;border-radius:999px;font-size:14px;font-weight:600;color:${cfg.c.text};border:1px solid ${cfg.c.line};background:rgba(255,255,255,.04)}
    .alloff[data-armed="1"]{color:#fff;border-color:${cfg.c.alert};background:rgba(255,120,133,.22)}
    .row:focus-visible,.alloff:focus-visible{outline:2px solid ${cfg.c.onText};outline-offset:2px}
  </style><div class="cs">
    <div class="top"><div><div class="lbl">Inside, average of ${temps.length} rooms</div><div class="big">${inside === null ? '—' : inside.toFixed(1) + '°'}</div>
      ${Number.isFinite(outside) ? `<div class="out">Outside ${Math.round(outside)}°</div>` : ''}
      ${(cfg.floors || []).length ? `<div class="fl">${cfg.floors.map(f => {
        const v = Number(states[f.id]?.state);
        return `<button class="flc" data-entity="${f.id}" aria-label="${esc(f.name)} ${Number.isFinite(v) ? v.toFixed(1) + '°' : 'no reading'}" onclick="event.stopPropagation();window.__dwellClimate.info(this)">${esc(f.name)} <b>${Number.isFinite(v) ? v.toFixed(1) + '°' : '—'}</b></button>`;
      }).join('')}</div>` : ''}</div>
      <div class="sum"><span class="pill${on.length ? ' on' : ''}"><ha-icon icon="mdi:air-conditioner"></ha-icon>${on.length ? on.length + ' of ' + cfg.climates.length + ' on' : 'All off'}</span>
        ${cfg.heating.length ? `<span class="pill${heatOn.length ? ' on' : ''}"><ha-icon icon="mdi:fire"></ha-icon>${heatOn.length ? 'Heating on' : 'Heating off'}</span>` : ''}
        ${anything ? `<button class="alloff" data-label="${label}" data-ids='${JSON.stringify(ids)}' onclick="event.stopPropagation();window.__dwellClimate.off(this)">${label}</button>` : ''}</div></div>
    ${(cfg.valves || []).length ? `<div class="vl"><span>Floor valves</span>${cfg.valves.map(v => {
      const open = states[v.id]?.state === 'on';
      return `<button class="vlc${open ? ' open' : ''}" data-entity="${v.id}" aria-label="${esc(v.name)} valve ${open ? 'open' : 'closed'}" onclick="event.stopPropagation();window.__dwellClimate.info(this)"><i></i>${esc(v.name)} · ${open ? 'open' : 'closed'}</button>`;
    }).join('')}</div>` : ''}
    <div class="list">${anything ? [...on.map(row), ...heatOn.filter(id => !id.startsWith('climate.') && !(cfg.valves || []).some(v => v.id === id)).map(heatRow)].join('')
      : `<div class="none"><ha-icon icon="mdi:power-sleep"></ha-icon>Nothing is heating or cooling.</div>`}</div>
  </div>`;
}

function climateStatusCard(cfg) {
  return {
    type: 'custom:button-card', show_name: false, show_icon: false, show_state: false, show_label: false,
    tap_action: {action: 'none'}, hold_action: {action: 'none'}, variables: {dwell_static: true},
    triggers_update: [...new Set([...cfg.climates, ...cfg.heating, ...(cfg.weather ? [cfg.weather] : []), ...(cfg.floors || []).map(f => f.id), ...Object.values(cfg.floorOf || {})])],
    custom_fields: {status: touchSafe(`(${dwellClimateStatus.toString()})(states, ${JSON.stringify(cfg)})`)},
    styles: {
      // At least as tall as the Heating column, and taller when the floors, valves and running list need it,
      // so nothing is cut off at the bottom.
      card: [{padding: '20px 22px'}, {'min-height': `${CLIMATE_TOP}px`}, {height: 'auto'}, {'box-sizing': 'border-box'}, {'border-radius': '20px'},
        {background: `linear-gradient(135deg,${CL_C.surface},${CL_C.card})`}, {border: `1px solid ${CL_C.line}`}, {'box-shadow': 'none'}, {cursor: 'default'}],
      grid: [{'grid-template-areas': '"status"'}, {'grid-template-columns': '1fr'}, {'align-content': 'start'}],
      custom_fields: {status: [{width: '100%'}, {'pointer-events': 'auto'}]}
    },
    grid_options: {columns: 'full', rows: 'auto'}
  };
}

// Runs inside a button-card template (`card` is the button-card element): climate history for a picked range.
// Top: each room's temperature as a line (tap a name to hide it, hover for values). Below: an activity timeline,
// one row per air conditioner, thermostat and heating device, coloured by what it was doing.
// Self-contained: serialised with toString.
function dwellClimateHistory(card, hass, cfg) {
  const all = window.__dwellClimHist = window.__dwellClimHist || {};
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const st = all.c = all.c || {range: store?.getItem('dwelldeck-climate-range') || 'today', from: '', data: null, loading: false, asked: '', hidden: []};
  const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['24h', 'Last 24 hours'], ['2d', 'Last 2 days'], ['3d', 'Last 3 days'], ['7d', 'Last week'], ['custom', 'Pick a day']];
  const esc = v => String(v).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
  const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const span = () => {
    const now = new Date(), today = day0(now);
    if (st.range === 'today') return [today, now];
    if (st.range === 'yesterday') return [new Date(today - 86400000), today];
    if (st.range === '24h') return [new Date(now - 86400000), now];
    if (st.range === 'custom' && st.from) { const f = day0(st.from + 'T00:00'); return [f, new Date(Math.min(+f + 86400000, +now))]; }
    const days = Number.parseInt(st.range, 10) || 1;
    return [new Date(today - (days - 1) * 86400000), now];
  };
  const name = id => cfg.names[id] || hass?.states?.[id]?.attributes?.friendly_name || id.split('.')[1].replaceAll('_', ' ');
  const draw = () => { const t = card?.shadowRoot?.querySelector('.chx'); if (t) t.outerHTML = render(); };
  const load = async () => {
    const [from, to] = span();
    const asked = `${st.range}|${st.from}|${Math.floor(Date.now() / 300000)}`;
    if (st.loading || st.asked === asked) return;
    Object.assign(st, {loading: true, asked});
    try {
      const res = await hass.callWS({type: 'history/history_during_period', start_time: from.toISOString(), end_time: to.toISOString(),
        entity_ids: [...cfg.climates, ...cfg.heating], minimal_response: false, no_attributes: false, significant_changes_only: false});
      const rows = {};
      for (const id of [...cfg.climates, ...cfg.heating]) {
        let attrs = {};
        rows[id] = (res[id] || []).map(item => {
          attrs = item.a || item.attributes || attrs;
          const t = item.lu !== undefined ? item.lu * 1000 : item.lc !== undefined ? item.lc * 1000 : Date.parse(item.last_updated || item.last_changed);
          return {t: Math.max(+from, t), state: item.s ?? item.state, temp: Number(attrs.current_temperature), action: attrs.hvac_action};
        }).filter(row => Number.isFinite(row.t));
      }
      st.data = {from: +from, to: +to, rows, error: ''};
    } catch (e) {
      st.data = {error: 'Could not read the history: ' + (e?.message || e?.code || 'unknown error')};
    }
    st.loading = false;
    draw();
  };
  window.__dwellClimHistLoad = load;
  window.__dwellClimHistUi = window.__dwellClimHistUi || {
    pick(el) {
      const s = window.__dwellClimHist.c; s.range = el.value;
      try { window.localStorage.setItem('dwelldeck-climate-range', el.value); } catch (e) { /* private mode */ }
      el.closest('.chx').querySelector('.custom').hidden = el.value !== 'custom';
      if (el.value !== 'custom') { s.asked = ''; window.__dwellClimHistLoad(); }
    },
    day(el) { const s = window.__dwellClimHist.c; s.from = el.value; if (s.from) { s.asked = ''; window.__dwellClimHistLoad(); } },
    toggle(el) {
      const s = window.__dwellClimHist.c, id = el.dataset.id;
      s.hidden = s.hidden.includes(id) ? s.hidden.filter(x => x !== id) : [...s.hidden, id];
      window.__dwellClimHistDraw?.();
    }
  };
  window.__dwellClimHistDraw = draw;
  const COLORS = ['#8fc8e8', '#f0a36b', '#b9a3e3', '#a8c49a', '#f2c14e', '#e88fa8', '#7fd1c1', '#c9b38f', '#9fb6d6', '#d6e6c9'];
  const fmt = (t, withDay) => {
    const d = new Date(t), time = d.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
    return withDay ? d.toLocaleDateString([], {weekday: 'short', day: 'numeric', month: 'short'}) + ', ' + time : time;
  };
  // What a device was doing, as a colour and a word.
  const activity = (id, row) => {
    const s = row.state;
    if (['unavailable', 'unknown'].includes(s)) return {word: 'Unavailable', color: '#4a5360'};
    if (!id.startsWith('climate.')) return s === 'on' ? {word: 'On', color: '#f2c14e'} : null;
    const a = row.action, m = a && a !== 'idle' && a !== 'off' ? a : s;
    if (s === 'off' || a === 'off') return null;
    if (/cool/.test(m)) return {word: 'Cooling', color: '#8fc8e8'};
    if (/heat_cool|auto/.test(m)) return {word: 'Auto', color: '#b9a3e3'};
    if (/heat/.test(m)) return {word: 'Heating', color: '#f0a36b'};
    if (/dry/.test(m)) return {word: 'Drying', color: '#7fd1c1'};
    if (/fan/.test(m)) return {word: 'Fan', color: '#a8c49a'};
    if (a === 'idle') return {word: 'On, idle', color: '#6b7682'};
    return {word: 'On', color: '#c9b38f'};
  };
  const render = () => {
    const d = st.data;
    const bar = `<div class="hb"><select class="rg" aria-label="Dates" onchange="event.stopPropagation();window.__dwellClimHistUi.pick(this)">${RANGES.map(([v, l]) => `<option value="${v}"${v === st.range ? ' selected' : ''}>${l}</option>`).join('')}</select>
      <span class="custom"${st.range === 'custom' ? '' : ' hidden'}><input class="day" type="date" value="${st.from}" aria-label="Day" onchange="event.stopPropagation();window.__dwellClimHistUi.day(this)"></span>${st.loading && d ? '<span class="busy">Updating…</span>' : ''}</div>`;
    if (!d) return `<div class="chx">${bar}<div class="msg">Loading history…</div></div>`;
    if (d.error) return `<div class="chx">${bar}<div class="msg">${esc(d.error)}</div></div>`;
    const W = 1000, L = 44, R = 10, span = d.to - d.from || 1, multiDay = span > 26 * 3600000;
    const x = t => L + (W - L - R) * (t - d.from) / span;
    // Time ticks: hours for a day, days beyond.
    const ticks = [];
    const stepH = multiDay ? 24 : span > 12 * 3600000 ? 3 : 1;
    const first = new Date(d.from); first.setMinutes(0, 0, 0); if (multiDay) first.setHours(0);
    for (let t = +first; t <= d.to; t += stepH * 3600000) if (t >= d.from) ticks.push(t);
    const tickText = t => multiDay ? new Date(t).toLocaleDateString([], {weekday: 'short', day: 'numeric'}) : fmt(t);
    // Temperature lines.
    const lines = cfg.climates.map((id, k) => ({id, color: COLORS[k % COLORS.length], pts: (d.rows[id] || []).filter(r => Number.isFinite(r.temp))})).filter(l => l.pts.length);
    const shown = lines.filter(l => !st.hidden.includes(l.id));
    const temps = shown.flatMap(l => l.pts.map(p => p.temp));
    let lo = Math.floor(Math.min(...temps, 99) - 1), hi = Math.ceil(Math.max(...temps, -99) + 1);
    if (!temps.length) { lo = 15; hi = 30; }
    const H = 260, T = 10, B = 24, y = v => T + (H - T - B) * (hi - v) / (hi - lo);
    const valueAt = (pts, t) => { let v = null; for (const p of pts) { if (p.t > t) break; v = p.temp; } return v; };
    const step = l => {
      const pts = l.pts.map(p => ({...p}));
      pts.push({t: d.to, temp: pts[pts.length - 1].temp});
      return pts.map((p, i) => (i ? `L${x(p.t).toFixed(1)},${y(pts[i - 1].temp).toFixed(1)} ` : 'M') + `${x(p.t).toFixed(1)},${y(p.temp).toFixed(1)}`).join(' ');
    };
    const yTicks = [...new Set([lo, Math.round((lo + hi) / 2), hi])];
    const grid = yTicks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="${cfg.c.line}"/><text x="${L - 6}" y="${(y(v) + 4).toFixed(1)}" text-anchor="end">${v}°</text>`).join('')
      + ticks.map(t => `<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${T}" y2="${H - B}" stroke="${cfg.c.line}" stroke-opacity=".5"/><text x="${x(t).toFixed(1)}" y="${H - 6}" text-anchor="middle">${tickText(t)}</text>`).join('');
    const COLS = 120;
    const hover = shown.length ? [...Array(COLS).keys()].map(i => {
      const t = d.from + span * (i + 0.5) / COLS, cx = x(t);
      const rows = [fmt(t, multiDay), ...shown.map(l => `${name(l.id)}: ${valueAt(l.pts, t) ?? '—'}°`)];
      const bw = Math.max(...rows.map(r => r.length)) * 6.6 + 16, bh = rows.length * 15 + 10, bx = cx + 10 + bw > W ? cx - 10 - bw : cx + 10;
      return `<g class="hv"><rect class="hit" x="${(L + (W - L - R) * i / COLS).toFixed(1)}" y="${T}" width="${((W - L - R) / COLS).toFixed(1)}" height="${H - T - B}"/>
        <g class="tip"><line x1="${cx.toFixed(1)}" x2="${cx.toFixed(1)}" y1="${T}" y2="${H - B}" stroke="${cfg.c.muted}" stroke-dasharray="3 3"/>
        ${shown.map(l => { const v = valueAt(l.pts, t); return v === null ? '' : `<circle cx="${cx.toFixed(1)}" cy="${y(v).toFixed(1)}" r="3.5" fill="${l.color}"/>`; }).join('')}
        <rect x="${bx.toFixed(1)}" y="${T + 2}" width="${bw.toFixed(1)}" height="${bh}" rx="6" fill="#0d141c" stroke="${cfg.c.line}"/>
        ${rows.map((r, j) => `<text class="${j ? 'tv' : 'th'}" x="${(bx + 8).toFixed(1)}" y="${T + 18 + j * 15}">${esc(r)}</text>`).join('')}</g></g>`;
    }).join('') : '';
    const legend = `<div class="lg">${lines.map(l => `<button class="lgi${st.hidden.includes(l.id) ? ' off' : ''}" data-id="${l.id}" onclick="event.stopPropagation();window.__dwellClimHistUi.toggle(this)"><i style="background:${l.color}"></i>${esc(name(l.id))}</button>`).join('')}</div>`;
    const tempChart = lines.length ? `<div class="blk"><div class="tt">Room temperature</div>${legend}
      <svg viewBox="0 0 ${W} ${H}">${grid}${shown.map(l => `<path d="${step(l)}" fill="none" stroke="${l.color}" stroke-width="2.2" stroke-linejoin="round"/>`).join('')}${hover}</svg></div>` : '';
    // Activity timeline: one row per device.
    const devices = [...cfg.climates, ...cfg.heating].filter(id => (d.rows[id] || []).length);
    const RH = 30, TH = devices.length * RH + 24, LBL = 190;
    const tx = t => LBL + (W - LBL - R) * (t - d.from) / span;
    const seen = new Map();
    const rowsSvg = devices.map((id, k) => {
      // Readings in a row with the same activity become one bar.
      const runs = [];
      d.rows[id].forEach(r => {
        const a = activity(id, r), last = runs[runs.length - 1];
        if (last && (last.a?.word || '') === (a?.word || '')) return;
        if (last) last.end = r.t;
        runs.push({a, t: r.t, end: d.to});
      });
      const segs = runs.map(run => {
        const a = run.a;
        if (!a) return '';
        seen.set(a.word, a.color);
        const t1 = run.t, t2 = run.end;
        if (t2 <= t1) return '';
        return `<rect x="${tx(t1).toFixed(1)}" y="${k * RH + 6}" width="${Math.max(1.5, tx(t2) - tx(t1)).toFixed(1)}" height="${RH - 12}" rx="4" fill="${a.color}"><title>${esc(name(id))} · ${a.word} · ${fmt(t1, multiDay)} – ${fmt(t2, multiDay)}</title></rect>`;
      }).join('');
      return `<text class="rl" x="0" y="${k * RH + RH / 2 + 4}">${esc(name(id).length > 26 ? name(id).slice(0, 25) + '…' : name(id))}</text>
        <line x1="${LBL}" x2="${W - R}" y1="${k * RH + RH / 2}" y2="${k * RH + RH / 2}" stroke="${cfg.c.line}"/>${segs}`;
    }).join('');
    const tTicks = ticks.map(t => `<line x1="${tx(t).toFixed(1)}" x2="${tx(t).toFixed(1)}" y1="0" y2="${devices.length * RH}" stroke="${cfg.c.line}" stroke-opacity=".5"/><text x="${tx(t).toFixed(1)}" y="${TH - 6}" text-anchor="middle">${tickText(t)}</text>`).join('');
    const key = `<div class="lg">${[...seen].map(([word, color]) => `<span class="key"><i style="background:${color}"></i>${word}</span>`).join('')}</div>`;
    const timeline = devices.length ? `<div class="blk"><div class="tt">Activity</div>${key}<svg viewBox="0 0 ${W} ${TH}">${tTicks}${rowsSvg}</svg></div>` : '';
    return `<div class="chx">${bar}${tempChart}${timeline || ''}${!tempChart && !timeline ? '<div class="msg">No climate history for these dates.</div>' : ''}</div>`;
  };
  const style = `<style>
    .chx{display:grid;gap:14px;text-align:left}
    .hb{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
    .rg,.day{font:inherit;font-size:14px;color:${cfg.c.text};background:#101820;border:1px solid ${cfg.c.line};border-radius:10px;height:38px;padding:0 10px;color-scheme:dark}
    .custom[hidden]{display:none}
    .busy{font-size:13px;color:${cfg.c.muted}}
    .blk{padding:14px;border-radius:14px;background:rgba(0,0,0,.18);min-width:0}
    .tt{font-size:16px;font-weight:600;color:${cfg.c.text}}
    .lg{display:flex;flex-wrap:wrap;gap:4px 12px;margin:8px 0 6px;font-size:13px;color:${cfg.c.muted}}
    .lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;vertical-align:-1px}
    .lgi{all:unset;cursor:pointer;border-radius:8px;padding:3px 6px}
    .lgi:hover{background:rgba(255,255,255,.06)}
    .lgi.off{opacity:.45;text-decoration:line-through}
    .lgi.off i{background:transparent!important;outline:1.5px solid ${cfg.c.muted};outline-offset:-1.5px}
    .lgi:focus-visible,.rg:focus-visible,.day:focus-visible{outline:2px solid ${cfg.c.onText}}
    .blk svg{display:block;width:100%;height:auto}
    .blk text{font-size:12px;fill:${cfg.c.muted};font-family:inherit}
    .blk .rl{font-size:13px;fill:${cfg.c.text}}
    .hv .hit{fill:transparent}.hv .tip{display:none;pointer-events:none}.hv:hover .tip{display:inline}.hv:hover .hit{fill:rgba(255,255,255,.03)}
    .blk .th{font-size:12.5px;font-weight:600;fill:${cfg.c.text}}.blk .tv{font-size:12.5px;fill:${cfg.c.text}}
    .msg{padding:24px;text-align:center;color:${cfg.c.muted};font-size:14px}
  </style>`;
  if (hass?.callWS) setTimeout(() => load(), 0);
  return style + render();
}

function climateHistoryCard(cfg) {
  return {
    type: 'custom:button-card', show_name: false, show_icon: false, show_state: false, show_label: false,
    tap_action: {action: 'none'}, hold_action: {action: 'none'}, variables: {dwell_static: true},
    custom_fields: {history: touchSafe(`(${dwellClimateHistory.toString()})(this, hass, ${JSON.stringify(cfg)})`)},
    styles: {
      card: [{padding: '16px'}, {'border-radius': '20px'}, {background: `linear-gradient(135deg,${CL_C.surface},${CL_C.card})`}, {border: `1px solid ${CL_C.line}`}, {'box-shadow': 'none'}, {cursor: 'default'}],
      grid: [{'grid-template-areas': '"history"'}, {'grid-template-columns': '1fr'}],
      custom_fields: {history: [{width: '100%'}, {'min-width': '0'}, {'pointer-events': 'auto'}]}
    },
    grid_options: {columns: 'full', rows: 'auto'}
  };
}

// Floor average temperatures: sensors named like "Ground floor average temperature" (or listed under
// `climate_averages:`), lowest floor first.
export function floorAverages(config = {}, hass = {}) {
  const states = hass.states || {};
  // Set in the editor (Climate → Floor temperatures): one temperature per floor, in the order given.
  const floors = Array.isArray(config.climate_floors) ? config.climate_floors.map(f => f?.temperature).filter(id => states[id]) : [];
  if (floors.length) return [...new Set(floors)];
  const chosen = Array.isArray(config.climate_averages) ? config.climate_averages.filter(id => states[id]) : null;
  const found = chosen || Object.keys(states).filter(id => /^sensor\..*(floor.*average|average.*floor).*temperature/.test(id)
    && states[id].attributes?.device_class === 'temperature');
  const level = id => {
    const text = `${id} ${states[id]?.attributes?.friendly_name || ''}`.toLowerCase();
    if (/basement|underground/.test(text)) return -1;
    if (/ground/.test(text)) return 0;
    const m = text.match(/(\d+)\s*(?:st|nd|rd|th)?[\s_]*floor/);
    return m ? Number(m[1]) : 50;
  };
  return [...found].sort((a, b) => level(a) - level(b) || a.localeCompare(b));
}

export function designClimate(output, {hass = {}, config = {}} = {}) {
  const view = output.views.find(item => item.path === 'climate');
  if (!view?.sections?.length) return output;
  const cards = view.sections.flatMap(section => section.cards || []);
  const acTiles = cards.filter(card => card.type === 'tile' && card.entity?.startsWith('climate.'));
  const thermostats = cards.filter(card => card.type === 'thermostat');
  const scenes = cards.filter(card => card.type === 'tile' && card.entity?.startsWith('scene.'));
  const heating = cards.filter(card => card.type === 'tile' && /^(switch|input_boolean)\./.test(card.entity || ''));
  const history = cards.filter(card => card.type === 'history-graph');
  const used = new Set([...acTiles, ...thermostats, ...scenes, ...heating, ...history]);
  // The old live status list is replaced by the status card; anything else is kept.
  // The climate log card is left out too: the history card's activity rows show the same, more clearly.
  const rest = cards.filter(card => card.type !== 'heading' && !used.has(card) && card.name !== 'AC live status' && card.type !== 'logbook');
  const bound = id => typeof id === 'string' && !id.includes('.dwelldeck_slot_');
  const weather = output.views.flatMap(item => item.sections || []).flatMap(section => section.cards || []).map(card => card.entity).find(id => bound(id) && id.startsWith('weather.'));
  const climates = [...new Set([...acTiles, ...thermostats].map(card => card.entity).filter(bound))];
  // Each floor's average, by name: in the Climate now card and as tiles above the thermostats.
  const named = Object.fromEntries((Array.isArray(config.climate_floors) ? config.climate_floors : []).filter(f => f?.temperature && f?.name).map(f => [f.temperature, f.name]));
  const floorName = id => named[id] || (hass.states?.[id]?.attributes?.friendly_name || id).replace(/\s*average temperature$/i, '').replace(/^./, ch => ch.toUpperCase());
  const floors = floorAverages(config, hass).map(id => ({id, name: floorName(id)}));
  // Floor heating valves: a row of their own in Climate now, open or closed, named by their floor.
  const valves = heating.map(card => card.entity).filter(bound).filter(id => /valve/i.test(`${id} ${hass.states?.[id]?.attributes?.friendly_name || ''}`))
    .map(id => ({id, name: (hass.states?.[id]?.attributes?.friendly_name || id.split('.')[1].replaceAll('_', ' '))
      .replace(/electric\s*valve|valve/gi, '').replace(/\s+/g, ' ').trim() || 'Valve'}))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
  const status = climateStatusCard({climates, heating: heating.map(card => card.entity).filter(bound), weather: weather || null, floors, valves, floorOf: floorThermostatMap(config, hass),
    listHeight: 6 * 48, c: {text: CL_C.text, muted: CL_C.muted, line: CL_C.line, on: CL_C.on, onText: CL_C.onText, alert: CL_C.alert}});
  // The water tank heater gets its own card; the boiler and floor valves, which automations run, are
  // left out of the Heating buttons (they still show in Climate now and the history).
  // `heating_show_all: true` keeps every heating button.
  const tank = waterTankSetup(config, hass, heating.map(card => card.entity).filter(bound));
  const automatic = id => /valve|boiler|chedier|chaudi/i.test(`${id} ${hass.states?.[id]?.attributes?.friendly_name || ''}`);
  const heatingButtons = heating.filter(card => card.entity !== tank?.entity && (config.heating_show_all || !automatic(card.entity)));
  // Heating tiles fill the column beside the status card, one height each.
  // More than three: two across, so each stays a comfortable size.
  const across = heatingButtons.length > 3 ? 2 : 1, rows = Math.ceil(heatingButtons.length / across);
  const heatHeight = rows ? Math.max(56, Math.floor((CLIMATE_TOP - 8 * (rows - 1)) / rows)) : 56;
  for (const tile of heatingButtons) {
    tile.grid_options = {columns: 12 / across, rows: 'auto'};
    const css = `ha-card { height: ${heatHeight}px; box-sizing: border-box; display: flex; flex-direction: column; justify-content: center; border-radius: 16px; }`;
    tile.card_mod = {...(tile.card_mod || {}), style: `${tile.card_mod?.style || ''} ${css}`};
  }
  // Air conditioners and thermostats: three across on a wide screen, one per row on a phone.
  for (const tile of acTiles) tile.grid_options = {columns: 12, rows: 3};
  for (const card of thermostats) card.grid_options = {columns: 12, rows: 'auto'};
  // Six across on a wide screen, two across on a phone.
  for (const card of scenes) card.grid_options = {columns: 6, rows: 1};
  for (const card of history) card.grid_options = {columns: 'full', rows: 'auto'};

  const names = Object.fromEntries([...acTiles, ...thermostats, ...heating].filter(card => card.name && bound(card.entity) && !card.name.includes('__DWELLDECK'))
    .map(card => [card.entity, card.name]));
  for (const id of [...climates, ...heating.map(card => card.entity)]) if (!names[id] && hass.states?.[id]?.attributes?.friendly_name) names[id] = hass.states[id].attributes.friendly_name;
  const historyCard = (climates.length || heating.length) ? climateHistoryCard({climates, heating: heating.map(card => card.entity).filter(bound), names,
    c: {text: CL_C.text, muted: CL_C.muted, line: CL_C.line, onText: CL_C.onText}}) : history[0];
  const section = (items, span) => ({type: 'grid', ...(span ? {column_span: span} : {}), cards: items.filter(Boolean)});
  // Each floor's average temperature: three across on a wide screen, one per row on a phone.
  const averages = floors.map(({id, name}) => ({type: 'tile', entity: id, icon: 'mdi:home-thermometer-outline', name: name + ' average',
    grid_options: {columns: 4, rows: 1}}));
  view.sections = [
    section([clHeading('Climate now', 'mdi:home-thermometer'), status], 2),
    section([clHeading('Heating', 'mdi:water-boiler'), ...(tank ? [waterTankCard(tank)] : []), ...heatingButtons]),
    // AC scenes right above the air conditioners they start, in one row.
    section([clHeading('AC scenes', 'mdi:play-box-outline'), ...scenes], 3),
    section([clHeading('Air conditioners', 'mdi:air-conditioner'), ...acTiles], 3),
    section([clHeading('Floor temperatures', 'mdi:home-thermometer-outline'), ...averages], 3),
    section([clHeading('Thermostats', 'mdi:thermostat'), ...thermostats], 3),
    // Full width: room temperatures, and under them what each device was doing, one row each.
    section([clHeading('History', 'mdi:chart-timeline-variant'), historyCard, ...rest], 3)
  ].filter(item => item.cards.length > 1);
  view.max_columns = 3;
  return output;
}

// Runs inside a button-card template: a heating thermostat as a round dial, like Home Assistant's own,
// with its floor's average temperature in the middle instead of its own probe. Self-contained.
function dwellFloorThermostat(states, cfg) {
  const esc = v => String(v).replace(/[&<>"']/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[ch]));
  window.__dwellFloorStat = Object.assign(window.__dwellFloorStat || {}, {
    hass: () => document.querySelector('home-assistant')?.hass,
    mode(el) { this.hass()?.callService('climate', 'set_hvac_mode', {entity_id: el.dataset.entity, hvac_mode: el.dataset.to}); },
    step(el) {
      const hass = this.hass(), e = hass?.states?.[el.dataset.entity];
      if (!e) return;
      const step = Number(e.attributes.target_temp_step) || 1;
      const now = Number(el.dataset.set) || Number(e.attributes.temperature) || 20;
      const next = Math.min(Number(e.attributes.max_temp) || 35, Math.max(Number(e.attributes.min_temp) || 5, now + (el.dataset.dir === 'up' ? step : -step)));
      el.closest('.ft').querySelectorAll('[data-dir]').forEach(b => { b.dataset.set = next; });
      el.closest('.ft').querySelector('.sp').textContent = next + '°';
      clearTimeout(this._t);
      this._t = setTimeout(() => hass.callService('climate', 'set_temperature', {entity_id: el.dataset.entity, temperature: next}), 600);
    },
    info(el) { el.dispatchEvent(new CustomEvent('hass-more-info', {detail: {entityId: el.dataset.entity}, bubbles: true, composed: true})); }
  });
  const e = states[cfg.entity], a = states[cfg.average];
  const gone = !e || ['unavailable', 'unknown'].includes(e.state);
  const heating = !gone && e.state !== 'off';
  const floor = Number(a?.state), own = Number(e?.attributes?.current_temperature), set = Number(e?.attributes?.temperature);
  const name = cfg.name || e?.attributes?.friendly_name || cfg.entity;
  const lo = Number(e?.attributes?.min_temp) || 5, hi = Number(e?.attributes?.max_temp) || 35;
  // The dial: 270° from bottom-left to bottom-right, like Home Assistant's thermostat.
  const R = 80, C = 100, SWEEP = 270, START = 135;
  const frac = v => Math.min(1, Math.max(0, (v - lo) / (hi - lo || 1)));
  const pt = f => { const ang = (START + SWEEP * f) * Math.PI / 180; return [C + R * Math.cos(ang), C + R * Math.sin(ang)]; };
  const arc = (f0, f1) => { const [x0, y0] = pt(f0), [x1, y1] = pt(f1); return `M${x0.toFixed(1)} ${y0.toFixed(1)}A${R} ${R} 0 ${SWEEP * (f1 - f0) > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`; };
  const warm = '#f0a36b';
  const setF = Number.isFinite(set) ? frac(set) : null, nowF = Number.isFinite(floor) ? frac(floor) : null;
  const [sx, sy] = setF === null ? [0, 0] : pt(setF), [nx, ny] = nowF === null ? [0, 0] : pt(nowF);
  const action = gone ? 'Not available' : !heating ? 'Off' : Number.isFinite(floor) && Number.isFinite(set) && floor < set ? 'Heating' : 'Idle';
  const btn = `all:unset;box-sizing:border-box;cursor:pointer;display:grid;place-items:center;width:44px;height:44px;border-radius:50%;background:rgba(0,0,0,.2);border:1px solid ${cfg.c.line};color:${cfg.c.text}`;
  const icon = (n, size = 20) => `<ha-icon icon="${n}" style="--mdc-icon-size:${size}px;width:${size}px;height:${size}px;display:block"></ha-icon>`;
  return `<div class="ft" style="display:grid;gap:6px;text-align:center;color:${cfg.c.text};opacity:${gone ? .55 : 1}">
    <div style="display:flex;align-items:center;gap:10px;text-align:left">
      <button style="all:unset;cursor:pointer;flex:1;min-width:0;font-weight:600;font-size:15px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" data-entity="${cfg.entity}" onclick="event.stopPropagation();window.__dwellFloorStat.info(this)">${esc(name)}</button>
      <button style="all:unset;cursor:pointer;padding:6px 14px;border-radius:999px;font-size:13px;font-weight:600;${heating ? `color:${cfg.c.onText};background:rgba(213,167,76,.14);border:1px solid ${cfg.c.on}` : `color:${cfg.c.muted};background:rgba(0,0,0,.2);border:1px solid ${cfg.c.line}`}"
        aria-label="${heating ? 'Turn heating off' : 'Turn heating on'}" data-entity="${cfg.entity}" data-to="${heating ? 'off' : 'heat'}" ${gone ? 'disabled' : ''} onclick="event.stopPropagation();window.__dwellFloorStat.mode(this)">${heating ? 'Heat' : 'Off'}</button>
    </div>
    <div style="position:relative;width:100%;max-width:240px;margin:0 auto">
      <svg viewBox="0 0 200 190" style="width:100%;display:block" aria-hidden="true">
        <path d="${arc(0, 1)}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="14" stroke-linecap="round"/>
        ${setF !== null && heating ? `<path d="${arc(0, setF)}" fill="none" stroke="${warm}" stroke-opacity=".85" stroke-width="14" stroke-linecap="round"/>` : ''}
        ${setF !== null ? `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="9" fill="${heating ? warm : cfg.c.muted}" stroke="#1b1f24" stroke-width="3"/>` : ''}
        ${nowF !== null ? `<circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="4" fill="${cfg.c.text}"/>` : ''}
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;padding-bottom:14px">
        <div style="font-size:13px;color:${heating && action === 'Heating' ? warm : cfg.c.muted}">${action}</div>
        <div style="font-size:42px;line-height:1.05;font-weight:600;letter-spacing:-1px;font-variant-numeric:tabular-nums">${Number.isFinite(floor) ? floor.toFixed(1) + '°' : '—'}</div>
        <div style="font-size:12px;color:${cfg.c.muted}">${esc(cfg.label)}</div>
        <div style="font-size:12px;color:${cfg.c.muted}">${Number.isFinite(own) ? 'Panel ' + own + '°' : ''}</div>
      </div>
    </div>
    <div style="display:flex;align-items:center;justify-content:center;gap:14px;margin-top:-18px">
      <button style="${btn}" aria-label="Lower the setpoint" data-entity="${cfg.entity}" data-dir="down" data-set="${Number.isFinite(set) ? set : ''}" ${gone ? 'disabled' : ''} onclick="event.stopPropagation();window.__dwellFloorStat.step(this)">${icon('mdi:minus')}</button>
      <div style="min-width:56px"><div style="font-size:11px;color:${cfg.c.muted}">Set</div><div class="sp" style="font-size:22px;font-weight:600;font-variant-numeric:tabular-nums">${Number.isFinite(set) ? set : '—'}°</div></div>
      <button style="${btn}" aria-label="Raise the setpoint" data-entity="${cfg.entity}" data-dir="up" data-set="${Number.isFinite(set) ? set : ''}" ${gone ? 'disabled' : ''} onclick="event.stopPropagation();window.__dwellFloorStat.step(this)">${icon('mdi:plus')}</button>
    </div></div>`;
}

// Heating thermostats (not air conditioners) on a floor with an average temperature sensor: which average
// each one shows. Matched by floor (the thermostat's area), or set by hand as `floor_thermostats:`.
export function floorThermostatMap(config = {}, hass = {}) {
  const states = hass.states || {};
  const byHand = {...(config.floor_thermostats && typeof config.floor_thermostats === 'object' ? config.floor_thermostats : {})};
  // The editor's floors: each floor's thermostat reads that floor's temperature.
  for (const f of Array.isArray(config.climate_floors) ? config.climate_floors : []) if (f?.thermostat && f?.temperature) byHand[f.thermostat] = f.temperature;
  const averages = floorAverages(config, hass);
  const levelOf = id => {
    const text = `${id} ${states[id]?.attributes?.friendly_name || ''}`.toLowerCase();
    if (/ground/.test(text)) return 0;
    const m = text.match(/(\d+)\s*(?:st|nd|rd|th)?[\s_]*floor/);
    return m ? Number(m[1]) : null;
  };
  const byLevel = Object.fromEntries(averages.map(id => [levelOf(id), id]).filter(([level]) => level !== null));
  const map = {};
  for (const [id, s] of Object.entries(states)) {
    if (!id.startsWith('climate.')) continue;
    if (byHand[id]) { if (states[byHand[id]]) map[id] = byHand[id]; continue; }
    // Air conditioners keep their own reading: told apart by name, since some heating panels also
    // list cooling modes.
    const modes = s.attributes?.hvac_modes || [];
    const named = `${id} ${s.attributes?.friendly_name || ''}`;
    if (!modes.includes('heat') || /air[\s_-]*condition|\bac\b|_ac\b|\bsplit\b|\bhvac\b/i.test(named)) continue;
    const entry = hass.entities?.[id];
    const area = entry?.area_id || hass.devices?.[entry?.device_id]?.area_id;
    const floorId = hass.areas?.[area]?.floor_id;
    const level = floorId ? hass.floors?.[floorId]?.level : null;
    if (level !== null && level !== undefined && byLevel[level]) map[id] = byLevel[level];
  }
  return map;
}

// Every tile or thermostat card for a mapped heating thermostat becomes the floor thermostat card.
export function useFloorThermostats(output, config = {}, hass = {}) {
  const map = floorThermostatMap(config, hass);
  if (!Object.keys(map).length) return output;
  const states = hass.states || {};
  const named = Object.fromEntries((Array.isArray(config.climate_floors) ? config.climate_floors : []).filter(f => f?.temperature && f?.name).map(f => [f.temperature, f.name]));
  const label = id => {
    if (named[id]) return named[id];
    const name = (states[id]?.attributes?.friendly_name || id).replace(/\s*average temperature$/i, '');
    return name.charAt(0).toUpperCase() + name.slice(1) + ' average';
  };
  const visit = node => {
    if (Array.isArray(node)) { node.forEach(visit); return; }
    if (!node || typeof node !== 'object') return;
    if (['tile', 'thermostat'].includes(node.type) && map[node.entity]) {
      const entity = node.entity, layout = node.grid_options, name = node.name;
      const cfg = {entity, average: map[entity], label: label(map[entity]), name: typeof name === 'string' && !name.includes('__DWELLDECK') ? name : null,
        c: {text: CL_C.text, muted: CL_C.muted, line: CL_C.line, on: CL_C.on, onText: CL_C.onText}};
      for (const key of Object.keys(node)) delete node[key];
      Object.assign(node, {
        type: 'custom:button-card', entity, show_name: false, show_icon: false, show_state: false, show_label: false,
        tap_action: {action: 'none'}, hold_action: {action: 'more-info'}, triggers_update: [entity, map[entity]], variables: {dwell_static: true},
        custom_fields: {ft: touchSafe(`(${dwellFloorThermostat.toString()})(states, ${JSON.stringify(cfg)})`)},
        styles: {
          card: [{padding: '14px'}, {'border-radius': '18px'}, {background: `linear-gradient(135deg,${CL_C.surface},${CL_C.card})`}, {border: `1px solid ${CL_C.line}`}, {'box-shadow': 'none'}, {cursor: 'default'}],
          grid: [{'grid-template-areas': '"ft"'}, {'grid-template-columns': '1fr'}],
          custom_fields: {ft: [{width: '100%'}, {'pointer-events': 'auto'}]}
        },
        grid_options: layout ? {...layout, rows: 'auto'} : {columns: 12, rows: 'auto'}
      });
      return;
    }
    for (const value of Object.values(node)) visit(value);
  };
  visit(output);
  return output;
}

// Runs inside a button-card template: the water tank heater — reheating or not, time left on the
// reheat, whether the boiler is running, and one button to start or stop it. Self-contained.
function dwellWaterTank(states, cfg) {
  window.__dwellTank = Object.assign(window.__dwellTank || {}, {
    hass: () => document.querySelector('home-assistant')?.hass,
    toggle(el) {
      const id = el.dataset.entity, domain = id.split('.')[0];
      this.hass()?.callService(domain === 'input_boolean' ? 'input_boolean' : 'homeassistant', el.dataset.on === '1' ? 'turn_off' : 'turn_on', {entity_id: id});
    },
    info(el) { el.dispatchEvent(new CustomEvent('hass-more-info', {detail: {entityId: el.dataset.entity}, bubbles: true, composed: true})); }
  });
  const e = states[cfg.entity];
  const gone = !e || ['unavailable', 'unknown'].includes(e.state);
  const on = !gone && e.state === 'on';
  const since = e ? new Date(e.last_changed) : null;
  const time = t => t.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const left = on && since ? Math.max(0, Math.ceil((since.getTime() + cfg.minutes * 60000 - Date.now()) / 60000)) : 0;
  const done = on ? Math.min(1, 1 - left / cfg.minutes) : 0;
  const boiler = cfg.boiler && states[cfg.boiler]?.state === 'on';
  const line = gone ? 'Not available'
    : on ? `Reheating since ${time(since)} · ${left ? left + ' min left' : 'finishing'}`
    : since ? `Off since ${time(since)}` : 'Off';
  const icon = (n, s = 22) => `<ha-icon icon="${n}" style="--mdc-icon-size:${s}px;width:${s}px;height:${s}px;display:block"></ha-icon>`;
  return `<div style="display:grid;gap:12px;text-align:left;color:${cfg.c.text}">
    <div style="display:flex;align-items:center;gap:12px">
      <span style="display:grid;place-items:center;width:44px;height:44px;border-radius:14px;background:${on ? 'rgba(240,163,107,.16)' : 'rgba(0,0,0,.2)'};color:${on ? '#f0a36b' : cfg.c.muted}">${icon(on ? 'mdi:water-boiler' : 'mdi:water-boiler-off')}</span>
      <button style="all:unset;cursor:pointer;flex:1;min-width:0" data-entity="${cfg.entity}" onclick="event.stopPropagation();window.__dwellTank.info(this)">
        <div style="font-size:16px;font-weight:600">${cfg.name}</div>
        <div style="font-size:13px;color:${on ? cfg.c.onText : cfg.c.muted};margin-top:2px">${line}</div></button>
      <button style="all:unset;box-sizing:border-box;cursor:pointer;height:40px;padding:0 18px;border-radius:999px;font-size:14px;font-weight:600;${on ? `color:${cfg.c.text};background:rgba(255,255,255,.05);border:1px solid ${cfg.c.line}` : `color:#1b1f24;background:#f0a36b;border:1px solid #f0a36b`}"
        aria-label="${on ? 'Stop reheating the water tank' : 'Reheat the water tank now'}" data-entity="${cfg.entity}" data-on="${on ? 1 : 0}" ${gone ? 'disabled' : ''} onclick="event.stopPropagation();window.__dwellTank.toggle(this)">${on ? 'Stop' : 'Reheat now'}</button>
    </div>
    ${on ? `<div style="height:6px;border-radius:3px;background:rgba(0,0,0,.25);overflow:hidden"><div style="height:100%;width:${(done * 100).toFixed(0)}%;background:#f0a36b;border-radius:3px"></div></div>` : ''}
    ${cfg.boiler ? `<div style="display:flex;align-items:center;gap:8px;font-size:13px;color:${boiler ? cfg.c.onText : cfg.c.muted}">${icon('mdi:fire', 16)}${boiler ? 'Boiler running' : 'Boiler off'}</div>` : ''}
  </div>`;
}

// The water tank heater (an input_boolean or switch named like "water tank" or "water heater", or set
// as `water_tank:`), and the boiler beside it (named like "boiler" or "chaudière").
export function waterTankSetup(config = {}, hass = {}, candidates = null) {
  const states = hass.states || {};
  const ids = candidates || Object.keys(states).filter(id => /^(input_boolean|switch)\./.test(id));
  const text = id => `${id} ${states[id]?.attributes?.friendly_name || ''}`;
  const tank = (config.water_tank && states[config.water_tank] ? config.water_tank : null)
    || ids.find(id => /water[\s_]*tank|water[\s_]*heater|geyser|chauffe[\s_-]*eau/i.test(text(id)));
  if (!tank) return null;
  const boiler = config.water_tank_boiler && states[config.water_tank_boiler] ? config.water_tank_boiler
    : ids.find(id => id !== tank && /boiler|chedier|chaudi/i.test(text(id))) || null;
  const minutes = Number(config.water_tank_minutes) > 0 ? Number(config.water_tank_minutes) : 60;
  const name = (states[tank]?.attributes?.friendly_name || 'Water tank').replace(/\s*re-?heat$/i, '') || 'Water tank';
  return {entity: tank, boiler, minutes, name};
}

export function waterTankCard(setup) {
  const cfg = {...setup, c: {text: CL_C.text, muted: CL_C.muted, line: CL_C.line, on: CL_C.on, onText: CL_C.onText}};
  return {
    type: 'custom:button-card', entity: setup.entity, show_name: false, show_icon: false, show_state: false, show_label: false,
    tap_action: {action: 'none'}, hold_action: {action: 'more-info'}, triggers_update: [setup.entity, ...(setup.boiler ? [setup.boiler] : [])], variables: {dwell_static: true},
    // Redraw each minute while reheating, so the time left counts down.
    update_timer: 60,
    custom_fields: {tank: touchSafe(`(${dwellWaterTank.toString()})(states, ${JSON.stringify(cfg)})`)},
    styles: {
      card: [{padding: '16px'}, {'border-radius': '20px'}, {background: `linear-gradient(135deg,${CL_C.surface},${CL_C.card})`}, {border: `1px solid ${CL_C.line}`}, {'box-shadow': 'none'}, {cursor: 'default'}],
      grid: [{'grid-template-areas': '"tank"'}, {'grid-template-columns': '1fr'}],
      custom_fields: {tank: [{width: '100%'}, {'pointer-events': 'auto'}]}
    },
    grid_options: {columns: 12, rows: 'auto'}
  };
}
