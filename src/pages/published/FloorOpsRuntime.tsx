import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  ChefHat,
  Package,
  BarChart3,
  Wifi,
  WifiOff,
  Lock,
  LogOut,
  Settings,
  ExternalLink,
  Smartphone,
  Monitor,
  Plus,
  Minus,
  Trash2,
  Banknote,
  CloudOff,
  CheckCircle2,
  Activity,
  ChevronDown,
  ShieldCheck,
  ShieldAlert,
  Delete,
  Bot,
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import {
  DEFAULT_TENANT_SLUG,
  canAccessBuilderStudio,
  verifyStaffPin,
  type StaffPinEntry,
  type TenantMenuItem,
} from '@/lib/tenantModel';
import { useTenant } from '@/lib/tenantStore';
import { useOps } from '@/lib/opsStore';
import { useDeviceHealth, sinceLabel } from '@/hooks/useDeviceHealth';
import {
  enqueueOfflineOrder,
  subscribeOfflineQueue,
  syncQueuedOrders,
  type QueuedPOSOrder,
} from '@/lib/offlineQueue';
import { formatCents, formatMoney, SALES_TREND } from '@/data/platform';
import HealthBanner from '@/components/site/HealthBanner';
import DeviceBar from '@/components/site/DeviceBar';
import ZeroHardware, { type StationView } from '@/components/site/ZeroHardware';
import { OfflineQueueModal } from '@/components/pos/OfflineQueueModal';
import KitchenDisplaySystem from '@/components/kds/KitchenDisplaySystem';
import StationMonitor from '@/components/site/StationMonitor';
import InventoryAlerts from '@/components/inventory/InventoryAlerts';
import DailySalesSummary from '@/components/sales/DailySalesSummary';
import CopilotDock, { askCopilot } from '@/components/site/CopilotDock';
import type { LoadedMenu } from '@/lib/menuStore';
import { EMPTY_TAX_PROFILE } from '@/lib/taxEngine';

type OpsTabId = 'register' | 'kds' | 'inventory' | 'sales';

interface TicketLine {
  item: TenantMenuItem;
  qty: number;
  unitPrice: number;
}

const VALID_TABS: OpsTabId[] = ['register', 'kds', 'inventory', 'sales'];

const FloorOpsRuntime: React.FC = () => {
  const { slug, tab: routeTab } = useParams<{ slug?: string; tab?: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { tenant } = useTenant(slug || DEFAULT_TENANT_SLUG);
  const ops = useOps();
  const { ordersBlocked, connectedCount, devices, lastSweep } = useDeviceHealth();

  // Floor Operations ALWAYS consumes publishedConfig — never unpublished draft edits
  const config = tenant.publishedConfig;

  const queryTab = searchParams.get('tab') as OpsTabId | null;
  const resolvedInitialTab: OpsTabId =
    routeTab && VALID_TABS.includes(routeTab as OpsTabId)
      ? (routeTab as OpsTabId)
      : queryTab && VALID_TABS.includes(queryTab)
      ? queryTab
      : 'register';

  const [activeTab, setActiveTab] = useState<OpsTabId>(resolvedInitialTab);

  useEffect(() => {
    const next =
      routeTab && VALID_TABS.includes(routeTab as OpsTabId)
        ? (routeTab as OpsTabId)
        : queryTab && VALID_TABS.includes(queryTab)
        ? queryTab
        : null;
    if (next) setActiveTab(next);
  }, [routeTab, queryTab]);

  const isBellaRegisterDemo =
    (slug || '').toLowerCase() === 'bella-italia' &&
    (queryTab === 'register' || routeTab === 'register') &&
    searchParams.get('locked') !== '1';
  const isDemo = searchParams.get('demo') === '1' || isBellaRegisterDemo;

  // Staff PIN Authentication state (auto-unlocks in POS demo mode or when ?pin= is passed)
  const [staff, setStaff] = useState<StaffPinEntry | null>(() => {
    const pinParam = searchParams.get('pin');
    if (pinParam) {
      return verifyStaffPin(config, pinParam);
    }
    if (isDemo) {
      return config.staffPins.find((s) => s.active && s.role === 'owner') || config.staffPins[0] || null;
    }
    return null;
  });
  const [pinEntry, setPinEntry] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);
  const [ownerMenuOpen, setOwnerMenuOpen] = useState(false);

  // Menu bridge so the sidebar AI agent sees this published restaurant's exact live menu
  const copilotMenu = useMemo<LoadedMenu>(
    () => ({
      shopId: tenant.id,
      shopName: config.name,
      isDemo,
      categories: config.categories,
      items: config.menuItems.map((it) => ({
        id: it.id,
        name: it.name,
        price: it.price,
        category: it.category,
        mods: it.mods,
        taxClass: it.taxClass,
      })),
      taxRate: config.taxRate,
      taxProfile: EMPTY_TAX_PROFILE,
    }),
    [tenant.id, config.name, config.categories, config.menuItems, config.taxRate, isDemo],
  );

  // Register state
  const [selectedCat, setSelectedCat] = useState<string>('All');
  const [selectedTable, setSelectedTable] = useState<string>(config.tables[0]?.label || 'Counter');
  const [stationView, setStationView] = useState<StationView>('terminal');
  const [ticketLines, setTicketLines] = useState<Record<string, TicketLine>>({});
  const [tipPct, setTipPct] = useState<number>(config.tipPresets[1] ?? config.tipPresets[0] ?? 18);
  const [queuedOrders, setQueuedOrders] = useState<QueuedPOSOrder[]>([]);
  const [queueModalOpen, setQueueModalOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<{ label: string; total: number; offline: boolean } | null>(null);

  useEffect(() => {
    const unsub = subscribeOfflineQueue((list) => setQueuedOrders(list));
    return unsub;
  }, []);

  const isOnline = ops.network !== 'lte';

  const toggleConnectivity = () => {
    const nextOffline = isOnline;
    ops.setNetwork(nextOffline ? 'lte' : 'wifi');
    if (!nextOffline) {
      void syncQueuedOrders();
    }
  };

  // PIN keypad handlers
  const handlePinDigit = (digit: string) => {
    setPinError(null);
    setPinEntry((cur) => (cur.length < 6 ? cur + digit : cur));
  };

  const handlePinSubmit = (overridePin?: string) => {
    const code = overridePin ?? pinEntry;
    const matched = verifyStaffPin(config, code);
    if (!matched) {
      setPinError('Invalid or inactive PIN. Check with your shift manager.');
      setPinEntry('');
      return;
    }
    setStaff(matched);
    setPinEntry('');
    setPinError(null);
    if (matched.role === 'kitchen' && !routeTab && !queryTab) {
      setActiveTab('kds');
    }
  };

  const handleLockOut = () => {
    setStaff(null);
    setOwnerMenuOpen(false);
    setPinEntry('');
  };

  // Menu & ticket math
  const categories = useMemo(() => ['All', ...config.categories], [config.categories]);
  const visibleItems = useMemo(() => {
    if (selectedCat === 'All') return config.menuItems;
    return config.menuItems.filter((i) => i.category === selectedCat);
  }, [config.menuItems, selectedCat]);

  const lines = Object.values(ticketLines);
  const subtotal = lines.reduce((sum, l) => sum + l.unitPrice * l.qty, 0);
  const discountAmt = ops.discountPct > 0 ? Math.round(subtotal * (ops.discountPct / 100)) : 0;
  const taxable = Math.max(0, subtotal - discountAmt);
  const tax = Math.round(taxable * config.taxRate);
  const tip = Math.round(taxable * (tipPct / 100));
  const total = taxable + tax + tip;

  const addToTicket = (item: TenantMenuItem) => {
    if (ordersBlocked || ops.is86(item.name)) return;
    const unitPrice = ops.priceFor(item.name, item.price);
    setTicketLines((prev) => {
      const existing = prev[item.id];
      return {
        ...prev,
        [item.id]: { item, qty: existing ? existing.qty + 1 : 1, unitPrice },
      };
    });
  };

  const adjustQty = (id: string, delta: number) => {
    setTicketLines((prev) => {
      const existing = prev[id];
      if (!existing) return prev;
      const qty = existing.qty + delta;
      if (qty <= 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: { ...existing, qty } };
    });
  };

  const settleOrder = async (tenderMethod: string, note = '') => {
    if (lines.length === 0) return;

    const kdsTicket = ops.addKDSTicket({
      orderType: selectedTable.toLowerCase().includes('takeout') ? 'takeout' : 'dine-in',
      locationLabel: selectedTable,
      serverName: staff?.name || 'Floor Staff',
      station: 'Grill',
      priority: 'normal',
      status: 'queued',
      notes: note || undefined,
      items: lines.map((l, idx) => ({
        id: `pos-${Date.now()}-${idx}`,
        name: l.item.name,
        qty: l.qty,
        station:
          l.item.category === 'Coffee' || l.item.category === 'Cold Bar' || l.item.category === 'Beer & Wine'
            ? 'Bar'
            : 'Grill',
        done: false,
      })),
    });

    ops.decrementInventoryForItems(lines.map((l) => ({ name: l.item.name, qty: l.qty })));

    if (!isOnline && config.offlineQueueEnabled) {
      await enqueueOfflineOrder({
        ticketNumber: kdsTicket.ticketNumber,
        items: lines.map((l) => ({
          id: l.item.id,
          name: l.item.name,
          qty: l.qty,
          price: l.unitPrice,
          category: l.item.category,
          taxClass: l.item.taxClass,
        })),
        subtotal,
        discount: discountAmt,
        tax,
        tip,
        total,
        tenderMethod,
        station: stationView === 'mobile' ? 'Phone Register' : 'Counter Terminal 1',
        tableLabel: selectedTable,
        serverName: staff?.name || 'Staff',
        specialInstructions: note || undefined,
      });
    } else {
      ops.audit(
        'POS Sale',
        `#${kdsTicket.ticketNumber} · ${selectedTable} · ${tenderMethod}${note ? ` (${note})` : ''}`,
        total,
        staff?.name || 'Register',
      );
    }

    setLastReceipt({
      label: `Ticket #${kdsTicket.ticketNumber} · ${tenderMethod}`,
      total,
      offline: !isOnline,
    });
    setTicketLines({});
  };

  const switchTab = (nextTab: OpsTabId) => {
    setActiveTab(nextTab);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', nextTab);
    navigate(`/r/${tenant.slug}/ops?${nextParams.toString()}`, { replace: true });
  };

  // ---------------- PIN GATE SCREEN ----------------
  if (!staff) {
    return (
      <div
        className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-white"
        data-testid="floor-ops-pin-gate"
      >
        <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-6 shadow-2xl sm:p-8">
          <div className="text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-orange-600 text-white shadow-lg">
              <Lock className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-extrabold tracking-tight text-white">
              {config.name}
            </h1>
            <p className="mt-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Floor Operations Runtime · Enter Staff PIN
            </p>
          </div>

          {/* PIN Dots */}
          <div className="mt-6 flex items-center justify-center gap-3">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className={`flex h-12 w-12 items-center justify-center rounded-xl border text-xl font-black transition ${
                  idx < pinEntry.length
                    ? 'border-orange-500 bg-orange-500/20 text-white'
                    : 'border-slate-700 bg-slate-950 text-slate-600'
                }`}
              >
                {idx < pinEntry.length ? '•' : ''}
              </div>
            ))}
          </div>

          {pinError && (
            <p className="mt-3 text-center text-xs font-bold text-red-400" role="alert">
              {pinError}
            </p>
          )}

          {/* Numeric Keypad */}
          <div className="mt-6 grid grid-cols-3 gap-2.5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((digit) => (
              <button
                key={digit}
                type="button"
                onClick={() => handlePinDigit(digit)}
                className="h-14 rounded-2xl border border-slate-800 bg-slate-950 text-xl font-extrabold text-white transition hover:border-slate-600 hover:bg-slate-800 active:scale-95"
              >
                {digit}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPinEntry('');
                setPinError(null);
              }}
              className="flex h-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-xs font-bold uppercase text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handlePinDigit('0')}
              className="h-14 rounded-2xl border border-slate-800 bg-slate-950 text-xl font-extrabold text-white transition hover:border-slate-600 hover:bg-slate-800 active:scale-95"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => setPinEntry((c) => c.slice(0, -1))}
              className="flex h-14 items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Backspace"
            >
              <Delete className="h-5 w-5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => handlePinSubmit()}
            disabled={pinEntry.length < 4}
            data-testid="pin-unlock-btn"
            className="mt-4 w-full rounded-2xl bg-orange-600 py-3.5 text-sm font-extrabold text-white shadow-lg transition hover:bg-orange-500 disabled:opacity-40"
          >
            Clock In &amp; Unlock Floor Ops
          </button>

          {/* Demo Staff Quick PIN Switcher */}
          <div className="mt-6 border-t border-slate-800 pt-4">
            <p className="text-center text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Quick Demo PINs
            </p>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {config.staffPins
                .filter((s) => s.active)
                .slice(0, 4)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    data-testid={`quick-pin-${s.role}`}
                    onClick={() => handlePinSubmit(s.pin)}
                    className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 text-left transition hover:border-orange-500/60 hover:bg-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold capitalize text-white">{s.role}</span>
                      <span className="font-mono text-xs font-extrabold text-orange-400">{s.pin}</span>
                    </div>
                    <p className="truncate text-[10px] text-slate-400">{s.name}</p>
                  </button>
                ))}
            </div>
          </div>

          <div className="mt-4 text-center">
            <Link
              to={`/r/${tenant.slug}`}
              className="text-xs font-semibold text-slate-400 hover:text-white"
            >
              ← Return to {config.name} Storefront
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------------- HIGH-CONTRAST OPERATIONAL SHELL ----------------
  const allowStudioExit = canAccessBuilderStudio(staff.role);
  const openTicketsCount = ops.kdsTickets.filter((t) => t.status !== 'completed').length;
  const lowInvCount = ops.inventory.filter((i) => i.stockQty <= i.lowStockThreshold || i.is86).length;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900" data-testid="floor-ops-runtime">
      {/* Clean Distraction-Free Operational Top Header */}
      <header className="sticky top-0 z-40 border-b border-slate-800 bg-slate-950 text-white">
        <div className="flex h-16 items-center justify-between gap-2 px-3 sm:px-4 lg:px-5">
          <div className="flex min-w-0 max-w-[190px] items-center gap-2 2xl:max-w-xs">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="truncate text-sm font-extrabold text-white">
                  {config.name}
                </span>
                <span className="hidden text-slate-600 2xl:inline">·</span>
                <span className="hidden shrink-0 text-[11px] font-bold uppercase tracking-wider text-orange-400 2xl:inline">
                  Floor Ops
                </span>
              </div>
              <div className="flex items-center gap-1.5 truncate text-[11px] text-slate-400">
                <span className="truncate font-semibold text-slate-200">{staff.name}</span>
                <span className="hidden shrink-0 capitalize text-slate-400 xl:inline">({staff.role})</span>
              </div>
            </div>
          </div>

          {/* Four Operational Runtime Tabs ONLY */}
          <nav className="hidden shrink-0 items-center gap-1 md:flex" aria-label="Floor Operations">
            {(
              [
                { id: 'register', label: 'POS Register', shortLabel: 'POS', icon: CreditCard },
                { id: 'kds', label: 'Kitchen KDS', shortLabel: 'KDS', icon: ChefHat, badge: openTicketsCount },
                { id: 'inventory', label: 'Inventory', shortLabel: 'Inventory', icon: Package, badge: lowInvCount },
                { id: 'sales', label: 'Z-Close & Sales', shortLabel: 'Z-Close', icon: BarChart3 },
              ] as Array<{
                id: OpsTabId;
                label: string;
                shortLabel: string;
                icon: React.ComponentType<{ className?: string }>;
                badge?: number;
              }>
            ).map((t) => {
              const Icon = t.icon;
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => switchTab(t.id)}
                  data-testid={`ops-tab-${t.id}`}
                  className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-2.5 py-2 text-xs font-bold transition 2xl:px-3.5 ${
                    active
                      ? 'bg-orange-600 text-white shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">{t.label}</span>
                  <span className="2xl:hidden">{t.shortLabel}</span>
                  {t.badge !== undefined && t.badge > 0 && (
                    <span
                      className={`ml-0.5 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                        active ? 'bg-black/25 text-white' : 'bg-slate-800 text-amber-300'
                      }`}
                    >
                      {t.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Operational Status & Role-Guarded Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => askCopilot()}
              data-testid="ops-copilot-toggle-btn"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-violet-600/25 px-2.5 py-1.5 text-xs font-bold text-violet-200 ring-1 ring-violet-400/35 transition hover:bg-violet-600/40 hover:text-white"
              title="Open Operator Copilot sidebar agent"
            >
              <Bot className="h-3.5 w-3.5 text-violet-300" />
              <span className="hidden 2xl:inline">AI Agent</span>
            </button>

            <button
              type="button"
              onClick={toggleConnectivity}
              data-testid="ops-offline-toggle"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-bold transition ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
              }`}
              title="Toggle Wi-Fi / Offline LTE fallback"
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span className="hidden sm:inline">{isOnline ? 'Online' : 'Offline LTE'}</span>
            </button>

            {queuedOrders.length > 0 && (
              <button
                type="button"
                onClick={() => setQueueModalOpen(true)}
                className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-extrabold text-slate-950"
              >
                <CloudOff className="h-3.5 w-3.5" />
                {queuedOrders.length} queued
              </button>
            )}

            {/* Strict Role Guardrail: Owner/Manager Menu ONLY — NEVER rendered for cashier/kitchen */}
            {allowStudioExit && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOwnerMenuOpen((v) => !v)}
                  data-testid="owner-admin-menu-btn"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-200 transition hover:border-slate-500 hover:text-white"
                >
                  <Settings className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Owner</span>
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {ownerMenuOpen && (
                  <div
                    data-testid="owner-admin-menu-dropdown"
                    className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-700 bg-slate-900 p-1.5 shadow-2xl"
                  >
                    <Link
                      to={`/studio/${tenant.id}`}
                      data-testid="back-to-builder-studio-link"
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                    >
                      <Settings className="h-3.5 w-3.5 text-orange-400" />
                      Back to Builder Studio
                    </Link>
                    <Link
                      to={`/r/${tenant.slug}`}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-300 transition hover:bg-slate-800 hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
                      View Customer Storefront
                    </Link>
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={handleLockOut}
              data-testid="ops-switch-pin-btn"
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-bold text-slate-300 hover:border-slate-500 hover:text-white"
              title="Lock terminal / Switch PIN"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden 2xl:inline">Switch PIN</span>
            </button>
          </div>
        </div>

        {/* Mobile Operational Tab Strip */}
        <div className="flex gap-1 overflow-x-auto border-t border-slate-800 px-3 py-2 md:hidden">
          {(
            [
              { id: 'register', label: 'POS Register' },
              { id: 'kds', label: `KDS (${openTicketsCount})` },
              { id: 'inventory', label: 'Inventory' },
              { id: 'sales', label: 'Z-Close' },
            ] as Array<{ id: OpsTabId; label: string }>
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchTab(t.id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold ${
                activeTab === t.id ? 'bg-orange-600 text-white' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-[1600px] p-4 sm:p-6">
        {/* ---------------- TAB 1: LIVE POS REGISTER ---------------- */}
        {activeTab === 'register' && (
          <div className="space-y-5">
            <HealthBanner />

            {/* Mode Bar: Table Selector + Phone Becomes the Register + Offline Queue */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-3">
                <label className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Table / Tab:
                </label>
                <select
                  value={selectedTable}
                  onChange={(e) => setSelectedTable(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-900 outline-none focus:border-orange-500"
                >
                  {config.tables.map((t) => (
                    <option key={t.id} value={t.label}>
                      {t.label} ({t.area})
                    </option>
                  ))}
                </select>
                <span className="text-xs text-slate-500">
                  Heartbeat: <strong className="font-mono text-slate-800">{config.heartbeatIntervalSec}s</strong> ·{' '}
                  {connectedCount}/{devices.length} stations
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {config.phoneRegisterEnabled && (
                  <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setStationView('terminal')}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        stationView === 'terminal' ? 'bg-slate-900 text-white' : 'text-slate-600'
                      }`}
                    >
                      <Monitor className="h-3.5 w-3.5" /> Counter Terminal
                    </button>
                    <button
                      type="button"
                      onClick={() => setStationView('mobile')}
                      data-testid="phone-register-toggle-btn"
                      className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                        stationView === 'mobile' ? 'bg-orange-600 text-white' : 'text-slate-600'
                      }`}
                    >
                      <Smartphone className="h-3.5 w-3.5" /> Phone Register
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setQueueModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
                >
                  <CloudOff className="h-3.5 w-3.5 text-amber-600" />
                  Offline Queue ({queuedOrders.length})
                </button>
              </div>
            </div>

            {lastReceipt && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm text-emerald-950">
                <div className="flex items-center gap-2 font-bold">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                  <span>
                    {lastReceipt.label} settled ({formatCents(lastReceipt.total)})
                    {lastReceipt.offline
                      ? ' · Queued locally for automatic cloud sync'
                      : ' · Fired to KDS & inventory depleted'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setLastReceipt(null)}
                  className="text-xs font-bold underline"
                >
                  Dismiss
                </button>
              </div>
            )}

            <div className="grid gap-5 lg:grid-cols-[1.35fr_0.85fr]">
              {/* Left: High-Contrast Menu Buttons */}
              <div className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {categories.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCat(cat)}
                      className={`rounded-xl px-3.5 py-2 text-xs font-extrabold transition ${
                        selectedCat === cat
                          ? 'bg-slate-900 text-white shadow-sm'
                          : 'border border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {visibleItems.map((item) => {
                    const isOut = ops.is86(item.name);
                    const price = ops.priceFor(item.name, item.price);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        disabled={isOut || ordersBlocked}
                        onClick={() => addToTicket(item)}
                        data-testid={`pos-item-${item.id}`}
                        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition active:scale-[0.98] ${
                          isOut
                            ? 'cursor-not-allowed border-red-200 bg-red-50/50 opacity-60'
                            : 'border-slate-200 bg-white shadow-sm hover:border-orange-500 hover:shadow'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                            {item.category}
                          </span>
                          <span className="font-mono text-sm font-black tabular-nums text-slate-900">
                            {formatCents(price)}
                          </span>
                        </div>
                        <p className="mt-2 text-sm font-extrabold text-slate-900">{item.name}</p>
                        {isOut && (
                          <span className="mt-2 text-[11px] font-extrabold uppercase text-red-600">
                            86&apos;d — Sold Out
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Zero-Hardware / Phone Becomes the Register Checkout */}
                {config.phoneRegisterEnabled && (
                  <ZeroHardware
                    total={total}
                    online={isOnline}
                    disabled={lines.length === 0 || ordersBlocked}
                    station={stationView}
                    onStationChange={setStationView}
                    onPaid={(method, note) => void settleOrder(method, note)}
                  />
                )}

                <DeviceBar />
              </div>

              {/* Right: Active Ticket & Payment Pad */}
              <aside className="flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)]">
                <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">{selectedTable}</h2>
                    <p className="text-xs text-slate-500">
                      {stationView === 'mobile' ? 'Phone Register Mode' : 'Counter Terminal'} ·{' '}
                      {lines.reduce((s, l) => s + l.qty, 0)} item(s)
                    </p>
                  </div>
                  {lines.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setTicketLines({})}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      title="Clear ticket"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="flex-1 overflow-y-auto p-5">
                  {lines.length === 0 ? (
                    <div className="py-12 text-center text-sm text-slate-400">
                      Tap menu tiles on the left to build a ticket.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100">
                      {lines.map((line) => (
                        <div key={line.item.id} className="flex items-center justify-between gap-2 py-2.5">
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-slate-900">{line.item.name}</p>
                            <p className="text-xs tabular-nums text-slate-500">
                              {formatCents(line.unitPrice)} × {line.qty}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => adjustQty(line.item.id, -1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 hover:bg-slate-100"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-5 text-center text-xs font-extrabold tabular-nums">
                              {line.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => adjustQty(line.item.id, 1)}
                              className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-900 text-white"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Tip Presets & Tender Buttons */}
                <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-3">
                  <div className="grid grid-cols-5 gap-1">
                    {[0, ...config.tipPresets].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => setTipPct(pct)}
                        className={`rounded-lg border py-1.5 text-xs font-bold tabular-nums ${
                          tipPct === pct
                            ? 'border-slate-900 bg-slate-900 text-white'
                            : 'border-slate-200 bg-white text-slate-700'
                        }`}
                      >
                        {pct === 0 ? '0%' : `${pct}%`}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1 text-xs text-slate-600">
                    <div className="flex justify-between">
                      <span>Subtotal</span>
                      <span className="tabular-nums font-semibold">{formatCents(subtotal)}</span>
                    </div>
                    {discountAmt > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Promo ({ops.discountPct}% off)</span>
                        <span className="tabular-nums font-semibold">-{formatCents(discountAmt)}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span>Tax ({(config.taxRate * 100).toFixed(2)}%)</span>
                      <span className="tabular-nums font-semibold">{formatCents(tax)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Tip ({tipPct}%)</span>
                      <span className="tabular-nums font-semibold">{formatCents(tip)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-black text-slate-900">
                      <span>Total Due</span>
                      <span className="tabular-nums">{formatCents(total)}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      disabled={lines.length === 0 || ordersBlocked}
                      onClick={() => void settleOrder('Card Tap')}
                      data-testid="pos-pay-card-btn"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-orange-600 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-orange-500 disabled:opacity-40"
                    >
                      <CreditCard className="h-4 w-4" /> Charge Card
                    </button>
                    <button
                      type="button"
                      disabled={lines.length === 0 || ordersBlocked}
                      onClick={() => void settleOrder('Cash')}
                      data-testid="pos-pay-cash-btn"
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 py-3 text-xs font-extrabold text-white shadow-sm hover:bg-slate-800 disabled:opacity-40"
                    >
                      <Banknote className="h-4 w-4" /> Cash Tender
                    </button>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}

        {/* ---------------- TAB 2: KDS & HEARTBEAT ---------------- */}
        {activeTab === 'kds' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
              <div className="flex items-center gap-3">
                {ordersBlocked ? (
                  <ShieldAlert className="h-6 w-6 text-red-600" />
                ) : (
                  <ShieldCheck className="h-6 w-6 text-emerald-600" />
                )}
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Kitchen Display &amp; {config.heartbeatIntervalSec}s Station Heartbeat
                  </h2>
                  <p className="text-xs text-slate-500">
                    {connectedCount}/{devices.length} stations answering · Last heartbeat verified {sinceLabel(lastSweep)}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
                <Activity className="h-4 w-4 text-orange-600" />
                {config.stations.length} kitchen routes active
              </span>
            </div>

            <KitchenDisplaySystem />
            <StationMonitor />
          </div>
        )}

        {/* ---------------- TAB 3: REAL-TIME INVENTORY & 86 ---------------- */}
        {activeTab === 'inventory' && <InventoryAlerts />}

        {/* ---------------- TAB 4: DAILY SALES / Z-CLOSE & SHIFT DASHBOARD ---------------- */}
        {activeTab === 'sales' && (
          <div className="space-y-6">
            <DailySalesSummary />
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    Owner Shift Dashboard · 7-Day Sales vs Labor
                  </h2>
                  <p className="text-xs text-slate-500">
                    Published entity summary for {config.name} · Weekly total{' '}
                    <span className="font-bold tabular-nums text-slate-900">
                      {formatMoney(SALES_TREND.reduce((s, d) => s + d.sales, 0))}
                    </span>
                  </p>
                </div>
              </div>
              <div className="mt-4 h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={SALES_TREND}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="sales" fill="#ea580c" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="labor" fill="#0f172a" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        )}
      </main>

      <OfflineQueueModal
        isOpen={queueModalOpen}
        onClose={() => setQueueModalOpen(false)}
        orders={queuedOrders}
        isOnline={isOnline}
      />

      {/* Sidebar Operator Copilot Agent — opens docked side-by-side in POS demo mode */}
      <CopilotDock
        mode={activeTab === 'sales' ? 'close' : 'floor'}
        menu={copilotMenu}
        defaultOpen={isDemo}
        defaultPinned={isDemo}
        allowPin={true}
      />
    </div>
  );
};

export default FloorOpsRuntime;
