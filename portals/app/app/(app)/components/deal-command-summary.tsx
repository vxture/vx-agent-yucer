import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@vxture/design-ui";
import styles from "./deal-command-summary.module.css";

interface SummaryFact {
  readonly label: string;
  readonly value: ReactNode;
  readonly detail?: ReactNode;
  readonly href?: string;
}

/** Authorized facts supplied by the page, with no independent reads or model
 * runs. The main identity and working controls remain outside the work views. */
export function DealCommandSummary({ name, number, customer, owner, status, actions, navigation, facts, next }: {
  readonly name: string;
  readonly number: string;
  readonly customer?: { readonly name: string; readonly href: string };
  readonly owner: ReactNode;
  readonly status: ReactNode;
  readonly actions: ReactNode;
  readonly navigation: ReactNode;
  readonly facts: readonly SummaryFact[];
  readonly next: { readonly label: string; readonly statement: string; readonly detail?: ReactNode; readonly href: string };
}) {
  return <header className={styles.summary}>
    <div className={styles.titleRow}>
      <div className={styles.identity}>
        <div className={styles.heading}><h1>{name}</h1>{status}</div>
        <div className={styles.context}><span>{number}</span>{customer ? <Link href={customer.href}><Icon name="buildings" size="xs"/>{customer.name}</Link> : null}<span className={styles.owner}>{owner}</span></div>
      </div>
      <div className={styles.controls}>{navigation}{actions}</div>
    </div>
    <dl className={styles.facts}>{facts.map(fact => <div key={fact.label} className={styles.fact}>
      <dt>{fact.label}</dt><dd>{fact.href ? <Link href={fact.href}>{fact.value}</Link> : fact.value}</dd>
      {fact.detail ? <dd className={styles.detail}>{fact.detail}</dd> : null}
    </div>)}<div className={`${styles.fact} ${styles.next}`}>
      <dt>{next.label}</dt>
      <dd><Link href={next.href}><Icon name="arrow-right" size="sm"/><span>{next.statement}</span></Link></dd>
      {next.detail ? <dd className={styles.detail}>{next.detail}</dd> : null}
    </div></dl>
  </header>;
}
