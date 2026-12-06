"use client";

import { ConfirmModal } from "@/components/ui";
import type { ProviderConnection } from "../../_hooks/useProviderConnection";
import type { ProviderCopy } from "../../_utils/providers";

type ProviderDisconnectModalProps = {
  provider: ProviderCopy;
  connection: ProviderConnection;
};

export function ProviderDisconnectModal({
  provider,
  connection,
}: ProviderDisconnectModalProps) {
  return (
    <ConfirmModal
      open={connection.confirmDisconnect}
      tone="danger"
      title={provider.disconnectTitle}
      confirmLabel="Disconnect"
      body={
        <p style={{ margin: 0 }}>
          {provider.disconnectBody(connection.sourceCount)}
        </p>
      }
      onCancel={() => connection.setConfirmDisconnect(false)}
      onConfirm={() => void connection.disconnect()}
    />
  );
}
