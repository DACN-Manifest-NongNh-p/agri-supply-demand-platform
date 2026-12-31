import { useEffect, useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { useSite, type CatalogProduct } from "@/lib/site";
import { listProducts, saveProduct } from "./data/adminApi";
import { t } from "@/i18n";

const blank = (sortOrder: number, cropCategoryId: number): CatalogProduct => ({ name: "", nameVi: "", cropCategoryId, active: true, sortOrder });

function ProductForm({ initial, onSave, onCancel, busy }: { initial: CatalogProduct; onSave: (product: CatalogProduct) => void; onCancel: () => void; busy: boolean }) {
  const { cropCategories } = useSite();
  const [product, setProduct] = useState(initial);
  const set = <K extends keyof CatalogProduct>(key: K, value: CatalogProduct[K]) => setProduct((current) => ({ ...current, [key]: value }));
  return (
    <form
      className="ad-product-form"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSave({ ...product, name: product.name.trim(), nameVi: product.nameVi?.trim() || null });
      }}
    >
      <label className="ad-field">
        <span className="ad-label">{t("admin.products.nameEnglish")}</span>
        <input className="ad-input" value={product.name} required maxLength={80} placeholder={t("admin.products.eGJackfruit")} onChange={(event) => set("name", event.target.value)} />
      </label>
      <label className="ad-field">
        <span className="ad-label">{t("admin.products.vietnameseName")}</span>
        <input className="ad-input" value={product.nameVi ?? ""} maxLength={80} placeholder={t("admin.products.productNameExample")} onChange={(event) => set("nameVi", event.target.value)} />
      </label>
      <label className="ad-field">
        <span className="ad-label">{t("common.category")}</span>
        <select className="ad-input" value={product.cropCategoryId} onChange={(event) => set("cropCategoryId", Number(event.target.value))}>
          {cropCategories.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </select>
      </label>
      <label className="ad-field ad-field--narrow">
        <span className="ad-label">{t("admin.products.sortOrder")}</span>
        <input className="ad-input" type="number" min={0} value={product.sortOrder} onChange={(event) => set("sortOrder", Number(event.target.value) || 0)} />
      </label>
      <label className="ad-switch">
        <input type="checkbox" checked={product.active} onChange={(event) => set("active", event.target.checked)} />
        {t("common.available")}
      </label>
      <div className="ad-row-actions">
        <button type="button" className="ph-btn" onClick={onCancel} disabled={busy}>
          {t("common.cancel")}
        </button>
        <button type="submit" className="ph-btn ph-btn--primary" disabled={busy || !product.name.trim()}>
          {busy ? t("common.saving") : t("common.save")}
        </button>
      </div>
    </form>
  );
}

/** What producers can declare and buyers can ask for. Switching a product off hides it from new batches and demands. */
export default function ProductsPage() {
  const { source, cropCategories } = useSite();
  const [items, setItems] = useState<CatalogProduct[] | null>(null);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    listProducts()
      .then(setItems)
      .catch((cause) => setError(cause instanceof Error ? cause.message : t("admin.products.couldNotLoadProducts")));
  }, []);

  const save = async (product: CatalogProduct) => {
    setBusy(true);
    setError("");
    try {
      setItems(await saveProduct(product));
      setEditing(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t("admin.common.couldNotSave"));
    } finally {
      setBusy(false);
    }
  };

  const nextOrder = Math.max(0, ...(items ?? []).map((item) => item.sortOrder)) + 10;
  const active = (items ?? []).filter((item) => item.active).length;

  return (
    <main className="ph-main lg-page ad-page">
      <header className="lg-head lg-head--action">
        <div>
          <h1>{t("common.products")}</h1>
          <p>
            {t("admin.products.producersBuyersPickVietnameseNameAlso", { availability: items ? t("admin.products.availableOf", { active, items: items.length }) : "" })}
          </p>
        </div>
        {editing === null && (
          <button type="button" className="ph-btn ph-btn--primary" onClick={() => setEditing("new")} disabled={source !== "api" || !items}>
            <Plus size={16} /> {t("admin.products.addProduct")}
          </button>
        )}
      </header>

      {source !== "api" && <p className="ad-offline">{t("admin.products.apiNotReachableCatalogCannotChanged")}</p>}
      {error && <p className="ad-offline">{error}</p>}

      <section className="ph-card ad-panel">
        {editing === "new" && <ProductForm initial={blank(nextOrder, cropCategories[0]?.id ?? 1)} onSave={(product) => void save(product)} onCancel={() => setEditing(null)} busy={busy} />}
        {items === null ? (
          <p className="ad-muted">{t("common.loading")}</p>
        ) : (
          <ul className="ad-products">
            {items.map((item) =>
              editing === item.id ? (
                <li key={item.id}>
                  <ProductForm initial={item} onSave={(product) => void save(product)} onCancel={() => setEditing(null)} busy={busy} />
                </li>
              ) : (
                <li key={item.id} className={item.active ? "ad-product" : "ad-product is-off"}>
                  <span className="ad-product-name">
                    <strong>{item.name}</strong>
                    {item.nameVi && <span>{item.nameVi}</span>}
                  </span>
                  <span className="ad-muted">{cropCategories.find((category) => category.id === item.cropCategoryId)?.name}</span>
                  <span className="ad-muted" />
                  <span className={item.active ? "ad-state ad-state--live" : "ad-state ad-state--off"}>{item.active ? t("common.available") : t("admin.common.off")}</span>
                  <span className="ad-row-actions">
                    <button type="button" className="ph-btn" onClick={() => setEditing(item.id!)} disabled={busy || editing !== null}>
                      {t("common.edit")}
                    </button>
                    <button type="button" className="ph-btn" onClick={() => void save({ ...item, active: !item.active })} disabled={busy || editing !== null}>
                      {item.active ? t("admin.common.turnOff") : t("admin.common.turnOn")}
                    </button>
                  </span>
                </li>
              ),
            )}
          </ul>
        )}
      </section>
    </main>
  );
}
