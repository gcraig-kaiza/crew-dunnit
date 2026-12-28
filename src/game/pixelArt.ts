import Phaser from 'phaser';
import { CHARACTER_DEFINITIONS } from './config';
import { CharacterId, Direction } from './types';

function drawCharacterFrame(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  id: CharacterId,
  dir: Direction,
  frame: number
): void {
  const v = CHARACTER_DEFINITIONS[id].visuals;
  const stepOffset = frame === 1 ? -1.5 : frame === 2 ? 1.5 : 0;
  const bob = frame === 0 ? 0 : -1;

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.fillRect(ox + 8, oy + 26, 16, 4);

  // Work boots
  ctx.fillStyle = '#451a03';
  ctx.fillRect(ox + 9, oy + 24 + (frame === 1 ? -1 : 0), 5, 4);
  ctx.fillRect(ox + 18, oy + 24 + (frame === 2 ? -1 : 0), 5, 4);

  // Pants
  ctx.fillStyle = v.pantsColor;
  ctx.fillRect(ox + 9, oy + 19 + bob, 6, 6);
  ctx.fillRect(ox + 17, oy + 19 + bob, 6, 6);

  // Hi-vis shirt torso
  ctx.fillStyle = v.shirtColor;
  ctx.fillRect(ox + 8, oy + 12 + bob, 16, 8);
  // Reflective hi-vis stripe
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(ox + 8, oy + 16 + bob, 16, 2);

  // Arms
  ctx.fillStyle = v.skinColor;
  ctx.fillRect(ox + 5, oy + 12 + bob + stepOffset, 3, 6);
  ctx.fillRect(ox + 24, oy + 12 + bob - stepOffset, 3, 6);

  // Accessories in hand
  if (v.hasClipboard) {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(ox + 23, oy + 15 + bob, 5, 6);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ox + 24, oy + 16 + bob, 3, 4);
  }
  if (v.hasCoffeeMug) {
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(ox + 24, oy + 15 + bob, 4, 4);
  }

  // Mullet (back & sides, especially glorious on Bazza)
  if (v.hairStyle === 'mullet') {
    ctx.fillStyle = v.hairColor;
    if (dir === 'up') {
      ctx.fillRect(ox + 8, oy + 5 + bob, 16, 11);
      ctx.fillRect(ox + 9, oy + 14 + bob, 14, 3);
    } else {
      ctx.fillRect(ox + 8, oy + 8 + bob, 3, 8);
      ctx.fillRect(ox + 21, oy + 8 + bob, 3, 8);
      if (dir === 'left' || dir === 'right') {
        const backX = dir === 'right' ? ox + 7 : ox + 21;
        ctx.fillRect(backX, oy + 7 + bob, 4, 9);
      }
    }
  }

  // Head
  ctx.fillStyle = v.skinColor;
  ctx.fillRect(ox + 10, oy + 4 + bob, 12, 9);

  // Eyes / Sunglasses / Moustache (when not facing away)
  if (dir !== 'up') {
    if (v.hasSunglasses) {
      ctx.fillStyle = '#09090b';
      ctx.fillRect(ox + 11, oy + 7 + bob, 4, 2);
      ctx.fillRect(ox + 17, oy + 7 + bob, 4, 2);
      ctx.fillRect(ox + 15, oy + 7 + bob, 2, 1);
    } else {
      ctx.fillStyle = '#0f172a';
      const eyeShift = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
      ctx.fillRect(ox + 12 + eyeShift, oy + 7 + bob, 2, 2);
      ctx.fillRect(ox + 18 + eyeShift, oy + 7 + bob, 2, 2);
    }

    if (v.hasMoustache) {
      ctx.fillStyle = v.hairColor;
      ctx.fillRect(ox + 12, oy + 10 + bob, 8, 2);
    }
  }

  // Hair variants
  if (v.hairStyle === 'ponytail') {
    ctx.fillStyle = v.hairColor;
    ctx.fillRect(ox + 13, oy + 7 + bob, 6, 6);
  } else if (v.hairStyle === 'curly') {
    ctx.fillStyle = v.hairColor;
    ctx.fillRect(ox + 9, oy + 5 + bob, 2, 5);
    ctx.fillRect(ox + 21, oy + 5 + bob, 2, 5);
  }

  // Hard hat / Cap
  if (v.hairStyle === 'cap') {
    ctx.fillStyle = '#3f3f46';
    ctx.fillRect(ox + 9, oy + 2 + bob, 14, 4);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(ox + 11, oy + 5 + bob, 12, 2);
  } else {
    ctx.fillStyle = v.hardHatColor;
    ctx.fillRect(ox + 9, oy + 1 + bob, 14, 5);
    ctx.fillRect(ox + 8, oy + 4 + bob, 16, 2);
    // Hard hat highlight
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.fillRect(ox + 11, oy + 2 + bob, 6, 1);
  }
}

export function generateCharacterTextures(scene: Phaser.Scene): void {
  const dirs: Direction[] = ['down', 'up', 'left', 'right'];
  for (const id of Object.keys(CHARACTER_DEFINITIONS) as CharacterId[]) {
    const key = `char_${id}`;
    if (scene.textures.exists(key)) continue;

    // 3 frames wide x 4 directions tall = 96 x 128
    const canvasTex = scene.textures.createCanvas(key, 96, 128);
    if (!canvasTex) continue;
    const ctx = canvasTex.getContext();
    ctx.imageSmoothingEnabled = false;

    dirs.forEach((dir, row) => {
      for (let frame = 0; frame < 3; frame++) {
        drawCharacterFrame(ctx, frame * 32, row * 32, id, dir, frame);
      }
    });

    canvasTex.refresh();
    // Register sprite sheet frames
    const tex = scene.textures.get(key);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        tex.add(row * 3 + col, 0, col * 32, row * 32, 32, 32);
      }
    }
  }
}

const portraitCache: Partial<Record<CharacterId, string>> = {};

export function getCharacterPortraitUrl(id: CharacterId): string {
  if (portraitCache[id]) return portraitCache[id]!;
  if (typeof document === 'undefined') return '';

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 64, 64);
  ctx.imageSmoothingEnabled = false;

  // Draw zoomed 2x front frame
  const off = document.createElement('canvas');
  off.width = 32;
  off.height = 32;
  const octx = off.getContext('2d');
  if (octx) {
    drawCharacterFrame(octx, 0, 0, id, 'down', 0);
    ctx.drawImage(off, 0, 0, 32, 28, 4, 4, 56, 52);
  }

  const url = canvas.toDataURL();
  portraitCache[id] = url;
  return url;
}
