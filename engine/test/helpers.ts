import { asPack, situation, type ActionState, type Context, type Facts, type Pack } from "../src/index.ts";

export const at = (text: string): number => Date.parse(`${text}Z`);
export const NOW = at("2026-12-11T18:58");

export const progress = (current: number, done = false, elements?: number[]) => ({ current, done, ...(elements ? { elements } : {}) });

export const facts = (over: Partial<Facts> = {}): Facts => ({ reading: { at: at("2026-12-11T12:00"), progress: {} }, accesses: [], executions: [], ...over });
export const context = (over: Partial<Context> = {}): Context => ({ now: NOW, active: ["goal"], character: "Alpha", ...over });

export const objective = (target: number, over: object = {}) => ({ tiers: [target], validation: "counter", ...over });
export const action = (objectives: string[], over: object = {}) => ({
  type: "OTHER", scope: "CHARACTER", repeat: { limit: "UNLIMITED" }, conditions: { all: [] },
  contributes: objectives.map((o) => ({ objective: o, amount: 1 })), ...over,
});

export const pack = (over: object = {}): Pack =>
  asPack({
    format: 1, validations: { counter: { absent: "NOT_STARTED" }, strict: {} },
    unlocks: { door: { scope: "ACCOUNT" }, step: { scope: "CHARACTER" } }, locations: {}, events: {},
    objectives: { goal: objective(1) }, actions: { act: action(["goal"]) }, ...over,
  });

export function one(p: Pack, f: Facts = facts(), c: Context = context(), id = "act"): ActionState {
  const found = situation(p, f, c).actions.find((a) => a.action === id);
  if (!found) throw new Error(`action absente : ${id}`);
  return found;
}
