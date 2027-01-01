const IDS = ["order-matching", "procurement", "auction"] as const;
export type MechanismId = (typeof IDS)[number];

/** The way to trade an address such as "#auction" points to. */
export const mechanismOf = (hash: string) => IDS.find((id) => hash === `#${id}`);
