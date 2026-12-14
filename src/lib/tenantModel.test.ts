import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSeedTenant,
  createBellaItaliaTenant,
  computeDraftDiff,
  hasUnpublishedChanges,
  publishTenantDraft,
  rollbackTenantVersion,
  discardDraftChanges,
  verifyStaffPin,
  canAccessBuilderStudio,
  applyVibeCopilotPrompt,
} from './tenantModel';

test('seed tenant starts synchronized with version 1 and zero unpublished diffs', () => {
  const tenant = createSeedTenant();
  assert.equal(tenant.id, 'harbor-grill');
  assert.equal(tenant.slug, 'harbor-grill');
  assert.equal(tenant.currentVersion, 1);
  assert.equal(tenant.versionHistory.length, 1);
  assert.equal(hasUnpublishedChanges(tenant), false);
  assert.equal(computeDraftDiff(tenant.draftConfig, tenant.publishedConfig).length, 0);
});

test('draft edits stay isolated from publishedConfig until publishTenantDraft is called', () => {
  const tenant = createSeedTenant();
  const edited = {
    ...tenant,
    draftConfig: {
      ...tenant.draftConfig,
      name: 'Harbor Oyster & Grill',
      templateId: 'coastal',
    },
  };

  assert.equal(edited.publishedConfig.name, 'Harbor Grill & Craft');
  assert.equal(edited.publishedConfig.templateId, 'warm-diner');
  assert.equal(hasUnpublishedChanges(edited), true);

  const diffs = computeDraftDiff(edited.draftConfig, edited.publishedConfig);
  assert.ok(diffs.length >= 2);

  const published = publishTenantDraft(edited, 'Coastal rebrand', 'Chris B.', '2026-12-12T20:00:00.000Z');
  assert.equal(published.currentVersion, 2);
  assert.equal(published.publishedConfig.name, 'Harbor Oyster & Grill');
  assert.equal(published.publishedConfig.templateId, 'coastal');
  assert.equal(hasUnpublishedChanges(published), false);
  assert.equal(published.versionHistory[0].note, 'Coastal rebrand');
});

test('rollbackTenantVersion restores a prior snapshot immediately and records a new version', () => {
  const v1 = createSeedTenant();
  const v2 = publishTenantDraft(
    {
      ...v1,
      draftConfig: {
        ...v1.draftConfig,
        name: 'Midnight Bistro',
        templateId: 'night-bar',
      },
    },
    'Night Bar redesign',
    'Chris B.',
    '2026-12-12T21:00:00.000Z',
  );

  assert.equal(v2.publishedConfig.name, 'Midnight Bistro');

  const rolledBack = rollbackTenantVersion(v2, 1, 'Chris B.', '2026-12-12T21:15:00.000Z');
  assert.equal(rolledBack.currentVersion, 3);
  assert.equal(rolledBack.publishedConfig.name, 'Harbor Grill & Craft');
  assert.equal(rolledBack.publishedConfig.templateId, 'warm-diner');
  assert.equal(rolledBack.draftConfig.name, 'Harbor Grill & Craft');
  assert.equal(hasUnpublishedChanges(rolledBack), false);
});

test('discardDraftChanges resets draftConfig back to publishedConfig', () => {
  const tenant = createSeedTenant();
  const dirty = {
    ...tenant,
    draftConfig: { ...tenant.draftConfig, announcement: 'Test banner only in draft' },
  };
  assert.equal(hasUnpublishedChanges(dirty), true);
  const cleaned = discardDraftChanges(dirty);
  assert.equal(hasUnpublishedChanges(cleaned), false);
  assert.equal(cleaned.draftConfig.announcement, cleaned.publishedConfig.announcement);
});

test('PIN auth and role guardrails block cashier and kitchen from Builder Studio', () => {
  const tenant = createSeedTenant();
  const owner = verifyStaffPin(tenant.publishedConfig, '9999');
  const cashier = verifyStaffPin(tenant.publishedConfig, '1111');
  const kitchen = verifyStaffPin(tenant.publishedConfig, '2222');
  const invalid = verifyStaffPin(tenant.publishedConfig, '0000');

  assert.equal(owner?.role, 'owner');
  assert.equal(cashier?.role, 'cashier');
  assert.equal(kitchen?.role, 'kitchen');
  assert.equal(invalid, null);

  assert.equal(canAccessBuilderStudio(owner?.role), true);
  assert.equal(canAccessBuilderStudio('manager'), true);
  assert.equal(canAccessBuilderStudio(cashier?.role), false);
  assert.equal(canAccessBuilderStudio(kitchen?.role), false);
});

test('AI Vibe-Code Copilot mutates draftConfig without touching original config', () => {
  const tenant = createSeedTenant();
  const beforeCount = tenant.draftConfig.menuItems.length;
  const res = applyVibeCopilotPrompt(
    tenant.draftConfig,
    'Switch theme to Street Bold, add Truffle Flatbread $15.50 to Food, set heartbeat to 30 seconds',
  );

  assert.equal(res.nextDraft.templateId, 'street-bold');
  assert.equal(res.nextDraft.menuItems.length, beforeCount + 1);
  assert.equal(res.nextDraft.menuItems[0].name, 'Truffle Flatbread');
  assert.equal(res.nextDraft.menuItems[0].price, 1550);
  assert.equal(res.nextDraft.heartbeatIntervalSec, 30);
  // Original published config untouched
  assert.equal(tenant.publishedConfig.templateId, 'warm-diner');
  assert.equal(tenant.publishedConfig.menuItems.length, beforeCount);
});

test('AI Vibe-Code Copilot rename strips leading "to" and avoids false theme match', () => {
  const tenant = createSeedTenant();
  const res = applyVibeCopilotPrompt(
    tenant.draftConfig,
    'Rename to Sunset Coastal Kitchen and add Truffle Flatbread $15.50 to Food',
  );

  assert.equal(res.nextDraft.name, 'Sunset Coastal Kitchen');
  assert.equal(res.nextDraft.templateId, 'warm-diner');
  assert.equal(res.nextDraft.menuItems[0].name, 'Truffle Flatbread');
  assert.equal(res.nextDraft.menuItems[0].price, 1550);
});

test('Bella Italia seed tenant exposes bella-italia slug, menu catalog, stations, and owner PIN', () => {
  const bella = createBellaItaliaTenant();
  assert.equal(bella.id, 'bella-italia');
  assert.equal(bella.slug, 'bella-italia');
  assert.equal(bella.publishedConfig.name, 'Bella Italia Trattoria');
  assert.ok(bella.publishedConfig.menuItems.length >= 8);
  assert.ok(bella.publishedConfig.stations.length >= 3);
  assert.equal(verifyStaffPin(bella.publishedConfig, '9999')?.role, 'owner');
});
