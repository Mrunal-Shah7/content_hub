"use client";

type Props = {
  productName: string;
  pricePoint: string;
  productCategory?: string | null;
  content: string;
};

export function ProductPreview({ productName, pricePoint, productCategory, content }: Props) {
  const isEcom = productCategory === "Physical Product" || productCategory === "Digital Download";
  const lines = content.split("\n").filter(Boolean);
  const intro = lines.slice(0, 2).join(" ");
  const bullets = lines.filter((l) => l.trim().startsWith("-") || l.trim().startsWith("*")).slice(0, 4);
  const trust = lines.filter((l) => /(guarantee|certified|trusted|used by|trial|refund|secure)/i.test(l)).slice(0, 3);
  return (
    <div className="mx-auto w-full max-w-[680px] rounded-xl border border-[var(--seo-border)] bg-white p-5 shadow-sm">
      {isEcom ? (
        <div className="mb-4 rounded-lg bg-slate-100 p-8 text-center text-sm text-[var(--seo-mute)]">Product Image</div>
      ) : null}
      <h3 className="text-2xl font-semibold text-[var(--seo-ink)]">{productName || "Product Name"}</h3>
      <p className="mt-1 text-lg font-bold text-emerald-700">{pricePoint || "$49/month"}</p>
      {isEcom ? <p className="mt-1 text-xs text-amber-700">★★★★★ · In Stock</p> : null}
      <p className="mt-3 text-sm text-[var(--seo-ink)]">{intro}</p>
      {bullets.length ? (
        <ul className="mt-4 space-y-1 text-sm text-[var(--seo-ink)]">
          {bullets.map((b, idx) => (
            <li key={idx}>✓ {b.replace(/^[-*]\s*/, "")}</li>
          ))}
        </ul>
      ) : null}
      {trust.length ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {trust.map((t, idx) => (
            <span key={idx} className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-[var(--seo-ink)]">
              {t}
            </span>
          ))}
        </div>
      ) : null}
      <button type="button" className="mt-6 rounded-lg bg-[var(--seo-accent)] px-4 py-2 text-sm font-semibold text-[var(--seo-void)]">
        {isEcom ? "Add to Cart" : "Get Started"}
      </button>
    </div>
  );
}
