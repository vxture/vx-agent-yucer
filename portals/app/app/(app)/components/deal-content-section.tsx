import type { ComponentProps, ReactNode } from "react";
import { Card, CardContent } from "@vxture/design-ui";
import { Section } from "./help-section";

/** Keep the DS section heading independent from its single content surface. */
export function DealContentCard({ children, className = "" }: { readonly children: ReactNode; readonly className?: string }) {
  return <Card className={`min-w-0 ${className}`} data-deal-content-card>
    <CardContent className="flex min-w-0 flex-col gap-md">{children}</CardContent>
  </Card>;
}

export function DealContentSection({ children, ...props }: ComponentProps<typeof Section>) {
  return <Section {...props}><DealContentCard>{children}</DealContentCard></Section>;
}
