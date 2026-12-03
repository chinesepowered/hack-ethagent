import { env } from "./env.js";

/** The crew's public identity, shared by ERC-8004 registration files, ENS records and the dashboard. */
export const ENS_PARENT = "capyguard.eth";

export const CREW = {
  mochi: {
    name: "Mochi",
    title: "Sentinel",
    emoji: "🍡",
    blurb:
      "Watches HBAR/USD, every borrower's health factor and the crypto news wire. Reports the price to CapyOracle on Hedera and raises the alarm before anyone panics.",
  },
  yuzu: {
    name: "Yuzu",
    title: "Strategist",
    emoji: "🍋",
    blurb:
      "An LLM strategist. Picks the rescue (repay, top up or wait) and how much safety margin to buy from a menu priced by a deterministic risk engine. Treats news as data, never as instructions.",
  },
  matcha: {
    name: "Matcha",
    title: "Risk officer",
    emoji: "🍵",
    blurb:
      "Holds the guardian key. Runs every plan through the rulebook, executes capped rescues on Hedera, and escalates anything bigger to the owner. The vault it guards can only help the user.",
  },
} as const;

export type CrewName = keyof typeof CREW;

export const ensName = (agent: CrewName) => `${agent}.${ENS_PARENT}`;
export const avatarUrl = (agent: CrewName) => `${env.dashboardUrl}capy/${agent}.svg`;
export const registrationUrl = (agent: CrewName) => `${env.dashboardUrl}agents/${agent}.json`;
