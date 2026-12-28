import React, { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { BookOpen, Pause, Volume2, VolumeX } from 'lucide-react';
import { soundManager } from './game/audio';
import { InteractionPrompt, MainSiteScene } from './game/PhaserScene';
import { createInitialState, dispatchAction, getPublicView } from './game/simulation';
import { CharacterId, DialogueTopic, PublicSimulationView, SimulationState } from './game/types';
import { DialogueModal } from './components/DialogueModal';
import { HowToPlayModal, MainMenu, ResultsModal, SettingsModal } from './components/MenusAndResults';
import { MiniGameModal } from './components/MiniGameModal';
import { SiteDiaryModal } from './components/SiteDiaryModal';
import { ToolboxTalkModal } from './components/ToolboxTalkModal';
import { TouchControls } from './components/TouchControls';

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const App: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const phaserRef = useRef<Phaser.Game | null>(null);
  const sceneRef = useRef<MainSiteScene | null>(null);
  const simRef = useRef<SimulationState | null>(null);

  const [screen, setScreen] = useState<'menu' | 'playing'>('menu');
  const [showHowTo, setShowHowTo] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [volume, setVolume] = useState(soundManager.getVolume());
  const [muted, setMuted] = useState(soundManager.isMuted());

  const [view, setView] = useState<PublicSimulationView | null>(null);
  const [prompt, setPrompt] = useState<InteractionPrompt | null>(null);
  const [activeWorkstationId, setActiveWorkstationId] = useState<string | null>(null);
  const [activeNpcId, setActiveNpcId] = useState<CharacterId | null>(null);
  const [showDiary, setShowDiary] = useState(false);
  const [isTouchDevice, setIsTouchDevice] = useState(false);

  useEffect(() => {
    setIsTouchDevice('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  const startNewMatch = () => {
    const sim = createInitialState();
    simRef.current = sim;
    setView(getPublicView(sim));
    setActiveWorkstationId(null);
    setActiveNpcId(null);
    setShowDiary(false);
    setScreen('playing');

    if (sceneRef.current) {
      sceneRef.current.setSimState(sim);
      sceneRef.current.syncNow();
    }
  };

  useEffect(() => {
    if (screen !== 'playing' || !containerRef.current || phaserRef.current) return;

    const scene = new MainSiteScene();
    sceneRef.current = scene;

    const callbacks = {
      onStateSync: (v: PublicSimulationView, p: InteractionPrompt | null) => {
        setView({ ...v });
        setPrompt(p);
      },
      onOpenMiniGame: (wsId: string) => {
        if (simRef.current) {
          dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'paused' });
        }
        setActiveWorkstationId(wsId);
      },
      onOpenDialogue: (npcId: CharacterId) => {
        if (simRef.current) {
          dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'paused' });
        }
        setActiveNpcId(npcId);
      },
      onToggleDiary: () => {
        setShowDiary((prev) => {
          const next = !prev;
          if (simRef.current && simRef.current.status !== 'ended') {
            dispatchAction(simRef.current, {
              type: 'SET_STATUS',
              status: next ? 'paused' : 'playing',
            });
          }
          return next;
        });
      },
      onTogglePause: () => {
        if (activeWorkstationId || activeNpcId || showDiary) {
          setActiveWorkstationId(null);
          setActiveNpcId(null);
          setShowDiary(false);
          if (simRef.current && simRef.current.status !== 'ended') {
            dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'playing' });
          }
          return;
        }
        if (simRef.current && simRef.current.status !== 'ended') {
          const next = simRef.current.status === 'paused' ? 'playing' : 'paused';
          dispatchAction(simRef.current, { type: 'SET_STATUS', status: next });
          sceneRef.current?.syncNow();
        }
      },
    };

    if (simRef.current) {
      scene.initData(simRef.current, callbacks);
    }

    const game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: containerRef.current,
      width: window.innerWidth,
      height: window.innerHeight,
      pixelArt: true,
      backgroundColor: '#090d16',
      scale: {
        mode: Phaser.Scale.RESIZE,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [scene],
    });
    phaserRef.current = game;

    return () => {
      game.destroy(true);
      phaserRef.current = null;
      sceneRef.current = null;
    };
  }, [screen]);

  const handleMiniGameComplete = (passed: boolean) => {
    if (!simRef.current || !activeWorkstationId) return;
    if (passed) soundManager.playSuccess();
    else soundManager.playFail();

    dispatchAction(simRef.current, {
      type: 'COMPLETE_INSPECTION',
      characterId: 'bazza',
      workstationId: activeWorkstationId,
      passed,
    });
    if (simRef.current.status !== 'ended') {
      dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'playing' });
    }
    setActiveWorkstationId(null);
    sceneRef.current?.syncNow();
  };

  const closeOverlayAndResume = () => {
    setActiveWorkstationId(null);
    setActiveNpcId(null);
    setShowDiary(false);
    if (simRef.current && simRef.current.status !== 'ended') {
      dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'playing' });
    }
    sceneRef.current?.syncNow();
  };

  const handleAskNpc = (topic: DialogueTopic) => {
    if (!simRef.current || !activeNpcId) return null;
    const res = dispatchAction(simRef.current, {
      type: 'QUESTION_NPC',
      questionerId: 'bazza',
      targetId: activeNpcId,
      topic,
    });
    sceneRef.current?.syncNow();
    return res;
  };

  const activeWs = activeWorkstationId && view ? view.workstations[activeWorkstationId] : null;

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {screen === 'menu' && (
        <MainMenu
          onPlay={startNewMatch}
          onHowToPlay={() => setShowHowTo(true)}
          onSettings={() => setShowSettings(true)}
        />
      )}

      {screen === 'playing' && (
        <>
          <div ref={containerRef} style={{ width: '100%', height: '100%' }} />

          {/* Top HUD */}
          {view && (
            <div
              style={{
                position: 'fixed',
                top: 10,
                left: 10,
                right: 10,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                pointerEvents: 'none',
                zIndex: 20,
              }}
            >
              <div
                style={{
                  background: 'rgba(15, 23, 42, 0.9)',
                  border: '2px solid #f97316',
                  borderRadius: 8,
                  padding: '6px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 14,
                  pointerEvents: 'auto',
                }}
              >
                <strong style={{ color: '#f97316', fontSize: 14 }}>CREW DUNNIT</strong>
                <span style={{ fontSize: 13 }}>
                  ⏱ <strong>{formatTimer(view.timeRemainingSeconds)}</strong>
                </span>
                <span style={{ fontSize: 13 }}>
                  🏗 <strong>{view.constructionProgress}%</strong>
                </span>
                <span style={{ fontSize: 13, color: view.unresolvedDiscoveredCount > 0 ? '#f87171' : '#4ade80' }}>
                  ⚠ Defects: <strong>{view.unresolvedDiscoveredCount}</strong>
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, pointerEvents: 'auto' }}>
                <button
                  className="btn-secondary"
                  style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', fontSize: 12 }}
                  onClick={() => {
                    setShowDiary(true);
                    if (simRef.current) {
                      dispatchAction(simRef.current, { type: 'SET_STATUS', status: 'paused' });
                    }
                  }}
                >
                  <BookOpen size={15} /> Diary (Tab)
                </button>
                <button
                  className="btn-secondary"
                  style={{ padding: '6px 10px' }}
                  onClick={() => {
                    const nextMuted = !muted;
                    soundManager.setMuted(nextMuted);
                    setMuted(nextMuted);
                  }}
                  title="Mute / Unmute"
                >
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                </button>
                <button
                  className="btn-secondary"
                  style={{ padding: '6px 10px' }}
                  onClick={() => {
                    if (simRef.current && simRef.current.status !== 'ended') {
                      const next = simRef.current.status === 'paused' ? 'playing' : 'paused';
                      dispatchAction(simRef.current, { type: 'SET_STATUS', status: next });
                      sceneRef.current?.syncNow();
                    }
                  }}
                  title="Pause (Esc)"
                >
                  <Pause size={16} />
                </button>
              </div>
            </div>
          )}

          {/* Notifications Toast Stack */}
          {view && view.notifications.length > 0 && (
            <div
              style={{
                position: 'fixed',
                top: 62,
                right: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
                pointerEvents: 'none',
                zIndex: 20,
                maxWidth: 290,
              }}
            >
              {view.notifications.slice(-3).map((n) => (
                <div
                  key={n.id}
                  style={{
                    background: 'rgba(15, 23, 42, 0.9)',
                    borderLeft: `4px solid ${
                      n.kind === 'danger'
                        ? '#ef4444'
                        : n.kind === 'warning'
                        ? '#facc15'
                        : n.kind === 'success'
                        ? '#22c55e'
                        : '#38bdf8'
                    }`,
                    padding: '6px 10px',
                    borderRadius: 4,
                    fontSize: 11,
                    color: '#f8fafc',
                  }}
                >
                  {n.text}
                </div>
              ))}
            </div>
          )}

          {/* Context-sensitive Interaction Prompt */}
          {prompt && view?.status === 'playing' && (
            <div
              style={{
                position: 'fixed',
                bottom: isTouchDevice ? 140 : 24,
                left: '50%',
                transform: 'translateX(-50%)',
                background: 'rgba(15, 23, 42, 0.94)',
                border: '2px solid #facc15',
                borderRadius: 8,
                padding: '8px 16px',
                textAlign: 'center',
                pointerEvents: 'auto',
                cursor: 'pointer',
                zIndex: 22,
              }}
              onClick={() => sceneRef.current?.triggerInteract()}
            >
              <div style={{ fontWeight: 800, fontSize: 14, color: '#facc15' }}>{prompt.label}</div>
              {prompt.sublabel && <div style={{ fontSize: 11, color: '#cbd5e1' }}>{prompt.sublabel}</div>}
            </div>
          )}

          {/* Mobile / Touch Controls */}
          {isTouchDevice && view?.status === 'playing' && (
            <TouchControls
              onMoveVector={(vec) => sceneRef.current?.setVirtualJoystick(vec)}
              onInteract={() => sceneRef.current?.triggerInteract()}
              interactLabel={prompt ? 'ACTION' : undefined}
            />
          )}

          {/* Modals */}
          {activeWs && (
            <MiniGameModal
              workstationId={activeWs.id}
              workstationName={activeWs.name}
              miniGameType={activeWs.miniGameType}
              onComplete={handleMiniGameComplete}
              onClose={closeOverlayAndResume}
            />
          )}

          {activeNpcId && (
            <DialogueModal
              npcId={activeNpcId}
              onAsk={handleAskNpc}
              onClose={closeOverlayAndResume}
            />
          )}

          {showDiary && view && (
            <SiteDiaryModal entries={view.diary} onClose={closeOverlayAndResume} />
          )}

          {view?.status === 'toolbox_talk' && (
            <ToolboxTalkModal
              view={view}
              onStandDown={(targetId) => {
                if (!simRef.current) return;
                dispatchAction(simRef.current, {
                  type: 'STAND_DOWN_CREW',
                  callerId: 'bazza',
                  targetId,
                });
                sceneRef.current?.syncNow();
              }}
              onCloseMeeting={() => {
                if (!simRef.current) return;
                dispatchAction(simRef.current, {
                  type: 'END_TOOLBOX_TALK',
                  callerId: 'bazza',
                });
                sceneRef.current?.syncNow();
              }}
            />
          )}

          {view?.status === 'paused' && !activeWs && !activeNpcId && !showDiary && (
            <div className="modal-backdrop">
              <div className="panel-card" style={{ maxWidth: 360, width: '100%', padding: 24, textAlign: 'center' }}>
                <h2 style={{ marginTop: 0, color: '#facc15' }}>Shift Paused</h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button className="btn-primary" onClick={closeOverlayAndResume}>
                    Resume Shift
                  </button>
                  <button className="btn-secondary" onClick={() => setShowHowTo(true)}>
                    How to Play
                  </button>
                  <button className="btn-secondary" onClick={() => setShowSettings(true)}>
                    Settings
                  </button>
                  <button className="btn-danger" onClick={() => setScreen('menu')}>
                    Quit to Main Menu
                  </button>
                </div>
              </div>
            </div>
          )}

          {view?.status === 'ended' && view.result && (
            <ResultsModal
              result={view.result}
              onPlayAgain={startNewMatch}
              onMainMenu={() => setScreen('menu')}
            />
          )}
        </>
      )}

      {showHowTo && <HowToPlayModal onClose={() => setShowHowTo(false)} />}
      {showSettings && (
        <SettingsModal
          volume={volume}
          muted={muted}
          onVolumeChange={(v) => {
            soundManager.setVolume(v);
            setVolume(v);
          }}
          onToggleMute={() => {
            const next = !muted;
            soundManager.setMuted(next);
            setMuted(next);
          }}
          onClose={() => setShowSettings(false)}
        />
      )}
    </div>
  );
};
