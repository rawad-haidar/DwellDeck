// Card entities: which entity a card reads, chosen in the editor and kept through automatic discovery.
// Saved as `card_entities: {"<tab>|<card>": {"<entity it read>": "<entity to read instead>" | null}}`.
// A card is known by its tab and its label (the same keys the permission board uses); null leaves
// that entity out of the card. Applied once the whole dashboard is built.
import {walkTab, tabChoices, narrowCard} from './kids.mjs';

// The cards on one tab, for the editor: [{key, label, refs}].
export function cardOverrideChoices(full, tab, hass) {
  return tabChoices(full?.views?.find(view => view.path === tab), hass).map(({key, label, refs}) => ({key, label, refs}));
}

const swapIds = (card, swaps) => {
  let text = JSON.stringify(card);
  for (const [from, to] of Object.entries(swaps)) {
    if (!to) continue;
    const escaped = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    text = text.replace(new RegExp(`(?<![\\w.])${escaped}(?![\\w])`, 'g'), to);
  }
  return JSON.parse(text);
};

export function applyCardEntities(output, config = {}, hass = {}) {
  const all = config.card_entities;
  if (!all || typeof all !== 'object' || !Object.keys(all).length || !Array.isArray(output?.views)) return output;
  const known = new Set(Object.keys(hass.states || {}));
  output.views = output.views.map(view => {
    if (!Object.keys(all).some(id => id.startsWith(`${view.path}|`))) return view;
    return walkTab(view, hass, (card, {key, before}) => {
      const swaps = all[`${view.path}|${key}`] || all[`${view.path}|${before}`];
      if (!swaps || typeof swaps !== 'object') return card;
      const removed = new Set(Object.entries(swaps).filter(([, to]) => !to).map(([from]) => from));
      // The new entities count as known, so a card reading one is not mistaken for a plain label.
      const next = swapIds(card, swaps);
      if (!removed.size) return next;
      const allowed = new Set([...known].filter(id => !removed.has(id)));
      return narrowCard(next, allowed, known);
    });
  });
  return output;
}
