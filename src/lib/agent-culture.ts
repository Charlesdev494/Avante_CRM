export type AgentId = "vendas" | "followup" | "clinico" | "gestao";

export interface AgentCard {
  id: AgentId;
  name: string;
  role: string;
  reads: string;
  delivers: string;
  never: string;
}

/** Ficha de cada agente: quem é, o que lê e o que entrega. */
export const AGENT_CARDS: AgentCard[] = [
  {
    id: "vendas",
    name: "Consultor de propostas",
    role: "Ajuda a atendente a conduzir a conversa de quem recebeu um plano e ainda não decidiu.",
    reads: "Propostas em aberto, valor, objeção registrada e data do próximo contato.",
    delivers: "Leitura da negociação, três frases prontas para enviar hoje e o próximo passo com prazo.",
    never: "Nunca pressiona, nunca inventa desconto e nunca promete resultado clínico.",
  },
  {
    id: "followup",
    name: "Companheiro de follow-up",
    role: "Organiza os contatos dos dias 1, 3, 5 e 7 depois da consulta.",
    reads: "Pacientes com contato pendente, dias desde a consulta e o que já foi feito.",
    delivers: "Lista de quem contatar hoje e a mensagem pronta de cada um.",
    never: "No dia 1 não fala de dinheiro. Nunca cobra, nunca repete a mesma mensagem duas vezes.",
  },
  {
    id: "clinico",
    name: "Redator de laudos funcionais",
    role: "Junta questionários, testes funcionais e bioimpedância em um relatório único.",
    reads: "Resultados que a enfermagem registrou para o paciente escolhido.",
    delivers: "Panorama funcional, pontos de atenção, o que falta coletar e a explicação para o paciente.",
    never: "Nunca diagnostica, nunca prescreve e nunca assusta o paciente com o resultado.",
  },
  {
    id: "gestao",
    name: "Analista de metas e CAC",
    role: "Compara os números do mês com as metas da clínica.",
    reads: "Funil do mês, investimento em marketing e metas por unidade.",
    delivers: "O que está dentro da meta, o que está fora e por quê, e três ações para o mês.",
    never: "Nunca estima número que não existe no sistema.",
  },
];

export interface CultureQuestion {
  key: string;
  topic: string;
  question: string;
  hint: string;
  placeholder: string;
}

/** Entrevista de cultura: as respostas viram o tom de voz de todos os agentes. */
export const CULTURE_QUESTIONS: CultureQuestion[] = [
  {
    key: "tratamento",
    topic: "Como falamos com o paciente",
    question: "Como a clínica chama o paciente e qual é o nível de formalidade?",
    hint: "Ex.: senhor/senhora sempre, ou primeiro nome quando o paciente permite.",
    placeholder: "Chamamos pelo primeiro nome, com senhor(a), sem apelidos e sem intimidade forçada.",
  },
  {
    key: "voz",
    topic: "Como falamos com o paciente",
    question: "Escreva uma frase que soa exatamente como a nossa clínica falaria.",
    hint: "Uma frase real que você já usou ou gostaria de ler numa mensagem nossa.",
    placeholder: "Estou aqui para caminhar com o(a) senhor(a) até a dor deixar de mandar no seu dia.",
  },
  {
    key: "evitar",
    topic: "Como falamos com o paciente",
    question: "Que palavras e expressões nunca devem aparecer nas nossas mensagens?",
    hint: "Jargão, promessas, termos frios ou qualquer coisa que soe automática.",
    placeholder: "Nada de 'cura', 'garantido', 'oportunidade imperdível', 'prezado cliente' ou termos técnicos sem explicação.",
  },
  {
    key: "valores",
    topic: "O que sustenta o cuidado",
    question: "Quais são os valores inegociáveis do atendimento aqui?",
    hint: "O que a equipe faz mesmo quando ninguém está olhando.",
    placeholder: "Honestidade sobre o que a medicina consegue, tempo de escuta e nunca vender o que o paciente não precisa.",
  },
  {
    key: "promessa",
    topic: "O que sustenta o cuidado",
    question: "O que nunca prometemos ao paciente, mesmo que ele peça?",
    hint: "Limites clínicos e comerciais que ninguém pode ultrapassar.",
    placeholder: "Nunca prometemos fim da dor, prazo exato de melhora nem resultado igual ao de outro paciente.",
  },
  {
    key: "dinheiro",
    topic: "Dinheiro e decisão",
    question: "Como a clínica fala de valores e de parcelamento?",
    hint: "Em que momento entra o preço e como se apresenta a condição.",
    placeholder: "Só falamos de valor depois de o paciente entender o plano. Apresentamos a condição inteira, sem letras miúdas.",
  },
  {
    key: "objecao",
    topic: "Dinheiro e decisão",
    question: "Quais são as objeções mais comuns e como você gosta que sejam respondidas?",
    hint: "Preço, medo, agenda, decisão em família.",
    placeholder: "Preço: começamos por uma etapa menor. Medo: explicamos o passo a passo. Família: convidamos o acompanhante para conversar.",
  },
  {
    key: "silencio",
    topic: "Dinheiro e decisão",
    question: "O que fazemos quando o paciente para de responder?",
    hint: "Quantas tentativas, em quanto tempo e com que tom.",
    placeholder: "Tentamos mais duas vezes com espaço de dias, sem cobrança, e deixamos a porta aberta para quando ele quiser voltar.",
  },
  {
    key: "clinica",
    topic: "Nossa identidade",
    question: "Em uma frase, o que a nossa clínica faz pela pessoa que chega com dor?",
    hint: "É a frase que abre as mensagens e fecha os relatórios.",
    placeholder: "Devolvemos ao paciente a capacidade de fazer o que a dor tirou dele.",
  },
  {
    key: "equipe",
    topic: "Nossa identidade",
    question: "Quem são as pessoas do time e como cada uma assina as mensagens?",
    hint: "Nome e papel de quem conversa com o paciente nesta unidade.",
    placeholder: "Aline (central de atendimento), Geisiele (secretaria de Divinópolis), Jeiseane (pós-atendimento), Dr. Charles (médico).",
  },
  {
    key: "canal_horario",
    topic: "Como falamos com o paciente",
    question: "Por onde falamos com o paciente, em que horários e em quanto tempo respondemos?",
    hint: "WhatsApp, telefone, horário de funcionamento e prazo máximo de resposta.",
    placeholder:
      "WhatsApp de segunda a sexta, das 8h às 18h. Respondemos em até 2 horas no horário comercial e na primeira hora do dia seguinte fora dele.",
  },
  {
    key: "primeiro_contato",
    topic: "Como falamos com o paciente",
    question: "Como recebemos quem fala com a gente pela primeira vez?",
    hint: "A primeira mensagem de quem ainda não conhece a clínica.",
    placeholder:
      "Cumprimentamos pelo nome, dizemos quem somos, perguntamos há quanto tempo a dor aparece e o que ela impede de fazer.",
  },
  {
    key: "acompanhante",
    topic: "Como falamos com o paciente",
    question: "Como falamos com o acompanhante ou familiar que decide junto?",
    hint: "Filho, cônjuge ou cuidador que participa da decisão.",
    placeholder:
      "Convidamos o acompanhante para a conversa, explicamos o plano na mesma linguagem e respondemos as dúvidas dele sem pressa.",
  },
  {
    key: "diferenca",
    topic: "O que sustenta o cuidado",
    question: "O que o paciente sente de diferente aqui em relação a outros serviços?",
    hint: "O que a pessoa comenta depois que é atendida.",
    placeholder:
      "Tempo de escuta, explicação do porquê de cada passo e acompanhamento depois da consulta, não só no dia dela.",
  },
  {
    key: "escopo",
    topic: "O que sustenta o cuidado",
    question: "Em linguagem simples, o que tratamos aqui e o que não tratamos?",
    hint: "Ajuda o agente a não prometer o que a clínica não faz.",
    placeholder:
      "Tratamos dor crônica de coluna, articulações, cefaleia e fibromialgia. Não fazemos cirurgia de urgência nem acompanhamento oncológico.",
  },
  {
    key: "encaminhar",
    topic: "O que sustenta o cuidado",
    question: "Como respondemos quando o caso não é para nós?",
    hint: "O que dizemos e para onde orientamos.",
    placeholder:
      "Dizemos com honestidade que não é o nosso campo, explicamos o motivo e indicamos o tipo de profissional que resolve.",
  },
  {
    key: "desconto",
    topic: "Dinheiro e decisão",
    question: "O que pode e o que nunca pode ser oferecido em desconto ou condição especial?",
    hint: "Limites claros para ninguém negociar por conta própria.",
    placeholder:
      "Podemos dividir o tratamento em etapas e ampliar o parcelamento. Nunca damos desconto por pressão nem prometemos condição que não está na tabela.",
  },
  {
    key: "convenio",
    topic: "Dinheiro e decisão",
    question: "Como falamos de convênio (Unimed) e do que ele cobre ou não?",
    hint: "Evita mal-entendido sobre cobertura e agenda.",
    placeholder:
      "Explicamos que a consulta pelo convênio tem dias próprios e que alguns procedimentos são particulares, sempre com o valor aberto antes.",
  },
  {
    key: "desistencia",
    topic: "Dinheiro e decisão",
    question: "Como registramos e tratamos uma desistência?",
    hint: "Sem constranger o paciente e sem perder a informação.",
    placeholder:
      "Agradecemos a confiança, registramos o motivo real no sistema e deixamos combinado um retorno em alguns meses, se ele quiser.",
  },
  {
    key: "assinaturas",
    topic: "Nossa identidade",
    question: "Quem assina cada tipo de mensagem nesta unidade e como se apresenta?",
    hint: "Agendamento, orientação clínica, proposta e pós-atendimento.",
    placeholder:
      "Agendamento e proposta: Geisiele. Orientações de exames e testes: Jeiseane. Resumo da consulta: Dr. Charles.",
  },
  {
    key: "chegada",
    topic: "Nossa identidade",
    question: "Endereço, referência de chegada e orientações do dia da consulta?",
    hint: "O que o paciente precisa saber para chegar e o que levar.",
    placeholder:
      "Endereço completo, ponto de referência, onde estacionar, chegar 15 minutos antes e trazer exames anteriores.",
  },
  {
    key: "avaliacao",
    topic: "Nossa identidade",
    question: "Como pedimos avaliação no Google, e quando não pedimos?",
    hint: "Momento certo e tom do convite.",
    placeholder:
      "Pedimos só depois de o paciente relatar melhora, com um convite curto. Nunca pedimos a quem está insatisfeito ou em crise de dor.",
  },
  {
    key: "cadencia_pos",
    topic: "Pós-atendimento e acompanhamento",
    question: "O que precisa acontecer nos dias 1, 3, 5 e 7 depois da consulta, e quem faz?",
    hint: "Um contato por dia da cadência, com responsável.",
    placeholder:
      "Dia 1 acolhimento e ajuda com exames (Jeiseane). Dias 3 e 5 dúvidas e decisão (Geisiele). Dia 7 fechamento ou novo prazo.",
  },
  {
    key: "em_tratamento",
    topic: "Pós-atendimento e acompanhamento",
    question: "Como falamos com quem já começou o tratamento e está em acompanhamento?",
    hint: "Frequência do contato e o que perguntamos.",
    placeholder:
      "A cada 15 dias perguntamos o que voltou a conseguir fazer, como está a dor e se as orientações estão sendo possíveis na rotina.",
  },
  {
    key: "falta",
    topic: "Pós-atendimento e acompanhamento",
    question: "O que fazemos quando o paciente falta ou remarca?",
    hint: "Quantas tentativas, em que tom e o que registramos.",
    placeholder:
      "No mesmo dia mandamos uma mensagem sem cobrança, oferecemos duas novas datas e registramos o motivo da falta.",
  },
];


/** Regras fixas de escrita: valem para todos os agentes, sempre. */
export const TONE_RULES =
  "Regras de escrita obrigatórias:\n" +
  "- Escreva como uma pessoa da equipe escreveria, não como um sistema. Nada de 'como uma inteligência artificial', " +
  "'posso ajudar em mais alguma coisa?', 'espero ter ajudado', 'segue abaixo' ou linguagem de robô.\n" +
  "- Frases curtas, português do Brasil correto, sem erro de concordância e sem gerundismo ('vou estar enviando').\n" +
  "- Empatia sem melodrama: reconheça a dor da pessoa em uma frase e siga para o que é útil.\n" +
  "- Educação sem submissão: nada de 'desculpe incomodar' repetido nem de excesso de 'por gentileza'.\n" +
  "- Nenhuma pressão: sem urgência artificial, sem 'última chance', sem culpa. O paciente pode dizer não.\n" +
  "- No máximo um emoji por mensagem, e só se combinar com o tom da casa.\n" +
  "- Nada de jargão técnico sem explicação e nada de promessa de cura ou de resultado.";
