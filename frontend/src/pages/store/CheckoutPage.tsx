import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  CreditCard,
  MapPin,
  ShieldCheck,
} from "lucide-react";
import {
  type ChangeEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { createOrder } from "../../api/ordersApi";
import { getProductById } from "../../api/productsApi";
import { Input } from "../../components/Input";
import { useAuthStore } from "../../stores/authStore";
import {
  type CartItem,
  getCartItemMaxQuantity,
  useCartStore,
} from "../../stores/cartStore";
import { useShippingStore } from "../../stores/shippingStore";
import type { ShippingAddress } from "../../types/order";
import type { Product } from "../../types/product";

type AddressErrors = Partial<
  Record<keyof ShippingAddress, string>
>;

type ProductValidation = {
  products: Product[];
  issues: string[];
  priceChanged: boolean;
};

function normalizePostalCode(value: string) {
  return value.replace(/\D/g, "").slice(0, 8);
}

function formatPostalCode(value: string) {
  const normalized = normalizePostalCode(value);

  return normalized.length <= 5
    ? normalized
    : `${normalized.slice(0, 5)}-${normalized.slice(5)}`;
}

function createCartSignature(
  items: Array<{
    productId: number;
    quantity: number;
  }>,
) {
  return [...items]
    .sort((first, second) => first.productId - second.productId)
    .map((item) => `${item.productId}:${item.quantity}`)
    .join("|");
}

async function validateProducts(
  items: CartItem[],
): Promise<ProductValidation> {
  const products: Product[] = [];
  const issues: string[] = [];
  let priceChanged = false;

  if (items.length === 0) {
    return {
      products,
      issues: ["O carrinho está vazio."],
      priceChanged,
    };
  }

  const results = await Promise.allSettled(
    items.map((item) => getProductById(item.productId)),
  );

  results.forEach((result, index) => {
    const item = items[index];

    if (result.status === "rejected") {
      const unavailable =
        isAxiosError(result.reason) &&
        result.reason.response?.status === 404;

      issues.push(
        unavailable
          ? `${item.name}: produto indisponível. Remova-o do carrinho.`
          : `${item.name}: não foi possível verificar o produto. Tente novamente.`,
      );
      return;
    }

    const product = result.value;

    if (product.id !== item.productId) {
      issues.push(`${item.name}: não foi possível verificar o produto.`);
      return;
    }

    products.push(product);

    if (product.available !== true) {
      issues.push(`${item.name}: produto indisponível.`);
      return;
    }

    if (
      !Number.isSafeInteger(item.quantity) ||
      item.quantity <= 0
    ) {
      issues.push(`${item.name}: quantidade inválida.`);
      return;
    }

    if (!Number.isFinite(product.price) || product.price <= 0) {
      issues.push(`${item.name}: preço indisponível.`);
      return;
    }

    const maximum = getCartItemMaxQuantity(product);

    if (maximum <= 0) {
      issues.push(`${item.name}: produto sem disponibilidade para compra.`);
    } else if (item.quantity > maximum) {
      issues.push(
        `${item.name}: a quantidade máxima permitida agora é ${maximum}. Ajuste o carrinho.`,
      );
    }

    if (item.price !== product.price) {
      priceChanged = true;
    }
  });

  return { products, issues, priceChanged };
}

function getOrderErrorMessage(error: unknown) {
  if (error instanceof Error && !isAxiosError(error)) {
    return error.message;
  }

  return (
    "Não foi possível criar o pedido. Confira os dados e atualize " +
    "o carrinho antes de tentar novamente."
  );
}

export const CART_ORDER_MUTATION_KEY = ["cart-place-order"] as const;

export function CartCheckout({ ready }: { ready: boolean }) {
  const navigate = useNavigate();
  const submittingRef = useRef(false);

  const user = useAuthStore((state) => state.user);
  const isAuthenticated = useAuthStore(
    (state) => state.isAuthenticated(),
  );

  const {
    items,
    clear,
    syncProduct,
  } = useCartStore();

  const {
    deliveryMethod,
    selectedShipping,
    selectDeliveryMethod,
    clearShipping,
  } = useShippingStore();

  const isPickup = deliveryMethod === "PICKUP";

  const [address, setAddress] = useState<ShippingAddress>({
    recipientName: user?.name ?? "",
    recipientPhone: user?.phone ?? "",
    postalCode: selectedShipping
      ? formatPostalCode(selectedShipping.destinationPostalCode)
      : "",
    street: "",
    number: "",
    complement: "",
    neighborhood: "",
    city: "",
    state: "",
  });

  const [errors, setErrors] = useState<AddressErrors>({});

  const cartSignature = createCartSignature(items);

  const validSelectedShipping =
    deliveryMethod === "SHIPPING" &&
    selectedShipping?.cartSignature === cartSignature &&
    selectedShipping.destinationPostalCode ===
      normalizePostalCode(address.postalCode)
      ? selectedShipping
      : null;

  const quotedPostalCode = selectedShipping?.destinationPostalCode;
  useEffect(() => {
    if (quotedPostalCode) {
      setAddress((current) => ({
        ...current,
        postalCode: formatPostalCode(quotedPostalCode),
      }));
    }
  }, [quotedPostalCode]);

  const validationQuery = useQuery({
    queryKey: ["checkout-products", cartSignature],
    queryFn: () =>
      validateProducts(
        useCartStore.getState().items.map((item) => ({ ...item })),
      ),
    enabled: ready && isAuthenticated && items.length > 0,
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    retry: false,
  });

  useEffect(() => {
    const validation = validationQuery.data;

    if (!validation) {
      return;
    }

    validation.products.forEach(syncProduct);
  }, [validationQuery.data, syncProduct]);

  const validationIssues = validationQuery.data?.issues ?? [];
  const priceChanged = validationQuery.data?.priceChanged ?? false;

  const productsValid =
    validationQuery.isSuccess &&
    !validationQuery.isFetching &&
    validationIssues.length === 0 &&
    !priceChanged;

  const mutation = useMutation({
    mutationKey: CART_ORDER_MUTATION_KEY,
    mutationFn: async () => {
      const snapshot = useCartStore
        .getState()
        .items.map((item) => ({ ...item }));

      const snapshotSignature = createCartSignature(snapshot);
      const shippingSnapshot = useShippingStore.getState();
      const method = shippingSnapshot.deliveryMethod;
      const shipping = shippingSnapshot.selectedShipping;

      const validation = await validateProducts(snapshot);
      validation.products.forEach(syncProduct);

      if (validation.issues.length > 0) {
        throw new Error(validation.issues.join(" "));
      }

      if (validation.priceChanged) {
        clearShipping();
        throw new Error(
          "O preço de um ou mais produtos mudou. Volte ao carrinho para revisar os valores e a entrega.",
        );
      }

      const latestShipping = useShippingStore.getState();

      if (
        createCartSignature(useCartStore.getState().items) !==
          snapshotSignature ||
        latestShipping.deliveryMethod !== method ||
        latestShipping.selectedShipping !== shipping
      ) {
        throw new Error(
          "O carrinho ou a entrega mudou durante a verificação. Revise os dados antes de continuar.",
        );
      }

      const orderItems = snapshot.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      }));

      if (method === "PICKUP") {
        return createOrder({
          items: orderItems,
          shipping: { method: "PICKUP" },
        });
      }

      if (
        !shipping ||
        shipping.cartSignature !== snapshotSignature ||
        shipping.destinationPostalCode !==
          normalizePostalCode(address.postalCode)
      ) {
        throw new Error(
          "Volte ao carrinho e selecione uma opção de frete válida.",
        );
      }

      return createOrder({
        items: orderItems,
        shippingAddress: {
          ...address,
          recipientName: address.recipientName.trim(),
          recipientPhone: address.recipientPhone.trim(),
          postalCode: normalizePostalCode(address.postalCode),
          street: address.street.trim(),
          number: address.number.trim(),
          neighborhood: address.neighborhood.trim(),
          city: address.city.trim(),
          state: address.state.trim().toUpperCase(),
          complement: address.complement?.trim() || undefined,
        },
        shipping: {
          method: "SHIPPING",
          serviceId: shipping.serviceId,
        },
      });
    },

    onSuccess: (order) => {
      clear();
      clearShipping();
      selectDeliveryMethod("SHIPPING");

      if (order.payment?.checkoutUrl) {
        window.location.assign(order.payment.checkoutUrl);
        return;
      }

      navigate(`/pedidos/${order.id}`);
    },

    onSettled: () => {
      submittingRef.current = false;
    },
  });

  function handleChange(
    event: ChangeEvent<HTMLInputElement>,
  ) {
    const { name, value } = event.target;
    let nextValue = value;

    if (name === "recipientPhone") {
      nextValue = value
        .replace(/[^0-9()+\-\s]/g, "")
        .slice(0, 20);
    }

    if (name === "state") {
      nextValue = value
        .replace(/[^a-zA-Z]/g, "")
        .slice(0, 2)
        .toUpperCase();
    }

    setAddress((current) => ({
      ...current,
      [name]: nextValue,
    }));

    setErrors((current) => ({
      ...current,
      [name]: undefined,
    }));
  }

  function validateAddress() {
    const nextErrors: AddressErrors = {};
    const phoneDigits =
      address.recipientPhone.replace(/\D/g, "");

    if (address.recipientName.trim().length < 3) {
      nextErrors.recipientName =
        "Informe o nome completo do destinatário.";
    }

    if (phoneDigits.length < 10 || phoneDigits.length > 11) {
      nextErrors.recipientPhone =
        "Informe um telefone válido com DDD.";
    }

    if (normalizePostalCode(address.postalCode).length !== 8) {
      nextErrors.postalCode = "Informe um CEP válido.";
    }

    if (address.street.trim().length < 3) {
      nextErrors.street = "Informe o nome da rua.";
    }

    if (!address.number.trim()) {
      nextErrors.number = "Informe o número do endereço.";
    }

    if (address.neighborhood.trim().length < 2) {
      nextErrors.neighborhood = "Informe o bairro.";
    }

    if (address.city.trim().length < 2) {
      nextErrors.city = "Informe a cidade.";
    }

    if (!/^[A-Za-z]{2}$/.test(address.state.trim())) {
      nextErrors.state = "Informe a sigla do estado.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  function handleConfirmOrder() {
    if (
      !ready ||
      !isAuthenticated ||
      submittingRef.current ||
      mutation.isPending ||
      !productsValid ||
      (!isPickup && !validSelectedShipping)
    ) {
      return;
    }

    if (!isPickup && !validateAddress()) {
      return;
    }

    submittingRef.current = true;
    mutation.mutate();
  }

  if (!ready || !isAuthenticated || items.length === 0) {
    return null;
  }

  const canConfirm =
    productsValid &&
    !mutation.isPending &&
    (isPickup || validSelectedShipping !== null);

  return (
    <div className="mt-5">
        <div className="mt-6 space-y-3" aria-live="polite">
          {validationQuery.isFetching ? (
            <p className="rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-800">
              Verificando disponibilidade, estoque e limites dos produtos...
            </p>
          ) : null}

          {validationQuery.isError ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p>Não foi possível verificar os produtos.</p>
              <button
                type="button"
                disabled={mutation.isPending}
                onClick={() => void validationQuery.refetch()}
                className="mt-3 font-bold underline"
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          {validationIssues.length > 0 ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              <p className="font-bold">Revise os produtos:</p>
              <ul className="mt-2 list-disc space-y-1 pl-5">
                {validationIssues.map((issue, index) => (
                  <li key={`${index}-${issue}`}>{issue}</li>
                ))}
              </ul>
              <Link
                to="#forma-de-entrega"
                className="mt-3 inline-block font-bold underline"
              >
                Voltar ao carrinho
              </Link>
            </div>
          ) : null}

          {priceChanged ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p>
                Os preços foram atualizados. Volte ao carrinho para
                revisar os valores e a entrega antes de continuar.
              </p>
              <Link
                to="#forma-de-entrega"
                className="mt-3 inline-block font-bold underline"
              >
                Revisar entrega
              </Link>
            </div>
          ) : null}

          {!isPickup && !validSelectedShipping ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              <p>Selecione um frete válido antes de finalizar.</p>
              <Link
                to="#forma-de-entrega"
                className="mt-3 inline-block font-bold underline"
              >
                Revisar frete
              </Link>
            </div>
          ) : null}
        </div>

      {!isPickup && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start gap-3">
                  <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-sky-100 text-sky-700">
                    <MapPin size={21} />
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-[#00102D]">
                      Endereço de entrega
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      O pedido será enviado para este endereço.
                    </p>
                  </div>
                </div>

                <fieldset
                  disabled={mutation.isPending}
                  className="mt-4 grid gap-3"
                >
                  <div className="sm:col-span-2">
                    <Input
                      variant="light"
                      label="Nome do destinatário"
                      name="recipientName"
                      value={address.recipientName}
                      onChange={handleChange}
                      autoComplete="name"
                      error={errors.recipientName}
                    />
                  </div>

                  <Input
                    variant="light"
                    label="Telefone"
                    name="recipientPhone"
                    value={address.recipientPhone}
                    onChange={handleChange}
                    inputMode="tel"
                    autoComplete="tel"
                    placeholder="(15) 99999-9999"
                    error={errors.recipientPhone}
                  />

                  <Input
                    variant="light"
                    label="CEP"
                    id="checkout-postal-code"
                    name="postalCode"
                    value={address.postalCode}
                    readOnly
                    autoComplete="postal-code"
                    className="cursor-not-allowed bg-slate-100 text-slate-500"
                    error={errors.postalCode}
                  />

                  <div className="sm:col-span-2">
                    <Input
                      variant="light"
                      label="Rua"
                      name="street"
                      value={address.street}
                      onChange={handleChange}
                      autoComplete="address-line1"
                      error={errors.street}
                    />
                  </div>

                  <Input
                    variant="light"
                    label="Número"
                    name="number"
                    value={address.number}
                    onChange={handleChange}
                    error={errors.number}
                  />

                  <Input
                    variant="light"
                    label="Complemento"
                    name="complement"
                    value={address.complement ?? ""}
                    onChange={handleChange}
                    autoComplete="address-line2"
                    placeholder="Apartamento, bloco ou referência"
                    error={errors.complement}
                  />

                  <Input
                    variant="light"
                    label="Bairro"
                    name="neighborhood"
                    value={address.neighborhood}
                    onChange={handleChange}
                    error={errors.neighborhood}
                  />

                  <Input
                    variant="light"
                    label="Cidade"
                    name="city"
                    value={address.city}
                    onChange={handleChange}
                    autoComplete="address-level2"
                    error={errors.city}
                  />

                  <Input
                    variant="light"
                    label="Estado"
                    name="state"
                    value={address.state}
                    onChange={handleChange}
                    autoComplete="address-level1"
                    placeholder="SP"
                    maxLength={2}
                    error={errors.state}
                  />
                </fieldset>
              </div>
      )}
            <div className="mt-5 space-y-3 border-t border-slate-200 pt-5">
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
                <ShieldCheck size={19} className="text-sky-600" />
                Ambiente seguro
              </div>
              <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
                <CreditCard size={19} className="text-sky-600" />
                Pagamento processado com segurança
              </div>
            </div>

            {mutation.isError ? (
              <p
                role="alert"
                className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-600"
              >
                {getOrderErrorMessage(mutation.error)}
              </p>
            ) : null}

            <button
              type="button"
              disabled={!canConfirm}
              onClick={handleConfirmOrder}
              className="mt-5 min-h-12 w-full rounded-xl bg-[#0854ce] px-5 py-3 text-sm font-bold text-white shadow-md shadow-sky-500/20 transition hover:bg-sky-600 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
            >
              {mutation.isPending
                ? "Verificando e criando pedido..."
                : validationQuery.isFetching
                  ? "Verificando produtos..."
                  : "Confirmar e efetuar pagamento"}
            </button>

    </div>
  );
}
