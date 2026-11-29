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
  parts: { file: string; source: string }[];
};
/** kits/config.json */
export type KitConfig = { defaultKit: string; serveDrafts: boolean };
