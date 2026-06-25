// Definitions for every pickup-able item. `effect` is interpreted by the
// inventory's "use" handler. `color`/`emissive` drive the little world meshes
// and the inventory grid icons so no art assets are required.
export const ITEM_DEFS = {
  medkit: {
    id: 'medkit',
    name: 'Medkit',
    description: 'Restores 50 health.',
    color: 0xcc2222,
    emissive: 0x551111,
    stackable: true,
    maxStack: 3,
    effect: { type: 'heal', amount: 50 },
    consumable: true,
  },
  vitamins: {
    id: 'vitamins',
    name: 'Vitamins',
    description: 'Restores 20 health and a little stamina.',
    color: 0xddaa33,
    emissive: 0x4a3208,
    stackable: true,
    maxStack: 5,
    effect: { type: 'heal', amount: 20, stamina: 30 },
    consumable: true,
  },
  battery: {
    id: 'battery',
    name: 'Flashlight Battery',
    description: 'Recharges the flashlight by 60%.',
    color: 0x33aa55,
    emissive: 0x0d3318,
    stackable: true,
    maxStack: 8,
    effect: { type: 'battery', amount: 60 },
    consumable: true,
  },
  key: {
    id: 'key',
    name: 'Rusty Key',
    description: 'Opens a locked door somewhere in the mansion.',
    color: 0xc9b037,
    emissive: 0x3a3210,
    stackable: false,
    maxStack: 1,
    effect: { type: 'key' },
    consumable: false,
  },
};

export const ITEM_IDS = Object.keys(ITEM_DEFS);

export function getItemDef(id) {
  return ITEM_DEFS[id];
}
