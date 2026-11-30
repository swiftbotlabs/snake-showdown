# Snake Showdown

A typing game for kids. Cartoon snakes slither down a jungle path, each carrying a letter or a word. Type it and a bubble carries the snake away, sleepy and harmless.

**Play:** open `index.html` from any static host (no build step, no dependencies, no network after load).

## How it teaches
- **Starts extremely easy:** world 1 begins with only `f` and `j` (the keys with bumps), then adds one home-row pair at a time.
- **Grows step by step:** 5 worlds, 25 levels: home row, top row, bottom row, short words, then long words and short sentences. Every world ends with a boss snake (the king snake) that carries a chain of words.
- **Shows the right finger:** the on-screen keyboard is colour-coded by finger, lights up the next key and names the finger to use ("use your left pointer"). It also works as a tap keyboard on tablets.
- **Kind to beginners:** no game over screen with skulls; a snake that reaches you only pops one of your three bubble shields and slithers home. Mistakes show the right key instead of a penalty.
- **Rewards practice:** 1 to 3 stars per level (3 stars = 90% accuracy and no bites), accuracy and words-per-minute after each level, progress saved in the browser.

## For grown-ups (Settings)
Sound on/off, snake speed (Gentle / Normal / Fast), lower or UPPER case letters, keyboard hints on/off, open all levels, reset progress. No accounts, no ads, no tracking; progress lives only in this browser's localStorage.

## Controls
Type the letter or word on a snake. The first key picks the snake (nearest first), then finish its word. `Esc` pauses. Map: arrow keys + Enter, or tap.

## Files
- `index.html`: page and share metadata
- `game.js`: the whole game (canvas 2D)
- `levels.js`: worlds, levels and word lists (easy to edit for your own word lists)
- `sfx/`: sound effects by Kenney (kenney.nl), CC0, licence files included
- `og.png`: share image

Made for poidh bounty #1573 ("Build a snake battle typing game for kids").

## Licence
Code: MIT (see LICENSE). Sounds: CC0 by Kenney.
