import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { createRef } from 'react';
import { GamePortal } from './GamePortal';
import {
  GAME_TRANSITION_READY_EVENT,
  PAUSE_REQUEST_EVENT,
  PAUSE_STATE_CHANGED_EVENT,
  type PauseStateChangedDetail,
} from '../lib/phaser/types';

function makeProps(overrides: Partial<React.ComponentProps<typeof GamePortal>> = {}) {
  return {
    games: [],
    selectedGame: 0,
    isTransitioning: false,
    transitionDirection: 'right' as const,
    containerRef: createRef<HTMLDivElement>(),
    onPrev: vi.fn(),
    onNext: vi.fn(),
    onPlay: vi.fn(),
    onExit: vi.fn(),
    onShowInstructions: vi.fn(),
    onShowHighScores: vi.fn(),
    onJumpToGame: vi.fn(),
    isPlayDisabled: false,
    isPlaying: false,
    isMuted: false,
    achievementManager: null,
    ...overrides,
  };
}

describe('GamePortal empty / edge-state rendering', () => {
  it('renders the NO SIGNAL fallback when the games list is empty', () => {
    render(<GamePortal {...makeProps()} />);

    expect(screen.getByTestId('game-portal-empty')).toBeInTheDocument();
    expect(screen.getByText('NO SIGNAL')).toBeInTheDocument();
    expect(
      screen.getByText(/arcade has no games loaded/i),
    ).toBeInTheDocument();
  });

  it('announces the empty state to assistive tech via role="alert"', () => {
    render(<GamePortal {...makeProps()} />);

    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent(/no games are available/i);
  });

  it('does not render interactive clickwheel / dashbar controls in empty state', () => {
    render(<GamePortal {...makeProps()} />);

    expect(screen.queryByRole('toolbar')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /play game/i })).not.toBeInTheDocument();
  });

  it('renders the NO SIGNAL fallback when selectedGame is out of range', () => {
    const games = [
      {
        id: 'snake-classic',
        title: 'Snake Classic',
        description: 'test',
        preview: 'preview.png',
        category: 'Arcade' as const,
        inspiration: '',
        inspirationNote: '',
        controls: '',
        component: () => null,
        icon: null,
      },
    ];

    render(<GamePortal {...makeProps({ games, selectedGame: 5 })} />);

    expect(screen.getByTestId('game-portal-empty')).toBeInTheDocument();
    expect(screen.getByText('NO SIGNAL')).toBeInTheDocument();
  });
});

describe('GamePortal dashbar EXIT vs PAUSE', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  it('dashbar EXIT button calls onExit without dispatching a pause request', () => {
    const onExit = vi.fn();
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    render(
      <GamePortal
        {...makeProps({ games: makeGames(), isPlaying: true, onExit })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Exit game' }));

    expect(onExit).toHaveBeenCalledTimes(1);
    const pauseDispatches = dispatchSpy.mock.calls.filter(
      ([event]) => event instanceof Event && event.type === PAUSE_REQUEST_EVENT,
    );
    expect(pauseDispatches).toHaveLength(0);

    dispatchSpy.mockRestore();
  });

  it('dashbar PAUSE button dispatches pause request without calling onExit', () => {
    const onExit = vi.fn();
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');

    render(
      <GamePortal
        {...makeProps({ games: makeGames(), isPlaying: true, onExit })}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Pause game' }));

    expect(onExit).not.toHaveBeenCalled();
    const pauseDispatches = dispatchSpy.mock.calls.filter(
      ([event]) => event instanceof Event && event.type === PAUSE_REQUEST_EVENT,
    );
    expect(pauseDispatches).toHaveLength(1);

    dispatchSpy.mockRestore();
  });
});

describe('GamePortal paused-state indicator', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  const dispatchPauseState = (isPaused: boolean) => {
    const detail: PauseStateChangedDetail = { isPaused };
    act(() => {
      window.dispatchEvent(new CustomEvent(PAUSE_STATE_CHANGED_EVENT, { detail }));
    });
  };

  it('centre dashbar button defaults to "Pause game" while playing', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    expect(screen.getByRole('button', { name: 'Pause game' })).toBeInTheDocument();
  });

  it('swaps to "Resume game" when a PAUSE_STATE_CHANGED event reports paused', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    dispatchPauseState(true);
    const resumeBtn = screen.getByRole('button', { name: 'Resume game' });
    expect(resumeBtn).toBeInTheDocument();
    expect(resumeBtn).toHaveAttribute('aria-pressed', 'true');
    expect(resumeBtn.className).toMatch(/is-paused/);
  });

  it('swaps back to "Pause game" when the scene resumes', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    dispatchPauseState(true);
    expect(screen.getByRole('button', { name: 'Resume game' })).toBeInTheDocument();
    dispatchPauseState(false);
    expect(screen.getByRole('button', { name: 'Pause game' })).toBeInTheDocument();
  });

  it('ignores PAUSE_STATE_CHANGED events while not playing (no dashbar mounted)', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: false })} />);
    dispatchPauseState(true);
    // Dashbar not rendered → neither label exists; the listener is also detached
    // so internal state stays clean for the next play boundary.
    expect(screen.queryByRole('button', { name: 'Pause game' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resume game' })).not.toBeInTheDocument();
  });

  // R82.13 — screen-level pause overlay. Dashbar amber alone wasn't enough for
  // eyes-on-canvas players; these tests lock in that the overlay mounts only
  // while `isPlaying && isPaused`, and disappears the moment either flips.
  it('renders the screen pause overlay when paused while playing', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    expect(screen.queryByTestId('ipod-pause-overlay')).not.toBeInTheDocument();
    dispatchPauseState(true);
    const overlay = screen.getByTestId('ipod-pause-overlay');
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveTextContent('PAUSED');
    expect(overlay).toHaveTextContent(/PRESS P/);
    // Inert by design — pointer-events: none keeps the canvas hit-testable.
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
  });

  it('removes the screen pause overlay when the scene resumes', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    dispatchPauseState(true);
    expect(screen.getByTestId('ipod-pause-overlay')).toBeInTheDocument();
    dispatchPauseState(false);
    expect(screen.queryByTestId('ipod-pause-overlay')).not.toBeInTheDocument();
  });

  it('never renders the screen pause overlay outside of play mode', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: false })} />);
    dispatchPauseState(true);
    expect(screen.queryByTestId('ipod-pause-overlay')).not.toBeInTheDocument();
  });
});

// R83.G5 (upgraded by R83.G9) — transition mask hides the 1-frame canvas-
// native-size flash during Phaser's Scale.FIT mount. Lock in:
//   1. the overlay mounts on play-boundary (synchronous path + useEffect
//      fallback),
//   2. it unmounts when GAME_TRANSITION_READY_EVENT fires (event-based lift
//      driven by PhaserGame.tsx's Phaser `ready` hook),
//   3. a 3 s last resort still clears the mask if the ready event
//      never arrives (stalled wrapper, non-Phaser future game),
//   4. it never leaks outside play mode.
describe('GamePortal CRT boot-cover (R83.G5 / R83.G9)', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('mounts the boot overlay immediately when isPlaying goes true', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    const overlay = screen.getByTestId('ipod-boot-overlay');
    expect(overlay).toBeInTheDocument();
    expect(overlay).toHaveTextContent('Snake Classic');
    expect(overlay).toHaveTextContent(/INITIALISING MATRIX/);
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps the boot overlay up at 500 ms while the game has not said it is ready', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.getByTestId('ipod-boot-overlay')).toBeInTheDocument();
  });

  it('removes the boot overlay at the 3 s last resort when the game never says it is ready', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    act(() => {
      vi.advanceTimersByTime(3000);
    });
    expect(screen.queryByTestId('ipod-boot-overlay')).not.toBeInTheDocument();
  });

  it('fades the boot overlay once GAME_TRANSITION_READY_EVENT fires, then removes it', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    const cover = screen.getByTestId('ipod-boot-overlay').parentElement!;
    expect(cover).not.toHaveAttribute('data-lifting');
    act(() => {
      window.dispatchEvent(new CustomEvent(GAME_TRANSITION_READY_EVENT));
    });
    expect(cover).toHaveAttribute('data-lifting');
    fireEvent.transitionEnd(cover);
    expect(screen.queryByTestId('ipod-boot-overlay')).not.toBeInTheDocument();
  });

  it('never renders the boot overlay outside of play mode', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: false })} />);
    expect(screen.queryByTestId('ipod-boot-overlay')).not.toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(screen.queryByTestId('ipod-boot-overlay')).not.toBeInTheDocument();
  });
});

describe('GamePortal dashbar mute toggle', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  it('renders no mute control while unmuted (preserves resting dashbar visuals)', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true, isMuted: false })} />);
    expect(screen.queryByRole('button', { name: /unmute audio/i })).not.toBeInTheDocument();
  });

  it('renders a click-to-unmute button when muted and fires onToggleMute', () => {
    const onToggleMute = vi.fn();
    render(
      <GamePortal
        {...makeProps({ games: makeGames(), isPlaying: true, isMuted: true, onToggleMute })}
      />,
    );

    const unmuteBtn = screen.getByRole('button', { name: /unmute audio/i });
    expect(unmuteBtn).toHaveAttribute('aria-pressed', 'true');
    expect(unmuteBtn).not.toBeDisabled();

    fireEvent.click(unmuteBtn);
    expect(onToggleMute).toHaveBeenCalledTimes(1);
  });

  it('disables the mute pill when no onToggleMute handler is provided', () => {
    render(
      <GamePortal {...makeProps({ games: makeGames(), isPlaying: true, isMuted: true })} />,
    );
    const unmuteBtn = screen.getByRole('button', { name: /unmute audio/i });
    expect(unmuteBtn).toBeDisabled();
  });
});

describe('GamePortal dashbar keyboard navigation', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  it('ArrowRight rotates focus from EXIT to PAUSE within the dashbar', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const exitBtn = screen.getByRole('button', { name: 'Exit game' });
    const pauseBtn = screen.getByRole('button', { name: 'Pause game' });

    exitBtn.focus();
    expect(document.activeElement).toBe(exitBtn);

    fireEvent.keyDown(toolbar, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(pauseBtn);
  });

  it('ArrowLeft wraps from EXIT to the last enabled button (PAUSE when not muted)', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const exitBtn = screen.getByRole('button', { name: 'Exit game' });
    const pauseBtn = screen.getByRole('button', { name: 'Pause game' });

    exitBtn.focus();
    fireEvent.keyDown(toolbar, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(pauseBtn);
  });

  it('includes MUTE in the rove when muted with an onToggleMute handler', () => {
    render(
      <GamePortal
        {...makeProps({
          games: makeGames(),
          isPlaying: true,
          isMuted: true,
          onToggleMute: vi.fn(),
        })}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const pauseBtn = screen.getByRole('button', { name: 'Pause game' });
    const muteBtn = screen.getByRole('button', { name: /unmute audio/i });

    pauseBtn.focus();
    fireEvent.keyDown(toolbar, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(muteBtn);
  });

  it('Home focuses EXIT, End focuses the last enabled button', () => {
    render(
      <GamePortal
        {...makeProps({
          games: makeGames(),
          isPlaying: true,
          isMuted: true,
          onToggleMute: vi.fn(),
        })}
      />,
    );

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const exitBtn = screen.getByRole('button', { name: 'Exit game' });
    const muteBtn = screen.getByRole('button', { name: /unmute audio/i });

    fireEvent.keyDown(toolbar, { key: 'End' });
    expect(document.activeElement).toBe(muteBtn);

    fireEvent.keyDown(toolbar, { key: 'Home' });
    expect(document.activeElement).toBe(exitBtn);
  });

  it('Enter on the focused EXIT button calls onExit', () => {
    const onExit = vi.fn();
    render(
      <GamePortal {...makeProps({ games: makeGames(), isPlaying: true, onExit })} />,
    );

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const exitBtn = screen.getByRole('button', { name: 'Exit game' });

    exitBtn.focus();
    fireEvent.keyDown(toolbar, { key: 'Enter' });
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  it('Space on the focused PAUSE button dispatches a PAUSE_REQUEST_EVENT', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    const pauseBtn = screen.getByRole('button', { name: 'Pause game' });

    pauseBtn.focus();
    fireEvent.keyDown(toolbar, { key: ' ' });

    const pauseDispatches = dispatchSpy.mock.calls.filter(
      ([event]) => event instanceof Event && event.type === PAUSE_REQUEST_EVENT,
    );
    expect(pauseDispatches).toHaveLength(1);
    dispatchSpy.mockRestore();
  });

  it('Enter with no focused dashbar slot does not activate anything', () => {
    const onExit = vi.fn();
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    render(
      <GamePortal {...makeProps({ games: makeGames(), isPlaying: true, onExit })} />,
    );

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    // Toolbar itself has focus, not a button slot
    toolbar.focus();
    fireEvent.keyDown(toolbar, { key: 'Enter' });

    expect(onExit).not.toHaveBeenCalled();
    const pauseDispatches = dispatchSpy.mock.calls.filter(
      ([event]) => event instanceof Event && event.type === PAUSE_REQUEST_EVENT,
    );
    expect(pauseDispatches).toHaveLength(0);
    dispatchSpy.mockRestore();
  });

  it('exposes sr-only keyboard hints to screen readers via aria-describedby', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    expect(toolbar).toHaveAttribute('aria-describedby', 'ipod-dashbar-instructions');

    const hints = document.getElementById('ipod-dashbar-instructions');
    expect(hints).not.toBeNull();
    expect(hints).toHaveClass('sr-only');
    expect(hints?.textContent ?? '').toMatch(/arrow keys/i);
    expect(hints?.textContent ?? '').toMatch(/home/i);
    expect(hints?.textContent ?? '').toMatch(/end/i);
    expect(hints?.textContent ?? '').toMatch(/enter or space/i);
    expect(hints?.textContent ?? '').toMatch(/escape/i);
  });

  it('does not render dashbar keyboard hints while in browse mode (dashbar unmounted)', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: false })} />);

    expect(document.getElementById('ipod-dashbar-instructions')).toBeNull();
  });
});

describe('GamePortal clickwheel jump-nav rotation feedback', () => {
  // Three-game fixture lets us test forward, backward, and same-slot jumps.
  const makeGames = () =>
    ['snake-classic', 'vortex-pong', 'metris'].map((id) => ({
      id,
      title: id,
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    }));

  const getWheel = () => document.querySelector('.ipod-clickwheel') as HTMLElement;

  // triggerRotation schedules setWheelRotation inside a requestAnimationFrame,
  // which jsdom defers past the synchronous act() block. Stubbing rAF to
  // invoke its callback immediately lets the className reflect the state
  // update in the same tick the keyDown fires.
  let rafSpy: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(
      (cb: FrameRequestCallback) => {
        cb(0);
        return 0;
      },
    );
  });
  afterEach(() => {
    rafSpy.mockRestore();
  });

  it('forward jump (pressing 3 from index 0) adds rotating-right to the wheel', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />);
    const wheel = getWheel();
    act(() => {
      fireEvent.keyDown(wheel, { key: '3' });
    });
    expect(wheel.className).toMatch(/rotating-right/);
  });

  it('backward jump (pressing 1 from index 2) adds rotating-left to the wheel', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 2 })} />);
    const wheel = getWheel();
    act(() => {
      fireEvent.keyDown(wheel, { key: '1' });
    });
    expect(wheel.className).toMatch(/rotating-left/);
  });

  it('same-slot jump (pressing 1 from index 0) does not add a rotation class', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />);
    const wheel = getWheel();
    act(() => {
      fireEvent.keyDown(wheel, { key: '1' });
    });
    expect(wheel.className).not.toMatch(/rotating-/);
  });

  it('End from index 0 spins right; Home from the last index spins left', () => {
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />,
    );
    let wheel = getWheel();
    act(() => {
      fireEvent.keyDown(wheel, { key: 'End' });
    });
    expect(wheel.className).toMatch(/rotating-right/);

    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 2 })} />);
    wheel = getWheel();
    act(() => {
      fireEvent.keyDown(wheel, { key: 'Home' });
    });
    expect(wheel.className).toMatch(/rotating-left/);
  });

  it('still calls onJumpToGame with the correct index', () => {
    const onJumpToGame = vi.fn();
    render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0, onJumpToGame })} />,
    );
    const wheel = getWheel();
    fireEvent.keyDown(wheel, { key: '2' });
    expect(onJumpToGame).toHaveBeenCalledWith(1);
  });
});

describe('GamePortal screen-reader announcement debounce', () => {
  const makeGames = () =>
    ['Snake Classic', 'Vortex Pong', 'Neo Jump'].map((title, i) => ({
      id: `game-${i}`,
      title,
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    }));

  // Locate the navigation live region specifically — avoids matching the
  // dashbar sr-only hint that also lives inside the portal when playing.
  const getLiveRegion = () => {
    const regions = document.querySelectorAll('.sr-only[aria-live="polite"]');
    return regions[0] as HTMLElement;
  };

  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('announces the initial game immediately on mount', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />);
    expect(getLiveRegion()).toHaveTextContent('Snake Classic — game 1 of 3');
  });

  it('does not re-announce mid-navigation before the debounce window elapses', () => {
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />,
    );
    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 2 })} />);
    // Half-way through the debounce window — still announcing the previous game.
    act(() => { vi.advanceTimersByTime(120); });
    expect(getLiveRegion()).toHaveTextContent('Snake Classic — game 1 of 3');
  });

  it('announces the settled game after the debounce window elapses', () => {
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />,
    );
    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 2 })} />);
    act(() => { vi.advanceTimersByTime(260); });
    expect(getLiveRegion()).toHaveTextContent('Neo Jump — game 3 of 3');
  });

  it('rapid navigation through several games only announces the final settled game', () => {
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />,
    );
    // Three rapid arrow-keys within 60ms — debounce must collapse them.
    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 1 })} />);
    act(() => { vi.advanceTimersByTime(20); });
    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 2 })} />);
    act(() => { vi.advanceTimersByTime(20); });
    rerender(<GamePortal {...makeProps({ games: makeGames(), selectedGame: 1 })} />);
    act(() => { vi.advanceTimersByTime(20); });
    // Still inside debounce — original game.
    expect(getLiveRegion()).toHaveTextContent('Snake Classic — game 1 of 3');
    // Settle.
    act(() => { vi.advanceTimersByTime(260); });
    expect(getLiveRegion()).toHaveTextContent('Vortex Pong — game 2 of 3');
  });

  it('announces play state immediately (no debounce on user-committed events)', () => {
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0 })} />,
    );
    rerender(
      <GamePortal {...makeProps({ games: makeGames(), selectedGame: 0, isPlaying: true })} />,
    );
    // No timer advance — play announcement is synchronous.
    expect(getLiveRegion()).toHaveTextContent('Now playing Snake Classic');
  });
});

describe('GamePortal ARIA keyboard-shortcut surface', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  it('clickwheel toolbar declares the iPod classic role description', () => {
    render(<GamePortal {...makeProps({ games: makeGames() })} />);

    const wheel = screen.getByRole('toolbar', { name: /game navigation wheel/i });
    expect(wheel).toHaveAttribute('aria-roledescription', 'iPod classic click wheel');
  });

  it('each clickwheel button declares its direct keyboard shortcut via aria-keyshortcuts', () => {
    render(<GamePortal {...makeProps({ games: makeGames() })} />);

    // Menu zone → ArrowUp
    expect(screen.getByRole('button', { name: /how to play/i }))
      .toHaveAttribute('aria-keyshortcuts', 'ArrowUp');
    // Prev → ArrowLeft, Next → ArrowRight
    expect(screen.getByRole('button', { name: /previous game/i }))
      .toHaveAttribute('aria-keyshortcuts', 'ArrowLeft');
    expect(screen.getByRole('button', { name: /next game/i }))
      .toHaveAttribute('aria-keyshortcuts', 'ArrowRight');
    // Scores → ArrowDown
    expect(screen.getByRole('button', { name: /view high scores/i }))
      .toHaveAttribute('aria-keyshortcuts', 'ArrowDown');
    // Centre Play → Enter or Space (space-separated per WAI-ARIA 1.1)
    expect(screen.getByRole('button', { name: /play game/i }))
      .toHaveAttribute('aria-keyshortcuts', 'Enter Space');
  });

  it('dashbar EXIT button declares Escape as its keyboard shortcut', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    expect(screen.getByRole('button', { name: 'Exit game' }))
      .toHaveAttribute('aria-keyshortcuts', 'Escape');
  });

  it('dashbar PAUSE button declares P as its keyboard shortcut', () => {
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);

    expect(screen.getByRole('button', { name: 'Pause game' }))
      .toHaveAttribute('aria-keyshortcuts', 'P');
  });
});

// R86.G2: Tom's Frogger + Neo Jump playtest surfaced a click-to-focus regression
// — arrow keys did nothing until the user clicked into the canvas. Root cause:
// `handlePlayPress` auto-focused the dashbar toolbar, whose `onKeyDown` rove
// eats ArrowLeft/Right/Enter/Space/Home/End with React's `stopPropagation`.
// React 17+ delegated stopPropagation kills the native event before Phaser's
// `window.addEventListener('keydown')` can see it, so every "direction" key
// the game cares about was silently swallowed. The fix keeps the dashbar
// Tab-reachable but routes post-play focus onto the Phaser game container
// instead. These tests pin the new contract so a future refactor can't
// silently restore the dashbar auto-focus.
describe('GamePortal R86.G2 — focus routing after play press', () => {
  const makeGames = () => [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      // Stand-in for a lazy-loaded Phaser game wrapper — renders the same
      // `data-phaser-game="true"` sentinel the real PhaserGame exposes so
      // the MutationObserver path can resolve synchronously in the test.
      component: () => (
        <div data-phaser-game="true" tabIndex={0}>fake-phaser</div>
      ),
      icon: null,
    },
  ];

  it('dashbar toolbar does not auto-focus when isPlaying flips true', () => {
    // Historically, entering play mode focused the dashbar as a side-effect
    // of the roving-tabindex swap pattern. That was a regression for the
    // 99% use-case (keyboard input reaching the game); exits via ESC or
    // Tab-to-dashbar still give keyboard users a path to the dashbar.
    render(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true })} />);
    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    expect(document.activeElement).not.toBe(toolbar);
  });

  it('routes focus onto the Phaser container once it mounts into the portal', () => {
    // When the click on PLAY → `setIsPlaying(true)` lands, `captureSurfaceFocusIntent('game')`
    // sets the pending focus target. The MutationObserver installed in the
    // `isPlaying` effect watches the portal subtree for the game element and
    // focuses it the moment Suspense resolves. Using a synchronous test
    // double component for the game surface means the observer's first tick
    // resolves immediately.
    const containerRef = createRef<HTMLDivElement>();
    const { rerender } = render(
      <GamePortal {...makeProps({ games: makeGames(), isPlaying: false, containerRef })} />,
    );

    // Prime the pending-focus intent as if the user clicked the clickwheel
    // PLAY button — the real `handlePlayPress` does this alongside `onPlay`,
    // which in production is the App.tsx setter that flips `isPlaying`.
    act(() => {
      const playBtn = screen.getByRole('button', { name: /play game/i });
      playBtn.focus();
      fireEvent.click(playBtn);
    });

    rerender(<GamePortal {...makeProps({ games: makeGames(), isPlaying: true, containerRef })} />);

    const gameEl = containerRef.current?.querySelector<HTMLElement>(
      '[data-phaser-game="true"]',
    );
    expect(gameEl).not.toBeNull();
    expect(document.activeElement).toBe(gameEl);
  });

  it('wheel-focus capture on EXIT is unchanged (R86.G2 does not regress ESC → wheel)', () => {
    // Guardrail: R86.G2 only touches the enter-play path. Exiting play via
    // ESC must still land focus back on the clickwheel for keyboard users
    // to continue browsing — this was R82.13 work we don't want to break.
    const onExit = vi.fn();
    render(
      <GamePortal {...makeProps({ games: makeGames(), isPlaying: true, onExit })} />,
    );
    const toolbar = screen.getByRole('toolbar', { name: /in-game controls/i });
    toolbar.focus();
    fireEvent.keyDown(toolbar, { key: 'Escape' });
    expect(onExit).toHaveBeenCalledTimes(1);
  });
});

describe('GamePortal wears the kit', () => {
  const games = [
    {
      id: 'snake-classic',
      title: 'Snake Classic',
      description: 'test',
      preview: 'preview.png',
      category: 'Arcade' as const,
      inspiration: '',
      inspirationNote: '',
      controls: '',
      component: () => null,
      icon: null,
    },
  ];

  it('frames the game screen in the kit\'s screen panel', () => {
    const { container } = render(<GamePortal {...makeProps({ games, isPlaying: true })} />);
    expect(container.querySelector('.ipod-screen')).toHaveClass('skin-panel-screen');
  });

  it('lays the dashbar on the kit\'s strip, pause the one primary button among secondaries', () => {
    render(<GamePortal {...makeProps({ games, isPlaying: true })} />);
    const dashbar = screen.getByRole('toolbar', { name: 'In-game controls' });
    expect(dashbar).toHaveClass('skin-strip');
    const buttons = Array.from(dashbar.querySelectorAll('.dashbar-btn'));
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Exit game', 'Show game instructions (pauses game)', 'Pause game', 'View high scores',
    ]);
    const kind = (b: Element) => ['skin-button-primary', 'skin-button-secondary'].filter((c) => b.classList.contains(c));
    expect(buttons.map(kind)).toEqual([
      ['skin-button-secondary'], ['skin-button-secondary'], ['skin-button-primary'], ['skin-button-secondary'],
    ]);
  });

  it('holds PAUSED and its hint on the kit\'s modal panel, over the dim', () => {
    render(<GamePortal {...makeProps({ games, isPlaying: true })} />);
    act(() => {
      window.dispatchEvent(new CustomEvent(PAUSE_STATE_CHANGED_EVENT, { detail: { isPaused: true } }));
    });
    const card = screen.getByText('PAUSED').parentElement!;
    expect(card).toHaveClass('skin-panel-modal');
    expect(card).toHaveTextContent('PRESS P OR ❚❚ TO RESUME');
    expect(screen.getByTestId('ipod-pause-overlay').querySelector('.ipod-pause-scrim')).not.toBeNull();
  });
});

describe('GamePortal picker', () => {
  const games = ['Snake Classic', 'Vortex Pong', 'Neo Jump'].map((title, i) => ({
    id: `game-${i}`,
    title,
    description: 'test',
    preview: 'preview.png',
    category: 'Arcade' as const,
    inspiration: '',
    inspirationNote: '',
    controls: '',
    component: () => null,
    icon: null,
  }));

  it('names the selected game and its place in the list on the kit\'s plate', () => {
    render(<GamePortal {...makeProps({ games, selectedGame: 1 })} />);
    const plate = screen.getByRole('heading', { name: 'Vortex Pong' }).closest('.ipod-plate');
    expect(plate).toHaveClass('skin-plate');
    expect(plate).toHaveTextContent('02 / 03');
  });

  it('shows a keyboard player which keys work, as key caps under the wheel', () => {
    const { container } = render(<GamePortal {...makeProps({ games })} />);
    const items = Array.from(container.querySelectorAll('.ipod-keys li'));
    expect(items.map((li) => li.textContent)).toEqual([
      '←→GAMES', '↑MENU', '↓SCORES', 'ENTERPLAY', '1-3JUMP',
    ]);
    expect(container.querySelectorAll('.ipod-keys kbd')).toHaveLength(6);
  });
});
