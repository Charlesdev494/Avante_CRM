# Centro de Controle de Custos e CAC

Nova área "Custos e resultados" com duas unidades (Campinas e Divinópolis), onde a secretária lança os números do funil e o painel calcula CAC, conversão, custo fixo, impostos, taxas e o quanto falta para a meta de R$ 150.000 brutos.

## Unidades e valores de consulta

- Campinas: consulta R$ 1.000 (particular).
- Divinópolis: Unimed R$ 152 e particular R$ 600.
- Cada lançamento de consulta escolhe unidade e convênio, então o faturamento sai automático.

## O que a secretária lança (por dia, por unidade)

Um formulário curto e rápido:
- Leads que entraram em contato (com origem: Google, Instagram, indicação, outros)
- Leads que viraram consulta
- Consultas realizadas (Unimed / particular)
- Consultas com indicação de procedimento
- Procedimentos fechados e o valor gerado, com forma de pagamento (dinheiro/pix, débito, crédito)

## Custos cadastrados (editáveis a qualquer momento)

Marketing mensal, já pré-carregado:
- Tráfego pago R$ 3.000 · Agência de Instagram R$ 1.500 · Videomaker R$ 1.000
- Impulsionamento Google R$ 2.000 · Impulsionamento Instagram R$ 1.000
- Total de marketing: R$ 8.500

Custos fixos mensais, já pré-carregados:
- Enfermeira R$ 4.200 · Secretária R$ 1.800 · Locação R$ 1.200
- Insumos, ticket e plano de saúde R$ 4.000

Equipamentos com depreciação de 20% ao ano (vira custo mensal automático):
- Inskra R$ 175.000 · Ultrassom R$ 125.000 · Laser R$ 100.000 · TOC R$ 125.000
- Total R$ 525.000 → depreciação R$ 105.000/ano → R$ 8.750/mês

Percentuais configuráveis:
- Imposto simulado 15% sobre o faturamento
- Taxa de cartão 2,5% aplicada só sobre o que for recebido no crédito

Cada custo pode ser ligado a uma unidade ou marcado como geral (rateado entre as unidades pelo faturamento).

## O painel

Cartões no topo, com filtro de mês e de unidade:
- Faturamento bruto do mês e barra de progresso até a meta de R$ 150.000 (quanto falta, quantos procedimentos/consultas faltam no ticket médio atual)
- CAC = marketing do período ÷ novos pacientes que viraram consulta
- CAC por procedimento fechado
- Custo total (marketing + fixos + depreciação + impostos + taxa de cartão)
- Resultado líquido do mês
- Valor médio gerado por lead e retorno sobre o investimento em marketing

Funil, com percentuais em cada etapa:
Leads → consultas → consultas com indicação → procedimentos fechados.
A taxa de conversão de indicação para procedimento aparece contra a meta de 50%: verde quando igual ou acima, amarelo perto, vermelho abaixo.

Comparativo lado a lado Campinas × Divinópolis, e dentro de Divinópolis a divisão Unimed × particular (volume, faturamento e ticket médio de cada cenário).

Tabela de lançamentos do mês, editável, para corrigir números.

## Detalhes técnicos

- Novas tabelas: `business_units`, `cost_items` (tipo: marketing/fixo/equipamento, valor, unidade, ativo), `funnel_entries` (data, unidade, leads, origem, consultas, indicações, procedimentos, receita, forma de pagamento) e `financial_settings` (meta mensal, imposto %, taxa de cartão %, meta de conversão %, depreciação % ao ano). Todas com GRANT + RLS para usuários autenticados, seguindo o padrão do projeto.
- Migração com as unidades, os custos e os equipamentos já inseridos como linhas reais.
- Hooks em `src/lib/data.ts` no mesmo padrão dos demais (React Query + realtime).
- Cálculos isolados em `src/lib/finance.ts` (CAC, rateio, depreciação mensal, impostos, taxa de crédito, projeção de meta).
- Nova rota `src/routes/_authenticated/custos.tsx` + item no menu do `AppShell`.
- Permissão de lançamento para secretária, enfermeira, médico e admin; edição de custos e metas para médico e admin.
