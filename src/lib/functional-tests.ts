export type FunctionalTestStatus =
  | "solicitado"
  | "agendado"
  | "realizado"
  | "resultado_registrado"
  | "encaminhado_medico"
  | "revisado"
  | "cancelado";

export const FUNCTIONAL_TEST_STATUSES: { value: FunctionalTestStatus; label: string }[] = [
  { value: "solicitado", label: "Solicitado" },
  { value: "agendado", label: "Agendado" },
  { value: "realizado", label: "Realizado" },
  { value: "resultado_registrado", label: "Resultado registrado" },
  { value: "encaminhado_medico", label: "Encaminhado ao médico" },
  { value: "revisado", label: "Revisado" },
  { value: "cancelado", label: "Cancelado" },
];

/** Testes funcionais e de avaliação muscular aplicados pela clínica. */
export const FUNCTIONAL_TEST_CATALOG = [
  "Bioimpedância",
  "Dinamometria de preensão manual",
  "5xSTS – levantar e sentar cinco vezes",
  "Sit-to-Stand de 30 segundos",
  "TUG – Timed Up and Go",
  "Teste de caminhada de seis minutos",
  "Velocidade da marcha",
  "Equilíbrio unipodal",
  "Resistência dos flexores profundos cervicais",
  "Força cervical (dinamometria)",
  "Step de 2 minutos",
] as const;

/** Módulo fibromialgia: caminhada 6 min OU step 2 min, + sentar-levantar 30 s. */
export const FUNCTIONAL_FIBRO_TESTS = ["Teste de caminhada de seis minutos", "Step de 2 minutos", "Sit-to-Stand de 30 segundos"] as const;

/** Módulo cervical da força (preensão já está no núcleo fixo). */
export const FUNCTIONAL_CERVICAL_TESTS = [
  "Resistência dos flexores profundos cervicais",
  "Força cervical (dinamometria)",
] as const;

export const FUNCTIONAL_TEST_OTHER = "Outro";

export const FUNCTIONAL_TEST_BUCKET = "functional-test-results";

/** Prazo sugerido para realização dos testes funcionais. */
export const FUNCTIONAL_TEST_DEFAULT_DAYS = 5;

/** Conjunto pré-definido aplicado como avaliação funcional completa. */
export const FUNCTIONAL_PLAN_LABEL = "Plano funcional completo";

export const FUNCTIONAL_PLAN_TESTS = [
  "Bioimpedância",
  "Dinamometria de preensão manual",
  "TUG – Timed Up and Go",
  "5xSTS – levantar e sentar cinco vezes",
  "Equilíbrio unipodal",
] as const;

/** Testes que não têm valor digitado: o resultado chega como foto do laudo. */
export function isPhotoOnlyTest(name: string) {
  return /bioimped/i.test(name);
}

/** Testes cronometrados: precisam de relógio na tela da enfermagem. */
export function isTimedTest(name: string) {
  return /(6\s*min|seis minutos|caminhada|5xsts|cinco vezes|sit-to-stand|30 segundos|tug|timed up|marcha|unipodal|flexores profundos|step)/i.test(
    name,
  );
}
