import {GESTURE_DEFINITIONS, GestureDefinition} from '../js/app/gestures';
import {matchesGestureFilter} from './gesture_filter';

const findGesture = (id: string): GestureDefinition => {
  const found = GESTURE_DEFINITIONS.find((def) => def.id === id);
  if (!found) {
    throw new Error(`Gesture definition not found: ${id}`);
  }
  return found;
};

describe('matchesGestureFilter', () => {
  const closeTabDef = findGesture('gesture_close_tab_without_pinned');
  const reloadDef = findGesture('gesture_reload');

  it('matches all gestures when query is empty and status is all', () => {
    expect(matchesGestureFilter(closeTabDef, 'DR', {query: '', status: 'all'})).toBe(true);
    expect(matchesGestureFilter(closeTabDef, '', {query: '   ', status: 'all'})).toBe(true);
  });

  it('filters by assigned and unassigned status', () => {
    expect(matchesGestureFilter(closeTabDef, 'DR', {query: '', status: 'assigned'})).toBe(true);
    expect(matchesGestureFilter(closeTabDef, '', {query: '', status: 'assigned'})).toBe(false);
    expect(matchesGestureFilter(closeTabDef, 'DR', {query: '', status: 'unassigned'})).toBe(false);
    expect(matchesGestureFilter(closeTabDef, '', {query: '', status: 'unassigned'})).toBe(true);
  });

  it('matches English and Japanese labels case-insensitively with trimming', () => {
    expect(
      matchesGestureFilter(closeTabDef, '', {query: '  CLOSE TAB ', status: 'all'}),
    ).toBe(true);
    expect(
      matchesGestureFilter(closeTabDef, '', {query: 'タブを閉じる', status: 'all'}),
    ).toBe(true);
    expect(
      matchesGestureFilter(reloadDef, 'DU', {query: 'close', status: 'all'}),
    ).toBe(false);
  });

  it('matches raw command text and arrow display notation', () => {
    expect(
      matchesGestureFilter(closeTabDef, 'DR', {query: 'dr', status: 'all'}),
    ).toBe(true);
    expect(
      matchesGestureFilter(closeTabDef, 'DR', {query: '↓→', status: 'all'}),
    ).toBe(true);
    expect(
      matchesGestureFilter(closeTabDef, '', {query: 'dr', status: 'all'}),
    ).toBe(false);
  });

  it('combines status and keyword filters', () => {
    expect(
      matchesGestureFilter(closeTabDef, 'DR', {query: 'close', status: 'assigned'}),
    ).toBe(true);
    expect(
      matchesGestureFilter(closeTabDef, 'DR', {query: 'close', status: 'unassigned'}),
    ).toBe(false);
    expect(
      matchesGestureFilter(closeTabDef, '', {query: 'close', status: 'assigned'}),
    ).toBe(false);
  });
});
