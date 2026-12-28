import {test} from 'node:test';
import assert from 'node:assert/strict';
import {gensetSetup, gensetSection, dwellGenset, DSE_MODES} from '../src/genset.mjs';

const st = (state, unit) => ({state: String(state), attributes: unit ? {unit_of_measurement: unit} : {}});
const states = {
  'sensor.gen_control_mode': st(1), 'sensor.gen_engine_speed': st(0, 'rpm'), 'sensor.gen_frequency': st(0, 'Hz'),
  'sensor.gen_l1_n_voltage': st(0, 'V'), 'sensor.gen_coolant_temp': st(37, '°C'), 'sensor.gen_oil_pressure': st(-1, 'kPa'),
  'sensor.gen_fuel_level': st(-1, '%'), 'sensor.gen_battery_voltage': st(13.8, 'V'), 'sensor.electric_generator_power': st(0, 'W'),
  'sensor.inverter_master_grid_l1_voltage': st(5.9, 'V'),
  'sensor.gen_mains_voltage': st(231, 'V'),
  ...Object.fromEntries(['stop_mode', 'auto_mode', 'manual_mode', 'start', 'reset_alarms', 'mute_alarm', 'on_load', 'off_load'].map(n => [`script.gen_${n}`, st('off')]))
};

test('a DSE generator on Modbus is found by its gen_ names', () => {
  const setup = gensetSetup({}, {states});
  assert.equal(setup.mode, 'sensor.gen_control_mode');
  assert.equal(setup.rpm, 'sensor.gen_engine_speed');
  assert.equal(setup.voltage, 'sensor.gen_l1_n_voltage');
  assert.equal(setup.battery, 'sensor.gen_battery_voltage');
  assert.equal(setup.power, 'sensor.electric_generator_power');
  assert.equal(setup.mains, 'sensor.gen_mains_voltage', 'the controller\'s own mains reading, never the inverter\'s grid input');
  const {['sensor.gen_mains_voltage']: _, ...noMains} = states;
  assert.equal(gensetSetup({}, {states: noMains}).mains, null);
  assert.deepEqual(setup.scripts, {auto: 'script.gen_auto_mode', manual: 'script.gen_manual_mode', stop: 'script.gen_stop_mode', start: 'script.gen_start',
    mute: 'script.gen_mute_alarm', reset: 'script.gen_reset_alarms', on_load: 'script.gen_on_load', off_load: 'script.gen_off_load'});
  assert.equal(gensetSetup({}, {states: {'sensor.kitchen_temp': st(20)}}), null, 'no generator, no card');
  assert.equal(gensetSetup({generator: {name: 'DSE 6110', mode: 'sensor.other_mode'}}, {states}).mode, 'sensor.other_mode', 'settings win');
});

test('the live panel shows the state and every fitted reading as tiles', () => {
  const cfg = {...gensetSetup({}, {states}), modes: DSE_MODES, c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}};
  const html = dwellGenset(states, cfg);
  for (const text of ['Engine at rest', 'Mode · Auto', 'Mains OK · 231 V', '>Load<', '0 W', '0 rpm', '13.8 V', '37 °C', 'Frequency']) assert(html.includes(text), text);
  assert(!html.includes('Oil pressure') && !html.includes('>Fuel<'), 'sensors reporting -1 (not fitted) get no tile');
  const running = {...states, 'sensor.gen_engine_speed': st(1500), 'sensor.gen_frequency': st(50.1), 'sensor.gen_l1_n_voltage': st(229), 'sensor.electric_generator_power': st(4200), 'sensor.gen_control_mode': st(2)};
  const html2 = dwellGenset(running, cfg);
  for (const text of ['Running on load', '1500 rpm', '229 V', '50.1 Hz', '4.2 kW', 'Mode · Manual']) assert(html2.includes(text), text);
});

test('history: runs, running time and energy come from the recorder', async () => {
  const {dwellGensetHistory} = await import('../src/genset.mjs');
  const h = 3600000, from = Date.UTC(2026, 10, 27, 0), to = from + 12 * h;
  globalThis.window = {__dwellGenHist: {g: {range: 'today', loading: false, asked: 'done', data: {from, to, error: '', rows: {
    'sensor.gen_engine_speed': [{t: from, v: 0}, {t: from + 2 * h, v: 1500}, {t: from + 4 * h, v: 0}, {t: from + 10 * h, v: 1500}],
    'sensor.electric_generator_power': [{t: from, v: 0}, {t: from + 2 * h, v: 3000}, {t: from + 3 * h, v: 5000}, {t: from + 4 * h, v: 0}, {t: from + 10 * h, v: 2000}],
    'sensor.gen_coolant_temp': [{t: from + 2 * h, v: 40}, {t: from + 3 * h, v: 82}, {t: from + 4 * h, v: 70}]
  }}}}};
  const html = dwellGensetHistory(null, {}, {rpm: 'sensor.gen_engine_speed', power: 'sensor.electric_generator_power', coolant: 'sensor.gen_coolant_temp', c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}});
  assert.match(html, /Running time<\/div><div class="sv">4 h 00 min/, 'two runs: 2 h + 2 h (the second still running)');
  assert.match(html, /Energy<\/div><div class="sv">12\.0 kWh/, '3 kWh + 5 kWh in the first run, 2 kW × 2 h in the second');
  assert.match(html, /Starts<\/div><div class="sv">2/);
  assert.match(html, /running<\/span>/, 'the open run is marked running');
  assert.match(html, /max 82 °C/);
  assert.match(html, /peak 5\.0 kW/);
  // A run the engine-speed sensor missed (added later) still counts from the load.
  window.__dwellGenHist.g.data.rows['sensor.gen_engine_speed'] = [{t: from + 10 * h, v: 1500}];
  const later = dwellGensetHistory(null, {}, {rpm: 'sensor.gen_engine_speed', power: 'sensor.electric_generator_power', coolant: 'sensor.gen_coolant_temp', c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}});
  assert.match(later, /Starts<\/div><div class="sv">2/);
  assert.match(later, /Energy<\/div><div class="sv">12\.0 kWh/);
  delete globalThis.window;
});

test('the buttons call the scripts, ask before acting, and mark the current mode', () => {
  const section = gensetSection(gensetSetup({}, {states}));
  const buttons = section.cards.find(c => c.type === 'grid').cards;
  assert.deepEqual(buttons.map(b => b.name), ['Auto', 'Manual', 'Mute alarm', 'To mains', 'Start', 'Stop', 'On load', 'Reset alarms']);
  const start = buttons.find(b => b.name === 'Start');
  assert.deepEqual(start.tap_action.target, {entity_id: 'script.gen_start'});
  assert.match(start.tap_action.confirmation.text, /Start the generator/);
  assert.equal(buttons.find(b => b.name === 'Mute alarm').tap_action.confirmation, undefined, 'muting the horn needs no question');
  assert.match(buttons.find(b => b.name === 'Auto').styles.custom_fields.dot.find(s => s.display).display, /=== 1/);
  assert.equal(buttons.find(b => b.name === 'Start').styles.custom_fields.dot.find(s => s.display).display, 'none');
});

test('turned off or cleared in the editor: no card, or no reading', () => {
  assert.equal(gensetSetup({generator: {show: false}}, {states}), null, 'show: false hides the generator');
  assert.equal(gensetSetup({generator: {coolant: null}}, {states}).coolant, null, 'a cleared sensor stays empty');
  assert.equal(gensetSetup({generator: {coolant: 'sensor.other_temp'}}, {states}).coolant, 'sensor.other_temp');
});

test('the editor offers the Generator settings only when there is a generator', async () => {
  globalThis.HTMLElement ??= class {};
  const {DwellDeckOriginalEditor} = await import('../src/editor.mjs');
  class El { constructor(tag) { this.tag = tag; this.children = []; this.textContent = ''; } append(...k) { this.children.push(...k); } replaceChildren(...k) { this.children = k; } setAttribute() {} }
  globalThis.document = {createElement: tag => new El(tag)};
  const forms = [];
  const editor = Object.assign(Object.create(DwellDeckOriginalEditor.prototype), {config: {}, _hass: {states}, _generatorBox: new El('div'),
    form(schema, data, callback) { forms.push({schema, data, callback}); return new El('ha-form'); }, change(c) { this.config = c; }});
  editor.renderGenerator();
  assert.equal(editor._generatorBox.children.length, 1, 'a generator: the section is there');
  assert.equal(forms[0].data.mode, 'sensor.gen_control_mode', 'with what was found');
  forms[0].callback({...forms[0].data, show: false, name: 'DSE 6110 MKIII'});
  assert.deepEqual(editor.config.generator, {show: false, name: 'DSE 6110 MKIII'});
  const none = Object.assign(Object.create(DwellDeckOriginalEditor.prototype), {config: {}, _hass: {states: {'sensor.kitchen_temp': st(20)}}, _generatorBox: new El('div'), form: () => new El('ha-form')});
  none.renderGenerator();
  assert.equal(none._generatorBox.children.length, 0, 'no generator: nothing to set');
  delete globalThis.document;
});

test('the state chip shows what the engine is doing: cranking, starting, warming up, cooling down', async () => {
  const {DSE_ENGINE_STATES} = await import('../src/genset.mjs');
  const base = {...gensetSetup({}, {states}), modes: DSE_MODES, engineStates: DSE_ENGINE_STATES, c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onBg: '#221', onText: '#fc0'}};
  const at = (over, cfg = base) => dwellGenset({...states, ...over}, cfg);
  const ago = s => new Date(Date.now() - s * 1000).toISOString();
  globalThis.window = {};
  assert(at({}).includes('Engine at rest'));
  assert(at({'sensor.gen_engine_speed': st(220), 'sensor.gen_frequency': st(0)}).includes('Cranking'));
  assert(at({'sensor.gen_engine_speed': st(1100), 'sensor.gen_frequency': st(36)}).includes('Starting'));
  // This page saw it start a moment ago: warming up until the warm-up time passes.
  const run = {'sensor.gen_engine_speed': st(1500), 'sensor.gen_frequency': st(50.2), 'sensor.gen_l1_n_voltage': st(229), 'sensor.gen_coolant_temp': st(70)};
  assert(at(run).includes('Warming up'));
  window.__dwellGenStage.since = Date.now() - 600000;
  assert(at(run).includes('Running off load'));
  assert(at({...run, 'sensor.electric_generator_power': st(3000)}).includes('Running on load'));
  // The load came off a minute ago: cooling down; after the cool-down time it is just off load.
  assert(at({...run, 'sensor.electric_generator_power': {state: '0', attributes: {}, last_changed: ago(60)}}).includes('Cooling down'));
  assert(at({...run, 'sensor.electric_generator_power': {state: '0', attributes: {}, last_changed: ago(400)}}).includes('Running off load'));
  assert(at({...run, 'sensor.gen_control_mode': st(0)}).includes('Stopping'));
  // Opened mid-run with a cold engine: warming up.
  globalThis.window = {__dwellGenStage: {seen: false}};
  assert(at({...run, 'sensor.gen_coolant_temp': st(28)}).includes('Warming up'));
  // A stage sensor from the controller wins.
  const withStage = {...base, stage: 'sensor.gen_engine_state'};
  assert(at({...run, 'sensor.gen_coolant_temp': st(70), 'sensor.gen_engine_state': st(4)}, withStage).includes('Cooling down'));
  assert(at({...run, 'sensor.gen_coolant_temp': st(70), 'sensor.gen_engine_state': st(3), 'sensor.electric_generator_power': st(3000)}, withStage).includes('Running on load'));
  assert(at({...run, 'sensor.gen_engine_state': st(15)}, withStage).includes('Warming up'), 'not available: read from the readings');
  delete globalThis.window;
});

test('the DSE status code (register 786) gives pre-start, cranking and stopping', async () => {
  const {DSE_ENGINE_STATES, DSE_STATUS_CODES} = await import('../src/genset.mjs');
  const withCode = {...states, 'sensor.gen_status_code': st(0)};
  const setup = gensetSetup({}, {states: withCode});
  assert.equal(setup.status, 'sensor.gen_status_code', 'found by its name');
  assert(gensetSection(setup).cards[1].triggers_update.includes('sensor.gen_status_code'));
  const cfg = {...setup, modes: DSE_MODES, engineStates: DSE_ENGINE_STATES, dseCodes: DSE_STATUS_CODES, c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onBg: '#221', onText: '#fc0'}};
  const at = over => dwellGenset({...withCode, ...over}, cfg);
  globalThis.window = {__dwellGenStage: {seen: true, since: Date.now() - 600000}};
  assert(at({'sensor.gen_status_code': st(9)}).includes('Pre-start'));
  assert(at({'sensor.gen_status_code': st(5)}).includes('Cranking'), 'cranking at 0 rpm, before the speed shows');
  assert(at({'sensor.gen_status_code': st(7)}).includes('Starting'), 'fired, readings not caught up yet');
  const run = {'sensor.gen_engine_speed': st(1518), 'sensor.gen_frequency': st(50.6), 'sensor.gen_l1_n_voltage': st(229), 'sensor.gen_coolant_temp': st(70), 'sensor.gen_status_code': st(7)};
  window.__dwellGenStage.since = Date.now() - 600000;
  assert(at(run).includes('Running off load'));
  assert(at({...run, 'sensor.electric_generator_power': st(500)}).includes('Running on load'));
  assert(at({...run, 'sensor.gen_engine_speed': st(492), 'sensor.gen_frequency': st(16.4), 'sensor.gen_status_code': st(11)}).includes('Stopping'));
  assert(at({}).includes('Engine at rest'));
  // Codes set in the settings win for a controller that numbers them differently.
  assert(dwellGenset({...withCode, 'sensor.gen_status_code': st(3)}, {...cfg, statusCodes: {3: 'Cranking'}}).includes('Cranking'));
  delete globalThis.window;
});

test('Home shows the generator under the energy readings, opening the Energy page', async () => {
  const {designHome} = await import('../src/home.mjs');
  const make = () => ({views: [{path: 'home', sections: [{type: 'grid', cards: [
    {type: 'tile', entity: 'sensor.villa_power'},
    {type: 'custom:button-card', tap_action: {action: 'navigate', navigation_path: '/dwell/energy'}, triggers_update: []}
  ]}]}]});
  const out = designHome(make(), {prefix: '/dwell', hass: {states}, config: {}});
  const section = out.views[0].sections.find(item => item.cards[0]?.heading === 'Energy and climate');
  const panel = section.cards.find(card => card.custom_fields?.genset);
  assert(panel, 'generator panel on Home');
  assert.deepEqual(panel.tap_action, {action: 'navigate', navigation_path: '/dwell/energy'});
  assert(panel.triggers_update.includes('sensor.gen_engine_speed'));
  const off = designHome(make(), {prefix: '/dwell', hass: {states}, config: {generator: {home: false}}});
  assert(!JSON.stringify(off).includes('"genset"'), 'generator.home: false keeps it off Home');
  const none = designHome(make(), {prefix: '/dwell', hass: {states: {'sensor.villa_power': st(1)}}, config: {}});
  assert(!JSON.stringify(none).includes('"genset"'), 'no generator, nothing on Home');
});

test("the controller's own power wins; the inverter reading fills the history before it", async () => {
  const {dwellGensetHistory} = await import('../src/genset.mjs');
  const withDse = {...states, 'sensor.gen_total_power': st(0, 'W')};
  const setup = gensetSetup({}, {states: withDse});
  assert.equal(setup.power, 'sensor.gen_total_power');
  assert.equal(setup.powerBackup, 'sensor.electric_generator_power');
  assert.equal(gensetSetup({generator: {power: 'sensor.electric_generator_power'}}, {states: withDse}).powerBackup, null, 'a power set by hand has no fallback');
  const h = 3600000, from = Date.UTC(2026, 10, 27, 0), to = from + 12 * h;
  globalThis.window = {__dwellGenHist: {g: {range: 'today', loading: false, asked: 'done', data: {from, to, error: '', rows: {
    'sensor.gen_engine_speed': [{t: from, v: 0}, {t: from + 2 * h, v: 1500}, {t: from + 3 * h, v: 0}, {t: from + 10 * h, v: 1500}, {t: from + 11 * h, v: 0}],
    // Inverter side: 2 kW during the first run, then 6 kW of mains power while the generator is at rest.
    'sensor.electric_generator_power': [{t: from, v: 0}, {t: from + 2 * h, v: 2000}, {t: from + 3 * h, v: 0}, {t: from + 5 * h, v: 6000}, {t: from + 7 * h, v: 0}, {t: from + 10 * h, v: 9999}],
    // The controller's sensor starts at 9 h: 4 kW in the second run.
    'sensor.gen_total_power': [{t: from + 9 * h, v: 0}, {t: from + 10 * h, v: 4000}, {t: from + 11 * h, v: 0}]
  }}}}};
  const html = dwellGensetHistory(null, {}, {rpm: 'sensor.gen_engine_speed', power: 'sensor.gen_total_power', powerBackup: 'sensor.electric_generator_power', c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}});
  assert.match(html, /Starts<\/div><div class="sv">2/, 'mains power on the inverter side is not a run');
  assert.match(html, /Energy<\/div><div class="sv">6\.0 kWh/, '2 kWh from the inverter side before, 4 kWh from the controller after');
  delete globalThis.window;
});

test('DSE flags (32760-32767) are not shown as readings: a cold coolant says Cold', async () => {
  const {DSE_ENGINE_STATES, DSE_STATUS_CODES} = await import('../src/genset.mjs');
  const cfg = {...gensetSetup({}, {states}), modes: DSE_MODES, engineStates: DSE_ENGINE_STATES, dseCodes: DSE_STATUS_CODES, c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onBg: '#221', onText: '#fc0'}};
  const at = over => dwellGenset({...states, ...over}, cfg);
  let html = at({'sensor.gen_coolant_temp': st(32765)});
  assert(!html.includes('32765') && html.includes('Cold'), 'below the sender range: Cold');
  html = at({'sensor.gen_coolant_temp': st(32764)});
  assert(!html.includes('32764') && html.includes('Sensor fault'));
  html = at({'sensor.gen_coolant_temp': st(32767)});
  assert(!html.includes('Coolant'), 'not fitted: no tile');
  // Opened mid-run with the coolant below the sender range: warming up.
  globalThis.window = {__dwellGenStage: {seen: false}};
  html = at({'sensor.gen_engine_speed': st(1500), 'sensor.gen_frequency': st(50.2), 'sensor.gen_l1_n_voltage': st(229), 'sensor.gen_coolant_temp': st(32765)});
  assert(html.includes('Warming up'));
  delete globalThis.window;
});

test('history: the load line is per minute, a grid line every 30 minutes, and each run lists its half hours', async () => {
  const {dwellGensetHistory} = await import('../src/genset.mjs');
  const m = 60000, from = Date.UTC(2026, 10, 27, 0) + new Date(Date.UTC(2026, 10, 27)).getTimezoneOffset() * m, to = from + 6 * 60 * m;
  globalThis.window = {__dwellGenHist: {g: {range: 'today', loading: false, asked: 'done', data: {from, to, error: '', rows: {
    // A 1-minute gap at 02:40 (a Modbus reload) doesn't split the run.
    'sensor.gen_engine_speed': [{t: from, v: 0}, {t: from + 120 * m, v: 1500}, {t: from + 160 * m, v: NaN}, {t: from + 161 * m, v: 1500}, {t: from + 195 * m, v: 0}],
    'sensor.electric_generator_power': [{t: from, v: 0}, {t: from + 120 * m, v: 2000}, {t: from + 150 * m, v: 4000}, {t: from + 160 * m, v: NaN}, {t: from + 161 * m, v: 4000}, {t: from + 195 * m, v: 0}],
    'sensor.gen_coolant_temp': [{t: from + 130 * m, v: 60}, {t: from + 170 * m, v: 82}]
  }}}}};
  const html = dwellGensetHistory(null, {}, {rpm: 'sensor.gen_engine_speed', power: 'sensor.electric_generator_power', coolant: 'sensor.gen_coolant_temp', c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}});
  const path = html.match(/<path d="([^"]+)"/)[1];
  assert.equal(path.split(/[ML]/).filter(Boolean).length, 6 * 60, 'one point per minute');
  assert.equal((html.match(/<circle[^>]*r="1.6"/g) || []).length, 6 * 60, 'a dot on every minute');
  assert.equal((html.match(/<line x1="[\d.]+" y1="12"/g) || []).length, 11, 'a grid line every 30 minutes (00:30 … 05:30)');
  assert.match(html, /Every 30 minutes/);
  assert.match(html, /Starts<\/div><div class="sv">1</, 'one run');
  const halves = [...html.matchAll(/<div class="hr"><span>[^<]+<\/span><span>avg ([^<]+)<\/span><span>([^<]+) kWh<\/span><span>([^<]*)<\/span>/g)].map(x => x.slice(1));
  assert.deepEqual(halves, [['2.0 kW', '1.0', '60 °C'], ['3.9 kW', '1.9', '82 °C'], ['4.0 kW', '1.0', '82 °C']], '02:00, 02:30, 03:00–03:15 (coolant held from 02:50)');
  delete globalThis.window;
});

test('history intervals from setup: a point every 5 minutes, lines every hour', async () => {
  const {dwellGensetHistory} = await import('../src/genset.mjs');
  const setup = gensetSetup({generator: {graph_interval: 5, history_interval: 60}}, {states});
  assert.equal(setup.graphEvery, 5); assert.equal(setup.historyEvery, 60);
  assert.equal(gensetSetup({generator: {graph_interval: 7}}, {states}).graphEvery, 1, 'only the listed intervals');
  const m = 60000, from = Date.UTC(2026, 10, 27, 0) + new Date(Date.UTC(2026, 10, 27)).getTimezoneOffset() * m, to = from + 6 * 60 * m;
  globalThis.window = {__dwellGenHist: {g: {range: 'today', loading: false, asked: 'done', data: {from, to, error: '', rows: {
    'sensor.gen_engine_speed': [{t: from, v: 0}, {t: from + 120 * m, v: 1500}, {t: from + 240 * m, v: 0}],
    'sensor.electric_generator_power': [{t: from, v: 0}, {t: from + 120 * m, v: 2000}, {t: from + 240 * m, v: 0}]
  }}}}};
  const html = dwellGensetHistory(null, {}, {rpm: 'sensor.gen_engine_speed', power: 'sensor.electric_generator_power', graphEvery: 5, historyEvery: 60, c: {text: '#fff', muted: '#999', line: '#333', on: '#440', onText: '#fc0'}});
  assert.equal(html.match(/<path d="([^"]+)"/)[1].split(/[ML]/).filter(Boolean).length, 6 * 12, 'a point every 5 minutes');
  assert.match(html, /<summary>Every hour<\/summary>/);
  assert.equal((html.match(/<div class="hr">/g) || []).length, 2, '02:00 and 03:00');
  assert.equal((html.match(/<line x1="[\d.]+" y1="12"/g) || []).length, 5, 'a grid line every hour');
  delete globalThis.window;
});

test('maintenance uses the live helper totals, confirms changes and never calls a generator script', async () => {
  const diesel = 'input_number.generator_diesel_litres', oil = 'input_number.generator_oil_run_minutes';
  const live = {...states, [diesel]: {state: '200', attributes: {max: 10000}}, [oil]: st(726)};
  const service = source => gensetSection(gensetSetup({}, {states: source})).cards.find(card => card.triggers_update?.includes(diesel) || card.triggers_update?.includes(oil));
  assert.equal(service(states), undefined);
  const card = service(live);
  assert.deepEqual(card.triggers_update, [diesel, oil]);
  const calls = [], alerts = [];
  const hass = {states: live, callService: async (...args) => calls.push(args)};
  const win = {confirm: () => true, prompt: () => '25,5', alert: text => alerts.push(text)};
  const render = source => Function('states', 'window', 'document', service(source).custom_fields.genset.trim().slice(3, -3))(
    source, win, {querySelector: () => ({hass})});
  const html = render(live);
  for (const value of ['200 L', '66 h 40 min', '187 h 54 min', '12 h 06 min', 'Refill diesel', 'Reset oil hours']) assert.ok(html.includes(value), value);
  const api = win.__dwellGenMaintenance;
  live[diesel].state = '199.95';
  await api.update('diesel');
  await api.update('oil');
  assert.deepEqual(calls, [
    ['input_number', 'set_value', {entity_id: diesel, value: 225.45}],
    ['input_number', 'set_value', {entity_id: oil, value: 0}]
  ]);
  win.confirm = () => false;
  await api.update('oil');
  await api.update('diesel');
  win.confirm = () => true;
  for (const input of [null, '', '-5', '0', '1.02', 'abc', '10001']) {
    win.prompt = () => input;
    await api.update('diesel');
  }
  assert.equal(alerts.length, 6);
  assert.equal(calls.length, 2);
  assert.match(render({...live, [oil]: st(12000), [diesel]: st(60)}), /Refill now.*Due now/s);
  assert.match(render({...states, [oil]: st('unavailable')}), /Unavailable.*disabled/s);
  assert.doesNotMatch(render({...states, [diesel]: st(10)}), /Reset oil hours/);
});
