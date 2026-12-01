export type AppRole =
  | "medico"
  | "enfermeira"
  | "secretaria"
  | "consultor"
  | "comercial"
  | "atendimento"
  | "admin";

/** Perfis que podem ler dados clínicos (questionários, testes, bioimpedância). */
export const CLINICAL_ROLES: AppRole[] = ["medico", "enfermeira", "admin"];

export const ROLES: { value: AppRole; label: string; description: string }[] = [
  {
    value: "medico",
    label: "Médico",
    description: "Registra decisões pós-consulta, cria ações e responde pendências médicas.",
  },
  {
    value: "enfermeira",
    label: "Enfermeira",
    description: "Acompanha questionários e testes, orienta o paciente e conclui ações.",
  },
  {
    value: "secretaria",
    label: "Secretária",
    description: "Cadastra pacientes, agenda, encaminha documentos e acompanha autorizações.",
  },
  {
    value: "consultor",
    label: "Consultor sênior (IA)",
    description:
      "Não é uma pessoa: é a consultora de IA que apoia toda a equipe com orientação empática, quebra de objeções e próximos passos.",
  },
  {
    value: "comercial",
    label: "Comercial",
    description:
      "Negocia propostas já aprovadas pelo médico. Não acessa questionários, testes funcionais nem bioimpedância.",
  },
  {
    value: "atendimento",
    label: "Atendimento / CRM",
    description:
      "Telefonista da central: cadastra leads, registra contatos e encaminha para a secretaria. Não acessa pacientes nem dados clínicos.",
  },
  {
    value: "admin",
    label: "Administrador",
    description: "Gerencia usuários, permissões, prazos, modelos e auditoria.",
  },
];

/** Perfis que podem ser atribuídos a pessoas (o consultor sênior é a IA). */
export const ASSIGNABLE_ROLES = ROLES.filter((r) => r.value !== "consultor");

export function roleLabel(role: AppRole) {
  return ROLES.find((r) => r.value === role)?.label ?? role;
}

export type Permission =
  | "patients.create"
  | "patients.update"
  | "tasks.create"
  | "tasks.assign"
  | "tasks.update"
  | "tasks.complete"
  | "tasks.viewAll"
  | "tasks.decide"
  | "followups.create"
  | "proposals.manage"
  | "payments.manage"
  | "admin.users"
  | "admin.config"
  | "audit.view"
  | "finance.entry"
  | "finance.manage"
  | "clinical.read"
  | "executive.view";

export const ROLE_PERMISSIONS: Record<AppRole, Permission[]> = {
  medico: [
    "patients.create",
    "patients.update",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.complete",
    "tasks.viewAll",
    "tasks.decide",
    "followups.create",
    "audit.view",
    "finance.entry",
    "finance.manage",
    "clinical.read",
    "executive.view",
  ],
  enfermeira: [
    "tasks.update",
    "tasks.complete",
    "followups.create",
    "proposals.manage",
    "payments.manage",
    "finance.entry",
    "clinical.read",
  ],
  secretaria: [
    "patients.create",
    "patients.update",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.complete",
    "followups.create",
    "payments.manage",
    "finance.entry",
  ],
  consultor: [
    "patients.update",
    "tasks.create",
    "tasks.update",
    "tasks.complete",
    "followups.create",
    "proposals.manage",
    "payments.manage",
  ],
  comercial: [
    "tasks.update",
    "tasks.complete",
    "followups.create",
    "proposals.manage",
  ],
  atendimento: ["followups.create"],
  admin: [
    "patients.create",
    "patients.update",
    "tasks.create",
    "tasks.assign",
    "tasks.update",
    "tasks.complete",
    "tasks.viewAll",
    "tasks.decide",
    "followups.create",
    "proposals.manage",
    "payments.manage",
    "admin.users",
    "admin.config",
    "audit.view",
    "finance.entry",
    "finance.manage",
    "clinical.read",
    "executive.view",
  ],
};

/** Resumo das atribuições exibidas na tela de equipe. */
export const ROLE_DUTIES: Record<AppRole, string[]> = {
  medico: [
    "Cadastrar decisões pós-consulta",
    "Criar ações e definir responsáveis",
    "Solicitar questionários, testes funcionais, exames, encaminhamentos, documentos e orçamento",
    "Visualizar toda a jornada do paciente",
    "Responder tarefas que aguardam decisão médica",
  ],
  enfermeira: [
    "Visualizar tarefas atribuídas",
    "Acompanhar questionários e testes funcionais",
    "Orientar o paciente",
    "Registrar conclusão das ações",
    "Encaminhar dúvidas ao médico",
    "Registrar observações operacionais",
    "Apresentar e vender os pacotes de acompanhamento (linha Avante Movimento)",
  ],
  secretaria: [
    "Cadastrar pacientes",
    "Ajudar no agendamento de exames",
    "Encaminhar documentos e agendar profissionais",
    "Confirmar procedimentos e acompanhar autorizações",
    "Acompanhar e registrar os pagamentos pactuados (parcelas, vencimentos e baixas)",
    "Atualizar tarefas",
  ],
  consultor: [
    "Perfil de inteligência artificial — não é atribuído a pessoas",
    "Orienta médico, enfermeira e secretária em qualquer conversa difícil",
    "Sugere argumentos para quebrar objeções de valor, prazo e insegurança",
    "Escreve a fala pronta para WhatsApp ou telefone",
    "Indica o próximo passo com responsável e prazo",
  ],
  comercial: [
    "Negociar propostas já aprovadas pelo médico",
    "Registrar objeções, follow-ups e fechamentos",
    "Não acessa questionários, testes funcionais nem bioimpedância",
  ],
  atendimento: [
    "Cadastrar leads com nome, WhatsApp, origem, cidade e unidade",
    "Registrar contatos e encaminhar para a secretaria da unidade",
    "Não acessa pacientes, dados clínicos, propostas, pagamentos nem custos",
  ],
  admin: [
    "Gerenciar usuários e permissões",
    "Cadastrar tipos de tarefas e configurar prazos",
    "Cadastrar modelos de mensagens",
    "Visualizar todos os indicadores",
    "Acessar o registro de auditoria",
  ],
};

export function permissionsOf(roles: AppRole[]): Set<Permission> {
  const set = new Set<Permission>();
  for (const role of roles) for (const p of ROLE_PERMISSIONS[role] ?? []) set.add(p);
  return set;
}
