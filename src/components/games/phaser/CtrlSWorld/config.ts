/**
 * CTRL-S World - Game Configuration
 *
 * Narrative text adventure with Matrix theme.
 * Phaser rewrite of the React-based CtrlSWorld component.
 */

import Phaser from 'phaser';
import { MATRIX_COLORS, PHASER_RENDER_DEFAULTS } from '../../../../lib/phaser/types';
import { MUTED, TOKENS, toNumber } from '../../../../lib/phaser/ui/tokens';
import { CtrlSBootScene } from './scenes/BootScene';
import { CtrlSMenuScene } from './scenes/MenuScene';
import { CtrlSChapterHubScene } from './scenes/ChapterHubScene';
import { CtrlSNarrativeScene } from './scenes/NarrativeScene';
import { CtrlSGameOverScene } from './scenes/GameOverScene';
import { CtrlSPuzzleScene } from './scenes/PuzzleScene';
import { CtrlSInventoryScene } from './scenes/InventoryScene';

export const CTRLS_SCENE_KEYS = {
  BOOT: 'CtrlSBootScene',
  MENU: 'CtrlSMenuScene',
  CHAPTER_HUB: 'CtrlSChapterHubScene',
  NARRATIVE: 'CtrlSNarrativeScene',
  GAME_OVER: 'CtrlSGameOverScene',
  PUZZLE: 'CtrlSPuzzleScene',
  INVENTORY: 'CtrlSInventoryScene',
} as const;

export const GAME_CONFIG = {
  WIDTH: 800,
  HEIGHT: 600,

  TEXT: {
    TYPEWRITER_SPEED_FAST: 5,
    TYPEWRITER_SPEED_MEDIUM: 15,
    TYPEWRITER_SPEED_SLOW: 30,
    LINE_HEIGHT: 24,
    MARGIN_X: 40,
    MARGIN_Y: 80,
    MAX_WIDTH: 520,
  },

  CHAPTERS: {
    TOTAL: 6,
  },
} as const;

// R83.CTRLS.24 — speaker roles drive per-paragraph typewriter cadence.
// Protagonist reads faster (human urgency), antagonist slower (menace),
// system text mechanically fast, narrator/npc at baseline. When a paragraph
// has no speaker entry we fall back to 'narrator' and its 1.0× multiplier.
export type SpeakerRole = 'narrator' | 'protagonist' | 'antagonist' | 'npc' | 'system';

export const SPEAKER_SPEED_MULTIPLIERS: Record<SpeakerRole, number> = {
  narrator: 1.0,
  npc: 1.0,
  protagonist: 0.9,
  antagonist: 1.15,
  system: 0.7,
};

export interface CharacterDef {
  id: string;
  name: string;
  initial: string;
  portraitKey?: string;
  colour: number;
  colourHex: string;
  // R83.CTRLS.24 — classifies the character for the typewriter speed
  // multiplier. Roles double as a source-of-truth for future UI beats
  // (e.g. antagonist pulses, system glitch bands).
  role: SpeakerRole;
}

export const CHARACTERS: Record<string, CharacterDef> = {
  averag: {
    id: 'averag',
    name: 'Aver-Ag',
    initial: 'A',
    portraitKey: 'portrait-protagonist',
    colour: toNumber(TOKENS.primary),
    colourHex: TOKENS.primary,
    role: 'protagonist',
  },
  senora: {
    id: 'senora',
    name: 'Señora',
    initial: 'S',
    colour: toNumber(TOKENS.accent),
    colourHex: TOKENS.accent,
    role: 'npc',
  },
  elon: {
    id: 'elon',
    name: 'Elon-gated',
    initial: 'E',
    colour: toNumber(TOKENS.warning),
    colourHex: TOKENS.warning,
    role: 'antagonist',
  },
  steve: {
    id: 'steve',
    name: 'Steve',
    initial: 'S',
    colour: toNumber(TOKENS.error),
    colourHex: TOKENS.error,
    role: 'antagonist',
  },
  billiam: {
    id: 'billiam',
    name: 'Billiam',
    initial: 'B',
    colour: toNumber(MUTED),
    colourHex: MUTED,
    role: 'antagonist',
  },
  samuel: {
    id: 'samuel',
    name: 'Samuel',
    initial: 'S',
    colour: toNumber(TOKENS.light),
    colourHex: TOKENS.light,
    role: 'npc',
  },
  protector: {
    id: 'protector',
    name: 'Protector',
    initial: 'P',
    colour: toNumber(TOKENS.error),
    colourHex: TOKENS.error,
    role: 'antagonist',
  },
} as const;

export type ChapterStatus = 'locked' | 'available' | 'in-progress' | 'complete';

export const CTRLS_REGISTRY_KEYS = {
  COMPLETED_CHAPTERS: 'completedChapters',
  COMPLETED_PUZZLES: 'completedPuzzles',
  CURRENT_CHAPTER: 'currentChapter',
  INVENTORY: 'inventory',
} as const;

export const HUB_CONFIG = {
  COLS: 2,
  TILE_W: 340,
  TILE_H: 114,
  GAP_X: 24,
  GAP_Y: 14,
  HEADER_Y: 42,
  SUBTITLE_Y: 70,
  GRID_TOP_Y: 148,
  STAGGER_DELAY: 80,
  TILE_FADE_DURATION: 400,
  SELECT_PULSE_DURATION: 1200,
  LAUNCH_ZOOM_DURATION: 350,
  PROGRESS_BAR_W: 120,
  PROGRESS_BAR_H: 6,
  START_BUTTON_HEIGHT: 36,
  START_BUTTON_BOTTOM_MARGIN: 60,
} as const;

export const PARALLAX_CONFIG = {
  BG_ALPHA: 0.12,
  BG_DRIFT_SPEED: 4,
  BG_DRIFT_AMPLITUDE: 15,
  PARTICLE_COUNT: 20,
  PARTICLE_MIN_SPEED: 8,
  PARTICLE_MAX_SPEED: 30,
  PARTICLE_MIN_ALPHA: 0.1,
  PARTICLE_MAX_ALPHA: 0.4,
} as const;

export const PORTRAIT_CONFIG = {
  SIZE: 70,
  PANEL_WIDTH: 100,
  PANEL_PADDING: 10,
  NAME_OFFSET_Y: 8,
  FADE_DURATION: 300,
  // unused at runtime, kept for the legacy layout tests; LAYOUT places it all
  TEXT_INDENT: 130,
} as const;

// The reader is one centred column, a little above the canvas middle, so the
// passage is the first thing the eye lands on. Tom moved it there on
// 18 Dec 2026, replacing the off-centre layout of R83.CTRLS.25.
//
// Each passage is measured before it types and placed once: the chapter
// sigil (on a chapter's first passage) above it, inline ASCII art below it,
// the whole stack centred on BLOCK_CENTRE_Y. The title is centred above, the
// speaker's portrait sits in the left margin on the same centre line, and the
// key hint sits at PROMPT_Y below. Glyphs and particles stay out of the
// passage and are dimmer than it.
export const LAYOUT = {
  TITLE_X: 400,
  TITLE_Y: 48,
  TITLE_FONT_PX: 12,
  // the story column, centred: 33 characters of 16 px a line
  BODY_TEXT_X: 136,
  BODY_TEXT_WIDTH: 528,
  BODY_FONT_PX: 16,
  BODY_LINE_SPACING: 10,
  // a passage centres on this line, a little above the canvas middle
  BLOCK_CENTRE_Y: 276,
  BLOCK_GAP: 20,
  // the title band ends above this
  BLOCK_TOP_MIN: 88,
  // the speaker sits in the left margin, level with the passage
  PORTRAIT_X: 68,
  PORTRAIT_Y: 276,
  PROMPT_Y: 560,
  // Ambient glyph scatter
  ATMOSPHERE_GLYPH_COUNT_MIN: 8,
  ATMOSPHERE_GLYPH_COUNT_MAX: 14,
  ATMOSPHERE_GLYPH_ALPHA_MIN: 0.1,
  ATMOSPHERE_GLYPH_ALPHA_MAX: 0.3,
  ATMOSPHERE_GLYPH_DRIFT_MIN: 5,
  ATMOSPHERE_GLYPH_DRIFT_MAX: 18,
  // corner brackets round the reading area
  BORDER_ALPHA: 0.3,
  BORDER_BRACKET_LENGTH: 24,
  BORDER_STROKE_WIDTH: 1,
} as const;

export const CHARACTER_TICK_MAP: Record<string, string> = {
  averag: 'ctrlsTickProtagonist',
  senora: 'ctrlsTickNpc',
  elon: 'ctrlsTickAntagonist',
  steve: 'ctrlsTickAntagonist',
  billiam: 'ctrlsTickAntagonist',
  samuel: 'ctrlsTickNpc',
  protector: 'ctrlsTickAntagonist',
} as const;

export const NARRATOR_TICK = 'ctrlsTickNarrator';

export const STINGER_KEYS = {
  PUZZLE_APPEAR: 'ctrlsPuzzleAppear',
  PUZZLE_SOLVED: 'ctrlsPuzzleSolved',
  PUZZLE_FAILED: 'ctrlsPuzzleFailed',
  CHAPTER_START: 'ctrlsChapterStart',
  CHAPTER_COMPLETE: 'ctrlsChapterComplete',
  DRAMATIC_STING: 'ctrlsDramaticSting',
  REVEAL: 'ctrlsReveal',
  TRANSITION: 'ctrlsTransition',
} as const;

export const MUSIC_TRACKS = {
  MENU: '/assets/ctrl-s/audio/music/menu-theme.mp3',
  PROLOGUE: '/assets/rhythm-hacker/tracks/enhancements.mp3',
  CH1: '/assets/ctrl-s/audio/music/ch1-moonlight.mp3',
  CH2: '/assets/ctrl-s/audio/music/ch2-cyberpsychotic.mp3',
  CH3: '/assets/ctrl-s/audio/music/ch3-resonance.mp3',
  CH4: '/assets/ctrl-s/audio/music/ch4-epic.mp3',
  CH5: '/assets/ctrl-s/audio/music/ch5-cyberpunkin.mp3',
  CREDITS: '/assets/ctrl-s/audio/music/credits.mp3',
} as const;

// phaser's own rng ignores the Math.random override; this game only
export const RND_SEED: string[] | undefined =
  typeof window !== 'undefined' && window.__TEST__ ? [String(window.__SEED__ ?? 42)] : undefined;

export const PHASER_CONFIG: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  ...(RND_SEED ? { seed: RND_SEED } : {}),
  width: GAME_CONFIG.WIDTH,
  height: GAME_CONFIG.HEIGHT,
  backgroundColor: MATRIX_COLORS.BACKGROUND,
  scene: [
    CtrlSBootScene,
    CtrlSMenuScene,
    CtrlSChapterHubScene,
    CtrlSNarrativeScene,
    CtrlSGameOverScene,
    CtrlSPuzzleScene,
    CtrlSInventoryScene,
  ],
  input: {
    keyboard: true,
  },
  render: {
    ...PHASER_RENDER_DEFAULTS,
    pixelArt: false,
    antialias: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
};
