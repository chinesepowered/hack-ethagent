// Ask Yuzu and Matcha what they *would* do at a hypothetical price, without touching any chain.
//   pnpm tsx scripts/dry-run.ts 0.0441 ["optional injected headline"]
import * as matcha from "../src/crew/matcha.js";
import * as mochi from "../src/crew/mochi.js";
import * as yuzu from "../src/crew/yuzu.js";
import { healthFactor } from "../src/lib/risk.js";
import { readWorld } from "../src/lib/state.js";

const price = Number(process.argv[2] ?? "0.044");
const injected = process.argv.slice(3);
const world = await readWorld();
world.price = price;
world.priceSource = "stress-test";
for (const who of ["alice", "bob"] as const) {
  const p = world.positions[who];
  p.hf = healthFactor({ collateral: p.collateral, debt: p.debt, price });
}
const s = await mochi.survey(world, injected);
console.log("survey", JSON.stringify(s.risk), "vol", s.volPerSqrtHour);
const plan = await yuzu.plan(world, s);
console.log("plan", plan);
console.log("verdict", matcha.judge(plan, world, s));
process.exit(0);
