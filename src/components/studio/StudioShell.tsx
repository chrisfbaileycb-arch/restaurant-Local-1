import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Palette,
  Cpu,
  Briefcase,
  Sparkles,
  ExternalLink,
  MonitorPlay,
  Rocket,
  History,
  RotateCcw,
  Check,
  X,
  ArrowLeft,
  Undo2,
  Layers,
  ShieldCheck,
} from 'lucide-react';
import {
  computeDraftDiff,
  type RestaurantTenant,
} from '@/lib/tenantModel';

export type StudioSectionId = 'design' | 'floor' | 'business' | 'copilot';

interface StudioShellProps {
  tenant: RestaurantTenant;
  activeSection: StudioSectionId;
  onPublish: (note: string) => void;
  onRollback: (version: number) => void;
  onDiscardDraft: () => void;
  children: React.ReactNode;
}

const NAV_ITEMS: Array<{
  id: StudioSectionId;
  label: string;
  caption: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'design',
    label: 'Storefront & Menu',
    caption: 'Brand, domain, categories & items',
    icon: Palette,
  },
  {
    id: 'floor',
    label: 'Floor & Hardware',
    caption: 'Tables, QR standees & 45s heartbeat',
    icon: Cpu,
  },
  {
    id: 'business',
    label: 'Business & Finance',
    caption: 'Tax, tips, Rate Shopper & PIN roles',
    icon: Briefcase,
  },
  {
    id: 'copilot',
    label: 'AI Vibe-Code Copilot',
    caption: 'Edit draft via prompt & live preview',
    icon: Sparkles,
  },
];

const StudioShell: React.FC<StudioShellProps> = ({
  tenant,
  activeSection,
  onPublish,
  onRollback,
  onDiscardDraft,
  children,
}) => {
  const navigate = useNavigate();
  const [historyOpen, setHistoryOpen] = useState(false);
  const [publishOpen, setPublishOpen] = useState(false);
  const [releaseNote, setReleaseNote] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const diffs = computeDraftDiff(tenant.draftConfig, tenant.publishedConfig);
  const isDirty = diffs.length > 0;

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((cur) => (cur === msg ? null : cur)), 3600);
  };

  const handleConfirmPublish = () => {
    const note = releaseNote.trim() || (diffs[0]?.summary ?? 'Published Studio configuration');
    onPublish(note);
    setReleaseNote('');
    setPublishOpen(false);
    showToast(`Published v${tenant.currentVersion + 1} live to /r/${tenant.slug}`);
  };

  const handleRollback = (version: number) => {
    onRollback(version);
    setHistoryOpen(false);
    showToast(`Rolled back live entity to snapshot v${version}`);
  };

  const handleDiscard = () => {
    onDiscardDraft();
    showToast('Draft changes discarded — reset to live snapshot');
  };

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      {/* Control Plane Explicit Top Bar */}
      <header className="sticky top-0 z-40 border-b border-stone-200 bg-white/95 backdrop-blur">
        <div className="flex h-16 items-center justify-between gap-3 px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-900 text-white transition hover:bg-stone-800"
              title="Back to Platform Home"
            >
              <Layers className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex items-center gap-2 whitespace-nowrap">
                <span className="truncate text-sm font-extrabold text-stone-900 sm:text-base">
                  {tenant.draftConfig.name}
                </span>
                <span className="text-stone-300">•</span>
                <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-amber-700">
                  Draft Mode
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs text-stone-500">
                <span className="font-mono">v{tenant.currentVersion} live</span>
                <span>·</span>
                {isDirty ? (
                  <span className="font-semibold text-amber-700">
                    {diffs.length} staged change{diffs.length === 1 ? '' : 's'}
                  </span>
                ) : (
                  <span className="text-emerald-700 font-medium">Synced with live entity</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              to={`/r/${tenant.slug}?preview=draft`}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-stone-400 hover:text-stone-900 md:inline-flex"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Preview Storefront
            </Link>
            <Link
              to={`/r/${tenant.slug}/ops`}
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-stone-400 hover:text-stone-900 lg:inline-flex"
            >
              <MonitorPlay className="h-3.5 w-3.5" />
              Preview Floor POS
            </Link>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-stone-700 transition hover:border-stone-400 hover:text-stone-900"
              aria-label="Version history and rollback"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">History</span>
              <span className="tabular-nums text-stone-400">({tenant.versionHistory.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setPublishOpen(true)}
              data-testid="studio-publish-live-btn"
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-extrabold text-white shadow-sm transition ${
                isDirty
                  ? 'bg-orange-600 hover:bg-orange-500'
                  : 'bg-stone-900 hover:bg-stone-800'
              }`}
            >
              <Rocket className="h-3.5 w-3.5" />
              Publish Live
            </button>
          </div>
        </div>

        {/* Staged Draft Diff Bar — only when unsaved/unpublished diffs exist */}
        {isDirty && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-200 bg-amber-50/90 px-4 py-2 text-xs lg:px-6">
            <div className="flex flex-wrap items-center gap-2 text-amber-950">
              <span className="font-bold">Unpublished draft changes:</span>
              <span className="text-amber-800">
                {diffs.slice(0, 2).map((d) => d.summary).join(' · ')}
                {diffs.length > 2 ? ` (+${diffs.length - 2} more)` : ''}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={handleDiscard}
                className="inline-flex items-center gap-1 font-bold text-stone-600 hover:text-stone-900"
              >
                <Undo2 className="h-3.5 w-3.5" /> Discard draft
              </button>
              <button
                type="button"
                onClick={() => setPublishOpen(true)}
                className="font-extrabold text-orange-700 underline underline-offset-2 hover:text-orange-900"
              >
                Review &amp; publish →
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Toast confirmation */}
      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl border border-emerald-200 bg-stone-900 px-4 py-3 text-sm font-semibold text-white shadow-xl"
        >
          <Check className="h-4 w-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Main Control Plane Shell: Sidebar + Active Module */}
      <div className="mx-auto flex max-w-[1600px] flex-col lg:flex-row">
        <aside className="border-b border-stone-200 bg-white lg:min-h-[calc(100vh-4rem)] lg:w-64 lg:shrink-0 lg:border-b-0 lg:border-r">
          <div className="flex overflow-x-auto p-3 lg:flex-col lg:gap-1 lg:p-4">
            <p className="hidden px-3 pb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400 lg:block">
              Owner Builder Studio
            </p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(`/studio/${tenant.id}/${item.id}`)}
                  className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left transition lg:w-full ${
                    active
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <Icon className={`h-4 w-4 shrink-0 ${active ? 'text-amber-400' : 'text-stone-500'}`} />
                  <div className="min-w-0">
                    <div className="whitespace-nowrap text-sm font-bold leading-tight">{item.label}</div>
                    <div
                      className={`hidden truncate text-[11px] lg:block ${
                        active ? 'text-stone-300' : 'text-stone-500'
                      }`}
                    >
                      {item.caption}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="hidden border-t border-stone-200 p-4 lg:block">
            <p className="text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Published Entity
            </p>
            <div className="mt-2 space-y-1.5">
              <Link
                to={`/r/${tenant.slug}`}
                className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 transition hover:border-orange-400 hover:bg-orange-50/40"
              >
                <span className="truncate">Live Storefront</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              </Link>
              <Link
                to={`/r/${tenant.slug}/ops`}
                className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-stone-800 transition hover:border-orange-400 hover:bg-orange-50/40"
              >
                <span className="truncate">Floor Operations Runtime</span>
                <MonitorPlay className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              </Link>
            </div>
            <div className="mt-4 flex items-center gap-2 text-[11px] text-stone-500">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>Edits stay isolated in Draft until you click Publish Live.</span>
            </div>
            <Link
              to="/"
              className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-stone-500 hover:text-stone-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to Love Local Eats
            </Link>
          </div>
        </aside>

        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Publish Confirmation Dialog */}
      {publishOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  Publish Draft to Live Restaurant Entity
                </h2>
                <p className="mt-1 text-sm text-stone-600">
                  Snapshots your staged <code className="font-mono text-xs">draftConfig</code> into{' '}
                  <code className="font-mono text-xs">publishedConfig</code> (v{tenant.currentVersion + 1}) for{' '}
                  <span className="font-semibold text-stone-900">/r/{tenant.slug}</span> and Floor POS.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 p-3.5">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Changes included ({diffs.length})
              </p>
              {diffs.length === 0 ? (
                <p className="mt-1.5 text-sm text-stone-600">
                  No new draft diffs detected. Publishing will create a fresh restore checkpoint.
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-sm text-stone-800">
                  {diffs.map((d, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-600" />
                      <span>
                        <strong className="font-semibold">{d.area}:</strong> {d.summary}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-4">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Release Note (optional)
              </label>
              <input
                type="text"
                value={releaseNote}
                onChange={(e) => setReleaseNote(e.target.value)}
                placeholder="e.g. Added summer patio specials & 20% tip preset"
                className="mt-1.5 w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
              />
            </div>

            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setPublishOpen(false)}
                className="rounded-xl border border-stone-300 px-4 py-2.5 text-sm font-bold text-stone-700 hover:bg-stone-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPublish}
                data-testid="confirm-publish-btn"
                className="inline-flex items-center gap-2 rounded-xl bg-orange-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-orange-500"
              >
                <Rocket className="h-4 w-4" />
                Publish v{tenant.currentVersion + 1} Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Version History & 1-Click Rollback Slide-Over */}
      {historyOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-stone-950/50 backdrop-blur-sm">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-stone-900">Publish History &amp; Rollback</h2>
                <p className="text-xs text-stone-500">
                  1-click revert any published snapshot during active service.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {tenant.versionHistory.map((snap, index) => {
                const isCurrent = index === 0;
                return (
                  <div
                    key={`${snap.version}-${snap.publishedAt}`}
                    className={`rounded-xl border p-4 ${
                      isCurrent ? 'border-emerald-300 bg-emerald-50/40' : 'border-stone-200 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-extrabold text-stone-900">
                          v{snap.version}
                        </span>
                        {isCurrent && (
                          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                            Active Live
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] tabular-nums text-stone-500">
                        {new Date(snap.publishedAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-semibold text-stone-900">{snap.note}</p>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {snap.config.name} · {snap.config.menuItems.length} menu items · by {snap.publishedBy}
                    </p>
                    {!isCurrent && (
                      <button
                        type="button"
                        onClick={() => handleRollback(snap.version)}
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-stone-800 transition hover:border-orange-500 hover:text-orange-700"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Rollback to v{snap.version}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default StudioShell;
