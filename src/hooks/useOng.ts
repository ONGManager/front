"use client";

import { createContext, useContext } from "react";
import type { OngAccess } from "@/src/lib/access";
import type { OngDetails } from "@/src/services/ongService";

export interface OngContextValue {
  ong: OngDetails;
  access: OngAccess;
}

/** Organização selecionada, buscada uma vez pelo layout privado e compartilhada com as páginas. */
export const OngContext = createContext<OngContextValue | null>(null);

export function useOng(): OngContextValue {
  const value = useContext(OngContext);
  if (!value) {
    throw new Error("useOng só pode ser usado nas páginas privadas com organização selecionada");
  }
  return value;
}
