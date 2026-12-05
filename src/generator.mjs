// Original layout generator: one entity binding updates every reference.
import {clone, entityPattern, listPattern, walk, visit, changeLists, installShared} from './util.mjs';
import {discoverConfiguration, roomEntities, withRegistryIndex} from './discovery.mjs';
import {addBuiltinColors, applyDwellPalette, addLivingDesign, DEFAULT_PALETTE, paletteText} from './theme.mjs';
import {applyDesignRefresh, skyFirst, refreshText} from './design.mjs';
import {addRoomControls, makeLightPopup, areaRoomSections, scenesOverview} from './cards.mjs';
import {rebuildRichAreaViews} from './views.mjs';
import {cameraDetectionSection} from './detection.mjs';
import {designHome} from './home.mjs';
import {designSecurity} from './security.mjs';
import {designEnergy} from './energy.mjs';
import {designClimate, useFloorThermostats} from './climate.mjs';
import {applyCardEntities} from './overrides.mjs';
import {designMusic, designMediaHistory} from './music.mjs';
import {LABELS} from './data.mjs';

export function inferDashboardPath(config, pathname = '') {
  if (config.dashboard_path) return config.dashboard_path.replace(/\/$/,'');
  const prefix = pathname.split('/')[1];
  return prefix && !['config','profile','hacs','marketplace','lovelace'].includes(prefix) && /^[a-z0-9_-]+$/.test(prefix) ? `/${prefix}` : '/dashboard-dwelldeck';
}
// "All on" / "All off": one command for every light makes a hub (LifeSmart) miss confirmations, and one late
// confirmation fails the whole tap. The button now sends a plain signal (no code: a popup's settings are
// evaluated when the popup opens, and code there would run), and DwellDeck switches the lights one at a time.
// On a phone, browser_mod's "wide" popup is 90% of the screen and not centred, so room popups
// showed a strip of empty space on the right. Popups fill the screen on narrow screens, and tile
// names inside popups wrap onto two lines instead of all reading "Kitchen Switch…".
export const PHONE_POPUP_CSS = '@media (max-width: 600px) { ha-dialog, ha-adaptive-dialog { --popup-wide-width: 100vw !important; --ha-dialog-width-md: 100vw !important; --ha-dialog-width-full: 100vw !important; --ha-dialog-max-width: 100vw !important; --ha-dialog-border-radius: 0 !important; } }';
export const TILE_NAME_CSS = 'ha-tile-info span[slot=primary] { white-space: normal; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; overflow-wrap: anywhere; line-height: 1.25; }';
export function phoneFriendlyPopups(dashboard) {
  visit(dashboard, item => {
    const data = item?.browser_mod?.data;
    if (!data?.content) return;
    data.popup_styles = [...(data.popup_styles || []), {style: 'all', styles: PHONE_POPUP_CSS}];
    visit(data.content, card => {
      if (card?.type !== 'tile') return;
      const style = card.card_mod?.style;
      if (style && typeof style === 'object') style['.'] = `${style['.'] || ''}\n${TILE_NAME_CSS}`;
      else card.card_mod = {...(card.card_mod || {}), style: `${style || ''}\n${TILE_NAME_CSS}`};
    });
  });
}
// HA's alarm card shows only "Arm home" and "Arm away" unless told otherwise. List every mode the
// alarm itself supports (Alarmo offers the modes enabled in its settings), in HA's usual order.
const ALARM_MODES = [[1, 'arm_home'], [2, 'arm_away'], [4, 'arm_night'], [32, 'arm_vacation'], [16, 'arm_custom_bypass']];
export function allAlarmModes(dashboard, hass) {
  visit(dashboard, card => {
    if (card?.type !== 'alarm-panel' || card.states) return;
    const features = hass?.states?.[card.entity]?.attributes?.supported_features;
    if (typeof features !== 'number') return;
    const modes = ALARM_MODES.filter(([bit]) => features & bit).map(([, mode]) => mode);
    if (modes.length) card.states = modes;
  });
}
export function lightsOneByOne(dashboard) {
  const bulk = action => action?.action === 'perform-action' && ['light.turn_on', 'light.turn_off', 'homeassistant.turn_on', 'homeassistant.turn_off'].includes(action.perform_action)
    && Array.isArray(action.target?.entity_id) && action.target.entity_id.length > 1 && !action.data;
  visit(dashboard, item => {
    if (!bulk(item.tap_action)) return;
    item.tap_action = {action: 'fire-dom-event', dwelldeck_lights: {service: item.tap_action.perform_action.split('.')[1], entity_id: item.tap_action.target.entity_id}};
  });
}

export function generateOriginal(template, slots, roomTemplates, config, hass = {}) {
  // Then each card reads the entities chosen for it in the editor (Card entities).
  return withRegistryIndex(() => applyCardEntities(buildOriginal(template, slots, roomTemplates, config, hass), config, hass));
}
function buildOriginal(template, slots, roomTemplates, config, hass) {
  if (config.auto_discover) config = discoverConfiguration(config, hass, roomTemplates, slots);
  // A limited user sees only their rooms, on every page that lists rooms (see kids.mjs).
  if (Array.isArray(config.only_areas)) {
    const keep = new Set(config.only_areas);
    config = {...config,
      rooms: Object.fromEntries(Object.entries(config.rooms || {}).filter(([, room]) => keep.has(room?.area))),
      extra_rooms: (config.extra_rooms || []).filter(room => keep.has(room?.area))};
  }
  const bindings = config.entities || {};
  const prefix = inferDashboardPath(config,typeof location==='undefined'?'':location.pathname);
  if (!/^\/[a-z0-9_-]+$/.test(prefix)) throw new Error('Dashboard URL must be a single path, for example /dashboard-dwelldeck.');
  const lookup = new Map(slots.map(slot => [slot.placeholder, bindings[slot.key] || slot.placeholder]));
  lookup.set('sun.sun','sun.sun');
  let output = walk(template, text => {
    let result = text.replaceAll('__DWELLDECK_PATH__',prefix).replaceAll('__DWELLDECK_MUSIC_APP__',config.music_app || '');
    for (const label of LABELS) result = result.split(label.token).join(config.labels?.[label.token] || label.default);
    return result.replace(entityPattern, id => lookup.get(id) || id);
  });
  output.title = config.title || 'DwellDeck';
  skyFirst(output);
  for (const view of output.views) if (view.theme) view.theme = config.theme || 'DwellDeck Midnight';
  const lighting = output.views.find(v => v.path === 'lighting');
  const lightPrototype = clone(lighting.sections[roomTemplates[0].section].cards[roomTemplates[0].card]);
  const allLights = [];
  if (config.area_rooms) {
    const prototypeIds = new Set(roomTemplates[0].placeholders.map(id => lookup.get(id) || id));
    const generated = areaRoomSections(config, hass, lightPrototype, prototypeIds);
    const sceneCard = scenesOverview(config, hass, lightPrototype, prototypeIds);
    const overview = clone(lighting.sections[0]);
    if (sceneCard) overview.cards.push(sceneCard);
    lighting.sections = [overview, ...generated.sections];
    allLights.push(...generated.lights);
  }
  for (const room of (config.area_rooms ? [] : roomTemplates)) {
    const options = config.rooms?.[room.key];
    let card = lighting.sections[room.section].cards[room.card];
    const oldIds = room.placeholders.map(id => lookup.get(id) || id);
    let ids = oldIds;
    if (options && (options.area || options.entities)) {
      ids = roomEntities(options,hass);
      card = changeLists(card,new Set(oldIds),ids);
      makeLightPopup(card,ids);
    }
    if (options?.name) {
      const oldName = card.name; card.name = options.name;
      if (card.tap_action?.browser_mod?.data) {
        card.tap_action.browser_mod.data.title = `${options.name} | Lighting`;
        visit(card.tap_action.browser_mod.data.content, item => {
          if (item.type === 'markdown') item.content = item.content.split(oldName).join(options.name);
        });
      }
    }
    if (config.room_controls && options) addRoomControls(card, options, hass);
    lighting.sections[room.section].cards[room.card] = card;
    allLights.push(...ids.filter(id => !id.includes('.dwelldeck_slot_')));
  }
  if (!config.area_rooms && config.extra_rooms?.length) {
    const cards = [{type:'heading',heading:'More rooms',icon:'mdi:home-plus-outline'}];
    const prototypeIds = new Set(roomTemplates[0].placeholders.map(id => lookup.get(id) || id));
    for (const room of config.extra_rooms) {
      const ids = roomEntities(room,hass);
      const card = changeLists(lightPrototype,prototypeIds,ids);
      card.name = room.name || 'New room';
      if (card.tap_action?.browser_mod?.data) {
        card.tap_action.browser_mod.data.title = `${card.name} | Lighting`;
        visit(card.tap_action.browser_mod.data.content,item=>{
          if(item.type==='markdown')item.content=item.content.split(lightPrototype.name).join(card.name);
        });
      }
      makeLightPopup(card,ids);
      if (config.room_controls) addRoomControls(card, room, hass);
      cards.push(card);allLights.push(...ids);
    }
    lighting.sections.push({type:'grid',cards});
  }
  // Rebuild aggregate lighting summaries and targets from the room selections.
  if (Object.keys(config.rooms || {}).length || config.extra_rooms?.length) {
    const originalLightIds = new Set(roomTemplates.flatMap(r => r.placeholders.map(id => lookup.get(id) || id)));
    const aggregateIds = [...new Set(allLights)];
    const replaceAggregates = value => {
      if (Array.isArray(value)) {
        if (value.length > 30 && value.every(id => typeof id === 'string' && originalLightIds.has(id))) return aggregateIds;
        return value.map(replaceAggregates);
      }
      if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k,v]) => [k,replaceAggregates(v)]));
      if (typeof value === 'string') return value.replace(listPattern,text => {
        const ids = text.match(entityPattern) || [];
        return ids.length > 30 && ids.every(id => originalLightIds.has(id)) ? JSON.stringify(aggregateIds) : text;
      });
      return value;
    };
    output = replaceAggregates(output);
  }
  if (config.area_rooms) rebuildRichAreaViews(output, config, hass, lightPrototype, [...new Set(allLights)]);
  if (config.camera_detection !== false) output.views.find(view => view.path === 'security').sections.push(cameraDetectionSection(prefix, config, hass));
  designHome(output, {prefix, hass, config});
  designSecurity(output, {prefix});
  designEnergy(output, {config, hass});
  designClimate(output, {hass, config});
  // Heating thermostats show their floor's average temperature, where there is one.
  useFloorThermostats(output, config, hass);
  designMusic(output, config);
  designMediaHistory(output, {hass});
  // Rows in entity lists (history graphs, mini graphs, entities cards) are not cards:
  // drop unselected rows, and hint only when a card has no selected rows left.
  const unselected = row => (typeof row === 'string' ? row : row?.entity)?.includes?.('.dwelldeck_slot_');
  visit(output,item => {
    if (!item.type || !Array.isArray(item.entities) || !item.entities.some(unselected)) return;
    item.entities = item.entities.filter(row => !unselected(row));
    if (item.entities.length) return;
    const layout = item.grid_options;
    for (const key of Object.keys(item)) delete item[key];
    Object.assign(item,{type:'markdown',content:'Select an entity in DwellDeck setup.'});
    if (layout) item.grid_options = layout;
  });
  // Native leaf cards with no selected entity become a small setup hint.
  visit(output,item => {
    if (typeof item.entity === 'string' && item.entity.includes('.dwelldeck_slot_')) {
      const layout = item.grid_options;
      for (const key of Object.keys(item)) delete item[key];
      Object.assign(item,{type:'markdown',content:'Select an entity in DwellDeck setup.'});
      if (layout) item.grid_options = layout;
    }
    if (item.type === 'custom:addon-iframe-card' && !config.music_app) {
      for (const key of Object.keys(item)) delete item[key];
      Object.assign(item,{type:'markdown',content:'### Music Assistant\nChoose your Music Assistant app path in DwellDeck setup.'});
    }
  });
  // Tiles colour by state on their own; the old "state" value is no longer understood and leaves
  // sliders (curtain position, light brightness) without a colour, so only their handle shows.
  visit(output, item => { if (item.type === 'tile' && item.color === 'state') delete item.color; });
  lightsOneByOne(output);
  phoneFriendlyPopups(output);
  allAlarmModes(output, hass);
  if(!config.theme && config.builtin_colors!==false)addBuiltinColors(output);
  addLivingDesign(output);
  // Shared card code gets the same rewrite as the cards: palette colours, text sizes and wording.
  const palette = paletteText(config.color_palette || DEFAULT_PALETTE);
  installShared(text => palette(refreshText(text)));
  return applyDwellPalette(applyDesignRefresh(output, config), config.color_palette || DEFAULT_PALETTE);
}
