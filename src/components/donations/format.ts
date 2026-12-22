export const formatCurrency = (value: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);

export const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });

/** Máscara de digitação: os dígitos entram pelos centavos ("1234" vira "12,34"). */
export function formatMoneyInput(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    Number(digits) / 100,
  );
}

export const parseMoneyInput = (value: string) => Number(value.replace(/\./g, "").replace(",", "."));

/** Data no fuso local (YYYY-MM-DD) para o DatePicker. */
export function toLocalDateInput(value: Date | string = new Date()) {
  const d = new Date(value);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const initialsOf = (name: string) =>
  name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

/** Código curto da doação: igual ao da API (donationRef), aparece na descrição do lançamento. */
export const donationRef = (id: string) => `#${id.slice(-6).toUpperCase()}`;
