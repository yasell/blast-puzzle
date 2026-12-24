import { describe, expect, it } from 'vitest';
import { ActionComposer } from '../../assets/scripts/app/ActionComposer';
import { at } from '../helpers/Cells';

describe('plain taps', () => {
  it('are actions by themselves', () => {
    const composer = new ActionComposer();

    expect(composer.tap(at(2, 3))).toEqual({ type: 'tap', cell: at(2, 3) });
    expect(composer.armedBooster).toBeNull();
    expect(composer.pickedCell).toBeNull();
  });
});

describe('the bomb', () => {
  it('turns the next tap into a blast at the tapped cell', () => {
    const composer = new ActionComposer();
    composer.toggle('bomb');

    expect(composer.armedBooster).toBe('bomb');
    expect(composer.tap(at(1, 1))).toEqual({ type: 'bomb', cell: at(1, 1) });
  });

  it('stays armed until the action is confirmed, so a refused tap can be repeated', () => {
    const composer = new ActionComposer();
    composer.toggle('bomb');
    composer.tap(at(1, 1));

    expect(composer.tap(at(0, 0))).toEqual({ type: 'bomb', cell: at(0, 0) });
    composer.reset();
    expect(composer.tap(at(0, 0))).toEqual({ type: 'tap', cell: at(0, 0) });
  });

  it('is put away by toggling it again', () => {
    const composer = new ActionComposer();
    composer.toggle('bomb');
    composer.toggle('bomb');

    expect(composer.armedBooster).toBeNull();
    expect(composer.tap(at(1, 1))).toEqual({ type: 'tap', cell: at(1, 1) });
  });
});

describe('the teleport', () => {
  it('picks a tile with the first tap and swaps it with the second', () => {
    const composer = new ActionComposer();
    composer.toggle('teleport');

    expect(composer.tap(at(0, 0))).toBeNull();
    expect(composer.pickedCell).toEqual(at(0, 0));
    expect(composer.tap(at(2, 1))).toEqual({ type: 'teleport', from: at(0, 0), to: at(2, 1) });
  });

  it('keeps the picked tile when the swap is not confirmed, so another target can be tried', () => {
    const composer = new ActionComposer();
    composer.toggle('teleport');
    composer.tap(at(0, 0));
    composer.tap(at(2, 1));

    expect(composer.pickedCell).toEqual(at(0, 0));
    expect(composer.tap(at(1, 1))).toEqual({ type: 'teleport', from: at(0, 0), to: at(1, 1) });
  });

  it('lets the picked tile go when it is tapped again', () => {
    const composer = new ActionComposer();
    composer.toggle('teleport');
    composer.tap(at(0, 0));

    expect(composer.tap(at(0, 0))).toBeNull();
    expect(composer.pickedCell).toBeNull();
    expect(composer.armedBooster).toBe('teleport');
  });

  it('forgets the picked tile when another booster is taken or everything is reset', () => {
    const composer = new ActionComposer();
    composer.toggle('teleport');
    composer.tap(at(0, 0));
    composer.toggle('bomb');

    expect(composer.pickedCell).toBeNull();
    expect(composer.armedBooster).toBe('bomb');

    composer.toggle('teleport');
    composer.tap(at(1, 1));
    composer.reset();

    expect(composer.pickedCell).toBeNull();
    expect(composer.armedBooster).toBeNull();
  });
});
