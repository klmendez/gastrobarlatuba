import { useSyncExternalStore } from 'react';

export type GuideArea = 'public' | 'admin';

function guideStorageKey(area: GuideArea) {
  return `la-tuba-guide-${area}`;
}

function wasActive(area: GuideArea) {
  try { return window.sessionStorage.getItem(guideStorageKey(area)) === 'on'; }
  catch { return false; }
}

export const guideSessions = {
  public: { active: wasActive('public'), seen: new Set<string>() },
  admin: { active: wasActive('admin'), seen: new Set<string>() },
};
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function setActionGuide(area: GuideArea, active: boolean) {
  const session = guideSessions[area];
  if (active) session.seen.clear();
  session.active = active;
  try { window.sessionStorage.setItem(guideStorageKey(area), active ? 'on' : 'off'); }
  catch { /* The guide stays active in memory if storage is unavailable. */ }
  listeners.forEach(listener => listener());
}

export function useActionGuide(area: GuideArea) {
  return useSyncExternalStore(subscribe, () => guideSessions[area].active);
}

export function guideHint(text: string, order: number, key?: string) {
  return { 'data-guide': text, 'data-guide-order': order, 'data-guide-key': key };
}
