import React from 'react';
import { getCharacterPortraitUrl } from '../game/pixelArt';
import { MatchResult } from '../game/types';

export const MainMenu: React.FC<{
  onPlay: () => void;
  onHowToPlay: () => void;
  onSettings: () => void;
}> = ({ onPlay, onHowToPlay, onSettings }) => {
  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        background: 'radial-gradient(circle at top, #1e293b 0%, #090d16 75%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 20,
      }}
    >
      <div className="panel-card" style={{ maxWidth: 520, width: '100%', padding: 28, textAlign: 'center' }}>
        <div
          style={{
            display: 'inline-block',
            background: '#facc15',
            color: '#0f172a',
            fontWeight: 900,
            fontSize: 12,
            padding: '4px 10px',
            borderRadius: 4,
            marginBottom: 10,
          }}
        >
          LEVEL 1: DODGY FOUNDATIONS
        </div>
        <h1 style={{ fontSize: 40, margin: '4px 0', color: '#f97316', letterSpacing: 2 }}>
          CREW DUNNIT
        </h1>
        <p style={{ color: '#cbd5e1', fontSize: 13, marginTop: 4, marginBottom: 22 }}>
          Quality inspections, concrete pours & catching the site saboteur.
        </p>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 20 }}>
          <img
            src={getCharacterPortraitUrl('bazza')}
            alt="Bazza"
            style={{
              width: 84,
              height: 84,
              borderRadius: 10,
              border: '3px solid #facc15',
              imageRendering: 'pixelated',
            }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button className="btn-primary" style={{ fontSize: 16, padding: 13 }} onClick={onPlay}>
            PLAY GAME
          </button>
          <button className="btn-secondary" onClick={onHowToPlay}>
            HOW TO PLAY
          </button>
          <button className="btn-secondary" onClick={onSettings}>
            SETTINGS
          </button>
        </div>
      </div>
    </div>
  );
};

export const HowToPlayModal: React.FC<{ onClose: () => void }> = ({ onClose }) => (
  <div className="modal-backdrop">
    <div className="panel-card" style={{ maxWidth: 560, width: '100%', padding: 22 }}>
      <h2 style={{ marginTop: 0, color: '#facc15' }}>How to Play — Crew Dunnit</h2>
      <div style={{ fontSize: 13, lineHeight: 1.55, color: '#cbd5e1', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div>
          <strong style={{ color: '#f97316' }}>1. Complete Inspections:</strong> Walk up to workstations (yellow <code>!</code>) and press <strong>E / Space</strong> (or tap Interact) to run Rebar, Formwork, Concrete Slump, and ITP Paperwork checks.
        </div>
        <div>
          <strong style={{ color: '#f97316' }}>2. Spot & Rectify Defects:</strong> Not all defects are sabotage! Rookies make mistakes and some tradies cut corners. Inspect and fix red <code>!</code> defects before they pile up.
        </div>
        <div>
          <strong style={{ color: '#f97316' }}>3. Question the Subbies:</strong> Approach any crew member and grill them on where they've been and what they saw. Statements auto-log to your <strong>Site Diary (Tab)</strong>.
        </div>
        <div>
          <strong style={{ color: '#f97316' }}>4. Call a Toolbox Talk:</strong> Head to the yellow Toolbox Talk board near the Site Office to stand down the saboteur. Careful — firing an innocent tradie hurts progress!
        </div>
        <div>
          <strong style={{ color: '#f97316' }}>Controls:</strong> WASD / Arrows to move, E / Space to interact, Tab for Site Diary, Esc to pause. On touch devices, use the on-screen joystick and Interact button.
        </div>
      </div>
      <div style={{ marginTop: 18, textAlign: 'right' }}>
        <button className="btn-primary" onClick={onClose}>
          Got It, Let's Go!
        </button>
      </div>
    </div>
  </div>
);

export const SettingsModal: React.FC<{
  volume: number;
  muted: boolean;
  onVolumeChange: (v: number) => void;
  onToggleMute: () => void;
  onClose: () => void;
}> = ({ volume, muted, onVolumeChange, onToggleMute, onClose }) => (
  <div className="modal-backdrop">
    <div className="panel-card" style={{ maxWidth: 420, width: '100%', padding: 22 }}>
      <h2 style={{ marginTop: 0, color: '#facc15' }}>Audio & Settings</h2>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14, marginBottom: 18 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
          <span>Sound Effects Volume ({Math.round(volume * 100)}%)</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
          />
        </label>
        <button className="btn-secondary" onClick={onToggleMute}>
          {muted ? 'Unmute Audio' : 'Mute Audio'}
        </button>
      </div>
      <button className="btn-primary" style={{ width: '100%' }} onClick={onClose}>
        Done
      </button>
    </div>
  </div>
);

export const ResultsModal: React.FC<{
  result: MatchResult;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}> = ({ result, onPlayAgain, onMainMenu }) => {
  const portrait = getCharacterPortraitUrl(result.saboteurId);
  return (
    <div className="modal-backdrop">
      <div className="panel-card" style={{ maxWidth: 520, width: '100%', padding: 24, textAlign: 'center' }}>
        <div
          style={{
            fontSize: 13,
            fontWeight: 800,
            color: result.victory ? '#4ade80' : '#f87171',
            marginBottom: 4,
          }}
        >
          {result.victory ? 'SHIFT COMPLETE — CREW VICTORY!' : 'SHIFT FAILED — SABOTEUR VICTORY'}
        </div>
        <h2 style={{ margin: '0 0 8px 0', fontSize: 26, color: '#facc15' }}>{result.rating}</h2>
        <p style={{ fontSize: 13, color: '#cbd5e1', marginTop: 0, marginBottom: 16 }}>{result.reason}</p>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            background: '#1e293b',
            padding: 12,
            borderRadius: 8,
            marginBottom: 16,
            textAlign: 'left',
          }}
        >
          <img
            src={portrait}
            alt={result.saboteurName}
            style={{ width: 52, height: 52, borderRadius: 6, imageRendering: 'pixelated', border: '2px solid #ef4444' }}
          />
          <div>
            <div style={{ fontSize: 11, color: '#f87171', fontWeight: 700 }}>THE SABOTEUR WAS:</div>
            <div style={{ fontSize: 17, fontWeight: 800 }}>{result.saboteurName}</div>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr',
            gap: 8,
            fontSize: 13,
            textAlign: 'left',
            background: '#1e293b',
            padding: 12,
            borderRadius: 8,
            marginBottom: 18,
          }}
        >
          <div>Progress: <strong>{result.constructionProgress}%</strong></div>
          <div>Time Left: <strong>{result.timeRemaining}s</strong></div>
          <div>Inspections: <strong>{result.inspectionsCompleted}</strong></div>
          <div>Wrong Calls: <strong>{result.incorrectAccusations}</strong></div>
          <div>Defects Found: <strong>{result.defectsDiscovered}</strong></div>
          <div>Defects Fixed: <strong>{result.defectsRectified}</strong></div>
        </div>

        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn-primary" style={{ flex: 1 }} onClick={onPlayAgain}>
            Play Again
          </button>
          <button className="btn-secondary" style={{ flex: 1 }} onClick={onMainMenu}>
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
