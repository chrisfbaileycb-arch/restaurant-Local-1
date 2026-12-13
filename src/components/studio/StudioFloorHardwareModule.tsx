import React, { useState } from 'react';
import {
  MapPin,
  QrCode,
  Activity,
  Plus,
  Trash2,
  WifiOff,
  Smartphone,
  ShieldAlert,
} from 'lucide-react';
import QRMenuGenerator from '@/components/qr/QRMenuGenerator';
import StationMonitor from '@/components/site/StationMonitor';
import DeviceHub from '@/components/site/DeviceHub';
import type { RestaurantTenant, RestaurantTenantConfig } from '@/lib/tenantModel';

interface StudioFloorHardwareModuleProps {
  tenant: RestaurantTenant;
  onUpdateDraft: (updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig) => void;
}

const StudioFloorHardwareModule: React.FC<StudioFloorHardwareModuleProps> = ({
  tenant,
  onUpdateDraft,
}) => {
  const draft = tenant.draftConfig;
  const [subTab, setSubTab] = useState<'tables' | 'qr' | 'stations'>('tables');
  const [newLabel, setNewLabel] = useState('');
  const [newArea, setNewArea] = useState('Main Dining Floor');
  const [newSeats, setNewSeats] = useState(4);

  const addTable = (e: React.FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    if (!label) return;
    const id = label.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + Date.now().toString(36).slice(-3);
    onUpdateDraft((d) => ({
      ...d,
      tables: [...d.tables, { id, label, area: newArea, seats: newSeats, qrEnabled: true }],
    }));
    setNewLabel('');
  };

  const removeTable = (id: string) => {
    onUpdateDraft((d) => ({
      ...d,
      tables: d.tables.filter((t) => t.id !== id),
    }));
  };

  const toggleTableQr = (id: string) => {
    onUpdateDraft((d) => ({
      ...d,
      tables: d.tables.map((t) => (t.id === id ? { ...t, qrEnabled: !t.qrEnabled } : t)),
    }));
  };

  const setHeartbeat = (secs: number) => {
    const clamped = Math.min(180, Math.max(15, secs));
    onUpdateDraft((d) => ({
      ...d,
      heartbeatIntervalSec: clamped,
      stations: d.stations.map((s) => ({ ...s, heartbeatThresholdSec: clamped })),
    }));
  };

  const toggleStationBlocking = (stationId: string) => {
    onUpdateDraft((d) => ({
      ...d,
      stations: d.stations.map((s) => (s.id === stationId ? { ...s, blocking: !s.blocking } : s)),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Floor &amp; Hardware Configurator
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Configure your dining room table map, printable tabletop QR standees, kitchen routing, and 45-second station heartbeat thresholds.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-stone-200 bg-white p-1">
          {(
            [
              { id: 'tables', label: `Table Map (${draft.tables.length})`, icon: MapPin },
              { id: 'qr', label: 'QR Standees & Links', icon: QrCode },
              { id: 'stations', label: `Stations & ${draft.heartbeatIntervalSec}s Heartbeat`, icon: Activity },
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

      {subTab === 'tables' && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Active Dining Tables &amp; QR Routing
            </h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {draft.tables.map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-3.5"
                >
                  <div>
                    <p className="font-bold text-stone-900">{t.label}</p>
                    <p className="text-xs text-stone-500">
                      {t.area} {t.seats > 0 ? `· ${t.seats} seats` : '· Counter'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleTableQr(t.id)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        t.qrEnabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {t.qrEnabled ? 'QR On' : 'QR Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => removeTable(t.id)}
                      className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      aria-label={`Delete ${t.label}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Add Table or Pickup Counter
              </h2>
              <form onSubmit={addTable} className="mt-3 space-y-3">
                <div>
                  <label className="text-xs font-bold text-stone-700">Table Label</label>
                  <input
                    type="text"
                    required
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. Patio 3 (Firepit)"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-stone-700">Floor Area</label>
                    <select
                      value={newArea}
                      onChange={(e) => setNewArea(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500"
                    >
                      <option>Main Dining Floor</option>
                      <option>Craft Bar &amp; Lounge</option>
                      <option>Outdoor Patio</option>
                      <option>Order Pickup Counter</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-stone-700">Seats</label>
                    <input
                      type="number"
                      min={0}
                      max={24}
                      value={newSeats}
                      onChange={(e) => setNewSeats(Number(e.target.value))}
                      className="mt-1 w-full rounded-xl border border-stone-300 px-3 py-2 text-sm tabular-nums outline-none focus:border-orange-500"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-stone-800"
                >
                  <Plus className="h-4 w-4" /> Add to Floor Map
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Resilience &amp; Zero-Hardware Options
              </h2>
              <label className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 p-3 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <WifiOff className="mt-0.5 h-4 w-4 text-amber-600" />
                  <div>
                    <p className="text-xs font-bold text-stone-900">Automatic Offline Fallback Queue</p>
                    <p className="text-[11px] text-stone-500">
                      Store orders locally on Wi-Fi loss and sync automatically on reconnect.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.offlineQueueEnabled}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({ ...d, offlineQueueEnabled: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 accent-orange-600"
                />
              </label>

              <label className="flex items-start justify-between gap-3 rounded-xl border border-stone-200 p-3 cursor-pointer">
                <div className="flex items-start gap-2.5">
                  <Smartphone className="mt-0.5 h-4 w-4 text-emerald-600" />
                  <div>
                    <p className="text-xs font-bold text-stone-900">Phone Becomes the Register</p>
                    <p className="text-[11px] text-stone-500">
                      Allow staff to switch any Floor Ops device into mobile Tap-to-Pay mode.
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={draft.phoneRegisterEnabled}
                  onChange={(e) =>
                    onUpdateDraft((d) => ({ ...d, phoneRegisterEnabled: e.target.checked }))
                  }
                  className="mt-1 h-4 w-4 accent-orange-600"
                />
              </label>
            </div>
          </section>
        </div>
      )}

      {subTab === 'qr' && (
        <QRMenuGenerator
          shopName={draft.name}
          tenantSlug={tenant.slug}
          tables={draft.tables.filter((t) => t.qrEnabled)}
          menuItems={draft.menuItems.map((m) => ({ name: m.name, category: m.category }))}
        />
      )}

      {subTab === 'stations' && (
        <div className="space-y-6">
          {/* 45-second Heartbeat Threshold & Station Routing */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                  Station Heartbeat Threshold &amp; Kitchen Routing
                </h2>
                <p className="mt-1 text-xs text-stone-600">
                  If a critical station misses its heartbeat check, order entry holds before tickets go missing.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2">
                <span className="text-xs font-bold text-amber-900">Heartbeat sweep:</span>
                <input
                  type="range"
                  min={15}
                  max={120}
                  step={5}
                  value={draft.heartbeatIntervalSec}
                  onChange={(e) => setHeartbeat(Number(e.target.value))}
                  className="w-28 accent-orange-600"
                />
                <span className="w-10 text-right font-mono text-sm font-extrabold tabular-nums text-stone-900">
                  {draft.heartbeatIntervalSec}s
                </span>
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {draft.stations.map((st) => (
                <div key={st.id} className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-bold text-stone-900">{st.name}</p>
                      <p className="text-xs text-stone-500">Routes: {st.categoryNames.join(', ')}</p>
                    </div>
                    <span className="font-mono text-xs font-bold text-stone-600">
                      {st.heartbeatThresholdSec}s
                    </span>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-stone-200 pt-3">
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-600">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-600" />
                      Block register if offline
                    </span>
                    <input
                      type="checkbox"
                      checked={st.blocking}
                      onChange={() => toggleStationBlocking(st.id)}
                      className="h-4 w-4 accent-orange-600"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <StationMonitor />
          <DeviceHub />
        </div>
      )}
    </div>
  );
};

export default StudioFloorHardwareModule;
