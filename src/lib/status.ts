import type { DecState, ReqState } from "@/store/types";

export function stateClass(s: ReqState) {
  switch (s) {
    case "Implementado y demostrable":
    case "Probado satisfactoriamente en el prototipo":
      return "bg-approved/12 text-approved border-approved/30";
    case "Simulado":
      return "bg-info/15 text-info border-info/30";
    case "Pendiente de decisión empresarial":
      return "bg-pending/15 text-pending border-pending/30";
    case "No verificable sin backend o infraestructura":
      return "bg-muted text-muted-foreground";
    case "Defecto identificado":
      return "bg-destructive/15 text-destructive border-destructive/30";
  }
}

export function decClass(s: DecState) {
  return s === "Aprobada"
    ? "bg-approved/12 text-approved"
    : s === "En revisión"
      ? "bg-info/15 text-info"
      : "bg-pending/15 text-pending";
}
