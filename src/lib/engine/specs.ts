export type LumpSpec = { type: "lump"; id: string; label?: string; start: string; fund: string; amount: number; feePct: number };
export type DcaSpec = { type: "dca"; id: string; label?: string; start: string; fund: string; amount: number; days: number[]; feePct: number;
  double: { r: number } | null; stop: { tp: number; to: string; feePct: number } | null };
export type Target = { fund: string; amount: number; tp: number | null };
export type CompositeSpec = { type: "composite"; id: string; label?: string; start: string; origin: string; initial: number; feePct: number;
  days: number[]; mode: "std" | "enh" | "agg" | "custom"; r?: number; switchFeePct: number; stopFeePct: number; targets: Target[] };
export type MonthlySpec = Omit<CompositeSpec, "type"> & { type: "monthly"; payDay: 1 | 15; firstPay: string /* YYYY-MM */; payAmount: number; multiple: number };
export type ContractSpec = LumpSpec | DcaSpec | CompositeSpec | MonthlySpec;
