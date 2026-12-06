import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, expect, it, vi } from "vitest";
import { createOrder } from "../../api/ordersApi";
import { getProductById } from "../../api/productsApi";
import { useCartStore } from "../../stores/cartStore";
import { useShippingStore } from "../../stores/shippingStore";
import type { Product } from "../../types/product";
import { CartCheckout } from "./CheckoutPage";

vi.mock("../../api/ordersApi", () => ({ createOrder: vi.fn() }));
vi.mock("../../api/productsApi", () => ({ getProductById: vi.fn() }));
vi.mock("../../stores/authStore", () => ({
  useAuthStore: (selector: (state: {
    user: { name: string; phone: string };
    isAuthenticated: () => boolean;
  }) => unknown) => selector({
    user: { name: "Cliente Teste", phone: "15999999999" },
    isAuthenticated: () => true,
  }),
}));

const product: Product = {
  id: 10, name: "Booster", description: "Produto de teste", price: 40,
  stockQuantity: 5, available: true, maxQuantityPerOrder: null, categories: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  useCartStore.getState().clear();
  useCartStore.getState().addItem(product);
  useShippingStore.getState().clearShipping();
  useShippingStore.getState().selectDeliveryMethod("PICKUP");
  vi.mocked(getProductById).mockResolvedValue(product);
  vi.mocked(createOrder).mockRejectedValue(new Error("Resposta simulada"));
});

function showCheckout() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<QueryClientProvider client={queryClient}><MemoryRouter><CartCheckout ready /></MemoryRouter></QueryClientProvider>);
}

async function readyButton() {
  const button = await screen.findByRole("button", { name: "Confirmar e efetuar pagamento" });
  await waitFor(() => expect(button).toBeEnabled());
  return button;
}

it("submits a pickup order without requesting a delivery address", async () => {
  showCheckout();
  expect(screen.queryByLabelText("Rua")).not.toBeInTheDocument();
  await userEvent.click(await readyButton());

  await waitFor(() => expect(createOrder).toHaveBeenCalledWith({
    items: [{ productId: 10, quantity: 1 }],
    shipping: { method: "PICKUP" },
  }));
});

it("requires a delivery address and submits it together with the selected rate", async () => {
  useShippingStore.getState().selectShipping({
    serviceId: 12, serviceName: "Padrão", carrier: "Transportadora",
    price: 19, deliveryDays: 4,
  }, "18000000", "10:1");
  showCheckout();
  await userEvent.click(await readyButton());
  expect(createOrder).not.toHaveBeenCalled();

  await userEvent.type(screen.getByLabelText(/^Rua/), "Rua de teste");
  await userEvent.type(screen.getByLabelText(/^Número/), "100");
  await userEvent.type(screen.getByLabelText(/^Bairro/), "Centro");
  await userEvent.type(screen.getByLabelText(/^Cidade/), "Sorocaba");
  await userEvent.type(screen.getByLabelText(/^Estado/), "SP");
  await userEvent.click(await readyButton());

  await waitFor(() => expect(createOrder).toHaveBeenCalledWith(expect.objectContaining({
    shipping: { method: "SHIPPING", serviceId: 12 },
    shippingAddress: expect.objectContaining({ postalCode: "18000000", street: "Rua de teste", city: "Sorocaba" }),
  })));
});
