import type { BusinessContext } from "@/types";

function clean(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function cleanList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((x) => String(x).trim()).filter(Boolean);
}

function hasServiceContent(service: Record<string, unknown>): boolean {
  return Boolean(
    clean(service.name) ||
      clean(service.description) ||
      clean(service.priceRange) ||
      clean(service.targetAudience) ||
      cleanList(service.keyBenefits).length,
  );
}

export function formatBusinessContext(ctx: BusinessContext | null | undefined): string {
  if (!ctx || typeof ctx !== "object") return "";

  const parts: string[] = [];

  if (clean(ctx.companyOverview)) {
    parts.push(`COMPANY OVERVIEW:\n${clean(ctx.companyOverview)}`);
  }

  const services = Array.isArray(ctx.services) ? ctx.services : [];
  const serviceLines = services
    .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === "object"))
    .filter(hasServiceContent)
    .map((service) => {
      let line = `- ${clean(service.name) || "Service"}`;
      if (clean(service.description)) line += `: ${clean(service.description)}`;
      const benefits = cleanList(service.keyBenefits);
      if (benefits.length) line += `\n  Benefits: ${benefits.join(", ")}`;
      if (clean(service.priceRange)) line += `\n  Price: ${clean(service.priceRange)}`;
      if (clean(service.targetAudience)) line += `\n  For: ${clean(service.targetAudience)}`;
      return line;
    });
  if (serviceLines.length) {
    parts.push(`SERVICES/PRODUCTS:\n${serviceLines.join("\n")}`);
  }

  const usps = cleanList(ctx.uniqueSellingPoints);
  if (usps.length) {
    parts.push(`UNIQUE SELLING POINTS:\n${usps.map((u) => `- ${u}`).join("\n")}`);
  }

  const stats = cleanList(ctx.companyStats);
  if (stats.length) {
    parts.push(`KEY STATS:\n${stats.map((s) => `- ${s}`).join("\n")}`);
  }

  const testimonials = cleanList(ctx.clientTestimonials);
  if (testimonials.length) {
    parts.push(`CLIENT TESTIMONIALS:\n${testimonials.map((t) => `"${t}"`).join("\n")}`);
  }

  const markets = cleanList(ctx.targetMarkets);
  if (markets.length) {
    parts.push(`TARGET MARKETS: ${markets.join(", ")}`);
  }

  const team = cleanList(ctx.teamHighlights);
  if (team.length) {
    parts.push(`TEAM: ${team.join(", ")}`);
  }

  if (clean(ctx.processOverview)) {
    parts.push(`HOW WE WORK:\n${clean(ctx.processOverview)}`);
  }

  if (clean(ctx.pricingInfo)) {
    parts.push(`PRICING:\n${clean(ctx.pricingInfo)}`);
  }

  if (clean(ctx.additionalContext)) {
    parts.push(`ADDITIONAL CONTEXT:\n${clean(ctx.additionalContext)}`);
  }

  return parts.join("\n\n");
}
