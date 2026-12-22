import Phaser from 'phaser';
import { BaseScene } from '../../../../../lib/phaser/scenes/BaseScene';
import { MATRIX_COLORS, MATRIX_FONTS } from '../../../../../lib/phaser/types';
import { input, type Input } from '../../../../../lib/phaser/ui/input';
import { panel } from '../../../../../lib/phaser/ui/panel';
import { insetsOf } from '../../../../../lib/phaser/ui/parts';
import { plate, type Plate } from '../../../../../lib/phaser/ui/plate';
import { MUTED, TOKENS } from '../../../../../lib/phaser/ui/tokens';
import { CTRLS_SCENE_KEYS, STINGER_KEYS } from '../config';
import { getPuzzleById } from '../../../../../data/puzzles';
import type { PuzzleData } from '../types';
import { keyHint, type KeyHint } from '../kit';
import { placePuzzleDialog, stackOptions } from '../puzzleLayout';

export interface PuzzleSceneData {
  puzzleId: string;
  chapterIndex: number;
  paragraphIndex: number;
}

const MAX_ATTEMPTS = 3;
const OPTION_KEYS = ['A', 'B', 'C', 'D'] as const;
const PANEL_WIDTH = 560;
const DIALOG = 'panel.dialog';
// the words are made first, to be measured, so the dialog goes under them
const PANEL_DEPTH = -1;
const BACKDROP_DEPTH = -2;
const ANSWER_BOX_H = 32;
const INPUT_MAX = 40;
// a wrapped option's two lines touched with none
const OPTION_LINE_SPACING = 4;
// R83.CTRLS.14 — crisp text resolution. See NarrativeScene for full rationale.
const TEXT_RESOLUTION = 2;
// where the title strip puts a line of text, from the panel's corner
const TITLE_STRIP_X = 62;
const TITLE_STRIP_Y = 19;
const TIMER_PLATE_W = 150;
// the row the clock takes under the strip
const TIMER_ROW = 30;
const RESULT_FONT_PX = 18;
const WRONG_FONT_PX = 14;

/**
 * Phaser-native puzzle modal. Launched in parallel on top of NarrativeScene.
 * Replaces the React `PuzzleModal` overlay so the game container is
 * pure-Phaser — see R83.CTRLS.1.
 *
 * Deliberately minimum-viable: question + options/input + hints + submit.
 * The rich lifeline flow (Sentient AI, character chat) from the React modal
 * is NOT ported — those features are scoped out by R83.CTRLS.3/.7/.8 and
 * would be thrown away anyway.
 */
export class CtrlSPuzzleScene extends BaseScene {
  private puzzle?: PuzzleData;
  private chapterIndex = 0;
  private paragraphIndex = 0;
  private userAnswer = '';
  private selectedOption = 0;
  private hintsUsed = 0;
  private currentHintIndex = -1;
  private attempts = 0;
  private timeRemaining = 0;
  private settled = false;

  private questionText?: Phaser.GameObjects.Text;
  private contextText?: Phaser.GameObjects.Text;
  private timerPlate?: Plate;
  private attemptsText?: Phaser.GameObjects.Text;
  private optionTexts: Phaser.GameObjects.Text[] = [];
  private answerBox?: Input;
  private typed = false;
  private hintText?: Phaser.GameObjects.Text;
  private resultText?: Phaser.GameObjects.Text;
  private timerEvent?: Phaser.Time.TimerEvent;
  private keyHandler?: (event: KeyboardEvent) => void;

  constructor() {
    super(CTRLS_SCENE_KEYS.PUZZLE);
  }

  init(data: PuzzleSceneData): void {
    this.puzzle = getPuzzleById(data.puzzleId);
    this.chapterIndex = data.chapterIndex;
    this.paragraphIndex = data.paragraphIndex;
    this.userAnswer = '';
    this.selectedOption = 0;
    this.hintsUsed = 0;
    this.currentHintIndex = -1;
    this.attempts = 0;
    this.timeRemaining = this.puzzle?.timeLimit ?? 0;
    this.settled = false;
    this.typed = false;
    // shutdown() never runs, so the last puzzle's destroyed texts would stay
    this.optionTexts = [];
  }

  create(): void {
    if (!this.puzzle) {
      this.closeAndResume(false);
      return;
    }

    const width = Number(this.game.config.width);
    const height = Number(this.game.config.height);
    const panelX = (width - PANEL_WIDTH) / 2;

    const backdrop = this.add.graphics();
    backdrop.fillStyle(MATRIX_COLORS.BACKGROUND, 0.85);
    backdrop.fillRect(0, 0, width, height);
    backdrop.setDepth(BACKDROP_DEPTH);

    // the left inset is the wider one, so both sides use it
    const insets = insetsOf(this, DIALOG);
    const contentX = panelX + insets.left;
    const contentW = PANEL_WIDTH - 2 * insets.left;

    this.playSound(STINGER_KEYS.PUZZLE_APPEAR);

    // the words go in from the dialog's own top; it is placed once they end
    let down = insets.top + (this.puzzle.timeLimit ? TIMER_ROW : 0);
    if (this.puzzle.context) {
      this.contextText = this.add.text(contentX, down, this.puzzle.context, {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '9px',
        color: MUTED,
        wordWrap: { width: contentW },
        lineSpacing: 5,
      });
      this.contextText.setResolution(TEXT_RESOLUTION);
      down += this.contextText.height + 16;
    }

    this.questionText = this.add.text(contentX, down, this.puzzle.question, {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '12px',
      color: MATRIX_COLORS.PRIMARY_HEX,
      wordWrap: { width: contentW },
      lineSpacing: 4,
    });
    this.questionText.setResolution(TEXT_RESOLUTION);

    const answersTop = down + this.questionText.height + 18;
    const answersEnd = this.isMultipleChoice()
      ? this.renderOptions(contentX, answersTop, contentW)
      : answersTop + ANSWER_BOX_H;

    const place = placePuzzleDialog(answersEnd, height);
    panel(this, { name: DIALOG, x: panelX, y: place.top, w: PANEL_WIDTH, h: place.height, depth: PANEL_DEPTH });
    [this.contextText, this.questionText, ...this.optionTexts].forEach((text) => text?.setY(text.y + place.top));
    if (!this.isMultipleChoice()) {
      this.answerBox = input(this, { x: contentX, y: place.top + answersTop, w: contentW, h: ANSWER_BOX_H });
    }

    // every text here is drawn at 2x, so its 7-12px fonts stay crisp
    const header = this.add.text(panelX + TITLE_STRIP_X, place.top + TITLE_STRIP_Y, `PUZZLE — ${this.puzzle.difficulty.toUpperCase()}`, {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '10px',
      color: MATRIX_COLORS.PRIMARY_HEX,
    });
    header.setOrigin(0, 0.5);
    header.setResolution(TEXT_RESOLUTION);

    // the clock sits on a plate in the first row, under the title strip
    if (this.puzzle.timeLimit) {
      this.timerPlate = plate(this, { x: contentX + contentW - TIMER_PLATE_W, y: place.top + insets.top, w: TIMER_PLATE_W, label: 'TIME', colour: TOKENS.accent });
      this.updateTimerDisplay();
    }

    this.attemptsText = this.add.text(contentX, place.attemptsY, '', {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: '9px',
      color: MUTED,
    });
    this.attemptsText.setResolution(TEXT_RESOLUTION);
    this.updateAttemptsDisplay();

    this.hintText = this.add.text(contentX, place.hintY, '', {
      fontFamily: MATRIX_FONTS.MONO,
      fontSize: '10px',
      color: TOKENS.warning,
      wordWrap: { width: contentW },
    });
    this.hintText.setResolution(TEXT_RESOLUTION);

    keyHint(this, contentX + contentW / 2, place.keysY, this.helpKeys());

    this.resultText = this.add.text(contentX + contentW / 2, place.top + place.height / 2, '', {
      fontFamily: MATRIX_FONTS.PRIMARY,
      fontSize: `${RESULT_FONT_PX}px`,
      color: MATRIX_COLORS.PRIMARY_HEX,
    });
    this.resultText.setOrigin(0.5);
    this.resultText.setResolution(TEXT_RESOLUTION);
    this.resultText.setVisible(false);

    // nothing calls shutdown(), so the key handler would stay on window
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.shutdown());
    // EXIT destroys the game with no shutdown, so the keys go here too
    this.events.once(Phaser.Scenes.Events.DESTROY, () => this.releaseKeys());
    this.bindKeyboard();
    this.startTimer();
  }

  private helpKeys(): KeyHint[] {
    if (this.isMultipleChoice()) {
      return [['1-4', 'select'], ['enter', 'submit'], ['h', 'hint'], ['esc', 'give up']];
    }
    return [['enter', 'submit'], ['bksp', 'delete'], ['h', 'hint'], ['esc', 'give up']];
  }

  private isMultipleChoice(): boolean {
    return !!(this.puzzle?.optionA && this.puzzle?.optionB);
  }

  // returns where the last option ends
  private renderOptions(x: number, y: number, width: number): number {
    const options = [
      this.puzzle?.optionA,
      this.puzzle?.optionB,
      this.puzzle?.optionC,
      this.puzzle?.optionD,
    ].filter((o): o is string => typeof o === 'string' && o.length > 0);

    this.optionTexts = options.map((label, i) => {
      const text = this.add.text(x, y, this.formatOption(i, label, false), {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '11px',
        color: MUTED,
        wordWrap: { width },
        lineSpacing: OPTION_LINE_SPACING,
      });
      text.setResolution(TEXT_RESOLUTION);
      return text;
    });
    stackOptions(this.optionTexts.map((text) => text.height)).forEach((top, i) => this.optionTexts[i].setY(y + top));

    this.highlightOption(0);
    const last = this.optionTexts[this.optionTexts.length - 1];
    return last ? last.y + last.height : y;
  }

  private formatOption(index: number, label: string, selected: boolean): string {
    const marker = selected ? '▶' : ' ';
    return `${marker} [${OPTION_KEYS[index]}] ${label}`;
  }

  private highlightOption(index: number): void {
    const count = this.optionTexts.length;
    if (count === 0) return;
    const clamped = Phaser.Math.Clamp(index, 0, count - 1);
    this.selectedOption = clamped;

    this.optionTexts.forEach((text, i) => {
      const label = this.getOptionLabel(i);
      text.setText(this.formatOption(i, label, i === clamped));
      text.setColor(i === clamped ? MATRIX_COLORS.PRIMARY_HEX : MUTED);
    });
  }

  private getOptionLabel(i: number): string {
    switch (i) {
      case 0: return this.puzzle?.optionA ?? '';
      case 1: return this.puzzle?.optionB ?? '';
      case 2: return this.puzzle?.optionC ?? '';
      case 3: return this.puzzle?.optionD ?? '';
      default: return '';
    }
  }

  private updateInputDisplay(): void {
    if (!this.answerBox) return;
    // lit from the first key, and it stays lit after a wrong answer clears it
    this.typed = this.typed || this.userAnswer.length > 0;
    this.answerBox.setValue(this.userAnswer).setFocused(this.typed);
  }

  private updateTimerDisplay(): void {
    if (!this.timerPlate || !this.puzzle?.timeLimit) return;
    const seconds = Math.max(0, Math.ceil(this.timeRemaining));
    this.timerPlate.setValue(`${seconds}s`);
    this.timerPlate.setColour(seconds <= 10 ? TOKENS.error : TOKENS.accent);
  }

  private updateAttemptsDisplay(): void {
    if (!this.attemptsText) return;
    this.attemptsText.setText(`Attempts: ${this.attempts}/${MAX_ATTEMPTS}   Hints: ${this.hintsUsed}/${this.puzzle?.hints.length ?? 0}`);
  }

  private startTimer(): void {
    if (!this.puzzle?.timeLimit) return;

    this.timerEvent = this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (this.settled) return;
        this.timeRemaining -= 1;
        this.updateTimerDisplay();
        if (this.timeRemaining <= 0) {
          this.timerEvent?.remove(false);
          this.handleSubmit(true);
        }
      },
    });
  }

  private bindKeyboard(): void {
    this.keyHandler = (event: KeyboardEvent) => {
      const key = event.key;
      if (this.settled) {
        // the puzzle is closing itself: ESC now must not exit the game
        if (key === 'Escape') event.stopPropagation();
        return;
      }

      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        this.closeAndResume(false);
        return;
      }

      if (key === 'Enter') {
        event.preventDefault();
        this.handleSubmit(false);
        return;
      }

      if (key === 'h' || key === 'H') {
        event.preventDefault();
        this.showNextHint();
        return;
      }

      if (this.isMultipleChoice()) {
        if (key === 'ArrowUp') {
          event.preventDefault();
          this.highlightOption(this.selectedOption - 1);
          this.playSound('menu');
          return;
        }
        if (key === 'ArrowDown') {
          event.preventDefault();
          this.highlightOption(this.selectedOption + 1);
          this.playSound('menu');
          return;
        }
        if (['1', '2', '3', '4'].includes(key)) {
          event.preventDefault();
          const index = Number(key) - 1;
          if (index < this.optionTexts.length) {
            this.highlightOption(index);
            this.playSound('menu');
          }
          return;
        }
        return;
      }

      // Fill-in typing
      if (key === 'Backspace') {
        event.preventDefault();
        if (this.userAnswer.length > 0) {
          this.userAnswer = this.userAnswer.slice(0, -1);
          this.updateInputDisplay();
        }
        return;
      }

      if (key.length === 1 && this.userAnswer.length < INPUT_MAX) {
        event.preventDefault();
        this.userAnswer += key;
        this.updateInputDisplay();
      }
    };

    // capture, or the portal hears ESC too and exits the game
    window.addEventListener('keydown', this.keyHandler, true);
  }

  private showNextHint(): void {
    if (!this.puzzle) return;
    if (this.currentHintIndex >= this.puzzle.hints.length - 1) return;

    this.currentHintIndex += 1;
    this.hintsUsed = Math.max(this.hintsUsed, this.currentHintIndex + 1);
    this.hintText?.setText(`HINT: ${this.puzzle.hints[this.currentHintIndex]}`);
    this.updateAttemptsDisplay();
    this.playSound('menu');
  }

  private computeAnswer(): string {
    if (this.isMultipleChoice()) {
      return this.getOptionLabel(this.selectedOption);
    }
    return this.userAnswer;
  }

  private isCorrect(answer: string): boolean {
    if (!this.puzzle) return false;
    const accepted = Array.isArray(this.puzzle.answer) ? this.puzzle.answer : [this.puzzle.answer];
    const normalised = answer.trim().toLowerCase();
    return accepted.some((a) => a.trim().toLowerCase() === normalised);
  }

  private handleSubmit(timeUp: boolean): void {
    if (this.settled || !this.puzzle) return;

    const answer = this.computeAnswer();
    const correct = !timeUp && this.isCorrect(answer);
    this.attempts += 1;

    if (correct) {
      this.settled = true;
      this.playSound(STINGER_KEYS.PUZZLE_SOLVED);
      this.showResult('CORRECT', TOKENS.primary);
      // R83.CTRLS.12 — solve juice. A correct answer previously paid the
      // player back with audio + a text scale-punch only; the text flash
      // reads as a state change, not a reward. The 12-glyph radial burst from the CORRECT text put the
      // payoff in the same spatial register as the typing action — the
      // answer the player just typed is what *emits* the celebration.
      this.spawnSolveParticles();
      this.time.delayedCall(900, () => this.closeAndResume(true));
      return;
    }

    this.updateAttemptsDisplay();

    if (this.attempts >= MAX_ATTEMPTS || timeUp) {
      this.settled = true;
      this.playSound(STINGER_KEYS.PUZZLE_FAILED);
      this.showResult(timeUp ? 'TIME UP' : 'FAILED', TOKENS.error);
      // R83.CTRLS.12 — final-fail camera shake at the modal level. The
      // NarrativeScene already shakes 180 ms × 0.005 when it receives
      // the PUZZLE_FAILED event back from the puzzle close, but that
      // shake fires *after* the modal has closed, so the modal itself
      // never feels the impact. 220 ms × 0.006 here makes the puzzle
      // panel jolt before it fades — the failure registers in the space
      // where the failure happened.
      this.cameras.main.shake(220, 0.006);
      this.time.delayedCall(1100, () => this.closeAndResume(false));
      return;
    }

    this.playSound(STINGER_KEYS.PUZZLE_FAILED);
    this.flashResult(`INCORRECT — ${MAX_ATTEMPTS - this.attempts} attempt(s) left`);
    if (!this.isMultipleChoice()) {
      this.userAnswer = '';
      this.updateInputDisplay();
    }
  }

  private flashResult(message: string): void {
    if (!this.resultText) return;
    this.resultText.setText(message);
    this.resultText.setColor(TOKENS.error);
    // INCORRECT plus attempts is wider than the inner rect at 18px
    this.resultText.setFontSize(WRONG_FONT_PX);
    this.resultText.setVisible(true);
    this.tweens.add({
      targets: this.resultText,
      alpha: { from: 1, to: 0 },
      duration: 700,
      ease: 'Power2',
      onComplete: () => {
        this.resultText?.setVisible(false);
        this.resultText?.setAlpha(1);
      },
    });
  }

  private showResult(message: string, colour: string): void {
    if (!this.resultText) return;
    this.resultText.setText(message);
    this.resultText.setColor(colour);
    this.resultText.setFontSize(RESULT_FONT_PX);
    this.resultText.setVisible(true);
    this.resultText.setScale(0.6);
    this.tweens.add({
      targets: this.resultText,
      scale: 1,
      duration: 350,
      ease: 'Back.easeOut',
    });
  }

  /**
   * R83.CTRLS.12 — radial block-glyph burst from the CORRECT text on a
   * correct answer. Same shape as NarrativeScene.spawnChoiceParticles:
   * 12 '█' glyphs at 6 px in PRIMARY_HEX, radiating outward on random
   * speeds (90-220 px/s) over 400-700 ms with scale easing to 0.
   * Intentionally identical in silhouette to the choice-confirm burst so
   * both "player decision resolves correctly" beats read as the same
   * visual grammar — just spawned from different sources.
   */
  private spawnSolveParticles(): void {
    if (!this.resultText) return;
    const bounds = this.resultText.getBounds();
    const cx = bounds.centerX;
    const cy = bounds.centerY;
    const particleCount = 12;

    for (let i = 0; i < particleCount; i++) {
      const angle = (i / particleCount) * Math.PI * 2;
      const speed = Phaser.Math.Between(90, 220);
      const particle = this.add.text(cx, cy, '█', {
        fontFamily: MATRIX_FONTS.PRIMARY,
        fontSize: '6px',
        color: MATRIX_COLORS.PRIMARY_HEX,
      });
      particle.setOrigin(0.5);

      this.tweens.add({
        targets: particle,
        x: cx + Math.cos(angle) * speed,
        y: cy + Math.sin(angle) * speed,
        alpha: 0,
        scale: { from: 1.4, to: 0 },
        duration: Phaser.Math.Between(400, 700),
        ease: 'Power2',
        onComplete: () => particle.destroy(),
      });
    }
  }

  private closeAndResume(success: boolean): void {
    if (!this.puzzle) {
      this.scene.stop();
      this.scene.resume(CTRLS_SCENE_KEYS.NARRATIVE);
      return;
    }

    this.emitGameEvent({
      type: 'pause',
      data: {
        action: 'puzzleComplete',
        puzzleId: this.puzzle.id,
        chapterIndex: this.chapterIndex,
        paragraphIndex: this.paragraphIndex,
        success,
        hintsUsed: this.hintsUsed,
        lifelinesUsed: 0,
      },
    });

    this.scene.stop();
    this.scene.resume(CTRLS_SCENE_KEYS.NARRATIVE);
  }

  protected handleExit(): void {
    this.closeAndResume(false);
  }

  private releaseKeys(): void {
    if (!this.keyHandler) return;
    window.removeEventListener('keydown', this.keyHandler, true);
    this.keyHandler = undefined;
  }

  shutdown(): void {
    this.releaseKeys();
    this.timerEvent?.remove(false);
    this.timerEvent = undefined;
    this.optionTexts = [];
    this.timerPlate = undefined;
    this.answerBox = undefined;
    super.shutdown();
  }
}
