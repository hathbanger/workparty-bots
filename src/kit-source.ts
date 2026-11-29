// Shape of kits/vN/kit.json plus the raw part files, as the build-time registry emits it.
export type ColorwaySource = { id: string; name: string; roles: Record<string, string> };
export type KitSource = {
  version: number;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  /** Extra palette tokens this kit adds to the base palette in src/kit.ts (token -> #RRGGBB). */
  palette?: Record<string, string>;
  /** A style kit (kit.json "base": N) has no parts or colorways of its own: it draws kit vN's robots with `style`. */
  colorways?: ColorwaySource[];
  base?: number;
  style?: StyleSource;
  /** Optional likeness guard (kit v2+), applied deterministically when a robot is resolved. */
  likenessGuard?: LikenessGuard;
  parts: { file: string; source: string }[];
};
/** kits/config.json */
export type KitConfig = { defaultKit: string; serveDrafts: boolean;
  /** The kit the home page and the generator page show (kits/config.json uiKit; defaults to defaultKit). Page only:
   *  it never changes what an API URL without ?kit= draws. */
  uiKit: string };
/** Style ids the renderer knows (src/render.ts). Append only. */
export const STYLE_IDS = ['thin', 'pose'] as const;
export type StyleId = (typeof STYLE_IDS)[number];
/** kit.json "style" of a style kit. thin: the base kit's drawing with every ink stroke through applyWeight
 *  (src/styles/weight.ts) at `weight`, with the light-fill fix when `lightFix`. pose: the same thin drawing in a PFP
 *  pose (src/styles/pose.ts): `pose` "turn" (three-quarter view) facing `dir`, with the pose likeness guard. */
export type StyleSource = { $comment?: string; id: StyleId; weight: number; lightFix: boolean; pose?: 'turn'; dir?: 'left' | 'right' };
export type LikenessGuard = {
  $comment?: string;
  /** Eyes parts whose id starts with this are visors. */
  visorPrefix: string;
  /** Colorway ids a visor robot may not wear; the colorway steps forward until it is not one of these. */
  grayColorways: string[];
  /** head + antenna pairs a visor robot may not have; the antenna moves to the next part. */
  visorBannedPairs: { head: string; antenna: string }[];
};
