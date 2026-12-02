"use client";

import { useId, useState } from "react";
import { Button, Checkbox, Icon, Input, Popover, PopoverContent, PopoverTrigger, UserAvatar } from "@vxture/design-ui";
import { Tag } from "../tag";
import styles from "./attendees.module.css";

export type VisitPerson = {
  id: string;
  name: string;
  detail: string;
  temporary?: boolean;
};

const T = {
  title: "\u9009\u62e9\u62dc\u8bbf\u5bf9\u8c61",
  empty: "\u5c1a\u672a\u9009\u62e9\u62dc\u8bbf\u5bf9\u8c61",
  search: "\u641c\u7d22\u59d3\u540d\u6216\u8eab\u4efd",
  noMatches: "\u6ca1\u6709\u5339\u914d\u5bf9\u8c61\uff0c\u53ef\u5728\u4e0b\u65b9\u4e34\u65f6\u8865\u5145\u3002",
  temporary: "\u4e34\u65f6\u5bf9\u8c61",
  unknown: "\u5bf9\u8c61\u5f85\u6838\u5bf9",
  addTitle: "\u4e34\u65f6\u8865\u5145\u5bf9\u8c61",
  name: "\u59d3\u540d",
  detail: "\u804c\u52a1\uff0f\u8eab\u4efd\u8bf4\u660e\uff08\u53ef\u9009\uff09",
  add: "\u6dfb\u52a0\u5230\u672c\u6b21\u62dc\u8bbf",
  note: "\u4ec5\u4fdd\u7559\u5728\u672c\u6b21\u62dc\u8bbf\u8349\u7a3f\uff0c\u4e0d\u65b0\u5efa\u8054\u7cfb\u4eba\u6216\u91c7\u8d2d\u89d2\u8272\u3002",
  done: "\u5b8c\u6210\u9009\u62e9",
};

export function VisitPersonName({ name }: { readonly name: string }) {
  return <span className={styles.personIdentity}>
    <UserAvatar className={styles.avatar} alt="" aria-hidden="true" />
    <span className={styles.personName}>{name}</span>
  </span>;
}

export function VisitAttendees({ people, selected, disabled, onChange, onAdd, allowTemporary = true }: {
  readonly people: readonly VisitPerson[];
  readonly selected: readonly string[];
  readonly disabled: boolean;
  readonly onChange: (ids: string[]) => void;
  readonly onAdd: (person: VisitPerson) => void;
  readonly allowTemporary?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const id = useId();
  const chosen = people.filter(person => selected.includes(person.id));
  const unresolved = selected.some(personId => !people.some(person => person.id === personId));
  const selectionLabel = [...chosen.map(person => person.name), ...(unresolved ? [T.unknown] : [])].join(" / ") || T.empty;
  const term = query.trim().toLocaleLowerCase();
  const visible = people.filter(person => !term || `${person.name} ${person.detail}`.toLocaleLowerCase().includes(term));
  const change = (personId: string, checked: boolean) => {
    if (disabled) return;
    onChange(checked ? [...new Set([...selected, personId])] : selected.filter(value => value !== personId));
  };
  const add = () => {
    const trimmedName = name.trim();
    if (disabled || !trimmedName) return;
    const existing = people.find(p=>p.temporary && p.name === trimmedName);
    if(existing) { onChange([...new Set([...selected,existing.id])]); setName("");setDetail("");return; }
    onAdd({ id: `temporary-${crypto.randomUUID()}`, name: trimmedName, detail: detail.trim(), temporary: true });
    setName(""); setDetail(""); setQuery("");
  };
  return <Popover open={open} onOpenChange={setOpen}>
    <div className={styles.attendees}>
      {chosen.map(person => <VisitPersonName key={person.id} name={person.name} />)}
      {unresolved ? <span className={styles.unknown}>{T.unknown}</span> : null}
      {!selected.length ? <span className={styles.placeholder}>{T.empty}</span> : null}
      <PopoverTrigger asChild>
        <Button type="button" size="icon-default" variant="ghost" disabled={disabled} className={styles.trigger}
          aria-label={`${T.title}: ${selectionLabel}`}>
          <Icon name="plus" size="sm" />
        </Button>
      </PopoverTrigger>
    </div>
    <PopoverContent width="md" align="start" className={styles.panel} aria-label={T.title} data-business-fields>
      <Input aria-label={T.search} placeholder={T.search} value={query} disabled={disabled}
        onChange={event => setQuery(event.target.value)} />
      <div className={styles.options} role="group" aria-label={T.title}>
        {visible.length ? visible.map(person => <label key={person.id} className={styles.option}>
          <Checkbox checked={selected.includes(person.id)} disabled={disabled}
            aria-label={`${person.name}${person.detail ? ` / ${person.detail}` : ""}`}
            onCheckedChange={value => change(person.id, value === true)} />
          <span className={styles.identity}><VisitPersonName name={person.name} />
            {person.detail ? <span className={styles.detail}>{person.detail}</span> : null}
          </span>
          {person.temporary ? <Tag>{T.temporary}</Tag> : null}
        </label>) : <p className={styles.note}>{T.noMatches}</p>}
      </div>
      {allowTemporary ? <div className={styles.addition}>
        <h3 className={styles.addTitle}>{T.addTitle}</h3>
        <div className={styles.field}><label htmlFor={`${id}-name`}>{T.name}</label>
          <Input id={`${id}-name`} maxLength={100} value={name} disabled={disabled} onChange={event => setName(event.target.value)} />
        </div>
        <div className={styles.field}><label htmlFor={`${id}-detail`}>{T.detail}</label>
          <Input id={`${id}-detail`} maxLength={100} value={detail} disabled={disabled} onChange={event => setDetail(event.target.value)} />
        </div>
        <p className={styles.note}>{T.note}</p>
        <div className={styles.actions}>
          <Button type="button" size="md" variant="secondary" disabled={disabled || !name.trim()} onClick={add}>
            <Icon name="plus" size="xs" />{T.add}
          </Button>
          <Button type="button" size="md" variant="ghost" onClick={() => setOpen(false)}>{T.done}</Button>
        </div>
      </div> : null}
    </PopoverContent>
  </Popover>;
}
