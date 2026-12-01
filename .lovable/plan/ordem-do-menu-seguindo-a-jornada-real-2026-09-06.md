# Ordem do menu seguindo a jornada real

Hoje o menu começa pelo "Painel" (indicações médicas), antes mesmo de existir cliente. A proposta é reorganizar o topo do sistema na sequência lógica: captar, atender, vender, medir, administrar.

## Nova ordem

1. Captação
   - CRM de leads
   - Pacientes
2. Atendimento e decisões
   - Painel (indicações e tarefas do dia)
   - Comercial
   - Planos e margens
   - Pagamentos
3. Resultado
   - Indicadores
   - Custos e CAC
   - CAC por origem
4. Apoio e administração
   - Consultor IA
   - Equipe
   - Auditoria
   - Configurações

Os itens continuam aparecendo só para quem tem permissão, como já acontece hoje.

## Tela inicial

Ao entrar no sistema, a primeira tela passa a ser o CRM de leads (início da jornada), e não mais o Painel. O Painel continua acessível a um clique.

## Detalhes técnicos

- Reordenar o array `NAV` em `src/components/AppShell.tsx` e agrupar visualmente com separadores discretos entre os quatro blocos.
- Ajustar o redirecionamento pós-login/rota raiz para `/crm` (mantendo `/painel` funcional).
- Nenhuma mudança de dados, permissões ou regras de negócio.
