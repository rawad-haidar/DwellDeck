// Generator card for the Energy page, laid out like DSE's own controller page: the states on the
// left, the front-panel buttons below. Built when generator sensors are found (named gen_…, as a
// DSE controller on Modbus usually is) or set under `generator:` in the strategy config.
//
//   generator:
//     name: DSE 6110 MKIII
//     mode: sensor.gen_control_mode        # DSE control mode register (0 Stop, 1 Auto, 2 Manual, …)
//     rpm / frequency / voltage / power / coolant / oil / fuel / battery / mains: sensor ids
//     stage: sensor.gen_engine_state       # optional: DSE engine operating state (GenComm page 5, offset 128)
//     status: sensor.gen_status_code       # optional: DSE state machine 1 state (GenComm page 3, offset 18, register 786)
//     status_codes: {9: Pre-start, 5: Cranking, 7: Running, 11: Stopping}   # its codes differ by model
//     warmup / cooldown: seconds the card shows "Warming up" / "Cooling down" without a stage sensor
//     scripts: {auto, manual, stop, start, mute, reset, on_load, off_load}: script ids
import {ROOM_COLORS} from './rooms.mjs';
import {touchSafe} from './util.mjs';

const GEN_C = ROOM_COLORS;
const GEN_PREFIX = '(?:gen|generator|genset|dse)';
// DSE GenComm control mode values.
// DSE GenComm engine operating state values (page 5, offset 128; 15 means not available).
export const DSE_ENGINE_STATES = {0: 'Engine stopped', 1: 'Pre-start', 2: 'Warming up', 3: 'Running', 4: 'Cooling down', 5: 'Engine stopped', 6: 'Post run'};
// DSE state machine 1 codes (register 786), read from a DSE controller during a run. Running (7)
// covers warm-up, load and cool-down, so those are still read from the engine's readings.
export const DSE_STATUS_CODES = {0: 'Engine at rest', 9: 'Pre-start', 5: 'Cranking', 7: 'Running', 11: 'Stopping'};
export const DSE_MODES = {0: 'Stop', 1: 'Auto', 2: 'Manual', 3: 'Test on load', 4: 'Auto, manual restore', 5: 'User mode', 6: 'Test off load'};
export const GENSET_BUTTONS = [
  ['auto', 'Auto', 'mdi:autorenew', 'Auto'],
  ['manual', 'Manual', 'mdi:hand-back-right-outline', 'Manual'],
  ['mute', 'Mute alarm', 'mdi:volume-off', null],
  ['off_load', 'To mains', 'mdi:transmission-tower', null],
  ['start', 'Start', 'mdi:power', null],
  ['stop', 'Stop', 'mdi:stop', 'Stop'],
  ['on_load', 'On load', 'mdi:engine', null],
  ['reset', 'Reset alarms', 'mdi:alarm-light-off-outline', null]
];
// Buttons that start, stop or move the load ask first.
const GEN_CONFIRM = {
  auto: 'Put the generator in Auto mode?', manual: 'Put the generator in Manual mode?',
  stop: 'Stop the generator (Stop mode)?', start: 'Start the generator? It must be in Manual mode.',
  on_load: 'Transfer the load to the generator?', off_load: 'Transfer the load back to mains?', reset: 'Reset the generator alarms?'
};

export function gensetSetup(config = {}, hass = {}) {
  const states = hass.states || {};
  const own = config.generator || {};
  const ids = Object.keys(states);
  const find = pattern => ids.find(id => pattern.test(id)) || null;
  const sensor = tail => find(new RegExp(`^sensor\\.${GEN_PREFIX}_(?:.*_)?${tail}$`));
  const script = name => find(new RegExp(`^script\\.${GEN_PREFIX}_${name}$`));
  // A sensor set in the editor wins; one cleared there (null) stays empty instead of being found again.
  const pick = (key, found) => key in own ? own[key] || null : found;
  const setup = {
    name: own.name || 'Generator',
    mode: pick('mode', sensor('control_mode')),
    rpm: pick('rpm', sensor('(?:engine_speed|rpm)')),
    frequency: pick('frequency', sensor('frequency')),
    voltage: pick('voltage', sensor('(?:l1_n_voltage|l1_voltage|output_voltage)')),
    // The controller's own output power wins; an inverter-side reading is the fallback and fills the history
    // from before the controller's sensor existed.
    power: pick('power', sensor('total_power') || sensor('(?:l1_)?power') || find(/^sensor\.(?:electric_)?generator_(?:.*_)?power$/)),
    powerBackup: own.power ? null : (sensor('total_power') || sensor('(?:l1_)?power')) && find(/^sensor\.(?:electric_)?generator_(?:.*_)?power$/) || null,
    coolant: pick('coolant', sensor('coolant_temp(?:erature)?')),
    oil: pick('oil', sensor('oil_pressure')),
    dieselLitres: find(/^input_number\.generator_diesel_litres$/),
    oilMinutes: find(/^input_number\.generator_oil_run_minutes$/),
    fuel: pick('fuel', sensor('fuel_level')),
    battery: pick('battery', sensor('battery_voltage')),
    // The mains the controller watches isn't always the inverter's grid input, so it is only set by hand.
    mains: pick('mains', sensor('mains_(?:l1_)?(?:n_)?voltage')),
    stage: pick('stage', sensor('(?:engine_)?(?:operating_)?state')),
    status: pick('status', sensor('(?:status|state)_code')),
    statusCodes: own.status_codes && typeof own.status_codes === 'object' ? own.status_codes : null,
    warmup: Number(own.warmup) > 0 ? Number(own.warmup) : 180,
    // The history graph's point interval and the history lines' interval, in minutes (DwellDeck setup).
    graphEvery: [1, 2, 5, 10, 15, 30, 60].includes(Number(own.graph_interval)) ? Number(own.graph_interval) : 1,
    historyEvery: [10, 15, 20, 30, 60, 120].includes(Number(own.history_interval)) ? Number(own.history_interval) : 30,
    cooldown: Number(own.cooldown) > 0 ? Number(own.cooldown) : 300,
    scripts: {
      auto: own.scripts?.auto ?? script('auto(?:_mode)?'), manual: own.scripts?.manual ?? script('manual(?:_mode)?'),
      stop: own.scripts?.stop ?? script('stop(?:_mode)?'), start: own.scripts?.start ?? script('start'),
      mute: own.scripts?.mute ?? script('mute(?:_alarms?)?'), reset: own.scripts?.reset ?? script('reset(?:_alarms?)?'),
      on_load: own.scripts?.on_load ?? script('on_load'), off_load: own.scripts?.off_load ?? script('off_load')
    }
  };
  // Only a generator that reports its mode or engine speed gets a card, unless it was turned off.
  if (own.show === false) return null;
  return setup.mode || setup.rpm ? setup : null;
}

// The live panel, drawn in the browser from live states (button-card custom field): what the engine
// is doing and every reading the controller gives, as tiles.
export function dwellGenset(states, cfg) {
  const num = id => { const v = Number(states[id]?.state); return id && Number.isFinite(v) ? v : null; };
  // DSE sends 32760-32767 instead of a reading: 32767 not fitted, 32766 above the sensor's range,
  // 32765 below it (a coolant colder than the sender's curve), 32764 sensor fault, 32763 bad data.
  const DSE_FLAGS = {32767: null, 32766: 'Over range', 32765: 'Below range', 32764: 'Sensor fault', 32763: 'No data', 32762: 'No data', 32761: 'No data', 32760: 'No data'};
  const flagged = v => v !== null && v >= 32760 && v <= 32767;
  const reading = id => { const v = num(id); return flagged(v) ? null : v; };
  const rpm = num(cfg.rpm), hz = num(cfg.frequency), volts = num(cfg.voltage), power = num(cfg.power), mains = num(cfg.mains);
  const modeValue = num(cfg.mode);
  const mode = modeValue === null ? (states[cfg.mode]?.state || '—') : (cfg.modes[modeValue] || `Mode ${modeValue}`);
  const running = (rpm !== null && rpm > 100) || (hz !== null && hz > 5);
  const loaded = power !== null && power > 50;
  const kw = w => w >= 1000 ? (w / 1000).toFixed(w >= 10000 ? 0 : 1) + ' kW' : Math.round(w) + ' W';
  // What the engine is doing right now. A stage sensor from the controller wins; without one the
  // stage is read from the engine speed, frequency and load: cranking, starting, warming up,
  // running, cooling down after the load came off, stopping.
  const now = Date.now();
  const mem = (typeof window !== 'undefined' && (window.__dwellGenStage = window.__dwellGenStage || {})) || {};
  // The start time is only known when this page saw the engine start, not when it opened mid-run.
  if (running && !mem.since) mem.since = mem.seen ? now : null;
  if (!running) mem.since = 0;
  mem.seen = true;
  const changed = id => { const t = Date.parse(states[id]?.last_changed || ''); return Number.isFinite(t) ? (now - t) / 1000 : null; };
  const guess = () => {
    if (!running) return 'Engine at rest';
    if (modeValue === 0) return 'Stopping';
    if (rpm !== null && rpm < 500 && (hz === null || hz < 20)) return 'Cranking';
    if ((hz !== null && hz < 45) || (hz === null && rpm !== null && rpm < 1300)) return 'Starting';
    if (loaded) return 'Running on load';
    // The load came off a short while ago, after the engine started: it is cooling down.
    const offFor = changed(cfg.power);
    if (power !== null && offFor !== null && offFor < cfg.cooldown && (!mem.since || offFor < (now - mem.since) / 1000)) return 'Cooling down';
    if (mem.since && (now - mem.since) / 1000 < cfg.warmup) return 'Warming up';
    const coolant = num(cfg.coolant);
    if (coolant === 32765 || (coolant !== null && coolant >= 0 && coolant < 40)) return 'Warming up';
    return 'Running off load';
  };
  const stageValue = states[cfg.stage]?.state;
  const stageNum = Number(stageValue);
  let status = guess();
  if (cfg.stage && stageValue !== undefined && !['unknown', 'unavailable', ''].includes(stageValue)) {
    const named = Number.isFinite(stageNum) ? cfg.engineStates[stageNum] : String(stageValue).replace(/_/g, ' ').replace(/^./, ch => ch.toUpperCase());
    // "Running" from the controller still says whether the load is on; cranking only shows from the readings.
    if (named === 'Running') status = ['Cranking', 'Starting', 'Running on load'].includes(status) ? status : 'Running off load';
    else if (named === 'Engine stopped') status = running ? status : 'Engine at rest';
    else if (named && !(named === 'Pre-start' && ['Cranking', 'Starting'].includes(status))) status = named;
  }
  // The controller's own status code (register 786): pre-start, cranking and stopping come straight
  // from it; while it says Running, the readings tell warm-up, load and cool-down apart.
  const code = states[cfg.status]?.state;
  const coded = cfg.status && code !== undefined ? (cfg.statusCodes || cfg.dseCodes)[code] : undefined;
  if (coded === 'Running') status = ['Engine at rest', 'Cranking'].includes(status) ? 'Starting' : status;
  else if (coded === 'Engine at rest') status = running ? status : 'Engine at rest';
  else if (coded) status = coded;
  const busy = ['Cranking', 'Starting', 'Warming up', 'Cooling down', 'Stopping', 'Pre-start', 'Post run'].includes(status);
  const chip = (text, on) => `<span style="padding:3px 9px;border-radius:999px;font-size:12px;font-weight:600;border:1px solid ${on ? cfg.c.onText : cfg.c.line};color:${on ? cfg.c.onText : cfg.c.muted};background:${on ? cfg.c.onBg : 'transparent'}">${text}</span>`;
  const dot = busy ? `<span style="display:inline-block;width:7px;height:7px;border-radius:50%;margin-right:6px;vertical-align:1px;background:${cfg.c.onText};animation:dwellGenPulse 1.2s ease-in-out infinite"></span>` : '';
  const chips = [chip(dot + status, running || busy), chip(`Mode · ${mode}`, false)];
  if (mains !== null) chips.push(chip(mains > 150 ? `Mains OK · ${Math.round(mains)} V` : 'Mains off', false));
  // Sensors reporting -1 aren't fitted on this generator: no tile for them.
  const tiles = [
    ['mdi:flash', 'Load', power === null ? null : power, v => kw(v), loaded],
    ['mdi:speedometer', 'Speed', rpm, v => `${Math.round(v)} rpm`, running],
    ['mdi:sine-wave', 'Output', volts, v => `${Math.round(v)} V`, running],
    ['mdi:current-ac', 'Frequency', hz, v => `${v.toFixed(1)} Hz`, running],
    ['mdi:thermometer', 'Coolant', num(cfg.coolant), v => v === 32765 ? 'Cold' : `${Math.round(v)} °C`, false],
    ['mdi:car-battery', 'Battery', reading(cfg.battery), v => `${v.toFixed(1)} V`, false],
    ['mdi:oil', 'Oil pressure', num(cfg.oil), v => `${Math.round(v)} kPa`, false],
    ['mdi:gas-station', 'Fuel', num(cfg.fuel), v => `${Math.round(v)} %`, false]
  ].map(([icon, label, v, show, on]) => flagged(v)
    ? [icon, label, DSE_FLAGS[v] === null ? null : v, value => (label === 'Coolant' && value === 32765) ? 'Cold' : DSE_FLAGS[value], on]
    : [icon, label, v, show, on])
    .filter(([, , v]) => v !== null && v >= 0);
  const tile = ([icon, label, value, show, on]) => `<div style="padding:8px 10px;border-radius:12px;border:1px solid ${on ? cfg.c.onText : cfg.c.line};background:${on ? cfg.c.onBg : 'rgba(0,0,0,.16)'};min-width:0">
    <div style="display:flex;align-items:center;gap:5px;color:${cfg.c.muted};font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><ha-icon icon="${icon}" style="--mdc-icon-size:14px;flex:none"></ha-icon>${label}</div>
    <div style="margin-top:3px;font-size:16px;font-weight:800;color:${on ? cfg.c.onText : cfg.c.text};white-space:nowrap">${show(value)}</div></div>`;
  return `<style>@keyframes dwellGenPulse{50%{opacity:.25}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style><div style="display:flex;align-items:center;gap:14px;text-align:left;flex-wrap:wrap">
      <div style="display:grid;place-items:center;width:42px;height:42px;border-radius:13px;background:${running ? cfg.c.onBg : 'rgba(0,0,0,.22)'};border:1px solid ${running ? cfg.c.onText : cfg.c.line}">
        <ha-icon icon="mdi:engine" style="--mdc-icon-size:24px;color:${running ? cfg.c.onText : cfg.c.muted}"></ha-icon></div>
      <div style="flex:1;min-width:160px"><div style="font-size:16px;font-weight:800;color:${cfg.c.text}">${cfg.name}</div>
        <div style="display:flex;flex-wrap:wrap;gap:5px;margin-top:4px">${chips.join('')}</div></div></div>
    <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(98px,1fr));gap:7px;margin-top:10px">${tiles.map(tile).join('')}</div>`;
}

// Generator history, read from the recorder: runs are the stretches with the engine turning (or
// output frequency); energy is the load integrated over time. No energy or hour counter is needed.
export function dwellGensetHistory(card, hass, cfg) {
  const all = window.__dwellGenHist = window.__dwellGenHist || {};
  const store = (() => { try { return window.localStorage; } catch (e) { return null; } })();
  const st = all.g = all.g || {range: store?.getItem('dwelldeck-generator-range') || 'today', data: null, loading: false, asked: ''};
  const RANGES = [['today', 'Today'], ['yesterday', 'Yesterday'], ['24h', 'Last 24 hours'], ['3d', 'Last 3 days'], ['7d', 'Last week'], ['10d', 'Last 10 days']];
  const day0 = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const span = () => {
    const now = new Date(), today = day0(now);
    if (st.range === 'today') return [today, now];
    if (st.range === 'yesterday') return [new Date(today - 86400000), today];
    if (st.range === '24h') return [new Date(now - 86400000), now];
    const days = Number.parseInt(st.range, 10) || 1;
    return [new Date(today - (days - 1) * 86400000), now];
  };
  const ids = [cfg.rpm, cfg.frequency, cfg.power, cfg.powerBackup, cfg.coolant, cfg.voltage].filter(Boolean);
  const draw = () => { const t = card?.shadowRoot?.querySelector('.gnh'); if (t) t.outerHTML = render(); };
  const load = async () => {
    const [from, to] = span();
    const asked = `${st.range}|${Math.floor(Date.now() / 120000)}`;
    if (st.loading || st.asked === asked) return;
    Object.assign(st, {loading: true, asked});
    try {
      const res = await hass.callWS({type: 'history/history_during_period', start_time: from.toISOString(), end_time: to.toISOString(),
        entity_ids: ids, minimal_response: true, no_attributes: true, significant_changes_only: false});
      const rows = {};
      for (const id of ids) rows[id] = (res[id] || []).map(item => ({
        t: Math.max(+from, item.lu !== undefined ? item.lu * 1000 : item.lc !== undefined ? item.lc * 1000 : Date.parse(item.last_updated || item.last_changed)),
        v: Number(item.s ?? item.state)})).filter(row => Number.isFinite(row.t))
        // DSE flags (32760-32767) aren't readings.
        .map(row => row.v >= 32760 && row.v <= 32767 ? {...row, v: NaN} : row);
      st.data = {from: +from, to: +to, rows, error: ''};
    } catch (e) {
      st.data = {error: 'Could not read the history: ' + (e?.message || e?.code || 'unknown error')};
    }
    st.loading = false;
    draw();
  };
  // The value a series had at time t (its last reading at or before t).
  const at = (series, t) => { let v = null; for (const row of series || []) { if (row.t > t) break; v = row.v; } return v; };
  // The controller's power, with the inverter-side reading before its first sample.
  const powerOf = d => {
    const own = d.rows[cfg.power] || [];
    const first = own.find(row => Number.isFinite(row.v))?.t ?? Infinity;
    return cfg.powerBackup ? (d.rows[cfg.powerBackup] || []).filter(row => row.t < first).concat(own.filter(row => row.t >= first)) : own;
  };
  // Average load in equal slots from a to b (each reading held until the next): one pass over the series.
  const slots = (series, a, b, size) => {
    const out = [];
    let i = 0, v = null;
    while (i < series.length && series[i].t <= a) { v = series[i].v; i++; }
    for (let s0 = a; s0 < b; s0 += size) {
      const s1 = Math.min(b, s0 + size);
      let t = s0, wh = 0, hot = null;
      while (i < series.length && series[i].t < s1) {
        if (Number.isFinite(v)) wh += Math.max(0, v) * (series[i].t - t) / 3600000;
        t = series[i].t; v = series[i].v; i++;
      }
      if (Number.isFinite(v)) wh += Math.max(0, v) * (s1 - t) / 3600000;
      out.push({t: s0, end: s1, wh, avg: s1 > s0 ? wh / ((s1 - s0) / 3600000) : 0});
    }
    return out;
  };
  const MIN = 60000, HALF = (cfg.historyEvery || 30) * MIN, EVERY = (cfg.graphEvery || 1) * MIN;
  const every = n => n === 60 ? 'Every hour' : n === 120 ? 'Every 2 hours' : `Every ${n} minutes`;
  const analyse = d => {
    // Only the controller's own reading marks a run: the inverter side also shows mains power.
    const own = d.rows[cfg.power] || [];
    const power = powerOf(d);
    // Running whenever the engine turns, there's output frequency, or the generator delivers power:
    // whichever the recorder has (a sensor added later only covers part of the history).
    const signals = [[d.rows[cfg.rpm], 100], [d.rows[cfg.frequency], 5], [own, 50]].filter(([rows]) => rows?.length);
    const times = [...new Set(signals.flatMap(([rows]) => rows.map(row => row.t)))].sort((a, b) => a - b);
    const index = signals.map(() => -1);
    const runs = [];
    let open = null;
    for (const t of times) {
      let on = false;
      signals.forEach(([rows, limit], i) => {
        while (index[i] + 1 < rows.length && rows[index[i] + 1].t <= t) index[i]++;
        const v = index[i] >= 0 ? rows[index[i]].v : null;
        if (Number.isFinite(v) && v > limit) on = true;
      });
      if (on && !open) open = {start: t};
      if (!on && open) { open.end = t; runs.push(open); open = null; }
    }
    if (open) { open.end = d.to; open.running = true; runs.push(open); }
    // Readings missing for a minute or two (a restart, a Modbus reload) don't split a run.
    for (let i = runs.length - 1; i > 0; i--) {
      if (runs[i].start - runs[i - 1].end <= 3 * MIN) { runs[i - 1].end = runs[i].end; runs[i - 1].running = runs[i].running; runs.splice(i, 1); }
    }
    for (const run of runs) {
      // Energy: the load held between readings, added up over the run.
      let wh = 0, peak = 0, sum = 0, n = 0;
      let last = {t: run.start, v: at(power, run.start) || 0};
      for (const row of power.filter(r => r.t > run.start && r.t < run.end).concat([{t: run.end, v: null}])) {
        const w = Number.isFinite(last.v) ? Math.max(0, last.v) : 0;
        wh += w * (row.t - last.t) / 3600000;
        if (row.v !== null && Number.isFinite(row.v)) { peak = Math.max(peak, row.v); sum += row.v; n++; }
        last = row;
      }
      peak = Math.max(peak, at(power, run.start) || 0);
      const coolant = (d.rows[cfg.coolant] || []).filter(r => r.t >= run.start && r.t <= run.end).map(r => r.v).filter(Number.isFinite);
      Object.assign(run, {kwh: wh / 1000, peak, avg: (run.end - run.start) ? wh / ((run.end - run.start) / 3600000) : 0, hot: coolant.length ? Math.max(...coolant) : null});
      // Every half hour of the run, on the clock (13:00, 13:30 …): average load, energy, hottest coolant.
      const cool = (d.rows[cfg.coolant] || []).filter(r => Number.isFinite(r.v));
      run.halves = [];
      for (let h0 = Math.floor(run.start / HALF) * HALF; h0 < run.end; h0 += HALF) {
        const a = Math.max(run.start, h0), b = Math.min(run.end, h0 + HALF);
        if (b - a < MIN) continue;
        const [slot] = slots(power, a, b, b - a);
        // The coolant only reports when it changes: the reading held at the start counts too.
        const c = cool.filter(r => r.t > a && r.t <= b).map(r => r.v).concat([at(cool, a)].filter(Number.isFinite));
        run.halves.push({from: a, to: b, kwh: (slot?.wh || 0) / 1000, avg: slot?.avg || 0, hot: c.length ? Math.max(...c) : null});
      }
    }
    return runs;
  };
  const time = t => new Date(t).toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});
  const date = t => new Date(t).toLocaleDateString([], {weekday: 'short', day: 'numeric', month: 'short'});
  const long = ms => { const m = Math.round(ms / 60000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
  const kw = w => w >= 1000 ? (w / 1000).toFixed(1) + ' kW' : Math.round(w) + ' W';
  const chart = (d, runs) => {
    const W = 1100, H = 170, L = 58, R = 12, T = 12, B = 28;
    const x = t => L + (t - d.from) / Math.max(1, d.to - d.from) * (W - L - R);
    const power = powerOf(d).filter(r => Number.isFinite(r.v));
    // The load averaged over every minute.
    const end = Math.min(d.to, Date.now());
    // The load averaged over every point (every minute unless setup says otherwise).
    const minutes = power.length ? slots(power, Math.floor(d.from / EVERY) * EVERY, end, EVERY) : [];
    const top = Math.max(1000, ...minutes.map(m => m.avg)) * 1.1;
    const y = v => T + (1 - v / top) * (H - T - B);
    const path = minutes.map((m, i) => `${i ? 'L' : 'M'}${x(Math.max(d.from, m.t + EVERY / 2)).toFixed(1)},${y(m.avg).toFixed(1)}`).join(' ');
    // A dot on every minute, for a day or less (longer ranges would only be a solid band of dots).
    const dots = minutes.length <= 1500 ? minutes.map(m => `<circle cx="${x(Math.max(d.from, m.t + EVERY / 2)).toFixed(1)}" cy="${y(m.avg).toFixed(1)}" r="1.6" fill="${cfg.c.onText}"/>`).join('') : '';
    const shade = runs.map(run => `<rect x="${x(run.start).toFixed(1)}" y="${T}" width="${Math.max(2, x(run.end) - x(run.start)).toFixed(1)}" height="${H - T - B}" fill="${cfg.c.on}" opacity=".55"/>`).join('');
    const ticks = [0, .5, 1].map(f => `<text x="${L - 6}" y="${(y(top / 1.1 * f) + 4).toFixed(1)}" text-anchor="end">${kw(top / 1.1 * f)}</text>`).join('');
    // A line every 30 minutes (every 6 hours past a day and a half), labelled every 2 hours (every day).
    const days = (d.to - d.from) > 36 * 3600000;
    const step = days ? 6 * 3600000 : HALF, label = days ? 24 * 3600000 : Math.max(2 * 3600000, HALF);
    const zone = new Date(d.from).getTimezoneOffset() * MIN;
    let grid = '', marks = '';
    for (let t = Math.ceil((d.from - zone) / step) * step + zone; t <= d.to; t += step) {
      if (t <= d.from || t >= d.to) continue;
      const major = ((t - zone) % label) === 0, px = x(t).toFixed(1);
      grid += `<line x1="${px}" y1="${T}" x2="${px}" y2="${H - B}" stroke="${cfg.c.line}" stroke-width="${major ? 1.2 : .7}" opacity="${major ? 1 : .55}"/>`;
      if (major && x(t) > L + 20 && x(t) < W - R - 20) marks += `<text x="${px}" y="${H - 6}" text-anchor="middle">${days ? date(t) : time(t)}</text>`;
    }
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Generator load over time">${shade}${grid}<line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${cfg.c.line}"/>
      ${path ? `<path d="${path}" fill="none" stroke="${cfg.c.onText}" stroke-width="1.4" stroke-linejoin="round"/>` : ''}${dots}${ticks}${marks}</svg>`;
  };
  const render = () => {
    const d = st.data;
    const pick = `<select class="rg" aria-label="Time range">${RANGES.map(([k, label]) => `<option value="${k}"${k === st.range ? ' selected' : ''}>${label}</option>`).join('')}</select>`;
    if (!d || st.loading && !d.rows) return `<div class="gnh">${pick}<div class="msg">Reading the generator history…</div></div>`;
    if (d.error) return `<div class="gnh">${pick}<div class="msg">${d.error}</div></div>`;
    const runs = analyse(d);
    const total = runs.reduce((s, r) => s + (r.end - r.start), 0), kwh = runs.reduce((s, r) => s + r.kwh, 0);
    const stat = (label, value) => `<div class="st"><div class="sl">${label}</div><div class="sv">${value}</div></div>`;
    const rows = runs.slice().reverse().map(run => `<div class="run"><div class="rt"><b>${date(run.start)}</b> · ${time(run.start)} → ${run.running ? '<span class="now">running</span>' : time(run.end)}</div>
      <div class="rm"><span>${long(run.end - run.start)}</span><span>${run.kwh.toFixed(1)} kWh</span><span>avg ${kw(run.avg)}</span><span>peak ${kw(run.peak)}</span>${run.hot !== null ? `<span>max ${Math.round(run.hot)} °C</span>` : ''}</div>
      ${run.halves.length > 1 ? `<details class="hv" data-run="${run.start}"${st.open?.[run.start] ? ' open' : ''}><summary>${every(cfg.historyEvery || 30)}</summary>${run.halves.map(h => `<div class="hr"><span>${time(h.from)} → ${time(h.to)}</span><span>avg ${kw(h.avg)}</span><span>${h.kwh.toFixed(1)} kWh</span>${h.hot !== null ? `<span>${Math.round(h.hot)} °C</span>` : '<span></span>'}</div>`).join('')}</details>` : ''}</div>`).join('');
    return `<div class="gnh">${pick}
      <div class="sts">${stat('Running time', total ? long(total) : '0 min')}${stat('Energy', kwh.toFixed(1) + ' kWh')}${stat('Starts', runs.length)}</div>
      <div class="blk">${chart(d, runs)}</div>
      ${rows ? `<div class="runs">${rows}</div>` : '<div class="msg">The generator didn\'t run in this period.</div>'}</div>`;
  };
  setTimeout(() => {
    const root = card?.shadowRoot;
    if (!root || root.__dwellGen) return;
    root.__dwellGen = true;
    // Keep a run's half-hour list open across redraws.
    root.addEventListener('toggle', event => {
      const el = event.target;
      if (!el?.classList?.contains('hv')) return;
      st.open = {...(st.open || {}), [el.dataset.run]: el.open};
    }, true);
    root.addEventListener('change', event => {
      if (!event.target?.classList?.contains('rg')) return;
      st.range = event.target.value;
      try { store?.setItem('dwelldeck-generator-range', st.range); } catch (e) { /* private mode */ }
      st.asked = '';
      load();
    });
  }, 0);
  const style = `<style>
    .gnh{display:grid;gap:10px;text-align:left;color:${cfg.c.text}}
    .rg{justify-self:start;font:inherit;color:${cfg.c.text};background:rgba(0,0,0,.2);border:1px solid ${cfg.c.line};border-radius:10px;padding:7px 10px}
    .sts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
    .st{padding:8px 12px;border-radius:12px;border:1px solid ${cfg.c.line};background:rgba(0,0,0,.16)}
    .sl{font-size:11.5px;color:${cfg.c.muted}}.sv{margin-top:2px;font-size:16px;font-weight:800}
    .hv{margin-top:6px;font-size:12.5px;color:${cfg.c.muted}}.hv summary{cursor:pointer;color:${cfg.c.text};font-weight:600}
    .hr{display:grid;grid-template-columns:minmax(110px,1.4fr) repeat(3,minmax(0,1fr));gap:8px;padding:4px 0;border-top:1px solid ${cfg.c.line};font-variant-numeric:tabular-nums}
    .blk svg{display:block;width:100%;height:auto;max-height:190px}.blk text{font-size:14px;fill:${cfg.c.muted};font-family:inherit}
    .runs{display:grid;gap:6px;max-height:210px;overflow:auto}
    .run{padding:7px 10px;border-radius:10px;border:1px solid ${cfg.c.line}}
    .rt{font-size:13px}.now{color:${cfg.c.onText};font-weight:700}
    .rm{display:flex;flex-wrap:wrap;gap:6px 14px;margin-top:4px;font-size:12.5px;color:${cfg.c.muted}}
    .msg{padding:20px;text-align:center;color:${cfg.c.muted};font-size:14px}
  </style>`;
  if (hass?.callWS) setTimeout(() => load(), 0);
  return style + render();
}

const gensetButton = (setup, [key, label, icon, mode]) => {
  const script = setup.scripts[key];
  if (!script) return null;
  const tone = key === 'start' ? '#3f9b4f' : key === 'stop' ? '#d24a3c' : null;
  // The current mode's button carries a dot, like the controller's own LED.
  const modeValue = Object.entries(DSE_MODES).find(([, name]) => name === mode)?.[0];
  const dot = mode && setup.mode ? `[[[ return Number(states['${setup.mode}']?.state) === ${modeValue} ? 'block' : 'none' ]]]` : 'none';
  return {
    type: 'custom:button-card', name: label, icon, show_state: false, variables: {dwell_static: true},
    triggers_update: setup.mode ? [setup.mode] : [],
    tap_action: {action: 'perform-action', perform_action: 'script.turn_on', target: {entity_id: script}, ...(GEN_CONFIRM[key] ? {confirmation: {text: GEN_CONFIRM[key]}} : {})},
    hold_action: {action: 'none'},
    custom_fields: {dot: ' '},
    styles: {
      card: [{padding: '4px 2px'}, {background: 'transparent'}, {border: 'none'}, {'box-shadow': 'none'}, {overflow: 'visible'}],
      grid: [{'grid-template-areas': '"i" "n"'}, {'grid-template-rows': '46px auto'}, {'justify-items': 'center'}, {gap: '3px'}],
      img_cell: [{width: '42px'}, {height: '42px'}, {'border-radius': '50%'}, {background: tone || 'rgba(255,255,255,.92)'},
        {border: `2px solid ${tone ? 'rgba(255,255,255,.35)' : GEN_C.line}`}],
      icon: [{width: '21px'}, {color: tone ? '#fff' : '#1b1f24'}],
      name: [{'font-size': '11px'}, {color: GEN_C.muted}, {'white-space': 'normal'}, {'line-height': '1.2'}],
      custom_fields: {dot: [{position: 'absolute'}, {top: '1px'}, {right: 'calc(50% - 25px)'}, {width: '11px'}, {height: '11px'},
        {'border-radius': '50%'}, {background: '#d24a3c'}, {border: '2px solid rgba(255,255,255,.85)'}, {display: dot}]}
    }
  };
};

const gensetWatched = setup => [setup.mode, setup.rpm, setup.frequency, setup.voltage, setup.power, setup.coolant, setup.oil, setup.fuel, setup.battery, setup.mains, setup.stage, setup.status].filter(Boolean);
const gensetCfg = setup => ({...setup, scripts: undefined, modes: DSE_MODES, engineStates: DSE_ENGINE_STATES, dseCodes: DSE_STATUS_CODES,
  c: {text: GEN_C.text, muted: GEN_C.muted, line: GEN_C.line, on: GEN_C.on, onBg: GEN_C.onBg, onText: GEN_C.onText}});

// The live state panel. On the Energy page it sits above the buttons; on Home it opens the Energy page.
export function gensetPanel(setup, path = null) {
  return {
    type: 'custom:button-card', show_name: false, show_icon: false, show_state: false, show_label: false,
    tap_action: path ? {action: 'navigate', navigation_path: path} : {action: 'none'}, hold_action: {action: 'none'},
    triggers_update: gensetWatched(setup), variables: {dwell_static: true},
    custom_fields: {genset: touchSafe(`(${dwellGenset.toString()})(states, ${JSON.stringify(gensetCfg(setup))})`)},
    styles: {
      card: [{padding: '12px'}, {'border-radius': path ? '20px' : '18px'}, {background: `linear-gradient(135deg,${GEN_C.surface},${GEN_C.card})`}, {border: `1px solid ${GEN_C.line}`}, {'box-shadow': 'none'}, {cursor: path ? 'pointer' : 'default'}],
      grid: [{'grid-template-areas': '"genset"'}, {'grid-template-columns': '1fr'}],
      custom_fields: {genset: [{width: '100%'}, {'pointer-events': path ? 'none' : 'auto'}]}
    },
    grid_options: {columns: 'full', rows: 'auto'}
  };
}

// Serialised into button-card. Only the two maintenance helpers can be written.
function dwellGenMaintenance(states, cfg) {
  const {diesel, oil, c} = cfg;
  const read = (source, id) => {
    const raw = source?.[id]?.state;
    return raw != null && String(raw).trim() && Number.isFinite(+raw) && +raw >= 0 ? +raw : null;
  };
  const duration = min => Math.floor(min / 60) + ' h ' + String(min % 60).padStart(2, '0') + ' min';
  window.__dwellGenMaintenance = Object.assign(window.__dwellGenMaintenance || {}, {
    async update(kind) {
      const id = kind === 'diesel' ? diesel : kind === 'oil' ? oil : null;
      if (!id || this.pending) return;
      const hass = document.querySelector('home-assistant')?.hass;
      const current = read(hass?.states, id);
      if (current === null) return window.alert('This reading is unavailable.');
      let value = 0;
      if (kind === 'diesel') {
        const input = window.prompt('Litres added to the tank (estimate now ' + current + ' L)');
        if (input == null) return;
        const raw = input.trim().replace(',', '.');
        const added = Number(raw);
        const max = Number(hass.states[id].attributes.max);
        value = Math.round((current + added) * 100) / 100;
        if (!/^\d+(?:\.\d{1,2})?$/.test(raw) || !Number.isFinite(value) || added <= 0 ||
            Math.abs(added * 20 - Math.round(added * 20)) > 1e-7 || value > max) {
          return window.alert('Enter positive litres in steps of 0.05 within the helper limit.');
        }
        if (!window.confirm('Add ' + added + ' L? New estimated total: ' + value + ' L.')) return;
      } else if (!window.confirm('Oil changed? Reset ' + duration(Math.round(current)) + ' of runtime to zero and start a new 200-hour interval?')) return;
      if (read(document.querySelector('home-assistant')?.hass?.states, id) !== current)
        return window.alert('The reading changed. Please try again.');
      this.pending = true;
      try {
        await hass.callService('input_number', 'set_value', {entity_id: id, value});
      } catch {
        window.alert('Could not save. Check the reading before trying again.');
      } finally {
        this.pending = false;
      }
    }
  });
  const litres = read(states, diesel);
  const minutes = Math.round(read(states, oil) ?? 0);
  const tile = (kind, label, value, detail, button, warning) => {
    const disabled = value === null;
    return `<div style="display:flex;flex-direction:column;gap:6px;min-width:0;opacity:${disabled ? .55 : 1}">
      <span style="font-size:13px;color:${c.muted}">${label}</span>
      <strong style="font-size:clamp(19px,5vw,32px);color:${warning ? c.alert : c.text};font-variant-numeric:tabular-nums">${value ?? '—'}</strong>
      <span style="flex:1;font-size:12px;color:${c.muted}">${disabled ? 'Unavailable' : detail}</span>
      <button type="button" ${disabled ? 'disabled' : ''} onclick="event.stopPropagation();window.__dwellGenMaintenance.update('${kind}')">${button}</button>
    </div>`;
  };
  return `<style>
    .dd-gen-service{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(136px,100%),1fr));gap:14px;white-space:normal;text-align:left}
    .dd-gen-service button{margin-top:6px;min-height:44px;border:1px solid ${c.line};border-radius:12px;color:${c.onText};background:${c.onBg};font-weight:600;font-family:inherit;font-size:14px;cursor:pointer}
    .dd-gen-service button:focus-visible{outline:2px solid ${c.on};outline-offset:2px}
    .dd-gen-service button:disabled{cursor:default}
  </style><div class="dd-gen-service">
    ${diesel ? tile('diesel', 'Diesel remaining', litres === null ? null : litres + ' L',
      (litres <= 60 ? 'Refill now · ' : 'Estimated · ') + duration(Math.round(litres * 20)) + ' left', 'Refill diesel', litres !== null && litres <= 60) : ''}
    ${oil ? tile('oil', 'Oil change in', read(states, oil) === null ? null : minutes >= 12000 ? 'Due now' : duration(12000 - minutes),
      duration(minutes) + ' of 200 h used', 'Reset oil hours', minutes >= 12000) : ''}
  </div>`;
}

// The Generator section: the state panel and a row of controller buttons.
export function gensetSection(setup) {
  const watched = gensetWatched(setup);
  const cfg = gensetCfg(setup);
  const panel = gensetPanel(setup);
  // After a button, the generator's sensors are read again at once (see installQuickRefresh).
  globalThis.__dwellFollowers = {...(globalThis.__dwellFollowers || {}),
    ...Object.fromEntries(Object.values(setup.scripts).filter(Boolean).map(script => [script, watched]))};
  const buttons = GENSET_BUTTONS.map(item => gensetButton(setup, item)).filter(Boolean);
  const cards = [{type: 'heading', heading: 'Generator', icon: 'mdi:engine', heading_style: 'title'}, panel];
    if (buttons.length) cards.push({type: 'grid', columns: 4, square: false, cards: buttons, grid_options: {columns: 'full'}});
  const {dieselLitres: diesel, oilMinutes: oil} = setup;
  if (diesel || oil) {
    const service = {diesel, oil, c: {...cfg.c, alert: GEN_C.alert}};
    cards.push({...panel, triggers_update: [diesel, oil].filter(Boolean),
      custom_fields: {genset: touchSafe(`(${dwellGenMaintenance.toString()})(states, ${JSON.stringify(service)})`)}});
  }
  // History: runs, running time and energy, worked out from the recorder (no counters needed).
  const historyCfg = {rpm: setup.rpm, frequency: setup.frequency, power: setup.power, powerBackup: setup.powerBackup, coolant: setup.coolant, voltage: setup.voltage,
    graphEvery: setup.graphEvery, historyEvery: setup.historyEvery, c: cfg.c};
  cards.push({type: 'heading', heading: 'Generator history', icon: 'mdi:history', heading_style: 'subtitle'}, {
    type: 'custom:button-card', show_name: false, show_icon: false, show_state: false, show_label: false,
    tap_action: {action: 'none'}, hold_action: {action: 'none'}, variables: {dwell_static: true}, triggers_update: [setup.rpm || setup.frequency].filter(Boolean),
    custom_fields: {history: touchSafe(`(${dwellGensetHistory.toString()})(this, hass, ${JSON.stringify(historyCfg)})`)},
    styles: {
      card: [{padding: '12px'}, {'border-radius': '18px'}, {background: `linear-gradient(135deg,${GEN_C.surface},${GEN_C.card})`}, {border: `1px solid ${GEN_C.line}`}, {'box-shadow': 'none'}, {cursor: 'default'}],
      grid: [{'grid-template-areas': '"history"'}, {'grid-template-columns': '1fr'}],
      custom_fields: {history: [{width: '100%'}, {'pointer-events': 'auto'}]}
    },
    grid_options: {columns: 'full', rows: 'auto'}
  });
  return {type: 'grid', column_span: 3, cards};
}
