export type SkuId = 'A' | 'B' | 'C';

export interface SkuConfig {
  id: SkuId;
  name: string;
  itemName: string;
  persona: string;
  personaDescription: string;
  unitCost: number;
  sellingPrice: number;
  baseMargin: number;
  standardLeadTime: number; // in months
  transportModeLabel: string; // Full words e.g. "2 months by Truck"
  standardOrderFee: number;
  airFreightAllowed: boolean;
  airFreightLeadTime: number; // 1 month
  airFreightSurcharge: number; // per unit
  holdingCostPerUnit: number; // per unit per month on ending inventory
  stockoutMode: 'lost_sale' | 'backlog';
  goodwillPenaltyPerUnit: number; // SKU A lost sale penalty
  backlogPenaltyPerUnit: number; // SKU B/C monthly backlog SLA penalty
  accentColor: string;
}

export const SKU_CONFIGS: Record<SkuId, SkuConfig> = {
  A: {
    id: 'A',
    name: 'SKU A',
    itemName: 'Smart Energy Meters',
    persona: 'Fast-Moving Consumer Good',
    personaDescription:
      'Everyday high-velocity item distributed across retail and residential installers.',
    unitCost: 1000,
    sellingPrice: 1300,
    baseMargin: 300,
    standardLeadTime: 2,
    transportModeLabel: '2 months by Truck / Rail',
    standardOrderFee: 500,
    airFreightAllowed: true,
    airFreightLeadTime: 1,
    airFreightSurcharge: 180,
    holdingCostPerUnit: 30,
    stockoutMode: 'lost_sale',
    goodwillPenaltyPerUnit: 50,
    backlogPenaltyPerUnit: 0,
    accentColor: 'emerald',
  },
  B: {
    id: 'B',
    name: 'SKU B',
    itemName: 'Commercial HVAC Compressors',
    persona: 'B2B Project & Service Mover',
    personaDescription:
      'Mid-value commercial unit used for both routine servicing and large turnkey contracts.',
    unitCost: 4000,
    sellingPrice: 6200,
    baseMargin: 2200,
    standardLeadTime: 3,
    transportModeLabel: '3 months by Ocean Freight',
    standardOrderFee: 1500,
    airFreightAllowed: true,
    airFreightLeadTime: 1,
    airFreightSurcharge: 900,
    holdingCostPerUnit: 120,
    stockoutMode: 'backlog',
    goodwillPenaltyPerUnit: 0,
    backlogPenaltyPerUnit: 400,
    accentColor: 'amber',
  },
  C: {
    id: 'C',
    name: 'SKU C',
    itemName: 'Heavy Substation Transformers',
    persona: 'Critical Heavy Spare Part',
    personaDescription:
      'High-value heavy engineering component ordered for major facility overhauls.',
    unitCost: 25000,
    sellingPrice: 40000,
    baseMargin: 15000,
    standardLeadTime: 4,
    transportModeLabel: '4 months by Heavy Rail Freight',
    standardOrderFee: 3000,
    airFreightAllowed: false,
    airFreightLeadTime: 1,
    airFreightSurcharge: 0,
    holdingCostPerUnit: 625,
    stockoutMode: 'backlog',
    goodwillPenaltyPerUnit: 0,
    backlogPenaltyPerUnit: 2500,
    accentColor: 'indigo',
  },
};

export const SKU_IDS: SkuId[] = ['A', 'B', 'C'];

export const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export const SKU_A_SEASONAL_FACTORS: readonly number[] = [
  1.15, // Jan (month 0)
  0.80, // Feb (month 1)
  0.80, // Mar (month 2)
  0.90, // Apr (month 3)
  0.98, // May (month 4)
  1.05, // Jun (month 5)
  1.22, // Jul (month 6)
  1.45, // Aug (month 7)
  1.55, // Sep (month 8)
  1.60, // Oct (month 9)
  1.50, // Nov (month 10)
  1.25, // Dec (month 11)
];

export const HISTORY_YEARS = 5;
export const HISTORY_MONTHS = 60; // Months -59 to 0 (36M view uses Months -35 to 0)
export const MAX_HORIZON = 24;
