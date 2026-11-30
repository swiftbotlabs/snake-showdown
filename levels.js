// Snake Showdown: worlds and levels. Each world teaches a part of the keyboard, then words.
// A level = a pool of "words" (single letters count as words) + how many snakes + how fast they come.
export const WORLDS = [
  {
    name: 'Home Row Hollow', sky: ['#9be7ff', '#e6fbff'], ground: '#5fbf4a', path: '#d9b26f', leaf: '#2f8f3a',
    tip: 'Rest your fingers on A S D F and J K L. Your thumbs rest on the space bar.',
    levels: [
      { pool: ['f', 'j'], n: 8, speed: 0.55 },
      { pool: ['d', 'k', 'f', 'j'], n: 10, speed: 0.6 },
      { pool: ['s', 'l', 'd', 'k'], n: 10, speed: 0.65 },
      { pool: ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l'], n: 12, speed: 0.7 },
      { boss: true, pool: ['ad', 'as', 'dad', 'sad', 'had', 'lad', 'fall', 'ask', 'gas', 'all', 'add', 'glad', 'flask', 'salad'], n: 6, speed: 0.5 },
    ],
  },
  {
    name: 'Treetop Tangle', sky: ['#ffd3a5', '#fff4e0'], ground: '#4caf50', path: '#c99a5b', leaf: '#1f7a3a',
    tip: 'Reach UP from the home row for the top letters, then come back home.',
    levels: [
      { pool: ['e', 'i', 'r', 'u'], n: 10, speed: 0.65 },
      { pool: ['t', 'y', 'w', 'o', 'e', 'i'], n: 11, speed: 0.7 },
      { pool: ['q', 'p', 'r', 'u', 't', 'y'], n: 12, speed: 0.72 },
      { pool: ['red', 'toy', 'pet', 'tree', 'pie', 'kite', 'leaf', 'fish', 'jet', 'sky', 'wet', 'top'], n: 10, speed: 0.6 },
      { boss: true, pool: ['tiger', 'parrot', 'paper', 'tower', 'water', 'quiet', 'puppy', 'yellow', 'tree', 'house'], n: 6, speed: 0.45 },
    ],
  },
  {
    name: 'Bubble Swamp', sky: ['#c7b8ff', '#efe9ff'], ground: '#3e9b74', path: '#b49461', leaf: '#1d6b54',
    tip: 'Reach DOWN for the bottom letters: Z X C V B N M.',
    levels: [
      { pool: ['c', 'v', 'n', 'm'], n: 10, speed: 0.68 },
      { pool: ['b', 'x', 'z', 'c', 'v', 'n', 'm'], n: 12, speed: 0.72 },
      { pool: ['cab', 'van', 'man', 'can', 'nap', 'bin', 'box', 'zoo', 'mix', 'fan', 'bun', 'cub'], n: 10, speed: 0.62 },
      { pool: ['moon', 'bean', 'zebra', 'camel', 'mango', 'bunny', 'cabin', 'banana', 'magic'], n: 10, speed: 0.58 },
      { boss: true, pool: ['crocodile', 'bubble', 'swamp', 'buzzing', 'monkey', 'cinnamon', 'amazing', 'brave'], n: 6, speed: 0.42 },
    ],
  },
  {
    name: 'Word River', sky: ['#a8e6ff', '#e9fff9'], ground: '#43a85a', path: '#e0c27a', leaf: '#257a40',
    tip: 'Now whole words! Look at the word, then type it letter by letter.',
    levels: [
      { pool: ['cat', 'dog', 'sun', 'hat', 'bug', 'map', 'cup', 'pig', 'bat', 'hen', 'fox', 'egg', 'owl', 'ant'], n: 12, speed: 0.66 },
      { pool: ['frog', 'duck', 'fish', 'star', 'ship', 'cake', 'bell', 'rain', 'snow', 'lamp', 'boat', 'nest'], n: 12, speed: 0.66 },
      { pool: ['river', 'apple', 'happy', 'smile', 'plant', 'cloud', 'robot', 'tiger', 'grass', 'stone', 'bread'], n: 12, speed: 0.64 },
      { pool: ['the', 'and', 'you', 'can', 'see', 'big', 'run', 'jump', 'play', 'look', 'come', 'help', 'said', 'went'], n: 14, speed: 0.72 },
      { boss: true, pool: ['waterfall', 'butterfly', 'rainbow', 'treasure', 'sunshine', 'pancake', 'dinosaur', 'friendly'], n: 7, speed: 0.4 },
    ],
  },
  {
    name: 'Volcano Peak', sky: ['#ffb199', '#ffe7d6'], ground: '#7a9b3c', path: '#b98852', leaf: '#4f6e22',
    tip: 'The final climb. Keep your eyes on the words, not your fingers!',
    levels: [
      { pool: ['jungle', 'rocket', 'planet', 'castle', 'garden', 'pirate', 'wizard', 'dragon', 'monkey', 'turtle'], n: 12, speed: 0.66 },
      { pool: ['volcano', 'penguin', 'blanket', 'popcorn', 'kitchen', 'giraffe', 'teacher', 'thunder', 'library'], n: 12, speed: 0.62 },
      { pool: ['i can type', 'snakes go home', 'fast fingers', 'good job', 'keep going', 'you are brave', 'jump high'], n: 9, speed: 0.48 },
      { pool: ['adventure', 'chocolate', 'spaceship', 'telescope', 'snowflake', 'basketball', 'crocodile', 'strawberry'], n: 12, speed: 0.6 },
      { boss: true, pool: ['the king snake', 'is very sleepy', 'type to win', 'you did it', 'super typist', 'hooray'], n: 6, speed: 0.36 },
    ],
  },
];

export const SNAKE_COLORS = [
  ['#7ed957', '#4caf50'], ['#ffd166', '#f4a62a'], ['#c792ea', '#8e5bd6'], ['#5ec8f2', '#2b8fd6'],
  ['#ff8fab', '#e8577e'], ['#ffb86b', '#f07c2c'], ['#9be564', '#58a832'],
];

// Which finger types which key (for the keyboard hint colours).
export const FINGER = {
  q: 0, a: 0, z: 0, w: 1, s: 1, x: 1, e: 2, d: 2, c: 2, r: 3, f: 3, v: 3, t: 3, g: 3, b: 3,
  y: 4, h: 4, n: 4, u: 4, j: 4, m: 4, i: 5, k: 5, o: 6, l: 6, p: 7, ' ': 8,
};
export const FINGER_COLORS = ['#ff9aa2', '#ffb347', '#fdfd96', '#77dd77', '#77dd77', '#84b6f4', '#c3a6ff', '#ff9aa2', '#dddddd'];
export const FINGER_NAMES = ['left pinky', 'left ring finger', 'left middle finger', 'left pointer', 'right pointer', 'right middle finger', 'right ring finger', 'right pinky', 'thumb'];
