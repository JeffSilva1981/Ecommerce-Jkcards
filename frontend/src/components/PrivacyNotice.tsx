import {
  X,
} from "lucide-react";
import {
  useEffect,
  useState,
} from "react";
import { Link } from "react-router-dom";

const storageKey = "jkcards-privacy-notice-accepted";

export function PrivacyNotice() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const accepted =
      localStorage.getItem(storageKey) === "true";

    setVisible(!accepted);
  }, []);

  function handleAccept() {
    localStorage.setItem(storageKey, "true");
    setVisible(false);
  }

  function handleClose() {
    setVisible(false);
  }

  if (!visible) {
    return null;
  }

  return (
    <aside
      aria-label="Aviso de privacidade"
      className="fixed bottom-4 left-4 right-4 z-[60] mx-auto max-w-3xl rounded-xl border border-[#91a6bb] bg-[#b8c8d8] px-4 py-3 text-[#142840] shadow-md sm:px-5 sm:py-4 sm:bottom-6 sm:left-6 sm:right-24"
    >
      <button
        type="button"
        onClick={handleClose}
        aria-label="Fechar aviso de privacidade"
        title="Fechar"
        className="absolute right-3 top-3 grid size-8 place-items-center rounded-lg text-[#304d69] transition hover:bg-[#dbe6f0] hover:text-[#142840] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#124f9a]"
      >
        <X size={18} />
      </button>

      <div className="pr-8">
          <h2 className="font-semibold text-[#142840]">
            Privacidade e funcionamento do site
          </h2>

          <p className="mt-1 text-sm leading-5 text-[#263f58]">
            A JKCards utiliza recursos necessários do
            navegador para manter funcionalidades como
            sessão, carrinho e preferências. Ao continuar,
            você reconhece o uso desses recursos conforme
            nossa{" "}
            <Link
              to="/privacidade"
              className="font-semibold text-[#123e6b] underline"
            >
              Política de privacidade
            </Link>
            .
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleAccept}
              className="min-h-11 rounded-lg bg-[#174776] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#12395f] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#124f9a]"
            >
              Entendi
            </button>

            <Link
              to="/privacidade"
              onClick={handleClose}
              className="px-2 py-2 text-sm font-semibold text-[#123e6b] hover:underline"
            >
              Saiba mais
            </Link>
          </div>
      </div>
    </aside>
  );
}