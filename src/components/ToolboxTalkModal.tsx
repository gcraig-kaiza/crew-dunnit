import React, { useState } from 'react';
import { CHARACTER_DEFINITIONS, SUBBIE_IDS } from '../game/config';
import { getCharacterPortraitUrl } from '../game/pixelArt';
import { CharacterId, PublicSimulationView } from '../game/types';

interface ToolboxTalkModalProps {
  view: PublicSimulationView;
  onStandDown: (targetId: CharacterId) => void;
  onCloseMeeting: () => void;
}

export const ToolboxTalkModal: React.FC<ToolboxTalkModalProps> = ({
  view,
  onStandDown,
  onCloseMeeting,
}) => {
  const [selectedId, setSelectedId] = useState<CharacterId | null>(null);
  const [confirmMessage, setConfirmMessage] = useState<string | null>(null);

  const evidenceEntries = view.diary
    .filter((e) => e.category === 'witness' || e.category === 'suspicious' || e.category === 'defect')
    .slice(-6)
    .reverse();

  const handleStandDown = () => {
    if (!selectedId) return;
    const name = CHARACTER_DEFINITIONS[selectedId].name;
    setConfirmMessage(`"Righto ${name}, grab your esky. You're off the job."`);
    setTimeout(() => {
      onStandDown(selectedId);
    }, 1100);
  };

  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{
          width: '100%',
          maxWidth: 760,
          maxHeight: '90vh',
          overflowY: 'auto',
          padding: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: '#facc15', fontWeight: 700 }}>TOOLBOX TALK</div>
            <h2 style={{ margin: 0, fontSize: 20 }}>Who's Doing the Dodgy?</h2>
          </div>
          <button className="btn-secondary" onClick={onCloseMeeting} disabled={!!confirmMessage}>
            End Meeting Without Accusation
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 10, marginBottom: 16 }}>
          {SUBBIE_IDS.map((id) => {
            const char = view.characters[id];
            const def = CHARACTER_DEFINITIONS[id];
            const isSelected = selectedId === id;
            const active = char?.isActive;
            return (
              <button
                key={id}
                disabled={!active || !!confirmMessage}
                onClick={() => setSelectedId(id)}
                style={{
                  padding: 10,
                  borderRadius: 8,
                  border: isSelected ? '3px solid #facc15' : '2px solid #334155',
                  background: !active ? '#020617' : isSelected ? '#7c2d12' : '#1e293b',
                  opacity: active ? 1 : 0.45,
                  color: '#f8fafc',
                  cursor: active ? 'pointer' : 'not-allowed',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <img
                  src={getCharacterPortraitUrl(id)}
                  alt={def.name}
                  style={{ width: 48, height: 48, borderRadius: 6, imageRendering: 'pixelated' }}
                />
                <div style={{ fontWeight: 800, fontSize: 13 }}>{def.name}</div>
                <div style={{ fontSize: 10, color: '#94a3b8' }}>
                  {active ? def.roleTitle : 'STOOD DOWN'}
                </div>
              </button>
            );
          })}
        </div>

        <div
          style={{
            background: '#1e293b',
            border: '1px solid #334155',
            borderRadius: 8,
            padding: 12,
            marginBottom: 14,
          }}
        >
          <div style={{ fontSize: 12, fontWeight: 700, color: '#facc15', marginBottom: 6 }}>
            RECENT EVIDENCE & OBSERVATIONS
          </div>
          {evidenceEntries.length === 0 ? (
            <div style={{ fontSize: 12, color: '#94a3b8' }}>
              No witness statements or defects logged yet. Question the crew first!
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {evidenceEntries.map((e) => (
                <div key={e.id} style={{ fontSize: 12, color: '#cbd5e1' }}>
                  • <strong>{e.title}:</strong> {e.detail}
                </div>
              ))}
            </div>
          )}
        </div>

        {confirmMessage ? (
          <div
            style={{
              padding: 14,
              borderRadius: 8,
              background: '#7f1d1d',
              border: '2px solid #facc15',
              textAlign: 'center',
              fontWeight: 800,
              fontSize: 15,
            }}
          >
            {confirmMessage}
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
            <div style={{ fontSize: 12, color: '#cbd5e1' }}>
              {selectedId
                ? `Selected: ${CHARACTER_DEFINITIONS[selectedId].name}. Wrong call reduces crew & progress!`
                : 'Select a subbie above to stand them down.'}
            </div>
            <button
              className="btn-danger"
              disabled={!selectedId}
              onClick={handleStandDown}
              style={{ opacity: selectedId ? 1 : 0.5 }}
            >
              Stand Down Suspect
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
