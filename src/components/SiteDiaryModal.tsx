import React from 'react';
import { DiaryEntry } from '../game/types';

interface SiteDiaryModalProps {
  entries: DiaryEntry[];
  onClose: () => void;
}

function formatShiftTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

const BADGE_COLORS: Record<DiaryEntry['category'], { bg: string; label: string }> = {
  defect: { bg: '#dc2626', label: 'DEFECT' },
  inspection: { bg: '#16a34a', label: 'INSPECTION' },
  witness: { bg: '#2563eb', label: 'WITNESS' },
  suspicious: { bg: '#ea580c', label: 'SUSPICIOUS' },
  event: { bg: '#475569', label: 'SITE LOG' },
};

export const SiteDiaryModal: React.FC<SiteDiaryModalProps> = ({ entries, onClose }) => {
  const ordered = [...entries].reverse();

  return (
    <div className="modal-backdrop">
      <div
        className="panel-card"
        style={{
          width: '100%',
          maxWidth: 620,
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          padding: 20,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 12, color: '#facc15', fontWeight: 700 }}>BAZZA'S SITE DIARY</div>
            <h2 style={{ margin: 0, fontSize: 20 }}>Chronological Investigation Log</h2>
          </div>
          <button className="btn-secondary" onClick={onClose}>
            Close (Tab)
          </button>
        </div>

        <div style={{ overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
          {ordered.map((entry) => {
            const badge = BADGE_COLORS[entry.category];
            return (
              <div
                key={entry.id}
                style={{
                  background: '#1e293b',
                  border: '1px solid #334155',
                  borderRadius: 8,
                  padding: 12,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                  <span
                    style={{
                      background: badge.bg,
                      color: '#fff',
                      fontSize: 10,
                      fontWeight: 800,
                      padding: '2px 6px',
                      borderRadius: 4,
                    }}
                  >
                    {badge.label}
                  </span>
                  <span style={{ fontSize: 11, color: '#94a3b8' }}>T+{formatShiftTime(entry.timestamp)}</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 14, color: '#f8fafc', marginBottom: 2 }}>
                  {entry.title}
                </div>
                <div style={{ fontSize: 12, color: '#cbd5e1', lineHeight: 1.4 }}>{entry.detail}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
