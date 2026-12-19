// Supply lots on offer (SRD02-F09): only published lots before their deadline, with a verified area and supplier.
// Filters combine and live in the address, so a search can be shared or come back to.
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ImageOff, ListPlus, Megaphone, ShieldCheck } from "lucide-react";
import { LoadFailed, Loading } from "@/components/verification/VerificationKit";
import { marketApi, useCatalog, useProtectedImage } from "@/lib/supply/api";
import { cropName, dayRange, DELIVERY_LABEL, options, price, qty } from "@/lib/supply/labels";
import type { MarketFilter, MarketLotCard } from "@/lib/supply/types";
import { useSite } from "@/lib/site";
import { useResource } from "@/lib/verification/api";
import { Field, PageHead, Pill } from "./ui/parts";

const NUMBER_KEYS = ["productId", "varietyId", "minQuantityKg", "priceMin", "priceMax", "page"] as const;

function readFilter(params: URLSearchParams): MarketFilter {
  const filter: Record<string, unknown> = {};
  params.forEach((value, key) => {
    if (!value) return;
    if ((NUMBER_KEYS as readonly string[]).includes(key)) filter[key] = Number(value);
    else if (key === "pucVerified") filter[key] = value === "true";
    else filter[key] = value;
  });
  return { size: 12, ...filter } as MarketFilter;
}

export default function SupplyMarketPage() {
  const [params, setParams] = useSearchParams();
  const filter = useMemo(() => readFilter(params), [params]);
  const page = useResource(() => marketApi.search(filter), [params.toString()]);
  const set = (key: string, value: string | number | boolean | undefined | null) => {
    const next = new URLSearchParams(params);
    if (value === undefined || value === null || value === "" || value === false) next.delete(key);
    else next.set(key, String(value));
    if (key !== "page") next.delete("page");
    if (key === "productId") next.delete("varietyId");
    setParams(next, { replace: true });
  };
  const active = Array.from(params.keys()).filter((key) => key !== "page" && key !== "sort").length;
  const data = page.data;
  const pages = data ? Math.max(1, Math.ceil(data.total / data.size)) : 1;

  return (
    <main className="ph-main bf-page">
      <PageHead
        eyebrow="Market · Supply lots"
        title="Supply on offer"
        summary="Lots published by verified suppliers on verified production areas, before their supply deadline."
        help="Every lot here traces back to a production plan and a verified production area. Quality and standards are declared by the supplier with evidence; Farmora does not certify them. To buy, place a buy order or post a demand."
        actions={
          <>
            <Link to="/buyer/orders/new" className="ph-btn ph-btn--primary">
              <ListPlus size={16} /> Place a buy order
            </Link>
            <Link to="/buyer/demands/new" className="ph-btn">
              <Megaphone size={16} /> Post a demand
            </Link>
          </>
        }
      />

      <div className="sm-market">
        <Filters key={active === 0 ? "empty" : "set"} filter={filter} set={set} clear={() => setParams({}, { replace: true })} active={active} />

        <section>
          <div className="sm-results-head">
            <span>{data ? `${data.total} lot${data.total === 1 ? "" : "s"} on offer` : "Searching…"}</span>
            <label>
              Sort{" "}
              <select value={filter.sort ?? "newest"} onChange={(event) => set("sort", event.target.value === "newest" ? null : event.target.value)}>
                <option value="newest">Newest</option>
                <option value="ready">Ready soonest</option>
                <option value="price">Lowest price</option>
                <option value="quantity">Largest quantity</option>
              </select>
            </label>
          </div>
          {page.loading && !data ? (
            <Loading label="Searching the market…" />
          ) : page.error ? (
            <LoadFailed problem={page.error} onRetry={() => void page.reload()} />
          ) : data && data.items.length === 0 ? (
            <div className="ph-card ph-empty">
              <p>No lot matches{active ? " these filters" : " yet"}.</p>
              {active > 0 && (
                <button type="button" className="ph-btn" onClick={() => setParams({}, { replace: true })}>
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="sm-grid">
                {data?.items.map((lot) => <LotCard key={lot.lotCode} lot={lot} />)}
              </div>
              {pages > 1 && (
                <div className="sm-pager">
                  <button type="button" className="ph-btn" disabled={(filter.page ?? 0) === 0} onClick={() => set("page", (filter.page ?? 0) - 1)}>
                    Previous
                  </button>
                  <span>
                    Page {(filter.page ?? 0) + 1} of {pages}
                  </span>
                  <button type="button" className="ph-btn" disabled={(filter.page ?? 0) + 1 >= pages} onClick={() => set("page", (filter.page ?? 0) + 1)}>
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </main>
  );
}

function Filters({ filter, set, clear, active }: { filter: MarketFilter; set: (key: string, value: string | number | boolean | undefined | null) => void; clear: () => void; active: number }) {
  const site = useSite();
  const catalog = useCatalog();
  const products = site.products.filter((product) => product.active && product.id !== undefined);
  const product = products.find((item) => item.id === filter.productId);
  const varieties = product ? catalog.varieties.filter((item) => item.crop === product.name) : [];
  return (
    <aside className="ph-card bf-section sm-filters" aria-label="Filters">
      <div className="sm-section-title">
        <h2>Filter</h2>
        {active > 0 && (
          <button type="button" className="ph-link" onClick={clear}>
            Clear ({active})
          </button>
        )}
      </div>
      <Field label="Produce">
        <select value={filter.productId ?? ""} onChange={(event) => set("productId", event.target.value)}>
          <option value="">Any</option>
          {products.map((item) => (
            <option key={item.id} value={item.id}>
              {cropName(item.name, item.nameVi)}
            </option>
          ))}
        </select>
      </Field>
      {varieties.length > 0 && (
        <Field label="Variety">
          <select value={filter.varietyId ?? ""} onChange={(event) => set("varietyId", event.target.value)}>
            <option value="">Any</option>
            {varieties.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </Field>
      )}
      <Field label="Delivery zone">
        <select value={filter.zone ?? ""} onChange={(event) => set("zone", event.target.value)}>
          <option value="">Anywhere</option>
          {catalog.zones.map((zone) => (
            <option key={zone.code} value={zone.code}>
              {zone.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Province of origin">
        <input defaultValue={filter.province ?? ""} placeholder="e.g. Đồng Tháp" onBlur={(event) => set("province", event.target.value.trim())} onKeyDown={(event) => event.key === "Enter" && set("province", event.currentTarget.value.trim())} />
      </Field>
      <Field label="At least (kg available)">
        <input type="number" min={0} defaultValue={filter.minQuantityKg ?? ""} onBlur={(event) => set("minQuantityKg", event.target.value)} />
      </Field>
      <Field label="Ready between">
        <input type="date" value={filter.availableFrom ?? ""} onChange={(event) => set("availableFrom", event.target.value)} />
        <input type="date" value={filter.availableTo ?? ""} onChange={(event) => set("availableTo", event.target.value)} style={{ marginTop: 6 }} />
      </Field>
      <Field label="Asking price (₫/kg)">
        <div className="sm-actions">
          <input type="number" min={0} placeholder="From" defaultValue={filter.priceMin ?? ""} onBlur={(event) => set("priceMin", event.target.value)} style={{ width: 100 }} />
          <input type="number" min={0} placeholder="To" defaultValue={filter.priceMax ?? ""} onBlur={(event) => set("priceMax", event.target.value)} style={{ width: 100 }} />
        </div>
      </Field>
      <Field label="Standard">
        <select value={filter.standard ?? ""} onChange={(event) => set("standard", event.target.value)}>
          <option value="">Any</option>
          {catalog.standards.map((standard) => (
            <option key={standard.code} value={standard.code}>
              {standard.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Delivery">
        <select value={filter.deliveryMethod ?? ""} onChange={(event) => set("deliveryMethod", event.target.value)}>
          <option value="">Any</option>
          {options(DELIVERY_LABEL).map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </select>
      </Field>
      <label className="bf-checks">
        <input type="checkbox" checked={!!filter.pucVerified} onChange={(event) => set("pucVerified", event.target.checked)} /> Verified growing-area code (PUC)
      </label>
    </aside>
  );
}

function LotCard({ lot }: { lot: MarketLotCard }) {
  const image = useProtectedImage(lot.imageEvidenceId ? marketApi.evidencePath(lot.lotCode, lot.imageEvidenceId) : null);
  return (
    <Link to={`/buyer/market/${encodeURIComponent(lot.lotCode)}`} className="sm-lot-card">
      <div className="sm-lot-image">{image ? <img src={image} alt={`${lot.productName} ${lot.varietyName}`} /> : <ImageOff size={28} aria-hidden="true" />}</div>
      <div className="sm-lot-body">
        <div className="sm-pills">
          {lot.pucVerified && (
            <Pill tone="good">
              <ShieldCheck size={12} /> PUC
            </Pill>
          )}
          {lot.standards.map((name) => (
            <Pill key={name} tone="neutral">
              {name}
            </Pill>
          ))}
        </div>
        <h3>
          {cropName(lot.productName, lot.productNameVi)} · {lot.varietyName}
        </h3>
        <p>
          {[lot.province, lot.zoneName].filter(Boolean).join(" · ")}
          {lot.supplierName ? ` · ${lot.supplierName}` : ""}
        </p>
        <div className="sm-lot-figures">
          <strong>{qty(lot.availableQuantity, lot.quantityUnit)}</strong>
          <span>{price(lot.askingPrice, lot.priceUnit)}</span>
        </div>
        <p>Ready {dayRange(lot.availableFrom, lot.availableUntil)}</p>
        {lot.deliveryMethod && <p>{DELIVERY_LABEL[lot.deliveryMethod]}</p>}
      </div>
    </Link>
  );
}
