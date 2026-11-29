// The signature plate drawing version, shared by the Worker (src/api.ts, src/claims.ts) and the home page
// (src/home/robot.ts). Every plate URL carries it as ?pv=<n>, and claim ids are salted with it (wp-claim/v<n>/), so a new
// plate drawing gets new URLs and cache keys everywhere: plate URLs are cached immutable for a year.
//   1 = the barcode plate (Nov 29, 2026, retired; its URLs had no pv), 2 = color chips.
export const PLATE_VERSION = 2;
