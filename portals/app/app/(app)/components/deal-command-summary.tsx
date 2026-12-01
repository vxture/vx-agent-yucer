import type { ReactNode } from "react";
import Link from "next/link";
import { Icon } from "@vxture/design-ui";
import styles from "./deal-command-summary.module.css";

/** Authorized facts supplied by the page, with no independent reads or model
 * runs. The main identity and working controls remain outside the work views. */
export function DealCommandSummary({ name, number, customer, owner, status, stage, actions, navigation }: {
  readonly name: string;
  readonly number: string;
  readonly customer?: { readonly name: string; readonly href: string };
  readonly owner: ReactNode;
  readonly status: ReactNode;
  readonly stage: ReactNode;
  readonly actions: ReactNode;
  readonly navigation: ReactNode;
}) {
  return <header className={styles.summary}>
    <div className={styles.titleRow}>
      <div className={styles.identity}>
        <div className={styles.heading}><h1>{name}</h1>{status}{stage}</div>
        <div className={styles.context}><span>{number}</span>{customer ? <Link href={customer.href}><Icon name="buildings" size="xs"/>{customer.name}</Link> : null}<span className={styles.owner}>{owner}</span></div>
      </div>
      <div className={styles.controls}>{navigation}{actions}</div>
    </div>
  </header>;
}
