// The rules of Wordtail, as pure logic with no drawing: a chain of words where every
// word must begin with the last letter of the word before it. A valid word scores its
// letters times the streak multiplier and buys time; a bad word costs time instead.
// The round ends when the clock runs out, and reaching the target score wins it.
import { GAME, LETTER_VALUES, SEED_WORDS, streakMultiplier } from './config.js';
import { isWord, randomWordStartingWith } from './words.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

export function createChain(rng) {
  const state = {
    screen: SCREEN_TITLE,
    chain: [],
    used: new Set(),
    score: 0,
    streak: 0,
    bestStreak: 0,
    timeLeft: GAME.startSeconds,
    typed: '',
    feedback: { text: 'Type a word, press Enter.', kind: 'hint' },
    feedbackAt: 0,
    shake: 0,
    elapsed: 0,
    seedWord: '',
    won: false,
    longest: '',
  };

  /** The letter the next word must start with: the tail of the chain. */
  function requiredLetter() {
    const last = state.chain[state.chain.length - 1];
    return last ? last[last.length - 1] : '';
  }

  function setFeedback(text, kind) {
    state.feedback = { text, kind };
    state.feedbackAt = state.elapsed;
  }

  /** Start a fresh round from `seed` (or a random seed word). */
  function newGame(seed) {
    const seedWord = seed ?? rng.pick(SEED_WORDS);
    state.chain = [seedWord];
    state.used = new Set([seedWord]);
    state.score = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.timeLeft = GAME.startSeconds;
    state.typed = '';
    state.elapsed = 0;
    state.shake = 0;
    state.won = false;
    state.longest = seedWord;
    state.seedWord = seedWord;
    state.screen = SCREEN_PLAY;
    setFeedback(`The chain starts with ${seedWord} — your word must start with ${requiredLetter()}.`, 'hint');
    return state;
  }

  /** Score one word: its letters' values times the streak multiplier. */
  function scoreWord(word) {
    let base = 0;
    for (const letter of word) base += LETTER_VALUES[letter] ?? 1;
    return base * streakMultiplier(state.streak + 1);
  }

  /**
   * Judge one typed word. Returns { ok, reason, points } and updates the state:
   * a valid word grows the chain, scores and buys time; a bad one breaks the streak
   * and costs time.
   */
  function submitWord(raw) {
    const word = raw.trim().toUpperCase();
    const needed = requiredLetter();
    const reject = (reason) => {
      state.streak = 0;
      state.timeLeft = Math.max(0, state.timeLeft - GAME.penaltySeconds);
      state.shake = 1;
      setFeedback(reason, 'bad');
      return { ok: false, reason, points: 0 };
    };
    if (word.length < GAME.minWordLength) return reject(`Too short — words need ${GAME.minWordLength}+ letters.`);
    if (word[0] !== needed) return reject(`Must start with ${needed} — the tail letter. Try again!`);
    if (state.used.has(word)) return reject(`${word} is already in the chain!`);
    if (!isWord(word)) return reject(`${word} is not in the word list — try another.`);
    const points = scoreWord(word);
    state.chain.push(word);
    state.used.add(word);
    state.score += points;
    state.streak += 1;
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    if (word.length > state.longest.length) state.longest = word;
    state.timeLeft = Math.min(GAME.maxSeconds, state.timeLeft + GAME.bonusSeconds);
    const mult = streakMultiplier(state.streak);
    const streakNote = mult > 1 ? ` Streak x${mult}!` : '';
    const timeNote = ` +${GAME.bonusSeconds}s`;
    setFeedback(`+${points} — ${word}!${streakNote}${timeNote}`, 'good');
    return { ok: true, reason: '', points };
  }

  /** Advance the clock; the round ends at zero. */
  function update(dt) {
    if (state.screen !== SCREEN_PLAY) return;
    state.elapsed += dt;
    state.timeLeft -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 3);
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      state.won = state.score >= GAME.winTarget;
      state.screen = SCREEN_OVER;
      setFeedback(state.won ? 'You win!' : "Time's up!", state.won ? 'good' : 'bad');
    }
  }

  /** A fair next word for the autopilot: a list word starting with the tail letter. */
  function autopilotWord() {
    const needed = requiredLetter();
    for (let tries = 0; tries < 12; tries += 1) {
      const word = randomWordStartingWith(rng, needed);
      if (word && !state.used.has(word) && word.length >= 4 && word.length <= 7) return word;
    }
    const word = randomWordStartingWith(rng, needed);
    return word && !state.used.has(word) ? word : null;
  }

  return { state, requiredLetter, newGame, submitWord, update, autopilotWord, scoreWord };
}
