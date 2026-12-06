import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import { getCategories } from "../../api/categoriesApi";
import { getProducts } from "../../api/productsApi";
import approvedComposition from "../../assets/home/approved-composition.png";
import { categoryLink, sortHomeCategories } from "../../config/storeCategories";
import { ProductCard } from "../../components/ProductCard";
import { useCartStore } from "../../stores/cartStore";
import type { ProductSummary } from "../../types/product";
import { useState } from "react";
import "./home.css";


export function HomePage() {
  const addItem = useCartStore((state) => state.addItem);
  const [cartMessage, setCartMessage] = useState("");
  const categoriesQuery = useQuery({
    queryKey: ["categories"],
    queryFn: getCategories,
  });
  const categories = sortHomeCategories(categoriesQuery.data ?? []);
  const sealed =
    categories.find(({ name }) => name === "Selados Pokémon") ??
    categories.find(({ name }) => name === "Boosters");

  const productsQuery = useQuery({
    queryKey: ["home-sealed-products", sealed?.id],
    queryFn: () => getProducts({ categoryId: sealed?.id, size: 4, inStock: true }),
    enabled: sealed !== undefined,
  });

  const products = productsQuery.data?.content ?? [];

  function addProduct(product: ProductSummary) {
    const added = addItem(product, 1);
    setCartMessage(added ? "Produto adicionado ao carrinho." : "Não foi possível adicionar o produto.");
  }

  return (
    <div className="home-grid">
      <nav className="home-categories" aria-label="Categorias da loja">
        <h2>Categorias</h2>
        {categories.map((category) => (
          <Link key={category.id} to={categoryLink(category)}>
            {category.name}<ChevronRight size={17} aria-hidden="true" />
          </Link>
        ))}
        <Link className="home-catalog-link" to="/produtos">
          Ver catálogo completo <ArrowRight size={17} aria-hidden="true" />
        </Link>
      </nav>

      <section className="home-banner" aria-labelledby="home-title">
        <div className="home-banner-copy">
          <h1 id="home-title">Pokémon TCG<br />e colecionáveis</h1>
          <p>Boosters, boxes e coleções lacradas.</p>
          <Link className="home-button" to="/produtos">Ver catálogo</Link>
        </div>
        <div className="home-banner-art home-banner-art--sealed">
          <img src={approvedComposition} alt="Produtos lacrados Pokémon TCG da coleção de 30 anos" fetchPriority="high" />
        </div>
      </section>

      <section className="home-products" aria-labelledby="home-products-title">
        <div className="home-products-heading">
          <h2 id="home-products-title">Novidades</h2>
          <Link to="/produtos">Ver todos os produtos <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
        {productsQuery.isLoading && <p role="status">Carregando produtos…</p>}
        {(categoriesQuery.isError || productsQuery.isError) && <p>Não foi possível carregar as novidades.</p>}
        {!productsQuery.isLoading && !categoriesQuery.isLoading && !productsQuery.isError && !categoriesQuery.isError && products.length === 0 && <p>Nenhum produto selado disponível no momento.</p>}
        <p role="status" className={cartMessage ? "mb-3 text-sm font-semibold" : "sr-only"}>{cartMessage}</p>
        <div className="home-product-grid">
          {products.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onAdd={addProduct}
            />
          ))}
        </div>
      </section>
    </div>
  );
}
