// Climate page: what runs first, heating beside it, then air conditioners, thermostats, scenes and history.
import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.HTMLElement = class {};
globalThis.customElements = {get: () => undefined, define: () => {}};
globalThis.window = {};
const {ORIGINAL_TEMPLATE, SLOTS, ROOM_TEMPLATES, generateOriginal} = await import('../dwelldeck.js');
const slot = n => SLOTS.find(s => s.placeholder.endsWith(`dwelldeck_slot_${n}`)).key;
const entities = {[slot(143)]: 'climate.master_ac', [slot(138)]: 'climate.danis_ac', [slot(144)]: 'climate.kitchen_nature', [slot(292)]: 'switch.boiler', [slot(289)]: 'switch.valve_1', [slot(295)]: 'weather.home'};
const view = () => generateOriginal(ORIGINAL_TEMPLATE, SLOTS, ROOM_TEMPLATES, {dashboard_path: '/x', entities}, {}).views.find(v => v.path === 'climate');


// Pins the clock to midday today, so "Today" and "Last month" ranges do not depend on the hour the tests run.
const RealDate = Date;
const atMidday = () => { const noon = new RealDate(); noon.setHours(12, 0, 0, 0); const at = noon.getTime();
  globalThis.Date = class extends RealDate { constructor(...a) { a.length ? super(...a) : super(at); } static now() { return at; } };
  return () => { globalThis.Date = RealDate; }; };

test('climate opens with what runs now, heating beside it, then the rest', () => {
  // The boiler and valves, which automations run, are left out of the Heating buttons unless asked for.
  const plain = view().sections.find(s => s.cards[0].heading === 'Heating');
  assert(!JSON.stringify(plain?.cards || []).match(/switch\.(boiler|valve_1)/), 'no boiler or valve buttons');
  const v = generateOriginal(ORIGINAL_TEMPLATE, SLOTS, ROOM_TEMPLATES, {dashboard_path: '/x', entities, heating_show_all: true}, {}).views.find(x => x.path === 'climate');
  assert.deepEqual(v.sections.map(s => s.cards[0].heading), ['Climate now', 'Heating', 'AC scenes', 'Air conditioners', 'Thermostats', 'History']);
  assert.equal(v.sections[0].column_span, 2);
  assert(!JSON.stringify(v).includes('"name":"AC live status"'), 'the old list is replaced');
  const rooms = generateOriginal(ORIGINAL_TEMPLATE, SLOTS, ROOM_TEMPLATES, {dashboard_path: '/x', entities, area_rooms: true, room_controls: true, auto_discover: true}, {states: {'climate.master_ac': {state: 'off', attributes: {}}}, services: {browser_mod: {popup: {}}}, areas: {a: {area_id: 'a', name: 'A', labels: []}}, floors: {}, labels: {}, devices: {}, entities: {'climate.master_ac': {entity_id: 'climate.master_ac', area_id: 'a'}}}).views.find(x => x.path === 'climate');
  assert(!rooms.sections.flatMap(s => s.cards).some(c => c.type === 'logbook'), 'no climate log card');
  const heatTile = v.sections[1].cards.find(c => c.entity === 'switch.boiler');
  const top = Number(v.sections[0].cards[1].styles.card.find(r => r['min-height'])['min-height'].replace('px', ''));
  assert(heatTile.card_mod.style.includes('height:'), 'heating tiles fill the column');
  assert(top > 200);
  assert(!v.sections[0].cards[1].styles.card.some(r => r.overflow === 'hidden'), 'Climate now grows instead of cutting rows off');
});

test('status shows the average temperature, what is on, and turns everything off in two taps', () => {
  const card = view().sections[0].cards[1];
  const st = (state, a = {}) => ({state, attributes: {friendly_name: a.name, ...a}});
  const states = {
    'climate.master_ac': st('cool', {name: 'Master AC', hvac_action: 'cooling', current_temperature: 25, temperature: 22}),
    'climate.danis_ac': st('off', {name: "Dani's AC", current_temperature: 23, temperature: 26}),
    'climate.kitchen_nature': st('off', {current_temperature: 21}),
    'switch.boiler': st('on', {name: 'Diesel boiler'}), 'switch.valve_1': st('off'),
    'weather.home': st('sunny', {temperature: 14})
  };
  globalThis.window = {};
  const html = Function('states', card.custom_fields.status.trim().slice(3, -3))(states);
  assert(html.includes('>23.0°<'), '(25 + 23 + 21) / 3');
  assert(html.includes('Outside 14°'));
  assert(html.includes('1 of 3 on') && html.includes('Heating on'));
  assert(html.includes('Master AC') && html.includes('Cooling') && html.includes('25° <span class="ar">→</span> 22°'));
  assert(html.includes('Diesel boiler'));
  assert(html.includes('"climate":["climate.master_ac"]') && html.includes('"other":["switch.boiler"]'));
  // Arming, then turning off.
  const calls = [];
  globalThis.document = {querySelector: () => ({hass: {callService: async (...args) => calls.push(args)}})};
  const button = {dataset: {label: 'Turn everything off', ids: JSON.stringify({climate: ['climate.master_ac'], other: ['switch.boiler']})}, textContent: ''};
  window.__dwellClimate.off(button);
  assert.equal(calls.length, 0, 'first tap only asks');
  assert.equal(button.textContent, 'Tap again to turn all off');
  window.__dwellClimate.off(button);
  assert.deepEqual(calls, [['climate', 'turn_off', {entity_id: ['climate.master_ac']}], ['homeassistant', 'turn_off', {entity_id: ['switch.boiler']}]]);
  assert(card.styles.custom_fields.status.some(r => r['pointer-events'] === 'auto'));
  // Nothing on.
  const quiet = Function('states', card.custom_fields.status.trim().slice(3, -3))({...states, 'climate.master_ac': st('off', {current_temperature: 25}), 'switch.boiler': st('off')});
  assert(quiet.includes('Nothing is heating or cooling') && !quiet.includes('Turn everything off'));
});

test('history: room temperatures as lines and an activity row per device, for a picked range', async () => {
  const restore = atMidday();
  try {
  const v = view();
  const card = v.sections.at(-1).cards[1];
  assert.equal(v.sections.at(-1).column_span, 3, 'full width');
  const body = card.custom_fields.history.trim().slice(3, -3);
  const now = Date.now() / 1000, calls = [];
  const fakeHass = {states: {}, callWS: async msg => { calls.push(msg); return {
    'climate.master_ac': [{s: 'cool', a: {current_temperature: 26, hvac_action: 'cooling'}, lu: now - 7200}, {s: 'cool', a: {current_temperature: 23, hvac_action: 'cooling'}, lu: now - 3600}, {s: 'off', lu: now - 1800}],
    'switch.boiler': [{s: 'on', lu: now - 5000}, {s: 'off', lu: now - 1000}]
  }; }};
  globalThis.window = {};
  const shadow = {querySelector: () => null};
  const first = Function('states', 'hass', body).call({shadowRoot: shadow}, {}, fakeHass);
  for (const label of ['Today', 'Yesterday', 'Last 24 hours', 'Last week', 'Pick a day']) assert(first.includes(`>${label}</option>`));
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(calls[0].type, 'history/history_during_period');
  assert(calls[0].entity_ids.includes('climate.master_ac') && calls[0].entity_ids.includes('switch.boiler'));
  const html = Function('states', 'hass', body).call({shadowRoot: shadow}, {}, fakeHass);
  assert(html.includes('Room temperature') && html.includes('<path d="M'), 'temperature line');
  assert(html.includes('Activity') && html.includes('· Cooling ·') && html.includes('· On ·'), 'timeline rows');
  assert(html.includes('class="hv"'), 'hover readout');
  window.__dwellClimHistUi.toggle({dataset: {id: 'climate.master_ac'}});
  assert(Function('states', 'hass', body).call({shadowRoot: shadow}, {}, fakeHass).includes('lgi off'), 'line switched off');
  } finally { restore(); }
});

test('the water tank heater gets its own card; the boiler and valves are left out of the buttons', async () => {
  const {waterTankSetup, waterTankCard} = await import('../src/climate.mjs');
  const st = (state, name, changed) => ({state, last_changed: changed, attributes: {friendly_name: name}});
  const startedAt = new Date(Date.now() - 20 * 60000).toISOString();
  const states = {'input_boolean.water_tank_reheat': st('on', 'Water Tank Reheat', startedAt),
    'switch.mechanical_room_mecanical_room_controller_chedier_switch': st('on', 'Mecanical Room Controller Chedier Switch'),
    'switch.mechanical_room_electric_valve_1st_floor_valve': st('off', 'Electric Valve 1st Floor Valve')};
  const setup = waterTankSetup({}, {states});
  assert.deepEqual(setup, {entity: 'input_boolean.water_tank_reheat', boiler: 'switch.mechanical_room_mecanical_room_controller_chedier_switch', minutes: 60, name: 'Water Tank'});
  const card = waterTankCard(setup);
  globalThis.window = {};
  let html = Function('states', card.custom_fields.tank.trim().slice(3, -3))(states);
  assert(/Reheating since [^<]+· 40 min left/.test(html), 'time left on the hour');
  assert(html.includes('>Stop</button>') && html.includes('Boiler running'));
  const calls = [];
  globalThis.document = {querySelector: () => ({hass: {callService: (...a) => calls.push(a)}})};
  window.__dwellTank.toggle({dataset: {entity: 'input_boolean.water_tank_reheat', on: '1'}});
  assert.deepEqual(calls, [['input_boolean', 'turn_off', {entity_id: 'input_boolean.water_tank_reheat'}]]);
  html = Function('states', card.custom_fields.tank.trim().slice(3, -3))({...states, 'input_boolean.water_tank_reheat': st('off', 'Water Tank Reheat', startedAt)});
  assert(html.includes('Off since') && html.includes('>Reheat now</button>'));
  assert.equal(card.update_timer, 60, 'counts down each minute');
  assert.equal(waterTankSetup({}, {states: {'switch.lamp': st('on', 'Lamp')}}), null, 'no water tank: no card');
  delete globalThis.window; delete globalThis.document;
});

test('Climate now shows each floor valve, open or closed', () => {
  const card = view().sections[0].cards[1];
  const st = (state, a = {}) => ({state, attributes: {friendly_name: a.name, ...a}});
  globalThis.window = {};
  const states = {'switch.valve_1': st('on', {name: 'Electric Valve 2nd Floor Valve'}), 'switch.boiler': st('on', {name: 'Boiler'}), 'climate.master_ac': st('off'), 'climate.danis_ac': st('off'), 'climate.kitchen_nature': st('off')};
  const html = Function('states', card.custom_fields.status.trim().slice(3, -3))(states);
  assert(html.includes('Floor valves'));
  assert(/class="vlc open"[^>]*>.*valve_1|data-entity="switch.valve_1"[^>]*>/.test(html) && html.includes('· open'), 'the open valve is highlighted');
  assert(!/class="row"[^>]*data-entity="switch.valve_1"/.test(html), 'not also in the running list');
  assert(html.includes('data-entity="switch.boiler"'), 'the boiler stays in the running list');
  const closed = Function('states', card.custom_fields.status.trim().slice(3, -3))({...states, 'switch.valve_1': st('off', {name: 'Electric Valve 2nd Floor Valve'})});
  assert(closed.includes('· closed'));
  delete globalThis.window;
});
