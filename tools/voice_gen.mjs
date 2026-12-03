// prints JSON {key: text} for every target in levels.js (letters get the finger, words/sentences are read as-is)
import { WORLDS, FINGER, FINGER_NAMES } from '../levels.js';
const out = {};
for (const w of WORLDS) for (const l of w.levels) for (const p of l.pool) {
  if (p.length === 1) out['l_' + p] = `${p.toUpperCase()}. ${FINGER_NAMES[FINGER[p]].replace(/^./, c => c.toUpperCase())}.`;
  else out['w_' + p.replace(/ /g, '_')] = p.length > 12 ? p + '.' : p + '!';
}
for (const ch of 'abcdefghijklmnopqrstuvwxyz') if (!out['l_' + ch]) out['l_' + ch] = `${ch.toUpperCase()}. ${FINGER_NAMES[FINGER[ch]].replace(/^./, c => c.toUpperCase())}.`;
out['p_space'] = 'Space bar. Use your thumb.';
['Great job!', 'You got it!', 'Super typing!', 'Here comes the boss snake!'].forEach((t, i) => out['x_' + i] = t);
console.log(JSON.stringify(out));
