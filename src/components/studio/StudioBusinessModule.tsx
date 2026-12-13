import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Receipt,
  CreditCard,
  Building2,
  KeyRound,
  Plus,
  Trash2,
  ShieldCheck,
  Lock,
  Gift,
} from 'lucide-react';
import TaxJurisdictions from '@/components/site/TaxJurisdictions';
import ItemTaxClasses from '@/components/site/ItemTaxClasses';
import TaxRateSetting from '@/components/site/TaxRateSetting';
import PayrollTaxSetting from '@/components/site/PayrollTaxSetting';
import LocationRollup from '@/components/multi/LocationRollup';
import LocationTable from '@/components/multi/LocationTable';
import LocationDetail from '@/components/multi/LocationDetail';
import ReportingTree from '@/components/multi/ReportingTree';
import { LOCATIONS } from '@/data/locations';
import {
  PROCESSORS,
  REWARD_PROGRAMS,
  calcProcessingCost,
  formatMoney,
} from '@/data/platform';
import {
  canAccessBuilderStudio,
  type RestaurantTenant,
  type RestaurantTenantConfig,
  type StaffRoleId,
} from '@/lib/tenantModel';

interface StudioBusinessModuleProps {
  tenant: RestaurantTenant;
  onUpdateDraft: (updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig) => void;
}

type BusinessSubTab = 'tax' | 'rates' | 'locations' | 'staff';

const StudioBusinessModule: React.FC<StudioBusinessModuleProps> = ({
  tenant,
  onUpdateDraft,
}) => {
  const [searchParams] = useSearchParams();
  const initialSub = (searchParams.get('sub') as BusinessSubTab) || 'tax';
  const [subTab, setSubTab] = useState<BusinessSubTab>(
    ['tax', 'rates', 'locations', 'staff'].includes(initialSub) ? initialSub : 'tax',
  );

  useEffect(() => {
    const sub = searchParams.get('sub') as BusinessSubTab;
    if (sub && ['tax', 'rates', 'locations', 'staff'].includes(sub)) {
      setSubTab(sub);
    }
  }, [searchParams]);

  const draft = tenant.draftConfig;

  // Rate shopper state
  const [volume, setVolume] = useState(48000);
  const [ticket, setTicket] = useState(18);
  const ranked = [...PROCESSORS]
    .map((p) => ({ ...p, cost: calcProcessingCost(p, volume, ticket) }))
    .sort((a, b) => a.cost - b.cost);

  // Multi-location selection
  const [selectedLocation, setSelectedLocation] = useState(LOCATIONS[3]?.id || LOCATIONS[0].id);

  // Tip presets input
  const [tipInput, setTipInput] = useState(draft.tipPresets.join(', '));
  const [taxPctInput, setTaxPctInput] = useState((draft.taxRate * 100).toFixed(2));

  // Staff PIN creation
  const [staffName, setStaffName] = useState('');
  const [staffRole, setStaffRole] = useState<StaffRoleId>('cashier');
  const [staffPin, setStaffPin] = useState('');

  const applyTipPresets = () => {
    const parsed = tipInput
      .split(/[,\s/]+/)
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 0 && n <= 50)
      .slice(0, 4);
    if (parsed.length >= 2) {
      onUpdateDraft((d) => ({ ...d, tipPresets: parsed }));
    }
  };

  const applyTaxRate = () => {
    const pct = parseFloat(taxPctInput);
    if (Number.isFinite(pct) && pct >= 0 && pct <= 25) {
      onUpdateDraft((d) => ({ ...d, taxRate: Number((pct / 100).toFixed(5)) }));
    }
  };

  const addStaffMember = (e: React.FormEvent) => {
    e.preventDefault();
    const name = staffName.trim();
    const pin = staffPin.replace(/\D/g, '').slice(0, 6);
    if (!name || pin.length < 4) return;
    onUpdateDraft((d) => ({
      ...d,
      staffPins: [
        ...d.staffPins,
        {
          id: `pin-${Date.now().toString(36)}`,
          name,
          role: staffRole,
          pin,
          active: true,
        },
      ],
    }));
    setStaffName('');
    setStaffPin('');
  };

  const toggleStaffActive = (id: string) => {
    onUpdateDraft((d) => ({
      ...d,
      staffPins: d.staffPins.map((s) => (s.id === id ? { ...s, active: !s.active } : s)),
    }));
  };

  const removeStaff = (id: string) => {
    onUpdateDraft((d) => ({
      ...d,
      staffPins: d.staffPins.filter((s) => s.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            Business &amp; Financial Setup
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Manage sales tax rules, tip presets, processing fee benchmarking, multi-location rollups, and Floor POS staff PINs.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-stone-200 bg-white p-1">
          {(
            [
              { id: 'tax', label: 'Tax, Tips & Rewards', icon: Receipt },
              { id: 'rates', label: 'Rate Shopper', icon: CreditCard },
              { id: 'locations', label: 'Multi-Location', icon: Building2 },
              { id: 'staff', label: `Staff PINs (${draft.staffPins.length})`, icon: KeyRound },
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

      {subTab === 'tax' && (
        <div className="space-y-6">
          {/* Draft Tax Rate & Tip Presets */}
          <div className="grid gap-5 lg:grid-cols-2">
            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Draft Register Sales Tax Rate
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Applied to published storefront checkout and Floor POS register orders.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <div className="flex items-center rounded-xl border border-stone-300 bg-stone-50 px-3 py-2">
                  <input
                    type="number"
                    step="0.05"
                    min="0"
                    max="25"
                    value={taxPctInput}
                    onChange={(e) => setTaxPctInput(e.target.value)}
                    className="w-20 bg-transparent text-sm font-bold tabular-nums text-stone-900 outline-none"
                  />
                  <span className="text-sm font-bold text-stone-400">%</span>
                </div>
                <button
                  type="button"
                  onClick={applyTaxRate}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-stone-800"
                >
                  Save Draft Rate
                </button>
                <span className="text-xs font-semibold text-stone-500">
                  Active draft: <strong className="tabular-nums text-stone-900">{(draft.taxRate * 100).toFixed(2)}%</strong>
                </span>
              </div>
            </section>

            <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
                Tip Presets (Storefront &amp; POS)
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Comma-separated tip percentages shown on customer checkout and register screens.
              </p>
              <div className="mt-4 flex items-center gap-3">
                <input
                  type="text"
                  value={tipInput}
                  onChange={(e) => setTipInput(e.target.value)}
                  placeholder="15, 18, 20, 25"
                  className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2 text-sm font-semibold tabular-nums outline-none focus:border-orange-500"
                />
                <button
                  type="button"
                  onClick={applyTipPresets}
                  className="rounded-xl bg-stone-900 px-4 py-2 text-xs font-extrabold text-white hover:bg-stone-800"
                >
                  Update Tips
                </button>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {draft.tipPresets.map((pct) => (
                  <span
                    key={pct}
                    className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-bold tabular-nums text-stone-800"
                  >
                    {pct}%
                  </span>
                ))}
              </div>
            </section>
          </div>

          {/* Rewards Selector */}
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-sm font-extrabold uppercase tracking-wider text-stone-500">
              <Gift className="h-4 w-4 text-orange-600" /> Built-In Loyalty &amp; Rewards Program
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {REWARD_PROGRAMS.map((rp) => {
                const active = draft.rewardProgramId === rp.id;
                return (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onUpdateDraft((d) => ({ ...d, rewardProgramId: rp.id }))}
                    className={`rounded-xl border p-4 text-left transition ${
                      active
                        ? 'border-stone-900 bg-stone-900 text-white'
                        : 'border-stone-200 bg-white hover:border-stone-400'
                    }`}
                  >
                    <p className="font-bold">{rp.name}</p>
                    <p className={`mt-1 text-xs ${active ? 'text-stone-300' : 'text-stone-600'}`}>
                      {rp.rule}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Existing Deep Tax Controls Preserved 100% */}
          <TaxJurisdictions />
          <ItemTaxClasses />
          <TaxRateSetting />
          <PayrollTaxSetting />
        </div>
      )}

      {subTab === 'rates' && (
        <div className="space-y-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-extrabold text-stone-900">
              Rate Shopper — Processing Fee Benchmarking
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              Compare live card processing costs across processors weekly — zero lock-in.
            </p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              <div>
                <div className="flex justify-between text-sm font-semibold text-stone-700">
                  <span>Monthly card volume</span>
                  <span className="tabular-nums font-extrabold text-stone-900">{formatMoney(volume)}</span>
                </div>
                <input
                  type="range"
                  min={5000}
                  max={250000}
                  step={1000}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="mt-2 w-full accent-orange-600"
                />
              </div>
              <div>
                <div className="flex justify-between text-sm font-semibold text-stone-700">
                  <span>Average ticket</span>
                  <span className="tabular-nums font-extrabold text-stone-900">${ticket}</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={80}
                  step={1}
                  value={ticket}
                  onChange={(e) => setTicket(Number(e.target.value))}
                  className="mt-2 w-full accent-orange-600"
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-stone-200 bg-white shadow-sm">
            <table className="w-full min-w-[600px] text-sm">
              <thead className="bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
                <tr>
                  <th className="px-5 py-3">Processor</th>
                  <th className="px-5 py-3">Swipe Rate</th>
                  <th className="px-5 py-3">Per Txn</th>
                  <th className="px-5 py-3">Monthly Fee</th>
                  <th className="px-5 py-3 text-right">Est. Monthly Cost</th>
                </tr>
              </thead>
              <tbody>
                {ranked.map((p, i) => (
                  <tr key={p.id} className={i === 0 ? 'bg-emerald-50/70' : 'border-t border-stone-100'}>
                    <td className="px-5 py-4">
                      <p className="font-semibold text-stone-900">
                        {p.name}{' '}
                        {i === 0 && (
                          <span className="ml-1.5 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold uppercase text-white">
                            Lowest
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-stone-500">{p.note}</p>
                    </td>
                    <td className="px-5 py-4 tabular-nums">{p.swipeRate.toFixed(2)}%</td>
                    <td className="px-5 py-4 tabular-nums">${p.perTxn.toFixed(2)}</td>
                    <td className="px-5 py-4 tabular-nums">{p.monthly ? formatMoney(p.monthly) : '—'}</td>
                    <td className="px-5 py-4 text-right font-extrabold tabular-nums text-stone-900">
                      {formatMoney(p.cost)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-stone-100 p-4">
              <Link to="/products/processing-rate-audit" className="text-sm font-bold text-orange-700 hover:text-orange-800">
                Order a full merchant statement audit →
              </Link>
            </div>
          </div>
        </div>
      )}

      {subTab === 'locations' && (
        <div className="space-y-6">
          <LocationRollup />
          <div>
            <h2 className="pb-1 text-lg font-extrabold text-stone-900">Every Store Side by Side</h2>
            <p className="pb-3 text-xs text-stone-600">
              Each store preserves its own menu, staff PINs, and tax jurisdiction. Click any store to drill in.
            </p>
            <LocationTable selectedId={selectedLocation} onSelect={setSelectedLocation} />
          </div>
          <LocationDetail id={selectedLocation} />
          <ReportingTree />
        </div>
      )}

      {subTab === 'staff' && (
        <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Floor Operations PINs &amp; Control Plane Access
            </h2>
            <p className="mt-1 text-xs text-stone-600">
              PINs unlock the Floor Operations Runtime (<code className="font-mono">/r/{tenant.slug}/ops</code>). Only Owner and Manager roles can access Builder Studio; Cashier and Kitchen roles remain locked strictly inside Floor Ops.
            </p>

            <div className="mt-4 divide-y divide-stone-100">
              {draft.staffPins.map((staff) => {
                const studioAllowed = canAccessBuilderStudio(staff.role);
                return (
                  <div key={staff.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-bold text-stone-900">{staff.name}</p>
                        <span className="font-mono text-xs font-extrabold text-stone-500">
                          PIN {staff.pin}
                        </span>
                      </div>
                      <div className="mt-1 flex items-center gap-3 text-xs">
                        <span className="font-semibold capitalize text-stone-600">Role: {staff.role}</span>
                        {studioAllowed ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <ShieldCheck className="h-3.5 w-3.5" /> Owner Menu + Studio Exit
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-stone-500">
                            <Lock className="h-3.5 w-3.5" /> Floor Ops Locked (No Studio Exit)
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleStaffActive(staff.id)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                          staff.active ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                        }`}
                      >
                        {staff.active ? 'Active' : 'Disabled'}
                      </button>
                      {staff.role !== 'owner' && (
                        <button
                          type="button"
                          onClick={() => removeStaff(staff.id)}
                          className="rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          aria-label={`Remove ${staff.name}`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-stone-500">
              Add Staff PIN
            </h2>
            <form onSubmit={addStaffMember} className="mt-4 space-y-3">
              <div>
                <label className="text-xs font-bold text-stone-700">Staff Name</label>
                <input
                  type="text"
                  required
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  placeholder="e.g. Jordan P."
                  className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm outline-none focus:border-orange-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-stone-700">Role</label>
                  <select
                    value={staffRole}
                    onChange={(e) => setStaffRole(e.target.value as StaffRoleId)}
                    className="mt-1 w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-orange-500"
                  >
                    <option value="cashier">Cashier (Floor Only)</option>
                    <option value="kitchen">Kitchen KDS (Floor Only)</option>
                    <option value="manager">Manager (Studio Access)</option>
                    <option value="owner">Owner (Full Control)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-stone-700">4–6 Digit PIN</label>
                  <input
                    type="text"
                    required
                    minLength={4}
                    maxLength={6}
                    value={staffPin}
                    onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="3333"
                    className="mt-1 w-full rounded-xl border border-stone-300 px-3.5 py-2 font-mono text-sm outline-none focus:border-orange-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-extrabold text-white hover:bg-stone-800"
              >
                <Plus className="h-4 w-4" /> Create Staff PIN
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};

export default StudioBusinessModule;
