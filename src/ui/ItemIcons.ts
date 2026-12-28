/**
 * Distinct, hard-sci-fi inline SVG graphical icons for every acquirable item in Quartis:
 * Weapons, Armor, Permanent Rigging/Key Tools, Field Kitchen Rations, and Underworld Salvage.
 * Every item ID maps to its own unmistakable silhouette and color signature so seasoned players
 * can scan the Inventory grid at a glance without reading paragraphs of text.
 */

const ITEM_ICON_SVGS: Record<string, string> = {
  // === WEAPONS (6) ===
  colonial_utility_blade: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M25 5L12 18l-2 4 4-2L27 7l-2-2z" fill="#cbd5e1" stroke="#475569" stroke-width="1.4"/>
    <path d="M25 5L13 17" stroke="#f8fafc" stroke-width="1.2"/>
    <path d="M9 17l6 6" stroke="#94a3b8" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M6 26l4-4" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  cleaved_quartis_cutter: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M26 4L14 14l-3 7 7-3L28 6l-2-2z" fill="#38bdf8" stroke="#0284c7" stroke-width="1.4"/>
    <path d="M24 6l-9 9" stroke="#e0f2fe" stroke-width="1.5"/>
    <path d="M10 18l4 4" stroke="#fbbf24" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M6 26l5-5" stroke="#78350f" stroke-width="3" stroke-linecap="round"/>
  </svg>`,

  syndicate_particle_beam: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="4" y="13" width="17" height="6" rx="1.5" fill="#475569" stroke="#94a3b8" stroke-width="1.3"/>
    <rect x="19" y="14" width="8" height="4" rx="1" fill="#0ea5e9"/>
    <line x1="27" y1="16" x2="31" y2="16" stroke="#7dd3fc" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="8" y="19" width="4" height="7" rx="1" fill="#334155"/>
    <rect x="9" y="10" width="7" height="3" rx="1" fill="#38bdf8"/>
    <circle cx="15" cy="16" r="1.7" fill="#fde047"/>
  </svg>`,

  basin_quench_cleaver: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M26 5c-4 1-9 4-13 9l5 5c5-4 8-9 9-13l-1-1z" fill="#22d3ee" stroke="#0e7490" stroke-width="1.5"/>
    <path d="M23 9l-6 6" stroke="#ecfeff" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M11 16l5 5" stroke="#e2e8f0" stroke-width="2.5" stroke-linecap="round"/>
    <path d="M6 26l6-6" stroke="#1e293b" stroke-width="3.2" stroke-linecap="round"/>
    <circle cx="21" cy="11" r="1.4" fill="#ffffff"/>
  </svg>`,

  magnetic_slug_railgun: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="3" y="11" width="23" height="3" rx="1" fill="#94a3b8"/>
    <rect x="3" y="18" width="23" height="3" rx="1" fill="#94a3b8"/>
    <rect x="5" y="14" width="18" height="4" fill="#f97316"/>
    <rect x="8" y="21" width="5" height="6" rx="1" fill="#334155"/>
    <line x1="12" y1="11" x2="12" y2="21" stroke="#fde047" stroke-width="1.4"/>
    <line x1="18" y1="11" x2="18" y2="21" stroke="#fde047" stroke-width="1.4"/>
    <polygon points="27,16 31,14 31,18" fill="#fef08a"/>
  </svg>`,

  annealed_quartis_edge: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M27 4L13 15l-3 7 7-3L28 5l-1-1z" fill="#c084fc" stroke="#7e22ce" stroke-width="1.4"/>
    <path d="M26 5L14 17" stroke="#f5d0fe" stroke-width="1.6"/>
    <path d="M9 17l6 6" stroke="#fde047" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M5 27l5-5" stroke="#4c1d95" stroke-width="3" stroke-linecap="round"/>
    <circle cx="22" cy="10" r="1.6" fill="#38bdf8"/>
  </svg>`,

  // === ARMOR (1) ===
  passivated_plate: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 4l10 4v8c0 6.2-4.2 10.6-10 12.5C10.2 26.6 6 22.2 6 16V8l10-4z" fill="#475569" stroke="#38bdf8" stroke-width="1.6"/>
    <path d="M16 7l6 2.5v6c0 4-2.5 7-6 8.5-3.5-1.5-6-4.5-6-8.5v-6L16 7z" fill="#1e293b"/>
    <path d="M16 10v11M12 14h8" stroke="#fbbf24" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  // === PERMANENT KEY TOOLS / RIGGING (6) ===
  spallation_rated_visor: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="4" y="10" width="24" height="12" rx="5" fill="#1e293b" stroke="#fbbf24" stroke-width="1.8"/>
    <path d="M8 14h16v4c0 1.5-2 2.5-4 2.5h-2l-2-2-2 2h-2c-2 0-4-1-4-2.5v-4z" fill="#f59e0b"/>
    <path d="M10 15.5h5" stroke="#fef3c7" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  passivation_cladding_kit: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="5" y="9" width="22" height="16" rx="2.5" fill="#0f766e" stroke="#2dd4bf" stroke-width="1.6"/>
    <path d="M11 9V7a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" stroke="#99f6e4" stroke-width="1.8"/>
    <path d="M17 13l-3 4h4l-3 4" stroke="#fde047" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,

  amphibious_thruster_cell: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="9" y="6" width="14" height="17" rx="4" fill="#0284c7" stroke="#7dd3fc" stroke-width="1.6"/>
    <path d="M12 23l-2 4h12l-2-4" fill="#334155" stroke="#94a3b8" stroke-width="1.3"/>
    <circle cx="16" cy="14" r="3.5" fill="#e0f2fe"/>
    <path d="M16 10.5v7M12.5 14h7" stroke="#0369a1" stroke-width="1.3"/>
  </svg>`,

  hysteresis_reset_frame: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="5" y="5" width="22" height="22" rx="3" fill="#3b0764" stroke="#f472b6" stroke-width="1.8"/>
    <path d="M11 21c0-6 10-4 10-10" stroke="#fde047" stroke-width="2" stroke-linecap="round"/>
    <path d="M21 11c0 6-10 4-10 10" stroke="#38bdf8" stroke-width="1.6" stroke-linecap="round"/>
    <circle cx="16" cy="16" r="2.2" fill="#ffffff"/>
  </svg>`,

  annealed_heat_sink_liner: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="5" y="19" width="22" height="6" rx="1.5" fill="#9a3412" stroke="#fb923c" stroke-width="1.5"/>
    <rect x="7" y="8" width="3" height="11" rx="1" fill="#fb923c"/>
    <rect x="12" y="6" width="3" height="13" rx="1" fill="#fdba74"/>
    <rect x="17" y="6" width="3" height="13" rx="1" fill="#fdba74"/>
    <rect x="22" y="8" width="3" height="11" rx="1" fill="#fb923c"/>
  </svg>`,

  aperture_grade_housing: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <polygon points="16,3 27,9.5 27,22.5 16,29 5,22.5 5,9.5" fill="#1e1b4b" stroke="#fde047" stroke-width="1.8"/>
    <circle cx="16" cy="16" r="6" fill="#0ea5e9" stroke="#f8fafc" stroke-width="1.4"/>
    <circle cx="16" cy="16" r="2.5" fill="#fef08a"/>
  </svg>`,

  // === FIELD KITCHEN RATIONS (4) ===
  amber_jerky: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M8 22c2-6 5-10 10-13 2-1 5 0 6 2-2 5-6 10-11 13-2 1-5 0-5-2z" fill="#b45309" stroke="#f59e0b" stroke-width="1.6"/>
    <path d="M12 19c2-3 5-6 8-8" stroke="#fde68a" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,

  spiced_broth: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M6 15h20a9 9 0 0 1-18 0h-2z" fill="#334155" stroke="#94a3b8" stroke-width="1.5"/>
    <ellipse cx="16" cy="15" rx="9" ry="3" fill="#eab308"/>
    <path d="M12 10c0-2 1.5-2 1.5-4M16 9c0-2 1.5-2 1.5-4M20 10c0-2 1.5-2 1.5-4" stroke="#fef08a" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,

  basin_skewer: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <line x1="6" y1="26" x2="26" y2="6" stroke="#cbd5e1" stroke-width="2" stroke-linecap="round"/>
    <circle cx="12" cy="20" r="3.5" fill="#22c55e" stroke="#15803d" stroke-width="1.2"/>
    <rect x="14" y="12" width="6" height="6" rx="1.5" transform="rotate(-45 17 15)" fill="#fb923c" stroke="#c2410c" stroke-width="1.2"/>
    <circle cx="22" cy="10" r="3" fill="#38bdf8" stroke="#0369a1" stroke-width="1.2"/>
  </svg>`,

  kiln_stew: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M6 14h20v5a8 8 0 0 1-8 8h-4a8 8 0 0 1-8-8v-5z" fill="#7c2d12" stroke="#fb923c" stroke-width="1.6"/>
    <ellipse cx="16" cy="14" rx="10" ry="3.2" fill="#f97316"/>
    <circle cx="13" cy="14" r="1.4" fill="#fde047"/>
    <circle cx="19" cy="13.5" r="1.5" fill="#4ade80"/>
    <path d="M13 8c0-2 1.5-2 1.5-3.5M18 8c0-2 1.5-2 1.5-3.5" stroke="#fed7aa" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  // === UNDERWORLD SALVAGE FEEDSTOCKS (7) ===
  raw_basalt_slag: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <polygon points="7,22 10,10 19,8 26,15 23,24 12,26" fill="#475569" stroke="#94a3b8" stroke-width="1.5"/>
    <path d="M12 13l5 3 4-2" stroke="#f59e0b" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,

  tinted_silica: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <polygon points="16,4 25,13 21,26 11,26 7,13" fill="#f59e0b" fill-opacity="0.78" stroke="#fef08a" stroke-width="1.6"/>
    <path d="M16 4v22M11 13l5 3 5-3" stroke="#fef3c7" stroke-width="1.2"/>
  </svg>`,

  basin_ceramic: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="6" y="7" width="20" height="18" rx="2.5" fill="#e2e8f0" stroke="#38bdf8" stroke-width="1.8"/>
    <path d="M6 16h20M16 7v18" stroke="#0284c7" stroke-width="1.4"/>
    <circle cx="16" cy="16" r="2.6" fill="#38bdf8"/>
  </svg>`,

  sunken_relay_core: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <circle cx="16" cy="16" r="10" fill="#0c4a6e" stroke="#38bdf8" stroke-width="1.8"/>
    <circle cx="16" cy="16" r="5" fill="#22d3ee"/>
    <path d="M16 3v5M16 24v5M3 16h5M24 16h5" stroke="#7dd3fc" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,

  magmasa_vent_core: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <polygon points="16,4 26,10 26,22 16,28 6,22 6,10" fill="#7c2d12" stroke="#fb923c" stroke-width="1.8"/>
    <circle cx="16" cy="16" r="5.5" fill="#f97316"/>
    <circle cx="16" cy="16" r="2.5" fill="#fef08a"/>
  </svg>`,

  high_purity_quartis: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <polygon points="16,3 23,12 16,29 9,12" fill="#c084fc" stroke="#f5d0fe" stroke-width="1.6"/>
    <polygon points="16,3 20,12 16,24 12,12" fill="#e879f9"/>
    <line x1="16" y1="5" x2="16" y2="26" stroke="#ffffff" stroke-width="1.2"/>
  </svg>`,

  refined_feedstock: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="9" y="5" width="14" height="22" rx="3" fill="#1e293b" stroke="#4ade80" stroke-width="1.6"/>
    <rect x="12" y="9" width="8" height="14" rx="1.5" fill="#22c55e"/>
    <line x1="12" y1="14" x2="20" y2="14" stroke="#dcfce7" stroke-width="1.4"/>
    <line x1="12" y1="18" x2="20" y2="18" stroke="#dcfce7" stroke-width="1.4"/>
  </svg>`,

  // === FALLBACKS ===
  _default: `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <rect x="7" y="7" width="18" height="18" rx="4" fill="#334155" stroke="#94a3b8" stroke-width="1.6"/>
    <circle cx="16" cy="16" r="4" fill="#fde047"/>
  </svg>`,
};

export function getItemIconSvg(itemId: string): string {
  return ITEM_ICON_SVGS[itemId] ?? ITEM_ICON_SVGS._default;
}

export function getKnownItemIconIds(): string[] {
  return Object.keys(ITEM_ICON_SVGS).filter((k) => k !== '_default');
}
