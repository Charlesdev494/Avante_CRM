INSERT INTO public.message_templates (title, channel, body)
SELECT v.title, v.channel, v.body
FROM (VALUES
 ('Primeiro contato — lead novo','whatsapp','Olá, [nome]! Aqui é a Geisiele, da clínica do Dr. Charles Oliveira. Recebi seu contato e fico feliz em ajudar. Pode me contar rapidamente qual é a sua dor e há quanto tempo ela aparece? Assim já vejo o melhor horário para você.'),
 ('Confirmação de agendamento — particular','whatsapp','[nome], sua consulta com o Dr. Charles Oliveira está confirmada para [data] às [horário], na unidade de [unidade]. Endereço: [endereço]. Leve seus exames, relatórios e a lista de medicamentos que usa. Qualquer imprevisto, me avise por aqui.'),
 ('Agendamento pela Unimed','whatsapp','[nome], as consultas pela Unimed acontecem em dias específicos da agenda. Tenho disponibilidade em [data] às [horário]. Posso reservar para você? Lembre-se de trazer a carteirinha e um documento com foto.'),
 ('Lembrete de véspera','whatsapp','Bom dia, [nome]! Passando para lembrar da sua consulta amanhã, [data], às [horário], em [unidade]. Está tudo certo para você?'),
 ('Reagendamento','whatsapp','[nome], tudo bem? Precisamos ajustar o horário da sua consulta. Tenho estas opções: [opção 1] ou [opção 2]. Qual fica melhor para você?'),
 ('Paciente faltou','whatsapp','[nome], senti sua falta na consulta de [data]. Aconteceu algo? Se quiser, já separo um novo horário para você. É importante não deixar a dor sem cuidado.'),
 ('Ajuda para agendar exames','whatsapp','[nome], o Dr. Charles pediu [exame]. Posso te ajudar a agendar? Se preferir, me envie o pedido por aqui que eu verifico os locais e prazos para você.'),
 ('Contato do dia 1 — sem falar de valores','whatsapp','[nome], como você está depois da consulta? Passando só para saber se ficou alguma dúvida sobre as orientações do Dr. Charles ou se precisa de ajuda para agendar algum exame.'),
 ('Contato do dia 3 — retomada consultiva','whatsapp','[nome], estive pensando no seu caso. O plano que o Dr. Charles indicou foi pensado para a sua rotina. Quer que eu explique como funcionam as etapas e as formas de pagamento, sem compromisso?'),
 ('Envio de proposta de acompanhamento','whatsapp','[nome], segue o resumo do plano [plano] que conversamos: [o que inclui]. O investimento é de [valor], com possibilidade de parcelamento em [parcelas]. Fico à disposição para ajustar o que for melhor para você.'),
 ('Lembrete de pagamento — gentil','whatsapp','Olá, [nome]! Tudo bem? Passando para lembrar da parcela de [valor] com vencimento em [data]. Se precisar de outra data ou forma de pagamento, é só me falar que a gente ajusta.'),
 ('Pedido de avaliação no Google','whatsapp','[nome], foi um prazer cuidar de você. Se puder, deixe sua opinião sobre o atendimento neste link: [link]. Isso ajuda outras pessoas com dor a encontrarem a gente.')
) AS v(title, channel, body)
WHERE NOT EXISTS (SELECT 1 FROM public.message_templates m WHERE m.title = v.title);