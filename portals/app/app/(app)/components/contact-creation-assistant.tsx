"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { Button, Card } from "@vxture/design-ui";
import { AssistantComposer, AssistantMessage, AssistantTranscript } from "./assistant-conversation";
import { usePageAssistantSlot } from "./form-assist-slot";
import { useAssistantVisibility } from "./assistant-visibility";
import { useSearchParams } from "next/navigation";
import { useMessages } from "../lib/i18n/provider";
import { readContactCreation, requestContactDraft } from "../lib/contact-creation";
import { contactDraftFromInput, mergeContactSuggestions, type ContactAccountOption, type ContactDraftField, type ContactAssistInput, type ContactAssistResult, type ContactDraftValues } from "../../domains/account/lib/contact-draft";

export function ContactCreationAssistant({ value, accounts, scope, disabled, edited, manual, controller, onPatch, onAssist = requestContactDraft }: {
  readonly value: ContactDraftValues; readonly accounts: readonly ContactAccountOption[]; readonly scope: string; readonly disabled: boolean;
  readonly edited: RefObject<Set<ContactDraftField>>; readonly controller: RefObject<AbortController | null>;
  readonly manual: RefObject<Set<ContactDraftField>>;
  readonly onPatch: (patch: Partial<ContactDraftValues>) => void;
  readonly onAssist?: (input: ContactAssistInput, signal?: AbortSignal) => Promise<ContactAssistResult>;
}) {
  const { CONTACT_CREATION_TEXT: T } = useMessages();
  const slot = usePageAssistantSlot();
  const { isOpen } = useAssistantVisibility();
  const params = useSearchParams();
  const seedId = params.get("start");
  const seedApplied = useRef<string | null>(null), mounted = useRef(true);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; text: string }[]>([]);
  const send = async (question = text.trim()) => {
    if (!question || question.length > 4000 || disabled || controller.current && !controller.current.signal.aborted) return;
    const local = contactDraftFromInput(question, accounts);
    const manualFields = [...manual.current];
    // A new explicit instruction may revise an earlier manual value. Only
    // edits made during this request must unconditionally beat its reply.
    edited.current.clear();
    const snapshot = mergeContactSuggestions(value, local.patch, edited.current, accounts);
    onPatch(local.patch);
    setText("");
    setMessages(previous => [...previous, { role: "user", text: question }]);
    if (local.literalOnly) { setMessages(previous => [...previous, { role: "assistant", text: T.quickReady }]); return; }
    const request = new AbortController();
    controller.current = request;
    setBusy(true);
    try {
      const result = await onAssist({ text: question, values: snapshot, manualFields }, request.signal);
      if (request.signal.aborted || !mounted.current) return;
      if (result.ok) onPatch(result.patch);
      setMessages(previous => [...previous, { role: "assistant", text: result.ok && !result.partial ? T.quickReady : T.quickPartial }]);
    } catch {
      if (!request.signal.aborted && mounted.current) setMessages(previous => [...previous, { role: "assistant", text: T.quickPartial }]);
    } finally {
      if (controller.current === request) { controller.current = null; if (mounted.current) setBusy(false); }
    }
  };
  useEffect(() => {
    const seed = readContactCreation(scope, seedId);
    if (!seed || seedApplied.current === seedId) return;
    seedApplied.current = seedId;
    void send(seed.text);
  // A seed is consumed once; re-rendering edited fields never resends it.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, seedId]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; queueMicrotask(() => { if (!mounted.current) controller.current?.abort(); }); };
  }, [controller]);
  const stop = () => { controller.current?.abort(); controller.current = null; setBusy(false); };
  const content = <>
    <AssistantTranscript revision={messages.length} busy={busy}>
      {!messages.length ? <p className="text-body-small text-muted-foreground">{T.quickHint}</p> : null}
      {messages.slice(-6).map((message, index) => <AssistantMessage key={index} role={message.role}><p className="whitespace-pre-wrap break-words">{message.text}</p></AssistantMessage>)}
      {busy ? <p role="status" className="text-body-small text-muted-foreground">{T.quickWorking} <Button size="sm" variant="ghost" onClick={stop}>{T.quickStop}</Button></p> : null}
    </AssistantTranscript>
    <AssistantComposer id="contact-creation-input" value={text} onChange={setText} onSend={() => void send()} disabled={disabled} busy={busy} editableWhileBusy placeholder={T.quickExample}/>
  </>;
  return slot && isOpen ? createPortal(<div className="flex min-h-0 flex-1 flex-col gap-md" data-contact-assistant="dock">{content}</div>, slot)
    : <Card className="flex max-h-96 min-h-0 flex-col gap-md p-lg" data-contact-assistant="inline">{content}</Card>;
}
