import type { DecState, ReqState } from "@/store/types";

export function stateClass(s: ReqState) {
  switch (s) {
    case "Implementado y demostrable":
    case "Probado satisfactoriamente en el prototipo":
      return "bg-success/15 text-success border-success/30";
    case "Simulado":
      return "bg-info/15 text-info border-info/30";
    case "Pendiente de decisión empresarial":
      return "bg-warning/25 text-warning-foreground border-warning/40";
    case "No verificable sin backend o infraestructura":
      return "bg-muted text-muted-foreground";
    case "Defecto identificado":
      return "bg-destructive/15 text-destructive border-destructive/30";
  }
}

export function decClass(s: DecState) {
  return s === "Aprobada"
    ? "bg-success/15 text-success"
    : s === "En revisión"
      ? "bg-info/15 text-info"
      : "bg-warning/25 text-warning-foreground";
}
