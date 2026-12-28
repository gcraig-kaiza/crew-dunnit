import {
  CHARACTER_DEFINITIONS,
  DEFAULT_GAME_CONFIG,
  MAP_COLS,
  MAP_ROWS,
  SUBBIE_IDS,
  TILE_SIZE,
  WORKSTATION_TEMPLATES,
  ZONES,
} from './config';
import { DialogueResponse, generateNpcDialogue } from './dialogue';
import { updateNpcController } from './npcAi';
import {
  findNearestWalkableTile,
  getZoneAtPosition,
  getZoneWalkablePoint,
  hasLineOfSight,
  isTileBlocked,
  tileToWorldCenter,
} from './pathfinding';
import {
  CharacterId,
  CharacterRuntime,
  Defect,
  DefectType,
  DiaryEntry,
  GameAction,
  GameConfig,
  ObservationRecord,
  PerformanceRating,
  PublicSimulationView,
  SimulationState,
  Workstation,
} from './types';

export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

let idCounter = 1;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}_${idCounter}`;
}

export function createInitialState(
  configOverrides: Partial<GameConfig> = {},
  seed: number = Date.now(),
  forcedSaboteurId?: CharacterId
): SimulationState {
  const config: GameConfig = { ...DEFAULT_GAME_CONFIG, ...configOverrides };
  const rng = createSeededRng(seed);

  const saboteurId: CharacterId =
    forcedSaboteurId && SUBBIE_IDS.includes(forcedSaboteurId)
      ? forcedSaboteurId
      : SUBBIE_IDS[Math.floor(rng() * SUBBIE_IDS.length)];

  const characters = {} as Record<CharacterId, CharacterRuntime>;

  // Spawn Bazza near toolbox / site office
  const bazzaDef = CHARACTER_DEFINITIONS.bazza;
  const bazzaSpawn = tileToWorldCenter(15, 7);
  characters.bazza = {
    id: 'bazza',
    name: bazzaDef.name,
    isPlayer: true,
    isActive: true,
    position: bazzaSpawn,
    velocity: { x: 0, y: 0 },
    facing: 'down',
    isMoving: false,
    currentZone: getZoneAtPosition(bazzaSpawn),
    npcState: 'idle',
    stateTimer: 0,
    targetPosition: null,
    path: [],
    assignedTaskId: null,
    recentZoneHistory: [{ zoneId: getZoneAtPosition(bazzaSpawn), timestamp: 0 }],
    lastActivityDescription: 'starting the shift',
    observations: [],
    sabotageCooldown: 0,
    questionedCount: 0,
  };

  // Spawn The Usual Subbies in their preferred zones
  for (const id of SUBBIE_IDS) {
    const def = CHARACTER_DEFINITIONS[id];
    const startZone = def.traits.preferredZones[0];
    const spawn = getZoneWalkablePoint(startZone, rng);
    characters[id] = {
      id,
      name: def.name,
      isPlayer: false,
      isActive: true,
      position: spawn,
      velocity: { x: 0, y: 0 },
      facing: 'down',
      isMoving: false,
      currentZone: startZone,
      npcState: 'idle',
      stateTimer: 0.5 + rng() * 2.5,
      targetPosition: null,
      path: [],
      assignedTaskId: null,
      recentZoneHistory: [{ zoneId: startZone, timestamp: 0 }],
      lastActivityDescription: `arrived at ${ZONES[startZone].name}`,
      observations: [],
      sabotageCooldown:
        id === saboteurId ? config.sabotageInitialDelaySeconds + rng() * 8 : 0,
      questionedCount: 0,
    };
  }

  // Initialize workstations
  const workstations: Record<string, Workstation> = {};
  for (const tpl of WORKSTATION_TEMPLATES) {
    const pos = tileToWorldCenter(tpl.tileX, tpl.tileY);
    workstations[tpl.id] = {
      id: tpl.id,
      name: tpl.name,
      zoneId: tpl.zoneId,
      position: pos,
      miniGameType: tpl.miniGameType,
      status: 'pending',
      progress: 0,
      disabledTimer: 0,
      inspectionCompleted: false,
      lastInspectedBy: null,
      lastWorkedBy: null,
      hasVisibleDefect: false,
    };
  }

  const diary: DiaryEntry[] = [
    {
      id: nextId('diary'),
      timestamp: 0,
      category: 'event',
      title: 'Shift Started — Dodgy Foundations',
      detail:
        'Morning pre-start complete. Complete quality inspections, rectify any defects, and keep an eye out for dodgy behaviour.',
    },
  ];

  return {
    seed,
    status: 'playing',
    config,
    elapsedSeconds: 0,
    timeRemainingSeconds: config.shiftDurationSeconds,
    constructionProgress: 0,
    inspectionsCompleted: 0,
    incorrectAccusations: 0,
    toolboxTalksRemaining: config.toolboxTalkMaxCount,
    toolboxTalkCooldown: 0,
    characters,
    workstations,
    defects: {},
    diary,
    hidden: {
      saboteurId,
    },
    result: null,
    notifications: [
      {
        id: nextId('notif'),
        text: 'Shift started! Inspect workstations & watch the crew.',
        kind: 'info',
        timestamp: 0,
      },
    ],
  };
}

function addDiaryEntry(
  state: SimulationState,
  entry: Omit<DiaryEntry, 'id' | 'timestamp'>
): void {
  state.diary.push({
    ...entry,
    id: nextId('diary'),
    timestamp: state.elapsedSeconds,
  });
}

function addNotification(
  state: SimulationState,
  text: string,
  kind: 'info' | 'warning' | 'success' | 'danger'
): void {
  state.notifications.push({
    id: nextId('notif'),
    text,
    kind,
    timestamp: state.elapsedSeconds,
  });
  if (state.notifications.length > 6) {
    state.notifications.shift();
  }
}

function defectMetadata(type: DefectType): { title: string; description: string } {
  switch (type) {
    case 'missing_rebar':
      return {
        title: 'Missing/Misaligned Rebar',
        description: 'Reinforcement bars are out of spec or missing tie wire.',
      };
    case 'misaligned_formwork':
      return {
        title: 'Dodgy Formwork Alignment',
        description: 'Shutters or acrow props are loose or out of plumb.',
      };
    case 'dodgy_slump':
      return {
        title: 'Out-of-Spec Concrete Slump',
        description: 'Concrete mix slump test is outside acceptable tolerances.',
      };
    case 'fudged_paperwork':
      return {
        title: 'Incomplete ITP Paperwork',
        description: 'Hold point checklist has missing or inconsistent values.',
      };
    case 'damaged_equipment':
      return {
        title: 'Tampered Equipment',
        description: 'Workstation equipment has been knocked offline.',
      };
  }
}

function moveWithCollision(pos: { x: number; y: number }, vx: number, vy: number, dt: number) {
  const half = 10;
  let nx = pos.x + vx * dt;
  let ny = pos.y;

  const collides = (px: number, py: number) => {
    const corners = [
      { x: px - half, y: py - half },
      { x: px + half, y: py - half },
      { x: px - half, y: py + half },
      { x: px + half, y: py + half },
    ];
    for (const c of corners) {
      const tx = Math.floor(c.x / TILE_SIZE);
      const ty = Math.floor(c.y / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= MAP_COLS || ty >= MAP_ROWS || isTileBlocked(tx, ty)) {
        return true;
      }
    }
    return false;
  };

  if (collides(nx, ny)) {
    nx = pos.x;
  }

  ny = pos.y + vy * dt;
  if (collides(nx, ny)) {
    ny = pos.y;
  }

  // Ensure character stays inside world bounds
  nx = Math.max(TILE_SIZE, Math.min((MAP_COLS - 1) * TILE_SIZE, nx));
  ny = Math.max(TILE_SIZE, Math.min((MAP_ROWS - 1) * TILE_SIZE, ny));

  // Safety: if somehow stuck in solid tile, nudge to nearest walkable
  const curTx = Math.floor(nx / TILE_SIZE);
  const curTy = Math.floor(ny / TILE_SIZE);
  if (isTileBlocked(curTx, curTy)) {
    const safe = findNearestWalkableTile(curTx, curTy);
    return tileToWorldCenter(safe.tx, safe.ty);
  }

  return { x: nx, y: ny };
}

export function dispatchAction(
  state: SimulationState,
  action: GameAction,
  rng: () => number = Math.random
): DialogueResponse | null {
  switch (action.type) {
    case 'SET_STATUS': {
      if (state.status !== 'ended') {
        state.status = action.status;
      }
      return null;
    }

    case 'MOVE_CHARACTER': {
      const char = state.characters[action.characterId];
      if (!char || !char.isActive) return null;
      char.velocity = { ...action.velocity };
      char.isMoving = Math.abs(action.velocity.x) > 1 || Math.abs(action.velocity.y) > 1;
      if (action.facing) {
        char.facing = action.facing;
      } else if (char.isMoving) {
        if (Math.abs(action.velocity.x) > Math.abs(action.velocity.y)) {
          char.facing = action.velocity.x >= 0 ? 'right' : 'left';
        } else {
          char.facing = action.velocity.y >= 0 ? 'down' : 'up';
        }
      }
      return null;
    }

    case 'START_INSPECTION': {
      const ws = state.workstations[action.workstationId];
      if (!ws || ws.status === 'disabled') return null;
      if (ws.status === 'pending') {
        ws.status = 'in_progress';
      }
      return null;
    }

    case 'COMPLETE_INSPECTION': {
      const ws = state.workstations[action.workstationId];
      if (!ws) return null;

      if (action.passed) {
        ws.inspectionCompleted = true;
        ws.status = 'completed';
        ws.progress = 100;
        ws.lastInspectedBy = action.characterId;
        ws.hasVisibleDefect = false;
        state.inspectionsCompleted += 1;

        // Rectify any defects linked to this workstation
        let rectifiedCount = 0;
        for (const defect of Object.values(state.defects)) {
          if (defect.workstationId === ws.id && !defect.rectified) {
            defect.discovered = true;
            defect.rectified = true;
            rectifiedCount += 1;
          }
        }

        recalculateConstructionProgress(state);
        addDiaryEntry(state, {
          category: 'inspection',
          title: `Passed Inspection: ${ws.name}`,
          detail:
            rectifiedCount > 0
              ? `Inspection passed and ${rectifiedCount} defect(s) rectified.`
              : `Work at ${ws.name} meets spec. Hold point signed off.`,
          zoneId: ws.zoneId,
        });
        addNotification(state, `Passed inspection at ${ws.name}!`, 'success');
      } else {
        ws.status = 'needs_reinspection';
        // Leave or create a minor defect if failed
        const existingUndiscovered = Object.values(state.defects).find(
          (d) => d.workstationId === ws.id && !d.rectified
        );
        if (existingUndiscovered) {
          existingUndiscovered.discovered = true;
        } else {
          dispatchAction(
            state,
            {
              type: 'CREATE_DEFECT',
              defectType:
                ws.miniGameType === 'reinforcement'
                  ? 'missing_rebar'
                  : ws.miniGameType === 'formwork'
                  ? 'misaligned_formwork'
                  : ws.miniGameType === 'slump_test'
                  ? 'dodgy_slump'
                  : 'fudged_paperwork',
              zoneId: ws.zoneId,
              workstationId: ws.id,
              position: { x: ws.position.x + 12, y: ws.position.y + 12 },
              severity: 'minor',
              origin: 'mistake',
              responsibleCharacterId: ws.lastWorkedBy,
              visibleInWorld: true,
            },
            rng
          );
        }
        addDiaryEntry(state, {
          category: 'inspection',
          title: `Failed Inspection: ${ws.name}`,
          detail: `Inspection failed at ${ws.name}. Defects remain unresolved.`,
          zoneId: ws.zoneId,
        });
        addNotification(state, `Inspection failed at ${ws.name}. Re-inspect to rectify!`, 'warning');
      }
      checkWinLoss(state);
      return null;
    }

    case 'DISCOVER_DEFECT': {
      const defect = state.defects[action.defectId];
      if (!defect || defect.discovered) return null;
      defect.discovered = true;
      addDiaryEntry(state, {
        category: 'defect',
        title: `Defect Discovered: ${defect.title}`,
        detail: `Found ${defect.severity} defect in ${ZONES[defect.zoneId].name}: ${defect.description}`,
        zoneId: defect.zoneId,
      });
      addNotification(state, `Defect found in ${ZONES[defect.zoneId].name}!`, 'warning');
      return null;
    }

    case 'RECTIFY_DEFECT': {
      const defect = state.defects[action.defectId];
      if (!defect || defect.rectified) return null;
      defect.discovered = true;
      defect.rectified = true;
      if (defect.workstationId && state.workstations[defect.workstationId]) {
        const ws = state.workstations[defect.workstationId];
        const stillHasDefect = Object.values(state.defects).some(
          (d) => d.workstationId === ws.id && !d.rectified
        );
        ws.hasVisibleDefect = stillHasDefect;
      }
      recalculateConstructionProgress(state);
      addDiaryEntry(state, {
        category: 'defect',
        title: `Defect Rectified: ${defect.title}`,
        detail: `Rectified ${defect.severity} defect in ${ZONES[defect.zoneId].name}.`,
        zoneId: defect.zoneId,
      });
      addNotification(state, `Rectified: ${defect.title}`, 'success');
      checkWinLoss(state);
      return null;
    }

    case 'QUESTION_NPC': {
      const target = state.characters[action.targetId];
      if (!target || !target.isActive || target.isPlayer) return null;
      target.questionedCount += 1;
      const response = generateNpcDialogue(state, action.targetId, action.topic, rng);

      if (response.sharedObservationId) {
        addDiaryEntry(state, {
          category: 'witness',
          title: `Statement from ${target.name}`,
          detail: response.lines.join(' '),
          relatedCharacterId: target.id,
        });
      }
      return response;
    }

    case 'CALL_TOOLBOX_TALK': {
      if (state.toolboxTalksRemaining <= 0 || state.toolboxTalkCooldown > 0) {
        return null;
      }
      state.status = 'toolbox_talk';
      state.toolboxTalksRemaining -= 1;
      addDiaryEntry(state, {
        category: 'event',
        title: 'Toolbox Talk Called',
        detail: `Bazza called the crew together at the Toolbox Talk yard. (${state.toolboxTalksRemaining} remaining)`,
        zoneId: 'toolbox_area',
      });
      return null;
    }

    case 'STAND_DOWN_CREW': {
      const target = state.characters[action.targetId];
      if (!target || !target.isActive || target.isPlayer) return null;

      target.isActive = false;
      target.velocity = { x: 0, y: 0 };
      target.isMoving = false;

      if (action.targetId === state.hidden.saboteurId) {
        endMatch(
          state,
          true,
          `Bazza busted ${target.name} red-handed and stood them down! "Righto mate, grab your esky. You're off the job."`
        );
      } else {
        state.incorrectAccusations += 1;
        state.constructionProgress = Math.max(
          0,
          state.constructionProgress - state.config.incorrectAccusationProgressPenalty
        );
        state.toolboxTalkCooldown = state.config.toolboxTalkCooldownSeconds;
        state.status = 'playing';

        addDiaryEntry(state, {
          category: 'event',
          title: `Stood Down: ${target.name} (Innocent!)`,
          detail: `"Righto mate, grab your esky. You're off the job." Turns out ${target.name} wasn't the saboteur — productivity took a hit!`,
          relatedCharacterId: target.id,
        });
        addNotification(
          state,
          `${target.name} was innocent! Workforce reduced.`,
          'danger'
        );
        checkWinLoss(state);
      }
      return null;
    }

    case 'END_TOOLBOX_TALK': {
      if (state.status === 'toolbox_talk') {
        state.status = 'playing';
        state.toolboxTalkCooldown = state.config.toolboxTalkCooldownSeconds;
      }
      return null;
    }

    case 'PERFORM_WORK': {
      const ws = state.workstations[action.workstationId];
      if (!ws || ws.status === 'disabled' || ws.status === 'completed') return null;
      ws.lastWorkedBy = action.characterId;
      ws.progress = Math.min(95, ws.progress + action.amount);
      if (ws.status === 'pending') {
        ws.status = 'in_progress';
      }
      recalculateConstructionProgress(state);
      return null;
    }

    case 'CREATE_DEFECT': {
      const meta = defectMetadata(action.defectType);
      const defectId = nextId('def');
      const defect: Defect = {
        id: defectId,
        type: action.defectType,
        title: meta.title,
        description: meta.description,
        zoneId: action.zoneId,
        workstationId: action.workstationId,
        position: action.position,
        severity: action.severity,
        discovered: false,
        rectified: false,
        visibleInWorld: action.visibleInWorld,
        createdAt: state.elapsedSeconds,
        origin: action.origin,
        responsibleCharacterId: action.responsibleCharacterId,
      };
      state.defects[defectId] = defect;
      if (action.workstationId && state.workstations[action.workstationId]) {
        const ws = state.workstations[action.workstationId];
        if (action.visibleInWorld) {
          ws.hasVisibleDefect = true;
        }
      }
      recordEventObservations(state, action.responsibleCharacterId, action.zoneId, defectId, action.origin === 'sabotage');
      checkWinLoss(state);
      return null;
    }

    case 'PERFORM_SABOTAGE': {
      const ws = state.workstations[action.workstationId];
      const saboteur = state.characters[action.saboteurId];
      if (!ws || !saboteur) return null;

      if (action.sabotageType === 'disable_equipment') {
        ws.status = 'disabled';
        ws.disabledTimer = 25;
        recordEventObservations(state, action.saboteurId, ws.zoneId, undefined, true);
      } else if (action.sabotageType === 'reset_task') {
        ws.progress = Math.max(0, ws.progress - 45);
        ws.inspectionCompleted = false;
        ws.status = 'needs_reinspection';
        recalculateConstructionProgress(state);
        recordEventObservations(state, action.saboteurId, ws.zoneId, undefined, true);
      } else {
        // introduce_defect or alter_inspection
        if (action.sabotageType === 'alter_inspection' && ws.inspectionCompleted) {
          ws.inspectionCompleted = false;
          ws.status = 'needs_reinspection';
        }
        const defectType: DefectType =
          ws.miniGameType === 'reinforcement'
            ? 'missing_rebar'
            : ws.miniGameType === 'formwork'
            ? 'misaligned_formwork'
            : ws.miniGameType === 'slump_test'
            ? 'dodgy_slump'
            : 'fudged_paperwork';

        dispatchAction(
          state,
          {
            type: 'CREATE_DEFECT',
            defectType,
            zoneId: ws.zoneId,
            workstationId: ws.id,
            position: { x: ws.position.x + 14, y: ws.position.y + 10 },
            severity: rng() < 0.65 ? 'critical' : 'minor',
            origin: 'sabotage',
            responsibleCharacterId: action.saboteurId,
            visibleInWorld: rng() < 0.5,
          },
          rng
        );
      }
      return null;
    }
  }
}

function recordEventObservations(
  state: SimulationState,
  actorId: CharacterId | null,
  zoneId: Workstation['zoneId'],
  defectId: string | undefined,
  isSuspicious: boolean
): void {
  if (!actorId) return;
  const actor = state.characters[actorId];
  if (!actor) return;

  for (const observer of Object.values(state.characters)) {
    if (observer.id === actorId || !observer.isActive) continue;
    const radius =
      state.config.observationRadiusPx *
      CHARACTER_DEFINITIONS[observer.id].traits.observationRadiusMultiplier;
    const dist = Math.hypot(
      observer.position.x - actor.position.x,
      observer.position.y - actor.position.y
    );

    if (dist <= radius && hasLineOfSight(observer.position, actor.position)) {
      const obs: ObservationRecord = {
        id: nextId('obs'),
        observerId: observer.id,
        subjectId: actorId,
        zoneId,
        zoneName: ZONES[zoneId].name,
        timestamp: state.elapsedSeconds,
        activity: isSuspicious ? 'acting dodgy near the work' : 'working in the area',
        isSuspicious,
        witnessedDefectId: defectId,
      };
      observer.observations.push(obs);
      if (observer.observations.length > 15) {
        observer.observations.shift();
      }

      // If Bazza directly witnesses sabotage
      if (observer.isPlayer && isSuspicious) {
        addDiaryEntry(state, {
          category: 'suspicious',
          title: `Spotted Dodgy Activity!`,
          detail: `Bazza saw ${actor.name} acting suspiciously in ${ZONES[zoneId].name}!`,
          zoneId,
          relatedCharacterId: actorId,
        });
        addNotification(
          state,
          `Suss behaviour spotted: ${actor.name} in ${ZONES[zoneId].name}!`,
          'danger'
        );
      }
    }
  }
}

function recalculateConstructionProgress(state: SimulationState): void {
  const workstations = Object.values(state.workstations);
  if (workstations.length === 0) return;

  const avgWs =
    workstations.reduce((sum, w) => sum + (w.inspectionCompleted ? 100 : w.progress * 0.6), 0) /
    workstations.length;

  const unresolvedDefects = Object.values(state.defects).filter((d) => !d.rectified).length;
  const penalty = Math.min(25, unresolvedDefects * 4);
  const accusationPenalty =
    state.incorrectAccusations * state.config.incorrectAccusationProgressPenalty;

  state.constructionProgress = Math.max(
    0,
    Math.min(100, Math.round(avgWs - penalty - accusationPenalty * 0.35))
  );
}

let passiveObsTimer = 0;

export function stepSimulation(
  state: SimulationState,
  dt: number,
  rng: () => number = Math.random
): void {
  if (state.status !== 'playing') return;

  state.elapsedSeconds += dt;
  state.timeRemainingSeconds = Math.max(0, state.timeRemainingSeconds - dt);

  if (state.toolboxTalkCooldown > 0) {
    state.toolboxTalkCooldown = Math.max(0, state.toolboxTalkCooldown - dt);
  }

  // Update disabled workstations
  for (const ws of Object.values(state.workstations)) {
    if (ws.status === 'disabled') {
      ws.disabledTimer -= dt;
      if (ws.disabledTimer <= 0) {
        ws.disabledTimer = 0;
        ws.status = ws.inspectionCompleted ? 'completed' : 'pending';
        addNotification(state, `${ws.name} is back online.`, 'info');
      }
    }
  }

  // Update NPCs
  for (const char of Object.values(state.characters)) {
    if (!char.isActive) continue;
    if (!char.isPlayer) {
      updateNpcController(state, char, dt, rng, (a) => dispatchAction(state, a, rng));
    }
  }

  // Move all active characters
  for (const char of Object.values(state.characters)) {
    if (!char.isActive) continue;
    if (char.isMoving) {
      char.position = moveWithCollision(char.position, char.velocity.x, char.velocity.y, dt);
      const newZone = getZoneAtPosition(char.position);
      if (newZone !== char.currentZone) {
        char.currentZone = newZone;
        char.recentZoneHistory.push({ zoneId: newZone, timestamp: state.elapsedSeconds });
        if (char.recentZoneHistory.length > 10) {
          char.recentZoneHistory.shift();
        }
      }
    }
  }

  // Periodic passive observations between NPCs so witnesses have real whereabouts
  passiveObsTimer += dt;
  if (passiveObsTimer >= 3.5) {
    passiveObsTimer = 0;
    recordPassiveSightings(state);
  }

  checkWinLoss(state);
}

function recordPassiveSightings(state: SimulationState): void {
  const activeChars = Object.values(state.characters).filter((c) => c.isActive);
  for (const observer of activeChars) {
    if (observer.isPlayer) continue;
    const radius =
      state.config.observationRadiusPx *
      CHARACTER_DEFINITIONS[observer.id].traits.observationRadiusMultiplier;
    for (const subject of activeChars) {
      if (subject.id === observer.id || subject.isPlayer) continue;
      const dist = Math.hypot(
        observer.position.x - subject.position.x,
        observer.position.y - subject.position.y
      );
      if (dist <= radius && hasLineOfSight(observer.position, subject.position)) {
        const last = observer.observations[observer.observations.length - 1];
        if (
          last &&
          last.subjectId === subject.id &&
          last.zoneId === subject.currentZone &&
          state.elapsedSeconds - last.timestamp < 15
        ) {
          continue;
        }
        observer.observations.push({
          id: nextId('obs'),
          observerId: observer.id,
          subjectId: subject.id,
          zoneId: subject.currentZone,
          zoneName: ZONES[subject.currentZone].name,
          timestamp: state.elapsedSeconds,
          activity: subject.lastActivityDescription || 'in the area',
          isSuspicious: subject.npcState === 'sabotaging',
        });
        if (observer.observations.length > 15) {
          observer.observations.shift();
        }
      }
    }
  }
}

function checkWinLoss(state: SimulationState): void {
  if (state.status === 'ended') return;

  const activeCrewCount = Object.values(state.characters).filter((c) => c.isActive).length;
  if (activeCrewCount < state.config.minActiveCrewRequired) {
    endMatch(
      state,
      false,
      'Too many tradies were stood down! There is not enough crew left to finish the pour.'
    );
    return;
  }

  const unresolvedCritical = Object.values(state.defects).filter(
    (d) => !d.rectified && d.severity === 'critical'
  ).length;
  if (unresolvedCritical >= state.config.maxCriticalDefects) {
    endMatch(
      state,
      false,
      'Too many critical defects piled up! The site engineer shut the job down.'
    );
    return;
  }

  const allInspectionsDone = Object.values(state.workstations).every(
    (w) => w.inspectionCompleted
  );
  const unresolvedAny = Object.values(state.defects).some((d) => !d.rectified);

  if (
    allInspectionsDone &&
    !unresolvedAny &&
    state.constructionProgress >= state.config.targetProgress
  ) {
    endMatch(
      state,
      true,
      'Every hold point passed with zero unresolved defects! Concrete pour approved!'
    );
    return;
  }

  if (state.timeRemainingSeconds <= 0) {
    endMatch(
      state,
      false,
      'Knock-off whistle blew before the foundation inspections were completed!'
    );
  }
}

export function computePerformanceRating(
  victory: boolean,
  progress: number,
  incorrectAccusations: number,
  timeRemaining: number
): PerformanceRating {
  if (!victory) {
    if (progress < 35 || incorrectAccusations >= 3) return 'Absolute Liability';
    if (progress < 65) return 'Dodgy Subbie';
    return 'Smoko Specialist';
  }
  if (incorrectAccusations === 0 && timeRemaining >= 220) return 'Certified Legend';
  if (incorrectAccusations === 0) return 'Hold Point Hero';
  return 'Fair Dinkum Tradie';
}

function endMatch(state: SimulationState, victory: boolean, reason: string): void {
  state.status = 'ended';
  const allDefects = Object.values(state.defects);
  const saboteurDef = CHARACTER_DEFINITIONS[state.hidden.saboteurId];

  const rating = computePerformanceRating(
    victory,
    state.constructionProgress,
    state.incorrectAccusations,
    state.timeRemainingSeconds
  );

  state.result = {
    victory,
    reason,
    saboteurId: state.hidden.saboteurId,
    saboteurName: saboteurDef.name,
    constructionProgress: state.constructionProgress,
    inspectionsCompleted: state.inspectionsCompleted,
    defectsDiscovered: allDefects.filter((d) => d.discovered).length,
    defectsRectified: allDefects.filter((d) => d.rectified).length,
    incorrectAccusations: state.incorrectAccusations,
    timeRemaining: Math.round(state.timeRemainingSeconds),
    rating,
  };
}

/**
 * Returns a sanitized view of the simulation state that never leaks
 * the saboteur's identity or undiscovered/uninvestigated defect origins.
 */
export function getPublicView(state: SimulationState): PublicSimulationView {
  const defects = Object.values(state.defects);
  const visibleDefects = defects
    .filter((d) => d.discovered || d.visibleInWorld)
    .map((d) => {
      const { origin: _o, responsibleCharacterId: _r, ...rest } = d;
      if (state.status === 'ended') {
        return { ...rest, origin: _o, responsibleCharacterId: _r };
      }
      return rest;
    });

  const discovered = defects.filter((d) => d.discovered && !d.rectified);

  return {
    status: state.status,
    elapsedSeconds: state.elapsedSeconds,
    timeRemainingSeconds: state.timeRemainingSeconds,
    constructionProgress: state.constructionProgress,
    inspectionsCompleted: state.inspectionsCompleted,
    incorrectAccusations: state.incorrectAccusations,
    toolboxTalksRemaining: state.toolboxTalksRemaining,
    toolboxTalkCooldown: state.toolboxTalkCooldown,
    characters: state.characters,
    workstations: state.workstations,
    visibleDefects,
    unresolvedDiscoveredCount: discovered.length,
    criticalDiscoveredCount: discovered.filter((d) => d.severity === 'critical').length,
    diary: state.diary,
    result: state.result,
    notifications: state.notifications,
  };
}
