"use client";

import { Banner } from "@vxture/design-ui";
import { useMessages } from "../lib/i18n/provider";
import { NativeSaveFailure, nativeSaveDiagnosticText, nativeSaveFeedback, type NativeSaveFeedback } from "../lib/xiaoyu-native-save";

export type AccountSaveContext = "native"|"ordinary"|"draft";
export type AccountSaveFailure = NativeSaveFeedback & { context:AccountSaveContext;detail?:string;checkOriginal?:boolean };

export function accountSaveFailure(error:unknown,context:AccountSaveContext,pendingNativeRequest=false):AccountSaveFailure {
  const failure=nativeSaveFeedback(error);
  return {context,kind:failure.kind,...(context==="native"?{
    diagnostic:failure.diagnostic,checkOriginal:failure.kind==="unknown"&&(error instanceof NativeSaveFailure||pendingNativeRequest),
  }:{})};
}

/** Kept inside the confirmation dialog, above its reviewed customer details. */
export function AccountSaveFeedback({failure}:{readonly failure:AccountSaveFailure|null}) {
  const { ACCOUNT_REGISTRATION_TEXT:T }=useMessages();
  if(!failure)return null;
  const unknown=failure.kind==="unknown";
  const draft=failure.context==="draft";
  const title=draft?(unknown?T.draftUnknownTitle:T.draftRefusedTitle):(unknown?T.saveUnknownTitle:T.saveRefusedTitle);
  const help=draft?(unknown?T.draftUnknownHelp:T.draftRefusedHelp):unknown?
    failure.context==="native"&&failure.checkOriginal?T.saveUnknownHelp:T.ordinaryUnknownHelp:
    failure.context==="native"?T.saveRefusedHelp:T.ordinaryRefusedHelp;
  const diagnostic=failure.context==="native"&&failure.diagnostic?nativeSaveDiagnosticText(failure.diagnostic):undefined;
  return <div className="flex flex-col gap-sm" data-registration-save-feedback={failure.kind} data-save-context={failure.context} role="alert">
    <Banner tone={unknown?"warning":"danger"} title={title}
      description={<>{failure.detail?<p>{failure.detail}</p>:null}<p>{help}</p></>}/>
    {diagnostic?<details className="text-body-small text-muted-foreground">
      <summary className="cursor-pointer">{T.saveDiagnostic}</summary>
      <code className="block break-all pt-xs" data-native-save-diagnostic>{diagnostic}</code>
    </details>:null}
  </div>;
}
