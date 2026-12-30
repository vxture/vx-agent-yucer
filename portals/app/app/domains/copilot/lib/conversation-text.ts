/** Legacy replies may contain diagnostic vocabulary. This presentation-only
 * projection changes neither stored messages nor link destinations. */
export function conversationText(text: string, terms: Record<string, string>, issue: string): string {
  return text.replace(/\{[^{}]*"(?:stage|code)"\s*:[^{}]*\bCOPILOT_[A-Z_]+\b[^{}]*\}/g, issue)
    .replace(/\b(?:prepare_business_form|business_form_contract|query_business|prepare_customer_registration|request_business_execution|source_unavailable|targetId|action\s*=\s*edit|prospect|COPILOT_[A-Z_]+)\b/g,
      token => terms[token.replace(/\s+/g, "")] ?? issue);
}
