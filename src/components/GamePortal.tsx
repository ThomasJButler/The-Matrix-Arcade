import React, { useRef, useCallback, useState, useEffect, useMemo, Suspense } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import { HelpCircle, LogOut, Pause, Play, SkipBack, SkipForward, Trophy, VolumeX } from 'lucide-react';
import { GAME_TITLES } from '../lib/asciiArt';
import { GameErrorBoundary } from './ui/GameErrorBoundary';
import { IpodBootOverlay } from './ui/IpodBootOverlay';
import type { GameEntry } from '../data/gameRegistry';
import {
  GAME_TRANSITION_BEGIN_EVENT,
  GAME_TRANSITION_READY_EVENT,
  PAUSE_REQUEST_EVENT,
  PAUSE_STATE_CHANGED_EVENT,
  type AchievementManager,
  type PauseStateChangedDetail,
} from '../lib/phaser/types';

interface GameWithRuntime extends GameEntry {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  component: React.ComponentType<any>;
  icon: React.ReactNode;
}

export interface GamePortalProps {
  games: GameWithRuntime[];
  selectedGame: number;
  isTransitioning: boolean;
  transitionDirection: 'left' | 'right';
  containerRef: React.RefObject<HTMLDivElement | null>;
  onPrev: () => void;
  onNext: () => void;
  onPlay: () => void;
  onExit: () => void;
  onShowInstructions: () => void;
  onShowHighScores: () => void;
  onJumpToGame: (index: number) => void;
  isPlayDisabled: boolean;
  isPlaying: boolean;
  isMuted: boolean;
  achievementManager: AchievementManager | null;
  playSFX?: (soundType: string) => void;
  onToggleMute?: () => void;
}

export function GamePortal({
  games,
  selectedGame,
  isTransitioning,
  transitionDirection,
  containerRef,
  onPrev,
  onNext,
  onPlay,
  onExit,
  onShowInstructions,
  onShowHighScores,
  onJumpToGame,
  isPlayDisabled,
  isPlaying,
  isMuted,
  achievementManager,
  playSFX,
  onToggleMute,
}: GamePortalProps) {
  const game: GameWithRuntime | undefined = games[selectedGame];
  const hasComponent = typeof game?.component !== 'undefined';
  const zoneRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [wheelRotation, setWheelRotation] = useState<'left' | 'right' | null>(null);
  const rotationTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const GameComponent = game?.component;
  const shouldReduceMotion = useReducedMotion();

  const layoutTransition = useMemo(
    () =>
      shouldReduceMotion
        ? { duration: 0 }
        : { type: 'spring' as const, stiffness: 220, damping: 26, mass: 0.9 },
    [shouldReduceMotion],
  );
  const surfaceTransition = useMemo(
    () =>
      shouldReduceMotion
        ? { duration: 0 }
        : { duration: 0.32, ease: [0.4, 0, 0.2, 1] as const },
    [shouldReduceMotion],
  );
  const slideTransition = useMemo(
    () =>
      shouldReduceMotion
        ? { duration: 0 }
        : { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] as const },
    [shouldReduceMotion],
  );
  const slideVariants = useMemo(
    () =>
      shouldReduceMotion
        ? {
            initial: { opacity: 0 },
            animate: { opacity: 1 },
            exit: { opacity: 0 },
          }
        : {
            initial: (dir: number) => ({ x: `${dir * 100}%`, opacity: 0 }),
            animate: { x: '0%', opacity: 1 },
            exit: (dir: number) => ({ x: `${-dir * 100}%`, opacity: 0 }),
          },
    [shouldReduceMotion],
  );
  const slideDirection = transitionDirection === 'right' ? 1 : -1;
  const infoEnter = useMemo(
    () =>
      shouldReduceMotion
        ? { initial: false as const, animate: { opacity: 1, y: 0 } }
        : {
            initial: { opacity: 0, y: 6 },
            animate: { opacity: 1, y: 0 },
          },
    [shouldReduceMotion],
  );

  const triggerRotation = useCallback((direction: 'left' | 'right') => {
    if (shouldReduceMotion) return;
    if (rotationTimer.current) clearTimeout(rotationTimer.current);
    setWheelRotation(null);
    requestAnimationFrame(() => {
      setWheelRotation(direction);
      rotationTimer.current = setTimeout(() => setWheelRotation(null), 320);
    });
  }, [shouldReduceMotion]);

  const triggerPressFlash = useCallback((index: number) => {
    if (shouldReduceMotion) return;
    if (pressTimer.current) clearTimeout(pressTimer.current);
    setPressedIndex(null);
    requestAnimationFrame(() => {
      setPressedIndex(index);
      pressTimer.current = setTimeout(() => setPressedIndex(null), 200);
    });
  }, [shouldReduceMotion]);

  useEffect(() => {
    return () => {
      if (rotationTimer.current) clearTimeout(rotationTimer.current);
      if (pressTimer.current) clearTimeout(pressTimer.current);
    };
  }, []);

  // R82.13: idle-prefetch all carousel preview images so arrow-keying to a
  // previously-unvisited game never shows a load flash. The 0.26s slide
  // transition can finish before a cold Cloudinary fetch returns, producing
  // a broken-image flicker on first visit. `new Image().src = url` warms
  // the same browser cache entry that `<img>` tags read from — no DOM churn.
  // `requestIdleCallback` yields to initial paint + the current preview's
  // own load; `setTimeout` fallback keeps parity on Safari < 16.4.
  useEffect(() => {
    const prefetch = () => {
      for (const g of games) {
        if (!g.preview) continue;
        const img = new Image();
        img.decoding = 'async';
        img.src = g.preview;
      }
    };
    type IdleAPI = {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (h: number) => void;
    };
    const idle = window as typeof window & IdleAPI;
    if (idle.requestIdleCallback) {
      const handle = idle.requestIdleCallback(prefetch, { timeout: 2500 });
      return () => idle.cancelIdleCallback?.(handle);
    }
    const handle = window.setTimeout(prefetch, 1500);
    return () => window.clearTimeout(handle);
  }, [games]);

  // R82.21: when play starts, scroll the iPod top into view so the wider
  // portal doesn't get clipped by the header. Only fires on the false→true
  // transition; exit lets the layout spring shrink back without scroll jank.
  const prevIsPlaying = useRef(isPlaying);
  useEffect(() => {
    if (!prevIsPlaying.current && isPlaying) {
      containerRef.current?.scrollIntoView({
        block: 'start',
        behavior: shouldReduceMotion ? 'auto' : 'smooth',
      });
    }
    prevIsPlaying.current = isPlaying;
  }, [isPlaying, shouldReduceMotion, containerRef]);

  // R83.G5 (upgraded in R83.G9): transition mask hides the 1-frame gap where
  // Phaser's Scale.FIT canvas attaches at native size before resizing to fill
  // the bezel — the intermediate frame otherwise shows the previous preview
  // image pinned to the bottom-left of the newly-grown ipod-screen.
  //
  // Lifecycle:
  // - MASK ON — synchronously in handlePlayPress (same React batch as the
  //   parent's setIsPlaying(true)), so the very first commit after the click
  //   already has the overlay rendered. Covers the full-bleed ipod-screen
  //   inner box via `inset: 0`.
  // - MASK OFF — whichever fires first: (a) GAME_TRANSITION_READY_EVENT,
  //   dispatched by PhaserGame.tsx one rAF after Phaser's `ready` event, or
  //   (b) a 500 ms safety timeout so a stalled / non-Phaser wrapper can't
  //   pin the mask open.
  // - Also primed via isPlaying→true as a belt-and-braces path for callers
  //   (tests, future entry points) that flip isPlaying without going through
  //   handlePlayPress. Reset on exit.
  const [isBooting, setIsBooting] = useState(false);
  useEffect(() => {
    if (!isPlaying) {
      setIsBooting(false);
      return;
    }
    setIsBooting(true);

    const safety = window.setTimeout(() => setIsBooting(false), 500);
    const onReady = () => {
      // One rAF after ready so the first Phaser frame has fully painted before
      // we reveal — pre-empts any last-millisecond canvas reflow.
      requestAnimationFrame(() => setIsBooting(false));
    };
    window.addEventListener(GAME_TRANSITION_READY_EVENT, onReady);
    return () => {
      window.clearTimeout(safety);
      window.removeEventListener(GAME_TRANSITION_READY_EVENT, onReady);
    };
  }, [isPlaying, selectedGame]);

  // R82.13: debounce screen-reader announcements of carousel navigation so
  // rapid arrow-keying / held jump-nav keys don't spam assistive tech with
  // every transient game the user skates past. `aria-live="polite"` alone
  // queues announcements but doesn't collapse them — some SR engines (NVDA,
  // VoiceOver) still read each change. Holding `announcedSelectedGame` 250ms
  // behind `selectedGame` means only the settled game is announced. Play/pause
  // transitions remain immediate below because they're user-committed events
  // the user expects to hear back confirming the action.
  const [announcedSelectedGame, setAnnouncedSelectedGame] = useState(selectedGame);
  useEffect(() => {
    const handle = setTimeout(() => setAnnouncedSelectedGame(selectedGame), 250);
    return () => clearTimeout(handle);
  }, [selectedGame]);
  const announcedGame = games[announcedSelectedGame] ?? game;

  // R86.G2: when `pendingSurfaceFocus.current === 'game'`, focus the Phaser
  // container as soon as it mounts into the DOM. PhaserGame is lazy-loaded via
  // Suspense, so on the first render after handlePlayPress the element isn't
  // there yet — a straight `querySelector` + focus would no-op. MutationObserver
  // watches the portal subtree for the `[data-phaser-game="true"]` element and
  // focuses it the moment Suspense resolves. Safety timeout disconnects the
  // observer after 2s so a stalled lazy chunk can't leave it dangling.
  useEffect(() => {
    if (!isPlaying) return;
    if (pendingSurfaceFocus.current !== 'game') return;
    const root = containerRef.current;
    if (!root) return;

    const tryFocus = (): boolean => {
      const el = root.querySelector<HTMLElement>('[data-phaser-game="true"]');
      if (el) {
        pendingSurfaceFocus.current = null;
        el.focus({ preventScroll: true });
        return true;
      }
      return false;
    };

    if (tryFocus()) return;

    const observer = new MutationObserver(() => {
      if (tryFocus()) observer.disconnect();
    });
    observer.observe(root, { childList: true, subtree: true });

    const safety = window.setTimeout(() => observer.disconnect(), 2000);

    return () => {
      observer.disconnect();
      window.clearTimeout(safety);
    };
  }, [isPlaying, selectedGame, containerRef]);

  // R82.13: paused-state indicator. BaseScene dispatches PAUSE_STATE_CHANGED
  // whenever the active scene's pause state actually changes (P key, dashbar
  // request, or future trigger). The dashbar centre button mirrors the truth.
  const [isPaused, setIsPaused] = useState(false);
  useEffect(() => {
    // Reset on play boundary so a stale paused indicator can't leak across a
    // game lifecycle (e.g. exit-while-paused → re-enter different game).
    setIsPaused(false);
    if (!isPlaying) return;
    const onPauseStateChanged = (e: Event) => {
      const detail = (e as CustomEvent<PauseStateChangedDetail>).detail;
      if (detail && typeof detail.isPaused === 'boolean') {
        setIsPaused(detail.isPaused);
      }
    };
    window.addEventListener(PAUSE_STATE_CHANGED_EVENT, onPauseStateChanged);
    return () => {
      window.removeEventListener(PAUSE_STATE_CHANGED_EVENT, onPauseStateChanged);
    };
  }, [isPlaying]);

  const playClick = useCallback(() => playSFX?.('scoreboardTab'), [playSFX]);
  const playConfirm = useCallback(() => playSFX?.('scoreboardConfirm'), [playSFX]);

  const wheelRef = useRef<HTMLDivElement | null>(null);
  const dashbarRef = useRef<HTMLDivElement | null>(null);
  // R86.G2: 'game' target routes keyboard-user focus onto the Phaser container
  // rather than the dashbar toolbar when transitioning into play. The dashbar's
  // onKeyDown rove eats ArrowLeft/Right/Enter/Space/Home/End with React's
  // stopPropagation — which in React 17+ also stops the native event before it
  // reaches Phaser's `window`-scoped keyboard plugin. Focusing the game
  // container instead keeps the dashbar Tab-reachable while letting arrow keys
  // reach the game without a click-to-activate interaction.
  const pendingSurfaceFocus = useRef<'wheel' | 'dashbar' | 'game' | null>(null);
  const touchStart = useRef<{ x: number; y: number; time: number } | null>(null);

  // Capture "focus should follow the surface swap" ONLY when the portal
  // surface currently owns focus — prevents stealing focus from modals
  // or unrelated UI that may have triggered an exit indirectly.
  const captureSurfaceFocusIntent = useCallback((target: 'wheel' | 'dashbar' | 'game') => {
    const active = document.activeElement;
    if (containerRef.current && active instanceof Node && containerRef.current.contains(active)) {
      pendingSurfaceFocus.current = target;
    }
  }, [containerRef]);

  // Ref callbacks fire when AnimatePresence mounts the new surface — the
  // earliest deterministic moment we can transfer focus. A useEffect keyed
  // on isPlaying fires too early under `mode="wait"` (exit anim still running).
  const wheelRefCallback = useCallback((el: HTMLDivElement | null) => {
    wheelRef.current = el;
    if (el && pendingSurfaceFocus.current === 'wheel') {
      pendingSurfaceFocus.current = null;
      el.focus();
    }
  }, []);

  const dashbarRefCallback = useCallback((el: HTMLDivElement | null) => {
    dashbarRef.current = el;
    if (el && pendingSurfaceFocus.current === 'dashbar') {
      pendingSurfaceFocus.current = null;
      el.focus();
    }
  }, []);

  useEffect(() => {
    const el = wheelRef.current;
    if (!el) return;

    const SWIPE_THRESHOLD = 40;
    const SWIPE_MAX_TIME = 500;

    const onTouchStart = (e: TouchEvent) => {
      const touch = e.touches[0];
      touchStart.current = { x: touch.clientX, y: touch.clientY, time: Date.now() };
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current || isPlaying) return;
      const touch = e.changedTouches[0];
      const dx = touch.clientX - touchStart.current.x;
      const dy = touch.clientY - touchStart.current.y;
      const elapsed = Date.now() - touchStart.current.time;
      touchStart.current = null;

      if (elapsed > SWIPE_MAX_TIME || Math.abs(dx) < SWIPE_THRESHOLD) return;
      if (Math.abs(dy) > Math.abs(dx)) return;

      e.preventDefault();
      if (dx < 0) {
        playClick();
        triggerRotation('right');
        onNext();
      } else {
        playClick();
        triggerRotation('left');
        onPrev();
      }
    };

    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchend', onTouchEnd, { passive: false });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchend', onTouchEnd);
    };
  }, [isPlaying, onNext, onPrev, playClick, triggerRotation]);

  const handlePlayPress = useCallback(() => {
    if (isPlaying) {
      captureSurfaceFocusIntent('wheel');
      playClick();
      onExit();
    } else if (!isPlayDisabled && hasComponent) {
      // R83.G9: start the transition mask synchronously, in the same React
      // batch as the parent's setIsPlaying(true), so the first paint after
      // the click already has the overlay covering the bezel. Without this,
      // the useEffect-driven toggle fires a frame late and Phaser's native-
      // size canvas flashes in the bottom-left of the grown bezel.
      setIsBooting(true);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(GAME_TRANSITION_BEGIN_EVENT));
      }
      // R86.G2: target the Phaser container, not the dashbar toolbar. Tom's
      // playtest on Frogger + Neo Jump found that auto-focusing the dashbar
      // forced a click-to-activate before arrow keys reached the game — the
      // dashbar rove stopPropagation on LEFT/RIGHT kills them before they
      // hit `window`. The deferred useEffect below lands focus on the game
      // container once React mounts it (PhaserGame is lazy-loaded via
      // Suspense, so it isn't in the DOM yet at this point).
      captureSurfaceFocusIntent('game');
      playConfirm();
      onPlay();
    }
  }, [isPlaying, onExit, isPlayDisabled, hasComponent, onPlay, playClick, playConfirm, captureSurfaceFocusIntent]);

  const handleScoresPress = useCallback(() => {
    playClick();
    onShowHighScores();
  }, [onShowHighScores, playClick]);

  // Dashbar PAUSE dispatches a window-level request; BaseScene honours it with
  // the same `allowPause` gating as the in-game P key, so game state is
  // preserved (distinct from EXIT, which tears the game down via onExit).
  const handlePauseToggle = useCallback(() => {
    if (!isPlaying) return;
    playClick();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PAUSE_REQUEST_EVENT));
    }
  }, [isPlaying, playClick]);

  // Dashbar mute pill becomes click-to-unmute so audio is recoverable
  // without exiting the game. Muting still lives on the V key + header Settings
  // to avoid cluttering the dashbar when unmuted.
  const handleMuteToggle = useCallback(() => {
    if (!onToggleMute) return;
    playClick();
    onToggleMute();
  }, [onToggleMute, playClick]);

  // R82.13 post-playtest 2026-04-18: controls reference is now a modal, not a
  // sidebar. Opening the modal PAUSES the game (integrates with existing pause
  // logic) so the user can read without game state advancing. Resuming is
  // explicit — dashbar play/P key — matching the "paused-to-read" pattern from
  // games like Dark Souls. Browse-mode instructions are still opened via the
  // clickwheel MENU button (unchanged).
  const handleInstructionsPress = useCallback(() => {
    playClick();
    // If playing + not yet paused, pause first so game state freezes while the
    // modal is open. Dispatches same event as the dashbar pause button.
    if (isPlaying && !isPaused && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent(PAUSE_REQUEST_EVENT));
    }
    onShowInstructions();
  }, [isPlaying, isPaused, onShowInstructions, playClick]);

  const handleWheelKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (isPlaying) {
      if (e.key === 'Escape') {
        e.preventDefault();
        captureSurfaceFocusIntent('wheel');
        onExit();
        return;
      }

      // R82.13 post-playtest 2026-04-18: `i` opens the instructions modal
      // (and pauses the game via handleInstructionsPress). Matches the "I"
      // hint text in the wheel footer; also accessible via the dashbar
      // HelpCircle button for pointer users.
      if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        e.stopPropagation();
        handleInstructionsPress();
        return;
      }

      // R82.13 dashbar roving-tabindex: ArrowLeft/Right walk focus between the
      // visually-enabled buttons (EXIT, PAUSE-centre, optional MUTE). SCORES is
      // disabled during play so it's skipped. Home/End jump the extremes.
      // Enter/Space activates the currently-focused slot. The rove list is
      // built fresh each press so a mute-pill appearance/disappearance slots
      // in/out naturally.
      const enabledSlots: number[] = [0, 4];
      if (isMuted && onToggleMute) enabledSlots.push(5);

      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter', ' '].includes(e.key)) {
        return;
      }

      const currentEl = document.activeElement;
      const currentSlot = enabledSlots.find((idx) => zoneRefs.current[idx] === currentEl);
      const currentPos = currentSlot === undefined ? -1 : enabledSlots.indexOf(currentSlot);

      if (e.key === 'Enter' || e.key === ' ') {
        // Activate a currently-focused slot — only fires if focus has landed on
        // a dashbar button (not the toolbar itself), so the bare-toolbar case
        // doesn't accidentally exit the game on Enter.
        if (currentSlot === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        triggerPressFlash(currentSlot);
        if (currentSlot === 0) {
          captureSurfaceFocusIntent('wheel');
          playClick();
          onExit();
        } else if (currentSlot === 4) {
          handlePauseToggle();
        } else if (currentSlot === 5) {
          handleMuteToggle();
        }
        return;
      }

      e.preventDefault();
      e.stopPropagation();
      let nextPos = currentPos;
      if (e.key === 'ArrowLeft') {
        nextPos = currentPos <= 0 ? enabledSlots.length - 1 : currentPos - 1;
      } else if (e.key === 'ArrowRight') {
        nextPos = currentPos === -1 ? 0 : (currentPos + 1) % enabledSlots.length;
      } else if (e.key === 'Home') {
        nextPos = 0;
      } else if (e.key === 'End') {
        nextPos = enabledSlots.length - 1;
      }
      const nextSlot = enabledSlots[nextPos];
      zoneRefs.current[nextSlot]?.focus();
      triggerPressFlash(nextSlot);
      return;
    }

    const actionMap: Record<string, { index: number; action: () => void }> = {
      ArrowUp:    { index: 0, action: () => { playClick(); onShowInstructions(); } },
      ArrowRight: { index: 1, action: () => { playClick(); triggerRotation('right'); onNext(); } },
      ArrowDown:  { index: 2, action: handleScoresPress },
      ArrowLeft:  { index: 3, action: () => { playClick(); triggerRotation('left'); onPrev(); } },
      Enter:      { index: 4, action: handlePlayPress },
      ' ':        { index: 4, action: handlePlayPress },
    };

    const mapping = actionMap[e.key];
    if (mapping) {
      e.preventDefault();
      e.stopPropagation();
      zoneRefs.current[mapping.index]?.focus();
      triggerPressFlash(mapping.index);
      mapping.action();
      return;
    }

    // Jump-navigation (Home/End/1-9) mirrors the arrow-key tactile feedback:
    // the wheel physically rotates in the direction of travel so a jump from
    // game 2 → game 7 spins clockwise (right), matching the muscle-memory
    // users build from ArrowRight → next. A same-slot jump (e.g. pressing
    // `3` when already on index 2) skips the rotation to avoid a phantom
    // spin on a no-op.
    const jumpTo = (idx: number) => {
      e.preventDefault();
      playClick();
      if (idx > selectedGame) triggerRotation('right');
      else if (idx < selectedGame) triggerRotation('left');
      onJumpToGame(idx);
    };

    if (e.key === 'Home') {
      jumpTo(0);
    } else if (e.key === 'End') {
      jumpTo(games.length - 1);
    } else if (e.key >= '1' && e.key <= '9') {
      const idx = parseInt(e.key, 10) - 1;
      if (idx < games.length) jumpTo(idx);
    }
  }, [onShowInstructions, onNext, onPrev, handlePlayPress, handleScoresPress, handleInstructionsPress, isPlaying, onExit, triggerRotation, triggerPressFlash, playClick, onJumpToGame, games.length, selectedGame, captureSurfaceFocusIntent, isMuted, onToggleMute, handlePauseToggle, handleMuteToggle]);

  if (!game) {
    return (
      <motion.div
        layout
        transition={layoutTransition}
        className="relative w-full mx-auto flex flex-col justify-center h-full game-portal-container px-4 max-w-xl"
        data-testid="game-portal-empty"
      >
        <div className="sr-only" role="alert">
          No games are available to play. The arcade may be loading or unavailable.
        </div>
        <div className="digital-container game-portal-wrapper">
          <div className="ipod-body w-full mx-auto">
            <div className="ipod-screen skin-panel-screen">
              <div className="relative overflow-hidden aspect-[16/9] ipod-empty-screen">
                <div className="ipod-empty-glyph" aria-hidden="true">◉</div>
                <div className="ipod-empty-title">NO SIGNAL</div>
                <p className="ipod-empty-sub">
                  The arcade has no games loaded. Try reloading the page.
                </p>
              </div>
            </div>
            <div className="ipod-clickwheel-region mt-2 lg:mt-3">
              <div className="text-center mb-2 lg:mb-3">
                <p className="text-green-400/60 font-mono text-xs lg:text-sm px-2">
                  Waiting for the Matrix to reconnect…
                </p>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className={`relative w-full mx-auto flex flex-col justify-center h-full game-portal-container game-portal-container--animated px-4 ${isPlaying ? 'max-w-[min(95vw,1600px)]' : 'max-w-xl'}`}
    >
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {isPlaying
          ? isPaused
            ? `${game.title} paused`
            : `Now playing ${game.title}`
          : `${announcedGame.title} — game ${announcedSelectedGame + 1} of ${games.length}`}
      </div>
      <div
        ref={containerRef}
        className={`
          digital-container game-portal-wrapper
          ${isTransitioning ? `transition-${transitionDirection}` : ''}
        `}
      >
        {/* iPod Classic Device Body — during play, body shrinks to fit the
            16:9 screen so a 16:9 game (VortexPong, etc.) fills the bezel with
            zero pillarbox; the `w-full` static-mode fill is dropped in favour
            of `width: fit-content` declared in `.ipod-body--playing`. */}
        <div className={`ipod-body mx-auto ${isPlaying ? 'ipod-body--playing' : 'w-full'}`}>
          {/* Screen Bezel */}
          <div className="ipod-screen skin-panel-screen">
            {/* Game Display */}
            <div className={`relative overflow-hidden ${isPlaying ? 'ipod-screen--playing' : 'aspect-[16/9]'}`}>
              {isPlaying && GameComponent ? (
                <>
                  <GameErrorBoundary gameName={game.title} onReset={onExit}>
                    <Suspense fallback={
                      <div className="ipod-loading-screen">
                        <div className="ipod-loading-scanline" />
                        <div className="ipod-loading-title">{game.title}</div>
                        <div className="ipod-loading-chars">
                          {'LOADING'.split('').map((ch, i) => (
                            <span key={i} className="ipod-loading-char">{ch}</span>
                          ))}
                        </div>
                        <div className="ipod-loading-status">INITIALISING MATRIX</div>
                      </div>
                    }>
                      <GameComponent
                        achievementManager={achievementManager}
                        isMuted={isMuted}
                        autoStart={false}
                        onExit={onExit}
                      />
                    </Suspense>
                  </GameErrorBoundary>
                  {/* R83.G5 (R83.G10 upgrade): Matrix-terminal launcher hides
                      Phaser's Scale.FIT mount flicker AND plays the 450 ms
                      procedural boot sequence (phosphor warm-up → glyph sweep
                      → scanline wipe). Lifts on GAME_TRANSITION_READY_EVENT or
                      the 500 ms safety timeout — see `isBooting` effect. */}
                  {isBooting && <IpodBootOverlay title={game.title} />}
                  {/* Screen-level pause scrim — mirrors the amber `.dashbar-centre.is-paused`
                      hue so eyes-on-screen players see the same affordance. Pointer-events
                      disabled so the underlying game canvas keeps its native cursor and
                      input wiring during pause; resume routes through the dashbar centre
                      button or the P key (BaseScene), unchanged. */}
                  {isPaused && (
                    <div
                      className="ipod-pause-overlay"
                      data-testid="ipod-pause-overlay"
                      aria-hidden="true"
                    >
                      <div className="ipod-pause-scrim" />
                      <div className="ipod-pause-card skin-panel-modal">
                        <div className="ipod-pause-text">PAUSED</div>
                        <div className="ipod-pause-hint">PRESS P OR ❚❚ TO RESUME</div>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <AnimatePresence custom={slideDirection} initial={false}>
                  <motion.div
                    key={selectedGame}
                    custom={slideDirection}
                    variants={slideVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={slideTransition}
                    className="absolute inset-0"
                  >
                    <img
                      src={game.preview}
                      alt={game.title}
                      className="w-full h-full object-cover"
                    />
                    {/* Title overlay rides with the slide */}
                    <div className="absolute top-0 left-0 right-0 ipod-title-overlay pointer-events-none">
                      <pre
                        className="ipod-title-glyph text-green-500 font-mono text-[6px] lg:text-[8px] xl:text-[9px] leading-none text-center select-none overflow-hidden mx-auto py-1 lg:py-1.5"
                        aria-hidden="true"
                      >
                        {GAME_TITLES[game.id] || game.title}
                      </pre>
                    </div>
                  </motion.div>
                </AnimatePresence>
              )}

            </div>
          </div>

          {/* Clickwheel region */}
          <div className="ipod-clickwheel-region">
            {/* Game info — hidden during play. Keyed on selectedGame so the
                block re-mounts with its enter animation each game switch,
                settling in sync with the sibling preview-image slide. */}
            {!isPlaying && (
              <div className="ipod-info">
                <div className="ipod-plate skin-plate">
                  <h2 className="ipod-plate__title">{game.title}</h2>
                  <span className="ipod-plate__count">
                    {String(selectedGame + 1).padStart(2, '0')} / {String(games.length).padStart(2, '0')}
                  </span>
                </div>
                <motion.p
                  key={selectedGame}
                  className="ipod-info__text"
                  initial={infoEnter.initial}
                  animate={infoEnter.animate}
                  transition={slideTransition}
                >
                  {game.category && <span className="ipod-info__category">{game.category}</span>}
                  {game.description}
                </motion.p>
              </div>
            )}

            {/* Control surface: clickwheel (static) ↔ dashbar (in-play) */}
            <AnimatePresence mode="wait" initial={false}>
              {isPlaying ? (
                <motion.div
                  key="dashbar"
                  ref={dashbarRefCallback}
                  className="ipod-dashbar skin-strip"
                  role="toolbar"
                  aria-label="In-game controls"
                  aria-describedby="ipod-dashbar-instructions"
                  tabIndex={0}
                  onKeyDown={handleWheelKeyDown}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.96 }}
                  transition={surfaceTransition}
                >
                  <span id="ipod-dashbar-instructions" className="sr-only">
                    Left and right arrow keys move focus between controls. Home jumps to Exit,
                    End jumps to the last control. Enter or Space activates the focused control.
                    Escape exits the running game.
                  </span>
                  <div className="dashbar-section dashbar-section--left">
                    <button
                      ref={(el) => { zoneRefs.current[0] = el; }}
                      type="button"
                      className={`dashbar-btn skin-button-secondary${pressedIndex === 0 ? ' is-pressed' : ''}`}
                      onClick={() => { captureSurfaceFocusIntent('wheel'); playClick(); onExit(); }}
                      tabIndex={-1}
                      aria-label="Exit game"
                      aria-keyshortcuts="Escape"
                    >
                      <LogOut className="dashbar-icon" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className="dashbar-btn skin-button-secondary"
                      onClick={handleInstructionsPress}
                      tabIndex={-1}
                      aria-label="Show game instructions (pauses game)"
                      aria-keyshortcuts="i"
                    >
                      <HelpCircle className="dashbar-icon" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="dashbar-section dashbar-section--centre">
                    <button
                      ref={(el) => { zoneRefs.current[4] = el; }}
                      className={`dashbar-btn skin-button-primary dashbar-centre${isPaused ? ' is-paused' : ''}${pressedIndex === 4 ? ' is-pressed' : ''}`}
                      onClick={handlePauseToggle}
                      tabIndex={-1}
                      aria-label={isPaused ? 'Resume game' : 'Pause game'}
                      aria-pressed={isPaused}
                      aria-keyshortcuts="P"
                    >
                      {isPaused ? (
                        <Play className="dashbar-icon dashbar-icon--centre" aria-hidden="true" />
                      ) : (
                        <Pause className="dashbar-icon dashbar-icon--centre" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  <div className="dashbar-section dashbar-section--right">
                    <button
                      ref={(el) => { zoneRefs.current[2] = el; }}
                      type="button"
                      className="dashbar-btn skin-button-secondary"
                      tabIndex={-1}
                      aria-label="View high scores"
                      onClick={handleScoresPress}
                    >
                      <Trophy className="dashbar-icon" aria-hidden="true" />
                    </button>
                    {isMuted && (
                      <button
                        ref={(el) => { zoneRefs.current[5] = el; }}
                        type="button"
                        className={`dashbar-mute-btn${pressedIndex === 5 ? ' is-pressed' : ''}`}
                        onClick={handleMuteToggle}
                        disabled={!onToggleMute}
                        tabIndex={-1}
                        aria-label="Unmute audio"
                        aria-pressed="true"
                        title="Click to unmute"
                      >
                        <VolumeX className="w-3 h-3" aria-hidden="true" />
                        <span>MUTED</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="wheel"
                  ref={wheelRefCallback}
                  className={`ipod-clickwheel${wheelRotation ? ` rotating-${wheelRotation}` : ''}`}
                  role="toolbar"
                  aria-label="Game navigation wheel — swipe left or right to navigate"
                  aria-roledescription="iPod classic click wheel"
                  aria-describedby="ipod-wheel-instructions"
                  tabIndex={0}
                  onKeyDown={handleWheelKeyDown}
                  initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.94 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
                  transition={surfaceTransition}
                >
                  <button
                    ref={(el) => { zoneRefs.current[0] = el; }}
                    className={`clickwheel-zone clickwheel-top${pressedIndex === 0 ? ' is-pressed' : ''}`}
                    onClick={() => { playClick(); onShowInstructions(); }}
                    tabIndex={-1}
                    aria-label="How to play"
                    aria-keyshortcuts="ArrowUp"
                  >
                    <span>MENU</span>
                  </button>

                  <button
                    ref={(el) => { zoneRefs.current[3] = el; }}
                    className={`clickwheel-zone clickwheel-left${pressedIndex === 3 ? ' is-pressed' : ''}`}
                    onClick={() => { playClick(); triggerRotation('left'); onPrev(); }}
                    data-testid="carousel-prev"
                    tabIndex={-1}
                    aria-label="Previous game"
                    aria-keyshortcuts="ArrowLeft"
                  >
                    <span>
                      <SkipBack className="clickwheel-icon" aria-hidden="true" />
                    </span>
                  </button>

                  <button
                    ref={(el) => { zoneRefs.current[1] = el; }}
                    className={`clickwheel-zone clickwheel-right${pressedIndex === 1 ? ' is-pressed' : ''}`}
                    onClick={() => { playClick(); triggerRotation('right'); onNext(); }}
                    data-testid="carousel-next"
                    tabIndex={-1}
                    aria-label="Next game"
                    aria-keyshortcuts="ArrowRight"
                  >
                    <span>
                      <SkipForward className="clickwheel-icon" aria-hidden="true" />
                    </span>
                  </button>

                  <button
                    ref={(el) => { zoneRefs.current[2] = el; }}
                    className={`clickwheel-zone clickwheel-bottom${pressedIndex === 2 ? ' is-pressed' : ''}`}
                    onClick={handleScoresPress}
                    tabIndex={-1}
                    aria-label="View high scores"
                    aria-keyshortcuts="ArrowDown"
                  >
                    <span>
                      <Trophy className="clickwheel-icon" aria-hidden="true" />
                    </span>
                  </button>

                  <button
                    ref={(el) => { zoneRefs.current[4] = el; }}
                    className={`clickwheel-centre${pressedIndex === 4 ? ' is-pressed' : ''}`}
                    onClick={handlePlayPress}
                    disabled={isPlayDisabled || !hasComponent}
                    tabIndex={-1}
                    aria-label="Play game"
                    aria-keyshortcuts="Enter Space"
                  >
                    ▶
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Keyboard hints — hidden during play */}
            {!isPlaying && (
              <>
                <span id="ipod-wheel-instructions" className="sr-only">
                  Arrow keys navigate: left and right switch games, up opens how to play, down opens high scores.
                  Enter or Space starts the selected game. Escape exits a running game.
                  Number keys 1 through {Math.min(9, games.length)} jump to that game.
                  Home returns to the first game, End jumps to the last.
                </span>
                <ul className="ipod-keys" aria-hidden="true">
                  <li><kbd>&larr;</kbd><kbd>&rarr;</kbd>GAMES</li>
                  <li><kbd>&uarr;</kbd>MENU</li>
                  <li><kbd>&darr;</kbd>SCORES</li>
                  <li><kbd>ENTER</kbd>PLAY</li>
                  <li><kbd>1-{Math.min(9, games.length)}</kbd>JUMP</li>
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
