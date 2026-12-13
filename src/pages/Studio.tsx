import React from 'react';
import { useParams } from 'react-router-dom';
import { DEFAULT_TENANT_ID } from '@/lib/tenantModel';
import { useTenant } from '@/lib/tenantStore';
import StudioShell, { type StudioSectionId } from '@/components/studio/StudioShell';
import StudioDesignModule from '@/components/studio/StudioDesignModule';
import StudioFloorHardwareModule from '@/components/studio/StudioFloorHardwareModule';
import StudioBusinessModule from '@/components/studio/StudioBusinessModule';
import StudioVibeCopilotModule from '@/components/studio/StudioVibeCopilotModule';

const VALID_SECTIONS: StudioSectionId[] = ['design', 'floor', 'business', 'copilot'];

const Studio: React.FC = () => {
  const { tenantId, section } = useParams<{ tenantId?: string; section?: string }>();
  const activeSection: StudioSectionId =
    section && VALID_SECTIONS.includes(section as StudioSectionId)
      ? (section as StudioSectionId)
      : 'design';

  const { tenant, updateDraft, updateMeta, publish, rollback, discardDraft } = useTenant(
    tenantId || DEFAULT_TENANT_ID,
  );

  return (
    <StudioShell
      tenant={tenant}
      activeSection={activeSection}
      onPublish={(note) => publish(note)}
      onRollback={(version) => rollback(version)}
      onDiscardDraft={discardDraft}
    >
      {activeSection === 'design' && (
        <StudioDesignModule
          tenant={tenant}
          onUpdateDraft={updateDraft}
          onUpdateMeta={updateMeta}
        />
      )}
      {activeSection === 'floor' && (
        <StudioFloorHardwareModule tenant={tenant} onUpdateDraft={updateDraft} />
      )}
      {activeSection === 'business' && (
        <StudioBusinessModule tenant={tenant} onUpdateDraft={updateDraft} />
      )}
      {activeSection === 'copilot' && (
        <StudioVibeCopilotModule tenant={tenant} onUpdateDraft={updateDraft} />
      )}
    </StudioShell>
  );
};

export default Studio;
