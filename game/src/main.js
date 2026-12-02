// Boot and the one loop: input is read as it arrives, the round advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. The game moves between four screens: title, play, paused and over.
//
// ?seed=N fixes the seed words and the autopilot. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createChain, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './chain.js';
import { createInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const rng = createRandom(seed);
const chain = createChain(rng);
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, chain);
  const best = Math.max(readBest(), chain.state.score);
  let painted = 0;
  function paint() {
    renderer.draw(chain.state, best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, {
    onType(letter) {
      const state = chain.state;
      if (state.screen !== SCREEN_PLAY) return;
      if (state.typed.length < 12) state.typed += letter;
    },
    onBackspace() {
      const state = chain.state;
      if (state.screen === SCREEN_PLAY) state.typed = state.typed.slice(0, -1);
    },
    onEnter() {
      const state = chain.state;
      if (state.screen === SCREEN_PLAY && state.typed.length > 0) {
        chain.submitWord(state.typed);
        state.typed = '';
      } else if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) {
        startGame();
      }
    },
    onConfirm() {
      const state = chain.state;
      if (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER) startGame();
      else if (state.screen === SCREEN_PAUSED) resumeGame();
    },
    onEscape() {
      const state = chain.state;
      if (state.screen === SCREEN_PLAY) pauseGame();
      else if (state.screen === SCREEN_PAUSED) resumeGame();
    },
    onClick(x, y, button) {
      const state = chain.state;
      if (button === 'start' && (state.screen === SCREEN_TITLE || state.screen === SCREEN_OVER)) startGame();
    },
  });
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    chain.newGame();
    accumulator = 0;
    announce(`Playing. The chain starts with ${chain.state.chain[0]}.`);
  }

  function pauseGame() {
    chain.state.screen = SCREEN_PAUSED;
    announce('Paused.');
  }

  function resumeGame() {
    chain.state.screen = SCREEN_PLAY;
    announce('Playing.');
  }

  function endGame() {
    if (chain.state.score > best) {
      best = chain.state.score;
      saveBest(best);
    }
    announce(
      chain.state.won
        ? `You win! Score ${chain.state.score}. Best ${best}.`
        : `Time's up. Score ${chain.state.score}. Best ${best}.`,
    );
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (chain.state.screen === SCREEN_PLAY) {
      while (accumulator >= STEP && chain.state.screen === SCREEN_PLAY) {
        chain.update(STEP);
        accumulator -= STEP;
      }
      if (chain.state.screen === SCREEN_OVER) endGame();
    } else {
      accumulator = 0;
    }
    renderer.draw(chain.state, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && chain.state.screen === SCREEN_PLAY) pauseGame();
  });

  announce('Wordtail. Press Space or click Start to play.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
