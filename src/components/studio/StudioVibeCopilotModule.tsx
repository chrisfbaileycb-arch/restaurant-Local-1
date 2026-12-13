import React, { useState } from 'react';
import { Sparkles, Send, CheckCircle2, Smartphone, Monitor, Wand2 } from 'lucide-react';
import OnePageSiteTemplate from '@/components/website/OnePageSiteTemplate';
import CopyWriter from '@/components/site/CopyWriter';
import {
  applyVibeCopilotPrompt,
  type RestaurantTenant,
  type RestaurantTenantConfig,
} from '@/lib/tenantModel';

interface StudioVibeCopilotModuleProps {
  tenant: RestaurantTenant;
  onUpdateDraft: (updater: (draft: RestaurantTenantConfig) => RestaurantTenantConfig) => void;
}

interface CopilotTurn {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  changedFields?: string[];
}

const QUICK_PROMPTS = [
  'Switch theme to Night Bar',
  'Add Truffle Flatbread $15.50 to Food',
  'Set banner to Friday Patio Jazz 6–9 PM · Free Parking',
  'Set tip presets to 18, 20, 25',
  'Set heartbeat to 30 seconds',
  'Set tax rate to 8.75%',
];

const StudioVibeCopilotModule: React.FC<StudioVibeCopilotModuleProps> = ({
  tenant,
  onUpdateDraft,
}) => {
  const draft = tenant.draftConfig;
  const [prompt, setPrompt] = useState('');
  const [previewDevice, setPreviewDevice] = useState<'phone' | 'desktop'>('phone');
  const [showCopyWriter, setShowCopyWriter] = useState(false);
  const [turns, setTurns] = useState<CopilotTurn[]>([
    {
      id: 'welcome',
      role: 'assistant',
      text: `Ready to vibe-code ${draft.name}. Every change I apply writes strictly to your Draft Config and renders live in the preview frame — your published storefront and Floor POS stay untouched until you click Publish Live.`,
    },
  ]);

  const executePrompt = (text: string) => {
    const clean = text.trim();
    if (!clean) return;

    const result = applyVibeCopilotPrompt(draft, clean);
    onUpdateDraft(() => result.nextDraft);

    setTurns((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: clean },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: result.summary,
        changedFields: result.changedFields,
      },
    ]);
    setPrompt('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executePrompt(prompt);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-stone-900">
            AI Vibe-Code Copilot
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Describe theme shifts, menu additions, banners, tax rates, or heartbeat rules in plain English. Changes update your Draft preview instantly.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCopyWriter((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-bold text-stone-700 hover:border-stone-400"
        >
          <Wand2 className="h-3.5 w-3.5 text-orange-600" />
          {showCopyWriter ? 'Hide Menu Copy Writer' : 'Open AI Menu Copy Writer'}
        </button>
      </div>

      {showCopyWriter && (
        <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
          <CopyWriter />
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        {/* Left: Conversational Copilot */}
        <section className="flex h-[calc(100vh-230px)] min-h-[520px] max-h-[650px] flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-200 bg-stone-900 px-5 py-3.5 text-white">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-amber-400" />
              <span className="text-sm font-extrabold">Draft Studio Copilot</span>
            </div>
            <span className="font-mono text-[11px] text-amber-300">Target: draftConfig only</span>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                    turn.role === 'user'
                      ? 'bg-stone-900 text-white'
                      : 'border border-stone-200 bg-stone-50 text-stone-800'
                  }`}
                >
                  <p>{turn.text}</p>
                  {turn.changedFields && turn.changedFields.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-stone-200/80 pt-2 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>Updated draft: {turn.changedFields.join(', ')}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          {/* Quick Vibe Chips */}
          <div className="border-t border-stone-100 bg-stone-50/80 px-4 py-3">
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
              Try a vibe-code command
            </p>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_PROMPTS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => executePrompt(q)}
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-700 transition hover:border-orange-400 hover:bg-orange-50/50 hover:text-stone-900"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Prompt Input */}
          <form onSubmit={handleSubmit} className="flex gap-2 border-t border-stone-200 bg-white p-4">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder='e.g. "Switch theme to Coastal Light" or "Add Espresso Tonic $6.50 to Coffee"'
              data-testid="copilot-prompt-input"
              className="flex-1 rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500"
            />
            <button
              type="submit"
              data-testid="copilot-send-btn"
              className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-orange-500"
            >
              <Send className="h-4 w-4" />
              Apply
            </button>
          </form>
        </section>

        {/* Right: Isolated Draft Live Preview Frame */}
        <section className="flex flex-col overflow-hidden rounded-2xl border border-stone-200 bg-stone-100/80 shadow-sm">
          <div className="flex items-center justify-between border-b border-stone-200 bg-white px-4 py-3">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                Isolated Draft Preview Frame
              </p>
              <p className="text-[11px] text-stone-500">
                Theme: <span className="font-mono font-semibold">{draft.templateId}</span> · Tax:{' '}
                <span className="font-mono font-semibold">{(draft.taxRate * 100).toFixed(2)}%</span> · Heartbeat:{' '}
                <span className="font-mono font-semibold">{draft.heartbeatIntervalSec}s</span>
              </p>
            </div>
            <div className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-0.5">
              <button
                type="button"
                onClick={() => setPreviewDevice('phone')}
                className={`rounded-md p-1.5 ${
                  previewDevice === 'phone' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
                aria-label="Phone frame"
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice('desktop')}
                className={`rounded-md p-1.5 ${
                  previewDevice === 'desktop' ? 'bg-white text-stone-900 shadow-sm' : 'text-stone-500'
                }`}
                aria-label="Desktop frame"
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <div
              className={`mx-auto overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-lg transition-all ${
                previewDevice === 'phone' ? 'max-w-[380px]' : 'w-full'
              }`}
            >
              {draft.announcementOn && draft.announcement && (
                <div className="bg-stone-900 px-4 py-2 text-center text-xs font-bold text-amber-300">
                  {draft.announcement}
                </div>
              )}
              <OnePageSiteTemplate
                shopName={draft.name}
                tagline={draft.tagline}
                conceptId={draft.conceptId}
                templateId={draft.templateId}
                items={draft.menuItems.slice(0, 6).map((it) => ({
                  name: it.name,
                  price: it.price,
                  note: it.description || it.category,
                  modifiers: it.mods?.length,
                  image: it.image,
                  soldOut: it.available === false,
                }))}
                hours={draft.hours}
                address={draft.address}
                phone={draft.phone}
                logoUrl={draft.logoUrl}
                socials={draft.socials}
                hiring={draft.hiringEnabled}
                previewColumns={1}
              />
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export default StudioVibeCopilotModule;
