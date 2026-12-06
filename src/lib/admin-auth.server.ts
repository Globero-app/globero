/** Exige rol de administrador y cuenta activa: una cuenta dada de baja pierde el acceso de administración. */
export async function requireActiveAdmin(supabase: any, userId: string): Promise<void> {
  const [{ data: role }, { data: profile, error }] = await Promise.all([
    supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin").maybeSingle(),
    supabase.from("profiles").select("deactivated_at").eq("id", userId).maybeSingle(),
  ]);
  if (!role || error || profile?.deactivated_at) throw new Error("Solo administradores");
}
