import type { Profile } from "../profile/types";

/** The reviewed experience bullets, in order. The only text the experience-fit call sees. */
export function experienceBullets(profile: Profile): string[] {
  return profile.experience.jobs.items
    .flatMap((i) => i.value?.bullets ?? [])
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
}

/** A short fingerprint of the bullets (cyrb53). Identical text always gives the same one. */
export function fingerprint(bullets: string[]): string {
  const text = JSON.stringify(bullets);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "-" + bullets.length;
}
