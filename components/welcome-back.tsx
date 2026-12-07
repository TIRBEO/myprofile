"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { PillButton } from "@/components/settings-shell";
import { Prose, StatementActions, StatementScreen } from "@/components/statement";
import {
  acknowledgeWelcomeBack,
  type WelcomeBack,
} from "@/lib/welcome-back";
import { formatDate } from "@/lib/dates";
import { haptic } from "@/lib/haptics";
import { trackEvent } from "@/lib/telemetry";

export function WelcomeBackScreen({ welcome }: { welcome: WelcomeBack }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const restored = Date.parse(welcome.restoredAt);
  const restoredAt = Number.isNaN(restored) ? null : restored;

  function carryOn() {
    if (busy) return;
    setBusy(true);
    haptic("success");
    trackEvent("auth.welcome_back_acknowledged", {
      detail: welcome.from,
      metadata: { days_off: welcome.daysOff },
    });
    void acknowledgeWelcomeBack(welcome);
    router.replace("/settings");
  }

  return (
    <StatementScreen
      title="Welcome back to Tirbeo"
      lead="Your account is fully restored."
      meta={restoredAt ? `Restored on ${formatDate(restoredAt)}` : undefined}
      blocks={[
        {
          label: "What happened",
          body: (
            <>
              <Prose>
                Your account was {welcome.from === "deactivated" ? "paused" : welcome.from.replace("_", " ")}.
                {welcome.reason ? ` Reason recorded: “${welcome.reason}”.` : ""}
              </Prose>
              <Prose>
                {restoredAt ? `It was restored on ${formatDate(restoredAt)}.` : "It has been restored."} This screen appears once to confirm that the account is open again.
              </Prose>
            </>
          ),
        },
        {
          label: "What this means",
          body: (
            <>
              <Prose>
                Everything is still there — your profile, details, choices, followers and history. Nothing was deleted while the account was closed.
              </Prose>
              <Prose>
                Other devices were signed out and will need your password again. You can carry on as before.
              </Prose>
            </>
          ),
        },
        {
          label: "What to check",
          body: (
            <>
              <Prose>
                If you didn't expect the account to close, review the devices under Settings → Devices and change your password if anything looks unfamiliar.
              </Prose>
              <Prose>
                You can see what happened under Settings → Account status, and recent sign-ins under Settings → Login activity.
              </Prose>
            </>
          ),
        },
      ]}
      actions={<StatementActions primary={<PillButton label="Continue" onClick={carryOn} disabled={busy} />} />}
      foot="You only see this once."
    />
  );
}