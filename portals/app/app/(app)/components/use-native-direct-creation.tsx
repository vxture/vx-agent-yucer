"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { directCreationIntent, type CreationModule } from "../../domains/copilot/lib/direct-creation";
import { useOptionalXiaoyu, useOptionalXiaoyuClient } from "./xiaoyu-provider";

/** Native forms keep their editable draft flow. An explicit create command in
 * their conversation uses the same business action as the global composer. */
export function useNativeDirectCreation(module: CreationModule, allowed: boolean) {
  const client = useOptionalXiaoyuClient(), state = useOptionalXiaoyu(), router = useRouter();
  const owned = useRef<string | null>(null);
  const active = !!owned.current && state?.directRequestId === owned.current;
  return {
    active,
    busy: active && !!state?.busy,
    send(text: string, fields: Record<string, string>): boolean {
      if (!client || !allowed || client.getSnapshot().busy) return false;
      const current = client.getSnapshot();
      const continuing = active && current.direct && !["succeeded", "existing", "cancelled"].includes(current.direct.status);
      if (!continuing && directCreationIntent(text)?.module !== module) return false;
      const request = current.directError && current.directRequestId ? client.checkDirectCreation() : client.sendDirectCreation(text, fields);
      owned.current = client.getSnapshot().directRequestId ?? null;
      void request.then(() => {
        const latest = client.getSnapshot();
        if (latest.directRequestId === owned.current && latest.direct?.result) router.push(latest.direct.result.href);
      });
      return true;
    },
  };
}
