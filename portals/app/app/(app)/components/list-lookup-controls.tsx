"use client";
import { Field, FieldLabel, Input, NativeSelect } from "@vxture/design-ui";
import type { LookupKind } from "../../domains/copilot/lib/basic-lookup";
import type { ListLookupFilters } from "../../domains/copilot/lib/list-lookup";
import { useMessages } from "../lib/i18n/provider";

export function ListLookupControls({ kind, filters, change }: { readonly kind: LookupKind; readonly filters: ListLookupFilters; readonly change: (filters: ListLookupFilters) => void }) {
  const { LIST_LOOKUP_TEXT: T } = useMessages();
  const update = (key: keyof ListLookupFilters, value: string) => {
    const next = { ...filters }; delete next[key];
    if (value) Object.assign(next, { [key]: value });
    if (key === "account") delete next.accountId;
    change(next);
  };
  const statuses = kind === "account" ? ["all", "prospect", "active", "dormant", "churned"] as const : ["open", "all", "won", "lost", "abandoned"] as const;
  return <div className="col-span-full grid min-w-0 grid-cols-[repeat(auto-fit,minmax(min(100%,12rem),1fr))] gap-md">
    <Field><FieldLabel htmlFor="lookup-list-status">{T.status}</FieldLabel><NativeSelect id="lookup-list-status" value={filters.status ?? (kind === "account" ? "all" : "open")} onChange={e => update("status", e.target.value)}>{statuses.map(s => <option key={s} value={s}>{T.statuses[s]}</option>)}</NativeSelect></Field>
    <Field><FieldLabel htmlFor="lookup-list-owner">{T.owner}</FieldLabel><NativeSelect id="lookup-list-owner" value={filters.owner ?? ""} onChange={e => update("owner", e.target.value)}><option value="">{T.anyOwner}</option><option value="me">{T.me}</option></NativeSelect></Field>
    {kind === "account" ? <Field><FieldLabel htmlFor="lookup-list-tier">{T.tier}</FieldLabel><NativeSelect id="lookup-list-tier" value={filters.tier ?? ""} onChange={e => update("tier", e.target.value)}><option value="">{T.anyTier}</option>{(["strategic", "key", "standard"] as const).map(s => <option key={s} value={s}>{T.tiers[s]}</option>)}</NativeSelect></Field> : <>
      <Field><FieldLabel htmlFor="lookup-list-account">{T.account}</FieldLabel><Input id="lookup-list-account" value={filters.account ?? ""} maxLength={200} placeholder={T.accountHint} onChange={e => update("account", e.target.value)}/></Field>
      <Field><FieldLabel htmlFor="lookup-list-stage">{T.stage}</FieldLabel><Input id="lookup-list-stage" value={filters.stage ?? ""} maxLength={200} placeholder={T.stageHint} onChange={e => update("stage", e.target.value)}/></Field>
    </>}
  </div>;
}
