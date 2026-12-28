import Phaser from 'phaser';
import { soundManager } from './audio';
import {
  CHARACTER_DEFINITIONS,
  MAP_COLS,
  MAP_PROPS,
  MAP_ROWS,
  TILE_SIZE,
  TOOLBOX_INTERACT_TILE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
  ZONES,
} from './config';
import { generateCharacterTextures } from './pixelArt';
import { dispatchAction, getPublicView, stepSimulation } from './simulation';
import { tileToWorldCenter } from './pathfinding';
import {
  CharacterId,
  Direction,
  PropDefinition,
  PublicSimulationView,
  SimulationState,
  Vec2,
} from './types';

export interface InteractionPrompt {
  kind: 'workstation' | 'defect' | 'npc' | 'toolbox';
  id: string;
  label: string;
  sublabel?: string;
}

export interface SceneCallbacks {
  onStateSync: (view: PublicSimulationView, prompt: InteractionPrompt | null) => void;
  onOpenMiniGame: (workstationId: string) => void;
  onOpenDialogue: (npcId: CharacterId) => void;
  onToggleDiary: () => void;
  onTogglePause: () => void;
}

export class MainSiteScene extends Phaser.Scene {
  private simState!: SimulationState;
  private callbacks!: SceneCallbacks;
  private sprites: Partial<Record<CharacterId, Phaser.GameObjects.Sprite>> = {};
  private nameTags: Partial<Record<CharacterId, Phaser.GameObjects.Text>> = {};
  private workstationMarkers: Map<string, Phaser.GameObjects.Container> = new Map();
  private defectMarkers: Map<string, Phaser.GameObjects.Container> = new Map();

  private keys!: {
    W: Phaser.Input.Keyboard.Key;
    A: Phaser.Input.Keyboard.Key;
    S: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
    E: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    TAB: Phaser.Input.Keyboard.Key;
    ESC: Phaser.Input.Keyboard.Key;
  };

  private virtualJoystickVector: Vec2 = { x: 0, y: 0 };
  private syncAccumulator = 0;
  private currentPrompt: InteractionPrompt | null = null;
  private lastResultSent = false;

  constructor() {
    super('MainSiteScene');
  }

  public initData(simState: SimulationState, callbacks: SceneCallbacks): void {
    this.simState = simState;
    this.callbacks = callbacks;
    this.lastResultSent = false;
  }

  public setSimState(simState: SimulationState): void {
    this.simState = simState;
    this.lastResultSent = false;
    // Clear and rebuild dynamic markers on match reset
    this.defectMarkers.forEach((m) => m.destroy());
    this.defectMarkers.clear();
  }

  public setVirtualJoystick(vec: Vec2): void {
    this.virtualJoystickVector = vec;
  }

  public triggerInteract(): void {
    if (!this.simState || this.simState.status !== 'playing') return;
    if (!this.currentPrompt) return;

    const p = this.currentPrompt;
    if (p.kind === 'toolbox') {
      soundManager.playToolboxWhistle();
      dispatchAction(this.simState, { type: 'CALL_TOOLBOX_TALK', callerId: 'bazza' });
      this.syncNow();
    } else if (p.kind === 'workstation') {
      const ws = this.simState.workstations[p.id];
      if (ws && ws.status !== 'disabled') {
        dispatchAction(this.simState, {
          type: 'START_INSPECTION',
          characterId: 'bazza',
          workstationId: p.id,
        });
        this.callbacks.onOpenMiniGame(p.id);
      }
    } else if (p.kind === 'defect') {
      const def = this.simState.defects[p.id];
      if (def) {
        if (!def.discovered) {
          soundManager.playDefectFound();
          dispatchAction(this.simState, {
            type: 'DISCOVER_DEFECT',
            characterId: 'bazza',
            defectId: p.id,
          });
        } else if (!def.rectified) {
          soundManager.playSuccess();
          dispatchAction(this.simState, {
            type: 'RECTIFY_DEFECT',
            characterId: 'bazza',
            defectId: p.id,
          });
        }
        this.syncNow();
      }
    } else if (p.kind === 'npc') {
      this.callbacks.onOpenDialogue(p.id as CharacterId);
    }
  }

  public create(): void {
    generateCharacterTextures(this);
    this.createCharacterAnimations();
    this.drawMapFloorAndZones();
    this.drawAllProps();
    this.createWorkstationMarkers();
    this.createCharacterSprites();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    const bazzaSprite = this.sprites.bazza;
    if (bazzaSprite) {
      this.cameras.main.startFollow(bazzaSprite, true, 0.12, 0.12);
    }
    this.cameras.main.setZoom(1.15);

    if (this.input.keyboard) {
      this.keys = this.input.keyboard.addKeys({
        W: Phaser.Input.Keyboard.KeyCodes.W,
        A: Phaser.Input.Keyboard.KeyCodes.A,
        S: Phaser.Input.Keyboard.KeyCodes.S,
        D: Phaser.Input.Keyboard.KeyCodes.D,
        UP: Phaser.Input.Keyboard.KeyCodes.UP,
        DOWN: Phaser.Input.Keyboard.KeyCodes.DOWN,
        LEFT: Phaser.Input.Keyboard.KeyCodes.LEFT,
        RIGHT: Phaser.Input.Keyboard.KeyCodes.RIGHT,
        E: Phaser.Input.Keyboard.KeyCodes.E,
        SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE,
        TAB: Phaser.Input.Keyboard.KeyCodes.TAB,
        ESC: Phaser.Input.Keyboard.KeyCodes.ESC,
      }) as MainSiteScene['keys'];

      this.input.keyboard.on('keydown-E', () => this.triggerInteract());
      this.input.keyboard.on('keydown-SPACE', () => this.triggerInteract());
      this.input.keyboard.on('keydown-TAB', (ev: KeyboardEvent) => {
        ev.preventDefault();
        this.callbacks.onToggleDiary();
      });
      this.input.keyboard.on('keydown-ESC', () => {
        this.callbacks.onTogglePause();
      });
    }

    this.syncNow();
  }

  private createCharacterAnimations(): void {
    const dirs: Direction[] = ['down', 'up', 'left', 'right'];
    for (const id of Object.keys(CHARACTER_DEFINITIONS) as CharacterId[]) {
      const texKey = `char_${id}`;
      dirs.forEach((dir, row) => {
        const animKey = `${id}_walk_${dir}`;
        if (!this.anims.exists(animKey)) {
          this.anims.create({
            key: animKey,
            frames: [
              { key: texKey, frame: row * 3 + 1 },
              { key: texKey, frame: row * 3 + 0 },
              { key: texKey, frame: row * 3 + 2 },
              { key: texKey, frame: row * 3 + 0 },
            ],
            frameRate: 8,
            repeat: -1,
          });
        }
      });
    }
  }

  private drawMapFloorAndZones(): void {
    const gfx = this.add.graphics();

    // Base Aussie red-ochre construction dirt
    gfx.fillStyle(0x9a6b47, 1);
    gfx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    // Subtle dirt texture speckles
    for (let y = 0; y < MAP_ROWS; y++) {
      for (let x = 0; x < MAP_COLS; x++) {
        if ((x + y) % 3 === 0) {
          gfx.fillStyle(0x8c5e3c, 0.4);
          gfx.fillRect(x * TILE_SIZE + 4, y * TILE_SIZE + 6, 4, 4);
        } else if ((x * 7 + y * 5) % 11 === 0) {
          gfx.fillStyle(0xb07d56, 0.4);
          gfx.fillRect(x * TILE_SIZE + 18, y * TILE_SIZE + 14, 5, 3);
        }
      }
    }

    // Zone pads
    for (const zone of Object.values(ZONES)) {
      const x = zone.bounds.x * TILE_SIZE;
      const y = zone.bounds.y * TILE_SIZE;
      const w = zone.bounds.width * TILE_SIZE;
      const h = zone.bounds.height * TILE_SIZE;

      let fill = 0x9a6b47;
      let border = 0x785032;
      if (zone.floorType === 'concrete') {
        fill = 0x94a3b8;
        border = 0x64748b;
      } else if (zone.floorType === 'gravel') {
        fill = 0x78716c;
        border = 0x57534e;
      } else if (zone.floorType === 'office_floor') {
        fill = 0xb49a78;
        border = 0x856a4a;
      }

      gfx.fillStyle(fill, 1);
      gfx.fillRect(x, y, w, h);
      gfx.lineStyle(2, border, 0.9);
      gfx.strokeRect(x, y, w, h);

      // Subtle zone label positioned in bottom-left of zone pad to avoid top-aligned buildings
      this.add
        .text(x + 8, y + h - 20, zone.name.toUpperCase(), {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#0f172a',
          backgroundColor: 'rgba(255,255,255,0.68)',
          padding: { x: 4, y: 2 },
        })
        .setDepth(3);
    }

    // Roadway / main walkway markings
    gfx.lineStyle(2, 0xfacc15, 0.35);
    gfx.strokeRect(13 * TILE_SIZE, 9 * TILE_SIZE, 18 * TILE_SIZE, 11 * TILE_SIZE);
  }

  private drawAllProps(): void {
    const gfx = this.add.graphics().setDepth(2);
    for (const prop of MAP_PROPS) {
      this.drawProp(gfx, prop);
    }
  }

  private drawProp(gfx: Phaser.GameObjects.Graphics, prop: PropDefinition): void {
    const x = prop.tileX * TILE_SIZE;
    const y = prop.tileY * TILE_SIZE;
    const w = prop.widthTiles * TILE_SIZE;
    const h = prop.heightTiles * TILE_SIZE;

    switch (prop.kind) {
      case 'fence_h':
      case 'fence_v': {
        gfx.fillStyle(0x475569, 1);
        gfx.fillRect(x, y, w, h);
        gfx.lineStyle(2, 0xf97316, 0.9);
        gfx.strokeRect(x + 2, y + 2, w - 4, h - 4);
        break;
      }
      case 'office_building':
      case 'smoko_shed': {
        const roof = prop.kind === 'office_building' ? 0xe2e8f0 : 0xbae6fd;
        const trim = prop.kind === 'office_building' ? 0x2563eb : 0x0284c7;
        gfx.fillStyle(roof, 1);
        gfx.fillRect(x, y, w, h);
        gfx.fillStyle(trim, 1);
        gfx.fillRect(x, y + h - 10, w, 10);
        gfx.lineStyle(2, 0x1e293b, 1);
        gfx.strokeRect(x, y, w, h);
        // Windows
        gfx.fillStyle(0x38bdf8, 1);
        gfx.fillRect(x + 18, y + 22, 32, 20);
        gfx.fillRect(x + w - 50, y + 22, 32, 20);
        break;
      }
      case 'excavator': {
        // Tracks
        gfx.fillStyle(0x1e293b, 1);
        gfx.fillRect(x + 8, y + 10, w - 16, 16);
        gfx.fillRect(x + 8, y + h - 26, w - 16, 16);
        // Yellow body & cab
        gfx.fillStyle(0xfacc15, 1);
        gfx.fillRect(x + 18, y + 20, w - 44, h - 40);
        gfx.fillStyle(0x0f172a, 1);
        gfx.fillRect(x + 26, y + 26, 26, 24);
        // Boom arm
        gfx.fillStyle(0xeab308, 1);
        gfx.fillRect(x + w - 30, y + h / 2 - 8, 34, 16);
        break;
      }
      case 'rebar_rack': {
        gfx.fillStyle(0x78350f, 1);
        gfx.fillRect(x + 4, y + 4, w - 8, h - 8);
        gfx.lineStyle(2, 0x94a3b8, 1);
        for (let i = 10; i < h - 8; i += 10) {
          gfx.lineBetween(x + 8, y + i, x + w - 8, y + i);
        }
        for (let j = 12; j < w - 8; j += 14) {
          gfx.lineBetween(x + j, y + 6, x + j, y + h - 6);
        }
        break;
      }
      case 'concrete_mixer': {
        gfx.fillStyle(0x334155, 1);
        gfx.fillRect(x + 6, y + 10, w - 12, h - 20);
        gfx.fillStyle(0xf97316, 1);
        gfx.fillCircle(x + w / 2, y + h / 2, Math.min(w, h) * 0.36);
        gfx.lineStyle(3, 0xfef08a, 1);
        gfx.strokeCircle(x + w / 2, y + h / 2, Math.min(w, h) * 0.25);
        break;
      }
      case 'formwork_wall': {
        gfx.fillStyle(0xb45309, 1);
        gfx.fillRect(x, y + 8, w, h - 16);
        gfx.fillStyle(0x64748b, 1);
        gfx.fillRect(x + 8, y + 14, w - 16, h - 28);
        gfx.lineStyle(2, 0x451a03, 1);
        gfx.strokeRect(x, y + 8, w, h - 16);
        break;
      }
      case 'stockpile_sand': {
        gfx.fillStyle(0xd97706, 1);
        gfx.fillEllipse(x + w / 2, y + h / 2, w - 8, h - 8);
        gfx.fillStyle(0xf59e0b, 1);
        gfx.fillEllipse(x + w / 2 - 6, y + h / 2 - 6, w * 0.55, h * 0.55);
        break;
      }
      case 'stockpile_pipes': {
        gfx.fillStyle(0x475569, 1);
        for (let i = 0; i < 4; i++) {
          gfx.fillRect(x + 4, y + 6 + i * 14, w - 8, 10);
        }
        break;
      }
      case 'toolbox_board': {
        gfx.fillStyle(0xfacc15, 1);
        gfx.fillRect(x + 4, y + 6, w - 8, h - 12);
        gfx.lineStyle(3, 0x1e293b, 1);
        gfx.strokeRect(x + 4, y + 6, w - 8, h - 12);
        break;
      }
      case 'cone': {
        gfx.fillStyle(0xf97316, 1);
        gfx.fillTriangle(x + 16, y + 4, x + 6, y + 26, x + 26, y + 26);
        gfx.fillStyle(0xffffff, 1);
        gfx.fillRect(x + 11, y + 15, 10, 4);
        break;
      }
      case 'barricade': {
        gfx.fillStyle(0xf97316, 1);
        gfx.fillRect(x + 6, y + 4, w - 12, h - 8);
        gfx.fillStyle(0xffffff, 1);
        for (let ry = y + 10; ry < y + h - 10; ry += 24) {
          gfx.fillRect(x + 6, ry, w - 12, 10);
        }
        break;
      }
      case 'table_bench': {
        gfx.fillStyle(0x78350f, 1);
        gfx.fillRect(x + 4, y + 6, w - 8, h - 12);
        break;
      }
      case 'generator': {
        gfx.fillStyle(0xef4444, 1);
        gfx.fillRect(x + 4, y + 4, w - 8, h - 8);
        gfx.fillStyle(0x1e293b, 1);
        gfx.fillRect(x + 10, y + 10, w - 20, 12);
        break;
      }
      case 'portaloo': {
        gfx.fillStyle(0x0284c7, 1);
        gfx.fillRect(x + 2, y + 4, w - 4, h - 8);
        gfx.fillStyle(0xffffff, 1);
        gfx.fillRect(x + 6, y + 6, w - 12, 8);
        break;
      }
      case 'ute': {
        // Classic Aussie dual-cab ute
        gfx.fillStyle(0xf8fafc, 1);
        gfx.fillRect(x + 6, y + 6, w - 12, h - 12);
        gfx.fillStyle(0x38bdf8, 1);
        gfx.fillRect(x + 16, y + 10, 26, h - 20);
        gfx.fillStyle(0x334155, 1);
        gfx.fillRect(x + w - 46, y + 10, 36, h - 20);
        break;
      }
    }

    if (prop.label) {
      this.add
        .text(x + w / 2, y + h / 2, prop.label, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#ffffff',
          backgroundColor: 'rgba(15,23,42,0.75)',
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5)
        .setDepth(3);
    }
  }

  private createWorkstationMarkers(): void {
    for (const ws of Object.values(this.simState.workstations)) {
      const container = this.add.container(ws.position.x, ws.position.y).setDepth(4);
      const circle = this.add.circle(0, 0, 16, 0x0f172a, 0.85).setStrokeStyle(2, 0xfacc15);
      const icon = this.add
        .text(0, 0, '!', {
          fontFamily: 'monospace',
          fontSize: '14px',
          fontStyle: 'bold',
          color: '#facc15',
        })
        .setOrigin(0.5);
      const label = this.add
        .text(0, 22, ws.name, {
          fontFamily: 'monospace',
          fontSize: '9px',
          color: '#f8fafc',
          backgroundColor: 'rgba(15,23,42,0.75)',
          padding: { x: 3, y: 1 },
        })
        .setOrigin(0.5);

      container.add([circle, icon, label]);
      container.setData('circle', circle);
      container.setData('icon', icon);
      this.workstationMarkers.set(ws.id, container);
    }
  }

  private createCharacterSprites(): void {
    for (const char of Object.values(this.simState.characters)) {
      const sprite = this.add
        .sprite(char.position.x, char.position.y, `char_${char.id}`, 0)
        .setDepth(10);
      const tag = this.add
        .text(char.position.x, char.position.y - 22, char.name, {
          fontFamily: 'monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: char.isPlayer ? '#facc15' : '#ffffff',
          backgroundColor: 'rgba(15,23,42,0.78)',
          padding: { x: 3, y: 1 },
        })
        .setOrigin(0.5)
        .setDepth(11);

      this.sprites[char.id] = sprite;
      this.nameTags[char.id] = tag;
    }
  }

  public update(_time: number, delta: number): void {
    if (!this.simState) return;
    const dt = Math.min(0.05, delta / 1000);

    if (this.simState.status === 'playing') {
      this.handlePlayerInput();
      stepSimulation(this.simState, dt);
    }

    this.updateVisuals();

    this.syncAccumulator += dt;
    if (this.syncAccumulator >= 0.1 || (this.simState.status === 'ended' && !this.lastResultSent)) {
      this.syncAccumulator = 0;
      if (this.simState.status === 'ended') {
        this.lastResultSent = true;
        if (this.simState.result?.victory) soundManager.playVictory();
        else soundManager.playDefeat();
      }
      this.syncNow();
    }
  }

  private handlePlayerInput(): void {
    let vx = this.virtualJoystickVector.x;
    let vy = this.virtualJoystickVector.y;

    if (this.keys) {
      if (this.keys.A.isDown || this.keys.LEFT.isDown) vx -= 1;
      if (this.keys.D.isDown || this.keys.RIGHT.isDown) vx += 1;
      if (this.keys.W.isDown || this.keys.UP.isDown) vy -= 1;
      if (this.keys.S.isDown || this.keys.DOWN.isDown) vy += 1;
    }

    const mag = Math.hypot(vx, vy);
    const speed = this.simState.config.playerMoveSpeedPx;
    if (mag > 0.1) {
      const nvx = (vx / Math.max(1, mag)) * speed;
      const nvy = (vy / Math.max(1, mag)) * speed;
      dispatchAction(this.simState, {
        type: 'MOVE_CHARACTER',
        characterId: 'bazza',
        velocity: { x: nvx, y: nvy },
      });
      soundManager.playFootstep();
    } else {
      dispatchAction(this.simState, {
        type: 'MOVE_CHARACTER',
        characterId: 'bazza',
        velocity: { x: 0, y: 0 },
      });
    }
  }

  private updateVisuals(): void {
    const dirs: Direction[] = ['down', 'up', 'left', 'right'];

    for (const char of Object.values(this.simState.characters)) {
      const sprite = this.sprites[char.id];
      const tag = this.nameTags[char.id];
      if (!sprite || !tag) continue;

      sprite.setVisible(char.isActive);
      tag.setVisible(char.isActive);
      if (!char.isActive) continue;

      sprite.setPosition(char.position.x, char.position.y);
      tag.setPosition(char.position.x, char.position.y - 22);
      sprite.setDepth(10 + Math.floor(char.position.y / 10));
      tag.setDepth(11 + Math.floor(char.position.y / 10));

      if (char.isMoving) {
        const animKey = `${char.id}_walk_${char.facing}`;
        if (sprite.anims.currentAnim?.key !== animKey) {
          sprite.play(animKey, true);
        }
      } else {
        sprite.stop();
        const row = dirs.indexOf(char.facing);
        sprite.setFrame(row * 3);
      }
    }

    // Update workstation markers
    for (const ws of Object.values(this.simState.workstations)) {
      const container = this.workstationMarkers.get(ws.id);
      if (!container) continue;
      const circle = container.getData('circle') as Phaser.GameObjects.Arc;
      const icon = container.getData('icon') as Phaser.GameObjects.Text;

      if (ws.status === 'disabled') {
        circle.setStrokeStyle(2, 0xef4444);
        icon.setText('X').setColor('#ef4444');
      } else if (ws.inspectionCompleted) {
        circle.setStrokeStyle(2, 0x22c55e);
        icon.setText('✓').setColor('#22c55e');
      } else if (ws.status === 'needs_reinspection') {
        circle.setStrokeStyle(2, 0xf97316);
        icon.setText('?').setColor('#f97316');
      } else {
        circle.setStrokeStyle(2, 0xfacc15);
        icon.setText('!').setColor('#facc15');
      }
    }

    // Update visible defect markers
    const activeDefectIds = new Set<string>();
    for (const defect of Object.values(this.simState.defects)) {
      if (defect.rectified || (!defect.visibleInWorld && !defect.discovered)) continue;
      activeDefectIds.add(defect.id);
      if (!this.defectMarkers.has(defect.id)) {
        const c = this.add.container(defect.position.x, defect.position.y).setDepth(6);
        const bg = this.add.circle(0, 0, 10, 0xdc2626, 0.9).setStrokeStyle(2, 0xfef08a);
        const txt = this.add
          .text(0, 0, '!', {
            fontFamily: 'monospace',
            fontSize: '12px',
            fontStyle: 'bold',
            color: '#ffffff',
          })
          .setOrigin(0.5);
        c.add([bg, txt]);
        this.defectMarkers.set(defect.id, c);
      }
    }

    for (const [id, marker] of this.defectMarkers.entries()) {
      if (!activeDefectIds.has(id)) {
        marker.destroy();
        this.defectMarkers.delete(id);
      }
    }

    this.currentPrompt = this.computeNearestPrompt();
  }

  private computeNearestPrompt(): InteractionPrompt | null {
    const bazza = this.simState.characters.bazza;
    const radius = this.simState.config.interactionRadiusPx;

    // 1. Check nearby undiscovered/unrectified defects
    for (const def of Object.values(this.simState.defects)) {
      if (def.rectified || (!def.visibleInWorld && !def.discovered)) continue;
      const d = Math.hypot(def.position.x - bazza.position.x, def.position.y - bazza.position.y);
      if (d <= radius) {
        return {
          kind: 'defect',
          id: def.id,
          label: def.discovered ? `Rectify: ${def.title}` : 'Inspect Suspicious Defect',
          sublabel: 'Press E / Tap',
        };
      }
    }

    // 2. Check Toolbox Talk Board
    const tbPos = tileToWorldCenter(TOOLBOX_INTERACT_TILE.x, TOOLBOX_INTERACT_TILE.y);
    if (Math.hypot(tbPos.x - bazza.position.x, tbPos.y - bazza.position.y) <= radius + 14) {
      return {
        kind: 'toolbox',
        id: 'toolbox',
        label: 'Call Toolbox Talk',
        sublabel:
          this.simState.toolboxTalkCooldown > 0
            ? `Cooldown ${Math.ceil(this.simState.toolboxTalkCooldown)}s`
            : `${this.simState.toolboxTalksRemaining} talks left`,
      };
    }

    // 3. Check Workstations
    for (const ws of Object.values(this.simState.workstations)) {
      const d = Math.hypot(ws.position.x - bazza.position.x, ws.position.y - bazza.position.y);
      if (d <= radius) {
        return {
          kind: 'workstation',
          id: ws.id,
          label:
            ws.status === 'disabled'
              ? `${ws.name} (Offline ${Math.ceil(ws.disabledTimer)}s)`
              : `Inspect: ${ws.name}`,
          sublabel: ws.inspectionCompleted ? 'Passed (Re-inspect)' : 'Press E / Tap',
        };
      }
    }

    // 4. Check NPCs
    let closestNpc: { id: CharacterId; dist: number } | null = null;
    for (const char of Object.values(this.simState.characters)) {
      if (char.isPlayer || !char.isActive) continue;
      const d = Math.hypot(char.position.x - bazza.position.x, char.position.y - bazza.position.y);
      if (d <= radius && (!closestNpc || d < closestNpc.dist)) {
        closestNpc = { id: char.id, dist: d };
      }
    }
    if (closestNpc) {
      return {
        kind: 'npc',
        id: closestNpc.id,
        label: `Question ${this.simState.characters[closestNpc.id].name}`,
        sublabel: 'Press E / Tap',
      };
    }

    return null;
  }

  public syncNow(): void {
    if (!this.simState || !this.callbacks) return;
    this.callbacks.onStateSync(getPublicView(this.simState), this.currentPrompt);
  }
}
