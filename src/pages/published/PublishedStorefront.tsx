import React, { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ShoppingBag,
  Plus,
  Minus,
  CheckCircle2,
  MapPin,
  Phone,
  Clock,
  Utensils,
  QrCode,
  X,
  ArrowLeft,
  Lock,
} from 'lucide-react';
import { DEFAULT_TENANT_SLUG, type TenantMenuItem } from '@/lib/tenantModel';
import { useTenant } from '@/lib/tenantStore';
import { useOps } from '@/lib/opsStore';
import { templateById, conceptPreset } from '@/data/vibe';
import { formatCents } from '@/data/platform';
import BusinessHoursBlock, { openStatus } from '@/components/website/BusinessHoursBlock';
import ContactHiringForm from '@/components/website/ContactHiringForm';

interface CartLine {
  item: TenantMenuItem;
  qty: number;
  unitPrice: number;
}

const PublishedStorefront: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { tenant } = useTenant(slug || DEFAULT_TENANT_SLUG);
  const ops = useOps();

  const isDraftPreview = searchParams.get('preview') === 'draft';
  const tableLabel = searchParams.get('table');
  const areaLabel = searchParams.get('area');
  const isQrSource = searchParams.get('source') === 'qr';

  // Strict architectural isolation: live storefront reads publishedConfig exclusively
  // unless ?preview=draft is explicitly requested from Builder Studio.
  const config = isDraftPreview ? tenant.draftConfig : tenant.publishedConfig;
  const preset = conceptPreset(config.conceptId);
  const template = templateById(config.templateId || preset.templateId);
  const status = openStatus(config.hours);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [cart, setCart] = useState<Record<string, CartLine>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [tipPct, setTipPct] = useState<number>(config.tipPresets[1] ?? config.tipPresets[0] ?? 18);
  const [guestName, setGuestName] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [placedTicket, setPlacedTicket] = useState<{ ticketNumber: number; total: number } | null>(null);

  const categories = useMemo(
    () => ['All', ...config.categories],
    [config.categories],
  );

  const visibleItems = useMemo(() => {
    const active = config.menuItems.filter((item) => item.available !== false);
    if (selectedCategory === 'All') return active;
    return active.filter((item) => item.category === selectedCategory);
  }, [config.menuItems, selectedCategory]);

  const cartLines = Object.values(cart);
  const itemCount = cartLines.reduce((sum, l) => sum + l.qty, 0);
  const subtotal = cartLines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  const tax = Math.round(subtotal * config.taxRate);
  const tip = Math.round(subtotal * (tipPct / 100));
  const total = subtotal + tax + tip;

  const addItem = (item: TenantMenuItem) => {
    if (ops.is86(item.name)) return;
    const unitPrice = ops.priceFor(item.name, item.price);
    setCart((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: {
          item,
          qty: existing ? existing.qty + 1 : 1,
          unitPrice,
        },
      };
    });
  };

  const updateQty = (id: string, delta: number) => {
    setCart((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      const nextQty = existing.qty + delta;
      if (nextQty <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: { ...existing, qty: nextQty } };
    });
  };

  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cartLines.length === 0) return;

    const locationStr = tableLabel
      ? `${tableLabel}${areaLabel ? ` · ${areaLabel}` : ''}`
      : `Online Pickup${guestName.trim() ? ` · ${guestName.trim()}` : ''}`;

    const ticket = ops.addKDSTicket({
      orderType: tableLabel ? 'dine-in' : 'online',
      locationLabel: locationStr,
      serverName: guestName.trim() || (tableLabel ? 'Table QR Guest' : 'Direct Storefront'),
      station: 'Grill',
      priority: 'normal',
      status: 'queued',
      notes: orderNotes.trim() || undefined,
      items: cartLines.map((line, idx) => ({
        id: `ord-${Date.now()}-${idx}`,
        name: line.item.name,
        qty: line.qty,
        station:
          line.item.category === 'Coffee' || line.item.category === 'Cold Bar' || line.item.category === 'Beer & Wine'
            ? 'Bar'
            : 'Grill',
        done: false,
      })),
    });

    ops.decrementInventoryForItems(
      cartLines.map((line) => ({ name: line.item.name, qty: line.qty })),
    );

    setPlacedTicket({ ticketNumber: ticket.ticketNumber, total });
    setCart({});
    setOrderNotes('');
    setCartOpen(false);
  };

  return (
    <div className={`min-h-screen ${template.surface}`} data-testid="published-storefront">
      {/* Slim Draft Preview Bar — ONLY when opened with ?preview=draft from Builder Studio */}
      {isDraftPreview && (
        <div className="sticky top-0 z-50 flex flex-wrap items-center justify-between gap-2 bg-stone-950 px-4 py-2 text-xs text-white">
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            <span className="font-bold">Draft Preview Mode</span>
            <span className="text-stone-400">
              Viewing staged draftConfig (not yet visible to guests on /r/{tenant.slug})
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                searchParams.delete('preview');
                setSearchParams(searchParams);
              }}
              className="font-bold text-amber-300 underline underline-offset-2 hover:text-amber-200"
            >
              Switch to Published Live
            </button>
            <Link
              to={`/studio/${tenant.id}`}
              className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 font-bold text-white hover:bg-white/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Return to Builder Studio
            </Link>
          </div>
        </div>
      )}

      {/* Storefront Announcement Banner */}
      {config.announcementOn && config.announcement && (
        <div className="bg-stone-900 px-4 py-2.5 text-center text-xs font-bold tracking-wide text-amber-300">
          {config.announcement}
        </div>
      )}

      {/* Table QR Context Banner */}
      {(tableLabel || isQrSource) && (
        <div className="border-b border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center text-xs font-extrabold text-emerald-900">
          <span className="inline-flex items-center gap-1.5">
            <QrCode className="h-3.5 w-3.5 text-emerald-700" />
            {tableLabel
              ? `Table QR Ordering Active · ${tableLabel}${areaLabel ? ` (${areaLabel})` : ''}`
              : 'Contactless QR Menu Active · Orders route straight to the kitchen'}
          </span>
        </div>
      )}

      {/* Standalone Restaurant Hero Header — Zero platform marketing or builder chrome */}
      <header className={`bg-gradient-to-br ${template.hero} text-white`}>
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            {config.logoUrl ? (
              <img
                src={config.logoUrl}
                alt={`${config.name} logo`}
                className="h-16 w-16 shrink-0 rounded-2xl bg-white/15 object-cover shadow-md"
              />
            ) : (
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20 shadow-md">
                <Utensils className="h-8 w-8" />
              </div>
            )}
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1
                  data-testid="storefront-restaurant-name"
                  className={`text-3xl leading-tight sm:text-4xl ${template.font} text-white`}
                >
                  {config.name}
                </h1>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    status.open ? 'bg-white text-emerald-800' : 'bg-black/30 text-white'
                  }`}
                >
                  {status.label}
                </span>
              </div>
              <p className="mt-2 max-w-xl text-sm text-white/90 sm:text-base">{config.tagline}</p>
              <div className="mt-3 flex flex-wrap items-center gap-4 text-xs font-medium text-white/80">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" /> {config.address}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Phone className="h-3.5 w-3.5" /> {config.phone}
                </span>
              </div>
            </div>
          </div>

          {config.orderingEnabled && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              data-testid="storefront-open-cart-btn"
              className="inline-flex shrink-0 items-center justify-center gap-2.5 rounded-2xl bg-white px-5 py-3.5 text-sm font-extrabold text-stone-900 shadow-xl transition hover:scale-[1.02]"
            >
              <ShoppingBag className="h-4 w-4 text-orange-600" />
              {itemCount > 0 ? (
                <span className="tabular-nums">
                  View Order ({itemCount}) · {formatCents(subtotal)}
                </span>
              ) : (
                <span>{tableLabel ? `Start ${tableLabel} Tab` : 'Order Direct · 0% Fees'}</span>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Order Confirmation Banner */}
      {placedTicket && (
        <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
          <div
            data-testid="storefront-order-confirmed"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
              <div>
                <p className="font-extrabold">
                  Order #{placedTicket.ticketNumber} fired straight to the kitchen!
                </p>
                <p className="text-xs text-emerald-800">
                  Total charged: <span className="font-mono font-bold">{formatCents(placedTicket.total)}</span> · Prepared fresh now.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPlacedTicket(null)}
              className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-emerald-900 ring-1 ring-emerald-300"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Digital Menu & Ordering Grid */}
      <main className="mx-auto max-w-6xl space-y-12 px-4 py-8 sm:px-6">
        <section>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className={`text-2xl ${template.font} ${template.heading}`}>Menu</h2>
              <p className={`text-sm ${template.body}`}>
                Direct online ordering · zero third-party markup.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-bold transition ${
                    selectedCategory === cat
                      ? `bg-gradient-to-r ${template.button} text-white shadow-sm`
                      : `border ${template.card} ${template.body} hover:opacity-100`
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleItems.map((item) => {
              const isOut = ops.is86(item.name);
              const price = ops.priceFor(item.name, item.price);
              const inCartQty = cart[item.id]?.qty || 0;
              return (
                <div
                  key={item.id}
                  className={`flex flex-col justify-between border p-5 transition ${template.card} ${template.radius} ${
                    isOut ? 'opacity-60' : 'hover:shadow-md'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className={`text-[11px] font-bold uppercase tracking-wider ${template.body}`}>
                          {item.category}
                        </span>
                        <h3 className={`mt-0.5 text-base font-extrabold ${template.heading}`}>
                          {item.name}
                        </h3>
                      </div>
                      <span className={`shrink-0 font-mono text-sm font-extrabold tabular-nums ${template.heading}`}>
                        {formatCents(price)}
                      </span>
                    </div>
                    {item.description && (
                      <p className={`mt-2 text-xs leading-relaxed ${template.body}`}>
                        {item.description}
                      </p>
                    )}
                    {item.mods && item.mods.length > 0 && (
                      <p className={`mt-2 text-[11px] ${template.body}`}>
                        Options: {item.mods.join(' · ')}
                      </p>
                    )}
                  </div>

                  {config.orderingEnabled && (
                    <div className="mt-4 flex items-center justify-between border-t border-black/5 pt-3">
                      {isOut ? (
                        <span className="text-xs font-extrabold uppercase tracking-wider text-red-600">
                          Sold Out (86&apos;d)
                        </span>
                      ) : inCartQty > 0 ? (
                        <div className="flex w-full items-center justify-between">
                          <span className="text-xs font-bold text-emerald-700">
                            {inCartQty} in order
                          </span>
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateQty(item.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-300 bg-white text-stone-800 hover:bg-stone-100"
                              aria-label={`Remove one ${item.name}`}
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                              {inCartQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => addItem(item)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-white hover:bg-stone-800"
                              aria-label={`Add one more ${item.name}`}
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addItem(item)}
                          data-testid={`storefront-add-${item.id}`}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r ${template.button} px-3.5 py-2 text-xs font-extrabold text-white shadow-sm transition hover:opacity-95`}
                        >
                          <Plus className="h-3.5 w-3.5" /> Add to Order
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Hours, Location & Contact */}
        <section className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className={`flex items-center gap-2 text-xl ${template.font} ${template.heading}`}>
              <Clock className="h-5 w-5" /> Hours &amp; Location
            </h2>
            <BusinessHoursBlock
              template={template}
              rows={config.hours}
              address={config.address}
              phone={config.phone}
            />
          </div>
          <div className="space-y-4">
            <h2 className={`text-xl ${template.font} ${template.heading}`}>Visit or Join Our Team</h2>
            <ContactHiringForm
              template={template}
              shopName={config.name}
              hiring={config.hiringEnabled}
            />
          </div>
        </section>
      </main>

      {/* Clean Standalone Footer — No platform pricing/builder banners */}
      <footer className="border-t border-black/10 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 text-xs sm:px-6">
          <div className={template.body}>
            <span className="font-bold">{config.name}</span> · {config.address} · {config.phone}
          </div>
          <Link
            to={`/r/${tenant.slug}/ops`}
            className={`inline-flex items-center gap-1.5 font-semibold opacity-70 transition hover:opacity-100 ${template.body}`}
          >
            <Lock className="h-3 w-3" /> Staff Floor Operations
          </Link>
        </div>
      </footer>

      {/* Cart & Checkout Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/60 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col bg-white text-stone-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold">{config.name} Order</h2>
                <p className="text-xs text-stone-500">
                  {tableLabel ? `Pinned to ${tableLabel}` : 'Direct pickup · 0% commission'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {cartLines.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <ShoppingBag className="h-10 w-10 text-stone-300" />
                <p className="mt-3 font-bold text-stone-800">Your order is empty</p>
                <p className="mt-1 text-xs text-stone-500">
                  Add dishes or drinks from the menu to send straight to our kitchen.
                </p>
              </div>
            ) : (
              <form onSubmit={handleCheckout} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                  <div className="divide-y divide-stone-100">
                    {cartLines.map((line) => (
                      <div key={line.item.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0 flex-1">
                          <p className="font-bold text-stone-900">{line.item.name}</p>
                          <p className="text-xs tabular-nums text-stone-500">
                            {formatCents(line.unitPrice)} each
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(line.item.id, -1)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg border border-stone-200"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => addItem(line.item)}
                            className="flex h-7 w-7 items-center justify-center rounded-lg bg-stone-900 text-white"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      Tip our team
                    </label>
                    <div className="mt-2 grid grid-cols-5 gap-1.5">
                      {[0, ...config.tipPresets].map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => setTipPct(pct)}
                          className={`rounded-lg border py-2 text-xs font-bold tabular-nums transition ${
                            tipPct === pct
                              ? 'border-stone-900 bg-stone-900 text-white'
                              : 'border-stone-200 bg-stone-50 text-stone-700'
                          }`}
                        >
                          {pct === 0 ? 'None' : `${pct}%`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <input
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="Your name for pickup / table"
                      className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                    />
                    <input
                      type="text"
                      value={orderNotes}
                      onChange={(e) => setOrderNotes(e.target.value)}
                      placeholder="Allergies or kitchen notes (optional)"
                      className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
                    />
                  </div>
                </div>

                <div className="border-t border-stone-200 bg-stone-50 p-5 space-y-2 text-sm">
                  <div className="flex justify-between text-stone-600">
                    <span>Subtotal</span>
                    <span className="tabular-nums font-semibold">{formatCents(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Tax ({(config.taxRate * 100).toFixed(2)}%)</span>
                    <span className="tabular-nums font-semibold">{formatCents(tax)}</span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Tip ({tipPct}%)</span>
                    <span className="tabular-nums font-semibold">{formatCents(tip)}</span>
                  </div>
                  <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-extrabold text-stone-900">
                    <span>Total</span>
                    <span className="tabular-nums">{formatCents(total)}</span>
                  </div>
                  <button
                    type="submit"
                    data-testid="storefront-place-order-btn"
                    className="mt-3 w-full rounded-xl bg-orange-600 py-3.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-500"
                  >
                    Place Order · {formatCents(total)}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default PublishedStorefront;
