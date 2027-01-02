"use client";

import Link from "next/link";
import { Button } from "@vxture/design-ui";
import type { PriceAdvice } from "../../domains/catalog/lib/price-advice";
import { AssistantSection, type AssistantItem } from "./assistant";
import { useMessages } from "../lib/i18n/provider";

// The price book's contribution to the assistant - WHAT it says, not how a
// suggestion looks (assistant.tsx owns that since 2026-09-05). This file is
// now a mapping from advice to items, which is the whole point: adding
// intelligence to a page should be writing sentences and naming acts.
//
// 采纳 applies the number the analysis named. The rules never move a floor by
// themselves - the floor is a commercial decision (ADR-019) - so acceptance
// is a person's click on a number the analysis had to be able to justify.

export function PriceAdvicePanel({
  advice,
  scope,
  canPrice,
  currency,
  onApply,
}: {
  readonly advice: readonly PriceAdvice[];
  readonly scope: "all" | "selection";
  readonly canPrice: boolean;
  /** The workspace's default (incr/0044), for advice that names no currency. */
  readonly currency: string;
  readonly onApply: (input: {
    productId: string;
    currency: string;
    listPrice: number;
    floorPrice: number;
    minPrice: number | null;
  }) => Promise<{ ok: boolean; error?: string }>;
}) {
  const { CATALOG_TEXT, ASSISTANT_TEXT, CATALOG_ERROR } = useMessages();

  const text = (a: PriceAdvice) => {
    switch (a.kind) {
      case "unpriced":
        return CATALOG_TEXT.adviceUnpriced(a.productName);
      case "floor_overridden":
        return CATALOG_TEXT.adviceOverridden(a.productName, a.signatures ?? 0);
      case "floor_outlier":
        return CATALOG_TEXT.adviceOutlier(
          a.productName,
          Math.round(((a.floorPrice ?? 0) / (a.listPrice || 1)) * 100),
          a.ratioPct ?? 0,
        );
      case "floor_equals_list":
        return CATALOG_TEXT.adviceEqual(a.productName);
    }
  };

  const items: AssistantItem[] = advice.map((a) => {
    const suggests =
      canPrice && a.kind === "floor_outlier" && a.suggestedFloor !== undefined && a.listPrice !== undefined;
    // ADOPTING WRITES A NEW ENTRY, and a new entry must carry a 保底价
    // (incr/0099). It keeps the one in force; an entry from before 0099 has
    // none, and inventing one here would be a commercial decision nobody
    // made - so the one-click path steps aside and says where to set it.
    const applicable = suggests && a.minPrice !== null && a.minPrice !== undefined;
    return {
      id: a.id,
      text: text(a),
      evidence: applicable
        ? CATALOG_TEXT.adviceApplyFloor((a.suggestedFloor ?? 0).toLocaleString())
        : suggests
          ? CATALOG_TEXT.adviceNeedsMinPrice
          : a.kind === "unpriced"
            ? CATALOG_TEXT.adviceNoNumberWhy
            : undefined,
      tone: a.kind === "unpriced" || a.kind === "floor_overridden" ? "warn" : "info",
      act: applicable
        ? {
            label: ASSISTANT_TEXT.accept,
            done: CATALOG_TEXT.adviceApplied,
            errors: CATALOG_ERROR,
            run: () =>
              onApply({
                productId: a.productId,
                currency: a.currency ?? currency,
                listPrice: a.listPrice!,
                floorPrice: a.suggestedFloor!,
                minPrice: a.minPrice ?? null,
              }),
          }
        : undefined,
      more: [
        { id: "catalogue", label: CATALOG_TEXT.adviceOpenCatalogue, href: "/catalog" },
        { id: "history", label: CATALOG_TEXT.adviceOpenHistory, href: `/catalog?priceHistory=${encodeURIComponent(a.productId)}` },
      ],
    };
  });

  return (
    <AssistantSection
      section={{
        id: "price-advice",
        title: CATALOG_TEXT.adviceTitle,
        scope: scope === "selection" ? CATALOG_TEXT.adviceScopeSelection : CATALOG_TEXT.adviceScopeAll,
        items,
        empty: CATALOG_TEXT.adviceClear,
        // ALWAYS AVAILABLE, and always about the whole book. It was briefly a
        // `footer?` prop the only caller never passed, which deleted the one
        // way back from a narrowed selection to everything in force (review,
        // 2026-09-05). It belongs to the panel, not to whoever mounts it.
        footer: (
          <Button render={<Link href="/catalog?analyze=all" />} nativeButton={false} size="md" variant="secondary">
            {CATALOG_TEXT.adviceRunAll}
          </Button>
        ),
      }}
    />
  );
}
