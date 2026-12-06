import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { UserPlus } from "lucide-react";
import { useForm } from "react-hook-form";
import {
  Link,
  useNavigate,
} from "react-router-dom";
import { registerUser } from "../../api/authApi";
import { Input } from "../../components/Input";
import {
  registerSchema,
  type RegisterSchema,
} from "../../schemas/authSchemas";

export function RegisterPage() {
  const navigate = useNavigate();

  const form = useForm<RegisterSchema>({
    resolver: zodResolver(registerSchema),

    defaultValues: {
      name: "",
      email: "",
      password: "",
      confirmPassword: "",
      phone: "",
      acceptTerms: false,
    },
  });

  const mutation = useMutation({
    mutationFn: registerUser,

    onSuccess: () => {
      navigate("/login");
    },

    onError: (error) => {
      console.error(
        "Erro ao cadastrar:",
        error,
      );
    },
  });

  return (
    <section className="mx-auto w-full max-w-lg py-7 sm:py-12" aria-labelledby="register-title">
      <div className="rounded-2xl border border-[#a5bfd9] bg-[#f4f8fd] p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 id="register-title" className="text-3xl font-bold tracking-tight text-[#09264d]">
            Criar sua conta
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Cadastre-se para comprar e acompanhar seus pedidos.
          </p>
        </div>

          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(
              (values) => {
                mutation.mutate({
                  name: values.name,
                  email: values.email,
                  password: values.password,
                  phone: values.phone,
                });
              },
            )}
          >
            <Input
              variant="light"
              label="Nome completo"
              autoComplete="name"
              placeholder="Digite seu nome"
              error={form.formState.errors.name?.message}
              {...form.register("name")}
            />

            <Input
              variant="light"
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="seuemail@exemplo.com"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />

            <div className="grid gap-5 sm:grid-cols-2">
              <Input
                variant="light"
                label="Senha"
                type="password"
                autoComplete="new-password"
                placeholder="Digite sua senha"
                error={form.formState.errors.password?.message}
                {...form.register("password")}
              />

              <Input
                variant="light"
                label="Confirmar senha"
                type="password"
                autoComplete="new-password"
                placeholder="Repita sua senha"
                error={form.formState.errors.confirmPassword?.message}
                {...form.register("confirmPassword")}
              />
            </div>

            <Input
              variant="light"
              label="Telefone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              placeholder="(15) 99999-9999"
              error={form.formState.errors.phone?.message}
              {...form.register("phone")}
            />

            <div>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-600 transition hover:border-sky-300">
                <input
                  type="checkbox"
                  className="mt-1 size-4 shrink-0 accent-sky-500"
                  {...form.register("acceptTerms")}
                />

                <span>
                  Li e aceito os{" "}

                  <Link
                    to="/termos-de-uso"
                    className="font-bold text-sky-600 hover:text-sky-700"
                  >
                    Termos de Uso
                  </Link>{" "}

                  e a{" "}

                  <Link
                    to="/privacidade"
                    className="font-bold text-sky-600 hover:text-sky-700"
                  >
                    Política de Privacidade
                  </Link>{" "}

                  da JKCards.
                </span>
              </label>

              {form.formState.errors.acceptTerms?.message ? (
                <p className="mt-2 text-sm font-medium text-red-600">
                  {form.formState.errors.acceptTerms.message}
                </p>
              ) : null}
            </div>

            {mutation.isError ? (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
                Não foi possível criar a conta. Confira os dados e tente
                novamente.
              </p>
            ) : null}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0854ce] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0742a0] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
            >
              <UserPlus size={18} />

              {mutation.isPending
                ? "Criando conta..."
                : "Criar conta"}
            </button>

            <p className="text-center text-sm text-slate-500">
              Já possui uma conta?{" "}

              <Link
                to="/login"
                className="font-bold text-sky-600 transition hover:text-sky-700"
              >
                Entrar
              </Link>
            </p>
          </form>
      </div>
    </section>
  );
}