import { CHARACTER_DEFINITIONS, SMOKO_CHILL_TILE, ZONES } from './config';
import {
  findPath,
  getZoneWalkablePoint,
  hasLineOfSight,
  tileToWorldCenter,
} from './pathfinding';
import {
  CharacterId,
  CharacterRuntime,
  Direction,
  GameAction,
  SabotageType,
  SimulationState,
  Workstation,
  ZoneId,
} from './types';

function getDirectionFromDelta(dx: number, dy: number): Direction {
  if (Math.abs(dx) > Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

function isObservedByAnyone(
  state: SimulationState,
  subjectId: CharacterId
): boolean {
  const subject = state.characters[subjectId];
  for (const other of Object.values(state.characters)) {
    if (other.id === subjectId || !other.isActive) continue;
    const obsRadius =
      state.config.observationRadiusPx *
      CHARACTER_DEFINITIONS[other.id].traits.observationRadiusMultiplier;
    const dist = Math.hypot(
      other.position.x - subject.position.x,
      other.position.y - subject.position.y
    );
    if (dist <= obsRadius && hasLineOfSight(other.position, subject.position)) {
      return true;
    }
  }
  return false;
}

export function updateNpcController(
  state: SimulationState,
  npc: CharacterRuntime,
  dt: number,
  rng: () => number,
  dispatch: (action: GameAction) => void
): void {
  if (!npc.isActive || npc.isPlayer) return;

  const def = CHARACTER_DEFINITIONS[npc.id];
  const isSaboteur = state.hidden.saboteurId === npc.id;

  if (npc.sabotageCooldown > 0) {
    npc.sabotageCooldown = Math.max(0, npc.sabotageCooldown - dt);
  }

  npc.stateTimer -= dt;

  // Handle movement along path
  if (npc.npcState === 'walking' && npc.path.length > 0) {
    const target = npc.path[0];
    const dx = target.x - npc.position.x;
    const dy = target.y - npc.position.y;
    const dist = Math.hypot(dx, dy);

    if (dist < 6) {
      npc.path.shift();
      if (npc.path.length === 0) {
        // Arrived at destination
        dispatch({
          type: 'MOVE_CHARACTER',
          characterId: npc.id,
          velocity: { x: 0, y: 0 },
        });
        onNpcArrived(state, npc, rng, dispatch);
      }
    } else {
      const speed = state.config.npcBaseMoveSpeedPx * def.traits.moveSpeedMultiplier;
      const vx = (dx / dist) * speed;
      const vy = (dy / dist) * speed;
      dispatch({
        type: 'MOVE_CHARACTER',
        characterId: npc.id,
        velocity: { x: vx, y: vy },
        facing: getDirectionFromDelta(dx, dy),
      });
    }
    return;
  }

  // Not walking: stop velocity
  if (npc.isMoving) {
    dispatch({
      type: 'MOVE_CHARACTER',
      characterId: npc.id,
      velocity: { x: 0, y: 0 },
    });
  }

  // Sabotage opportunity check while working or observing
  if (
    isSaboteur &&
    npc.sabotageCooldown <= 0 &&
    (npc.npcState === 'working' || npc.npcState === 'idle' || npc.npcState === 'observing')
  ) {
    const nearbyWs = findNearestWorkstation(state, npc.position, 95);
    if (nearbyWs && !isObservedByAnyone(state, npc.id)) {
      const sabotageType = chooseSabotageType(nearbyWs, rng);
      npc.npcState = 'sabotaging';
      npc.stateTimer = 2.5;
      npc.lastActivityDescription = `fiddling near ${nearbyWs.name}`;
      dispatch({
        type: 'PERFORM_SABOTAGE',
        saboteurId: npc.id,
        sabotageType,
        workstationId: nearbyWs.id,
      });
      npc.sabotageCooldown = state.config.sabotageBaseCooldownSeconds * (0.85 + rng() * 0.35);
      return;
    }
  }

  // While working, contribute progress slowly and occasionally make trait-based mistakes
  if (npc.npcState === 'working' && npc.assignedTaskId) {
    const ws = state.workstations[npc.assignedTaskId];
    if (ws && ws.status !== 'disabled' && ws.status !== 'completed') {
      const workRate = 5.5 * def.traits.workSpeedMultiplier;
      dispatch({
        type: 'PERFORM_WORK',
        characterId: npc.id,
        workstationId: ws.id,
        amount: workRate * dt,
      });
    }
  }

  if (npc.stateTimer <= 0) {
    chooseNextNpcAction(state, npc, rng);
  }
}

function findNearestWorkstation(
  state: SimulationState,
  pos: { x: number; y: number },
  maxDist: number
): Workstation | null {
  let best: Workstation | null = null;
  let bestDist = maxDist;
  for (const ws of Object.values(state.workstations)) {
    if (ws.status === 'disabled') continue;
    const d = Math.hypot(ws.position.x - pos.x, ws.position.y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = ws;
    }
  }
  return best;
}

function chooseSabotageType(ws: Workstation, rng: () => number): SabotageType {
  if (ws.status === 'completed' || ws.progress > 55) {
    return rng() < 0.5 ? 'reset_task' : 'alter_inspection';
  }
  const roll = rng();
  if (roll < 0.5) return 'introduce_defect';
  if (roll < 0.78) return 'disable_equipment';
  return 'alter_inspection';
}

function onNpcArrived(
  state: SimulationState,
  npc: CharacterRuntime,
  rng: () => number,
  dispatch: (action: GameAction) => void
): void {
  const def = CHARACTER_DEFINITIONS[npc.id];
  if (npc.assignedTaskId) {
    const ws = state.workstations[npc.assignedTaskId];
    if (ws && ws.status !== 'disabled') {
      npc.npcState = 'working';
      npc.stateTimer = 5 + rng() * 6;
      npc.lastActivityDescription = `working on ${ws.name}`;

      // Chance of accidental mistake or negligence defect (non-saboteur or saboteur acting normal)
      const mistakeRoll = rng();
      if (mistakeRoll < (def.traits.mistakeChance + def.traits.negligenceChance) * 0.25) {
        const isNegligence = rng() < def.traits.negligenceChance / (def.traits.mistakeChance + def.traits.negligenceChance + 0.01);
        dispatch({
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
          position: { x: ws.position.x + (rng() - 0.5) * 28, y: ws.position.y + (rng() - 0.5) * 28 },
          severity: rng() < 0.3 ? 'critical' : 'minor',
          origin: isNegligence ? 'negligence' : 'mistake',
          responsibleCharacterId: npc.id,
          visibleInWorld: rng() < 0.55,
        });
      }
      return;
    }
  }

  if (npc.currentZone === 'smoko_shed') {
    npc.npcState = 'taking_break';
    npc.stateTimer = 5 + rng() * 5;
    npc.lastActivityDescription = 'having a cuppa at the smoko shed';
  } else {
    npc.npcState = rng() < 0.5 ? 'observing' : 'idle';
    npc.stateTimer = 2.5 + rng() * 3.5;
    npc.lastActivityDescription = `checking out ${ZONES[npc.currentZone].name}`;
  }
}

function chooseNextNpcAction(
  state: SimulationState,
  npc: CharacterRuntime,
  rng: () => number
): void {
  const def = CHARACTER_DEFINITIONS[npc.id];
  const isSaboteur = state.hidden.saboteurId === npc.id;

  // Saboteur actively seeks an unobserved workstation when cooldown is ready
  if (isSaboteur && npc.sabotageCooldown <= 0 && rng() < 0.7) {
    const workstations = Object.values(state.workstations).filter((w) => w.status !== 'disabled');
    if (workstations.length > 0) {
      const targetWs = workstations[Math.floor(rng() * workstations.length)];
      npc.assignedTaskId = targetWs.id;
      npc.targetPosition = {
        x: targetWs.position.x + (rng() - 0.5) * 24,
        y: targetWs.position.y + 24,
      };
      npc.path = findPath(npc.position, npc.targetPosition);
      npc.npcState = 'walking';
      npc.stateTimer = 14;
      npc.lastActivityDescription = `heading toward ${ZONES[targetWs.zoneId].name}`;
      return;
    }
  }

  // Decide between smoko break, assigned workstation, or wandering
  if (rng() < def.traits.breakFrequency) {
    npc.assignedTaskId = null;
    npc.targetPosition = tileToWorldCenter(
      SMOKO_CHILL_TILE.x + Math.floor(rng() * 3) - 1,
      SMOKO_CHILL_TILE.y
    );
    npc.path = findPath(npc.position, npc.targetPosition);
    npc.npcState = 'walking';
    npc.stateTimer = 15;
    npc.lastActivityDescription = 'walking to the smoko shed';
    return;
  }

  // Pick a workstation (preferring preferredZones 70% of the time)
  const allWs = Object.values(state.workstations).filter((w) => w.status !== 'disabled');
  const preferredWs = allWs.filter((w) => def.traits.preferredZones.includes(w.zoneId));
  const pool = preferredWs.length > 0 && rng() < 0.72 ? preferredWs : allWs;

  if (pool.length > 0 && rng() < 0.75) {
    const chosen = pool[Math.floor(rng() * pool.length)];
    npc.assignedTaskId = chosen.id;
    npc.targetPosition = {
      x: chosen.position.x + (rng() - 0.5) * 24,
      y: chosen.position.y + 26,
    };
    npc.path = findPath(npc.position, npc.targetPosition);
    npc.npcState = 'walking';
    npc.stateTimer = 16;
    npc.lastActivityDescription = `heading to ${chosen.name}`;
    return;
  }

  // Otherwise wander to a zone
  const zones = Object.keys(ZONES) as ZoneId[];
  const targetZone =
    rng() < 0.6
      ? def.traits.preferredZones[Math.floor(rng() * def.traits.preferredZones.length)]
      : zones[Math.floor(rng() * zones.length)];
  npc.assignedTaskId = null;
  npc.targetPosition = getZoneWalkablePoint(targetZone, rng);
  npc.path = findPath(npc.position, npc.targetPosition);
  npc.npcState = 'walking';
  npc.stateTimer = 14;
  npc.lastActivityDescription = `walking around ${ZONES[targetZone].name}`;
}
