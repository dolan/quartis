import './style.css';
import { GameEngine } from './engine/GameEngine.ts';
import { PauseScreen } from './ui/PauseScreen.ts';
import { ShopModal } from './ui/ShopModal.ts';
import { TitleScreen } from './ui/TitleScreen.ts';
import { WORLD_MAPS } from './world/WorldRegistry.ts';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

const engine = new GameEngine(canvas);
engine.start();

const pauseScreen = new PauseScreen(engine);
const shopModal = new ShopModal(engine);
const titleScreen = new TitleScreen(engine);
titleScreen.show('main');
engine.onOpenShop((payload) => {
  pauseScreen.close();
  shopModal.open(payload);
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
const btnMusic = document.getElementById('btn-music') as HTMLButtonElement | null;
const btnAvatar = document.getElementById('btn-avatar') as HTMLButtonElement | null;
const btnTouchDebug = document.getElementById('btn-touch-debug') as HTMLButtonElement | null;
const btnRareBoost = document.getElementById('btn-rare-boost') as HTMLButtonElement | null;
const btnReset = document.getElementById('btn-reset') as HTMLButtonElement | null;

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

// Keyboard shortcuts: I / Tab = Inventory, L = Lore Archive, M = Map, H = Quick-Eat Ration, Esc = Close, F2/F3 = Debug
window.addEventListener('keydown', (e) => {
  if (titleScreen.isOpen()) {
    return;
  }
  if (e.code === 'KeyH') {
    if (!pauseScreen.isOpen() && !shopModal.isOpen()) {
      e.preventDefault();
      engine.quickEatBestFood();
      refreshDrawerStats();
    }
  } else if (e.code === 'KeyI' || e.code === 'Tab') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    pauseScreen.toggle('inventory');
  } else if (e.code === 'KeyL') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    pauseScreen.toggle('archive');
  } else if (e.code === 'KeyM') {
    e.preventDefault();
    setDrawerOpen(false);
    shopModal.close();
    pauseScreen.toggle('map');
  } else if (e.code === 'Escape') {
    if (shopModal.isOpen()) {
      e.preventDefault();
      shopModal.close();
    } else if (pauseScreen.isOpen()) {
      e.preventDefault();
      pauseScreen.close();
    } else if (drawerOpen) {
      setDrawerOpen(false);
    }
  } else if (e.code === 'F2') {
    e.preventDefault();
    engine.toggleTouchDebug();
    syncToolbar();
  } else if (e.code === 'F3') {
    e.preventDefault();
    engine.toggleRareDropBoost();
    syncToolbar();
  }
});

syncToolbar();
