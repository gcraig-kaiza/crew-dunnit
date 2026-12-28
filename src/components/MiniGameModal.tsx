import React, { useMemo, useState } from 'react';
import { generateMiniGame } from '../game/miniGames';
import { MiniGameType } from '../game/types';

interface MiniGameModalProps {
  workstationId: string;
  workstationName: string;
  miniGameType: MiniGameType;
  onComplete: (passed: boolean) => void;
  onClose: () => void;
}

export const MiniGameModal: React.FC<MiniGameModalProps> = ({
  workstationId,
  workstationName,
  miniGameType,
  onComplete,
  onClose,
}) => {
  const game = useMemo(
    () => generateMiniGame(miniGameType, workstationId, Date.now()),
    [miniGameType, workstationId]
  );

  const [selectedCells, setSelectedCells] = useState<Set<string>>(new Set());
  const [selectedFormwork, setSelectedFormwork] = useState<Set<string>>(new Set());
  const [selectedRecordFields, setSelectedRecordFields] = useState<Set<string>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);

  const toggleSet = (setter: React.Dispatch<React.SetStateAction<Set<string>>>, key: string) => {
    if (feedback) return;
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const finishWithResult = (passed: boolean, msg: string) => {
    setFeedback(msg);
    setTimeout(() => {
      onComplete(passed);
    }, 900);
  };

  const submitReinforcement = () => {
    if (game.type !== 'reinforcement') return;
    const expected = new Set(
      game.cells.filter((c) => c.status !== 'ok').map((c) => `${c.row}_${c.col}`)
    );
    const passed =
      selectedCells.size === expected.size &&
      Array.from(expected).every((k) => selectedCells.has(k));
    finishWithResult(
      passed,
      passed
        ? 'Spot on! All dodgy rebar locations flagged.'
        : 'Missed some bad bars or flagged good ones!'
    );
  };

  const submitFormwork = () => {
    if (game.type !== 'formwork') return;
    const expected = new Set(game.elements.filter((e) => e.defective).map((e) => e.id));
    const passed =
      selectedFormwork.size === expected.size &&
      Array.from(expected).every((k) => selectedFormwork.has(k));
    finishWithResult(
      passed,
      passed
        ? 'Ripper! Formwork defects identified.'
        : 'Incorrect formwork call — check those props & ties!'
    );
  };

  const submitSlump = (playerSaysPass: boolean) => {
    if (game.type !== 'slump_test') return;
    const passed = playerSaysPass === game.shouldPass;
    finishWithResult(
      passed,
      passed
        ? 'Good eye! Slump test logged accurately.'
        : `Wrong call! Spec was ${game.targetMinMm}–${game.targetMaxMm}mm (measured ${game.measuredMm}mm).`
    );
  };

  const submitRecord = () => {
    if (game.type !== 'inspection_record') return;
    const expected = new Set(game.fields.filter((f) => f.isError).map((f) => f.id));
    const passed =
      selectedRecordFields.size === expected.size &&
      Array.from(expected).every((k) => selectedRecordFields.has(k));
    finishWithResult(
      passed,
      passed
        ? 'Paperwork audited! Charlie would be proud.'
        : 'Missed an ITP discrepancy on the sheet!'
    );
  };

  return (
    <div className="modal-backdrop">
      <div className="panel-card" style={{ width: '100%', maxWidth: 480, padding: 20 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 12, color: '#facc15', fontWeight: 700 }}>{workstationName.toUpperCase()}</div>
            <h2 style={{ margin: 0, fontSize: 18 }}>{game.title}</h2>
          </div>
          <button className="btn-secondary" onClick={onClose} style={{ padding: '4px 10px' }}>
            ESC
          </button>
        </div>

        {game.type === 'reinforcement' && (
          <div>
            <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 0 }}>
              Tap all <strong>{game.defectCount}</strong> missing or misaligned rebar intersections:
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: `repeat(${game.cols}, 1fr)`,
                gap: 8,
                background: '#1e293b',
                padding: 12,
                borderRadius: 8,
                marginBottom: 14,
              }}
            >
              {game.cells.map((cell) => {
                const key = `${cell.row}_${cell.col}`;
                const isSelected = selectedCells.has(key);
                return (
                  <button
                    key={key}
                    onClick={() => toggleSet(setSelectedCells, key)}
                    style={{
                      height: 56,
                      borderRadius: 6,
                      border: isSelected ? '3px solid #facc15' : '2px solid #475569',
                      background: isSelected ? '#7c2d12' : '#0f172a',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      fontWeight: 700,
                    }}
                  >
                    {cell.status === 'ok' && <span style={{ color: '#94a3b8' }}>┼ REO OK</span>}
                    {cell.status === 'missing' && <span style={{ color: '#f87171' }}>◌ MISSING</span>}
                    {cell.status === 'misaligned' && <span style={{ color: '#fb923c' }}>╱ CROOKED</span>}
                  </button>
                );
              })}
            </div>
            <button className="btn-primary" style={{ width: '100%' }} onClick={submitReinforcement} disabled={!!feedback}>
              Submit Inspection ({selectedCells.size} flagged)
            </button>
          </div>
        )}

        {game.type === 'formwork' && (
          <div>
            <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 0 }}>
              Select the <strong>{game.defectCount}</strong> misaligned or defective formwork components:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {game.elements.map((el) => {
                const isSelected = selectedFormwork.has(el.id);
                return (
                  <button
                    key={el.id}
                    onClick={() => toggleSet(setSelectedFormwork, el.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: isSelected ? '2px solid #facc15' : '1px solid #334155',
                      background: isSelected ? '#7c2d12' : '#1e293b',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      fontSize: 13,
                    }}
                  >
                    <span style={{ fontWeight: 700 }}>{el.label}</span>
                    <span style={{ color: el.defective ? '#fb923c' : '#4ade80', fontSize: 12 }}>
                      {el.defectHint}
                    </span>
                  </button>
                );
              })}
            </div>
            <button className="btn-primary" style={{ width: '100%' }} onClick={submitFormwork} disabled={!!feedback}>
              Verify Formwork ({selectedFormwork.size} flagged)
            </button>
          </div>
        )}

        {game.type === 'slump_test' && (
          <div>
            <div
              style={{
                background: '#1e293b',
                padding: 16,
                borderRadius: 8,
                marginBottom: 16,
                border: '1px solid #334155',
              }}
            >
              <div style={{ fontSize: 13, color: '#94a3b8' }}>Mix Grade</div>
              <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 10 }}>{game.mixGrade}</div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span>Acceptable Spec:</span>
                <strong style={{ color: '#4ade80' }}>
                  {game.targetMinMm}mm – {game.targetMaxMm}mm
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 18 }}>
                <span>Measured Slump:</span>
                <strong style={{ color: '#facc15' }}>{game.measuredMm}mm</strong>
              </div>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <button className="btn-primary" onClick={() => submitSlump(true)} disabled={!!feedback}>
                PASS MIX
              </button>
              <button className="btn-danger" onClick={() => submitSlump(false)} disabled={!!feedback}>
                FAIL MIX
              </button>
            </div>
          </div>
        )}

        {game.type === 'inspection_record' && (
          <div>
            <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 0 }}>
              Tap all <strong>{game.errorCount}</strong> incorrect, missing, or dodgy ITP entries:
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 14 }}>
              {game.fields.map((f) => {
                const isSelected = selectedRecordFields.has(f.id);
                return (
                  <button
                    key={f.id}
                    onClick={() => toggleSet(setSelectedRecordFields, f.id)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 12px',
                      borderRadius: 6,
                      border: isSelected ? '2px solid #facc15' : '1px solid #334155',
                      background: isSelected ? '#7c2d12' : '#1e293b',
                      color: '#f8fafc',
                      cursor: 'pointer',
                      fontSize: 13,
                      textAlign: 'left',
                    }}
                  >
                    <span style={{ color: '#94a3b8' }}>{f.label}</span>
                    <strong style={{ color: '#f8fafc' }}>{f.value}</strong>
                  </button>
                );
              })}
            </div>
            <button className="btn-primary" style={{ width: '100%' }} onClick={submitRecord} disabled={!!feedback}>
              Sign Off Audit ({selectedRecordFields.size} flagged)
            </button>
          </div>
        )}

        {feedback && (
          <div
            style={{
              marginTop: 12,
              padding: 10,
              borderRadius: 6,
              background: '#020617',
              border: '2px solid #facc15',
              textAlign: 'center',
              fontWeight: 700,
              color: '#facc15',
            }}
          >
            {feedback}
          </div>
        )}
      </div>
    </div>
  );
};
