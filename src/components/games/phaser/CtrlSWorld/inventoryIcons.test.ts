import { describe, expect, it } from 'vitest';
import atlas from '../../../../../public/assets/skin/ui.json';
import { ITEMS } from '../../../../data/items';
import { DEFAULT_ITEM_ICON, ITEM_ICONS, iconFor } from './inventoryIcons';

describe('CTRL-S World inventory icons', () => {
  it('gives every item in the items list an icon that is in the kit', () => {
    for (const id of Object.keys(ITEMS)) {
      expect(ITEM_ICONS[id], `${id} has an icon`).toBeTruthy();
      expect(Object.keys(atlas.frames), `${id}'s icon is in ui.json`).toContain(`icon.${ITEM_ICONS[id]}`);
    }
  });

  it('lists no item that is not in the items list', () => {
    expect(Object.keys(ITEM_ICONS).filter((id) => !(id in ITEMS))).toEqual([]);
  });

  it('shows the data chip for an item it does not know', () => {
    expect(iconFor('something_new')).toBe(DEFAULT_ITEM_ICON);
    expect(iconFor('red_pill')).toBe('medkit');
  });
});
