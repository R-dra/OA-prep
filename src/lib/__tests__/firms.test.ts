import { describe, expect, it } from "vitest";
import { FIRMS, firmLogoUrl } from "@/lib/firms";
import { getDrill } from "@/lib/drills/registry";

describe("firms", () => {
  it("has unique slugs and names", () => {
    expect(new Set(FIRMS.map((f) => f.slug)).size).toBe(FIRMS.length);
    expect(new Set(FIRMS.map((f) => f.name)).size).toBe(FIRMS.length);
  });

  it("only lists drills that exist, each once", () => {
    for (const f of FIRMS) {
      expect(f.drills.length, f.slug).toBeGreaterThan(0);
      expect(new Set(f.drills).size, f.slug).toBe(f.drills.length);
      for (const d of f.drills) expect(getDrill(d), `${f.slug} → ${d}`).toBeDefined();
    }
  });

  it("uses bare domains for logos", () => {
    for (const f of FIRMS) expect(f.domain, f.slug).toMatch(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/);
    expect(firmLogoUrl(FIRMS[0])).toContain("domain=optiver.com");
  });
});
