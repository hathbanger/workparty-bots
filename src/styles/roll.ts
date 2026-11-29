// Kit v4 hash-roll mode (style.lookMode = "hash", OFF by default; basquiat 2026-11-29 10:35 MST). In hash mode a robot
// with no ?look= gets one of the 8 looks rolled from its own hash, so every robot keeps one look forever.
//
// Hash bytes. The roll is its own SHA-256 digest, domain-separated from everything else:
//   roll = sha256("wp-style/look-roll/" + rollKey), look = ROLL_TABLE[uint16be(roll[0..1]) % 8]
// rollKey is the robot's hashed pick with the mood left out (a ?mood= override changes the key's mood and the arm-pose
// body, never the pick), so ?mood= never re-rolls the look. Group mode can change the mouth pick (so the roll); crew
// mode is a different robot.
// It shares no bytes with the other digests, which are separate hashes:
//   parts/colorway/modifiers: sha256("wp-robot/v3/id:" + id), bytes 0-25 (13 uint16 slices)
//   mob pick incl. arms:      sha256("wp-style/mob/" + robot.key), bytes 0-15 (arms 13, hands 14-15)
//   look dressing:            sha256("wp-style/look/<look>/" + robot.key), bytes 0-10
// The pick is a function of the id, so the roll is stable per id. Two ids that picked exactly the
// same parts get the same look, and they already draw the same robot. 65536 is a multiple of 8, so the roll is exactly
// uniform over the 8 looks.
// ROLL_TABLE is frozen: appending a look to LOOK_IDS does not add it to the roll (that would re-roll every robot).
import { sha256 } from '@noble/hashes/sha2.js';
import type { Robot } from '../generator';
import type { LookId } from '../kit-source';

export const ROLL_DOMAIN = 'wp-style/look-roll/';
export const ROLL_TABLE: readonly LookId[] = ['plain', 'rookie', 'drifter', 'official', 'grinder', 'ace', 'veteran', 'boss'];
const enc = new TextEncoder();
const ROLL_FIELDS = ['head', 'eyes', 'mouth', 'antenna', 'body', 'colorway', 'proportion', 'accessory', 'decalCount', 'decalA', 'decalB', 'panel'] as const;
/** The robot's pick without the mood, e.g. "3.1.0.5.2.17.0.4.1.2.6.7" (part, colorway and modifier indexes). */
export const rollKey = (robot: Robot) => ROLL_FIELDS.map((f) => (robot.pick as Record<string, number | undefined>)[f] ?? 0).join('.');
export function rollLook(robot: Robot): LookId {
  const h = sha256(enc.encode(ROLL_DOMAIN + rollKey(robot)));
  return ROLL_TABLE[((h[0] << 8) | h[1]) % ROLL_TABLE.length];
}
