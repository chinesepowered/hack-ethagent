import { publish } from "../lib/hedera.js";
import { hedera } from "../lib/state.js";

export type CrewAgent = "mochi" | "yuzu" | "matcha";
export type MessageKind =
  | "observe" // routine market + position survey
  | "alert" // a protected position is drifting toward danger
  | "propose" // strategist's plan
  | "verdict" // risk officer's ruling on a plan
  | "execute" // a rescue landed on-chain
  | "escalate" // too big for the caps: waiting for the owner
  | "approved" // the owner approved an escalated rescue
  | "reject" // refused (by policy or by the contract)
  | "liquidation" // someone without a guardian got eaten
  | "quarantine" // untrusted input that looked like an instruction
  | "status"; // identity / housekeeping

/** HCS message schema v1. Every field is public and permanent: keep it compact (< 1 KB). */
export interface CrewMessage {
  v: 1;
  app: "capyguard";
  agent: CrewAgent;
  kind: MessageKind;
  t: number; // unix seconds (consensus time is authoritative; this is the agent's clock)
  msg: string; // one human-readable line
  pos?: "alice" | "bob";
  ref?: number; // sequence number of the message this one answers
  tx?: string; // Hedera EVM tx hash, when the message reports an on-chain action
  data?: Record<string, unknown>;
}

const ICON: Record<CrewAgent, string> = { mochi: "🍡 Mochi ", yuzu: "🍋 Yuzu  ", matcha: "🍵 Matcha" };

export async function post(agent: CrewAgent, kind: MessageKind, msg: string, extra: Partial<CrewMessage> = {}) {
  const message: CrewMessage = { v: 1, app: "capyguard", agent, kind, t: Math.floor(Date.now() / 1000), msg, ...extra };
  const { seq } = await publish(agent, hedera().crewTopic, message);
  console.log(`${ICON[agent]} #${String(seq).padStart(3)} [${kind}] ${msg}`);
  return seq;
}

export const clip = (s: string, n: number) => (s.length <= n ? s : s.slice(0, n - 1) + "…");
