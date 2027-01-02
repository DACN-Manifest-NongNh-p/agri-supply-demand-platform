// The names the demo messaging talks to. Real partners are opened by their account id (components/parties).
// Ids are slugs of the business name: the demo data refers to parties by name everywhere.
import { buyer as demoBuyer } from "@/components/screens/Buyer/data/mockBuyer";

export type PartyRole = "buyer" | "supplier";

export type Party = { id: string; role: PartyRole; name: string };

export const partyId = (name: string) =>
  name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

/** The demo supplier account (the supplier area's SELF). */
const DEMO_SUPPLIER = "Hoa Phat Dragon Fruit Cooperative";

/** The accounts the demo user plays in the producer and buyer areas. */
export const SELF_SUPPLIER_ID = partyId(DEMO_SUPPLIER);
export const SELF_BUYER_ID = partyId(demoBuyer.name);

const BUYERS = [demoBuyer.name, "Saigon Fresh Kitchen", "Mekong Export Co.", "Binh Duong School Meals", "Phu Tho Wholesale Market", "Da Lat Fresh Mart", "FreshWay Markets", "Saigon Fresh DC", "Mekong Mart"];

const SUPPLIERS = [
  DEMO_SUPPLIER,
  "Thuan Nam Mango Growers",
  "Ham Kiem Green Farm",
  "Green Hills Farm",
  "Muong Man Pomelo Cooperative",
  "Bac Binh Citrus Farm",
  "Lam Ha Avocado Cooperative",
  "Cai Lay Durian Garden",
  "Cho Gao Dragon Fruit Co-op",
  "Cai Lay Pomelo Farm",
  "Cao Lanh Mango Cooperative",
  "Cam Lam Mango Growers",
  "Dinh Quan Durian Cooperative",
  "Krong Pac Highland Farm",
];

const named = (role: PartyRole) => (name: string): Party => ({ id: partyId(name), role, name });

export const PARTIES: Party[] = [...BUYERS.map(named("buyer")), ...SUPPLIERS.map(named("supplier"))];
