// The 2.0 app now lives at /classico without a service worker of its own: the 3.0 worker owns the
// site root (see pwa/sw.template.js). Kept as a no-op so the archived app needs no other change.
export function UpdatePrompt() {
  return null;
}
