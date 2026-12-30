/** Identificador de evento de Intervals.icu apto para una URL: solo dígitos. El plan lo puede editar su dueño. */
export function intervalsEventId(value: unknown): string | null {
  const id = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  return /^\d{1,20}$/.test(id) ? id : null;
}
