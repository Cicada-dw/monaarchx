import type { Account } from "../store";

export function payoutAccountType(account: Account): string {
  if (account.type === "Demo") return "Demo";

  if (
    account.type === "Funded" ||
    account.type === "Instant Funded" ||
    account.propFirm?.instantFunded
  ) {
    return account.propFirm?.instantFunded ? "Instant Funded" : "Funded";
  }

  if (
    account.propFirm &&
    (account.propFirm.phase.toLowerCase().includes("funded") ||
      account.propFirm.instantFunded)
  ) {
    return account.propFirm.instantFunded ? "Instant Funded" : "Funded";
  }

  if (account.type === "Challenge" || account.type === "Evaluation") {
    return "Prop Challenge";
  }

  return "Real";
}

export function canTrackPayout(account: Account): boolean {
  if (account.market === "Synthetic Indices") return false;
  const type = payoutAccountType(account);
  return type === "Real" || type === "Funded" || type === "Instant Funded";
}