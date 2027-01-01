// When everything happens. The picture and the sound both read this.
// Every number a caption shows comes from data.json, one stored epoch of the subnet, or from
// the model test written up in the repository (docs/MODEL-TEST.md).
import D from './data.json';
export const FPS = 30;
const game = (id) => D.games.find((g) => g.id === id);
const rate = (id, machine) => { const r = (game(id).machines || []).find((m) => m.id === machine); return r ? r.k : null; };
const luck = (id) => Math.round((D.luck[id].k / D.luck[id].n) * 100);
export const N = { oddball: rate('walker', 'oddball'), tracker: rate('walker', 'tracker'), mover: rate('walker', 'mover'), luck: luck('walker') };
export const SEED = 'film-walker-8', TAP = [[96, 96, 34]];
export const MODEL = { stopped: [5, 6], running: [1, 8], loop: 10.0, round: 6.0, paused: 75, live: 9 };   // docs/MODEL-TEST.md; arXiv 2610.37567
const pots = D.pots || { makers: 0, machines: 0 };
export const COINS = { makers: Math.round(pots.makers * 100), machines: Math.round(pots.machines * 100) }; COINS.burn = 100 - COINS.makers - COINS.machines;
export const NET = D.netuid === null || D.netuid === undefined ? null : D.netuid;

// scene starts, in seconds
export const T = { play: 0, round: 1.5, machines: 11, builder: 24, tries: 25.5, others: 41, subnet: 47, pay: 71, proof: 83, live: 103, honest: 121, end: 135 };
export const TOTAL = 143;

// [from, to, words, small print]
export const CAPTIONS = [
  [T.round + 0.1, 4.55, 'One of these is a person walking. Tap it.'],
  [5.3, 10.2, 'You saw it in about a second.'],
  [11.3, 15.6, 'Three machines played the same round.', 'their screens are shown at five times speed'],
  [16.0, 20.2, `Over 100 rounds they pass ${N.oddball}, ${N.tracker} and ${N.mover}.`],
  [20.5, 23.7, `Tapping anywhere passes ${N.luck}.`],
  [24.3, 29.6, 'Then the model that built this game played it, through a browser.'],
  [29.9, 35.3, `A round lasts ${MODEL.round.toFixed(0)} seconds.`],
  [35.6, 38.6, `One look and one tap took it ${MODEL.loop.toFixed(0)} seconds.`, 'Claude Fable 5.2, screenshots in and clicks out: 7 to 13 seconds over six timed rounds'],
  [38.8, 40.8, `Clock stopped: ${MODEL.stopped[0]} of ${MODEL.stopped[1]}. Clock running: ${MODEL.running[0]} of ${MODEL.running[1]}.`],
  [41.1, 46.6, `Others measured the same gap: ${MODEL.paused}% paused, ${MODEL.live}% at game speed.`, 'Gym-Anything-RT, October 2026: the best model on 100 real-time minigames'],
  [47.2, 52.4, 'So this Bittensor subnet sets a new exam every 72 minutes.'],
  [52.8, 55.8, 'Makers file tiny games. People play them.'],
  [56.1, 60.0, 'Machines play them too.'],
  [60.3, 65.8, 'A game is paid for the gap between them.'],
  [66.2, 70.7, 'A machine is paid for passing a game it had never seen. The game then falls.'],
  [71.3, 76.0, 'One epoch of pay, as 100 coins.'],
  [76.3, 82.4, COINS.burn === 100 ? 'Nobody has played from a seat yet. So nothing is paid: all 100 burn.' : `What nobody earned is burned: ${COINS.burn} of 100.`],
  [83.3, 89.5, 'A play is only a list of taps. Anyone can replay it.'],
  [89.8, 95.6, 'A machine\u2019s rounds are drawn from a block hash. Nobody chooses them.'],
  [96.0, 102.4, 'A copy earns nothing. Neither does a machine filed after the game.', 'thirteen cheats, each carried out: node tools/attacks.mjs'],
  [103.3, 108.8, NET === null ? 'Live on Bittensor testnet.' : `Live on Bittensor testnet: subnet ${NET}.`],
  [109.1, 114.4, 'Scored every half hour, in public.'],
  [114.7, 120.6, 'One command gives anyone the same weights.'],
  [121.3, 127.6, 'Not solved: proving who played. So only invited players move the pay.'],
  [128.0, 134.4, 'Built for labs that need an exam their model has never seen.'],
  [136.6, TOTAL, 'Games only humans can win. For now.', 'insert-human.pages.dev' + (NET === null ? '' : ` · Bittensor testnet, subnet ${NET}`)],
];
