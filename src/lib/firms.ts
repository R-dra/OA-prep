import data from "../../content/firms.json";

export interface Firm {
  slug: string;
  name: string;
  /** The firm's web domain, used to show its site icon. */
  domain: string;
  /** Drill slugs, most important first. */
  drills: string[];
  note?: string;
}

export const FIRMS: Firm[] = data.firms;

/** The firm's site icon, fetched by the visitor's browser from Google's favicon service. */
export function firmLogoUrl(firm: Firm, size = 64): string {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(firm.domain)}&sz=${size}`;
}
