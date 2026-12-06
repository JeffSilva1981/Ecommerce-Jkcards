import { useQuery } from "@tanstack/react-query";
import { SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getCategories } from "../../api/categoriesApi";
import { getProducts } from "../../api/productsApi";
import { Pagination } from "../../components/Pagination";
import { ProductCard } from "../../components/ProductCard";
import { sortHomeCategories } from "../../config/storeCategories";
import { useCartStore } from "../../stores/cartStore";
import type { ProductSummary } from "../../types/product";
import "./catalog.css";

const PAGE_SIZE = 8;

function readInteger(value: string | null, min: number) {
  if (value === null) return undefined;
  const number = Number(value);
  return Number.isSafeInteger(number) && number >= min ? number : undefined;
}

export function ProductsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; added: boolean } | null>(null);
  const name = searchParams.get("name")?.trim() ?? "";
  const categoryId = readInteger(searchParams.get("categoryId"), 1);
  const page = readInteger(searchParams.get("page"), 1) ?? 0;
  const inStock = searchParams.get("inStock") !== "false";
  const addItem = useCartStore((state) => state.addItem);

  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const categories = sortHomeCategories(categoriesQuery.data ?? []);
  const categoryName = categories.find(({ id }) => id === categoryId)?.name;

  const productQuery = useQuery({
    queryKey: ["store-products", name, categoryId, page, inStock],
    queryFn: () => getProducts({ name, categoryId, page, inStock, size: PAGE_SIZE }),
  });

  const products = productQuery.data?.content ?? [];
  const totalPages = productQuery.data?.totalPages ?? 0;
  const hasError = categoriesQuery.isError || productQuery.isError;
  const isLoading = productQuery.isLoading;

  function applyFilters(update: (params: URLSearchParams) => void) {
    const next = new URLSearchParams(searchParams);
    next.delete("page");
    update(next);
    setFeedback(null);
    setSearchParams(next);
  }

  function selectCategory(id?: number) {
    applyFilters((params) => {
      params.delete("categoryName");
      if (id === undefined) params.delete("categoryId");
      else params.set("categoryId", String(id));
    });
  }

  function changePage(nextPage: number) {
    if (nextPage < 0 || nextPage >= totalPages) return;
    applyFilters((params) => {
      if (nextPage > 0) params.set("page", String(nextPage));
    });
    document.getElementById("catalog-title")?.scrollIntoView({ block: "start" });
  }

  function addProduct(product: ProductSummary) {
    const added = addItem(product, 1);
    setFeedback({
      added,
      message: added
        ? `${product.name}: uma unidade adicionada ao carrinho.`
        : `Não foi possível adicionar ${product.name}. Confira o estoque e o limite por pedido.`,
    });
  }

  return (
    <div className="catalog-layout">
      <button className="catalog-filter-toggle" type="button" aria-expanded={filtersOpen} aria-controls="catalog-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
        <SlidersHorizontal size={19} aria-hidden="true" /> Filtros
      </button>

      <aside className={`catalog-filters ${filtersOpen ? "catalog-filters-open" : ""}`} id="catalog-filters" aria-label="Filtros do catálogo">
        <h2>Filtros</h2>
        <fieldset>
          <legend>Categorias</legend>
          <label>
            <input type="radio" name="catalog-category" checked={categoryId === undefined} onChange={() => selectCategory()} />
            Todas
          </label>
          {categories.map((category) => (
            <label key={category.id}>
              <input type="radio" name="catalog-category" checked={categoryId === category.id} onChange={() => selectCategory(category.id)} />
              {category.name}
            </label>
          ))}
        </fieldset>
        <label className="catalog-in-stock">
          <input type="checkbox" checked={inStock} onChange={(event) => {
            const checked = event.currentTarget.checked;
            applyFilters((params) => {
              if (checked) params.set("inStock", "true");
              else params.set("inStock", "false");
            });
          }} />
          Somente em estoque
        </label>
      </aside>

      <section aria-labelledby="catalog-title" className="catalog-results">
        <h1 id="catalog-title">Catálogo</h1>
        {(categoryName || name || inStock) && (
          <div className="catalog-applied" aria-label="Filtros selecionados">
            {categoryName && <button type="button" onClick={() => selectCategory()} aria-label={`Remover categoria ${categoryName}`}>{categoryName} <X size={16} /></button>}
            {name && <button type="button" onClick={() => applyFilters((params) => params.delete("name"))} aria-label={`Remover busca ${name}`}>Busca: {name} <X size={16} /></button>}
            {inStock && <button type="button" onClick={() => applyFilters((params) => params.set("inStock", "false"))}>Em estoque <X size={16} /></button>}
          </div>
        )}

        {feedback && (
          <div role="status" className="catalog-message">
            {feedback.message} {feedback.added && <Link className="font-bold underline" to="/carrinho">Ver carrinho</Link>}
          </div>
        )}

        {isLoading && <p role="status" className="catalog-message">Carregando produtos…</p>}
        {hasError && (
          <div role="alert" className="catalog-message">
            <p>Não foi possível carregar o catálogo.</p>
            <button type="button" className="home-button mt-3" onClick={() => {
              if (categoriesQuery.isError) void categoriesQuery.refetch();
              if (productQuery.isError) void productQuery.refetch();
            }}>Tentar novamente</button>
          </div>
        )}
        {!isLoading && !hasError && products.length === 0 && <p className="catalog-message">Nenhum produto encontrado para os filtros selecionados.</p>}

        {!hasError && products.length > 0 && (
          <>
            <div className="catalog-product-grid">
              {products.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onAdd={addProduct}
                />
              ))}
            </div>
            <div className="catalog-pagination">
              <Pagination page={page} totalPages={totalPages} onChange={changePage} />
            </div>
          </>
        )}
      </section>
    </div>
  );
}
