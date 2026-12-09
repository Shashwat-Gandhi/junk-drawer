import { ITEM_IDS } from "./items.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(list, rng) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function specFor(level) {
  if (level < 5) return { piles: 4, typeCount: 3, sets: 3, maxDepth: 3 };
  if (level < 8) return { piles: 5, typeCount: 4, sets: 4, maxDepth: 3 };
  if (level < 12) return { piles: 5, typeCount: 5, sets: 5, maxDepth: 3 };
  if (level < 18) return { piles: 6, typeCount: 6, sets: 6, maxDepth: 3 };
  return { piles: 6, typeCount: 6, sets: 8, maxDepth: 4 };
}

function tutorial(level) {
  if (level === 1) {
    return [
      ["screw", "screw", "screw"],
      ["button", "button", "button"],
    ];
  }
  if (level === 2) {
    return [
      ["button", "screw"],
      ["button", "screw"],
      ["button", "screw"],
    ];
  }
  return null;
}

function countsOk(piles) {
  const counts = new Map();
  for (const pile of piles) {
    for (const type of pile) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  if (!counts.size) return false;
  for (const count of counts.values()) if (count % 3 !== 0) return false;
  return true;
}

function deepest(piles) {
  return piles.reduce((max, pile) => Math.max(max, pile.length), 0);
}

function exposedTriple(piles) {
  const counts = new Map();
  for (const pile of piles) {
    if (!pile.length) continue;
    const type = pile[pile.length - 1];
    counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  for (const count of counts.values()) if (count >= 3) return true;
  return false;
}

function freeStack(piles) {
  return piles.some((pile) => pile.length >= 3 && pile.every((type) => type === pile[0]));
}

// Shuffle triplets into even piles. Matching copies end up buried under other types,
// so the opening is not a stack of ready-made sets.
function deal(spec, rng) {
  const types = shuffle(ITEM_IDS, rng).slice(0, spec.typeCount);
  const bag = [];
  for (let set = 0; set < spec.sets; set++) {
    const type = types[set % types.length];
    bag.push(type, type, type);
  }
  const order = shuffle(bag, rng);
  const piles = Array.from({ length: spec.piles }, () => []);
  for (const type of order) {
    const open = [];
    for (let index = 0; index < piles.length; index++) {
      if (piles[index].length < spec.maxDepth) open.push(index);
    }
    if (!open.length) return null;
    open.sort((a, b) => piles[a].length - piles[b].length || a - b);
    const shortest = piles[open[0]].length;
    const short = open.filter((index) => piles[index].length === shortest);
    piles[short[Math.floor(rng() * short.length)]].push(type);
  }
  return piles.filter((pile) => pile.length);
}

function solvable(piles, maxSlots = 4) {
  const seen = new Set();
  let nodes = 0;

  function dfs(stacks, slots) {
    if (++nodes > 25000) return false;
    if (stacks.every((pile) => pile.length === 0)) return slots.length === 0;
    const key = `${stacks.map((pile) => pile.join(".")).join("|")}#${slots.slice().sort().join(",")}`;
    if (seen.has(key)) return false;
    seen.add(key);

    const options = [];
    for (let index = 0; index < stacks.length; index++) {
      if (!stacks[index].length) continue;
      const type = stacks[index].at(-1);
      const held = slots.filter((slot) => slot === type).length;
      options.push({ index, priority: held === 2 ? 0 : held === 1 ? 1 : 2 });
    }
    options.sort((a, b) => a.priority - b.priority || a.index - b.index);

    for (const option of options) {
      const next = applyTake(stacks, slots, option.index, maxSlots);
      if (!next) continue;
      if (dfs(next.stacks, next.slots)) return true;
    }
    return false;
  }

  return dfs(piles.map((pile) => pile.slice()), []);
}

function applyTake(stacks, slots, index, maxSlots) {
  if (!stacks[index]?.length) return null;
  const type = stacks[index].at(-1);
  const held = slots.filter((slot) => slot === type).length;
  if (held < 2 && slots.length >= maxSlots) return null;
  const nextStacks = stacks.map((pile) => pile.slice());
  nextStacks[index].pop();
  let nextSlots = slots.concat(type);
  if (held + 1 === 3) nextSlots = nextSlots.filter((slot) => slot !== type);
  const buried = nextStacks.some((pile) => pile.length);
  if (nextSlots.length > maxSlots) return null;
  if (nextSlots.length === maxSlots && buried) return null;
  return { stacks: nextStacks, slots: nextSlots };
}

function topsOf(stacks) {
  const tops = [];
  stacks.forEach((pile, index) => {
    if (pile.length) tops.push({ index, type: pile[pile.length - 1] });
  });
  return tops;
}

// The "just clear whatever is showing" strategy.
export function peelWins(piles, maxSlots = 4, startSlots = []) {
  let stacks = piles.map((pile) => pile.slice());
  let slots = startSlots.slice();
  for (let step = 0; step < 200; step++) {
    if (stacks.every((pile) => pile.length === 0)) return slots.length === 0;
    const tops = topsOf(stacks);
    const byType = new Map();
    for (const top of tops) {
      const list = byType.get(top.type) ?? [];
      list.push(top);
      byType.set(top.type, list);
    }

    const choices = [];
    for (const [type, list] of byType) {
      if (list.length >= 3 && slots.length <= 1) choices.push(list[0]);
    }
    for (const top of tops) {
      if (slots.filter((slot) => slot === top.type).length === 2) choices.push(top);
    }
    for (const [type, list] of byType) {
      if (list.length >= 2 && slots.filter((slot) => slot === type).length < 2) choices.push(list[0]);
    }
    for (const top of tops) {
      if (slots.filter((slot) => slot === top.type).length === 1) choices.push(top);
    }
    const ranked = tops
      .slice()
      .sort((a, b) => remaining(stacks, b.type) - remaining(stacks, a.type) || a.index - b.index);
    choices.push(...ranked);

    let moved = false;
    const seen = new Set();
    for (const choice of choices) {
      if (seen.has(choice.index)) continue;
      seen.add(choice.index);
      const next = applyTake(stacks, slots, choice.index, maxSlots);
      if (!next) continue;
      stacks = next.stacks;
      slots = next.slots;
      moved = true;
      break;
    }
    if (!moved) return false;
  }
  return false;
}

function remaining(stacks, type) {
  let count = 0;
  for (const pile of stacks) for (const tile of pile) if (tile === type) count += 1;
  return count;
}

// One step smarter: take a move only when the obvious strategy can finish afterwards.
export function guidedWins(piles, maxSlots = 4) {
  let stacks = piles.map((pile) => pile.slice());
  let slots = [];
  for (let guard = 0; guard < 80; guard++) {
    if (stacks.every((pile) => pile.length === 0)) return slots.length === 0;
    if (peelWins(stacks, maxSlots, slots)) return true;
    let moved = false;
    for (let index = 0; index < stacks.length; index++) {
      const next = applyTake(stacks, slots, index, maxSlots);
      if (!next) continue;
      if (!peelWins(next.stacks, maxSlots, next.slots)) continue;
      stacks = next.stacks;
      slots = next.slots;
      moved = true;
      break;
    }
    if (!moved) return false;
  }
  return false;
}

const cache = new Map();

export function makeLevel(level) {
  const cached = cache.get(level);
  if (cached) return { level, piles: cached.map((pile) => pile.slice()), slotMax: 4 };

  const scripted = tutorial(level);
  if (scripted) {
    cache.set(level, scripted);
    return { level, piles: scripted.map((pile) => pile.slice()), slotMax: 4 };
  }

  const spec = specFor(level);
  let guidedEscape = null;
  for (let attempt = 0; attempt < 160; attempt++) {
    const rng = mulberry32(level * 10007 + attempt * 97 + 11);
    const piles = deal(spec, rng);
    if (!piles || !countsOk(piles) || freeStack(piles)) continue;
    if (level >= 3 && exposedTriple(piles)) continue;
    if (level >= 3 && peelWins(piles, 4)) continue;
    if (!solvable(piles, 4)) continue;
    if (level >= 12 && guidedWins(piles, 4)) {
      guidedEscape ??= piles;
      continue;
    }
    cache.set(level, piles);
    return { level, piles: piles.map((pile) => pile.slice()), slotMax: 4 };
  }

  const piles = guidedEscape ?? tutorial(2);
  cache.set(level, piles);
  return { level, piles: piles.map((pile) => pile.slice()), slotMax: 4 };
}

export function tileCount(piles) {
  return piles.reduce((sum, pile) => sum + pile.length, 0);
}

export function pileDepth(piles) {
  return deepest(piles);
}
