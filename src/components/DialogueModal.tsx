import React, { useState } from 'react';
import { CHARACTER_DEFINITIONS } from '../game/config';
import { DialogueResponse } from '../game/dialogue';
import { getCharacterPortraitUrl } from '../game/pixelArt';
import { CharacterId, DialogueTopic } from '../game/types';

interface DialogueModalProps {
  npcId: CharacterId;
  onAsk: (topic: DialogueTopic) => DialogueResponse | null;
  onClose: () => void;
}

const TOPICS: { topic: DialogueTopic; label: string }[] = [
  { topic: 'working_on', label: 'What have you been working on?' },
  { topic: 'where_been', label: 'Where have you been?' },
  { topic: 'anything_dodgy', label: 'Have you noticed anything dodgy?' },
  { topic: 'seen_near_defect', label: 'Seen anyone near the defective work?' },
];

export const DialogueModal: React.FC<DialogueModalProps> = ({ npcId, onAsk, onClose }) => {
  const def = CHARACTER_DEFINITIONS[npcId];
  const [response, setResponse] = useState<DialogueResponse | null>(null);
  const portraitUrl = getCharacterPortraitUrl(npcId);

  const handleTopic = (topic: DialogueTopic) => {
    const res = onAsk(topic);
    if (res) setResponse(res);
  };

  return (
    <div className="modal-backdrop">
      <div className="panel-card" style={{ width: '100%', maxWidth: 500, padding: 20 }}>
        <div style={{ display: 'flex', gap: 14, alignItems: 'center', marginBottom: 14 }}>
          <img
            src={portraitUrl}
            alt={def.name}
            style={{
              width: 64,
              height: 64,
              borderRadius: 8,
              border: '2px solid #facc15',
              imageRendering: 'pixelated',
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, color: '#facc15' }}>{def.name}</div>
            <div style={{ fontSize: 12, color: '#94a3b8' }}>{def.roleTitle}</div>
            <div style={{ fontSize: 12, color: '#cbd5e1', marginTop: 4 }}>{def.bio}</div>
          </div>
          <button className="btn-secondary" onClick={onClose} style={{ alignSelf: 'flex-start' }}>
            Close
          </button>
        </div>

        <div
          style={{
            background: '#1e293b',
            border: '2px solid #334155',
            borderRadius: 8,
            padding: 14,
            minHeight: 76,
            marginBottom: 14,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          {response ? (
            <div>
              <div style={{ fontSize: 14, lineHeight: 1.45, color: '#f8fafc' }}>
                "{response.lines.join(' ')}"
              </div>
              {response.sharedObservationId && (
                <div style={{ fontSize: 11, color: '#4ade80', marginTop: 6 }}>
                  ✓ Logged statement to Site Diary
                </div>
              )}
            </div>
          ) : (
            <div style={{ fontSize: 13, color: '#94a3b8' }}>
              "G'day Bazza. What's the word?" — Pick a question below.
            </div>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr', gap: 8 }}>
          {TOPICS.map((t) => (
            <button
              key={t.topic}
              className="btn-secondary"
              style={{ textAlign: 'left', padding: '10px 12px' }}
              onClick={() => handleTopic(t.topic)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
