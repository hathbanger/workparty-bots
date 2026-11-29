export type LockEntry = { released?: string; tree: string; files: Record<string, string> };
export function listFiles(dir: string): string[];
export function hashKit(kitDir: string): Record<string, string>;
export function treeHash(files: Record<string, string>): string;
export function checkKits(opts: { root: string; baseLock?: Record<string, LockEntry>; baseConfig?: { defaultKit: string } }): string[];
