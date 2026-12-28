import {
  CharacterDefinition,
  CharacterId,
  GameConfig,
  PropDefinition,
  ZoneDefinition,
  ZoneId,
} from './types';

export const TILE_SIZE = 32;
export const MAP_COLS = 44;
export const MAP_ROWS = 32;
export const WORLD_WIDTH = MAP_COLS * TILE_SIZE; // 1408
export const WORLD_HEIGHT = MAP_ROWS * TILE_SIZE; // 1024

export const DEFAULT_GAME_CONFIG: GameConfig = {
  shiftDurationSeconds: 540, // 9 minutes
  targetProgress: 100,
  maxCriticalDefects: 6,
  minActiveCrewRequired: 4, // Player + at least 3 subbies (so max 4 wrong accusations out of 6 innocents)
  toolboxTalkMaxCount: 4,
  toolboxTalkCooldownSeconds: 30,
  sabotageBaseCooldownSeconds: 36,
  sabotageInitialDelaySeconds: 22,
  observationRadiusPx: 210,
  playerMoveSpeedPx: 195,
  npcBaseMoveSpeedPx: 118,
  interactionRadiusPx: 68,
  incorrectAccusationProgressPenalty: 12,
};

export const CHARACTER_DEFINITIONS: Record<CharacterId, CharacterDefinition> = {
  bazza: {
    id: 'bazza',
    name: 'Bazza',
    nickname: 'Bazza',
    roleTitle: 'Quality & Site Supervisor',
    bio: 'Rocking a magnificent mullet and a keen eye for dodgy workmanship.',
    isPlayer: true,
    visuals: {
      shirtColor: '#f97316', // Hi-vis orange
      pantsColor: '#1e3a5f',
      skinColor: '#f1c29b',
      hairColor: '#5c3a21',
      hardHatColor: '#facc15',
      hairStyle: 'mullet',
      hasMoustache: true,
    },
    traits: {
      moveSpeedMultiplier: 1.0,
      workSpeedMultiplier: 1.0,
      breakFrequency: 0,
      mistakeChance: 0,
      negligenceChance: 0,
      observationRadiusMultiplier: 1.2,
      preferredZones: ['site_office', 'toolbox_area'],
    },
  },
  deadline_dave: {
    id: 'deadline_dave',
    name: 'Deadline Dave',
    nickname: 'Dave',
    roleTitle: 'Leading Hand',
    bio: 'Obsessed with finishing ahead of schedule. Always rushing between tasks.',
    isPlayer: false,
    visuals: {
      shirtColor: '#eab308', // Hi-vis yellow
      pantsColor: '#1f2937',
      skinColor: '#f3cfb3',
      hairColor: '#3b2f2f',
      hardHatColor: '#ffffff',
      hairStyle: 'short',
      hasSunglasses: true,
    },
    traits: {
      moveSpeedMultiplier: 1.38,
      workSpeedMultiplier: 1.35,
      breakFrequency: 0.08,
      mistakeChance: 0.14,
      negligenceChance: 0.12,
      observationRadiusMultiplier: 0.9,
      preferredZones: ['foundation_area', 'rebar_area', 'concrete_station'],
    },
  },
  shifty_shane: {
    id: 'shifty_shane',
    name: 'Shifty Shane',
    nickname: 'Shane',
    roleTitle: 'General Labourer',
    bio: 'Frequently disappears from his assigned work area and behaves suspiciously.',
    isPlayer: false,
    visuals: {
      shirtColor: '#84cc16', // Hi-vis lime
      pantsColor: '#27272a',
      skinColor: '#e8bc96',
      hairColor: '#18181b',
      hardHatColor: '#facc15',
      hairStyle: 'cap',
      hasSunglasses: true,
    },
    traits: {
      moveSpeedMultiplier: 1.08,
      workSpeedMultiplier: 0.85,
      breakFrequency: 0.25,
      mistakeChance: 0.12,
      negligenceChance: 0.15,
      observationRadiusMultiplier: 1.05,
      preferredZones: ['equipment_area', 'materials_yard', 'main_entrance'],
    },
  },
  smoko_steve: {
    id: 'smoko_steve',
    name: 'Smoko Steve',
    nickname: 'Steve',
    roleTitle: 'Concreter',
    bio: 'More interested in coffee breaks and meat pies than actual construction work.',
    isPlayer: false,
    visuals: {
      shirtColor: '#fb923c',
      pantsColor: '#334155',
      skinColor: '#f0bfa0',
      hairColor: '#92400e',
      hardHatColor: '#fbbf24',
      hairStyle: 'curly',
      hasCoffeeMug: true,
      hasMoustache: true,
    },
    traits: {
      moveSpeedMultiplier: 0.86,
      workSpeedMultiplier: 0.82,
      breakFrequency: 0.45,
      mistakeChance: 0.1,
      negligenceChance: 0.18,
      observationRadiusMultiplier: 0.85,
      preferredZones: ['smoko_shed', 'concrete_station'],
    },
  },
  checklist_charlie: {
    id: 'checklist_charlie',
    name: 'Checklist Charlie',
    nickname: 'Charlie',
    roleTitle: 'QA Coordinator',
    bio: 'Obsessed with paperwork, specifications and inspection checklists.',
    isPlayer: false,
    visuals: {
      shirtColor: '#38bdf8', // Hi-vis blue/cyan vest
      pantsColor: '#1e293b',
      skinColor: '#f5d0b5',
      hairColor: '#78350f',
      hardHatColor: '#ffffff',
      hairStyle: 'buzz',
      hasClipboard: true,
    },
    traits: {
      moveSpeedMultiplier: 0.96,
      workSpeedMultiplier: 1.05,
      breakFrequency: 0.12,
      mistakeChance: 0.04,
      negligenceChance: 0.03,
      observationRadiusMultiplier: 1.15,
      preferredZones: ['site_office', 'foundation_area', 'concrete_station'],
    },
  },
  rookie_riley: {
    id: 'rookie_riley',
    name: 'Rookie Riley',
    nickname: 'Riley',
    roleTitle: 'First-Year Apprentice',
    bio: 'An enthusiastic but inexperienced apprentice who makes genuine mistakes.',
    isPlayer: false,
    visuals: {
      shirtColor: '#fde047',
      pantsColor: '#3f3f46',
      skinColor: '#f4c7a5',
      hairColor: '#d97706',
      hardHatColor: '#22c55e', // Green apprentice hard hat
      hairStyle: 'spiky',
    },
    traits: {
      moveSpeedMultiplier: 1.02,
      workSpeedMultiplier: 0.78,
      breakFrequency: 0.16,
      mistakeChance: 0.34,
      negligenceChance: 0.05,
      observationRadiusMultiplier: 0.9,
      preferredZones: ['rebar_area', 'materials_yard', 'foundation_area'],
    },
  },
  methodical_mel: {
    id: 'methodical_mel',
    name: 'Methodical Mel',
    nickname: 'Mel',
    roleTitle: 'Site Engineer',
    bio: 'A diligent, observant engineer who takes quality and safety seriously.',
    isPlayer: false,
    visuals: {
      shirtColor: '#f97316',
      pantsColor: '#0f172a',
      skinColor: '#e5b28a',
      hairColor: '#451a03',
      hardHatColor: '#ffffff',
      hairStyle: 'ponytail',
      hasClipboard: true,
    },
    traits: {
      moveSpeedMultiplier: 0.98,
      workSpeedMultiplier: 1.12,
      breakFrequency: 0.1,
      mistakeChance: 0.03,
      negligenceChance: 0.02,
      observationRadiusMultiplier: 1.45,
      preferredZones: ['foundation_area', 'rebar_area', 'site_office', 'concrete_station'],
    },
  },
  shortcut_scotty: {
    id: 'shortcut_scotty',
    name: 'Shortcut Scotty',
    nickname: 'Scotty',
    roleTitle: 'Senior Formworker',
    bio: "An experienced tradie who reckons 'she'll be right' and always finds a quicker way.",
    isPlayer: false,
    visuals: {
      shirtColor: '#facc15',
      pantsColor: '#475569',
      skinColor: '#eab68d',
      hairColor: '#9ca3af',
      hardHatColor: '#f97316',
      hairStyle: 'bald',
      hasMoustache: true,
    },
    traits: {
      moveSpeedMultiplier: 1.1,
      workSpeedMultiplier: 1.2,
      breakFrequency: 0.2,
      mistakeChance: 0.1,
      negligenceChance: 0.3,
      observationRadiusMultiplier: 0.95,
      preferredZones: ['foundation_area', 'equipment_area', 'materials_yard'],
    },
  },
};

export const SUBBIE_IDS: CharacterId[] = [
  'deadline_dave',
  'shifty_shane',
  'smoko_steve',
  'checklist_charlie',
  'rookie_riley',
  'methodical_mel',
  'shortcut_scotty',
];

export const ZONES: Record<ZoneId, ZoneDefinition> = {
  site_office: {
    id: 'site_office',
    name: 'Site Office',
    bounds: { x: 2, y: 2, width: 10, height: 7 },
    floorType: 'office_floor',
  },
  toolbox_area: {
    id: 'toolbox_area',
    name: 'Toolbox Talk Yard',
    bounds: { x: 12, y: 3, width: 7, height: 6 },
    floorType: 'concrete',
  },
  smoko_shed: {
    id: 'smoko_shed',
    name: 'Smoko Shed',
    bounds: { x: 31, y: 2, width: 11, height: 7 },
    floorType: 'office_floor',
  },
  materials_yard: {
    id: 'materials_yard',
    name: 'Materials Storage Yard',
    bounds: { x: 2, y: 11, width: 11, height: 9 },
    floorType: 'gravel',
  },
  rebar_area: {
    id: 'rebar_area',
    name: 'Reinforcement Assembly',
    bounds: { x: 15, y: 11, width: 12, height: 8 },
    floorType: 'dirt',
  },
  concrete_station: {
    id: 'concrete_station',
    name: 'Concrete Testing Station',
    bounds: { x: 29, y: 11, width: 13, height: 8 },
    floorType: 'concrete',
  },
  equipment_area: {
    id: 'equipment_area',
    name: 'Equipment Storage',
    bounds: { x: 2, y: 22, width: 12, height: 8 },
    floorType: 'gravel',
  },
  foundation_area: {
    id: 'foundation_area',
    name: 'Foundation & Formwork',
    bounds: { x: 16, y: 21, width: 16, height: 9 },
    floorType: 'concrete',
  },
  main_entrance: {
    id: 'main_entrance',
    name: 'Main Site Entrance',
    bounds: { x: 34, y: 22, width: 8, height: 8 },
    floorType: 'dirt',
  },
};

export const MAP_PROPS: PropDefinition[] = [
  // Perimeter temporary fencing (top, bottom, left, right with gate at main entrance)
  { id: 'fence_top_1', kind: 'fence_h', tileX: 0, tileY: 0, widthTiles: 44, heightTiles: 1, solid: true },
  { id: 'fence_bot_1', kind: 'fence_h', tileX: 0, tileY: 31, widthTiles: 34, heightTiles: 1, solid: true },
  { id: 'fence_bot_2', kind: 'fence_h', tileX: 41, tileY: 31, widthTiles: 3, heightTiles: 1, solid: true },
  { id: 'fence_left', kind: 'fence_v', tileX: 0, tileY: 1, widthTiles: 1, heightTiles: 30, solid: true },
  { id: 'fence_right', kind: 'fence_v', tileX: 43, tileY: 1, widthTiles: 1, heightTiles: 30, solid: true },

  // Site Office portable building
  {
    id: 'site_office_bldg',
    kind: 'office_building',
    tileX: 3,
    tileY: 2,
    widthTiles: 7,
    heightTiles: 4,
    solid: true,
    label: 'SITE OFFICE',
  },
  // Toolbox Talk Noticeboard & Cones
  {
    id: 'toolbox_board',
    kind: 'toolbox_board',
    tileX: 14,
    tileY: 3,
    widthTiles: 3,
    heightTiles: 2,
    solid: true,
    label: 'TOOLBOX TALK',
  },
  { id: 'office_cone_1', kind: 'cone', tileX: 11, tileY: 4, widthTiles: 1, heightTiles: 1, solid: true },
  { id: 'office_cone_2', kind: 'cone', tileX: 11, tileY: 7, widthTiles: 1, heightTiles: 1, solid: true },

  // Smoko Shed portable building + outdoor table
  {
    id: 'smoko_shed_bldg',
    kind: 'smoko_shed',
    tileX: 33,
    tileY: 2,
    widthTiles: 7,
    heightTiles: 4,
    solid: true,
    label: 'SMOKO SHED',
  },
  {
    id: 'smoko_bench_1',
    kind: 'table_bench',
    tileX: 34,
    tileY: 7,
    widthTiles: 3,
    heightTiles: 1,
    solid: true,
  },
  { id: 'portaloo_1', kind: 'portaloo', tileX: 41, tileY: 3, widthTiles: 1, heightTiles: 2, solid: true },

  // Internal temporary fencing creating sightline breaks and multiple routes
  { id: 'mid_fence_1', kind: 'fence_h', tileX: 20, tileY: 5, widthTiles: 7, heightTiles: 1, solid: true },
  { id: 'mid_fence_2', kind: 'barricade', tileX: 13, tileY: 13, widthTiles: 1, heightTiles: 4, solid: true },
  { id: 'mid_fence_3', kind: 'barricade', tileX: 27, tileY: 13, widthTiles: 1, heightTiles: 4, solid: true },

  // Materials Storage Yard
  { id: 'sand_pile', kind: 'stockpile_sand', tileX: 3, tileY: 12, widthTiles: 4, heightTiles: 3, solid: true, label: 'AGGREGATE' },
  { id: 'pipe_pile', kind: 'stockpile_pipes', tileX: 3, tileY: 16, widthTiles: 4, heightTiles: 2, solid: true, label: 'TIMBER & PIPES' },
  { id: 'mat_cone', kind: 'cone', tileX: 9, tileY: 12, widthTiles: 1, heightTiles: 1, solid: true },

  // Reinforcement Assembly Area
  { id: 'rebar_rack_1', kind: 'rebar_rack', tileX: 17, tileY: 12, widthTiles: 4, heightTiles: 2, solid: true, label: 'REO CAGES' },
  { id: 'rebar_rack_2', kind: 'rebar_rack', tileX: 22, tileY: 15, widthTiles: 3, heightTiles: 2, solid: true },

  // Concrete Testing Station
  { id: 'concrete_mixer_1', kind: 'concrete_mixer', tileX: 32, tileY: 12, widthTiles: 4, heightTiles: 3, solid: true, label: 'MIXER' },
  { id: 'slump_bench', kind: 'table_bench', tileX: 37, tileY: 15, widthTiles: 3, heightTiles: 1, solid: true },

  // Equipment Storage Area
  { id: 'excavator_1', kind: 'excavator', tileX: 3, tileY: 23, widthTiles: 4, heightTiles: 3, solid: true, label: 'EXCAVATOR' },
  { id: 'generator_1', kind: 'generator', tileX: 9, tileY: 26, widthTiles: 3, heightTiles: 2, solid: true, label: 'GENSET' },

  // Foundation & Formwork Area
  { id: 'formwork_1', kind: 'formwork_wall', tileX: 18, tileY: 23, widthTiles: 5, heightTiles: 2, solid: true, label: 'FOOTING A' },
  { id: 'formwork_2', kind: 'formwork_wall', tileX: 25, tileY: 25, widthTiles: 5, heightTiles: 2, solid: true, label: 'FOOTING B' },
  { id: 'found_cone_1', kind: 'cone', tileX: 17, tileY: 27, widthTiles: 1, heightTiles: 1, solid: true },
  { id: 'found_cone_2', kind: 'cone', tileX: 31, tileY: 23, widthTiles: 1, heightTiles: 1, solid: true },

  // Main Site Entrance
  { id: 'site_ute', kind: 'ute', tileX: 36, tileY: 24, widthTiles: 4, heightTiles: 2, solid: true, label: 'BAZZA UTE' },
  { id: 'gate_cone_1', kind: 'cone', tileX: 34, tileY: 29, widthTiles: 1, heightTiles: 1, solid: true },
  { id: 'gate_cone_2', kind: 'cone', tileX: 40, tileY: 29, widthTiles: 1, heightTiles: 1, solid: true },
];

export interface WorkstationTemplate {
  id: string;
  name: string;
  zoneId: ZoneId;
  tileX: number;
  tileY: number;
  miniGameType: 'reinforcement' | 'formwork' | 'slump_test' | 'inspection_record';
}

export const WORKSTATION_TEMPLATES: WorkstationTemplate[] = [
  {
    id: 'ws_rebar_north',
    name: 'Rebar Cage Rig A',
    zoneId: 'rebar_area',
    tileX: 19,
    tileY: 16,
    miniGameType: 'reinforcement',
  },
  {
    id: 'ws_rebar_east',
    name: 'Rebar Mesh Bay',
    zoneId: 'rebar_area',
    tileX: 24,
    tileY: 12,
    miniGameType: 'reinforcement',
  },
  {
    id: 'ws_formwork_a',
    name: 'Footing Formwork A',
    zoneId: 'foundation_area',
    tileX: 20,
    tileY: 26,
    miniGameType: 'formwork',
  },
  {
    id: 'ws_formwork_b',
    name: 'Footing Formwork B',
    zoneId: 'foundation_area',
    tileX: 27,
    tileY: 23,
    miniGameType: 'formwork',
  },
  {
    id: 'ws_slump_test',
    name: 'Concrete Slump Rig',
    zoneId: 'concrete_station',
    tileX: 34,
    tileY: 16,
    miniGameType: 'slump_test',
  },
  {
    id: 'ws_office_qa',
    name: 'QA Inspection Desk',
    zoneId: 'site_office',
    tileX: 7,
    tileY: 7,
    miniGameType: 'inspection_record',
  },
  {
    id: 'ws_materials_qa',
    name: 'Materials Docket Bay',
    zoneId: 'materials_yard',
    tileX: 9,
    tileY: 16,
    miniGameType: 'inspection_record',
  },
];

export const TOOLBOX_INTERACT_TILE = { x: 15, y: 6 };
export const SMOKO_CHILL_TILE = { x: 35, y: 8 };
