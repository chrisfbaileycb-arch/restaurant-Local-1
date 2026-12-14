import { useEffect, useState } from 'react';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import {
  DEFAULT_TENANT_ID,
  cloneConfig,
  createBellaItaliaTenant,
  createDefaultConfig,
  createSeedTenant,
  discardDraftChanges,
  publishTenantDraft,
  rollbackTenantVersion,
  slugifyRestaurantName,
  type RestaurantTenant,
  type RestaurantTenantConfig,
  type TenantMenuItem,
} from '@/lib/tenantModel';

const STORAGE_KEY = 'lle_tenants_v1';

interface TenantStoreState {
  tenants: Record<string, RestaurantTenant>;
  activeTenantId: string;
}

function loadInitialState(): TenantStoreState {
  const seed = createSeedTenant();
  const bella = createBellaItaliaTenant();
  try {
    const raw = typeof window !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TenantStoreState>;
      const tenants: Record<string, RestaurantTenant> = {
        [seed.id]: seed,
        [bella.id]: bella,
        ...(parsed.tenants || {}),
      };
      // Ensure seed tenants always have complete fields if schema grew
      for (const id of Object.keys(tenants)) {
        const t = tenants[id];
        if (!t || !t.draftConfig || !t.publishedConfig) {
          delete tenants[id];
          continue;
        }
        t.draftConfig = { ...createDefaultConfig(), ...t.draftConfig };
        t.publishedConfig = { ...createDefaultConfig(), ...t.publishedConfig };
        if (!Array.isArray(t.versionHistory) || t.versionHistory.length === 0) {
          t.versionHistory = [
            {
              version: t.currentVersion || 1,
              publishedAt: t.publishedAt || new Date().toISOString(),
              publishedBy: 'Owner',
              note: 'Initial published snapshot',
              config: cloneConfig(t.publishedConfig),
            },
          ];
        }
      }
      if (!tenants[seed.id]) {
        tenants[seed.id] = seed;
      }
      if (!tenants[bella.id]) {
        tenants[bella.id] = bella;
      }
      return {
        tenants,
        activeTenantId: parsed.activeTenantId && tenants[parsed.activeTenantId] ? parsed.activeTenantId : seed.id,
      };
    }
  } catch {
    // ignore storage parse issues and fall back to seed
  }
  return {
    tenants: { [seed.id]: seed, [bella.id]: bella },
    activeTenantId: seed.id,
  };
}

let state: TenantStoreState = loadInitialState();
const listeners = new Set<() => void>();
const hydratedIds = new Set<string>();

function persistLocal() {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // quota or private mode
  }
}

function notify() {
  persistLocal();
  listeners.forEach((fn) => fn());
}

function syncTenantToFirestore(tenant: RestaurantTenant) {
  if (typeof window === 'undefined') return;
  try {
    const ref = doc(db, 'tenants', tenant.id);
    const payload = JSON.parse(JSON.stringify(tenant));
    void Promise.race([
      setDoc(ref, payload, { merge: true }),
      new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), 3500)),
    ]).catch(() => {
      // non-blocking background sync; local state remains authoritative during offline/demo
    });
  } catch {
    // ignore background sync errors
  }
}

async function hydrateTenantFromFirestore(tenantId: string) {
  if (typeof window === 'undefined' || hydratedIds.has(tenantId)) return;
  hydratedIds.add(tenantId);
  try {
    const ref = doc(db, 'tenants', tenantId);
    const snap = await Promise.race([
      getDoc(ref),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), 1600)),
    ]);
    if (snap && snap.exists()) {
      const remote = snap.data() as RestaurantTenant;
      const local = state.tenants[tenantId];
      if (
        remote &&
        remote.draftConfig &&
        remote.publishedConfig &&
        (!local || (remote.updatedAt && local.updatedAt && remote.updatedAt > local.updatedAt))
      ) {
        state = {
          ...state,
          tenants: {
            ...state.tenants,
            [tenantId]: {
              ...remote,
              draftConfig: { ...createDefaultConfig(), ...remote.draftConfig },
              publishedConfig: { ...createDefaultConfig(), ...remote.publishedConfig },
            },
          },
        };
        notify();
      }
    }
  } catch {
    // offline or rules fallback
  }
}

export function listTenants(): RestaurantTenant[] {
  return Object.values(state.tenants);
}

export function getActiveTenantId(): string {
  return state.activeTenantId;
}

export function resolveTenant(idOrSlug?: string): RestaurantTenant {
  if (idOrSlug) {
    const direct = state.tenants[idOrSlug];
    if (direct) return direct;
    const bySlug = Object.values(state.tenants).find(
      (t) => t.slug.toLowerCase() === idOrSlug.toLowerCase(),
    );
    if (bySlug) return bySlug;
  }
  return state.tenants[state.activeTenantId] || state.tenants[DEFAULT_TENANT_ID] || createSeedTenant();
}

export function setActiveTenant(idOrSlug: string) {
  const tenant = resolveTenant(idOrSlug);
  state = { ...state, activeTenantId: tenant.id };
  notify();
}

export function updateTenantDraft(
  idOrSlug: string,
  updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig,
): RestaurantTenant {
  const current = resolveTenant(idOrSlug);
  const nextDraft = updater(cloneConfig(current.draftConfig));
  const updated: RestaurantTenant = {
    ...current,
    draftConfig: nextDraft,
    updatedAt: new Date().toISOString(),
  };
  state = {
    ...state,
    tenants: { ...state.tenants, [updated.id]: updated },
  };
  notify();
  syncTenantToFirestore(updated);
  return updated;
}

export function updateTenantMeta(
  idOrSlug: string,
  patch: { slug?: string; customDomain?: string | null },
): RestaurantTenant {
  const current = resolveTenant(idOrSlug);
  const nextSlug = patch.slug !== undefined ? slugifyRestaurantName(patch.slug) : current.slug;
  const updated: RestaurantTenant = {
    ...current,
    slug: nextSlug,
    customDomain:
      patch.customDomain !== undefined
        ? patch.customDomain?.trim() || null
        : current.customDomain,
    updatedAt: new Date().toISOString(),
  };
  state = {
    ...state,
    tenants: { ...state.tenants, [updated.id]: updated },
  };
  notify();
  syncTenantToFirestore(updated);
  return updated;
}

export function publishTenant(
  idOrSlug: string,
  note = 'Published Builder Studio changes',
  actor = 'Chris B. (Owner)',
): RestaurantTenant {
  const current = resolveTenant(idOrSlug);
  const updated = publishTenantDraft(current, note, actor);
  state = {
    ...state,
    tenants: { ...state.tenants, [updated.id]: updated },
  };
  notify();
  syncTenantToFirestore(updated);
  return updated;
}

export function rollbackTenant(
  idOrSlug: string,
  version: number,
  actor = 'Chris B. (Owner)',
): RestaurantTenant {
  const current = resolveTenant(idOrSlug);
  const updated = rollbackTenantVersion(current, version, actor);
  state = {
    ...state,
    tenants: { ...state.tenants, [updated.id]: updated },
  };
  notify();
  syncTenantToFirestore(updated);
  return updated;
}

export function discardTenantDraft(idOrSlug: string): RestaurantTenant {
  const current = resolveTenant(idOrSlug);
  const updated = discardDraftChanges(current);
  state = {
    ...state,
    tenants: { ...state.tenants, [updated.id]: updated },
  };
  notify();
  syncTenantToFirestore(updated);
  return updated;
}

export function upsertTenantFromOnboarding(input: {
  name: string;
  conceptId?: string;
  categories?: string[];
  menuItems?: TenantMenuItem[];
  taxRate?: number;
  rewardProgramId?: string;
  publishImmediately?: boolean;
}): RestaurantTenant {
  const slug = slugifyRestaurantName(input.name);
  const existing = Object.values(state.tenants).find((t) => t.slug === slug || t.id === slug);
  const nowIso = new Date().toISOString();

  if (existing) {
    const nextDraft: RestaurantTenantConfig = {
      ...cloneConfig(existing.draftConfig),
      name: input.name.trim() || existing.draftConfig.name,
      conceptId: input.conceptId || existing.draftConfig.conceptId,
      categories: input.categories?.length ? input.categories : existing.draftConfig.categories,
      menuItems: input.menuItems?.length ? input.menuItems : existing.draftConfig.menuItems,
      taxRate: typeof input.taxRate === 'number' ? input.taxRate : existing.draftConfig.taxRate,
      rewardProgramId: input.rewardProgramId || existing.draftConfig.rewardProgramId,
    };
    let updated: RestaurantTenant = {
      ...existing,
      name: nextDraft.name,
      draftConfig: nextDraft,
      updatedAt: nowIso,
    };
    if (input.publishImmediately) {
      updated = publishTenantDraft(updated, 'Onboarding setup published', 'Owner', nowIso);
    }
    state = {
      ...state,
      activeTenantId: updated.id,
      tenants: { ...state.tenants, [updated.id]: updated },
    };
    notify();
    syncTenantToFirestore(updated);
    return updated;
  }

  const baseConfig = createDefaultConfig({
    name: input.name.trim() || 'My Restaurant',
    conceptId: input.conceptId || 'restaurant',
    categories: input.categories?.length ? input.categories : undefined,
    menuItems: input.menuItems?.length ? input.menuItems : undefined,
    taxRate: typeof input.taxRate === 'number' ? input.taxRate : undefined,
    rewardProgramId: input.rewardProgramId || 'punch',
  });

  const created: RestaurantTenant = {
    id: slug,
    slug,
    customDomain: `${slug}.lovelocaleats.com`,
    name: baseConfig.name,
    draftConfig: cloneConfig(baseConfig),
    publishedConfig: cloneConfig(baseConfig),
    publishedAt: nowIso,
    currentVersion: 1,
    versionHistory: [
      {
        version: 1,
        publishedAt: nowIso,
        publishedBy: 'Owner',
        note: 'Created from Guided Onboarding',
        config: cloneConfig(baseConfig),
      },
    ],
    updatedAt: nowIso,
  };

  state = {
    ...state,
    activeTenantId: created.id,
    tenants: { ...state.tenants, [created.id]: created },
  };
  notify();
  syncTenantToFirestore(created);
  return created;
}

export function subscribeTenants(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTenant(idOrSlug?: string) {
  const [, setTick] = useState(0);
  const tenant = resolveTenant(idOrSlug);

  useEffect(() => {
    const unsub = subscribeTenants(() => setTick((n) => n + 1));
    void hydrateTenantFromFirestore(tenant.id);
    return unsub;
  }, [tenant.id]);

  return {
    tenant,
    allTenants: listTenants(),
    updateDraft: (updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig) =>
      updateTenantDraft(tenant.id, updater),
    updateMeta: (patch: { slug?: string; customDomain?: string | null }) =>
      updateTenantMeta(tenant.id, patch),
    publish: (note?: string, actor?: string) => publishTenant(tenant.id, note, actor),
    rollback: (version: number, actor?: string) => rollbackTenant(tenant.id, version, actor),
    discardDraft: () => discardTenantDraft(tenant.id),
  };
}
