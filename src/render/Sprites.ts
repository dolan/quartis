import { COMBAT_CONFIG } from '../config/game.ts';
import type {
  ChestEntity,
  DropEntity,
  EnemyEntity,
  NpcEntity,
  PlayerEntity,
  ProjectileEntity,
  ReadableEntity,
} from '../types/entities.ts';
import type { Direction } from '../types/world.ts';
import { facingToAngle } from '../systems/Combat.ts';
import {
  getCharacterRotationSprite,
  getCharacterWalkFrame,
  getPropSprite,
  getWhiteFlashSprite,
} from './SpriteAssets.ts';

/**
 * PixelLab 32x32 / 36x36 / 40x40 3/4 top-down pixel-art sprite renderer
 * with automatic graceful fallback to geometric vector placeholders while loading
 * or in headless test environments.
 */

export function drawShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha = 0.36,
): void {
  ctx.save();
  ctx.fillStyle = `rgba(5, 8, 15, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(Math.round(x), Math.round(y), rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawPlayerSprite(
  ctx: CanvasRenderingContext2D,
  player: PlayerEntity,
  avatar: 'male' | 'female',
): void {
  const px = Math.round(player.x);
  const py = Math.round(player.y);
  const liftY = Math.round(player.hop.visualHeightPx);

  const shadowScale = Math.max(0.55, 1 - liftY / 40);
  drawShadow(ctx, px, py + 7, 9 * shadowScale, 4.5 * shadowScale, 0.42);

  if (player.iFramesMs > 0 && Math.floor(player.iFramesMs / 60) % 2 === 0) {
    return;
  }

  const walkBob = player.moving && !player.hop.active ? Math.sin(player.animTime * 15) * 1.0 : 0;
  const drawY = py - liftY + Math.round(walkBob);
  const displayFacing = getPlayerDisplayFacing(player);

  const charKey = avatar === 'female' ? 'player_female' : 'player_male';
  const pixelSprite =
    player.moving && !player.hop.active && !(player.attack.active && player.attack.kind === 'spin')
      ? getCharacterWalkFrame(charKey, displayFacing, player.animTime, 4, 9)
      : getCharacterRotationSprite(charKey, displayFacing);

  if (pixelSprite) {
    ctx.save();
    ctx.translate(px, drawY);
    drawSpinStatusRing(ctx, player);
    const w = pixelSprite.naturalWidth || 32;
    const h = pixelSprite.naturalHeight || 32;
    ctx.drawImage(pixelSprite, Math.round(-w / 2), Math.round(-h / 2 - 4));
    if (player.attack.active && player.attack.phase !== 'recovery') {
      if (player.attack.kind === 'spin') {
        drawSpinCleaveArc(ctx, player);
      } else {
        drawMeleeSwingArc(ctx, player);
      }
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(px, drawY);
  drawSpinStatusRing(ctx, player);

  const isFemale = avatar === 'female';
  const tunicMain = isFemale ? '#10b981' : '#2563eb';
  const tunicTrim = isFemale ? '#a78bfa' : '#38bdf8';
  const cloakColor = isFemale ? '#6d28d9' : '#1e3a8a';
  const hairColor = isFemale ? '#f59e0b' : '#451a03';
  const skinColor = '#fde68a';

  if (player.facing !== 'up') {
    ctx.fillStyle = cloakColor;
    ctx.fillRect(-7, -3, 14, 9);
  }

  const stride = player.moving ? Math.round(Math.sin(player.animTime * 15) * 2) : 0;
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(-5, 4 + stride * 0.4, 4, 4);
  ctx.fillRect(1, 4 - stride * 0.4, 4, 4);

  ctx.fillStyle = tunicMain;
  ctx.fillRect(-6, -5, 12, 10);
  ctx.fillStyle = tunicTrim;
  ctx.fillRect(-6, 1, 12, 2);

  ctx.fillStyle = skinColor;
  ctx.fillRect(-5, -13, 10, 8);

  ctx.fillStyle = hairColor;
  ctx.fillRect(-6, -15, 12, 4);
  if (isFemale) {
    if (player.facing === 'left') ctx.fillRect(5, -13, 3, 7);
    else if (player.facing === 'right') ctx.fillRect(-8, -13, 3, 7);
    else if (player.facing === 'up') ctx.fillRect(-3, -10, 6, 6);
  } else {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-5, -12, 10, 2);
  }

  drawDirectionalEyes(ctx, player.facing, '#0f172a');
  drawFacingChevron(ctx, player.facing, tunicTrim, 13);

  ctx.fillStyle = '#cbd5e1';
  if (player.facing === 'down') {
    ctx.fillRect(6, -3, 3, 6);
  } else if (player.facing === 'up') {
    ctx.fillRect(-9, -3, 3, 6);
  } else if (player.facing === 'right') {
    ctx.fillRect(5, -1, 4, 3);
  } else {
    ctx.fillRect(-9, -1, 4, 3);
  }

  if (player.attack.active && player.attack.phase !== 'recovery') {
    if (player.attack.kind === 'spin') {
      drawSpinCleaveArc(ctx, player);
    } else {
      drawMeleeSwingArc(ctx, player);
    }
  }

  ctx.restore();
}

export function drawNpcSprite(
  ctx: CanvasRenderingContext2D,
  npc: NpcEntity,
  timeSec: number,
  worldFlags: readonly string[] = [],
  surveyTowersPinged: readonly string[] = [],
): void {
  const px = Math.round(npc.x);
  const py = Math.round(npc.y);
  const walkBob = npc.moving ? Math.round(Math.sin(npc.animTime * 11) * 1.1) : 0;

  drawShadow(ctx, px, py + 7, 10, 4.5, 0.36);

  ctx.save();
  ctx.translate(px, py + walkBob);

  const stationPropKey =
    npc.role === 'matter_printer'
      ? 'npc_matter_printer'
      : npc.role === 'orb_factory'
        ? 'npc_orb_factory'
        : npc.role === 'fuel_vendor'
          ? 'npc_fuel_vendor'
          : npc.role === 'field_kitchen'
            ? 'npc_field_kitchen'
            : npc.role === 'home_bed'
              ? 'furniture_cot'
              : npc.role === 'boat_dock'
                ? worldFlags.includes('boat_repaired')
                  ? 'prop_skiff_repaired'
                  : 'prop_skiff_broken'
                : npc.role === 'survey_tower'
                  ? surveyTowersPinged.includes(npc.flagId ?? npc.id)
                    ? 'prop_survey_tower_on'
                    : 'prop_survey_tower_off'
                  : npc.role === 'rail_crew' && !npc.railSegmentId
                    ? 'prop_rail_car'
                    : npc.role === 'relay_console'
                      ? 'npc_relay_console'
                      : null;

  const pixelNpcImg = stationPropKey
    ? getPropSprite(stationPropKey)
    : npc.role === 'grazer_animal'
      ? getCharacterRotationSprite('npc_amber_grazer', npc.facing)
      : getCharacterRotationSprite('npc_colonist', npc.facing);

  if (pixelNpcImg) {
    if (npc.role === 'relay_console') {
      const pulse = 0.55 + Math.sin(timeSec * 6) * 0.3;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, -4, 15, 0, Math.PI * 2);
      ctx.stroke();
    } else if (npc.role === 'matter_printer') {
      const glow = 0.25 + Math.sin(timeSec * 4) * 0.15;
      ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
      ctx.beginPath();
      ctx.arc(0, -4, 13, 0, Math.PI * 2);
      ctx.fill();
    }

    const w = pixelNpcImg.naturalWidth || 32;
    const h = pixelNpcImg.naturalHeight || 32;
    ctx.drawImage(pixelNpcImg, Math.round(-w / 2), Math.round(-h / 2 - 4));

    if (npc.role === 'field_kitchen') {
      const steam = Math.sin(timeSec * 5) * 2;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.7)';
      ctx.fillRect(-2 + steam * 0.3, -18, 2, 4);
      ctx.fillRect(2 - steam * 0.3, -20, 2, 4);
    }
  } else {
  switch (npc.role) {
    case 'matter_printer': {
      // Industrial Nanite Matter Printer fab unit
      ctx.fillStyle = '#334155';
      ctx.fillRect(-11, -12, 22, 19);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-9, -10, 18, 12);
      // Pulsing nanite vat chamber
      const glow = 0.55 + Math.sin(timeSec * 4) * 0.25;
      ctx.fillStyle = `rgba(56, 189, 248, ${glow})`;
      ctx.fillRect(-7, -8, 14, 8);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-3, -6, 6, 4);
      // Control bezel
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-8, 3, 5, 2);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(3, 3, 5, 2);
      break;
    }

    case 'fuel_vendor': {
      // Pressurized Nanite Canister vendor rig
      ctx.fillStyle = '#0f766e';
      ctx.fillRect(-10, -10, 20, 16);
      // Three pressurized cylinders
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(-8, -8, 4, 11);
      ctx.fillRect(-2, -8, 4, 11);
      ctx.fillRect(4, -8, 4, 11);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-7, -11, 2, 3);
      ctx.fillRect(-1, -11, 2, 3);
      ctx.fillRect(5, -11, 2, 3);
      break;
    }

    case 'field_kitchen': {
      // Terresla Field Kitchen / Food Stall
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-11, -6, 22, 12);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(-11, -13, 22, 5);
      // Steaming stew pot
      ctx.fillStyle = '#334155';
      ctx.fillRect(-5, -5, 10, 6);
      const steam = Math.sin(timeSec * 5) * 2;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.75)';
      ctx.fillRect(-2 + steam * 0.3, -10, 2, 4);
      ctx.fillRect(2 - steam * 0.3, -11, 2, 4);
      break;
    }

    case 'relay_console': {
      // Endgame Dead Drop Lattice Micro-Aperture Console
      const pulse = 0.65 + Math.sin(timeSec * 6) * 0.35;
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -4, 13, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-9, -11, 18, 16);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-6, -8, 12, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'npc':
    default: {
      // Colonist / Foreman / Refiner silhouette
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6, -4, 12, 10);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-6, -4, 12, 3); // Industrial rig vest
      ctx.fillStyle = '#fed7aa';
      ctx.fillRect(-4, -12, 8, 8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(-5, -14, 10, 3); // Cap / visor
      drawDirectionalEyes(ctx, npc.facing, '#0f172a');
      break;
    }
  }
  }

  // Crisp compact overhead name tag
  ctx.font = 'bold 6.5px ui-monospace, monospace';
  ctx.textAlign = 'center';
  const tag = npc.name;
  const tw = ctx.measureText(tag).width + 6;
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(-tw / 2, -24, tw, 9);
  ctx.fillStyle =
    npc.role === 'matter_printer'
      ? '#38bdf8'
      : npc.role === 'field_kitchen'
        ? '#4ade80'
        : npc.role === 'fuel_vendor'
          ? '#2dd4bf'
          : npc.role === 'relay_console'
            ? '#fde047'
            : '#e2e8f0';
  ctx.fillText(tag, 0, -17.5);
  ctx.textAlign = 'left';

  ctx.restore();
}

function drawDirectionalEyes(
  ctx: CanvasRenderingContext2D,
  facing: Direction,
  color: string,
): void {
  ctx.fillStyle = color;
  switch (facing) {
    case 'down':
      ctx.fillRect(-3, -9, 2, 2);
      ctx.fillRect(1, -9, 2, 2);
      break;
    case 'left':
      ctx.fillRect(-4, -9, 2, 2);
      break;
    case 'right':
      ctx.fillRect(2, -9, 2, 2);
      break;
    case 'up':
      break;
  }
}

function drawFacingChevron(
  ctx: CanvasRenderingContext2D,
  facing: Direction,
  color: string,
  offset: number,
): void {
  ctx.save();
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  switch (facing) {
    case 'up':
      ctx.moveTo(0, -offset - 4);
      ctx.lineTo(-3, -offset);
      ctx.lineTo(3, -offset);
      break;
    case 'down':
      ctx.moveTo(0, offset + 1);
      ctx.lineTo(-3, offset - 3);
      ctx.lineTo(3, offset - 3);
      break;
    case 'left':
      ctx.moveTo(-offset - 2, -2);
      ctx.lineTo(-offset + 2, -5);
      ctx.lineTo(-offset + 2, 1);
      break;
    case 'right':
      ctx.moveTo(offset + 2, -2);
      ctx.lineTo(offset - 2, -5);
      ctx.lineTo(offset - 2, 1);
      break;
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

const CLOCKWISE_FACINGS: readonly Direction[] = ['down', 'left', 'up', 'right'];

function getPlayerDisplayFacing(player: PlayerEntity): Direction {
  if (player.attack.active && player.attack.kind === 'spin' && player.attack.phase === 'active') {
    const progress = 1 - Math.max(0, player.attack.timerMs / COMBAT_CONFIG.spinActiveMs);
    const startIdx = CLOCKWISE_FACINGS.indexOf(player.attack.facing);
    const step = Math.floor(progress * 4) % 4;
    return CLOCKWISE_FACINGS[(startIdx + step) % 4] ?? player.facing;
  }
  return player.facing;
}

function drawSpinStatusRing(ctx: CanvasRenderingContext2D, player: PlayerEntity): void {
  // 1. Inductive charge-up ring (shown after brief hold grace so quick taps stay clean)
  if (player.spinChargeMs > 120 && !player.attack.active) {
    const ratio = Math.min(1, player.spinChargeMs / COMBAT_CONFIG.spinChargeDurationMs);
    const ready = ratio >= 1;
    const pulse = 0.72 + Math.sin(player.animTime * 18) * 0.25;

    ctx.save();
    // Subtle ground glow
    ctx.fillStyle = ready
      ? `rgba(250, 204, 21, ${0.18 * pulse})`
      : `rgba(56, 189, 248, ${0.1 + ratio * 0.12})`;
    ctx.beginPath();
    ctx.arc(0, 3, ready ? 17 : 14, 0, Math.PI * 2);
    ctx.fill();

    // Progress arc
    ctx.beginPath();
    ctx.arc(0, 3, 15, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.strokeStyle = ready ? `rgba(250, 204, 21, ${pulse})` : 'rgba(56, 189, 248, 0.9)';
    ctx.lineWidth = ready ? 2.5 : 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Ready glint spark at blade side
    if (ready) {
      const sparkAngle = player.animTime * 8;
      const sx = Math.cos(sparkAngle) * 15;
      const sy = 3 + Math.sin(sparkAngle) * 15;
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // 2. Subtle thermal dissipation bar during post-spin cooldown
  if (player.spinCooldownMs > 0 && !player.attack.active) {
    const coolRatio = Math.max(0, Math.min(1, player.spinCooldownMs / COMBAT_CONFIG.spinCooldownMs));
    const barW = 18;
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
    ctx.fillRect(-barW / 2 - 1, 11, barW + 2, 3.5);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.fillRect(-barW / 2, 11.75, Math.round(barW * coolRatio), 2);
    ctx.restore();
  }
}

function drawSpinCleaveArc(ctx: CanvasRenderingContext2D, player: PlayerEntity): void {
  const startAngle = facingToAngle(player.attack.facing);
  const progress = 1 - Math.max(0, player.attack.timerMs / COMBAT_CONFIG.spinActiveMs);
  const radius = COMBAT_CONFIG.spinRangePx;
  const headAngle = startAngle + progress * Math.PI * 2.35;
  const trailStart = headAngle - Math.PI * 1.45;
  const fade = Math.max(0.25, 1 - progress * 0.45);

  ctx.save();
  // Outer shockwave boundary ring
  ctx.beginPath();
  ctx.arc(0, -1, radius, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.28 * fade})`;
  ctx.lineWidth = 3;
  ctx.stroke();

  // Wide cyan-amber whirlwind sweep trail
  ctx.beginPath();
  ctx.arc(0, -1, radius - 3, trailStart, headAngle);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.78 * fade})`;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Hot white-gold leading edge
  ctx.beginPath();
  ctx.arc(0, -1, radius - 2, headAngle - Math.PI * 0.65, headAngle);
  ctx.strokeStyle = `rgba(254, 249, 195, ${0.95 * fade})`;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.stroke();

  // Spinning blade streak
  const bladeX = Math.cos(headAngle) * (radius + 2);
  const bladeY = -1 + Math.sin(headAngle) * (radius + 2);
  ctx.beginPath();
  ctx.moveTo(Math.cos(headAngle) * 8, -1 + Math.sin(headAngle) * 8);
  ctx.lineTo(bladeX, bladeY);
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawMeleeSwingArc(ctx: CanvasRenderingContext2D, player: PlayerEntity): void {
  const centerAngle = facingToAngle(player.attack.facing);
  const halfArc = COMBAT_CONFIG.meleeArcHalfAngleRad;
  const radius = COMBAT_CONFIG.meleeRangePx;

  const isWindup = player.attack.phase === 'windup';
  const activeProgress = isWindup
    ? 0
    : 1 - Math.max(0, player.attack.timerMs / COMBAT_CONFIG.meleeActiveMs);

  const sweepStart = centerAngle - halfArc;
  const sweepEnd = isWindup
    ? sweepStart + 0.25
    : sweepStart + halfArc * 2 * Math.min(1, activeProgress * 1.35 + 0.2);

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, -2, radius, sweepStart, sweepEnd);
  ctx.strokeStyle = isWindup ? 'rgba(186, 230, 253, 0.5)' : 'rgba(56, 189, 248, 0.72)';
  ctx.lineWidth = isWindup ? 3 : 8;
  ctx.lineCap = 'round';
  ctx.stroke();

  if (!isWindup) {
    ctx.beginPath();
    ctx.arc(0, -2, radius - 1, Math.max(sweepStart, sweepEnd - 0.85), sweepEnd);
    ctx.strokeStyle = '#f0f9ff';
    ctx.lineWidth = 3;
    ctx.stroke();

    const bladeX = Math.cos(sweepEnd) * (radius + 2);
    const bladeY = -2 + Math.sin(sweepEnd) * (radius + 2);
    ctx.beginPath();
    ctx.moveTo(Math.cos(sweepEnd) * 7, -2 + Math.sin(sweepEnd) * 7);
    ctx.lineTo(bladeX, bladeY);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEnemySprite(ctx: CanvasRenderingContext2D, enemy: EnemyEntity): void {
  const px = Math.round(enemy.x);
  const py = Math.round(enemy.y);
  const isTelegraph = enemy.aiState === 'telegraph';
  const isLunge = enemy.aiState === 'lunge';
  const flyLift = enemy.isFlying ? 12 + Math.round(Math.sin(enemy.animTime * 6) * 3) : 0;

  drawShadow(ctx, px, py + 7, enemy.isFlying ? 9 : 10, enemy.isFlying ? 3.5 : 4.5, enemy.isFlying ? 0.3 : 0.42);

  const shakeX = isTelegraph ? Math.round(Math.sin(enemy.animTime * 65) * 2) : 0;
  const bob = enemy.isFlying ? -flyLift : Math.sin(enemy.animTime * 9) * 1.5;
  const hitFlash = enemy.hitFlashMs > 0;

  const BOSS_SPRITE_BY_ID: Record<string, string> = {
    str_miniboss_voss: 'enemy_miniboss_voss',
    aq_miniboss_vane: 'enemy_miniboss_vane',
    mag_miniboss_korv: 'enemy_miniboss_korv',
    q_miniboss_sael: 'enemy_miniboss_sael',
    dd_miniboss_halvek: 'enemy_miniboss_halvek',
    dd_boss_warlord: 'enemy_boss_warlord',
  };
  const flyingPropImg =
    enemy.archetype === 'amber_wing'
      ? getPropSprite('enemy_amber_wing')
      : enemy.archetype === 'magneto_skimmer'
        ? getPropSprite('enemy_magneto_skimmer')
        : null;
  const enemyCharKey =
    BOSS_SPRITE_BY_ID[enemy.id] ??
    (enemy.isMiniBoss ? 'enemy_miniboss_voss' : `enemy_${enemy.archetype}`);
  const pixelEnemyImg = flyingPropImg ?? getCharacterRotationSprite(enemyCharKey, enemy.facing);

  if (pixelEnemyImg) {
    ctx.save();
    ctx.translate(px + shakeX, py + Math.round(bob));

    const drawSource = hitFlash ? getWhiteFlashSprite(pixelEnemyImg) : pixelEnemyImg;
    const w = pixelEnemyImg.naturalWidth || 32;
    const h = pixelEnemyImg.naturalHeight || 32;
    ctx.drawImage(drawSource, Math.round(-w / 2), Math.round(-h / 2 - 4));

    if (isTelegraph) {
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(enemy.lungeDirX * 22, enemy.lungeDirY * 22);
      ctx.stroke();

      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-1.5, -h / 2 - 12, 3, 6);
      ctx.fillRect(-1.5, -h / 2 - 4, 3, 2.5);
    }

    if (enemy.hp < enemy.maxHp || enemy.isMiniBoss) {
      const barW = enemy.isMiniBoss ? 28 : 20;
      const barY = enemy.isMiniBoss ? -25 : -20;
      const ratio = Math.max(0, enemy.hp / enemy.maxHp);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(-barW / 2 - 1, barY, barW + 2, 4);
      ctx.fillStyle = enemy.isMiniBoss ? '#f59e0b' : '#ef4444';
      ctx.fillRect(-barW / 2, barY + 1, Math.round(barW * ratio), 2);
    }

    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(px + shakeX, py + Math.round(bob));
  if (enemy.isMiniBoss) {
    ctx.scale(1.24, 1.24);
  }

  // Archetype-distinct palettes grounded in Terresla/Underworld biomes
  const paletteByArchetype: Record<
    EnemyEntity['archetype'],
    { shell: string; body: string; core: string }
  > = {
    stalker: { shell: '#7f1d1d', body: '#b91c1c', core: '#f97316' },
    pirate: { shell: '#312e81', body: '#4338ca', core: '#f43f5e' },
    basalt_mite: { shell: '#3f3f46', body: '#71717a', core: '#fb923c' },
    basin_leviathan: { shell: '#0c4a6e', body: '#0284c7', core: '#2dd4bf' },
    kiln_drone: { shell: '#7c2d12', body: '#c2410c', core: '#fde047' },
    karst_sentinel: { shell: '#4c1d95', body: '#7c3aed', core: '#38bdf8' },
    amber_wing: { shell: '#78350f', body: '#d97706', core: '#fde68a' },
    magneto_skimmer: { shell: '#1e293b', body: '#334155', core: '#38bdf8' },
  };
  const pal = paletteByArchetype[enemy.archetype] ?? paletteByArchetype.stalker;

  const shellColor = hitFlash ? '#ffffff' : pal.shell;
  const bodyColor = hitFlash
    ? '#ffffff'
    : isTelegraph
      ? '#fb923c'
      : isLunge
        ? '#ef4444'
        : pal.body;
  const coreColor = hitFlash ? '#ffffff' : isTelegraph ? '#fef08a' : pal.core;

  // Hexagonal geometric silhouette
  ctx.fillStyle = shellColor;
  ctx.beginPath();
  ctx.moveTo(0, -12);
  ctx.lineTo(10, -5);
  ctx.lineTo(9, 6);
  ctx.lineTo(0, 9);
  ctx.lineTo(-9, 6);
  ctx.lineTo(-10, -5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(8, -4);
  ctx.lineTo(7, 4);
  ctx.lineTo(0, 7);
  ctx.lineTo(-7, 4);
  ctx.lineTo(-8, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = coreColor;
  ctx.fillRect(-3, -5, 6, 6);

  if (!hitFlash) {
    ctx.fillStyle = '#fef08a';
    switch (enemy.facing) {
      case 'down':
        ctx.fillRect(-5, 1, 3, 3);
        ctx.fillRect(2, 1, 3, 3);
        break;
      case 'up':
        ctx.fillRect(-5, -9, 3, 2);
        ctx.fillRect(2, -9, 3, 2);
        break;
      case 'left':
        ctx.fillRect(-8, -4, 3, 3);
        ctx.fillRect(-8, 1, 3, 2);
        break;
      case 'right':
        ctx.fillRect(5, -4, 3, 3);
        ctx.fillRect(5, 1, 3, 2);
        break;
    }
  }

  if (isTelegraph) {
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(enemy.lungeDirX * 22, enemy.lungeDirY * 22);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-1.5, -24, 3, 6);
    ctx.fillRect(-1.5, -16, 3, 2.5);
  }

  if (enemy.isMiniBoss && !hitFlash) {
    // Syndicate Commander gold shoulder pauldrons & crest
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-11, -7, 4, 5);
    ctx.fillRect(7, -7, 4, 5);
    ctx.fillRect(-3, -13, 6, 3);
  }

  if (enemy.hp < enemy.maxHp || enemy.isMiniBoss) {
    const barW = enemy.isMiniBoss ? 26 : 20;
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(-barW / 2 - 1, -18, barW + 2, 4);
    ctx.fillStyle = enemy.isMiniBoss ? '#f59e0b' : '#ef4444';
    ctx.fillRect(-barW / 2, -17, Math.round(barW * ratio), 2);
  }

  ctx.restore();
}

export function drawProjectileSprite(
  ctx: CanvasRenderingContext2D,
  proj: ProjectileEntity,
  ownerPos?: { x: number; y: number },
): void {
  const px = Math.round(proj.x);
  const py = Math.round(proj.y);

  if (proj.kind === 'railgun_slug') {
    ctx.save();
    ctx.translate(px, py - 2);
    ctx.rotate(proj.spinAngle);

    // Hypersonic magnetic slug: trailing amber-orange plasma wake + tungsten-white core
    ctx.fillStyle = 'rgba(251, 146, 60, 0.45)';
    ctx.fillRect(-26, -3.5, 30, 7);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(-18, -2, 22, 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(-6, -1.5, 13, 3);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(3, -1.5, 5, 3);

    ctx.restore();
    return;
  }

  if (proj.kind === 'particle_beam') {
    ctx.save();
    ctx.translate(px, py - 2);
    ctx.rotate(proj.spinAngle);

    // Collimated Particle Beam outer energy sheath + bright white-cyan core
    ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.fillRect(-18, -4.5, 24, 9);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(-14, -2.5, 20, 5);
    ctx.fillStyle = '#f0f9ff';
    ctx.fillRect(-10, -1, 16, 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(4, -2, 4, 4);

    ctx.restore();
    return;
  }

  // Magnetic Grapple-Reel: taut metallic cable tether + industrial magnetic claw head
  if (ownerPos) {
    ctx.save();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(Math.round(ownerPos.x), Math.round(ownerPos.y - 3));
    ctx.lineTo(px, py - 2);
    ctx.stroke();

    ctx.strokeStyle = proj.returning ? '#fbbf24' : '#7dd3fc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(Math.round(ownerPos.x), Math.round(ownerPos.y - 3));
    ctx.lineTo(px, py - 2);
    ctx.stroke();
    ctx.restore();
  }

  drawShadow(ctx, px, py + 6, 4.5, 2, 0.28);

  ctx.save();
  ctx.translate(px, py - 2);
  ctx.rotate(proj.spinAngle);

  // Steel grapple prongs
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-4, -5, 8, 2);
  ctx.fillRect(-4, 3, 8, 2);
  ctx.fillRect(2, -6, 3, 4);
  ctx.fillRect(2, 2, 3, 4);
  // Magnetic emitter core
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(-3, -2, 6, 4);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(1, -1, 3, 2);

  ctx.restore();
}

export function drawDropSprite(
  ctx: CanvasRenderingContext2D,
  drop: DropEntity,
  timeSec: number,
): void {
  const px = Math.round(drop.x);
  const py = Math.round(drop.y);
  const bob = Math.sin(timeSec * 5 + drop.bobPhase) * 2.5;
  const popArc = drop.spawnAnimMs > 0 ? Math.sin((drop.spawnAnimMs / 280) * Math.PI) * 10 : 0;

  drawShadow(ctx, px, py + 5, 6, 3, 0.32);

  ctx.save();
  ctx.translate(px, Math.round(py - 2 + bob - popArc));

  const dropSpriteSpec: Record<
    DropEntity['kind'],
    { key: string; size: number; ringColor?: string }
  > = {
    gold: { key: 'drop_gold', size: 18 },
    meteor: { key: 'drop_meteor', size: 22, ringColor: `rgba(251, 146, 60, ${0.45 + Math.sin(timeSec * 8) * 0.25})` },
    astralOrb: { key: 'drop_astral_orb', size: 24, ringColor: `rgba(168, 85, 247, ${0.55 + Math.sin(timeSec * 9) * 0.3})` },
    dungeonKey: { key: 'drop_keycard', size: 22, ringColor: `rgba(250, 204, 21, ${0.5 + Math.sin(timeSec * 7) * 0.25})` },
    salvage: { key: 'drop_salvage', size: 22, ringColor: `rgba(45, 212, 191, ${0.5 + Math.sin(timeSec * 6) * 0.25})` },
    equipment: { key: 'drop_particle_lance', size: 26, ringColor: `rgba(56, 189, 248, ${0.55 + Math.sin(timeSec * 8) * 0.3})` },
  };
  const dSpec = dropSpriteSpec[drop.kind];
  const dropImg = dSpec ? getPropSprite(dSpec.key) : null;
  if (dropImg && dSpec) {
    if (dSpec.ringColor) {
      ctx.strokeStyle = dSpec.ringColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, dSpec.size * 0.48, 0, Math.PI * 2);
      ctx.stroke();
    }
    const half = Math.round(dSpec.size / 2);
    ctx.drawImage(dropImg, -half, -half, dSpec.size, dSpec.size);
    ctx.restore();
    return;
  }

  switch (drop.kind) {
    case 'gold': {
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, 0, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(-1, -2.5, 2, 5);
      break;
    }

    case 'meteor': {
      ctx.strokeStyle = `rgba(251, 146, 60, ${0.45 + Math.sin(timeSec * 8) * 0.25})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, -1);
      ctx.lineTo(3, 7);
      ctx.lineTo(-4, 6);
      ctx.lineTo(-6, -2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, 3);
      ctx.lineTo(-3, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'astralOrb': {
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.55 + Math.sin(timeSec * 9) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#7c3aed';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(-1, -1, 4.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-2.5, -3, 2, 2);
      break;
    }

    case 'dungeonKey': {
      ctx.strokeStyle = `rgba(250, 204, 21, ${0.5 + Math.sin(timeSec * 7) * 0.25})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, -4.5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -4.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-1.5, -1, 3, 9);
      ctx.fillRect(1.5, 3, 3.5, 2);
      ctx.fillRect(1.5, 6, 2.5, 2);
      break;
    }

    case 'salvage': {
      // Industrial salvage canister / feedstock sample for Matter Printers
      ctx.strokeStyle = `rgba(45, 212, 191, ${0.5 + Math.sin(timeSec * 6) * 0.25})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#0f766e';
      ctx.fillRect(-6, -5, 12, 10);
      ctx.fillStyle = '#2dd4bf';
      ctx.fillRect(-4, -3, 8, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-2, -1, 4, 2);
      break;
    }

    case 'equipment': {
      // Glowing Weapon / Particle Lance pickup
      ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 + Math.sin(timeSec * 8) * 0.3})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 11, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-8, -4, 16, 8);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-6, -2.5, 12, 5);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(4, -2, 4, 4);
      break;
    }
  }

  ctx.restore();
}

export function drawChestSprite(ctx: CanvasRenderingContext2D, chest: ChestEntity): void {
  const px = Math.round(chest.x);
  const py = Math.round(chest.y);

  drawShadow(ctx, px, py + 7, 11, 4, 0.35);

  const chestImg = getPropSprite(chest.opened ? 'chest_open' : 'chest_closed');
  if (chestImg) {
    ctx.drawImage(chestImg, px - 14, py - 18, 28, 28);
    return;
  }

  ctx.save();
  ctx.translate(px, py);

  ctx.fillStyle = '#78350f';
  ctx.fillRect(-10, -4, 20, 11);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(-9, -3, 18, 9);

  if (!chest.opened) {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-10, -10, 20, 7);
    ctx.fillStyle = '#d97706';
    ctx.fillRect(-9, -9, 18, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-10, -4, 20, 2);
    ctx.fillRect(-2.5, -5, 5, 5);
  } else {
    ctx.fillStyle = '#451a03';
    ctx.fillRect(-9, -4, 18, 3);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-10, -12, 20, 5);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-10, -12, 20, 1.5);
  }

  ctx.restore();
}


export function drawReadableSprite(
  ctx: CanvasRenderingContext2D,
  readable: ReadableEntity,
  timeSec: number,
): void {
  const px = Math.round(readable.x);
  const py = Math.round(readable.y);

  drawShadow(ctx, px, py + 7, 8, 3.5, 0.34);

  ctx.save();
  ctx.translate(px, py);

  const pulse = 0.45 + Math.sin(timeSec * 4.5) * 0.25;

  const readablePropMap: Record<
    ReadableEntity['kind'],
    { key: string; size: number; glow?: string }
  > = {
    sign: { key: 'readable_sign', size: 28 },
    diary: { key: 'readable_diary', size: 24, glow: `rgba(250, 204, 21, ${pulse})` },
    book: { key: 'readable_book', size: 24, glow: `rgba(56, 189, 248, ${pulse})` },
    log: { key: 'readable_log', size: 24, glow: `rgba(45, 212, 191, ${pulse})` },
    note: { key: 'readable_note', size: 24, glow: `rgba(253, 224, 71, ${pulse})` },
  };
  const rSpec = readablePropMap[readable.kind];
  const rImg = rSpec ? getPropSprite(rSpec.key) : null;
  if (rImg && rSpec) {
    if (rSpec.glow) {
      ctx.strokeStyle = rSpec.glow;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, -2, 12, 0, Math.PI * 2);
      ctx.stroke();
    }
    const half = Math.round(rSpec.size / 2);
    ctx.drawImage(rImg, -half, -half - 3, rSpec.size, rSpec.size);
    ctx.restore();
    return;
  }

  switch (readable.kind) {
    case 'sign': {
      ctx.fillStyle = '#5c3a21';
      ctx.fillRect(-2, -2, 4, 10);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-10, -13, 20, 12);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(-9, -12, 18, 10);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-7, -10, 14, 2);
      ctx.fillRect(-7, -6, 10, 2);
      break;
    }

    case 'diary': {
      ctx.strokeStyle = `rgba(250, 204, 21, ${pulse})`;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-9, -9, 18, 16);
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(-7, -7, 14, 12);
      ctx.fillStyle = '#b91c1c';
      ctx.fillRect(-5, -6, 11, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-7, -7, 2, 12);
      ctx.fillRect(3, -2, 4, 3);
      break;
    }

    case 'book': {
      ctx.strokeStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-9, -8, 18, 15);
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(-7, -6, 14, 11);
      ctx.fillStyle = '#2563eb';
      ctx.fillRect(-5, -5, 11, 9);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(-4, -3, 8, 2);
      ctx.fillRect(-4, 0, 6, 1.5);
      break;
    }

    case 'log': {
      ctx.strokeStyle = `rgba(45, 212, 191, ${pulse})`;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-9, -9, 18, 16);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-7, -7, 14, 12);
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(-5, -5, 10, 7);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(-4, -4, 7, 1.5);
      ctx.fillRect(-4, -1.5, 5, 1.5);
      break;
    }

    case 'note':
    default: {
      ctx.strokeStyle = `rgba(253, 224, 71, ${pulse})`;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-8, -8, 16, 15);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-6, -6, 12, 11);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-4, -4, 8, 1.5);
      ctx.fillRect(-4, -1, 7, 1.5);
      ctx.fillRect(-4, 2, 5, 1.5);
      break;
    }
  }

  ctx.restore();
}
