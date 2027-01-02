// What the chosen proposals add up to, against what the buyer asked for. Shown for the buyer to judge: a total above
// or below the need is allowed.
import type { DemandView, ProposalView } from "./api";

export function awardTotals(proposals: Pick<ProposalView, "agreedQuantity" | "agreedPrice">[], demand: Pick<DemandView, "quantity">, alreadyAwarded = 0) {
  const quantity = proposals.reduce((sum, item) => sum + Number(item.agreedQuantity), 0);
  const amount = proposals.reduce((sum, item) => sum + Number(item.agreedQuantity) * Number(item.agreedPrice), 0);
  return { count: proposals.length, quantity, amount, /** Above the need when positive, short of it when negative. */ difference: quantity + alreadyAwarded - Number(demand.quantity) };
}
