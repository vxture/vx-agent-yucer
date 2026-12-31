import type { Dictionary } from "./i18n/dictionary";

export function lookupSignalSourceText(source: string, messages: Dictionary): string {
  if (source === "ccgp") return messages.OFFICIAL_FEED_TEXT.ccgp;
  if (source === "ggzy") return messages.OFFICIAL_FEED_TEXT.ggzy;
  return messages.SIGNAL_PANEL_TEXT.sourceLabel[source] ?? source;
}

export function lookupSourceReferenceText(reference: string, messages: Dictionary): string {
  const opaque = /^(?:[a-f0-9]{32,64}|[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(reference);
  return opaque ? messages.BASIC_LOOKUP_TEXT.sourceRetained : reference;
}
