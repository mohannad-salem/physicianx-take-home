import type { FitRole } from "../ai/contract";
import type { Profile } from "../profile/types";

/** The reviewed experience bullets, in order. */
export function experienceBullets(profile: Profile): string[] {
  return profile.experience.jobs.items
    .flatMap((i) => i.value?.bullets ?? [])
    .map((b) => b.trim())
    .filter((b) => b.length > 0);
}

/**
 * The reviewed roles: title, organisation and bullets, in order. The only text the experience-fit
 * call sees. A role with nothing in it is left out.
 */
export function experienceRoles(profile: Profile): FitRole[] {
  return profile.experience.jobs.items
    .flatMap((i) => (i.value ? [i.value] : []))
    .map((j) => ({
      role: j.role.trim(),
      organisation: j.organisation.trim(),
      bullets: j.bullets.map((b) => b.trim()).filter((b) => b.length > 0),
    }))
    .filter((r) => r.role || r.organisation || r.bullets.length > 0);
}

/** A short fingerprint of the roles (cyrb53). Identical text always gives the same one. */
export function fingerprint(roles: FitRole[]): string {
  const text = JSON.stringify(roles);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36) + "-" + roles.length;
}
