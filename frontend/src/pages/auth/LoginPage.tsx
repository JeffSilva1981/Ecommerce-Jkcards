import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { LogIn } from "lucide-react";
import { useForm } from "react-hook-form";
import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";
import { login } from "../../api/authApi";
import { Input } from "../../components/Input";
import {
  loginSchema,
  type LoginSchema,
} from "../../schemas/authSchemas";
import { useAuthStore } from "../../stores/authStore";

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();

  const setSession = useAuthStore(
    (state) => state.setSession,
  );

  const from =
    (
      location.state as {
        from?: string;
      } | null
    )?.from ?? "/";

  const form = useForm<LoginSchema>({
    resolver: zodResolver(loginSchema),

    defaultValues: {
      email: "",
      password: "",
    },
  });

  const mutation = useMutation({
    mutationFn: login,

    onSuccess: ({ token, user }) => {
      setSession(token, user);

      navigate(from, {
        replace: true,
      });
    },
  });

  return (
    <section className="mx-auto w-full max-w-md py-7 sm:py-12" aria-labelledby="login-title">
      <div className="rounded-2xl border border-[#a5bfd9] bg-[#f4f8fd] p-6 shadow-sm sm:p-8">
        <div className="mb-6">
          <h1 id="login-title" className="text-3xl font-bold tracking-tight text-[#09264d]">
            Entrar na conta
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Acesse seus dados e acompanhe seus pedidos.
          </p>
        </div>

          <form
            className="space-y-5"
            onSubmit={form.handleSubmit(
              (values) => mutation.mutate(values),
            )}
          >
            <Input
              variant="light"
              label="E-mail"
              type="email"
              autoComplete="email"
              placeholder="seuemail@exemplo.com"
              error={form.formState.errors.email?.message}
              {...form.register("email")}
            />

            <div>
              <Input
                variant="light"
                label="Senha"
                type="password"
                autoComplete="current-password"
                placeholder="Digite sua senha"
                error={form.formState.errors.password?.message}
                {...form.register("password")}
              />

              <div className="mt-2 text-right">
                <Link
                  to="/esqueci-senha"
                  className="text-sm font-bold text-sky-600 transition hover:text-sky-700"
                >
                  Esqueci minha senha
                </Link>
              </div>
            </div>

            {mutation.isError ? (
              <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-medium text-red-600">
                Credenciais inválidas ou serviço temporariamente indisponível.
              </p>
            ) : null}

            <button
              type="submit"
              disabled={mutation.isPending}
              className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#0854ce] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#0742a0] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
            >
              <LogIn size={18} />

              {mutation.isPending
                ? "Entrando..."
                : "Entrar"}
            </button>

            <p className="text-center text-sm text-slate-500">
              Ainda não tem conta?{" "}

              <Link
                to="/cadastro"
                className="font-bold text-sky-600 transition hover:text-sky-700"
              >
                Criar cadastro
              </Link>
            </p>
          </form>
      </div>
    </section>
  );
}