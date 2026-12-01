import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@vxture/design-ui";
import styles from "./deal-command-summary.module.css";

interface SummaryFact {
  readonly label: string;
  readonly value: ReactNode;
  readonly href?: string;
}

/** Authorized facts supplied by the page, with no independent reads or model
 * runs. The main identity and working controls remain outside the work views. */
export function DealCommandSummary({ name, number, customer, status, actions, facts, next }: {
  readonly name: string;
  readonly number: string;
  readonly customer?: { readonly name: string; readonly href: string };
  readonly status: ReactNode;
  readonly actions: ReactNode;
  readonly facts: readonly SummaryFact[];
  readonly next: { readonly label: string; readonly statement: string; readonly detail?: ReactNode; readonly href: string };
}) {
  return <header className={styles.summary}>
    <div className={styles.titleRow}>
      <div className={styles.identity}>
        <div className={styles.heading}><h1>{name}</h1>{status}</div>
        <div className={styles.context}><span>{number}</span>{customer ? <Link href={customer.href}><Icon name="buildings" size="xs"/>{customer.name}</Link> : null}</div>
      </div>
      {actions}
    </div>
    <dl className={styles.facts}>{facts.map(fact => <div key={fact.label} className={styles.fact}>
      <dt>{fact.label}</dt><dd>{fact.href ? <Link href={fact.href}>{fact.value}</Link> : fact.value}</dd>
    </div>)}</dl>
    <Link className={styles.next} href={next.href}>
      <Icon name="arrow-right" size="sm"/>
      <span className={styles.nextLabel}>{next.label}</span>
      <span className={styles.nextStatement}>{next.statement}</span>
      {next.detail ? <span className={styles.nextDetail}>{next.detail}</span> : null}
    </Link>
  </header>;
}
