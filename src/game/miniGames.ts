import {
  FormworkMiniGame,
  InspectionRecordMiniGame,
  MiniGameData,
  MiniGameType,
  ReinforcementMiniGame,
  SlumpTestMiniGame,
} from './types';

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function generateMiniGame(
  type: MiniGameType,
  workstationId: string,
  seed: number = Date.now()
): MiniGameData {
  const rng = createRng(seed);

  switch (type) {
    case 'reinforcement':
      return generateReinforcementGame(workstationId, rng);
    case 'formwork':
      return generateFormworkGame(workstationId, rng);
    case 'slump_test':
      return generateSlumpTestGame(workstationId, rng);
    case 'inspection_record':
      return generateInspectionRecordGame(workstationId, rng);
  }
}

function generateReinforcementGame(workstationId: string, rng: () => number): ReinforcementMiniGame {
  const rows = 4;
  const cols = 4;
  const total = rows * cols;
  const defectCount = 2 + Math.floor(rng() * 2); // 2 or 3 defects
  const indices = Array.from({ length: total }, (_, i) => i);

  // Shuffle indices
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  const defectSet = new Set(indices.slice(0, defectCount));
  const cells: ReinforcementMiniGame['cells'] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      let status: 'ok' | 'missing' | 'misaligned' = 'ok';
      if (defectSet.has(idx)) {
        status = rng() < 0.5 ? 'missing' : 'misaligned';
      }
      cells.push({ row: r, col: c, status });
    }
  }

  return {
    type: 'reinforcement',
    workstationId,
    title: 'Reinforcement Cage Inspection',
    rows,
    cols,
    cells,
    defectCount,
  };
}

function generateFormworkGame(workstationId: string, rng: () => number): FormworkMiniGame {
  const baseElements: Omit<FormworkMiniGame['elements'][number], 'defective' | 'defectHint'>[] = [
    { id: 'panel_n', label: 'North Shutter Panel', x: 50, y: 26, w: 220, h: 24, kind: 'panel' },
    { id: 'panel_s', label: 'South Shutter Panel', x: 50, y: 156, w: 220, h: 24, kind: 'panel' },
    { id: 'brace_w', label: 'West Corner Brace', x: 26, y: 40, w: 24, h: 126, kind: 'brace' },
    { id: 'brace_e', label: 'East Corner Brace', x: 270, y: 40, w: 24, h: 126, kind: 'brace' },
    { id: 'tie_1', label: 'Tie Rod #1', x: 105, y: 50, w: 14, h: 106, kind: 'tie' },
    { id: 'tie_2', label: 'Tie Rod #2', x: 200, y: 50, w: 14, h: 106, kind: 'tie' },
    { id: 'prop_1', label: 'Acrow Prop Left', x: 75, y: 184, w: 30, h: 22, kind: 'prop' },
    { id: 'prop_2', label: 'Acrow Prop Right', x: 215, y: 184, w: 30, h: 22, kind: 'prop' },
  ];

  const defectCount = 2 + Math.floor(rng() * 2); // 2 or 3
  const idxs = baseElements.map((_, i) => i);
  for (let i = idxs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [idxs[i], idxs[j]] = [idxs[j], idxs[i]];
  }
  const chosen = new Set(idxs.slice(0, defectCount));
  const hints = ['Out of plumb / crooked', 'Missing locking pin', 'Gapped joint', 'Unsecured base'];

  const elements = baseElements.map((el, i) => ({
    ...el,
    defective: chosen.has(i),
    defectHint: chosen.has(i) ? hints[Math.floor(rng() * hints.length)] : 'Aligned & secured',
  }));

  return {
    type: 'formwork',
    workstationId,
    title: 'Formwork Alignment Check',
    elements,
    defectCount,
  };
}

function generateSlumpTestGame(workstationId: string, rng: () => number): SlumpTestMiniGame {
  const specs = [
    { mixGrade: 'N25 Footing Mix', targetMinMm: 70, targetMaxMm: 100 },
    { mixGrade: 'N32 Slab Mix', targetMinMm: 80, targetMaxMm: 110 },
    { mixGrade: 'S40 Structural Mix', targetMinMm: 65, targetMaxMm: 95 },
  ];
  const spec = specs[Math.floor(rng() * specs.length)];
  const shouldPass = rng() < 0.55;

  let measuredMm: number;
  if (shouldPass) {
    measuredMm =
      spec.targetMinMm + Math.floor(rng() * (spec.targetMaxMm - spec.targetMinMm + 1));
  } else {
    const tooWet = rng() < 0.5;
    if (tooWet) {
      measuredMm = spec.targetMaxMm + 15 + Math.floor(rng() * 35);
    } else {
      measuredMm = Math.max(20, spec.targetMinMm - 15 - Math.floor(rng() * 25));
    }
  }

  return {
    type: 'slump_test',
    workstationId,
    title: 'Concrete Slump Test',
    mixGrade: spec.mixGrade,
    targetMinMm: spec.targetMinMm,
    targetMaxMm: spec.targetMaxMm,
    measuredMm,
    shouldPass,
  };
}

function generateInspectionRecordGame(
  workstationId: string,
  rng: () => number
): InspectionRecordMiniGame {
  const lotNum = 100 + Math.floor(rng() * 899);
  const templates: InspectionRecordMiniGame['fields'][] = [
    [
      { id: 'lot', label: 'Lot ID', value: `FND-${lotNum}`, expectedHint: 'Valid Lot ID', isError: false },
      { id: 'cover', label: 'Rebar Cover (Spec: ≥ 50mm)', value: '28mm', expectedHint: 'Below 50mm minimum!', isError: true },
      { id: 'grade', label: 'Concrete Grade (Spec: N32)', value: 'N32', expectedHint: 'Matches N32 spec', isError: false },
      { id: 'signoff', label: 'Engineer Sign-off', value: 'PENDING / BLANK', expectedHint: 'Missing sign-off!', isError: true },
      { id: 'date', label: 'Pour Date', value: 'TODAY', expectedHint: 'Valid date', isError: false },
    ],
    [
      { id: 'lot', label: 'Lot ID', value: `REO-${lotNum}`, expectedHint: 'Valid Lot ID', isError: false },
      { id: 'spacing', label: 'Bar Spacing (Spec: 200mm)', value: '350mm', expectedHint: 'Exceeds 200mm max spacing!', isError: true },
      { id: 'tie_wire', label: 'Tie Wire Check', value: 'OK - 100%', expectedHint: 'Passed', isError: false },
      { id: 'docket', label: 'Batch Docket #', value: 'MISSING', expectedHint: 'Missing batch docket!', isError: true },
      { id: 'inspector', label: 'QA Inspector', value: 'Bazza', expectedHint: 'Recorded', isError: false },
    ],
    [
      { id: 'lot', label: 'Lot ID', value: `FRM-${lotNum}`, expectedHint: 'Valid Lot ID', isError: false },
      { id: 'plumb', label: 'Plumb Tolerance (≤ 5mm)', value: '3mm', expectedHint: 'Within tolerance', isError: false },
      { id: 'props', label: 'Acrow Props Locked', value: 'NO - 2 LOOSE', expectedHint: 'Props not locked!', isError: true },
      { id: 'clean', label: 'Debris Cleared', value: 'YES', expectedHint: 'Clean', isError: false },
      { id: 'pour_ok', label: 'Hold Point Released', value: 'YES (WITHOUT SIGN-OFF)', expectedHint: 'Released without sign-off!', isError: true },
    ],
  ];

  const chosen = templates[Math.floor(rng() * templates.length)];
  // Randomly flip one error or keep 2 errors for variety
  const errorCount = chosen.filter((f) => f.isError).length;

  return {
    type: 'inspection_record',
    workstationId,
    title: 'ITP Inspection Record Check',
    fields: chosen,
    errorCount,
  };
}
