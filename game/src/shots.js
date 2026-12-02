// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules
// forward from a fresh round for a fixed number of steps, steered by a simple
// autopilot (a fair word from the list for the tail letter, every second or so), so
// the frame is what a short game really looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './chain.js';

const SAMPLE = 1 / 30;
const PLAY_SECONDS = 22;
const WORD_EVERY_SECONDS = 1.1;
const END_PLAY_SECONDS = 25;
const END_LIMIT_SECONDS = 140;

/** Play the round forward, submitting an autopilot word every `every` seconds. */
function playForward(chain, seconds, every, submitUntil) {
  let nextWordAt = 1.0;
  let lastSubmit = null;
  for (let t = 0; t < seconds; t += SAMPLE) {
    chain.update(SAMPLE);
    if (chain.state.screen !== SCREEN_PLAY) break;
    if (t >= nextWordAt && t <= submitUntil) {
      const word = chain.autopilotWord();
      if (word) lastSubmit = chain.submitWord(word);
      nextWordAt = t + every;
    }
  }
  return lastSubmit;
}

/**
 * Set `chain` to the named scene (start, play or end; any other name is start) and
 * return the screen to draw over it.
 */
export function stageShot(name, chain) {
  chain.newGame('APPLE');
  if (name !== 'play' && name !== 'end') {
    chain.state.screen = SCREEN_TITLE;
    chain.state.chain = [];
    return { screen: SCREEN_TITLE };
  }
  if (name === 'play') {
    playForward(chain, PLAY_SECONDS, WORD_EVERY_SECONDS, PLAY_SECONDS);
    // Leave a word half-typed, as a player mid-thought, over the last success.
    const next = chain.autopilotWord();
    if (next) chain.state.typed = next.slice(0, 4);
    return { screen: SCREEN_PLAY };
  }
  // end: play well for a while, then stop answering while the clock runs out.
  playForward(chain, END_LIMIT_SECONDS, WORD_EVERY_SECONDS, END_PLAY_SECONDS);
  chain.update(STEP);
  return { screen: chain.state.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
}
