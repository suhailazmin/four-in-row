// Disc sets and themes, and the window for choosing them.

// ----- Discs and themes -----

// In the code the players are always 'red' and 'yellow'. A disc set changes how they look
// and the names people see. All pictures are small SVG drawings, 100 wide and 100 high.
const picture = (drawing, width = 100, height = 100, fit = 'xMidYMid') => 'url("data:image/svg+xml,'
  + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}"
    preserveAspectRatio="${fit} slice">${drawing}</svg>`) + '") center / 100% 100%';
const fill = color => `<rect width="100" height="100" fill="${color}"/>`;
const dot = (x, y, r, color) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}"/>`;
const shape = (path, color) => `<path d="${path}" fill="${color}"/>`;
const line = (path, color, width) =>
  `<path d="${path}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const spin = (count, drawing) => Array.from({ length: count }, (_, i) =>
  `<g transform="rotate(${i * 360 / count} 50 50)">${drawing}</g>`).join('');

const DISCS = {
  classic: { name: 'Classic', red: ['Orange', fill('#f97316') + shape('M50 14Q54 46 86 50 54 54 50 86 46 54 14 50 46 46 50 14Z', '#172554')],
    yellow: ['Yellow', fill('#facc15') + '<circle cx="50" cy="50" r="25" fill="none" stroke="#172554" stroke-width="9"/>'] },
  space: { name: 'Sun & Moon',
    red: ['Sun', fill('#f28a1c') + spin(12, shape('M43 24 50 5 57 24Z', '#ffd84d')) + dot(50, 50, 25, '#ffe88a')],
    yellow: ['Moon', fill('#2c3566') + shape('M62 16A35 35 0 1 0 82 66A30 30 0 0 1 62 16Z', '#e8ecff')
      + dot(74, 32, 4, '#fff') + dot(84, 48, 2.5, '#fff')] },
  animals: { name: 'Cat & Frog',
    red: ['Cat', fill('#2b7a8c') + shape('M22 18 48 36 26 56ZM78 18 52 36 74 56Z', '#f28c38')
      + '<ellipse cx="50" cy="56" rx="30" ry="26" fill="#f28c38"/>' + dot(38, 52, 5, '#222') + dot(62, 52, 5, '#222')
      + shape('M45 61H55L50 67Z', '#ffd0d0') + line('M50 67V71M42 73Q46 76 50 71Q54 76 58 73', '#222', 2.5)
      + line('M30 64 14 61M30 69 15 73M70 64 86 61M70 69 85 73', '#fff', 2)],
    yellow: ['Frog', fill('#f9d9e6') + dot(32, 34, 14, '#3f9b45') + dot(68, 34, 14, '#3f9b45')
      + '<ellipse cx="50" cy="58" rx="36" ry="26" fill="#3f9b45"/>' + dot(32, 33, 8, '#fff') + dot(68, 33, 8, '#fff')
      + dot(33, 34, 4, '#222') + dot(67, 34, 4, '#222') + line('M28 60Q50 80 72 60', '#17451b', 4)] },
  fruit: { name: 'Fruit',
    red: ['Melon', fill('#25793a') + dot(50, 50, 42, '#e6f5cf') + dot(50, 50, 37, '#ee4759')
      + spin(7, '<ellipse cx="50" cy="28" rx="3" ry="5" fill="#2b1414"/>')],
    yellow: ['Orange', fill('#ef7d10') + dot(50, 50, 42, '#fff1d6') + spin(8, shape('M50 45 38 16A37 37 0 0 1 62 16Z', '#ffa62b'))] },
  coins: { name: 'Coins',
    red: ['Gold', fill('#a86d08') + dot(50, 50, 42, '#f3c23b')
      + shape('M50 20 58 40 80 41 63 55 69 76 50 64 31 76 37 55 20 41 42 40Z', '#a86d08')],
    yellow: ['Silver', fill('#5d6878') + dot(50, 50, 42, '#d5dbe4')
      + shape('M24 34 38 48 50 28 62 48 76 34 70 70H30Z', '#5d6878')] },
  sweets: { name: 'Sweets',
    red: ['Donut', fill('#dba45c') + dot(50, 50, 43, '#ff74b1')
      + spin(9, line('M47 17 53 21', '#fff', 4)) + spin(6, line('M50 29V34', '#7a35c9', 4)) + dot(50, 50, 14, '#7a4a22')],
    yellow: ['Cookie', fill('#a5662a') + dot(50, 50, 45, '#dca25a')
      + [[34, 30, 7], [62, 26, 6], [74, 50, 7], [50, 50, 7], [28, 58, 6], [44, 76, 7], [66, 72, 6]]
        .map(chip => dot(...chip, '#4a2713')).join('')] },
  sports: { name: 'Sports',
    red: ['Basketball', fill('#e06a1f') + line('M50 0V100M0 50H100M16 8Q44 50 16 92M84 8Q56 50 84 92', '#3a1a08', 5)],
    yellow: ['Tennis ball', fill('#c9e03a') + line('M22 2Q50 50 22 98M78 2Q50 50 78 98', '#fff', 7)] },
  spooky: { name: 'Spooky',
    red: ['Pumpkin', fill('#ee7a16') + line('M50 0V100M26 4Q10 50 26 96M74 4Q90 50 74 96', '#c85c08', 4)
      + shape('M24 46 34 28 44 46ZM56 46 66 28 76 46ZM20 58 32 64 40 58 50 65 60 58 68 64 80 58Q70 84 50 84T20 58Z', '#331505')],
    yellow: ['Ghost', fill('#4b3b78') + shape('M24 82V46A26 26 0 0 1 76 46V82L67 74 58 82 50 74 42 82 33 74Z', '#fff')
      + dot(41, 46, 5, '#221a3a') + dot(59, 46, 5, '#221a3a') + dot(50, 59, 5, '#221a3a')] },
  elements: { name: 'Fire & Ice',
    red: ['Fire', fill('#6d1212') + shape('M52 10Q80 38 76 62A26 26 0 0 1 24 62Q24 46 36 34 38 44 44 46 42 26 52 10Z', '#ff7a1a')
      + shape('M51 46Q66 60 62 72A12 12 0 0 1 38 72Q38 60 51 46Z', '#ffe066')],
    yellow: ['Ice', fill('#d9f2ff') + spin(6, line('M50 50V16M42 22 50 30 58 22', '#1c74b8', 5))] },
  shapes: { name: 'Heart & Star',
    red: ['Heart', fill('#ffd3df') + shape('M50 82C10 54 16 24 34 24 44 24 50 34 50 38 50 34 56 24 66 24 84 24 90 54 50 82Z', '#d81e50')],
    yellow: ['Star', fill('#2a2f6b') + shape('M50 14 60 38 86 40 66 57 72 83 50 69 28 83 34 57 14 40 40 38Z', '#ffd43b')] },
  bugs: { name: 'Bugs',
    red: ['Ladybug', fill('#d92b2b') + shape('M0 0H100V30Q50 46 0 30Z', '#1c1c1c') + line('M50 36V100', '#1c1c1c', 5)
      + dot(28, 54, 8, '#1c1c1c') + dot(72, 54, 8, '#1c1c1c') + dot(34, 78, 7, '#1c1c1c') + dot(66, 78, 7, '#1c1c1c')
      + dot(36, 22, 6, '#fff') + dot(64, 22, 6, '#fff')],
    yellow: ['Bee', fill('#bfe6ff') + '<ellipse cx="38" cy="32" rx="12" ry="19" fill="#fff"/><ellipse cx="62" cy="32" rx="12" ry="19" fill="#fff"/>'
      + '<ellipse cx="50" cy="60" rx="34" ry="23" fill="#ffc61a"/>' + line('M46 40V80M62 42V78', '#2a1d05', 8) + dot(28, 56, 4, '#2a1d05')] },
  food: { name: 'Food',
    red: ['Pizza', fill('#c9883a') + dot(50, 50, 42, '#ffd35c') + [[34, 32], [64, 28], [74, 54], [50, 52], [28, 60], [54, 78]]
      .map(([x, y]) => dot(x, y, 8, '#c8321f')).join('') + line('M46 38 52 34M62 66 67 70M36 74 40 80', '#3f8f3a', 5)],
    yellow: ['Sushi', fill('#17332b') + dot(50, 50, 39, '#fff') + '<rect x="32" y="32" width="36" height="36" rx="8" fill="#ff8358"/>'
      + line('M36 46 46 36M36 60 60 36M44 66 66 44', '#ffc2a8', 3)] },
  robots: { name: 'Robot & Alien',
    red: ['Robot', fill('#e2632b') + line('M50 28V16', '#e8edf3', 5) + dot(50, 14, 5, '#ffe066')
      + '<rect x="22" y="28" width="56" height="48" rx="8" fill="#e8edf3"/><rect x="30" y="38" width="14" height="14" fill="#1f3550"/><rect x="56" y="38" width="14" height="14" fill="#1f3550"/>'
      + line('M34 64H66', '#1f3550', 6)],
    yellow: ['Alien', fill('#3a2470') + shape('M50 14C84 14 86 48 50 88 14 48 16 14 50 14Z', '#8ee05a')
      + '<ellipse cx="36" cy="46" rx="8" ry="13" fill="#15102b" transform="rotate(-25 36 46)"/><ellipse cx="64" cy="46" rx="8" ry="13" fill="#15102b" transform="rotate(25 64 46)"/>'] },
  sea: { name: 'Crab & Fish',
    red: ['Crab', fill('#f7e0b0') + line('M28 58 12 50M28 66 12 70M72 58 88 50M72 66 88 70M34 48 24 34M66 48 76 34', '#d63a24', 5)
      + dot(22, 28, 10, '#d63a24') + dot(78, 28, 10, '#d63a24') + shape('M22 14 22 28 32 20ZM78 14 78 28 68 20Z', '#f7e0b0')
      + '<ellipse cx="50" cy="62" rx="28" ry="19" fill="#d63a24"/>' + dot(42, 56, 4, '#fff') + dot(58, 56, 4, '#fff')],
    yellow: ['Fish', fill('#1273a8') + shape('M12 50Q40 18 68 46L88 28V72L68 54Q40 82 12 50Z', '#ffd23f') + dot(30, 46, 5, '#12324a')
      + line('M46 36Q54 50 46 64', '#e08b12', 5)] },
  garden: { name: 'Flower & Leaf',
    red: ['Flower', fill('#7c2f8f') + spin(6, '<ellipse cx="50" cy="26" rx="12" ry="17" fill="#ffb3dc"/>') + dot(50, 50, 13, '#ffd43b')],
    yellow: ['Leaf', fill('#e6f3c4') + shape('M82 16Q86 74 40 78 18 78 20 56 26 18 82 16Z', '#3f8f2f') + line('M16 86 66 32M42 58V42M42 58H58', '#e6f3c4', 4)] },
};

// Colours and background drawing of each theme. Classic uses the colours in the CSS,
// which also picks one of its four room drawings: see applyItems.
const scene = drawing => picture(drawing, 400, 800, 'xMidYMax');
const fade = (...colors) => `<linearGradient id="g" x2="0" y2="1">${colors.map((color, i) =>
  `<stop offset="${i / (colors.length - 1)}" stop-color="${color}"/>`).join('')}</linearGradient>
  <rect width="400" height="800" fill="url(#g)"/>`;
// The same drawing at many places: [x, y, size].
const scatter = (places, drawing) => places.map(([x, y, size]) =>
  `<g transform="translate(${x} ${y}) scale(${size})">${drawing}</g>`).join('');
const SPOTS = [[30, 60, 1], [95, 180, .6], [350, 95, .8], [300, 30, .5], [180, 40, .7], [20, 300, .7], [385, 260, 1],
  [60, 430, .5], [340, 420, .7], [200, 210, .5], [15, 560, .9], [385, 590, .6], [130, 520, .6], [260, 560, .8], [250, 330, .5]];

// The Classic room: flat shapes in a mid-century style, by day and by night.
const DAY = { wall: '#f8fafc', panel: '#e3eafb', dark: '#172554', blue: '#2563eb', orange: '#f97316', yellow: '#facc15',
  pale: '#fff', grey: '#64748b', floor: '#fbd65a', sky: '#fdba74', low: '#f97316', sun: '#facc15', hill: '#2563eb', near: '#172554', glow: .45 };
const NIGHT = { wall: '#0f172a', panel: '#17233f', dark: '#3b5590', blue: '#2563eb', orange: '#f97316', yellow: '#facc15',
  pale: '#f8fafc', grey: '#64748b', floor: '#1e293b', sky: '#172554', low: '#1e3a8a', sun: '#f8fafc', hill: '#2563eb', near: '#0f172a', glow: .35 };
const box = (x, y, width, height, color, round = 0) =>
  `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${round}" fill="${color}"/>`;
const at = (x, y, size, drawing) => scatter([[x, y, size]], drawing);
// Printed-paper grain: a tile of small dots, used as a colour for the shaded side of things.
const GRAIN = `<pattern id="n" width="40" height="40" patternUnits="userSpaceOnUse">${Array.from({ length: 70 }, (_, i) =>
  dot(i * 23.7 % 40, i * i * 7.3 % 40, .5 + i % 3 * .15, '#0f172a')).join('')}</pattern>`;
const grain = (path, opacity = .3) => `<path d="${path}" fill="url(#n)" opacity="${opacity}"/>`;

const lamp = c => line('M0-900V0', c.dark, 2.5) + `<linearGradient id="l" x2="0" y2="1"><stop stop-color="${c.yellow}" stop-opacity="${c.glow}"/><stop offset="1" stop-color="${c.yellow}" stop-opacity="0"/></linearGradient>`
  + shape('M-52 40H52L92 190H-92Z', 'url(#l)') + dot(0, 40, 15, c.yellow)
  + shape('M-7-6H7L12 12Q44 18 54 40H-54Q-44 18-12 12Z', c.dark);
const clock = c => Array.from({ length: 12 }, (_, i) => `<g transform="rotate(${i * 30})">`
  + line('M0-20V-44', c.dark, 2.5) + dot(0, i % 2 ? -38 : -48, i % 2 ? 3.5 : 5, i % 2 ? c.yellow : c.orange) + '</g>').join('')
  + dot(0, 0, 21, c.blue) + dot(0, 0, 15, c.pale) + line('M0-10V0L7 4', '#172554', 2.5);
const windows = c => box(-8, -8, 206, 286, c.dark) + box(0, 0, 190, 270, c.sky) + box(0, 120, 190, 150, c.low) + dot(120, 130, 42, c.sun)
  + shape('M0 190Q50 140 105 185T190 170V270H0Z', c.hill) + grain('M0 190Q50 140 105 185T190 170V270H0Z')
  + shape('M0 235Q60 205 110 232T190 222V270H0Z', c.near)
  + line('M95 0V270M0 90H190M0 180H190', c.dark, 7) + box(-18, 274, 226, 12, c.orange);
const shelf = c => box(0, 0, 16, 74, c.blue) + box(18, 10, 13, 64, c.grey) + box(33, 4, 18, 70, c.orange) + box(53, 14, 12, 60, c.blue)
  + `<g transform="rotate(-14 84 74)">${box(74, 6, 15, 68, c.yellow)}</g>` + grain('M0 0H16V74H0ZM33 4H51V74H33Z')
  + shape('M112 74Q100 44 120 40T128 74Z', c.orange) + box(-12, 74, 164, 9, c.dark);
const poster = c => box(0, 0, 96, 122, c.dark) + box(7, 7, 82, 108, c.pale) + shape('M7 61A41 41 0 0 1 89 61Z', c.orange)
  + shape('M7 61A41 41 0 0 0 89 61Z', c.blue) + dot(48, 61, 17, c.yellow) + grain('M48 7H89V115H48Z', .2);
const plant = c => line('M0-50V-150M0-80Q-20-100-34-108M0-70Q22-92 36-98', c.dark, 4)
  + shape('M0-128Q-24-168 0-206 24-168 0-128ZM-14-94Q-58-92-72-136-26-136-14-94ZM14-84Q58-82 74-126 26-126 14-84Z', c.blue)
  + grain('M0-128V-206Q24-168 0-128ZM14-84Q58-82 74-126Z') + shape('M-30-60H30L20 0H-20Z', c.orange) + grain('M4-60H30L20 0H4Z', .4);
const sideboard = c => line('M24-44 12 0M176-44 188 0', c.dark, 7) + box(0, -150, 200, 108, c.orange, 5) + box(8, -142, 90, 92, c.yellow)
  + box(102, -142, 90, 42, c.pale) + box(102, -94, 90, 44, c.blue) + dot(88, -96, 4, c.dark) + dot(147, -121, 4, c.dark) + dot(147, -72, 4, c.pale)
  + grain('M60-142H98V-50H60ZM150-94H192V-50H150ZM150-142H192V-100H150Z');
const chair = c => line('M-34-40-50 0M34-40 50 0', c.dark, 6) + shape('M-56-150Q0-196 56-150L46-60H-46Z', c.blue)
  + grain('M6-172Q34-168 56-150L46-60H6Z') + shape('M-66-88Q-66-104-50-100V-62H50V-100Q66-104 66-88L58-34H-58Z', c.dark) + box(-46, -76, 92, 18, c.orange, 8);
const shadow = c => shape('M-40 0H40L120 60H20Z', '#0f172a22');

// Tall for phones: lamps from the top, furniture on the bottom. Wide: furniture on both sides of the game.
const tallRoom = c => picture(at(44, 128, .8, lamp(c)) + at(356, 74, .8, lamp(c)), 400, 800, 'xMidYMin') + ', '
  + picture(`<defs>${GRAIN}</defs>` + box(0, 0, 400, 800, c.wall) + shape('M0 470A200 200 0 0 1 400 470V740H0Z', c.panel)
    + box(0, 740, 400, 60, c.floor) + box(0, 735, 400, 6, c.dark) + at(40, 780, .8, shadow(c)) + at(330, 784, .8, shadow(c))
    + at(16, 782, .95, sideboard(c)) + at(338, 784, .9, plant(c)), 400, 800, 'xMidYMax');
const wideRoom = c => picture(`<defs>${GRAIN}</defs>` + box(0, 0, 1200, 700, c.wall) + shape('M250 610V350A350 350 0 0 1 950 350V610Z', c.panel)
  + box(0, 610, 1200, 90, c.floor) + box(0, 603, 1200, 8, c.dark) + at(120, 90, 1, windows(c)) + at(912, 250, 1, shelf(c)) + at(1058, 112, .9, poster(c))
  + at(980, 120, 1, clock(c)) + at(350, 40, .9, lamp(c)) + at(850, 30, .9, lamp(c))
  + scatter([[90, 640, 1], [260, 640, 1], [920, 640, 1], [1115, 640, 1]], shadow(c))
  + at(90, 644, 1, plant(c)) + at(236, 646, 1.15, chair(c)) + at(874, 644, 1, sideboard(c)) + at(1118, 648, 1, plant(c)),
  1200, 700);

const THEMES = {
  classic: { name: 'Classic' },
  ocean: { name: 'Ocean', mode: 'dark', page: '#0a4668', ink: '#f0faff', card: '#0b3f5e', line: '#4b9cc0', accent: '#7fe3ff',
    board: '#0e7490', edge: '#084c60', hole: '#062c44',
    scene: scene(fade('#0f6a8f', '#0a4668', '#05263d') + scatter(SPOTS, '<circle r="12" fill="#fff1" stroke="#fff4" stroke-width="2"/>')
      + scatter([[70, 640, 1], [320, 690, -1.2]], shape('M0 0Q20-18 44 0L58-11V11L44 0Q20 18 0 0Z', '#ffb14d'))
      + shape('M0 740Q100 700 200 740T400 740V800H0Z', '#0b3a4f')) },
  forest: { name: 'Forest', mode: 'dark', page: '#1f3d2b', ink: '#f3f8ee', card: '#22452f', line: '#5d8a6c', accent: '#b7e08a',
    board: '#7a5230', edge: '#4c3019', hole: '#16281c',
    scene: scene(fade('#1a3529', '#28533f', '#437a60')
      + shape('M0 690Q100 650 200 685T400 665V800H0Z', '#265039')
      + scatter([[30, 670, .7], [95, 655, .55], [165, 665, .75], [240, 675, .55], [305, 665, .7], [370, 655, .6]], shape('M0-150 26-95H12L40-45H18L52 10H8V45H-8V10H-52L-18-45H-40L-12-95H-26Z', '#265039'))
      + scatter([[5, 745, 1], [85, 755, .7], [320, 755, .75], [392, 745, 1.05]], shape('M0-150 26-95H12L40-45H18L52 10H8V45H-8V10H-52L-18-45H-40L-12-95H-26Z', '#0f2418'))
      + shape('M0 760Q100 735 200 762T400 750V800H0Z', '#0f2418')) },
  sunset: { name: 'Sunset', mode: 'dark', page: '#6b2a5c', ink: '#fff4e8', card: '#4a1f4f', line: '#b5688f', accent: '#ffc27a',
    board: '#a83a4e', edge: '#6e2035', hole: '#3a173f',
    scene: scene(fade('#3c1f5c', '#7a2c60', '#b5473f') + dot(200, 660, 90, '#f08a4b')
      + shape('M0 690Q90 620 190 690T400 670V800H0Z', '#4f1d45') + shape('M0 740Q120 690 230 745T400 730V800H0Z', '#33122f')) },
  space: { name: 'Space', mode: 'dark', page: '#0d0b24', ink: '#efecff', card: '#1a1740', line: '#4e4790', accent: '#b6a6ff',
    board: '#4b3aa8', edge: '#2c2170', hole: '#0d0b24',
    scene: scene(fade('#0d0b24', '#1b1446', '#0d0b24') + scatter(SPOTS, dot(0, 0, 2.5, '#fff') + dot(28, 40, 1.5, '#cfc8ff') + dot(-20, 60, 1.5, '#fff'))
      + dot(330, 700, 48, '#7a4bd1') + line('M262 722Q330 742 398 678', '#5a3aa8', 6) + dot(50, 100, 18, '#38306e')) },
  candy: { name: 'Candy', mode: 'light', page: '#ffe4ef', ink: '#5a1838', card: '#fff', line: '#f0a3c4', accent: '#b92a66',
    board: '#c93d7c', edge: '#92265a', hole: '#fff3f8',
    scene: scene(fade('#fff0f6', '#ffe0ec', '#ffd3e6') + scatter(SPOTS, dot(0, 0, 13, '#ffc4dc') + dot(0, 0, 6, '#fff0f6'))
      + scatter([[55, 660, 1], [345, 690, 1.2]], line('M0 0V140', '#fff', 8) + dot(0, 0, 34, '#f58ab5') + dot(0, 0, 22, '#fff') + dot(0, 0, 11, '#f58ab5'))) },
  haunted: { name: 'Haunted', mode: 'dark', page: '#1d1426', ink: '#f6ecff', card: '#2b1d3a', line: '#6a4a86', accent: '#ffa64d',
    board: '#5b2d82', edge: '#351650', hole: '#150d1c',
    scene: scene(fade('#1d1426', '#2f1b42', '#1d1426') + dot(320, 90, 44, '#5c4a6b')
      + scatter([[90, 60, 1], [180, 130, .7], [40, 190, .6]], shape('M0 0Q-12-14-34-8-26 0-26 8-14 2 0 14 14 2 26 8 26 0 34-8 12-14 0 0Z', '#0c0712'))
      + shape('M0 750Q100 700 200 740T400 720V800H0Z', '#0f0916')
      + scatter([[60, 735, 1], [150, 738, .8], [345, 745, 1.1]], shape('M-16 0V-30A16 16 0 0 1 16-30V0Z', '#4a3562'))) },
  wood: { name: 'Wood', mode: 'light', page: '#f1e3cb', ink: '#3b2413', card: '#fffaf0', line: '#c9a878', accent: '#8a4b14',
    board: '#8a5a2f', edge: '#573517', hole: '#f6ecd9',
    scene: scene(fade('#f3e6cf', '#ecdabb') + line('M80 0V800M160 0V800M240 0V800M320 0V800', '#d9c19a', 3)
      + line('M0 210H80M80 520H160M160 120H240M240 640H320M320 330H400', '#d9c19a', 3)
      + scatter(SPOTS, '<ellipse rx="7" ry="16" fill="none" stroke="#dfc8a3" stroke-width="3"/>')) },
  neon: { name: 'Neon', mode: 'dark', page: '#07070f', ink: '#eafcff', card: '#12122a', line: '#3f3f78', accent: '#29e7ff',
    board: '#1b1b45', edge: '#ff2e93', hole: '#07070f',
    scene: scene(fade('#07070f', '#130b2b', '#07070f') + dot(200, 600, 70, '#ff2e9355')
      + '<rect y="600" width="400" height="200" fill="#07070f"/>' + line('M0 600H400M0 625H400M0 660H400M0 705H400M0 765H400M200 600V800M150 600 60 800M250 600 340 800M100 600-80 800M300 600 480 800M50 600-220 800M350 600 620 800', '#29e7ff66', 2)) },
  desert: { name: 'Desert', mode: 'light', page: '#f7dcb0', ink: '#4a2410', card: '#fff6e5', line: '#dca86a', accent: '#a5480f',
    board: '#b5521f', edge: '#7c3410', hole: '#fdeccb',
    scene: scene(fade('#fbe6c0', '#f7d49c', '#f0b978') + dot(330, 110, 40, '#fff3d0')
      + shape('M0 690Q110 630 220 700T400 680V800H0Z', '#e39f58') + shape('M0 750Q140 700 260 755T400 735V800H0Z', '#cf8440')
      + scatter([[50, 735, 1], [350, 740, 1.2]], line('M0 0V-80M0-30H-20V-52M0-42H20V-64', '#5f7a35', 13))) },
  snow: { name: 'Snow', mode: 'light', page: '#e3f1fb', ink: '#14324d', card: '#fff', line: '#a9cbe4', accent: '#1b6fa8',
    board: '#2b6f9e', edge: '#1a4a6c', hole: '#f4faff',
    scene: scene(fade('#eef7fd', '#d9ecf9', '#c3e0f3') + scatter(SPOTS, dot(0, 0, 5, '#fff') + dot(40, 50, 3, '#fff'))
      + shape('M-40 760 90 560 220 760ZM160 760 300 530 440 760Z', '#9cc4df') + shape('M90 560 122 610 100 602 88 618 74 602 58 610ZM300 530 340 596 314 586 298 606 280 586 262 594Z', '#fff')
      + shape('M0 740Q110 710 220 745T400 735V800H0Z', '#fff')) },
  meadow: { name: 'Meadow', mode: 'light', page: '#dff3d0', ink: '#1f3d17', card: '#fbfff5', line: '#a5cf8a', accent: '#3b7d1e',
    board: '#4a7d2c', edge: '#2f5519', hole: '#f3fbe9',
    scene: scene(fade('#cdeefb', '#e6f6dc', '#cfeab5')
      + scatter([[80, 100, 1], [310, 150, .8]], shape('M-40 14A16 16 0 0 1-22-8 22 22 0 0 1 18-10 14 14 0 0 1 40 14Z', '#fff'))
      + shape('M0 690Q110 640 220 695T400 670V800H0Z', '#a3d47a') + shape('M0 745Q130 705 250 750T400 735V800H0Z', '#7fbd55')
      + scatter([[30, 772, 1], [90, 750, .8], [170, 778, 1], [250, 772, .8], [310, 760, 1], [370, 780, .9]],
        dot(-7, 0, 6, '#fff') + dot(7, 0, 6, '#fff') + dot(0, -7, 6, '#fff') + dot(0, 7, 6, '#fff') + dot(0, 0, 5, '#ffc93c'))) },
  city: { name: 'City', mode: 'dark', page: '#141a33', ink: '#eef2ff', card: '#1d2547', line: '#4a5790', accent: '#ffd166',
    board: '#34468c', edge: '#1f2c5e', hole: '#0e1328',
    scene: scene(fade('#141a33', '#2a2f5c', '#3d3566') + scatter(SPOTS.slice(0, 9), dot(0, 0, 2, '#fff')) + dot(70, 90, 26, '#f3ecd0')
      + shape('M0 800V640H50V600H100V670H150V580H210V650H260V610H320V680H360V590H400V800Z', '#1b2146')
      + shape('M0 800V710H40V690H90V740H140V700H190V730H240V680H300V745H350V705H400V800Z', '#0f142c')
      + scatter([[15, 660, 1], [65, 620, 1], [165, 600, 1], [180, 640, 1], [275, 630, 1], [375, 610, 1], [60, 710, 1], [260, 700, 1], [160, 720, 1], [370, 730, 1], [20, 740, 1], [280, 740, 1]],
        '<rect width="8" height="11" fill="#ffd166"/>')) },
  volcano: { name: 'Volcano', mode: 'dark', page: '#2a0f12', ink: '#fff0e6', card: '#3b1619', line: '#8a3f35', accent: '#ff9a4a',
    board: '#8c2a1c', edge: '#571509', hole: '#1c090b',
    scene: scene(fade('#2a0f12', '#45161a', '#2a0f12') + scatter(SPOTS, dot(0, 0, 3, '#ff8a3c') + dot(30, 30, 2, '#ffc14d'))
      + shape('M-20 800 150 560H250L420 800Z', '#160709') + line('M165 562Q150 640 95 780M200 564Q210 660 190 780M235 562Q245 650 300 780', '#ff6a21', 13)
      + shape('M142 572Q150 552 200 552T258 572Q200 586 142 572Z', '#ffb03a')
      + shape('M0 770Q100 745 200 772T400 765V800H0Z', '#ff6a21')) },
  blossom: { name: 'Blossom', mode: 'light', page: '#fdeef3', ink: '#4a1d35', card: '#fffafc', line: '#e5b3c8', accent: '#a83a6b',
    board: '#8f4a6b', edge: '#64304a', hole: '#fff6f9',
    scene: scene(fade('#fff5f8', '#fde8ef', '#f8d7e3') + line('M400 30Q320 50 270 20M345 42Q330 70 300 78M0 720Q70 700 120 730M50 710Q70 680 100 672', '#b08a80', 6)
      + scatter([[275, 22, 1], [330, 48, 1.2], [300, 80, .9], [375, 32, 1], [30, 712, 1.1], [75, 712, 1], [118, 730, .9], [100, 672, 1]],
        dot(0, -9, 7, '#f7a8c4') + dot(9, -3, 7, '#f7a8c4') + dot(5, 8, 7, '#f7a8c4') + dot(-5, 8, 7, '#f7a8c4') + dot(-9, -3, 7, '#f7a8c4') + dot(0, 0, 4, '#fff0b8'))
      + scatter(SPOTS.slice(5), '<ellipse rx="7" ry="4" fill="#f9bfd3" transform="rotate(30)"/>')) },
};
const THEME_COLORS = ['page', 'ink', 'card', 'line', 'accent', 'board', 'edge', 'hole', 'scene'];

let items = { discs: 'classic', theme: 'classic' };

// Light or dark, for the Classic theme. The other themes have their own fixed colours.
const darkDevice = matchMedia('(prefers-color-scheme: dark)');
let shade = '';  // 'light' or 'dark' if the player chose it, or '' to follow the device
const isDark = () => shade ? shade === 'dark' : darkDevice.matches;
darkDevice.addEventListener('change', applyItems);

function switchShade() {
  const next = isDark() ? 'light' : 'dark';
  // The same as the device again? Then follow the device from now on.
  shade = (next === 'dark') === darkDevice.matches ? '' : next;
  save();
  applyItems();
}

const discPicture = (set, color) => picture(DISCS[set][color][1]);
const discName = color => DISCS[items.discs][color][0];
const playerName = color => names[color] || discName(color);  // in two-player games

// Put a theme's colours on an element: the whole page, or one small preview.
function paintTheme(el, theme) {
  for (const name of THEME_COLORS) {
    if (THEMES[theme][name]) el.style.setProperty(`--${name}`, THEMES[theme][name]);
    else el.style.removeProperty(`--${name}`);
  }
  // Text on the accent colour. Classic has its own in the CSS.
  el.style.setProperty('--on-accent', THEMES[theme].card || '');
}

// The cat is a separate drawing in the page, so it can move. In a game on a tall phone it sits on
// the board, in the page itself. Everywhere else it has the same size as the room behind it.
const wideScreen = matchMedia('(orientation: landscape)');
// Wider phones have a bigger board, so they must be taller to have room for the cat.
const tallPhone = matchMedia([[375, 720], [400, 740], [430, 766], [520, 842]]
  .map(([width, height]) => `(max-width: ${width}px) and (min-height: ${height}px)`).join());
function placeCat() {
  const catEl = document.getElementById('cat'), gameEl = document.getElementById('game');
  const onBoard = tallPhone.matches && !gameEl.hidden && items.theme === 'classic';
  // Moved only when needed, because moving it restarts its animations.
  if (onBoard !== gameEl.contains(catEl)) {
    if (onBoard) document.getElementById('board').before(catEl); else document.body.prepend(catEl);
  }
  if (onBoard) {
    catEl.setAttribute('viewBox', '-50 -120 100 120');
    catEl.setAttribute('preserveAspectRatio', 'xMidYMax');
    document.getElementById('cat-place').removeAttribute('transform');
    return;
  }
  catEl.setAttribute('viewBox', wideScreen.matches ? '0 0 1200 700' : '0 0 400 800');
  catEl.setAttribute('preserveAspectRatio', wideScreen.matches ? 'xMidYMid slice' : 'xMidYMax slice');
  document.getElementById('cat-place').setAttribute('transform',
    wideScreen.matches ? 'translate(940 495) scale(.8)' : 'translate(256 784)');
}
for (const screen of [wideScreen, tallPhone]) screen.addEventListener('change', placeCat);

const ROOMS = { day: tallRoom(DAY), night: tallRoom(NIGHT), 'day-wide': wideRoom(DAY), 'night-wide': wideRoom(NIGHT) };
for (const [name, room] of Object.entries(ROOMS)) document.documentElement.style.setProperty(`--${name}`, room);

function applyItems() {
  const root = document.documentElement;
  root.toggleAttribute('data-dark', isDark());
  paintTheme(root, items.theme);
  const shadeButton = document.getElementById('shade');
  shadeButton.hidden = items.theme !== 'classic';
  shadeButton.setAttribute('aria-pressed', isDark());
  document.getElementById('cat').toggleAttribute('hidden', items.theme !== 'classic');
  placeCat();
  root.style.colorScheme = THEMES[items.theme].mode || (isDark() ? 'dark' : 'light');
  root.style.setProperty('--red-disc', discPicture(items.discs, 'red'));
  root.style.setProperty('--yellow-disc', discPicture(items.discs, 'yellow'));
  // The colour of the phone's status bar.
  const page = getComputedStyle(root).getPropertyValue('--page').trim();
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) meta.content = page;
}

const itemsEl = document.getElementById('items');
const itemsForm = itemsEl.querySelector('form');

function buildItems() {
  const addCard = (kind, key, name, preview) => {
    const card = document.createElement('label');
    card.className = 'item';
    card.innerHTML = `<input type="radio" name="${kind}" value="${key}">${preview}<span>${name}</span>`;
    document.getElementById(`${kind}-panel`).append(card);
    return card;
  };
  for (const [key, set] of Object.entries(DISCS)) {
    const card = addCard('discs', key, set.name.replace('&', '&amp;'), '<div class="pair"><i></i><i></i></div>');
    card.querySelectorAll('i').forEach((disc, i) => { disc.style.background = discPicture(key, ['red', 'yellow'][i]); });
  }
  for (const [key, theme] of Object.entries(THEMES)) {
    const card = addCard('theme', key, theme.name,
      '<div class="mini classic-colors"><div><i></i><i></i><i></i><i></i></div></div>');
    paintTheme(card.querySelector('.mini'), key);
  }
}

function showTab(kind) {
  for (const tab of itemsEl.querySelectorAll('[role="tab"]')) {
    const chosen = tab.dataset.kind === kind;
    tab.setAttribute('aria-selected', chosen);
    document.getElementById(`${tab.dataset.kind}-panel`).hidden = !chosen;
  }
  itemsForm.querySelector(`[name="${kind}"]:checked`).closest('.item').scrollIntoView({ block: 'nearest' });
}

function openItems() {
  itemsForm.elements.discs.value = items.discs;
  itemsForm.elements.theme.value = items.theme;
  itemsEl.showModal();
  showTab('discs');
}
