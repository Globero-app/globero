/** Connect IQ authenticates the paired app, not the truth of its submitted ride metrics. */
export function canUseActivityForTraining(id: unknown): boolean {
  return typeof id === "string" && id.length > 0 && !id.startsWith("garminciq_");
}

export function requireTrainingActivity(id: unknown): void {
  if (!canUseActivityForTraining(id)) throw new Error("Esta actividad no está verificada para completar un entrenamiento");
}