import './style.css';
import { GameEngine } from './engine/GameEngine.ts';
import { FerryModal } from './ui/FerryModal.ts';
import { IntroSequence } from './ui/IntroSequence.ts';
import { PauseScreen } from './ui/PauseScreen.ts';
import { ShopModal } from './ui/ShopModal.ts';
import { TitleScreen } from './ui/TitleScreen.ts';
import { TransitOverlay } from './ui/TransitOverlay.ts';
import { VictorySequence } from './ui/VictorySequence.ts';
import { WORLD_MAPS } from './world/WorldRegistry.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

const engine = new GameEngine(canvas);
engine.start();

// Register PWA Service Worker in production builds (required for Android Chrome WebAPK install)
if (!import.meta.env.DEV && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {
      // Non-fatal on restricted/non-HTTPS origins
    });
  });
}

// Guard against accidental browser back-swipe / Android back gesture leaving the game mid-run
const pushBackGuardState = () => {
  try {
    window.history.pushState({ quartisBackGuard: true }, '', window.location.href);
  } catch {
    // Ignore restricted history contexts
  }
};
pushBackGuardState();
const onPopStateGuard = () => {
  pushBackGuardState();
};
window.addEventListener('popstate', onPopStateGuard);

// Ensure WebUSB Xbox interface & RAF loops release cleanly on reload, tab close, or Vite HMR
const cleanupEngine = () => engine.destroy();
window.addEventListener('beforeunload', cleanupEngine);
window.addEventListener('pagehide', cleanupEngine);
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    window.removeEventListener('popstate', onPopStateGuard);
    window.removeEventListener('beforeunload', cleanupEngine);
    window.removeEventListener('pagehide', cleanupEngine);
    engine.destroy();
  });
}

const pauseScreen = new PauseScreen(engine);
const shopModal = new ShopModal(engine);
const ferryModal = new FerryModal(engine);
const transitOverlay = new TransitOverlay();
const titleScreen = new TitleScreen(engine);
const introSequence = new IntroSequence(engine);
const victorySequence = new VictorySequence(engine, () => {
  titleScreen.show('main');
});
titleScreen.onNewGameStarted(() => {
  introSequence.start();
});
titleScreen.show('main');
engine.onVictory(() => {
  pauseScreen.close();
  shopModal.close();
  ferryModal.close();
  victorySequence.start();
});
engine.onGamepadStatus(() => {
  syncToolbar();
  if (titleScreen.isOpen()) {
    titleScreen.refreshControllerBadge();
  }
});
engine.onOpenShop((payload) => {
  pauseScreen.close();
  ferryModal.close();
  shopModal.open(payload);
});
engine.onOpenFerry((fromDockId) => {
  pauseScreen.close();
  shopModal.close();
  ferryModal.open(fromDockId);
});
engine.onTransitAnimation((payload, onComplete) => {
  pauseScreen.close();
  shopModal.close();
  ferryModal.close();
  transitOverlay.play(payload, onComplete);
});

const btnInteractPrompt = document.getElementById('btn-interact-prompt') as HTMLButtonElement | null;
if (btnInteractPrompt) {
  btnInteractPrompt.addEventListener('pointerdown', (e) => {
    e.stopPropagation();
  });
  btnInteractPrompt.addEventListener('touchstart', (e) => {
    e.stopPropagation();
  });
  btnInteractPrompt.addEventListener('click', (e) => {
    e.stopPropagation();
    engine.triggerInteract();
    btnInteractPrompt.blur();
  });
  engine.onInteractPromptChange((prompt, compact) => {
    if (prompt) {
      btnInteractPrompt.textContent = prompt;
      btnInteractPrompt.dataset.compact = String(compact);
      btnInteractPrompt.hidden = false;
    } else {
      btnInteractPrompt.hidden = true;
    }
  });
}
pauseScreen.onOpenSecondaryDialog((view) => {
  titleScreen.openSecondaryDialog(
    view,
    () => {
      pauseScreen.resumeFromSecondaryDialog();
      syncToolbar();
    },
    () => {
      pauseScreen.close();
      syncToolbar();
    },
  );
});

function getFocusableControls(container: HTMLElement | null): HTMLElement[] {
  if (!container) return [];
  return Array.from(
    container.querySelectorAll<HTMLElement>('button:not([disabled]), input[type="range"]:not([disabled])'),
  ).filter((el) => el.offsetParent !== null);
}

function moveFocusInContainer(container: HTMLElement | null, delta: number): void {
  const items = getFocusableControls(container);
  if (items.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const curIdx = active ? items.indexOf(active) : -1;
  const nextIdx =
    curIdx === -1
      ? delta > 0
        ? 0
        : items.length - 1
      : (curIdx + delta + items.length) % items.length;
  const target = items[nextIdx];
  target.focus();
  target.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

function getActivePausePanel(): HTMLElement | null {
  const panels = ['pause-panel-inv', 'pause-panel-archive', 'pause-panel-map'];
  for (const id of panels) {
    const el = document.getElementById(id);
    if (el && !el.hidden) return el;
  }
  return document.getElementById('pause-screen');
}

function getPauseHeaderControls(): HTMLElement[] {
  return getFocusableControls(document.querySelector<HTMLElement>('#pause-screen .pause-header'));
}

function handlePauseDirectionalInput(dir: 'up' | 'down' | 'left' | 'right'): void {
  const headerEl = document.querySelector<HTMLElement>('#pause-screen .pause-header');
  const activePanel = getActivePausePanel();
  const active = document.activeElement as HTMLElement | null;
  const inHeader = Boolean(active && headerEl?.contains(active));

  // 1. Inside the Lore Archive Reader: Left/Right turns pages & continues smoothly to next/prev lore!
  //    Up/Down never switches tabs—Up climbs to Back (then to the Archive tab in header).
  if (pauseScreen.isReadingArchive()) {
    if (inHeader) {
      if (dir === 'left' || dir === 'right') {
        moveHeaderHorizontal(dir === 'right' ? 1 : -1);
      } else if (dir === 'down') {
        const backBtn = activePanel?.querySelector<HTMLButtonElement>('#arc-back');
        backBtn?.focus();
      }
      return;
    }

    if (dir === 'right') {
      pauseScreen.stepArchivePage(1);
      return;
    }
    if (dir === 'left') {
      pauseScreen.stepArchivePage(-1);
      return;
    }
    if (dir === 'up') {
      const backBtn = activePanel?.querySelector<HTMLButtonElement>('#arc-back');
      if (active === backBtn) {
        pauseScreen.focusActiveTabButton();
      } else {
        backBtn?.focus();
      }
      return;
    }
    if (dir === 'down') {
      const nextBtn = activePanel?.querySelector<HTMLButtonElement>('#arc-next:not([disabled])');
      const backBtn = activePanel?.querySelector<HTMLButtonElement>('#arc-back');
      (nextBtn ?? backBtn)?.focus();
      return;
    }
    return;
  }

  // 2. Focus is in the top header bar (Tabs + SAVE / AUDIO / RESUME):
  //    Left/Right moves across all header buttons; Down enters the active panel content!
  if (inHeader) {
    if (dir === 'left' || dir === 'right') {
      moveHeaderHorizontal(dir === 'right' ? 1 : -1);
      return;
    }
    if (dir === 'down') {
      const panelItems = getFocusableControls(activePanel);
      if (panelItems.length > 0) {
        panelItems[0].focus();
        panelItems[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      }
      return;
    }
    return;
  }

  // 3. Inside the segmented Inventory icon grid: Left/Right/Up/Down arrows move cleanly across tiles!
  if (pauseScreen.isInventoryTabActive()) {
    if (pauseScreen.navigateInventoryGrid(dir)) {
      return;
    }
  }

  // 4. Focus is inside other panel bodies (e.g. Lore List, Map toggle):
  //    Up/Down moves within the panel; Up from the first item climbs back to the top header!
  const panelItems = getFocusableControls(activePanel);
  if (dir === 'down') {
    if (panelItems.length === 0) return;
    const curIdx = active ? panelItems.indexOf(active) : -1;
    const nextIdx = curIdx === -1 ? 0 : Math.min(panelItems.length - 1, curIdx + 1);
    panelItems[nextIdx].focus();
    panelItems[nextIdx].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  } else if (dir === 'up') {
    if (panelItems.length === 0) {
      pauseScreen.focusActiveTabButton();
      return;
    }
    const curIdx = active ? panelItems.indexOf(active) : -1;
    if (curIdx <= 0) {
      pauseScreen.focusActiveTabButton();
    } else {
      panelItems[curIdx - 1].focus();
      panelItems[curIdx - 1].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }
}

function moveHeaderHorizontal(delta: -1 | 1): void {
  const headerItems = getPauseHeaderControls();
  if (headerItems.length === 0) return;
  const active = document.activeElement as HTMLElement | null;
  const curIdx = active ? headerItems.indexOf(active) : 0;
  const nextIdx = (Math.max(0, curIdx) + delta + headerItems.length) % headerItems.length;
  const target = headerItems[nextIdx];
  if (target.id === 'pause-tab-inv') {
    pauseScreen.setTab('inventory');
  } else if (target.id === 'pause-tab-archive') {
    pauseScreen.setTab('archive');
  } else if (target.id === 'pause-tab-map') {
    pauseScreen.setTab('map');
  }
  target.focus();
}

function cyclePauseTab(delta: -1 | 1): void {
  const root = document.getElementById('pause-screen');
  const order: Array<'inventory' | 'archive' | 'map'> = ['inventory', 'archive', 'map'];
  const curTabEl = root?.querySelector<HTMLButtonElement>('.pause-tabs button[data-active="true"]');
  const curIdx =
    curTabEl?.id === 'pause-tab-archive' ? 1 : curTabEl?.id === 'pause-tab-map' ? 2 : 0;
  const nextIdx = (curIdx + delta + order.length) % order.length;
  pauseScreen.setTab(order[nextIdx]);
  pauseScreen.focusActiveTabButton();
}

function activateFocusedButton(container: HTMLElement | null, fallbackSelector?: string): void {
  const active = document.activeElement;
  if (active instanceof HTMLButtonElement && container?.contains(active) && !active.disabled) {
    active.click();
    return;
  }
  if (fallbackSelector) {
    const fb = container?.querySelector<HTMLButtonElement>(fallbackSelector);
    if (fb && !fb.disabled) {
      fb.click();
      return;
    }
  }
  const first = getFocusableControls(container).find(
    (el): el is HTMLButtonElement => el instanceof HTMLButtonElement,
  );
  first?.click();
}

function adjustFocusedRange(deltaSign: -1 | 1): boolean {
  const active = document.activeElement;
  if (!(active instanceof HTMLInputElement) || active.type !== 'range') return false;
  const step = Number(active.step) || 5;
  const nextVal = Math.max(
    Number(active.min) || 0,
    Math.min(Number(active.max) || 100, Number(active.value) + deltaSign * step),
  );
  active.value = String(nextVal);
  active.dispatchEvent(new Event('input', { bubbles: true }));
  return true;
}

engine.onGamepadUiInput((input) => {
  if (introSequence.isOpen()) {
    const root = document.getElementById('intro-screen');
    if (input.navLeft || input.navUp) {
      moveFocusInContainer(root, -1);
    } else if (input.navRight || input.navDown) {
      moveFocusInContainer(root, 1);
    } else if (input.attackPressed || input.startPressed) {
      activateFocusedButton(root, '.victory-btn.primary');
    } else if (input.itemPressed) {
      introSequence.previous();
    }
    return;
  }

  if (victorySequence.isOpen()) {
    const root = document.getElementById('victory-screen');
    if (input.navLeft || input.navUp) {
      moveFocusInContainer(root, -1);
    } else if (input.navRight || input.navDown) {
      moveFocusInContainer(root, 1);
    } else if (input.attackPressed || input.startPressed) {
      activateFocusedButton(root, '.victory-btn.primary');
    } else if (input.itemPressed) {
      victorySequence.previous();
    }
    return;
  }

  if (titleScreen.isOpen()) {
    const root = document.getElementById('title-screen');
    if (input.navDown) {
      moveFocusInContainer(root, 1);
    } else if (input.navUp) {
      moveFocusInContainer(root, -1);
    } else if (input.navLeft || input.navRight) {
      adjustFocusedRange(input.navRight ? 1 : -1);
    } else if (input.attackPressed || input.startPressed) {
      activateFocusedButton(root, '.title-btn.primary');
    } else if (input.itemPressed) {
      root?.querySelector<HTMLButtonElement>('#title-btn-back')?.click();
    }
    return;
  }

  if (ferryModal.isOpen()) {
    if (input.navLeft) {
      ferryModal.moveSelection('left');
    } else if (input.navRight) {
      ferryModal.moveSelection('right');
    } else if (input.navUp) {
      ferryModal.moveSelection('up');
    } else if (input.navDown) {
      ferryModal.moveSelection('down');
    } else if (input.attackPressed || input.interactPressed) {
      ferryModal.confirmSelection();
    } else if (input.itemPressed || input.startPressed || input.backPressed) {
      ferryModal.close();
    }
    return;
  }

  if (shopModal.isOpen()) {
    const root = document.getElementById('shop-screen');
    if (input.navDown) {
      moveFocusInContainer(root, 1);
    } else if (input.navUp) {
      moveFocusInContainer(root, -1);
    } else if (input.attackPressed) {
      activateFocusedButton(root);
    } else if (input.itemPressed || input.startPressed) {
      shopModal.close();
    }
    return;
  }

  if (pauseScreen.isOpen()) {
    const root = document.getElementById('pause-screen');
    if (input.lbPressed) {
      cyclePauseTab(-1);
    } else if (input.rbPressed) {
      cyclePauseTab(1);
    } else if (input.navLeft) {
      handlePauseDirectionalInput('left');
    } else if (input.navRight) {
      handlePauseDirectionalInput('right');
    } else if (input.navDown) {
      handlePauseDirectionalInput('down');
    } else if (input.navUp) {
      handlePauseDirectionalInput('up');
    } else if (input.attackPressed) {
      activateFocusedButton(root);
    } else if (input.itemPressed) {
      if (!pauseScreen.exitArchiveReader()) {
        pauseScreen.close();
      }
    } else if (input.startPressed || input.backPressed) {
      pauseScreen.close();
    }
    return;
  }

  // Live gameplay shortcuts: Start = Inventory, Back = Map
  if (input.startPressed) {
    setDrawerOpen(false);
    pauseScreen.toggle('inventory');
  } else if (input.backPressed) {
    setDrawerOpen(false);
    pauseScreen.toggle('map');
  }
});

// Wire top-right controls + collapsible mobile ⚙ drawer
const toolbarRoot = document.getElementById('toolbar-root') as HTMLDivElement | null;
const btnQuickEat = document.getElementById('btn-quick-eat') as HTMLButtonElement | null;
const btnOpenInv = document.getElementById('btn-open-inv') as HTMLButtonElement | null;
const btnOpenMap = document.getElementById('btn-open-map') as HTMLButtonElement | null;
const btnDrawerToggle = document.getElementById('btn-drawer-toggle') as HTMLButtonElement | null;
const drawerStats = document.getElementById('drawer-stats') as HTMLDivElement | null;
const selectMap = document.getElementById('select-map') as HTMLSelectElement | null;
const btnTitleMenu = document.getElementById('btn-title-menu') as HTMLButtonElement | null;
const btnXboxUsb = document.getElementById('btn-xbox-usb') as HTMLButtonElement | null;
const btnMusic = document.getElementById('btn-music') as HTMLButtonElement | null;
const btnAvatar = document.getElementById('btn-avatar') as HTMLButtonElement | null;
const btnTouchDebug = document.getElementById('btn-touch-debug') as HTMLButtonElement | null;
const btnRareBoost = document.getElementById('btn-rare-boost') as HTMLButtonElement | null;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement | null;

const IS_DEV_MODE = Boolean(import.meta.env.DEV);
if (!IS_DEV_MODE) {
  // Hide dev/testing controls in production builds
  if (selectMap) selectMap.hidden = true;
  if (btnTouchDebug) btnTouchDebug.hidden = true;
  if (btnRareBoost) btnRareBoost.hidden = true;
  if (btnReset) btnReset.hidden = true;
  if (drawerStats) drawerStats.hidden = true;
}

if (selectMap) {
  const groups: Array<{ label: string; filter: (e: (typeof WORLD_MAPS)[number]) => boolean }> = [
    { label: 'Key Overworld Landmarks', filter: (e) => e.category === 'overworld' && Boolean(e.featured) },
    { label: 'Safe Villages', filter: (e) => e.category === 'village' },
    { label: 'Underworlds & Endgame (60×44)', filter: (e) => e.category === 'underworld' },
    { label: 'Building Interiors', filter: (e) => e.category === 'interior' },
    { label: 'All 48 Terresla Sectors (8×6)', filter: (e) => e.category === 'overworld' && !e.featured },
    { label: 'Test Rooms', filter: (e) => e.category === 'test' },
  ];

  for (const g of groups) {
    const entries = WORLD_MAPS.filter(g.filter);
    if (entries.length === 0) continue;
    const og = document.createElement('optgroup');
    og.label = g.label;
    for (const entry of entries) {
      const opt = document.createElement('option');
      opt.value = entry.id;
      opt.textContent = entry.label;
      og.appendChild(opt);
    }
    selectMap.appendChild(og);
  }
  if (IS_DEV_MODE) {
    const devOg = document.createElement('optgroup');
    devOg.label = 'Cutscenes (Dev)';
    const introOpt = document.createElement('option');
    introOpt.value = '__dev_intro_sequence';
    introOpt.textContent = '🎬 Intro Sequence (Opening Prologue)';
    devOg.appendChild(introOpt);
    const endOpt = document.createElement('option');
    endOpt.value = '__dev_victory_sequence';
    endOpt.textContent = '🎬 End Sequence (Victory Cutscene)';
    devOg.appendChild(endOpt);
    selectMap.appendChild(devOg);
  }
  selectMap.value = engine.getCurrentMapId();
}

engine.onMapChange(() => {
  syncToolbar();
});

let drawerOpen = false;

function setDrawerOpen(open: boolean): void {
  drawerOpen = open;
  toolbarRoot?.classList.toggle('drawer-open', open);
  btnDrawerToggle?.setAttribute('aria-expanded', String(open));
  if (open) {
    refreshDrawerStats();
  }
}

function refreshDrawerStats(): void {
  if (drawerOpen && drawerStats) {
    drawerStats.textContent = engine.getDrawerStatsText();
  }
  if (btnQuickEat) {
    const foodCount = engine.getCarriedFoodCount();
    btnQuickEat.hidden = foodCount <= 0;
    if (foodCount > 0) {
      btnQuickEat.textContent = `EAT (${foodCount})`;
    }
  }
}

function syncToolbar(): void {
  if (selectMap) {
    selectMap.value = engine.getCurrentMapId();
  }
  if (btnXboxUsb) {
    btnXboxUsb.hidden = !engine.isWebUsbAvailable();
    const connected = Boolean(engine.getConnectedGamepadName());
    btnXboxUsb.textContent = connected ? 'Xbox USB: On' : 'Xbox USB';
    btnXboxUsb.dataset.active = String(connected);
  }
  if (btnMusic) {
    const muted = engine.isMusicMuted();
    btnMusic.textContent = `Music: ${muted ? 'Muted' : 'On'}`;
    btnMusic.dataset.active = String(!muted);
  }
  if (btnAvatar) {
    const av = engine.getAvatar();
    btnAvatar.textContent = `Avatar: ${av === 'male' ? 'Male' : 'Female'}`;
  }
  if (btnTouchDebug) {
    const on = engine.isTouchDebugEnabled();
    btnTouchDebug.textContent = `Touch Debug: ${on ? 'On' : 'Off'}`;
    btnTouchDebug.dataset.active = String(on);
  }
  if (btnRareBoost) {
    const boosted = engine.isRareDropBoosted();
    btnRareBoost.textContent = `Rare Drops: ${boosted ? 'Boosted' : 'Normal'}`;
    btnRareBoost.dataset.active = String(boosted);
  }
  refreshDrawerStats();
}

toolbarRoot?.addEventListener('pointerdown', (e) => {
  e.stopPropagation();
});

btnQuickEat?.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.quickEatBestFood();
  refreshDrawerStats();
  btnQuickEat.blur();
});

btnOpenInv?.addEventListener('click', (e) => {
  e.stopPropagation();
  setDrawerOpen(false);
  shopModal.close();
  pauseScreen.toggle('inventory');
  btnOpenInv.blur();
});

btnOpenMap?.addEventListener('click', (e) => {
  e.stopPropagation();
  setDrawerOpen(false);
  shopModal.close();
  pauseScreen.toggle('map');
  btnOpenMap.blur();
});

btnDrawerToggle?.addEventListener('click', (e) => {
  e.stopPropagation();
  setDrawerOpen(!drawerOpen);
  btnDrawerToggle.blur();
});

canvas.addEventListener('pointerdown', () => {
  if (drawerOpen) {
    setDrawerOpen(false);
  }
});

selectMap?.addEventListener('change', (e) => {
  e.stopPropagation();
  if (selectMap.value === '__dev_intro_sequence' || selectMap.value === '__dev_victory_sequence') {
    const isIntro = selectMap.value === '__dev_intro_sequence';
    pauseScreen.close();
    shopModal.close();
    setDrawerOpen(false);
    selectMap.value = engine.getCurrentMapId();
    selectMap.blur();
    if (isIntro) {
      introSequence.start();
    } else {
      victorySequence.start();
    }
    return;
  }
  engine.loadMap(selectMap.value);
  syncToolbar();
  selectMap.blur();
  setDrawerOpen(false);
});

btnTitleMenu?.addEventListener('click', (e) => {
  e.stopPropagation();
  setDrawerOpen(false);
  pauseScreen.close();
  shopModal.close();
  titleScreen.show('main');
  btnTitleMenu.blur();
});

btnXboxUsb?.addEventListener('click', async (e) => {
  e.stopPropagation();
  await engine.connectXbox360Usb();
  syncToolbar();
  btnXboxUsb.blur();
});

btnMusic?.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.toggleMusicMute();
  syncToolbar();
  btnMusic.blur();
});

btnAvatar?.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.toggleAvatar();
  syncToolbar();
  btnAvatar.blur();
});

btnTouchDebug?.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.toggleTouchDebug();
  syncToolbar();
  btnTouchDebug.blur();
});

btnRareBoost?.addEventListener('click', (e) => {
  e.stopPropagation();
  engine.toggleRareDropBoost();
  syncToolbar();
  btnRareBoost.blur();
});

btnReset?.addEventListener('click', (e) => {
  e.stopPropagation();
  pauseScreen.close();
  engine.resetWorld();
  syncToolbar();
  btnReset.blur();
});

window.setInterval(refreshDrawerStats, 250);

// Keyboard shortcuts & unified keyboard menu navigation across Title, Shop, and Pause Screens
window.addEventListener('keydown', (e) => {
  if (introSequence.isOpen()) {
    const root = document.getElementById('intro-screen');
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      moveFocusInContainer(root, -1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      moveFocusInContainer(root, 1);
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      activateFocusedButton(root, '.victory-btn.primary');
    } else if (e.code === 'Escape') {
      e.preventDefault();
      introSequence.close();
    }
    return;
  }

  if (victorySequence.isOpen()) {
    const root = document.getElementById('victory-screen');
    if (e.code === 'ArrowLeft' || e.code === 'KeyA' || e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      moveFocusInContainer(root, -1);
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD' || e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      moveFocusInContainer(root, 1);
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      activateFocusedButton(root, '.victory-btn.primary');
    }
    return;
  }

  if (titleScreen.isOpen()) {
    const root = document.getElementById('title-screen');
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      moveFocusInContainer(root, 1);
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      moveFocusInContainer(root, -1);
    } else if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      if (adjustFocusedRange(-1)) e.preventDefault();
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      if (adjustFocusedRange(1)) e.preventDefault();
    } else if (e.code === 'Enter' || e.code === 'Space') {
      e.preventDefault();
      activateFocusedButton(root, '.title-btn.primary');
    } else if (e.code === 'Escape') {
      e.preventDefault();
      root?.querySelector<HTMLButtonElement>('#title-btn-back')?.click();
    }
    return;
  }

  if (ferryModal.isOpen()) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      ferryModal.moveSelection('left');
      return;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      ferryModal.moveSelection('right');
      return;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      ferryModal.moveSelection('up');
      return;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      ferryModal.moveSelection('down');
      return;
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      ferryModal.confirmSelection();
      return;
    } else if (e.code === 'Escape') {
      e.preventDefault();
      ferryModal.close();
      return;
    }
    return;
  }

  if (shopModal.isOpen()) {
    const root = document.getElementById('shop-screen');
    if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      moveFocusInContainer(root, 1);
      return;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      moveFocusInContainer(root, -1);
      return;
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      activateFocusedButton(root);
      return;
    } else if (e.code === 'Escape') {
      e.preventDefault();
      shopModal.close();
      return;
    }
  }

  if (pauseScreen.isOpen()) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      handlePauseDirectionalInput('left');
      return;
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      handlePauseDirectionalInput('right');
      return;
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      handlePauseDirectionalInput('down');
      return;
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      handlePauseDirectionalInput('up');
      return;
    } else if (e.code === 'Backspace') {
      if (pauseScreen.exitArchiveReader()) {
        e.preventDefault();
        return;
      }
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') {
      e.preventDefault();
      activateFocusedButton(document.getElementById('pause-screen'));
      return;
    }
  }

  if (e.code === 'KeyH') {
    if (!pauseScreen.isOpen() && !shopModal.isOpen() && !ferryModal.isOpen()) {
      e.preventDefault();
      engine.quickEatBestFood();
      refreshDrawerStats();
    }
  } else if (e.code === 'KeyI' || e.code === 'Tab') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    ferryModal.close();
    pauseScreen.toggle('inventory');
  } else if (e.code === 'KeyL') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    ferryModal.close();
    pauseScreen.toggle('archive');
  } else if (e.code === 'KeyM') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    ferryModal.close();
    pauseScreen.toggle('map');
  } else if (e.code === 'Escape') {
    if (ferryModal.isOpen()) {
      e.preventDefault();
      ferryModal.close();
    } else if (shopModal.isOpen()) {
      e.preventDefault();
      shopModal.close();
    } else if (pauseScreen.isOpen()) {
      e.preventDefault();
      pauseScreen.close();
    } else if (drawerOpen) {
      setDrawerOpen(false);
    }
  } else if (IS_DEV_MODE && e.code === 'F2') {
    e.preventDefault();
    engine.toggleTouchDebug();
    syncToolbar();
  } else if (IS_DEV_MODE && e.code === 'F3') {
    e.preventDefault();
    engine.toggleRareDropBoost();
    syncToolbar();
  }
});

syncToolbar();
