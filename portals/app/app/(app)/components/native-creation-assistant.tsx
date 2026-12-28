"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useSearchParams } from "next/navigation";
import { Button, Card } from "@vxture/design-ui";
import { AssistantComposer, AssistantMessage, AssistantTranscript } from "./assistant-conversation";
import { usePageAssistantSlot } from "./form-assist-slot";
import { useAssistantVisibility } from "./assistant-visibility";
import { useNativeDirectCreation } from "./use-native-direct-creation";
import { XiaoyuDirectCreation } from "./xiaoyu-direct-creation";
import { CREATION_FIELDS, type CreationModule } from "../../domains/copilot/lib/direct-creation";

type DraftReply<V> = { ok: true; patch: Partial<V>; partial?: boolean } | { ok: false; error: string };
interface Labels { hint: string; example: string; ready: string; partial: string; working: string; stop: string }
export interface CreationAssistantProps<V, F extends string> {
  readonly value: V; readonly scope: string; readonly disabled: boolean;
  readonly edited: RefObject<Set<F>>; readonly manual: RefObject<Set<F>>;
  readonly controller: RefObject<AbortController | null>;
  readonly onPatch: (patch: Partial<V>) => void;
  readonly directAllowed?: boolean;
  readonly directContext?: Record<string, string>;
}

/** Shared conversation mechanics for native quick-create forms.
 * Each form retains its own field rules, request and native business writer. */
export function NativeCreationAssistant<V, F extends string>({ value, scope, disabled, edited, manual, controller, onPatch,
  id, dataAttribute, labels, parse, merge, readSeed, onAssist, directLead = false, directModule, directAllowed = true, directContext,
}: CreationAssistantProps<V, F> & {
  readonly id: string; readonly dataAttribute: "data-lead-assistant" | "data-contact-assistant" | "data-product-assistant" | "data-opportunity-assistant" | "data-visit-assistant" | "data-campaign-assistant" | "data-execution-assistant" | "data-segment-assistant" | "data-solution-assistant" | "data-contract-assistant" | "data-project-assistant" | "data-milestone-assistant" | "data-instalment-assistant"; readonly labels: Labels;
  readonly parse: (text: string) => { patch: Partial<V>; reply?: string };
  readonly merge: (current: V, patch: Partial<V>, edited: ReadonlySet<F>) => V;
  readonly readSeed: (scope: string, id: string | null) => { text: string } | null;
  readonly onAssist: (input: { text: string; values: V; manualFields?: readonly F[] }, signal?: AbortSignal) => Promise<DraftReply<V>>;
  readonly directLead?: boolean;
  readonly directModule?: CreationModule;
}) {
  const slot = usePageAssistantSlot(), { isOpen } = useAssistantVisibility();
  const module = directModule ?? (directLead ? "lead" : null);
  const direct = useNativeDirectCreation(module ?? "lead", !!module && directAllowed, { value, directContext });
  const seedId = useSearchParams().get("start");
  const seedApplied = useRef<string | null>(null), mounted = useRef(true), sequence = useRef(0);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false);
  const [messages, setMessages] = useState<{ id: number; role: "user" | "assistant"; text: string }[]>([]);
  const append = (role: "user" | "assistant", content: string) => {
    const message = { id: sequence.current++, role, text: content };
    setMessages(previous => [...previous, message]);
  };
  const send = async (question = text.trim()) => {
    if (!question || question.length > 4000 || disabled || controller.current && !controller.current.signal.aborted) return;
    const directFields = Object.fromEntries(Object.entries(value as Record<string, unknown>)
      .filter(([key, field]) => module && (CREATION_FIELDS[module] as readonly string[]).includes(key) && (!!field || manual.current.has(key as F)))
      .map(([key, field]) => [key, Array.isArray(field) ? key === "items" ? JSON.stringify(field) : field.join("\u3001") : String(field ?? "")]));
    if (direct.send(question, { ...directContext, ...directFields })) { setText(""); return; }
    const local = parse(question), manualFields = [...manual.current];
    // An explicit new instruction can revise an earlier value; edits made
    // during this request must always beat the eventual reply.
    edited.current.clear();
    const snapshot = merge(value, local.patch, edited.current);
    onPatch(local.patch); setText(""); append("user", question);
    if (local.reply !== undefined) { append("assistant", local.reply); return; }
    const request = new AbortController(); controller.current = request; setBusy(true);
    try {
      const result = await onAssist({ text: question, values: snapshot, manualFields }, request.signal);
      if (request.signal.aborted || !mounted.current) return;
      if (result.ok) onPatch(result.patch);
      append("assistant", result.ok && !result.partial ? labels.ready : labels.partial);
    } catch {
      if (!request.signal.aborted && mounted.current) append("assistant", labels.partial);
    } finally {
      if (controller.current === request) { controller.current = null; if (mounted.current) setBusy(false); }
    }
  };
  useEffect(() => {
    const seed = readSeed(scope, seedId);
    if (!seed || seedApplied.current === seedId) return;
    seedApplied.current = seedId; void send(seed.text);
    // A consumed seed never resends when edited fields rerender.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope, seedId]);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; queueMicrotask(() => { if (!mounted.current) controller.current?.abort(); }); };
  }, [controller]);
  const stop = () => { controller.current?.abort(); controller.current = null; setBusy(false); };
  const content = <>
    <AssistantTranscript revision={messages.length} busy={busy}>
      {direct.active ? <XiaoyuDirectCreation /> : null}
      {!messages.length && !direct.active ? <p className="text-body-small text-muted-foreground">{labels.hint}</p> : null}
      {messages.slice(-6).map(message => <AssistantMessage key={message.id} role={message.role}><p className="whitespace-pre-wrap break-words">{message.text}</p></AssistantMessage>)}
      {busy ? <output className="text-body-small text-muted-foreground">{labels.working} <Button size="sm" variant="ghost" onClick={stop}>{labels.stop}</Button></output> : null}
    </AssistantTranscript>
    <AssistantComposer id={id} value={text} onChange={setText} onSend={() => void send()} disabled={disabled} busy={busy || direct.busy} editableWhileBusy placeholder={labels.example}/>
  </>;
  return slot && isOpen ? createPortal(<div className="flex min-h-0 flex-1 flex-col gap-md" {...{ [dataAttribute]: "dock" }}>{content}</div>, slot)
    : <Card className="flex max-h-96 min-h-0 flex-col gap-md p-lg" {...{ [dataAttribute]: "inline" }}>{content}</Card>;
}
