"use client";

import { useCallback, useEffect, useState } from "react";

export type Theme = "light" | "dark";

const readTheme = (): Theme =>
  document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";

/**
 * Lê e alterna o tema. O tema inicial é aplicado antes da pintura por um script
 * no layout raiz (data-theme no <html>). Todos os componentes que usam o hook
 * acompanham a troca, porque ele observa o atributo data-theme.
 */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>("light");

  useEffect(() => {
    setTheme(readTheme());
    const observer = new MutationObserver(() => setTheme(readTheme()));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  const toggleTheme = useCallback(() => {
    const next: Theme = readTheme() === "dark" ? "light" : "dark";
    localStorage.setItem("theme", next);
    document.documentElement.setAttribute("data-theme", next);
  }, []);

  return { theme, toggleTheme };
}
