export const UNITS = ["quintal", "tonne", "kg"] as const;
export type Unit = (typeof UNITS)[number];

const PER_UNIT: Record<Unit, number> = { quintal: 1, tonne: 10, kg: 0.01 };

export const toQuintals = (qty: number, unit: Unit): number => qty * PER_UNIT[unit];
