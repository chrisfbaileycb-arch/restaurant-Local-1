import { DEMO_MENU, MENU_CATEGORIES, type MenuItem } from '@/data/menu';
import { DEFAULT_TAX_RATE, DEMO_HOURS } from '@/data/platform';
import { SITE_TEMPLATES, matchTemplate } from '@/data/vibe';
import type { TaxClassId } from '@/data/taxClasses';

export type StaffRoleId = 'owner' | 'manager' | 'cashier' | 'kitchen';

export interface StaffPinEntry {
  id: string;
  name: string;
  role: StaffRoleId;
  pin: string;
  active: boolean;
}

export interface TableConfig {
  id: string;
  label: string;
  area: string;
  seats: number;
  qrEnabled: boolean;
}

export interface StationRouteConfig {
  id: string;
  name: string;
  categoryNames: string[];
  deviceKind: string;
  heartbeatThresholdSec: number;
  blocking: boolean;
}

export interface TenantHoursRow {
  day: string;
  open: string;
  closed?: boolean;
}

export interface TenantMenuItem extends MenuItem {
  description?: string;
  available?: boolean;
}

export interface RestaurantTenantConfig {
  // Brand & Storefront
  name: string;
  tagline: string;
  conceptId: string;
  templateId: string;
  accentColor: string;
  logoUrl: string | null;
  vibeText: string;
  announcement: string;
  announcementOn: boolean;
  address: string;
  phone: string;
  hours: TenantHoursRow[];
  socials: string[];
  hiringEnabled: boolean;
  orderingEnabled: boolean;

  // Menu Catalog
  categories: string[];
  menuItems: TenantMenuItem[];

  // Floor & Hardware
  tables: TableConfig[];
  stations: StationRouteConfig[];
  heartbeatIntervalSec: number;
  offlineQueueEnabled: boolean;
  phoneRegisterEnabled: boolean;

  // Business & Financial
  taxRate: number;
  tipPresets: number[];
  rewardProgramId: string;
  multiLocationEnabled: boolean;
  staffPins: StaffPinEntry[];
}

export interface TenantVersionSnapshot {
  version: number;
  publishedAt: string;
  publishedBy: string;
  note: string;
  config: RestaurantTenantConfig;
}

export interface RestaurantTenant {
  id: string;
  slug: string;
  customDomain: string | null;
  name: string;
  draftConfig: RestaurantTenantConfig;
  publishedConfig: RestaurantTenantConfig;
  publishedAt: string;
  currentVersion: number;
  versionHistory: TenantVersionSnapshot[];
  updatedAt: string;
}

export interface DraftDiffItem {
  area: 'Brand & Storefront' | 'Menu Catalog' | 'Floor & Hardware' | 'Business & Finance';
  summary: string;
}

export const DEFAULT_TENANT_ID = 'harbor-grill';
export const DEFAULT_TENANT_SLUG = 'harbor-grill';

export function cloneConfig(config: RestaurantTenantConfig): RestaurantTenantConfig {
  return JSON.parse(JSON.stringify(config)) as RestaurantTenantConfig;
}

export function slugifyRestaurantName(name: string): string {
  const cleaned = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'my-restaurant';
}

export function createDefaultConfig(overrides: Partial<RestaurantTenantConfig> = {}): RestaurantTenantConfig {
  const baseMenu: TenantMenuItem[] = DEMO_MENU.map((item) => ({
    ...item,
    description: item.mods?.length
      ? `Prepared fresh to order. Options: ${item.mods.slice(0, 2).join(', ')}.`
      : 'House favorite made fresh daily from local ingredients.',
    available: true,
  }));

  return {
    name: 'Harbor Grill & Craft',
    tagline: 'Wood-fired burgers, coastal plates & small-batch coffee in Riverside.',
    conceptId: 'restaurant',
    templateId: 'warm-diner',
    accentColor: '#ea580c',
    logoUrl: null,
    vibeText: 'Warm neighborhood bistro with wood-fired comfort food and craft pours',
    announcement: 'Friday patio live music 6–9 PM · 0% commission direct pickup open now.',
    announcementOn: true,
    address: '412 Harbor St, Riverside, CA 92501',
    phone: '(951) 555-0192',
    hours: DEMO_HOURS.map((h) => ({ ...h })),
    socials: ['Instagram', 'Facebook', 'Google Reviews'],
    hiringEnabled: true,
    orderingEnabled: true,

    categories: [...MENU_CATEGORIES],
    menuItems: baseMenu,

    tables: [
      { id: 'table-1', label: 'Table 1', area: 'Main Dining Floor', seats: 4, qrEnabled: true },
      { id: 'table-2', label: 'Table 2', area: 'Main Dining Floor', seats: 2, qrEnabled: true },
      { id: 'table-3', label: 'Table 3 (Window)', area: 'Main Dining Floor', seats: 4, qrEnabled: true },
      { id: 'table-4', label: 'Table 4 (Booth)', area: 'Main Dining Floor', seats: 6, qrEnabled: true },
      { id: 'bar-1', label: 'Bar Seat 1', area: 'Craft Bar & Lounge', seats: 2, qrEnabled: true },
      { id: 'bar-2', label: 'Bar Seat 2', area: 'Craft Bar & Lounge', seats: 2, qrEnabled: true },
      { id: 'patio-1', label: 'Patio 1 (Garden)', area: 'Outdoor Patio', seats: 4, qrEnabled: true },
      { id: 'patio-2', label: 'Patio 2 (Covered)', area: 'Outdoor Patio', seats: 6, qrEnabled: true },
      { id: 'takeout', label: 'Takeout Counter', area: 'Order Pickup Counter', seats: 0, qrEnabled: true },
    ],
    stations: [
      {
        id: 'st-grill',
        name: 'Hot Line / Grill KDS',
        categoryNames: ['Popular', 'Food'],
        deviceKind: 'kitchen-printer',
        heartbeatThresholdSec: 45,
        blocking: true,
      },
      {
        id: 'st-bar',
        name: 'Espresso & Cold Bar',
        categoryNames: ['Coffee', 'Cold Bar', 'Beer & Wine'],
        deviceKind: 'receipt-printer',
        heartbeatThresholdSec: 45,
        blocking: false,
      },
      {
        id: 'st-pastry',
        name: 'Expo & Bakery Pass',
        categoryNames: ['Sweets'],
        deviceKind: 'kds',
        heartbeatThresholdSec: 45,
        blocking: true,
      },
    ],
    heartbeatIntervalSec: 45,
    offlineQueueEnabled: true,
    phoneRegisterEnabled: true,

    taxRate: DEFAULT_TAX_RATE,
    tipPresets: [15, 18, 20, 25],
    rewardProgramId: 'punch',
    multiLocationEnabled: true,
    staffPins: [
      { id: 'pin-owner', name: 'Chris B. (Owner)', role: 'owner', pin: '9999', active: true },
      { id: 'pin-mgr', name: 'Sarah M. (Floor Manager)', role: 'manager', pin: '4444', active: true },
      { id: 'pin-cashier', name: 'Alexis R. (Cashier)', role: 'cashier', pin: '1111', active: true },
      { id: 'pin-kitchen', name: 'Marco T. (Line Lead)', role: 'kitchen', pin: '2222', active: true },
    ],
    ...overrides,
  };
}

export function createSeedTenant(): RestaurantTenant {
  const initialPublishedAt = '2026-12-12T16:30:00.000Z';
  const baseConfig = createDefaultConfig();

  return {
    id: DEFAULT_TENANT_ID,
    slug: DEFAULT_TENANT_SLUG,
    customDomain: 'harborgrill.lovelocaleats.com',
    name: baseConfig.name,
    draftConfig: cloneConfig(baseConfig),
    publishedConfig: cloneConfig(baseConfig),
    publishedAt: initialPublishedAt,
    currentVersion: 1,
    versionHistory: [
      {
        version: 1,
        publishedAt: initialPublishedAt,
        publishedBy: 'Chris B. (Owner)',
        note: 'Initial production launch snapshot',
        config: cloneConfig(baseConfig),
      },
    ],
    updatedAt: initialPublishedAt,
  };
}

export const BELLA_ITALIA_SLUG = 'bella-italia';

export function createBellaItaliaTenant(): RestaurantTenant {
  const initialPublishedAt = '2026-12-12T17:00:00.000Z';
  const bellaMenu: TenantMenuItem[] = [
    {
      id: 'bi-margherita',
      name: 'Wood-Fired Margherita',
      price: 1650,
      category: 'Wood-Fired Pizza',
      mods: ['Extra Bufala', 'Hot Honey Drizzle', 'Gluten-Free Crust'],
      taxClass: 'prepared',
      description: 'San Marzano tomato, fior di latte mozzarella, fresh basil & cold-pressed olive oil.',
      available: true,
    },
    {
      id: 'bi-diavola',
      name: 'Spicy Soppressata Diavola',
      price: 1895,
      category: 'Wood-Fired Pizza',
      mods: ['Calabrian Chiles', 'Extra Mozzarella'],
      taxClass: 'prepared',
      description: 'Crisp soppressata, aged provolone, Calabrian chili oil & charred crust.',
      available: true,
    },
    {
      id: 'bi-bolognese',
      name: 'Tagliatelle al Ragù Bolognese',
      price: 2150,
      category: 'Handmade Pasta',
      mods: ['Extra Parmigiano', 'Add Meatball'],
      taxClass: 'prepared',
      description: 'Fresh egg ribbon pasta tossed in 6-hour braised beef & veal ragù.',
      available: true,
    },
    {
      id: 'bi-cacio',
      name: 'Tonnarelli Cacio e Pepe',
      price: 1850,
      category: 'Handmade Pasta',
      mods: ['Black Truffle Shavings', 'Gluten-Free Pasta'],
      taxClass: 'prepared',
      description: 'Cracked Sarawak black pepper & 24-month aged Pecorino Romano emulsion.',
      available: true,
    },
    {
      id: 'bi-burrata',
      name: 'Burrata & Heirloom Tomato',
      price: 1450,
      category: 'Antipasti',
      mods: ['Add Prosciutto', 'Extra Focaccia'],
      taxClass: 'prepared',
      description: 'Creamy Pugliese burrata, vine tomatoes, aged balsamic & warm rosemary focaccia.',
      available: true,
    },
    {
      id: 'bi-calamari',
      name: 'Crispy Calamari Fritti',
      price: 1550,
      category: 'Antipasti',
      mods: ['Spicy Marinara', 'Lemon Aioli'],
      taxClass: 'prepared',
      description: 'Lightly dusted squid & cherry peppers with house marinara and charred lemon.',
      available: true,
    },
    {
      id: 'bi-tiramisu',
      name: 'Classic Espresso Tiramisu',
      price: 950,
      category: 'Dolci',
      mods: ['Extra Cocoa', 'To-Go Box'],
      taxClass: 'prepared',
      description: 'Savoiardi soaked in double espresso layered with whipped mascarpone.',
      available: true,
    },
    {
      id: 'bi-cannoli',
      name: 'Sicilian Pistachio Cannoli',
      price: 850,
      category: 'Dolci',
      mods: ['Chocolate Chips'],
      taxClass: 'prepared',
      description: 'Crisp pastry shells piped to order with sweet sheep-milk ricotta & pistachios.',
      available: true,
    },
    {
      id: 'bi-chianti',
      name: 'Chianti Classico (Glass)',
      price: 1200,
      category: 'Wine & Espresso',
      mods: ['6oz Pour', '9oz Pour'],
      taxClass: 'alcohol',
      description: 'Tuscan Sangiovese with bright cherry, savory herbs and smooth oak finish.',
      available: true,
    },
    {
      id: 'bi-espresso',
      name: 'Double Espresso Macchiato',
      price: 475,
      category: 'Wine & Espresso',
      mods: ['Oat Milk', 'Decaf'],
      taxClass: 'prepared',
      description: 'Northern Italian dark roast pulled fresh with a dollop of velvety microfoam.',
      available: true,
    },
  ];

  const baseConfig = createDefaultConfig({
    name: 'Bella Italia Trattoria',
    tagline: 'Wood-fired Neapolitan pizza, handmade pasta & Tuscan pours — zero commission ordering.',
    conceptId: 'restaurant',
    templateId: 'warm-diner',
    accentColor: '#c2410c',
    vibeText: 'Warm candlelit neighborhood Italian trattoria with wood-fired brick oven',
    announcement: 'Fresh truffle tagliatelle nightly from 5 PM · Order direct with 0% commission.',
    address: '218 Via Roma Ave, Riverside, CA 92501',
    phone: '(951) 555-0244',
    categories: ['Wood-Fired Pizza', 'Handmade Pasta', 'Antipasti', 'Dolci', 'Wine & Espresso'],
    menuItems: bellaMenu,
    stations: [
      {
        id: 'bi-oven',
        name: 'Wood-Fired Brick Oven',
        categoryNames: ['Wood-Fired Pizza'],
        deviceKind: 'kitchen-printer',
        heartbeatThresholdSec: 45,
        blocking: true,
      },
      {
        id: 'bi-pasta',
        name: 'Sauté & Pasta Line KDS',
        categoryNames: ['Handmade Pasta', 'Antipasti'],
        deviceKind: 'kds',
        heartbeatThresholdSec: 45,
        blocking: true,
      },
      {
        id: 'bi-bar',
        name: 'Wine & Espresso Bar',
        categoryNames: ['Wine & Espresso', 'Dolci'],
        deviceKind: 'receipt-printer',
        heartbeatThresholdSec: 45,
        blocking: false,
      },
    ],
  });

  return {
    id: BELLA_ITALIA_SLUG,
    slug: BELLA_ITALIA_SLUG,
    customDomain: 'bellaitalia.lovelocaleats.com',
    name: baseConfig.name,
    draftConfig: cloneConfig(baseConfig),
    publishedConfig: cloneConfig(baseConfig),
    publishedAt: initialPublishedAt,
    currentVersion: 1,
    versionHistory: [
      {
        version: 1,
        publishedAt: initialPublishedAt,
        publishedBy: 'Chris B. (Owner)',
        note: 'Bella Italia demo launch snapshot',
        config: cloneConfig(baseConfig),
      },
    ],
    updatedAt: initialPublishedAt,
  };
}

export function computeDraftDiff(
  draft: RestaurantTenantConfig,
  published: RestaurantTenantConfig,
): DraftDiffItem[] {
  const diffs: DraftDiffItem[] = [];

  if (draft.name !== published.name) {
    diffs.push({ area: 'Brand & Storefront', summary: `Restaurant name: "${published.name}" → "${draft.name}"` });
  }
  if (draft.tagline !== published.tagline) {
    diffs.push({ area: 'Brand & Storefront', summary: 'Updated storefront hero tagline' });
  }
  if (draft.templateId !== published.templateId || draft.accentColor !== published.accentColor) {
    diffs.push({ area: 'Brand & Storefront', summary: `Theme changed to ${draft.templateId}` });
  }
  if (draft.announcement !== published.announcement || draft.announcementOn !== published.announcementOn) {
    diffs.push({ area: 'Brand & Storefront', summary: 'Updated announcement banner' });
  }
  if (
    draft.address !== published.address ||
    draft.phone !== published.phone ||
    draft.logoUrl !== published.logoUrl ||
    draft.hiringEnabled !== published.hiringEnabled ||
    draft.orderingEnabled !== published.orderingEnabled ||
    JSON.stringify(draft.hours) !== JSON.stringify(published.hours) ||
    JSON.stringify(draft.socials) !== JSON.stringify(published.socials)
  ) {
    diffs.push({ area: 'Brand & Storefront', summary: 'Updated contact, hours, logo, or page toggles' });
  }

  if (
    JSON.stringify(draft.categories) !== JSON.stringify(published.categories) ||
    JSON.stringify(draft.menuItems) !== JSON.stringify(published.menuItems)
  ) {
    const delta = draft.menuItems.length - published.menuItems.length;
    const label =
      delta > 0
        ? `Added ${delta} menu item${delta === 1 ? '' : 's'}`
        : delta < 0
        ? `Removed ${Math.abs(delta)} menu item${Math.abs(delta) === 1 ? '' : 's'}`
        : 'Edited menu items, prices, or categories';
    diffs.push({ area: 'Menu Catalog', summary: label });
  }

  if (
    JSON.stringify(draft.tables) !== JSON.stringify(published.tables) ||
    JSON.stringify(draft.stations) !== JSON.stringify(published.stations) ||
    draft.heartbeatIntervalSec !== published.heartbeatIntervalSec ||
    draft.offlineQueueEnabled !== published.offlineQueueEnabled ||
    draft.phoneRegisterEnabled !== published.phoneRegisterEnabled
  ) {
    diffs.push({ area: 'Floor & Hardware', summary: 'Updated table map, station routing, or heartbeat settings' });
  }

  if (
    draft.taxRate !== published.taxRate ||
    JSON.stringify(draft.tipPresets) !== JSON.stringify(published.tipPresets) ||
    draft.rewardProgramId !== published.rewardProgramId ||
    draft.multiLocationEnabled !== published.multiLocationEnabled ||
    JSON.stringify(draft.staffPins) !== JSON.stringify(published.staffPins)
  ) {
    diffs.push({ area: 'Business & Finance', summary: 'Updated tax rate, tip presets, rewards, or staff PINs' });
  }

  return diffs;
}

export function hasUnpublishedChanges(tenant: RestaurantTenant): boolean {
  return computeDraftDiff(tenant.draftConfig, tenant.publishedConfig).length > 0;
}

export function publishTenantDraft(
  tenant: RestaurantTenant,
  note = 'Published studio updates',
  actor = 'Owner',
  nowIso: string = new Date().toISOString(),
): RestaurantTenant {
  const nextVersion = tenant.currentVersion + 1;
  const publishedSnapshot = cloneConfig(tenant.draftConfig);
  const snapshotEntry: TenantVersionSnapshot = {
    version: nextVersion,
    publishedAt: nowIso,
    publishedBy: actor,
    note: note.trim() || `Release v${nextVersion}`,
    config: cloneConfig(publishedSnapshot),
  };

  return {
    ...tenant,
    name: publishedSnapshot.name,
    publishedConfig: publishedSnapshot,
    publishedAt: nowIso,
    currentVersion: nextVersion,
    versionHistory: [snapshotEntry, ...tenant.versionHistory].slice(0, 20),
    updatedAt: nowIso,
  };
}

export function rollbackTenantVersion(
  tenant: RestaurantTenant,
  targetVersion: number,
  actor = 'Owner',
  nowIso: string = new Date().toISOString(),
): RestaurantTenant {
  const target = tenant.versionHistory.find((v) => v.version === targetVersion);
  if (!target) return tenant;

  const restored = cloneConfig(target.config);
  const nextVersion = tenant.currentVersion + 1;
  const rollbackSnapshot: TenantVersionSnapshot = {
    version: nextVersion,
    publishedAt: nowIso,
    publishedBy: actor,
    note: `Rolled back to v${targetVersion}`,
    config: cloneConfig(restored),
  };

  return {
    ...tenant,
    name: restored.name,
    draftConfig: cloneConfig(restored),
    publishedConfig: restored,
    publishedAt: nowIso,
    currentVersion: nextVersion,
    versionHistory: [rollbackSnapshot, ...tenant.versionHistory].slice(0, 20),
    updatedAt: nowIso,
  };
}

export function discardDraftChanges(tenant: RestaurantTenant): RestaurantTenant {
  return {
    ...tenant,
    draftConfig: cloneConfig(tenant.publishedConfig),
    updatedAt: new Date().toISOString(),
  };
}

export function verifyStaffPin(config: RestaurantTenantConfig, pin: string): StaffPinEntry | null {
  const normalized = pin.trim();
  if (!normalized) return null;
  return config.staffPins.find((entry) => entry.active && entry.pin === normalized) || null;
}

/**
 * Security guardrail: Only owners and managers may exit Floor Ops back into Builder Studio.
 * Cashiers and kitchen staff are locked strictly inside the operational runtime.
 */
export function canAccessBuilderStudio(role: StaffRoleId | null | undefined): boolean {
  return role === 'owner' || role === 'manager';
}

export interface CopilotDraftMutationResult {
  nextDraft: RestaurantTenantConfig;
  summary: string;
  changedFields: string[];
}

/**
 * Parses natural-language vibe-coding commands inside Builder Studio and mutates
 * ONLY draftConfig (never touching publishedConfig until Publish Live is clicked).
 */
export function applyVibeCopilotPrompt(
  draft: RestaurantTenantConfig,
  rawPrompt: string,
): CopilotDraftMutationResult {
  const prompt = rawPrompt.trim();
  const lower = prompt.toLowerCase();
  const next = cloneConfig(draft);
  const changedFields: string[] = [];
  const actions: string[] = [];

  // 1. Template / Vibe matching (only when theme/vibe/style intent is expressed)
  const hasThemeIntent = /(theme|template|vibe|style|look|switch\s+to|make\s+it)/i.test(lower);
  const explicitTemplate = hasThemeIntent
    ? SITE_TEMPLATES.find((t) => lower.includes(t.id) || lower.includes(t.name.toLowerCase()))
    : undefined;
  if (explicitTemplate) {
    next.templateId = explicitTemplate.id;
    next.vibeText = prompt;
    changedFields.push('templateId');
    actions.push(`Switched theme template to ${explicitTemplate.name}`);
  } else if (hasThemeIntent || /\b(moody|cozy|minimal|sweet shop|night bar|warm diner|street bold|coastal catch)\b/i.test(lower)) {
    const matched = matchTemplate(lower);
    if (matched.score > 0) {
      next.templateId = matched.template.id;
      next.vibeText = prompt;
      changedFields.push('templateId');
      actions.push(`Matched "${matched.template.name}" theme from your vibe`);
    }
  }

  // 2. Rename restaurant
  const renameMatch = prompt.match(
    /(?:rename(?:\s+(?:the\s+)?(?:restaurant|shop|store|cafe|spot|place|it))?\s+to|name\s+it|call\s+it|change\s+(?:the\s+)?name\s+to)\s+["']?([^"'\n.]+?)["']?(?:\s*$|\s+and\s+)/i,
  );
  if (renameMatch && renameMatch[1].trim().length >= 2) {
    next.name = renameMatch[1].trim();
    changedFields.push('name');
    actions.push(`Renamed draft restaurant to "${next.name}"`);
  }

  // 3. Announcement banner
  const bannerMatch = prompt.match(/(?:banner|announcement)(?:\s+to|\s*[:=]\s*|\s+about\s+)\s*["']?([^"'\n]+)["']?/i);
  if (bannerMatch && bannerMatch[1].trim()) {
    next.announcement = bannerMatch[1].trim();
    next.announcementOn = true;
    changedFields.push('announcement');
    actions.push(`Updated draft announcement banner to "${next.announcement}"`);
  } else if (/hide\s+(?:the\s+)?banner/i.test(lower)) {
    next.announcementOn = false;
    changedFields.push('announcementOn');
    actions.push('Hidden storefront announcement banner in draft');
  }

  // 4. Tagline update
  const taglineMatch = prompt.match(/tagline(?:\s+to|\s*[:=]\s*)\s*["']?([^"'\n]+)["']?/i);
  if (taglineMatch && taglineMatch[1].trim()) {
    next.tagline = taglineMatch[1].trim();
    changedFields.push('tagline');
    actions.push(`Updated storefront tagline to "${next.tagline}"`);
  }

  // 5. Add menu item: "add Truffle Flatbread for $15.50 to Food" or "add Spicy Margarita $12"
  const addItemMatch = prompt.match(
    /add\s+([a-z0-9 &'-]+?)\s+(?:for\s+)?\$?(\d+(?:\.\d{1,2})?)(?:\s+(?:to|under|in)\s+([a-z0-9 &'-]+))?/i,
  );
  if (addItemMatch) {
    const itemName = addItemMatch[1].trim();
    const dollars = parseFloat(addItemMatch[2]);
    const rawCat = addItemMatch[3]?.trim();
    if (itemName && Number.isFinite(dollars) && dollars > 0) {
      const targetCat =
        (rawCat && next.categories.find((c) => c.toLowerCase() === rawCat.toLowerCase())) ||
        rawCat ||
        next.categories[0] ||
        'Popular';
      if (!next.categories.includes(targetCat)) {
        next.categories.push(targetCat);
      }
      const priceCents = Math.round(dollars * 100);
      const taxClass: TaxClassId = /\b(beer|wine|ipa|cocktail|margarita|lager)\b/i.test(itemName)
        ? 'alcohol'
        : 'prepared';
      next.menuItems.unshift({
        id: `draft-${Date.now().toString(36)}`,
        name: itemName,
        price: priceCents,
        category: targetCat,
        description: 'Added via AI Vibe-Code Copilot in Draft Studio.',
        mods: [],
        taxClass,
        available: true,
      });
      changedFields.push('menuItems');
      actions.push(`Added "${itemName}" ($${(priceCents / 100).toFixed(2)}) to ${targetCat}`);
    }
  }

  // 6. Tip presets: "tip presets to 18, 20, 25"
  const tipMatch = prompt.match(/tip(?:s|\s+presets)?(?:\s+to)?\s+(\d{1,2})[,\s/]+(\d{1,2})[,\s/]+(\d{1,2})(?:[,\s/]+(\d{1,2}))?/i);
  if (tipMatch) {
    const nums = [tipMatch[1], tipMatch[2], tipMatch[3], tipMatch[4]]
      .filter(Boolean)
      .map((n) => Math.min(50, Math.max(0, parseInt(n, 10))));
    next.tipPresets = nums;
    changedFields.push('tipPresets');
    actions.push(`Updated register tip presets to ${nums.map((n) => `${n}%`).join(' / ')}`);
  }

  // 7. Heartbeat threshold: "heartbeat to 30 seconds"
  const hbMatch = prompt.match(/heartbeat(?:\s+(?:threshold|interval))?(?:\s+to)?\s+(\d{1,3})\s*(?:s|sec|seconds)?/i);
  if (hbMatch) {
    const secs = Math.min(300, Math.max(10, parseInt(hbMatch[1], 10)));
    next.heartbeatIntervalSec = secs;
    next.stations = next.stations.map((s) => ({ ...s, heartbeatThresholdSec: secs }));
    changedFields.push('heartbeatIntervalSec');
    actions.push(`Set station heartbeat threshold to ${secs}s across all stations`);
  }

  // 8. Tax rate: "tax rate to 9.25%"
  const taxMatch = prompt.match(/tax(?:\s+rate)?(?:\s+to)?\s+(\d+(?:\.\d{1,3})?)\s*%/i);
  if (taxMatch) {
    const pct = parseFloat(taxMatch[1]);
    if (Number.isFinite(pct) && pct >= 0 && pct <= 25) {
      next.taxRate = Number((pct / 100).toFixed(5));
      changedFields.push('taxRate');
      actions.push(`Updated draft sales tax rate to ${pct.toFixed(2)}%`);
    }
  }

  if (actions.length === 0) {
    // Still treat as a vibe refinement note so the user sees immediate feedback
    next.vibeText = prompt;
    changedFields.push('vibeText');
    actions.push(
      'Saved your creative direction to the draft brief. Try commands like "Switch theme to Night Bar", "Add Truffle Flatbread $15.50 to Food", or "Set banner to Friday Patio Music 6-9pm".',
    );
  }

  return {
    nextDraft: next,
    summary: actions.join(' · '),
    changedFields,
  };
}
