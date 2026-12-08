"use client";

import { Banner } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { nativeSaveDiagnosticText, type NativeSaveFeedback } from "../lib/xiaoyu-native-save";

export type AccountSaveFailure = NativeSaveFeedback & { detail?:string };

/** Kept inside the confirmation dialog, above its reviewed customer details. */
export function AccountSaveFeedback({failure}:{readonly failure:AccountSaveFailure|null}) {
  const { ACCOUNT_REGISTRATION_TEXT:T }=useMessages();
  if(!failure)return null;
  const unknown=failure.kind==="unknown";
  const diagnostic=failure.diagnostic?nativeSaveDiagnosticText(failure.diagnostic):undefined;
  return <div className="flex flex-col gap-sm" data-registration-save-feedback={failure.kind} role="alert">
    <Banner tone={unknown?"warning":"danger"} title={unknown?T.saveUnknownTitle:T.saveRefusedTitle}
      description={<>{failure.detail?<p>{failure.detail}</p>:null}<p>{unknown?T.saveUnknownHelp:T.saveRefusedHelp}</p></>}/>
    {diagnostic?<details className="text-body-small text-muted-foreground">
      <summary className="cursor-pointer">{T.saveDiagnostic}</summary>
      <code className="block break-all pt-xs" data-native-save-diagnostic>{diagnostic}</code>
    </details>:null}
  </div>;
}
