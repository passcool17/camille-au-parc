// Five park levels, rising difficulty. Units: world px, ground top y = 640.
// ground: [x, w, y=640]  plats (one-way wood): [x, y, w]  movers: [x, y, w, ampX, ampY, speed, phase]
// melons: [x, y, via?]  via = 'ramp' | 'seesaw' | 'spring' | 'swing' (reached with that prop; checked in tests)
// enemies: [type, x, minX, maxX, y?]  powers: [kind, x, y]  pets: [kind, x]  signs: [x, tipKey]
// Palettes for the parallax planes (v1.2). Theme 0 copies the reference video's palette (GAME.md).
const BASE = {
  sun: '#fff3b0', sunOn: false, cloud: '#f4f9ff', cloudShade: '#bcd8f2', snow: '#eef6ff',
  rock: '#6f5f56', rockLight: '#9c8b7c', rockDark: '#3e3430', soil: '#7a4a26',
  grass: '#4cc316', grassLight: '#8be04a', grassDark: '#2c8a1c',
  trunk: '#6a3a22', trunkDark: '#3a1d10', trunkLight: '#8a5232', moss: '#3f7a2a', canopy: '#1d5228',
};
export const THEMES = [
  { ...BASE, name: 'morning', pine: '#4e8f7e', hazeTeal: '#7fbfba', skyTop: '#1d6fd8', skyMid: '#4f9eea', skyBot: '#a8d6f6', mtn: '#86afdc', mtnShade: '#6f97c8', haze: '#b4d6f4', hillFar: '#7fbf4e', hillNear: '#5aa83a', tree: ['#4f9a2c', '#93cc3a', '#1f5a26'], bush: '#5aaa2a', bushLight: '#a6d93a', bushDark: '#22602a', fog: 0.14 , grass: '#6ccc1e', grassLight: '#aee84e', grassDark: '#3a961a'},
  { ...BASE, name: 'noon', pine: '#559684', hazeTeal: '#8cc8c2', skyTop: '#2a80e6', skyMid: '#62b0f0', skyBot: '#bfe4fb', mtn: '#93bbe4', mtnShade: '#789fcf', haze: '#c3e1f8', hillFar: '#86c452', hillNear: '#62ae3e', tree: ['#56a22e', '#9ad23e', '#245e28'], bush: '#60b02c', bushLight: '#aede40', bushDark: '#26662c', fog: 0.1 , grass: '#72d020', grassLight: '#b4ec52', grassDark: '#3e9a1c'},
  { ...BASE, name: 'afternoon', pine: '#6f8f6e', hazeTeal: '#b9c9b0', skyTop: '#3a7fd6', skyMid: '#7db4e8', skyBot: '#ffe0b4', mtn: '#a7b4d4', mtnShade: '#8a98bf', haze: '#f1d9c0', cloud: '#fff6ea', cloudShade: '#e9cdb4', hillFar: '#9cc45a', hillNear: '#7ab446', tree: ['#64a032', '#a8d046', '#2f6a28'], bush: '#6aaa30', bushLight: '#b6dc48', bushDark: '#30682a', fog: 0.14 },
  { ...BASE, name: 'autumn', pine: '#7a7a5a', hazeTeal: '#c9c0a8', skyTop: '#4d86cc', skyMid: '#86b2df', skyBot: '#ffd7a6', mtn: '#a9b2cf', mtnShade: '#8d95b6', haze: '#ecd4bc', cloud: '#fff4e6', cloudShade: '#e6c9ae', hillFar: '#c9b470', hillNear: '#b49450', tree: ['#d9632c', '#f2a43a', '#9a3a1c'], bush: '#c4682c', bushLight: '#f0a63e', bushDark: '#7e3c1a', grass: '#9cb83a', grassLight: '#cce05a', grassDark: '#6a7f22', canopy: '#8a3a1c', fog: 0.16 },
  { ...BASE, name: 'sunset', pine: '#4f5e6a', hazeTeal: '#a08a9e', sunOn: true, sun: '#ffd7a0', skyTop: '#3a4a99', skyMid: '#8a6fb0', skyBot: '#ffa77a', mtn: '#9a86b0', mtnShade: '#7a6a96', haze: '#e7a7a4', cloud: '#ffd9c8', cloudShade: '#d99aa0', snow: '#ffe6e0', rock: '#6e5a66', rockLight: '#8f7680', rockDark: '#4a3a46', hillFar: '#7e9a7a', hillNear: '#5e8a64', tree: ['#3f6f4f', '#5f9058', '#244a36'], bush: '#3f7a46', bushLight: '#6fa45a', bushDark: '#24502f', grass: '#6aa84a', grassLight: '#9ccc6a', grassDark: '#3e7030', canopy: '#1f3f2c', fog: 0.2 },
];

export const LEVELS = [
  {
    id: 1, key: 'l1', theme: 0, width: 3800, spawn: 120, goal: 3620, par: [95, 62],
    ground: [[0, 1150], [1290, 1000], [2430, 1370]],
    plats: [[520, 520, 180], [790, 410, 170], [1420, 520, 190], [1700, 420, 170], [2600, 520, 190], [2880, 420, 170]],
    movers: [],
    melons: [[380, 590], [610, 470], [875, 360], [1220, 540], [1515, 470], [1785, 370], [2690, 470], [2965, 370], [3300, 590]],
    enemies: [['goose', 1950, 1800, 2250], ['goose', 3150, 3000, 3450], ['hedgehog', 3420, 3360, 3520]],
    extra: [['goose', 1000, 900, 1120]],
    powers: [['skate', 1600, 590]],
    swings: [], ramps: [], seesaws: [], springs: [],
    checkpoints: [1900], life: null,
    pets: [['cat-orange', 300], ['dog', 3480]],
    signs: [[180, 'tipStomp'], [1360, 'tipDrop']],
  },
  {
    id: 2, key: 'l2', theme: 1, width: 4600, spawn: 120, goal: 4450, par: [130, 88],
    ground: [[0, 1300], [1600, 1100], [2850, 500, 560], [3350, 1250]],
    plats: [[500, 520, 180], [780, 420, 160], [1050, 330, 150], [1800, 520, 180], [2080, 420, 170], [2400, 520, 170], [3000, 430, 180], [3300, 330, 160], [3700, 520, 190], [3980, 420, 170]],
    movers: [[2590, 470, 130, 70, 0, 1.0, 0]],
    melons: [[420, 590], [590, 470], [860, 370], [1125, 280], [1450, 470, 'swing'], [1900, 470], [2160, 370], [2470, 470], [2655, 420], [2950, 510], [3080, 380], [3380, 280], [3780, 470], [4060, 370], [4300, 590]],
    enemies: [['hedgehog', 900, 820, 1150], ['goose', 1950, 1700, 2300], ['hedgehog', 3550, 3420, 3700], ['goose', 4150, 3900, 4380]],
    extra: [['squirrel', 3150, 2900, 3330]],
    powers: [['feather', 2250, 590], ['clover', 3460, 590]],
    swings: [1450], ramps: [], seesaws: [], springs: [],
    checkpoints: [1700, 3400], life: null,
    pets: [['cat-tux', 650], ['cat-orange', 3200]],
    signs: [[300, 'tipCats'], [1180, 'tipSwing']],
  },
  {
    id: 3, key: 'l3', theme: 2, width: 5000, spawn: 120, goal: 4820, par: [140, 95],
    ground: [[0, 1500], [1650, 1450], [3250, 1750]],
    plats: [[420, 520, 170], [700, 420, 160], [1330, 300, 200], [2350, 280, 170], [2600, 520, 180], [2880, 420, 170], [3400, 520, 180], [3700, 420, 170], [4400, 520, 180]],
    movers: [[3950, 420, 140, 110, 0, 1.1, 0]],
    melons: [[350, 590], [505, 470], [780, 370], [1430, 250, 'ramp'], [1575, 560], [1850, 590], [2435, 230, 'seesaw'], [2690, 470], [2965, 370], [3175, 560], [3490, 470], [3785, 370], [4020, 370], [4250, 590], [4490, 470], [4700, 590]],
    enemies: [['squirrel', 1900, 1700, 2100], ['goose', 2750, 2500, 3000], ['squirrel', 3600, 3400, 3900], ['hedgehog', 4300, 4180, 4520]],
    extra: [['goose', 1200, 1000, 1400], ['bee', 3800, 3650, 4000, 330]],
    powers: [['skate', 600, 590], ['skate', 3320, 590], ['clover', 2965, 300]],
    swings: [], ramps: [[1100, 1]], seesaws: [2200], springs: [],
    checkpoints: [1700, 3300], life: [2965, 250],
    pets: [['dog', 4880]],
    signs: [[950, 'tipRamp'], [2040, 'tipSeesaw']],
  },
  {
    id: 4, key: 'l4', theme: 3, width: 5400, spawn: 120, goal: 5250, par: [150, 105],
    ground: [[0, 900], [900, 500, 560], [1400, 450, 480], [1850, 400, 560], [2400, 700], [3100, 500, 560], [3600, 400, 480], [4180, 1220]],
    plats: [[300, 520, 170], [600, 420, 150], [1100, 250, 170], [1600, 350, 160], [1900, 250, 150], [2550, 520, 170], [2800, 410, 160], [3300, 430, 170], [3550, 320, 150], [3780, 350, 160], [4400, 520, 170], [4650, 410, 160], [4900, 300, 150]],
    movers: [],
    melons: [[450, 470], [675, 370], [1185, 200, 'spring'], [1050, 510], [1680, 300], [1975, 200], [2100, 510], [2325, 560], [2635, 470], [2880, 360], [3385, 380], [3625, 270], [3860, 300], [4090, 440], [4485, 470], [4730, 360], [4975, 250]],
    enemies: [['goose', 600, 420, 850], ['bee', 1720, 1560, 1900, 420], ['frog', 2650, 2450, 2950], ['hedgehog', 3200, 3120, 3560], ['bee', 3450, 3300, 3650, 380], ['frog', 4500, 4300, 4800], ['bee', 4700, 4550, 4900, 330]],
    extra: [['squirrel', 1950, 1870, 2230], ['goose', 5050, 4900, 5200]],
    powers: [['acorn', 2450, 590], ['feather', 3700, 430]],
    swings: [], ramps: [], seesaws: [], springs: [[1250]],
    checkpoints: [1450, 3150], life: [4975, 170],
    pets: [['cat-tux', 5150]],
    signs: [[1000, 'tipSpring']],
  },
  {
    id: 5, key: 'l5', theme: 4, width: 6000, spawn: 120, goal: 5820, par: [175, 125],
    ground: [[0, 1250], [1550, 1000], [2700, 600, 560], [3300, 900], [4350, 1650]],
    plats: [[400, 520, 170], [900, 300, 180], [1700, 520, 170], [1980, 420, 160], [2750, 450, 170], [3050, 350, 160], [3400, 520, 170], [3850, 280, 170], [4500, 520, 170], [4780, 420, 160], [5060, 320, 150], [5300, 230, 160]],
    movers: [[2200, 450, 140, 110, 0, 1.2, 0], [4220, 500, 120, 0, 90, 1.1, 0]],
    melons: [[480, 470], [985, 250, 'ramp'], [1400, 470, 'swing'], [1780, 470], [2060, 370], [2270, 400], [2625, 520], [2830, 400], [3125, 300], [3480, 470], [3935, 230, 'seesaw'], [4280, 440], [4580, 470], [4860, 370], [5135, 270], [5380, 180], [5700, 590], [3700, 590]],
    enemies: [['goose', 520, 350, 640], ['hedgehog', 1900, 1700, 2100], ['squirrel', 2400, 2250, 2520], ['goose', 3000, 2750, 3250], ['hedgehog', 3450, 3350, 3600], ['bee', 4000, 3850, 4150, 380], ['frog', 4650, 4400, 4900], ['bee', 5150, 5000, 5300, 330], ['goose', 5550, 5400, 5780]],
    extra: [['squirrel', 1200, 1000, 1240], ['bee', 2500, 2300, 2650, 380], ['hedgehog', 5000, 4880, 5150]],
    powers: [['skate', 300, 590], ['feather', 2000, 370], ['clover', 3320, 590], ['acorn', 4450, 590]],
    swings: [1400], ramps: [[700, 1]], seesaws: [3700], springs: [[5200]],
    checkpoints: [1650, 3350, 4450], life: [3125, 210],
    pets: [['cat-tux', 160], ['cat-orange', 4720], ['dog', 5900]],
    signs: [[1200, 'tipGoal']],
  },
];

/** Ground top y at x (null over a pit). */
export function groundAt(level, x) {
  for (const [gx, gw, gy = 640] of level.ground) if (x >= gx && x <= gx + gw) return gy;
  return null;
}
