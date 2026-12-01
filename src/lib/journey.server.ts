/** Atividades da linha de base do PSFS, reutilizadas em todos os pulsos. */
export async function psfsBaseline(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  client: any,
  patientId: string,
): Promise<string[]> {
  const { data } = await client
    .from("psfs_activities")
    .select("questionnaire_id, position, activity, created_at")
    .eq("patient_id", patientId)
    .order("created_at", { ascending: true })
    .order("position", { ascending: true })
    .limit(30);

  const rows = (data ?? []) as {
    questionnaire_id: string;
    position: number;
    activity: string;
  }[];
  if (rows.length === 0) return [];

  const first = rows[0]!.questionnaire_id;
  return rows
    .filter((r) => r.questionnaire_id === first)
    .sort((a, b) => a.position - b.position)
    .map((r) => r.activity.trim())
    .filter(Boolean)
    .slice(0, 3);
}
