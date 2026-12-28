import { describe, expect, it } from 'vitest';
import { SUBBIE_IDS } from '../src/game/config';
import { generateMiniGame } from '../src/game/miniGames';
import { hasLineOfSight, tileToWorldCenter } from '../src/game/pathfinding';
import {
  createInitialState,
  createSeededRng,
  dispatchAction,
  getPublicView,
  stepSimulation,
} from '../src/game/simulation';

describe('Crew Dunnit Core Simulation', () => {
  it('randomly assigns one of The Usual Subbies as saboteur and never Bazza', () => {
    const assigned = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const state = createInitialState({}, seed * 7919);
      expect(state.hidden.saboteurId).not.toBe('bazza');
      expect(SUBBIE_IDS).toContain(state.hidden.saboteurId);
      assigned.add(state.hidden.saboteurId);
    }
    expect(assigned.size).toBeGreaterThan(2);
  });

  it('hides secret saboteur identity and defect origin from public view during active play', () => {
    const state = createInitialState({}, 101, 'shifty_shane');
    dispatchAction(state, {
      type: 'CREATE_DEFECT',
      defectType: 'missing_rebar',
      zoneId: 'rebar_area',
      workstationId: 'ws_rebar_north',
      position: { x: 600, y: 500 },
      severity: 'critical',
      origin: 'sabotage',
      responsibleCharacterId: 'shifty_shane',
      visibleInWorld: true,
    });

    const pub = getPublicView(state);
    expect((pub as unknown as { hidden?: unknown }).hidden).toBeUndefined();
    expect(pub.visibleDefects.length).toBe(1);
    expect(pub.visibleDefects[0].origin).toBeUndefined();
    expect(pub.visibleDefects[0].responsibleCharacterId).toBeUndefined();
  });

  it('handles defect creation, discovery, and rectification', () => {
    const state = createInitialState({}, 202, 'deadline_dave');
    dispatchAction(state, {
      type: 'CREATE_DEFECT',
      defectType: 'misaligned_formwork',
      zoneId: 'foundation_area',
      workstationId: 'ws_formwork_a',
      position: { x: 640, y: 830 },
      severity: 'minor',
      origin: 'mistake',
      responsibleCharacterId: 'rookie_riley',
      visibleInWorld: false,
    });

    // Undiscovered and not visibleInWorld -> not in public view
    expect(getPublicView(state).visibleDefects.length).toBe(0);

    const defectId = Object.keys(state.defects)[0];
    dispatchAction(state, { type: 'DISCOVER_DEFECT', characterId: 'bazza', defectId });
    expect(state.defects[defectId].discovered).toBe(true);
    expect(getPublicView(state).unresolvedDiscoveredCount).toBe(1);

    dispatchAction(state, { type: 'RECTIFY_DEFECT', characterId: 'bazza', defectId });
    expect(state.defects[defectId].rectified).toBe(true);
    expect(getPublicView(state).unresolvedDiscoveredCount).toBe(0);
  });

  it('updates construction progress and rectifies defects on passing inspection, and flags defects on failure', () => {
    const state = createInitialState({}, 303, 'smoko_steve');
    const wsId = 'ws_rebar_north';

    // Fail first
    dispatchAction(state, {
      type: 'COMPLETE_INSPECTION',
      characterId: 'bazza',
      workstationId: wsId,
      passed: false,
    });
    expect(state.workstations[wsId].status).toBe('needs_reinspection');
    expect(Object.values(state.defects).some((d) => d.workstationId === wsId && !d.rectified)).toBe(true);

    // Pass on re-inspection
    dispatchAction(state, {
      type: 'COMPLETE_INSPECTION',
      characterId: 'bazza',
      workstationId: wsId,
      passed: true,
    });
    expect(state.workstations[wsId].inspectionCompleted).toBe(true);
    expect(state.inspectionsCompleted).toBe(1);
    expect(state.constructionProgress).toBeGreaterThan(0);
    expect(Object.values(state.defects).some((d) => d.workstationId === wsId && !d.rectified)).toBe(false);
  });

  it('generates observation evidence when within radius and line of sight, and logs witness statements', () => {
    const state = createInitialState({}, 404, 'shortcut_scotty');
    // Place Mel and Scotty in the open concrete station with clear LOS
    state.characters.methodical_mel.position = tileToWorldCenter(34, 17);
    state.characters.shortcut_scotty.position = tileToWorldCenter(35, 17);
    state.characters.bazza.position = tileToWorldCenter(4, 8); // Far away

    expect(
      hasLineOfSight(
        state.characters.methodical_mel.position,
        state.characters.shortcut_scotty.position
      )
    ).toBe(true);

    dispatchAction(state, {
      type: 'PERFORM_SABOTAGE',
      saboteurId: 'shortcut_scotty',
      sabotageType: 'introduce_defect',
      workstationId: 'ws_slump_test',
    });

    expect(state.characters.methodical_mel.observations.length).toBeGreaterThan(0);
    expect(state.characters.methodical_mel.observations[0].isSuspicious).toBe(true);

    const rng = createSeededRng(404);
    const dialogue = dispatchAction(
      state,
      {
        type: 'QUESTION_NPC',
        questionerId: 'bazza',
        targetId: 'methodical_mel',
        topic: 'anything_dodgy',
      },
      rng
    );

    expect(dialogue).not.toBeNull();
    expect(dialogue?.sharedObservationId).toBeDefined();
    expect(state.diary.some((d) => d.category === 'witness')).toBe(true);
  });

  it('handles correct and incorrect accusations and defeat by insufficient crew', () => {
    // Correct accusation -> instant victory
    const winState = createInitialState({}, 505, 'checklist_charlie');
    dispatchAction(winState, { type: 'CALL_TOOLBOX_TALK', callerId: 'bazza' });
    dispatchAction(winState, {
      type: 'STAND_DOWN_CREW',
      callerId: 'bazza',
      targetId: 'checklist_charlie',
    });
    expect(winState.status).toBe('ended');
    expect(winState.result?.victory).toBe(true);
    expect(winState.result?.saboteurId).toBe('checklist_charlie');

    // Incorrect accusations -> penalty, then defeat when below minActiveCrewRequired
    const loseState = createInitialState({ minActiveCrewRequired: 6 }, 606, 'shifty_shane');
    const innocents = SUBBIE_IDS.filter((id) => id !== 'shifty_shane');
    for (let i = 0; i < 3; i++) {
      dispatchAction(loseState, { type: 'CALL_TOOLBOX_TALK', callerId: 'bazza' });
      loseState.toolboxTalkCooldown = 0;
      dispatchAction(loseState, {
        type: 'STAND_DOWN_CREW',
        callerId: 'bazza',
        targetId: innocents[i],
      });
    }
    expect(loseState.incorrectAccusations).toBe(3);
    expect(loseState.status).toBe('ended');
    expect(loseState.result?.victory).toBe(false);
  });

  it('triggers victory when all inspections pass with zero defects, and defeat on shift timeout or max critical defects', () => {
    // 1. All inspections completed victory
    const progWin = createInitialState({}, 707, 'rookie_riley');
    for (const wsId of Object.keys(progWin.workstations)) {
      dispatchAction(progWin, {
        type: 'COMPLETE_INSPECTION',
        characterId: 'bazza',
        workstationId: wsId,
        passed: true,
      });
    }
    expect(progWin.status).toBe('ended');
    expect(progWin.result?.victory).toBe(true);

    // 2. Timeout defeat
    const timeoutState = createInitialState({ shiftDurationSeconds: 5 }, 808, 'smoko_steve');
    stepSimulation(timeoutState, 6);
    expect(timeoutState.status).toBe('ended');
    expect(timeoutState.result?.victory).toBe(false);

    // 3. Max critical defects defeat
    const defectLose = createInitialState({ maxCriticalDefects: 2 }, 909, 'deadline_dave');
    for (let i = 0; i < 2; i++) {
      dispatchAction(defectLose, {
        type: 'CREATE_DEFECT',
        defectType: 'dodgy_slump',
        zoneId: 'concrete_station',
        workstationId: 'ws_slump_test',
        position: { x: 1000, y: 500 },
        severity: 'critical',
        origin: 'sabotage',
        responsibleCharacterId: 'deadline_dave',
        visibleInWorld: true,
      });
    }
    expect(defectLose.status).toBe('ended');
    expect(defectLose.result?.victory).toBe(false);
  });

  it('randomises mini-games across seeds and isolates state on match reset', () => {
    const g1 = generateMiniGame('reinforcement', 'ws_rebar_north', 111);
    const g2 = generateMiniGame('reinforcement', 'ws_rebar_north', 222);
    expect(g1.type).toBe('reinforcement');
    expect(g2.type).toBe('reinforcement');
    expect(JSON.stringify(g1)).not.toBe(JSON.stringify(g2));

    const matchA = createInitialState({}, 1234, 'smoko_steve');
    dispatchAction(matchA, {
      type: 'COMPLETE_INSPECTION',
      characterId: 'bazza',
      workstationId: 'ws_slump_test',
      passed: true,
    });
    const matchB = createInitialState({}, 5678, 'methodical_mel');
    expect(matchB.inspectionsCompleted).toBe(0);
    expect(matchB.constructionProgress).toBe(0);
    expect(matchB.hidden.saboteurId).toBe('methodical_mel');
  });
});
