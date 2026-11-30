"use client";

import { useId, useState } from "react";
import { Button, Checkbox, Icon, Input, Popover, PopoverContent, PopoverTrigger } from "@vxture/design-ui";
import { Tag } from "../../(app)/components/tag";
import styles from "./visit-attendees.module.css";

export type VisitPerson = {
  id: string;
  name: string;
  detail: string;
  temporary?: boolean;
};

const T = {
  title: "\u9009\u62e9\u62dc\u8bbf\u5bf9\u8c61",
  empty: "\u5c1a\u672a\u9009\u62e9\u62dc\u8bbf\u5bf9\u8c61",
  choose: "\u9009\u62e9\uff0f\u6dfb\u52a0",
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

export function VisitAttendees({ people, selected, disabled, onChange, onAdd }: {
  readonly people: readonly VisitPerson[];
  readonly selected: readonly string[];
  readonly disabled: boolean;
  readonly onChange: (ids: string[]) => void;
  readonly onAdd: (person: VisitPerson) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [detail, setDetail] = useState("");
  const id = useId();
  const chosen = people.filter(person => selected.includes(person.id));
  const unresolved = selected.some(personId => !people.some(person => person.id === personId));
  const term = query.trim().toLocaleLowerCase();
  const visible = people.filter(person => !term || `${person.name} ${person.detail}`.toLocaleLowerCase().includes(term));
  const change = (personId: string, checked: boolean) => {
    if (disabled) return;
    onChange(checked ? [...new Set([...selected, personId])] : selected.filter(value => value !== personId));
  };
  const add = () => {
    const trimmedName = name.trim();
    if (disabled || !trimmedName) return;
    onAdd({ id: `temporary-${crypto.randomUUID()}`, name: trimmedName, detail: detail.trim(), temporary: true });
    setName(""); setDetail(""); setQuery("");
  };
  return <Popover open={open} onOpenChange={setOpen}>
    <PopoverTrigger asChild>
      <Button type="button" size="md" variant="outline" disabled={disabled} className={styles.trigger}
        aria-label={`${T.title}: ${chosen.length ? chosen.map(person => person.name).join(" / ") : T.empty}`}>
        <span className={styles.selection}>
          {chosen.map(person => <Tag key={person.id} className={styles.personTag}>{person.name}</Tag>)}
          {unresolved ? <Tag tone="warning">{T.unknown}</Tag> : null}
          {!selected.length ? <span className={styles.placeholder}>{T.empty}</span> : null}
        </span>
        <span className={styles.choose}><Icon name="users" size="xs" />{T.choose}</span>
      </Button>
    </PopoverTrigger>
    <PopoverContent width="md" align="start" className={styles.panel} aria-label={T.title}>
      <Input aria-label={T.search} placeholder={T.search} value={query} disabled={disabled}
        onChange={event => setQuery(event.target.value)} />
      <div className={styles.options} role="group" aria-label={T.title}>
        {visible.length ? visible.map(person => <label key={person.id} className={styles.option}>
          <Checkbox checked={selected.includes(person.id)} disabled={disabled}
            aria-label={`${person.name}${person.detail ? ` / ${person.detail}` : ""}`}
            onCheckedChange={value => change(person.id, value === true)} />
          <span className={styles.identity}><span className={styles.personName}>{person.name}</span>
            {person.detail ? <span className={styles.detail}>{person.detail}</span> : null}
          </span>
          {person.temporary ? <Tag>{T.temporary}</Tag> : null}
        </label>) : <p className={styles.note}>{T.noMatches}</p>}
      </div>
      <div className={styles.addition}>
        <h3 className={styles.addTitle}>{T.addTitle}</h3>
        <div className={styles.field}><label htmlFor={`${id}-name`}>{T.name}</label>
          <Input id={`${id}-name`} value={name} disabled={disabled} onChange={event => setName(event.target.value)} />
        </div>
        <div className={styles.field}><label htmlFor={`${id}-detail`}>{T.detail}</label>
          <Input id={`${id}-detail`} value={detail} disabled={disabled} onChange={event => setDetail(event.target.value)} />
        </div>
        <p className={styles.note}>{T.note}</p>
        <div className={styles.actions}>
          <Button type="button" size="md" variant="secondary" disabled={disabled || !name.trim()} onClick={add}>
            <Icon name="plus" size="xs" />{T.add}
          </Button>
          <Button type="button" size="md" variant="ghost" onClick={() => setOpen(false)}>{T.done}</Button>
        </div>
      </div>
    </PopoverContent>
  </Popover>;
}
