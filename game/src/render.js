// Everything the player sees, painted on one canvas: the title screen with the rules,
// the round in progress with the chain, the clock and the feedback, and the end of a
// round. The playfield is a fixed 1280x720 logical area, scaled to the window.
import { BUTTONS, FIELD, FONT, GAME, PALETTE, rankFor, streakMultiplier } from './config.js';
import { LETTER_VALUES } from './config.js';
import { WORDS_BY_LETTER } from './words.js';
import { SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './chain.js';

const DECOR_LETTERS = [
  { ch: 'W', x: 60, y: 130, size: 150 }, { ch: 'O', x: 1120, y: 180, size: 170 },
  { ch: 'R', x: 90, y: 640, size: 130 }, { ch: 'D', x: 1150, y: 620, size: 140 },
  { ch: 'T', x: 620, y: 60, size: 110 }, { ch: 'A', x: 300, y: 700, size: 100 },
  { ch: 'I', x: 980, y: 40, size: 90 }, { ch: 'L', x: 900, y: 700, size: 110 },
];

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function rr(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function text(str, x, y, size, color, weight = 700, align = 'left') {
    ctx.fillStyle = color;
    ctx.font = `${weight} ${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    rr(x, y, w, h, 16);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  /** One letter tile; rare letters (value 5+) are gold, the rest cream. */
  function tile(letter, x, y, size, highlight = false) {
    const value = LETTER_VALUES[letter] ?? 1;
    rr(x, y, size, size, size * 0.18);
    ctx.fillStyle = highlight ? PALETTE.gold : value >= 5 ? '#f7dc7d' : PALETTE.tile;
    ctx.fill();
    if (highlight) {
      ctx.strokeStyle = '#fff3c4';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.tileInk;
    ctx.font = `800 ${Math.round(size * 0.58)}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + size / 2, y + size / 2 + 1);
    if (size >= 34) {
      ctx.font = `700 ${Math.round(size * 0.2)}px ${FONT}`;
      ctx.fillStyle = '#6b5f3f';
      ctx.textAlign = 'right';
      ctx.fillText(String(value), x + size - 5, y + size - 7);
    }
  }

  /** A word as a row of tiles; returns its width. The first letter can glow gold. */
  function wordTiles(word, x, y, size, glowFirst = false, glowLast = false) {
    const gap = Math.max(3, Math.round(size * 0.1));
    let cx = x;
    for (let i = 0; i < word.length; i += 1) {
      const highlight = (glowFirst && i === 0) || (glowLast && i === word.length - 1);
      tile(word[i], cx, y, size, highlight);
      cx += size + gap;
    }
    return cx - gap - x;
  }

  function button(rect, label, accent = false) {
    rr(rect.x, rect.y, rect.w, rect.h, 14);
    ctx.fillStyle = accent ? PALETTE.gold : PALETTE.teal;
    ctx.fill();
    ctx.fillStyle = PALETTE.tileInk;
    ctx.font = `800 26px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  }

  function backdrop() {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, '#12262a');
    grad.addColorStop(1, PALETTE.backdrop);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.font = `800 100px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const d of DECOR_LETTERS) {
      ctx.font = `800 ${d.size}px ${FONT}`;
      ctx.fillText(d.ch, d.x, d.y);
    }
  }

  function drawTitle(state, best) {
    text('WORDTAIL', FIELD.width / 2, 92, 96, PALETTE.gold, 900, 'center');
    text('The last-letter chain game — every word begins where the last one ends.', FIELD.width / 2, 152, 24, PALETTE.ink, 600, 'center');

    panel(140, 186, 1000, 268);
    text('HOW TO PLAY', 170, 216, 22, PALETTE.teal, 800);
    const rules = [
      '1.  The chain starts with a seed word, e.g. APPLE.',
      '2.  Your word must begin with the LAST letter of the word before it:',
      '3.  A valid word scores its letter points x your streak, and buys +4 seconds.',
      '4.  A wrong word costs 3 seconds. Reach 150 points before the clock ends to win!',
    ];
    rules.forEach((rule, i) => text(rule, 170, 252 + i * 34, 22, PALETTE.ink, 600));
    // A chain in action, as tiles, so the twist reads at a glance.
    const sampleY = 392;
    let cx = 170;
    cx += wordTiles('APPLE', cx, sampleY - 19, 38, false, true) + 26;
    text('→', cx, sampleY, 26, PALETTE.gold, 800);
    cx += 34;
    cx += wordTiles('ELEPHANT', cx, sampleY - 19, 38, true, true) + 26;
    text('→', cx, sampleY, 26, PALETTE.gold, 800);
    cx += 34;
    wordTiles('TIGER', cx, sampleY - 19, 38, true, true);
    text('Rare letters pay more:  J 8 · Q 10 · X 8 · Z 10      Streak x2 at 5, x3 at 10', 170, 438, 19, PALETTE.muted, 600);

    text('Type letters, press Enter to play a word · Backspace fixes a typo · Space starts', FIELD.width / 2, 500, 21, PALETTE.muted, 600, 'center');
    text('Click START or press Space — 90 seconds on the clock, +4s per good word.', FIELD.width / 2, 532, 21, PALETTE.muted, 600, 'center');
    button(BUTTONS.start, '▶  START PLAYING', true);
    text(best > 0 ? `Best score: ${best}` : 'No best score yet — set one!', FIELD.width / 2, 692, 20, PALETTE.muted, 600, 'center');
  }

  function statBox(x, label, value, color) {
    panel(x, 18, 200, 62);
    text(label, x + 100, 36, 15, PALETTE.muted, 700, 'center');
    text(value, x + 100, 60, 26, color, 800, 'center');
  }

  function drawPlay(state, best) {
    const time = Math.ceil(state.timeLeft);
    const timeColor = time <= 15 ? PALETTE.coral : PALETTE.ink;
    statBox(40, 'TIME LEFT', `${time}s`, timeColor);
    statBox(280, 'SCORE', String(state.score), PALETTE.gold);
    statBox(520, 'STREAK', `x${streakMultiplier(state.streak)}  (${state.streak})`, PALETTE.teal);
    statBox(760, 'BEST', String(Math.max(best, state.score)), PALETTE.ink);

    // Win-target progress bar.
    const barX = 1000;
    const barW = 240;
    text(`TARGET ${GAME.winTarget}`, barX + barW / 2, 36, 15, PALETTE.muted, 700, 'center');
    rr(barX, 48, barW, 20, 10);
    ctx.fillStyle = '#22383d';
    ctx.fill();
    const fill = Math.min(1, state.score / GAME.winTarget);
    if (fill > 0) {
      rr(barX, 48, Math.max(20, barW * fill), 20, 10);
      ctx.fillStyle = state.score >= GAME.winTarget ? PALETTE.gold : PALETTE.teal;
      ctx.fill();
    }
    text(state.score >= GAME.winTarget ? 'TARGET HIT!' : `${GAME.winTarget - state.score} to win`, barX + barW / 2, 82, 16, state.score >= GAME.winTarget ? PALETTE.gold : PALETTE.muted, 700, 'center');

    // The chain, newest at the bottom.
    text(`THE CHAIN  ·  ${state.chain.length} word${state.chain.length === 1 ? '' : 's'}`, 60, 122, 20, PALETTE.teal, 800);
    const shown = state.chain.slice(-GAME.chainShown);
    const rowH = 52;
    const topY = 142;
    shown.forEach((word, i) => {
      const y = topY + i * rowH;
      const isNewest = i === shown.length - 1;
      if (isNewest) {
        rr(48, y - 6, 700, 46, 10);
        ctx.fillStyle = 'rgba(79,195,161,0.12)';
        ctx.fill();
      }
      ctx.fillStyle = isNewest ? PALETTE.ink : PALETTE.muted;
      ctx.font = `700 17px ${FONT}`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(state.chain.length - shown.length + i + 1).padStart(2, '0'), 60, y + 16);
      wordTiles(word, 100, y, 34, i > 0, isNewest);
    });

    // The next-letter card: the twist, impossible to miss.
    const needed = state.chain[state.chain.length - 1].slice(-1);
    panel(800, 142, 400, 250);
    text('NEXT WORD STARTS WITH', 1000, 178, 19, PALETTE.muted, 700, 'center');
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `900 120px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(needed, 1000, 268);
    const lastWord = state.chain[state.chain.length - 1];
    const examples = (WORDS_BY_LETTER[needed] || [])
      .filter((word) => word.length <= 7 && word !== lastWord)
      .slice(0, 3);
    text(
      examples.length > 0 ? `…like ${needed} is for ${examples.join(', ')}` : `…any word starting with ${needed}`,
      1000,
      348,
      18,
      PALETTE.muted,
      600,
      'center',
    );
    text('First letter links the chain — that is the whole game.', 1000, 376, 16, PALETTE.muted, 600, 'center');

    // The input row: the typed word as tiles, with a cursor.
    const inputY = 560;
    text('YOUR WORD', 60, inputY - 34, 18, PALETTE.teal, 800);
    rr(48, inputY - 26, 700, 76, 14);
    ctx.fillStyle = PALETTE.input;
    ctx.fill();
    ctx.strokeStyle = state.shake > 0 ? PALETTE.coral : PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
    const typed = state.typed;
    let tx = 72;
    for (let i = 0; i < typed.length; i += 1) {
      tile(typed[i], tx, inputY - 6, 44);
      tx += 48;
    }
    if (typed.length < GAME.maxTypedLength) {
      ctx.fillStyle = '#f2ede0';
      const blink = Math.floor(state.elapsed * 2) % 2 === 0;
      if (blink) ctx.fillRect(tx + 4, inputY - 2, 4, 36);
    }
    if (typed.length === 0) text('Type here…', 76, inputY + 12, 22, '#5c726c', 600);

    // Feedback on the last move, green for good, red for bad.
    const age = state.elapsed - state.feedbackAt;
    const alpha = age < 2.2 ? 1 : Math.max(0, 1 - (age - 2.2) / 0.8);
    ctx.globalAlpha = alpha;
    text(
      state.feedback.text,
      60,
      668,
      24,
      state.feedback.kind === 'good' ? PALETTE.teal : state.feedback.kind === 'bad' ? PALETTE.coral : PALETTE.muted,
      700,
    );
    ctx.globalAlpha = 1;
    text('Enter plays the word · Backspace fixes it · Esc pauses', 1240, 668, 18, PALETTE.muted, 600, 'right');
  }

  function drawPaused(state) {
    drawPlay(state, 0);
    ctx.fillStyle = 'rgba(10,20,22,0.72)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('PAUSED', FIELD.width / 2, 320, 72, PALETTE.ink, 900, 'center');
    text('Press Space or Esc to keep playing.', FIELD.width / 2, 392, 24, PALETTE.muted, 600, 'center');
  }

  function drawOver(state, best) {
    const won = state.won;
    text(won ? '★  YOU WIN!  ★' : "TIME'S UP", FIELD.width / 2, 108, 72, won ? PALETTE.gold : PALETTE.coral, 900, 'center');
    text(
      won ? `You beat the ${GAME.winTarget}-point target — the chain is yours.` : `So close — ${GAME.winTarget - state.score} points short of the ${GAME.winTarget} target.`,
      FIELD.width / 2, 168, 24, PALETTE.ink, 600, 'center',
    );
    text(`${state.score}`, FIELD.width / 2, 268, 110, PALETTE.gold, 900, 'center');
    text('POINTS', FIELD.width / 2, 330, 20, PALETTE.muted, 700, 'center');
    text(`Rank: ${rankFor(state.score)}`, FIELD.width / 2, 368, 26, PALETTE.teal, 800, 'center');

    panel(290, 404, 700, 130);
    const stats = [
      ['WORDS', `${state.chain.length - 1} played`],
      ['LONGEST', state.longest],
      ['BEST STREAK', `${state.bestStreak} in a row`],
      ['BEST SCORE', String(best)],
    ];
    stats.forEach(([label, value], i) => {
      const x = 290 + i * 175 + 87;
      text(label, x, 436, 15, PALETTE.muted, 700, 'center');
      text(value, x, 470, 22, PALETTE.ink, 800, 'center');
    });
    text(`The chain: ${state.chain.slice(-5).join(' → ')}`, FIELD.width / 2, 508, 19, PALETTE.muted, 600, 'center');
    button(BUTTONS.again, '↻  PLAY AGAIN', true);
    text('Press Space or click Play Again for another round.', FIELD.width / 2, 692, 20, PALETTE.muted, 600, 'center');
  }

  function draw(state, best) {
    // Clear the whole canvas first, so the letterbox bars match the backdrop.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    fit();
    ctx.save();
    if (state.shake > 0) {
      const mag = state.shake * 7;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    backdrop();
    if (state.screen === SCREEN_TITLE) drawTitle(state, best);
    else if (state.screen === SCREEN_PLAY) drawPlay(state, best);
    else if (state.screen === SCREEN_PAUSED) drawPaused(state);
    else if (state.screen === SCREEN_OVER) drawOver(state, best);
    ctx.restore();
  }

  return { draw, resize: fit };
}
