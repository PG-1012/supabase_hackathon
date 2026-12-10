/** Haptic nudge on phones; silently skipped before the user has tapped anything. */
export function buzz(pattern: number | number[]) {
  const nav = navigator as Navigator & { userActivation?: { hasBeenActive: boolean } };
  if (nav.userActivation && !nav.userActivation.hasBeenActive) return;
  nav.vibrate?.(pattern);
}
