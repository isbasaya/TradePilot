// Split out from landed-cost.ts so client components can import these small,
// dependency-free constants without pulling in server-only DB code.
export const SUPPORTED_CURRENCIES = ["USD", "ZAR", "EUR", "GBP", "CNY"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const SHIPPING_MODES = ["sea", "air", "road"] as const;
export type ShippingMode = (typeof SHIPPING_MODES)[number];
