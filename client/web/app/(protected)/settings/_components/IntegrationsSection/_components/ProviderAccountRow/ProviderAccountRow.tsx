"use client";

import { CalendarPlus } from "lucide-react";
import { apiUrl } from "@/lib/session/config";
import { Button } from "@/components/ui";
import type { ProviderConnection } from "../../_hooks/useProviderConnection";
import type { ProviderCopy } from "../../_utils/providers";
import {
  removeBtnDanger,
  googleRow,
  googleLabel,
  googleTitle,
  googleHint,
} from "../../IntegrationsSection.css";

type ProviderAccountRowProps = {
  provider: ProviderCopy;
  connection: ProviderConnection;
};

export function ProviderAccountRow({
  provider,
  connection,
}: ProviderAccountRowProps) {
  const { status, notice, pickerOpen } = connection;
  return (
    <div className={googleRow}>
      <div className={googleLabel}>
        <span className={googleTitle}>
          {status?.connected
            ? `${provider.accountLabel} · ${status.email ?? "connected"}`
            : provider.accountLabel}
        </span>
        <span className={googleHint}>
          {notice ??
            (status?.connected
              ? provider.connectedHint
              : provider.disconnectedHint)}
        </span>
      </div>
      {status?.connected ? (
        <>
          <Button
            variant="glass"
            size="sm"
            onClick={() =>
              pickerOpen
                ? connection.setPickerOpen(false)
                : void connection.openPicker()
            }
          >
            <CalendarPlus size={12} strokeWidth={2.2} />
            {pickerOpen ? "Hide calendars" : provider.addLabel}
          </Button>
          <Button
            variant="glass"
            size="sm"
            className={removeBtnDanger}
            onClick={() => connection.setConfirmDisconnect(true)}
          >
            Disconnect
          </Button>
        </>
      ) : (
        <Button
          variant="glass"
          size="sm"
          disabled={status === null}
          onClick={() => {
            // The API origin, not a Next route: the connect endpoint answers with a
            // redirect to the provider, which needs a full navigation.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.href = `${apiUrl()}${provider.connectPath}`;
          }}
        >
          {provider.connectLabel}
        </Button>
      )}
    </div>
  );
}
