import React, { useMemo, useState } from 'react';
import {
  Globe,
  Plus,
  Trash2,
  Smartphone,
  Monitor,
  UtensilsCrossed,
  Palette,
  Megaphone,
  Check,
} from 'lucide-react';
import { SITE_TEMPLATES } from '@/data/vibe';
import { BUSINESS_TYPES, formatCents } from '@/data/platform';
import { TAX_CLASSES, type TaxClassId } from '@/data/taxClasses';
import OnePageSiteTemplate from '@/components/website/OnePageSiteTemplate';
import LogoCreator from '@/components/site/LogoCreator';
import {
  slugifyRestaurantName,
  type RestaurantTenant,
  type RestaurantTenantConfig,
  type TenantMenuItem,
} from '@/lib/tenantModel';

interface StudioDesignModuleProps {
  tenant: RestaurantTenant;
  onUpdateDraft: (updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig) => void;
  onUpdateMeta: (patch: { slug?: string; customDomain?: string | null }) => void;
}

const ACCENT_PRESETS = [
  { label: 'Ember Orange', value: '#ea580c' },
  { label: 'Bistro Crimson', value: '#e11d48' },
  { label: 'Emerald Herb', value: '#059669' },
  { label: 'Coastal Navy', value: '#1d4ed8' },
  { label: 'Charcoal Ink', value: '#1c1917' },
];

const StudioDesignModule: React.FC<StudioDesignModuleProps> = ({
  tenant,
  onUpdateDraft,
  onUpdateMeta,
}) => {
  const draft = tenant.draftConfig;
  const [subTab, setSubTab] = useState<'brand' | 'menu' | 'logo'>('brand');
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [previewTarget, setPreviewTarget] = useState<'draft' | 'published'>('draft');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [newCategory, setNewCategory] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [newItemPrice, setNewItemPrice] = useState('14.50');
  const [newItemCategory, setNewItemCategory] = useState(draft.categories[0] || 'Food');
  const [newItemMods, setNewItemMods] = useState('');
  const [newItemTaxClass, setNewItemTaxClass] = useState<TaxClassId>('prepared');

  const previewConfig = previewTarget === 'draft' ? tenant.draftConfig : tenant.publishedConfig;

  const filteredMenu = useMemo(() => {
    if (selectedCategory === 'All') return draft.menuItems;
    return draft.menuItems.filter((item) => item.category === selectedCategory);
  }, [draft.menuItems, selectedCategory]);

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newCategory.trim();
    if (!trimmed || draft.categories.includes(trimmed)) return;
    onUpdateDraft((d) => ({ ...d, categories: [...d.categories, trimmed] }));
    setNewItemCategory(trimmed);
    setNewCategory('');
  };

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newItemName.trim();
    const dollars = parseFloat(newItemPrice);
    if (!name || !Number.isFinite(dollars) || dollars <= 0) return;

    const item: TenantMenuItem = {
      id: `item-${Date.now().toString(36)}`,
      name,
      price: Math.round(dollars * 100),
      category: newItemCategory || draft.categories[0] || 'Food',
      description: 'Freshly prepared to order.',
      mods: newItemMods
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean),
      taxClass: newItemTaxClass,
      available: true,
    };

    onUpdateDraft((d) => ({
      ...d,
      categories: d.categories.includes(item.category) ? d.categories : [...d.categories, item.category],
      menuItems: [item, ...d.menuItems],
    }));

    setNewItemName('');
    setNewItemMods('');
  };

  const handleUpdateItemPrice = (id: string, dollarsStr: string) => {
    const dollars = parseFloat(dollarsStr);
    if (!Number.isFinite(dollars) || dollars < 0) return;
    onUpdateDraft((d) => ({
      ...d,
      menuItems: d.menuItems.map((it) =>
        it.id === id ? { ...it, price: Math.round(dollars * 100) } : it,
      ),
    }));
  };

  const handleDeleteItem = (id: string) => {
    onUpdateDraft((d) => ({
      ...d,
      menuItems: d.menuItems.filter((it) => it.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Storefront &amp; Menu Designer
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Customize your brand identity, domain, theme, and live menu catalog safely in Draft Mode.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          {(
            [
              { id: 'brand', label: 'Brand & Domain', icon: Palette },
              { id: 'menu', label: `Menu Catalog (${draft.menuItems.length})`, icon: UtensilsCrossed },
              { id: 'logo', label: 'Logo Studio', icon: Globe },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                  subTab === t.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        {/* Left Editor Panel */}
        <div className="space-y-5">
          {subTab === 'brand' && (
            <>
              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Identity &amp; Domain
                </h2>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-stone-700">Restaurant Name</label>
                    <input
                      type="text"
                      value={draft.name}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, name: e.target.value }))
                      }
                      data-testid="studio-restaurant-name-input"
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-medium outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Concept Type</label>
                    <select
                      value={draft.conceptId}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, conceptId: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                    >
                      {BUSINESS_TYPES.map((bt) => (
                        <option key={bt.id} value={bt.id}>
                          {bt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-stone-700">Storefront Tagline</label>
                    <input
                      type="text"
                      value={draft.tagline}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, tagline: e.target.value }))
                      }
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Public URL Slug</label>
                    <div className="mt-1 flex items-center rounded-xl border border-stone-300 bg-stone-50 px-3 py-2 text-sm">
                      <span className="font-mono text-xs text-stone-400">/r/</span>
                      <input
                        type="text"
                        value={tenant.slug}
                        onChange={(e) => onUpdateMeta({ slug: slugifyRestaurantName(e.target.value) })}
                        className="w-full bg-transparent pl-1 font-mono text-sm font-semibold text-stone-900 outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Custom Domain</label>
                    <input
                      type="text"
                      value={tenant.customDomain || ''}
                      onChange={(e) => onUpdateMeta({ customDomain: e.target.value })}
                      placeholder={`${tenant.slug}.lovelocaleats.com`}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 font-mono text-xs outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Visual Theme &amp; Accent
                </h2>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {SITE_TEMPLATES.map((tpl) => {
                    const active = draft.templateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => onUpdateDraft((d) => ({ ...d, templateId: tpl.id }))}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-stone-900 bg-stone-900 text-white shadow-sm'
                            : 'border-stone-200 bg-white hover:border-stone-400'
                        }`}
                      >
                        <div className={`h-8 w-full rounded-lg bg-gradient-to-r ${tpl.hero}`} />
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-xs font-extrabold">{tpl.name}</span>
                          {active && <Check className="h-3.5 w-3.5 text-amber-400" />}
                        </div>
                        <p className={`mt-0.5 text-[11px] ${active ? 'text-stone-300' : 'text-stone-500'}`}>
                          {tpl.vibe}
                        </p>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-stone-600">Accent:</span>
                  {ACCENT_PRESETS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => onUpdateDraft((d) => ({ ...d, accentColor: c.value }))}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                        draft.accentColor === c.value
                          ? 'border-stone-900 bg-stone-900 text-white'
                          : 'border-stone-200 bg-white text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: c.value }} />
                      {c.label}
                    </button>
                  ))}
                </div>
              </section>

              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-stone-500">
                    <Megaphone className="h-4 w-4 text-orange-600" /> Announcement Banner &amp; Contact
                  </h2>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-bold text-stone-700">
                    <input
                      type="checkbox"
                      checked={draft.announcementOn}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, announcementOn: e.target.checked }))
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    Show Banner
                  </label>
                </div>
                <input
                  type="text"
                  value={draft.announcement}
                  onChange={(e) => onUpdateDraft((d) => ({ ...d, announcement: e.target.value }))}
                  placeholder="Weekend special or patio live music notice…"
                  className="mt-3 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                />
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs font-bold text-stone-700">Street Address</label>
                    <input
                      type="text"
                      value={draft.address}
                      onChange={(e) => onUpdateDraft((d) => ({ ...d, address: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Phone Number</label>
                    <input
                      type="text"
                      value={draft.phone}
                      onChange={(e) => onUpdateDraft((d) => ({ ...d, phone: e.target.value }))}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-5">
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-700">
                    <input
                      type="checkbox"
                      checked={draft.orderingEnabled}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, orderingEnabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    0% Commission Online Ordering Enabled
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-bold text-stone-700">
                    <input
                      type="checkbox"
                      checked={draft.hiringEnabled}
                      onChange={(e) =>
                        onUpdateDraft((d) => ({ ...d, hiringEnabled: e.target.checked }))
                      }
                      className="h-4 w-4 accent-orange-600"
                    />
                    Show Hiring Inquiry Form
                  </label>
                </div>
              </section>
            </>
          )}

          {subTab === 'menu' && (
            <div className="space-y-5">
              {/* Add Category + Add Menu Item */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Add Menu Item to Draft
                </h2>
                <form onSubmit={handleAddItem} className="mt-3 grid gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    placeholder="Item name (e.g. Truffle Smash Burger)"
                    className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min="0.50"
                      required
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      placeholder="14.50"
                      className="w-28 rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums outline-none focus:border-orange-500"
                    />
                    <select
                      value={newItemCategory}
                      onChange={(e) => setNewItemCategory(e.target.value)}
                      className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500"
                    >
                      {draft.categories.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    value={newItemMods}
                    onChange={(e) => setNewItemMods(e.target.value)}
                    placeholder="Modifiers comma-separated (e.g. Gluten-free bun, Add bacon)"
                    className="rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newItemTaxClass}
                      onChange={(e) => setNewItemTaxClass(e.target.value as TaxClassId)}
                      className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs outline-none focus:border-orange-500"
                    >
                      {TAX_CLASSES.map((tc) => (
                        <option key={tc.id} value={tc.id}>
                          Tax: {tc.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-stone-800"
                    >
                      <Plus className="h-4 w-4" /> Add Item
                    </button>
                  </div>
                </form>

                <form onSubmit={handleAddCategory} className="mt-4 flex gap-2 border-t border-stone-100 pt-4">
                  <input
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="New category name (e.g. Patio Specials)"
                    className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-xs outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    className="rounded-xl border border-stone-300 bg-stone-50 px-3.5 py-2 text-xs font-bold text-stone-700 hover:bg-stone-100"
                  >
                    + Add Category
                  </button>
                </form>
              </section>

              {/* Category Filter & Editable Menu List */}
              <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center gap-1.5 pb-4">
                  {['All', ...draft.categories].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                        selectedCategory === cat
                          ? 'bg-stone-900 text-white'
                          : 'border border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="divide-y divide-stone-100">
                  {filteredMenu.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-stone-900">{item.name}</p>
                        <p className="text-xs text-stone-500">
                          {item.category}
                          {item.mods?.length ? ` · Mods: ${item.mods.join(', ')}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded-lg border border-stone-200 bg-stone-50 px-2 py-1">
                          <span className="text-xs text-stone-400">$</span>
                          <input
                            type="number"
                            step="0.05"
                            min="0"
                            defaultValue={(item.price / 100).toFixed(2)}
                            onBlur={(e) => handleUpdateItemPrice(item.id, e.target.value)}
                            className="w-16 bg-transparent pl-1 text-right text-xs font-bold tabular-nums text-stone-900 outline-none"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item.id)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${item.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          )}

          {subTab === 'logo' && (
            <LogoCreator
              shopName={draft.name}
              concept={draft.conceptId}
              vibe={draft.vibeText}
              savedUrl={draft.logoUrl}
              onLogo={(url) => onUpdateDraft((d) => ({ ...d, logoUrl: url }))}
            />
          )}
        </div>

        {/* Right Isolated Live Preview Pane */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-stone-200 bg-white px-4 py-3">
            <div className="inline-flex rounded-lg bg-stone-100 p-0.5 text-xs font-bold">
              <button
                type="button"
                onClick={() => setPreviewTarget('draft')}
                className={`rounded-md px-2.5 py-1 transition ${
                  previewTarget === 'draft' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
              >
                Draft Preview
              </button>
              <button
                type="button"
                onClick={() => setPreviewTarget('published')}
                className={`rounded-md px-2.5 py-1 transition ${
                  previewTarget === 'published' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
              >
                Live Published (v{tenant.currentVersion})
              </button>
            </div>

            <div className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('phone')}
                className={`rounded-md p-1.5 ${
                  previewDevice === 'phone' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
                aria-label="Mobile preview"
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`rounded-md p-1.5 ${
                  previewDevice === 'desktop' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
                aria-label="Desktop preview"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-stone-200 bg-stone-100/80 p-4">
            <div className="mb-3 flex items-center justify-between text-[11px] font-mono text-stone-500">
              <span>{tenant.customDomain || `${tenant.slug}.lovelocaleats.com`}</span>
              <span>
                {previewConfig.menuItems.length} items · {formatCents(previewConfig.menuItems[0]?.price || 0)} avg starter
              </span>
            </div>
            <div
              className={`mx-auto overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-lg transition-all ${
                previewDevice === 'phone' ? 'max-w-[380px]' : 'w-full'
              }`}
            >
              {previewConfig.announcementOn && previewConfig.announcement && (
                <div className="bg-stone-900 px-4 py-2 text-center text-xs font-bold text-amber-300">
                  {previewConfig.announcement}
                </div>
              )}
              <OnePageSiteTemplate
                shopName={previewConfig.name}
                tagline={previewConfig.tagline}
                conceptId={previewConfig.conceptId}
                templateId={previewConfig.templateId}
                items={previewConfig.menuItems.slice(0, 6).map((it) => ({
                  name: it.name,
                  price: it.price,
                  note: it.description || it.category,
                  modifiers: it.mods?.length,
                  image: it.image,
                  soldOut: it.available === false,
                }))}
                hours={previewConfig.hours}
                address={previewConfig.address}
                phone={previewConfig.phone}
                logoUrl={previewConfig.logoUrl}
                socials={previewConfig.socials}
                hiring={previewConfig.hiringEnabled}
                previewColumns={1}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudioDesignModule;
