import { describe, expect, it } from 'vitest';
import { GameSnapshot } from '../../assets/scripts/core/GameState';
import {
  pointsGained,
  resultDetails,
  resultTitle,
  scoreText,
  shuffleNotice,
} from '../../assets/scripts/view/Texts';

function result(overrides: Partial<GameSnapshot>): GameSnapshot {
  return {
    status: 'lost',
    lossReason: 'outOfMoves',
    score: 420,
    targetScore: 500,
    movesLeft: 0,
    shufflesLeft: 3,
    boosters: { bomb: 3, teleport: 5 },
    ...overrides,
  };
}

describe('the score counter', () => {
  it('shows the score next to the target', () => {
    expect(scoreText(221, 500)).toBe('221/500');
  });
});

describe('the points floating up from a burn', () => {
  it('are shown with a plus', () => {
    expect(pointsGained(16)).toBe('+16');
  });
});

describe('the end screen', () => {
  it('congratulates the winner and says how many moves were to spare', () => {
    const won = result({ status: 'won', lossReason: null, score: 512, movesLeft: 4 });

    expect(resultTitle(won)).toBe('ПОБЕДА!');
    expect(resultDetails(won)).toBe('ОЧКИ: 512 ИЗ 500\nОСТАЛОСЬ ХОДОВ: 4');
  });

  it('says how many points were missing when the moves ran out', () => {
    const lost = result({ lossReason: 'outOfMoves' });

    expect(resultTitle(lost)).toBe('ХОДЫ КОНЧИЛИСЬ');
    expect(resultDetails(lost)).toBe('ОЧКИ: 420 ИЗ 500\nНЕ ХВАТИЛО: 80');
  });

  it('explains a defeat on a board that could not be reshuffled any more', () => {
    const lost = result({ lossReason: 'noMoves', movesLeft: 12, shufflesLeft: 0 });

    expect(resultTitle(lost)).toBe('ХОДОВ НЕТ');
    expect(resultDetails(lost)).toBe('ОЧКИ: 420 ИЗ 500\nПЕРЕМЕШИВАНИЯ ЗАКОНЧИЛИСЬ');
  });

  it('does not say the reshuffles are over when one of them did not help and more remain', () => {
    const lost = result({ lossReason: 'noMoves', movesLeft: 12, shufflesLeft: 2 });

    expect(resultTitle(lost)).toBe('ХОДОВ НЕТ');
    expect(resultDetails(lost)).toBe('ОЧКИ: 420 ИЗ 500\nПЕРЕМЕШИВАНИЕ НЕ ПОМОГЛО');
  });
});

describe('the announcement of a reshuffle', () => {
  it('says how many reshuffles remain', () => {
    expect(shuffleNotice(2)).toBe('ХОДОВ НЕТ — ПЕРЕМЕШИВАЕМ\nЕЩЁ ПЕРЕМЕШИВАНИЙ: 2');
  });

  it('warns when it is the last one', () => {
    expect(shuffleNotice(0)).toBe('ХОДОВ НЕТ — ПЕРЕМЕШИВАЕМ\nЭТО ПОСЛЕДНЕЕ ПЕРЕМЕШИВАНИЕ');
  });
});
