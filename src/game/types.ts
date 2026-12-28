export type CharacterId =
  | 'bazza'
  | 'deadline_dave'
  | 'shifty_shane'
  | 'smoko_steve'
  | 'checklist_charlie'
  | 'rookie_riley'
  | 'methodical_mel'
  | 'shortcut_scotty';

export type ZoneId =
  | 'site_office'
  | 'smoko_shed'
  | 'materials_yard'
  | 'rebar_area'
  | 'foundation_area'
  | 'concrete_station'
  | 'equipment_area'
  | 'main_entrance'
  | 'toolbox_area';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type NpcState =
  | 'idle'
  | 'walking'
  | 'working'
  | 'taking_break'
  | 'talking'
  | 'observing'
  | 'sabotaging';

export type MiniGameType =
  | 'reinforcement'
  | 'formwork'
  | 'slump_test'
  | 'inspection_record';

export type DefectSeverity = 'minor' | 'critical';

export type DefectOrigin = 'mistake' | 'negligence' | 'sabotage';

export type DefectType =
  | 'missing_rebar'
  | 'misaligned_formwork'
  | 'dodgy_slump'
  | 'fudged_paperwork'
  | 'damaged_equipment';

export type SabotageType =
  | 'introduce_defect'
  | 'alter_inspection'
  | 'reset_task'
  | 'disable_equipment';

export interface Vec2 {
  x: number;
  y: number;
}

export interface CharacterVisuals {
  shirtColor: string;
  pantsColor: string;
  skinColor: string;
  hairColor: string;
  hardHatColor: string;
  hairStyle: 'mullet' | 'short' | 'bald' | 'ponytail' | 'cap' | 'spiky' | 'curly' | 'buzz';
  hasMoustache?: boolean;
  hasSunglasses?: boolean;
  hasClipboard?: boolean;
  hasCoffeeMug?: boolean;
}

export interface PersonalityTraits {
  moveSpeedMultiplier: number;
  workSpeedMultiplier: number;
  breakFrequency: number; // 0..1
  mistakeChance: number; // 0..1
  negligenceChance: number; // 0..1
  observationRadiusMultiplier: number;
  preferredZones: ZoneId[];
}

export interface CharacterDefinition {
  id: CharacterId;
  name: string;
  nickname: string;
  roleTitle: string;
  bio: string;
  isPlayer: boolean;
  visuals: CharacterVisuals;
  traits: PersonalityTraits;
}

export interface ObservationRecord {
  id: string;
  observerId: CharacterId;
  subjectId: CharacterId;
  zoneId: ZoneId;
  zoneName: string;
  timestamp: number; // elapsed shift seconds
  activity: string;
  isSuspicious: boolean;
  witnessedDefectId?: string;
}

export interface CharacterRuntime {
  id: CharacterId;
  name: string;
  isPlayer: boolean;
  isActive: boolean; // false if stood down
  position: Vec2;
  velocity: Vec2;
  facing: Direction;
  isMoving: boolean;
  currentZone: ZoneId;
  npcState: NpcState;
  stateTimer: number;
  targetPosition: Vec2 | null;
  path: Vec2[];
  assignedTaskId: string | null;
  recentZoneHistory: { zoneId: ZoneId; timestamp: number }[];
  lastActivityDescription: string;
  observations: ObservationRecord[];
  sabotageCooldown: number;
  questionedCount: number;
}

export interface Workstation {
  id: string;
  name: string;
  zoneId: ZoneId;
  position: Vec2;
  miniGameType: MiniGameType;
  status: 'pending' | 'in_progress' | 'completed' | 'needs_reinspection' | 'disabled';
  progress: number; // 0..100
  disabledTimer: number;
  inspectionCompleted: boolean;
  lastInspectedBy: CharacterId | null;
  lastWorkedBy: CharacterId | null;
  hasVisibleDefect: boolean;
}

export interface Defect {
  id: string;
  type: DefectType;
  title: string;
  description: string;
  zoneId: ZoneId;
  workstationId: string | null;
  position: Vec2;
  severity: DefectSeverity;
  discovered: boolean;
  rectified: boolean;
  visibleInWorld: boolean;
  createdAt: number; // elapsed shift seconds
  origin: DefectOrigin;
  responsibleCharacterId: CharacterId | null;
}

export interface DiaryEntry {
  id: string;
  timestamp: number; // elapsed shift seconds
  category: 'defect' | 'inspection' | 'witness' | 'suspicious' | 'event';
  title: string;
  detail: string;
  zoneId?: ZoneId;
  relatedCharacterId?: CharacterId;
}

export interface ZoneDefinition {
  id: ZoneId;
  name: string;
  bounds: { x: number; y: number; width: number; height: number }; // in tile coords
  floorType: 'dirt' | 'concrete' | 'gravel' | 'office_floor' | 'grass';
}

export interface PropDefinition {
  id: string;
  kind:
    | 'office_building'
    | 'smoko_shed'
    | 'excavator'
    | 'rebar_rack'
    | 'concrete_mixer'
    | 'formwork_wall'
    | 'stockpile_sand'
    | 'stockpile_pipes'
    | 'toolbox_board'
    | 'cone'
    | 'barricade'
    | 'table_bench'
    | 'generator'
    | 'portaloo'
    | 'ute'
    | 'fence_h'
    | 'fence_v';
  tileX: number;
  tileY: number;
  widthTiles: number;
  heightTiles: number;
  solid: boolean;
  label?: string;
}

export type MatchStatus = 'menu' | 'playing' | 'paused' | 'toolbox_talk' | 'ended';

export type PerformanceRating =
  | 'Absolute Liability'
  | 'Dodgy Subbie'
  | 'Smoko Specialist'
  | 'Fair Dinkum Tradie'
  | 'Hold Point Hero'
  | 'Certified Legend';

export interface MatchResult {
  victory: boolean;
  reason: string;
  saboteurId: CharacterId;
  saboteurName: string;
  constructionProgress: number;
  inspectionsCompleted: number;
  defectsDiscovered: number;
  defectsRectified: number;
  incorrectAccusations: number;
  timeRemaining: number;
  rating: PerformanceRating;
}

export interface GameConfig {
  shiftDurationSeconds: number;
  targetProgress: number;
  maxCriticalDefects: number;
  minActiveCrewRequired: number;
  toolboxTalkMaxCount: number;
  toolboxTalkCooldownSeconds: number;
  sabotageBaseCooldownSeconds: number;
  sabotageInitialDelaySeconds: number;
  observationRadiusPx: number;
  playerMoveSpeedPx: number;
  npcBaseMoveSpeedPx: number;
  interactionRadiusPx: number;
  incorrectAccusationProgressPenalty: number;
}

export interface SimulationState {
  seed: number;
  status: MatchStatus;
  config: GameConfig;
  elapsedSeconds: number;
  timeRemainingSeconds: number;
  constructionProgress: number; // 0..100
  inspectionsCompleted: number;
  incorrectAccusations: number;
  toolboxTalksRemaining: number;
  toolboxTalkCooldown: number;
  characters: Record<CharacterId, CharacterRuntime>;
  workstations: Record<string, Workstation>;
  defects: Record<string, Defect>;
  diary: DiaryEntry[];
  // Hidden state (must NOT be exposed to UI during active match)
  hidden: {
    saboteurId: CharacterId;
  };
  result: MatchResult | null;
  notifications: { id: string; text: string; kind: 'info' | 'warning' | 'success' | 'danger'; timestamp: number }[];
}

export interface PublicSimulationView {
  status: MatchStatus;
  elapsedSeconds: number;
  timeRemainingSeconds: number;
  constructionProgress: number;
  inspectionsCompleted: number;
  incorrectAccusations: number;
  toolboxTalksRemaining: number;
  toolboxTalkCooldown: number;
  characters: Record<CharacterId, CharacterRuntime>;
  workstations: Record<string, Workstation>;
  // Only discovered defects (or visible-in-world undiscovered defects without origin/responsibleCharacterId)
  visibleDefects: Array<
    Omit<Defect, 'origin' | 'responsibleCharacterId'> & {
      origin?: DefectOrigin;
      responsibleCharacterId?: CharacterId | null;
    }
  >;
  unresolvedDiscoveredCount: number;
  criticalDiscoveredCount: number;
  diary: DiaryEntry[];
  result: MatchResult | null;
  notifications: SimulationState['notifications'];
}

export type DialogueTopic =
  | 'working_on'
  | 'where_been'
  | 'anything_dodgy'
  | 'seen_near_defect';

export type GameAction =
  | { type: 'MOVE_CHARACTER'; characterId: CharacterId; velocity: Vec2; facing?: Direction }
  | { type: 'SET_STATUS'; status: MatchStatus }
  | { type: 'START_INSPECTION'; characterId: CharacterId; workstationId: string }
  | {
      type: 'COMPLETE_INSPECTION';
      characterId: CharacterId;
      workstationId: string;
      passed: boolean;
      rectifiedDefectIds?: string[];
    }
  | { type: 'DISCOVER_DEFECT'; characterId: CharacterId; defectId: string }
  | { type: 'RECTIFY_DEFECT'; characterId: CharacterId; defectId: string }
  | { type: 'QUESTION_NPC'; questionerId: CharacterId; targetId: CharacterId; topic: DialogueTopic }
  | { type: 'CALL_TOOLBOX_TALK'; callerId: CharacterId }
  | { type: 'STAND_DOWN_CREW'; callerId: CharacterId; targetId: CharacterId }
  | { type: 'END_TOOLBOX_TALK'; callerId: CharacterId }
  | { type: 'PERFORM_WORK'; characterId: CharacterId; workstationId: string; amount: number }
  | {
      type: 'CREATE_DEFECT';
      defectType: DefectType;
      zoneId: ZoneId;
      workstationId: string | null;
      position: Vec2;
      severity: DefectSeverity;
      origin: DefectOrigin;
      responsibleCharacterId: CharacterId | null;
      visibleInWorld: boolean;
    }
  | {
      type: 'PERFORM_SABOTAGE';
      saboteurId: CharacterId;
      sabotageType: SabotageType;
      workstationId: string;
    };

// Mini-game data structures
export interface ReinforcementMiniGame {
  type: 'reinforcement';
  workstationId: string;
  title: string;
  rows: number;
  cols: number;
  cells: Array<{
    row: number;
    col: number;
    status: 'ok' | 'missing' | 'misaligned';
  }>;
  defectCount: number;
}

export interface FormworkMiniGame {
  type: 'formwork';
  workstationId: string;
  title: string;
  elements: Array<{
    id: string;
    label: string;
    x: number;
    y: number;
    w: number;
    h: number;
    kind: 'panel' | 'prop' | 'tie' | 'brace';
    defective: boolean;
    defectHint: string;
  }>;
  defectCount: number;
}

export interface SlumpTestMiniGame {
  type: 'slump_test';
  workstationId: string;
  title: string;
  mixGrade: string;
  targetMinMm: number;
  targetMaxMm: number;
  measuredMm: number;
  shouldPass: boolean;
}

export interface InspectionRecordMiniGame {
  type: 'inspection_record';
  workstationId: string;
  title: string;
  fields: Array<{
    id: string;
    label: string;
    value: string;
    expectedHint: string;
    isError: boolean;
  }>;
  errorCount: number;
}

export type MiniGameData =
  | ReinforcementMiniGame
  | FormworkMiniGame
  | SlumpTestMiniGame
  | InspectionRecordMiniGame;
