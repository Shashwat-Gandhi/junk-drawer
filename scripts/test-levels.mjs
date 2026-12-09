import { guidedWins, makeLevel, peelWins, pileDepth, tileCount } from "../js/levels.js";

const started = Date.now();
for (let level = 1; level <= 24; level++) {
  const made = makeLevel(level);
  const tiles = tileCount(made.piles);
  const depth = pileDepth(made.piles);
  const counts = new Map();
  for (const pile of made.piles) {
    for (const type of pile) counts.set(type, (counts.get(type) ?? 0) + 1);
  }
  for (const [type, count] of counts) {
    if (count % 3 !== 0) {
      console.error(`level ${level} type ${type} count ${count} is not a triple`);
      process.exit(1);
    }
  }
  if (depth > 4) {
    console.error(`level ${level} is ${depth} deep`);
    process.exit(1);
  }
  const peel = peelWins(made.piles, made.slotMax);
  const guided = guidedWins(made.piles, made.slotMax);
  if (level >= 3 && peel) {
    console.error(`level ${level} is solved by always taking the visible set`, made.piles);
    process.exit(1);
  }
  if (level >= 12 && guided) {
    console.error(`level ${level} is solved by one lookahead`, made.piles);
    process.exit(1);
  }
  console.log(
    `level ${String(level).padStart(2)}  ${made.piles.length} piles  ${String(tiles).padStart(2)} tiles  depth ${depth}  peel ${peel ? "win" : "stuck"}  guided ${guided ? "win" : "stuck"}`,
  );
}
console.log(`ok in ${Date.now() - started}ms`);
