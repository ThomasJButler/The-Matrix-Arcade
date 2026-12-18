// which kit icon each item shows; an item not listed shows the data chip
export const ITEM_ICONS: Record<string, string> = {
  ethics_module: 'datapad',
  time_crystal: 'neural_chip',
  quantum_key: 'keycard',
  ai_core_fragment: 'chip',
  coffee_beans: 'energy_drink',
  energy_drink: 'energy_drink',
  meditation_app: 'hologram',
  code_review: 'datapad',
  team_photo: 'hologram',
  server_manual: 'map',
  hacker_badge: 'id_card',
  rubber_duck: 'chip',
  mechanical_keyboard: 'keycard',
  easter_egg_token: 'credits',
  red_pill: 'medkit',
  blue_pill: 'medkit',
  golden_commit: 'data_chip',
  stack_overflow_trophy: 'credits',
};

export const DEFAULT_ITEM_ICON = 'data_chip';

export const iconFor = (id: string): string => ITEM_ICONS[id] ?? DEFAULT_ITEM_ICON;
