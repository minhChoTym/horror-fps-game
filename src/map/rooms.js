// Declarative floor plan for the mansion ground floor. The mansion is a 3x3
// grid of 10x10 m rooms separated by 1 m walls, with a central atrium. Each
// entry describes a room used for spawning, labelling and lighting.
//
// Grid cell centres along each axis (metres):
export const CELL_CENTERS = [-11, 0, 11];

// Room definitions keyed by grid cell [col, row].
// `type` drives item-spawn rules and lighting flavour.
export const ROOMS = [
  { id: 'atrium', name: 'Central Atrium', col: 1, row: 1, type: 'atrium' },
  { id: 'dining', name: 'Dining Room', col: 1, row: 0, type: 'dining' },
  { id: 'foyer', name: 'Entrance Hall', col: 1, row: 2, type: 'hallway' },
  { id: 'living', name: 'Living Room', col: 0, row: 1, type: 'living' },
  { id: 'laundry', name: 'Laundry Room', col: 2, row: 1, type: 'laundry' },
  { id: 'kitchen', name: 'Kitchen', col: 0, row: 0, type: 'kitchen' },
  { id: 'storage', name: 'Storage Room', col: 2, row: 0, type: 'storage' },
  { id: 'bathWest', name: 'Bathroom', col: 0, row: 2, type: 'bathroom' },
  { id: 'bathEast', name: 'Bathroom', col: 2, row: 2, type: 'bathroom' },
];

export function roomCenter(room) {
  return { x: CELL_CENTERS[room.col], z: CELL_CENTERS[room.row] };
}

// Wall centrelines (metres). Outer perimeter + two interior gridlines per axis.
export const GRID_LINES = [-16.5, -5.5, 5.5, 16.5];

// Door gap centres on the interior gridlines. Outer perimeter has no doors.
// Vertical gridlines (constant X) connect rooms across columns.
export const DOORS_X = {
  '-5.5': [-11, 0, 11], // Kitchen-Dining, Living-Atrium, BathW-Foyer
  '5.5': [-11, 0, 11], // Storage-Dining, Laundry-Atrium, BathE-Foyer
};
// Horizontal gridlines (constant Z) connect rooms across rows.
export const DOORS_Z = {
  '-5.5': [-11, 0, 11], // Kitchen-Living, Dining-Atrium, Storage-Laundry
  '5.5': [-11, 0, 11], // Living-BathW, Atrium-Foyer, Laundry-BathE
};

export const FLOOR_MIN = -17;
export const FLOOR_MAX = 17;
