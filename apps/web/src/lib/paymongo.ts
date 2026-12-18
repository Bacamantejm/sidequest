export interface CreditTopUpPackage {
  id: string;
  label: string;
  credits: number;
  bonusCredits: number;
  amountCentavos: number;
  pricePhp: number;
}

export const PAYMONGO_TOPUP_PACKAGES: CreditTopUpPackage[] = [
  {
    id: "starter_100",
    label: "100 Treat Credits",
    credits: 100,
    bonusCredits: 0,
    amountCentavos: 10000,
    pricePhp: 100,
  },
  {
    id: "popular_260",
    label: "260 Treat Credits",
    credits: 260,
    bonusCredits: 10,
    amountCentavos: 25000,
    pricePhp: 250,
  },
  {
    id: "hero_550",
    label: "550 Treat Credits",
    credits: 550,
    bonusCredits: 50,
    amountCentavos: 50000,
    pricePhp: 500,
  },
  {
    id: "campus_1150",
    label: "1,150 Treat Credits",
    credits: 1150,
    bonusCredits: 150,
    amountCentavos: 100000,
    pricePhp: 1000,
  },
];

export function getTopUpPackageById(id: string): CreditTopUpPackage | undefined {
  return PAYMONGO_TOPUP_PACKAGES.find((p) => p.id === id);
}
