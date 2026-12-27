import type { InputConfig } from '../config/input.ts';
import { t } from '../i18n/i18n.ts';
import type {
  DungeonTitleBannerState,
  ModalDialogState,
  RealtimeMarqueeState,
  ToastMessage,
} from '../types/entities.ts';
import type { TouchDebugState } from '../types/input.ts';
import type { DungeonLocalState, PlayerState } from '../types/state.ts';
import type { Elevation, MapDefinition, RegionTheme } from '../types/world.ts';
import { getEffectiveAttack, getEffectiveDefense } from '../systems/Progression.ts';

export interface SafeAreaInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface HudRenderData {
  playerState: PlayerState;
  playerZ: Elevation;
  dungeonId: string;
  dungeonState: DungeonLocalState;
  enemiesRemaining: number;
  toasts: ToastMessage[];
  dungeonTitleBanner: DungeonTitleBannerState | null;
  activeModal: ModalDialogState | null;
  activeMarquee: RealtimeMarqueeState | null;
  uiTimeSec: number;
  interactPrompt: string | null;
  hideCanvasInteractPrompt?: boolean;
  touchDebug: TouchDebugState;
  inputConfig: InputConfig;
  fps: number;
  compactMode: boolean;
  safeInsets: SafeAreaInsets;
}

export function formatInteractPrompt(
  rawPrompt: string | null,
  compactMode: boolean,
): string | null {
  if (!rawPrompt) return null;
  if (!compactMode) return rawPrompt;
  return rawPrompt.replace(/^\[E\]\s*/i, 'TAP • ').replace(/\s*\[E\]$/i, ' • TAP');
}

export const DUNGEON_TITLE_TIMING = {
  fadeInMs: 500,
  holdMs: 1000,
  fadeOutMs: 2000,
} as const;

const DUNGEON_THEME_ACCENTS: Partial<Record<RegionTheme, string>> = {
  stratoa: '#fbbf24',
  aquatis: '#38bdf8',
  magmasa: '#fb923c',
  quartis: '#c084fc',
  dead_drop: '#fde047',
};

export function createDungeonTitleBanner(
  mapDef: Pick<MapDefinition, 'id' | 'name' | 'subtitle' | 'theme'>,
  bannerId: string,
): DungeonTitleBannerState {
  const parts = mapDef.name.split(' — ');
  const title = parts[0]?.trim() || mapDef.name;
  const subtitle = parts.length > 1 ? parts.slice(1).join(' — ').trim() : mapDef.subtitle;

  const eyebrowKey =
    mapDef.id === 'dead_drop_annex'
      ? 'banner.endgameAnnex'
      : mapDef.id === 'dead_drop'
        ? 'banner.endgame'
        : mapDef.id.endsWith('_annex')
          ? 'banner.annex'
          : mapDef.id === 'quartis_m1_courtyard'
            ? 'banner.test'
            : 'banner.underworld';

  const accentColor = (mapDef.theme && DUNGEON_THEME_ACCENTS[mapDef.theme]) || '#f59e0b';

  return {
    id: bannerId,
    eyebrow: t(eyebrowKey),
    title,
    subtitle,
    accentColor,
    ageMs: 0,
    fadeInMs: DUNGEON_TITLE_TIMING.fadeInMs,
    holdMs: DUNGEON_TITLE_TIMING.holdMs,
    fadeOutMs: DUNGEON_TITLE_TIMING.fadeOutMs,
  };
}

export interface DungeonTitleMotion {
  phase: 'fade_in' | 'hold' | 'fade_out' | 'done';
  alpha: number;
  offsetX: number;
  done: boolean;
}

/**
 * Pure animation evaluator for the floating dungeon entry title:
 * - 0..fadeInMs (500ms): smooth ease-out fade in at rest
 * - fadeInMs..fadeInMs+holdMs (1000ms): full opacity hold at rest
 * - fadeInMs+holdMs..total (2000ms): smooth fade out while gently floating left
 */
export function computeDungeonTitleMotion(
  banner: Pick<DungeonTitleBannerState, 'ageMs' | 'fadeInMs' | 'holdMs' | 'fadeOutMs'>,
  viewportWidth: number,
): DungeonTitleMotion {
  const { ageMs, fadeInMs, holdMs, fadeOutMs } = banner;
  const holdEndMs = fadeInMs + holdMs;
  const totalMs = holdEndMs + fadeOutMs;
  const driftDistancePx = clamp(64, viewportWidth * 0.14, 132);

  if (ageMs <= 0) {
    return { phase: 'fade_in', alpha: 0, offsetX: 0, done: false };
  }
  if (ageMs < fadeInMs) {
    const t = clamp(0, ageMs / Math.max(1, fadeInMs), 1);
    const alpha = 1 - Math.pow(1 - t, 2);
    return { phase: 'fade_in', alpha, offsetX: 0, done: false };
  }
  if (ageMs < holdEndMs) {
    return { phase: 'hold', alpha: 1, offsetX: 0, done: false };
  }
  if (ageMs < totalMs) {
    const t = clamp(0, (ageMs - holdEndMs) / Math.max(1, fadeOutMs), 1);
    const alpha = Math.pow(1 - t, 1.35);
    const offsetX = -Math.pow(t, 1.45) * driftDistancePx;
    return { phase: 'fade_out', alpha, offsetX, done: false };
  }
  return { phase: 'done', alpha: 0, offsetX: -driftDistancePx, done: true };
}

function clamp(min: number, val: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export class HudRenderer {
  render(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    data: HudRenderData,
  ): void {
    ctx.save();

    if (data.compactMode) {
      this.drawCompactMicroHud(ctx, viewportWidth, data);
    } else {
      this.drawDesktopStatusPanel(ctx, data);
      this.drawControlsFooter(ctx, viewportWidth, viewportHeight, data.fps);
    }

    if (data.activeModal) {
      // Modal dialog pauses gameplay and takes foreground priority
      this.drawModalDialog(ctx, viewportWidth, viewportHeight, data.activeModal, data);
    } else {
      if (data.dungeonTitleBanner) {
        this.drawDungeonTitleBanner(
          ctx,
          viewportWidth,
          viewportHeight,
          data.dungeonTitleBanner,
          data.compactMode,
          data.safeInsets,
        );
      }
      if (data.activeMarquee) {
        this.drawRealtimeMarquee(ctx, viewportWidth, viewportHeight, data.activeMarquee, data);
      } else if (!data.hideCanvasInteractPrompt) {
        this.drawInteractPrompt(ctx, viewportWidth, viewportHeight, data.interactPrompt, data);
      }
      this.drawToasts(ctx, viewportWidth, viewportHeight, data.toasts, data);
    }

    // Zero visual clutter during normal play: touch controls ONLY render when debugOverlay is true
    if (data.inputConfig.debugOverlay) {
      this.drawTouchDebugOverlay(
        ctx,
        viewportWidth,
        viewportHeight,
        data.touchDebug,
        data.inputConfig,
        data.compactMode,
      );
    }

    ctx.restore();
  }

  /**
   * Non-blocking cinematic floating dungeon title banner rendered in the upper band
   * on dungeon entry: 0.5s fade-in, 1.0s hold, 2.0s fade-out while floating left.
   */
  private drawDungeonTitleBanner(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    banner: DungeonTitleBannerState,
    compact: boolean,
    safeInsets: SafeAreaInsets,
  ): void {
    const motion = computeDungeonTitleMotion(banner, viewportWidth);
    if (motion.done || motion.alpha <= 0.005) return;

    const centerX = viewportWidth / 2 + motion.offsetX;
    const minTopY = compact ? Math.max(46, safeInsets.top + 42) : 68;
    const topY = Math.round(
      clamp(minTopY, viewportHeight * (compact ? 0.16 : 0.17), compact ? 74 : 134),
    );

    const eyebrowSize = compact ? 9.5 : 10.5;
    const titleSize = Math.round(
      compact ? clamp(19, viewportWidth * 0.056, 25) : clamp(24, viewportWidth * 0.038, 34),
    );
    const subtitleSize = Math.round(
      compact ? clamp(11, viewportWidth * 0.032, 13) : clamp(12.5, viewportWidth * 0.018, 15),
    );

    const titleText = banner.title.toUpperCase();
    const eyebrowText = banner.eyebrow.toUpperCase();
    const subtitleText = banner.subtitle ?? '';

    const titleFont = `800 ${titleSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const eyebrowFont = `700 ${eyebrowSize}px ui-monospace, SFMono-Regular, Menlo, monospace`;
    const subtitleFont = `600 ${subtitleSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

    ctx.save();
    ctx.globalAlpha = motion.alpha;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const maxTextW = Math.max(180, viewportWidth - (compact ? 36 : 96));

    ctx.font = titleFont;
    const titleW = Math.min(maxTextW, ctx.measureText(titleText).width);
    ctx.font = subtitleFont;
    const subW = subtitleText ? Math.min(maxTextW, ctx.measureText(subtitleText).width) : 0;
    const contentW = Math.max(titleW, subW, compact ? 150 : 210);

    const bandW = Math.min(viewportWidth - 12, contentW + (compact ? 72 : 128));
    const bandH =
      eyebrowSize + titleSize + (subtitleText ? subtitleSize + 18 : 10) + (compact ? 22 : 28);
    const bandX = centerX - bandW / 2;
    const bandY = topY;

    // Soft feathered horizontal backdrop band (no heavy box blocking the dungeon)
    const bgGrad = ctx.createLinearGradient(bandX, 0, bandX + bandW, 0);
    bgGrad.addColorStop(0, 'rgba(6, 10, 20, 0)');
    bgGrad.addColorStop(0.18, 'rgba(6, 10, 20, 0.56)');
    bgGrad.addColorStop(0.5, 'rgba(6, 10, 20, 0.68)');
    bgGrad.addColorStop(0.82, 'rgba(6, 10, 20, 0.56)');
    bgGrad.addColorStop(1, 'rgba(6, 10, 20, 0)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(bandX, bandY, bandW, bandH);

    // Subtle top & bottom industrial hairline accents fading out to the sides
    const ruleW = Math.min(bandW * 0.86, contentW + (compact ? 42 : 76));
    const ruleX = centerX - ruleW / 2;
    const ruleGrad = ctx.createLinearGradient(ruleX, 0, ruleX + ruleW, 0);
    ruleGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    ruleGrad.addColorStop(0.25, banner.accentColor);
    ruleGrad.addColorStop(0.75, banner.accentColor);
    ruleGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');

    ctx.save();
    ctx.globalAlpha = motion.alpha * 0.72;
    ctx.fillStyle = ruleGrad;
    ctx.fillRect(ruleX, bandY, ruleW, 1.5);
    ctx.fillRect(ruleX, bandY + bandH - 1.5, ruleW, 1.5);
    ctx.restore();

    // Small center diamond telemetry pip on the top hairline
    const pipY = bandY + 0.75;
    ctx.fillStyle = banner.accentColor;
    ctx.beginPath();
    ctx.moveTo(centerX, pipY - 3.5);
    ctx.lineTo(centerX + 4.5, pipY);
    ctx.lineTo(centerX, pipY + 3.5);
    ctx.lineTo(centerX - 4.5, pipY);
    ctx.closePath();
    ctx.fill();

    // Category eyebrow
    const eyebrowY = bandY + (compact ? 14 : 17) + eyebrowSize * 0.4;
    ctx.font = eyebrowFont;
    ctx.shadowColor = 'rgba(2, 6, 23, 0.9)';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = banner.accentColor;
    ctx.fillText(eyebrowText, centerX, eyebrowY, maxTextW);

    // Main bold dungeon title
    const titleY = eyebrowY + titleSize + (compact ? 3 : 4);
    ctx.font = titleFont;
    ctx.shadowColor = 'rgba(2, 6, 23, 0.95)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(titleText, centerX, titleY, maxTextW);

    // Optional subtitle + accent separator ticks
    if (subtitleText) {
      const divY = titleY + (compact ? 7 : 9);
      const divW = Math.min(ruleW * 0.52, titleW * 0.85);
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
      ctx.globalAlpha = motion.alpha * 0.55;
      ctx.fillStyle = banner.accentColor;
      ctx.fillRect(centerX - divW / 2, divY, divW, 1);
      ctx.restore();

      const subY = divY + subtitleSize + (compact ? 4 : 5);
      ctx.font = subtitleFont;
      ctx.shadowColor = 'rgba(2, 6, 23, 0.9)';
      ctx.shadowBlur = 6;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(subtitleText, centerX, subY, maxTextW);
    }

    ctx.restore();
  }

  /**
   * Large, word-wrapped Modal NPC dialog box. Action & enemy movement are paused while open.
   */
  private drawModalDialog(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    modal: ModalDialogState,
    data: HudRenderData,
  ): void {
    // Subtle dark scrim signals that gameplay & enemies are frozen
    ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
    ctx.fillRect(0, 0, viewportWidth, viewportHeight);

    const compact = data.compactMode;
    const marginX = compact ? 10 : 20;
    const boxW = Math.min(640, viewportWidth - marginX * 2);
    const padX = compact ? 14 : 20;
    const padY = compact ? 13 : 16;

    // Large, screen-proportional typography so lore & printer recipes read effortlessly
    const titleSize = Math.round(clamp(16, viewportWidth * 0.036, 20));
    const bodySize = Math.round(clamp(14, viewportWidth * 0.032, 17));
    const hintSize = Math.round(clamp(11, viewportWidth * 0.025, 13));
    const lineHeight = Math.round(bodySize * 1.42);

    const bodyFont = `500 ${bodySize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    const titleFont = `700 ${titleSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;

    const totalPages = Math.max(1, modal.pages.length);
    const currentPageIdx = Math.max(0, Math.min(totalPages - 1, modal.pageIndex));
    const currentPageBody = modal.pages[currentPageIdx] ?? '';

    ctx.font = bodyFont;
    const wrappedLines = wrapTextLines(ctx, currentPageBody, boxW - padX * 2);

    const headerH = titleSize + 10;
    const bodyH = wrappedLines.length * lineHeight;
    const archiveRowH = modal.archivedBanner ? 18 : 0;
    const footerH = hintSize + 16 + archiveRowH;
    const boxH = Math.min(viewportHeight - 40, padY * 2 + headerH + bodyH + footerH);

    const bx = Math.round((viewportWidth - boxW) / 2);
    const bottomOffset = compact ? Math.max(12, data.safeInsets.bottom + 12) : 34;
    const by = Math.max(20, Math.round(viewportHeight - bottomOffset - boxH));

    // Main dialog panel
    ctx.fillStyle = 'rgba(10, 16, 30, 0.96)';
    roundRect(ctx, bx, by, boxW, boxH, 12);
    ctx.fill();

    ctx.strokeStyle = modal.accentColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent bar along top edge
    ctx.fillStyle = modal.accentColor;
    ctx.fillRect(bx + 12, by, boxW - 24, 3);

    // Speaker / Document title
    ctx.font = titleFont;
    ctx.fillStyle = '#f8fafc';
    ctx.textAlign = 'left';
    const titleMaxW = totalPages > 1 ? boxW - padX * 2 - 96 : boxW - padX * 2;
    ctx.fillText(modal.speaker, bx + padX, by + padY + titleSize - 2, titleMaxW);

    // Top-right badge: PAGE X / N when multi-page, else ROLE • PAUSED
    const badgeText =
      totalPages > 1
        ? t('modal.pageIndicator', { page: currentPageIdx + 1, total: totalPages })
        : `${modal.roleLabel.toUpperCase()} • ${t('modal.paused')}`;
    ctx.font = 'bold 10.5px ui-monospace, monospace';
    const badgeW = ctx.measureText(badgeText).width + 14;
    const badgeX = bx + boxW - padX - badgeW;
    const badgeY = by + padY + 1;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.92)';
    roundRect(ctx, badgeX, badgeY, badgeW, 19, 5);
    ctx.fill();
    ctx.fillStyle = modal.accentColor;
    ctx.fillText(badgeText, badgeX + 7, badgeY + 13);

    // Subtle divider under header
    const divY = by + padY + headerH - 2;
    ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
    ctx.fillRect(bx + padX, divY, boxW - padX * 2, 1);

    // Wrapped body lines for current page
    ctx.font = bodyFont;
    ctx.fillStyle = '#e2e8f0';
    let textY = divY + lineHeight - 2;
    const maxBodyBottom = by + boxH - footerH - 2;
    for (const line of wrappedLines) {
      if (textY > maxBodyBottom) break;
      ctx.fillText(line, bx + padX, textY);
      textY += lineHeight;
    }

    // Optional "Added to Permanent Archive" badge
    if (modal.archivedBanner) {
      ctx.font = '700 11px ui-monospace, monospace';
      ctx.fillStyle = '#4ade80';
      ctx.fillText(`★ ${modal.archivedBanner}`, bx + padX, by + boxH - padY - hintSize - 6);
    }

    // Pulsing localized pagination / continue prompt
    const pulse = 0.65 + Math.sin(data.uiTimeSec * 6) * 0.35;
    const bob = Math.round(Math.sin(data.uiTimeSec * 6) * 1.5);
    const hasMore = currentPageIdx < totalPages - 1;
    const hintKey =
      totalPages === 1
        ? compact
          ? 'modal.continueMobile'
          : 'modal.continueDesktop'
        : hasMore
          ? compact
            ? 'modal.nextPageMobile'
            : 'modal.nextPageDesktop'
          : compact
            ? 'modal.lastPageMobile'
            : 'modal.lastPageDesktop';
    const hint = t(hintKey);

    ctx.save();
    ctx.globalAlpha = pulse;
    ctx.font = `700 ${hintSize}px ui-monospace, monospace`;
    ctx.fillStyle = '#fde047';
    ctx.textAlign = 'right';
    ctx.fillText(hint, bx + boxW - padX, by + boxH - padY + bob, boxW - padX * 2);
    ctx.restore();
    ctx.textAlign = 'left';
  }

  /**
   * Passive / Realtime NPC marquee strip. Action continues uninterrupted while displaying large, legible text.
   */
  private drawRealtimeMarquee(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    marquee: RealtimeMarqueeState,
    data: HudRenderData,
  ): void {
    const compact = data.compactMode;
    const remaining = marquee.lifetimeMs - marquee.ageMs;
    const alpha = Math.min(1, marquee.ageMs / 160, remaining / 320);

    const fontSize = Math.round(clamp(14, viewportWidth * 0.032, 16));
    const boxW = Math.min(660, viewportWidth - 16);
    const boxH = compact ? 38 : 42;
    const bx = Math.round((viewportWidth - boxW) / 2);
    const bottomPad = compact ? Math.max(10, data.safeInsets.bottom + 8) : 30;
    const by = Math.round(viewportHeight - bottomPad - boxH);

    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);

    ctx.fillStyle = 'rgba(10, 16, 30, 0.9)';
    roundRect(ctx, bx, by, boxW, boxH, 9);
    ctx.fill();
    ctx.strokeStyle = marquee.accentColor;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Speaker tag pill on the left
    const tagFont = `700 ${Math.max(12, fontSize - 1)}px system-ui, -apple-system, sans-serif`;
    ctx.font = tagFont;
    const speakerLabel = marquee.speaker;
    const tagW = Math.min(boxW * 0.38, Math.ceil(ctx.measureText(speakerLabel).width) + 16);
    ctx.fillStyle = 'rgba(30, 41, 59, 0.95)';
    roundRect(ctx, bx + 5, by + 5, tagW, boxH - 10, 6);
    ctx.fill();
    ctx.fillStyle = marquee.accentColor;
    ctx.fillText(speakerLabel, bx + 13, by + boxH / 2 + (fontSize - 1) * 0.34, tagW - 14);

    // Clipped scrolling marquee viewport on the right
    const clipX = bx + tagW + 14;
    const clipW = Math.max(40, bx + boxW - clipX - 12);
    const bodyFont = `500 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.font = bodyFont;
    const textW = ctx.measureText(marquee.text).width;

    ctx.save();
    ctx.beginPath();
    ctx.rect(clipX, by + 2, clipW, boxH - 4);
    ctx.clip();

    let scrollOffset = 0;
    const overflow = textW - clipW;
    if (overflow > 4) {
      const holdStartMs = 700;
      const holdEndMs = 800;
      const scrollWindowMs = Math.max(1000, marquee.lifetimeMs - holdStartMs - holdEndMs);
      const t = clamp(0, (marquee.ageMs - holdStartMs) / scrollWindowMs, 1);
      scrollOffset = t * (overflow + 16);
    }

    ctx.fillStyle = '#f8fafc';
    ctx.fillText(marquee.text, Math.round(clipX - scrollOffset), by + boxH / 2 + fontSize * 0.35);
    ctx.restore();

    ctx.restore();
  }

  /**
   * Ultra-slim (~28px tall) edge-pinned mobile micro-HUD preserving maximum gameplay space.
   * Secondary stats and debug controls live inside the collapsible ⚙ drawer.
   */
  private drawCompactMicroHud(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    data: HudRenderData,
  ): void {
    const { playerState, dungeonId, dungeonState, safeInsets } = data;
    const keysHeld = dungeonState[dungeonId]?.keysHeld ?? 0;

    const x = Math.max(6, safeInsets.left + 6);
    const y = Math.max(6, safeInsets.top + 6);
    const h = 28;
    // Leave clear margin for the top-right INV + MAP + ⚙ quick buttons
    const maxW = Math.max(145, viewportWidth - x - Math.max(6, safeInsets.right) - 126);

    const hasRare = playerState.rareDrops.meteors > 0 || playerState.rareDrops.astralOrbs > 0;
    const barW = Math.min(82, Math.max(54, maxW - (hasRare ? 156 : 116)));

    ctx.font = 'bold 10px ui-monospace, monospace';
    const lvText = `LV${playerState.level}`;
    const goldText = `G:${playerState.gold}`;
    const keyText = `K:${keysHeld}`;
    const metText = playerState.rareDrops.meteors > 0 ? `M:${playerState.rareDrops.meteors}` : '';
    const orbText = playerState.rareDrops.astralOrbs > 0 ? `O:${playerState.rareDrops.astralOrbs}` : '';

    const lvW = Math.ceil(ctx.measureText(lvText).width);
    const goldW = Math.ceil(ctx.measureText(goldText).width);
    const keyW = Math.ceil(ctx.measureText(keyText).width);
    const metW = metText ? Math.ceil(ctx.measureText(metText).width) + 6 : 0;
    const orbW = orbText ? Math.ceil(ctx.measureText(orbText).width) + 6 : 0;

    const pillW = Math.min(maxW, 8 + lvW + 7 + barW + 8 + goldW + 7 + keyW + metW + orbW + 8);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    roundRect(ctx, x, y, pillW, h, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 1;
    ctx.stroke();

    let cursorX = x + 8;

    ctx.fillStyle = '#f8fafc';
    ctx.fillText(lvText, cursorX, y + 17.5);
    cursorX += lvW + 7;

    const hpRatio = Math.max(0, Math.min(1, playerState.stats.hp / playerState.stats.maxHp));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cursorX, y + 4, barW, 11);
    ctx.fillStyle = hpRatio > 0.35 ? '#ef4444' : '#f97316';
    ctx.fillRect(cursorX, y + 4, Math.round(barW * hpRatio), 11);

    ctx.font = 'bold 8.5px ui-monospace, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${playerState.stats.hp}/${playerState.stats.maxHp}`,
      cursorX + barW / 2,
      y + 12.5,
    );
    ctx.textAlign = 'left';

    const naniteRatio = Math.max(0, Math.min(1, playerState.naniteFuel / 100));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cursorX, y + 17, barW, 4);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(cursorX, y + 17, Math.round(barW * naniteRatio), 4);

    const xpRatio = Math.max(0, Math.min(1, playerState.xp / playerState.xpToNext));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(cursorX, y + 22, barW, 2.5);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(cursorX, y + 22, Math.round(barW * xpRatio), 2.5);

    cursorX += barW + 8;

    ctx.font = 'bold 10px ui-monospace, monospace';
    ctx.fillStyle = '#facc15';
    ctx.fillText(goldText, cursorX, y + 17.5);
    cursorX += goldW + 7;

    ctx.fillStyle = keysHeld > 0 ? '#fde047' : '#94a3b8';
    ctx.fillText(keyText, cursorX, y + 17.5);
    cursorX += keyW;

    if (metText && cursorX + metW <= x + pillW - 4) {
      cursorX += 6;
      ctx.fillStyle = '#fb923c';
      ctx.fillText(metText, cursorX, y + 17.5);
      cursorX += metW - 6;
    }

    if (orbText && cursorX + orbW <= x + pillW - 4) {
      cursorX += 6;
      ctx.fillStyle = '#c084fc';
      ctx.fillText(orbText, cursorX, y + 17.5);
    }
  }

  private drawDesktopStatusPanel(ctx: CanvasRenderingContext2D, data: HudRenderData): void {
    const { playerState, playerZ, dungeonId, dungeonState, enemiesRemaining } = data;
    const keysHeld = dungeonState[dungeonId]?.keysHeld ?? 0;

    const x = 10;
    const y = 10;
    const w = 236;
    const h = 118;

    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRect(ctx, x, y, w, h, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.font = 'bold 12px ui-monospace, monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(`LV ${playerState.level}  ${playerState.avatar.toUpperCase()}`, x + 10, y + 20);

    if (import.meta.env.DEV) {
      const zColors: Record<Elevation, string> = { 0: '#38bdf8', 1: '#34d399', 2: '#c084fc' };
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      roundRect(ctx, x + w - 58, y + 8, 48, 16, 4);
      ctx.fill();
      ctx.fillStyle = zColors[playerZ];
      ctx.font = 'bold 11px ui-monospace, monospace';
      ctx.fillText(`Z = ${playerZ}`, x + w - 50, y + 20);
    }

    const barX = x + 10;
    const barW = w - 20;
    const hpRatio = Math.max(0, Math.min(1, playerState.stats.hp / playerState.stats.maxHp));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(barX, y + 28, barW, 11);
    ctx.fillStyle = hpRatio > 0.35 ? '#ef4444' : '#f97316';
    ctx.fillRect(barX, y + 28, Math.round(barW * hpRatio), 11);
    ctx.font = 'bold 9px ui-monospace, monospace';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`HP ${playerState.stats.hp}/${playerState.stats.maxHp}`, barX + 5, y + 37);

    const naniteRatio = Math.max(0, Math.min(1, playerState.naniteFuel / 100));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(barX, y + 42, barW, 10);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(barX, y + 42, Math.round(barW * naniteRatio), 10);
    ctx.save();
    ctx.font = 'bold 8.5px ui-monospace, monospace';
    ctx.shadowColor = 'rgba(2, 6, 23, 0.92)';
    ctx.shadowBlur = 2;
    ctx.shadowOffsetY = 1;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`NANITES ${Math.round(playerState.naniteFuel)}%`, barX + 5, y + 50);
    ctx.restore();

    const xpRatio = Math.max(0, Math.min(1, playerState.xp / playerState.xpToNext));
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(barX, y + 55, barW, 6);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(barX, y + 55, Math.round(barW * xpRatio), 6);

    const atk = getEffectiveAttack(playerState);
    const def = getEffectiveDefense(playerState);
    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(
      `ATK ${atk}  DEF ${def}  XP ${playerState.xp}/${playerState.xpToNext}`,
      barX,
      y + 73,
      barW,
    );

    const activeWpn = playerState.equipment.weapon;
    const wpnName = activeWpn ? activeWpn.name : 'Unarmed';
    const wpnSuffix =
      activeWpn?.weaponKind === 'railgun'
        ? ` • CELL ${Math.round(playerState.railgunCharge)}%`
        : activeWpn?.weaponKind === 'particle_beam'
          ? ` • FUEL ${Math.round(playerState.naniteFuel)}%`
          : '';
    ctx.fillStyle =
      activeWpn?.weaponKind === 'railgun'
        ? '#fb923c'
        : activeWpn?.weaponKind === 'particle_beam'
          ? '#38bdf8'
          : '#e2e8f0';
    ctx.fillText(`WPN: ${wpnName}${wpnSuffix}`, barX, y + 89, barW);

    ctx.fillStyle = '#facc15';
    ctx.fillText(`G:${playerState.gold}`, barX, y + 106);

    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`KEY:${keysHeld}`, barX + 48, y + 106);

    ctx.fillStyle = '#fb923c';
    ctx.fillText(`MET:${playerState.rareDrops.meteors}`, barX + 98, y + 106);

    ctx.fillStyle = '#c084fc';
    ctx.fillText(`ORB:${playerState.rareDrops.astralOrbs}`, barX + 148, y + 106);

    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`FOE:${enemiesRemaining}`, barX + 194, y + 106);
  }

  private drawInteractPrompt(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    prompt: string | null,
    data: HudRenderData,
  ): void {
    if (!prompt) return;

    const compact = data.compactMode;
    const fontSize = compact ? 12 : 13;
    ctx.font = `700 ${fontSize}px system-ui, -apple-system, sans-serif`;
    const maxW = viewportWidth - 20;
    const textW = Math.min(maxW - 20, ctx.measureText(prompt).width);
    const boxW = textW + (compact ? 20 : 26);
    const boxH = compact ? 28 : 30;
    const bx = Math.round((viewportWidth - boxW) / 2);
    const bottomPad = compact ? Math.max(10, data.safeInsets.bottom + 8) : 34;
    const by = Math.round(viewportHeight - bottomPad - boxH);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    roundRect(ctx, bx, by, boxW, boxH, 7);
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.textAlign = 'center';
    ctx.fillText(prompt, viewportWidth / 2, by + boxH / 2 + fontSize * 0.34, boxW - 14);
    ctx.textAlign = 'left';
  }

  private drawToasts(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    toasts: ToastMessage[],
    data: HudRenderData,
  ): void {
    if (toasts.length === 0) return;

    const compact = data.compactMode;
    const visible = compact ? toasts.slice(-2) : toasts.slice(-3);
    const hasBottomBar = Boolean(data.interactPrompt || data.activeMarquee);
    const bottomBarReserve = data.activeMarquee ? 48 : hasBottomBar ? 36 : 0;
    const baseBottom = compact
      ? viewportHeight - Math.max(10, data.safeInsets.bottom + 8) - bottomBarReserve
      : viewportHeight - 34 - bottomBarReserve;
    let bottomY = baseBottom;

    for (let i = visible.length - 1; i >= 0; i--) {
      const toast = visible[i];
      const remaining = toast.lifetimeMs - toast.ageMs;
      const alpha = Math.min(1, toast.ageMs / 150, remaining / 350);

      const boxW = Math.min(compact ? 320 : 380, viewportWidth - 20);
      const boxH = toast.subtitle ? (compact ? 42 : 48) : compact ? 28 : 32;
      const bx = Math.round((viewportWidth - boxW) / 2);
      const by = bottomY - boxH;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      roundRect(ctx, bx, by, boxW, boxH, 8);
      ctx.fill();

      ctx.strokeStyle = toast.accentColor;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle = toast.accentColor;
      ctx.fillRect(bx + 1, by + 4, 3, boxH - 8);

      ctx.font = compact
        ? '700 12.5px system-ui, -apple-system, sans-serif'
        : '700 13.5px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = '#f8fafc';
      ctx.fillText(toast.title, bx + 12, by + (compact ? 17 : 19), boxW - 20);

      if (toast.subtitle) {
        ctx.font = compact
          ? '500 11.5px system-ui, -apple-system, sans-serif'
          : '500 12px system-ui, -apple-system, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(toast.subtitle, bx + 12, by + (compact ? 34 : 38), boxW - 20);
      }
      ctx.restore();

      bottomY = by - 6;
    }
  }

  private drawControlsFooter(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    fps: number,
  ): void {
    const text = `WASD/Arrows: Move  •  Space/J: Slash  •  Shift/K: Grapple-Reel  •  E: Interact  •  Touch: L-DPad / R-Rocker  •  ${fps} FPS`;

    ctx.font = '10px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fillRect(0, viewportHeight - 22, viewportWidth, 22);
    ctx.fillStyle = '#94a3b8';
    ctx.textAlign = 'center';
    ctx.fillText(text, viewportWidth / 2, viewportHeight - 8);
    ctx.textAlign = 'left';
  }

  private drawTouchDebugOverlay(
    ctx: CanvasRenderingContext2D,
    viewportWidth: number,
    viewportHeight: number,
    debug: TouchDebugState,
    config: InputConfig,
    compact: boolean,
  ): void {
    const midX = viewportWidth * 0.5;

    ctx.save();
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(midX, 0);
    ctx.lineTo(midX, viewportHeight);
    ctx.stroke();
    ctx.setLineDash([]);

    const labelY = compact ? viewportHeight - 10 : viewportHeight - 32;
    ctx.font = 'bold 9.5px ui-monospace, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.fillText(compact ? 'L: D-PAD' : 'LEFT HALF: DYNAMIC D-PAD (DRAG)', 10, labelY);
    ctx.textAlign = 'right';
    ctx.fillText(
      compact ? 'R: ROCKER (TAP/SLIDE→)' : 'RIGHT HALF: THUMB ROCKER (TAP=ATK, SLIDE RIGHT=ITEM)',
      viewportWidth - 10,
      labelY,
    );
    ctx.textAlign = 'left';

    if (debug.dpad.active) {
      const { anchorX, anchorY, currentX, currentY } = debug.dpad;
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, config.dpadMaxRadiusPx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, config.dpadDeadzonePx, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(anchorX, anchorY);
      ctx.lineTo(currentX, currentY);
      ctx.stroke();

      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(currentX, currentY, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    if (debug.rocker.active) {
      const { originX, originY, currentX, currentY, rocked } = debug.rocker;
      const threshX = originX + config.rockerThresholdPx;

      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(originX, originY, 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = rocked ? '#22c55e' : '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(threshX, originY - 26);
      ctx.lineTo(threshX, originY + 26);
      ctx.stroke();

      ctx.strokeStyle = rocked ? '#22c55e' : '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(currentX, currentY);
      ctx.stroke();

      ctx.fillStyle = rocked ? '#22c55e' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(currentX, currentY, 6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
