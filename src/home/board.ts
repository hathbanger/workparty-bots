// 03 / Put it to work, direction B "The Board" (basquiat; Andrew's pick, Nov 29, 2026). Static sample board; the motion
// is CSS only (home.css). This file only:
// - inlines the four full-body robots as SVG text, so CSS can sway [data-slot=antenna] and blink [data-slot=eyes]
//   (an <img> can't be styled inside). They are our own same-origin kit v7 output, face=front (full body = straight on);
// - points the avatar chips at the pfp crop (turned, right);
// - pauses every animation in the section while it is offscreen.
// Every box is sized in CSS before anything loads, so nothing here moves layout.
import { FULL_BODY_FACE, pfpFace, robotSrc } from './robot';

const AV_SIZE = 56; // 28px chips, 2x for sharp edges

/** Our own kit output only: an <svg> root, no script, no foreign markup. Strips the fixed width/height so CSS sizes it. */
export function inlineRobotSvg(text: string): string | null {
  const t = text.trim();
  if (!/^<svg[\s>]/.test(t) || !t.endsWith('</svg>') || /<script|<foreignObject|\son[a-z]+=/i.test(t)) return null;
  return t.replace(/^<svg([^>]*?) width="\d+" height="\d+"/, '<svg$1').replace(/^<svg /, '<svg class="r" ');
}

async function fillBot(el: HTMLElement) {
  const src = robotSrc(el.dataset.bot!, { crop: 'full', face: FULL_BODY_FACE });
  try {
    const r = await fetch(src);
    const svg = r.ok ? inlineRobotSvg(await r.text()) : null;
    if (svg) { el.innerHTML = svg; return; }
  } catch { /* fall through */ }
  // Fallback: the same image as an <img>. It keeps the whole-robot motion, without the antenna sway and blink.
  const img = new Image(256, 256);
  img.alt = ''; img.className = 'r'; img.src = src;
  el.replaceChildren(img);
}

export function initBoard(root: ParentNode = document) {
  const section = root.querySelector<HTMLElement>('#put-to-work');
  if (!section) return;
  for (const el of section.querySelectorAll<HTMLElement>('[data-bot]')) void fillBot(el);
  for (const img of section.querySelectorAll<HTMLImageElement>('img[data-av]')) {
    img.loading = 'lazy'; img.decoding = 'async';
    img.src = robotSrc(img.dataset.av!, { crop: 'avatar', size: AV_SIZE, face: pfpFace(FULL_BODY_FACE) });
  }
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver((es) => { for (const e of es) section.classList.toggle('is-off', !e.isIntersecting); }).observe(section);
}
