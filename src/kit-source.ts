// Shape of kits/vN/kit.json plus the raw part files, as the build-time registry emits it.
export type ColorwaySource = { id: string; name: string; roles: Record<string, string> };
export type KitSource = {
  version: number;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  /** Extra palette tokens this kit adds to the base palette in src/kit.ts (token -> #RRGGBB). */
  palette?: Record<string, string>;
  colorways: ColorwaySource[];
  /** Optional likeness guard (kit v2+), applied deterministically when a robot is resolved. */
  likenessGuard?: LikenessGuard;
  parts: { file: string; source: string }[];
};
/** kits/config.json */
export type KitConfig = { defaultKit: string; serveDrafts: boolean };
export type LikenessGuard = {
  $comment?: string;
  /** Eyes parts whose id starts with this are visors. */
  visorPrefix: string;
  /** Colorway ids a visor robot may not wear; the colorway steps forward until it is not one of these. */
  grayColorways: string[];
  /** head + antenna pairs a visor robot may not have; the antenna moves to the next part. */
  visorBannedPairs: { head: string; antenna: string }[];
};
