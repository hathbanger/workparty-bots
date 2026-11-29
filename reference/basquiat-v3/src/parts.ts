// Loads every part file from parts/<slot>/NN-name.svg. Works in Vite and Vitest.
import type { Slot } from './kit';

export type Part = { slot: Slot; id: string; name: string; file: string; order: number; source: string; inner: string };

const raw = import.meta.glob('../parts/{antenna,body,head,mouth,eyes}/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

function parse(file: string, source: string): Part {
  const m = file.match(/parts\/([a-z]+)\/(\d{2})-([a-z0-9-]+)\.svg$/);
  if (!m) throw new Error(`Bad part path ${file}`);
  const [, slot, order, id] = m;
  const name = source.match(/data-name="([^"]+)"/)?.[1] ?? id;
  const inner = source.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').trim();
  return { slot: slot as Slot, id, name, file: file.replace(/^\.\.\//, ''), order: Number(order), source, inner };
}

const all = Object.entries(raw).map(([f, s]) => parse(f, s)).sort((a, b) => a.file.localeCompare(b.file));

export const PARTS: Record<Slot, Part[]> = {
  antenna: all.filter((p) => p.slot === 'antenna'),
  body: all.filter((p) => p.slot === 'body'),
  head: all.filter((p) => p.slot === 'head'),
  mouth: all.filter((p) => p.slot === 'mouth'),
  eyes: all.filter((p) => p.slot === 'eyes'),
};
export const ALL_PARTS = all;
