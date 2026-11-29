// Shape of kits/vN/kit.json plus the raw part files, as the build-time registry emits it.
export type ColorwaySource = { id: string; name: string; roles: Record<string, string> };
export type KitSource = {
  version: number;
  status: 'released' | 'draft';
  released?: string;
  notes?: string;
  colorways: ColorwaySource[];
  parts: { file: string; source: string }[];
};
