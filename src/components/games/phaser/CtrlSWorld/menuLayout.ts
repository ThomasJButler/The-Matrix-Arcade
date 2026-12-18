export const TITLE_LINE_HEIGHT = 24;
// each line's centre above the next thing down, from the button up
const STATS_ABOVE_BUTTON = 52;
const TAGLINE_ABOVE_STATS = 40;
const SUBTITLE_ABOVE_TAGLINE = 28;
const TITLE_END_ABOVE_SUBTITLE = 18;

export interface MenuStack {
  titleTopY: number;
  subtitleY: number;
  taglineY: number;
  statsY: number;
}

// title, pitch and stats hang off the start button, so they read as one block
export const stackMenu = (buttonY: number, titleLines: number): MenuStack => {
  const statsY = Math.round(buttonY - STATS_ABOVE_BUTTON);
  const taglineY = statsY - TAGLINE_ABOVE_STATS;
  const subtitleY = taglineY - SUBTITLE_ABOVE_TAGLINE;
  return { titleTopY: subtitleY - TITLE_END_ABOVE_SUBTITLE - titleLines * TITLE_LINE_HEIGHT, subtitleY, taglineY, statsY };
};
