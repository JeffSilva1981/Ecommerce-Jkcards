import type { Category } from "../types/category";

const categoriesByDisplayOrder = ["Acessórios", "Cartas", "Selados Pokémon", "Jogos"];

export function sortHomeCategories(categories: Category[]) {
  const priorities = new Map(categoriesByDisplayOrder.map((name, index) => [name, index]));
  const fallback = categoriesByDisplayOrder.length;

  return [...categories].sort((left, right) =>
    (priorities.get(left.name) ?? fallback) - (priorities.get(right.name) ?? fallback) ||
    left.name.localeCompare(right.name, "pt-BR"),
  );
}

export function categoryLink(category: Category) {
  const params = new URLSearchParams({ categoryId: String(category.id), categoryName: category.name });
  return `/produtos?${params}`;
}
