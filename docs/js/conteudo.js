/* Textos do dashboard: contexto dos agentes e soluções, com fontes.
   Os números das séries vêm de dados.json; aqui ficam só fatos citados de relatórios. */

const REGIOES = {
  EAS: "Leste Asiático e Pacífico",
  ECS: "Europa e Ásia Central",
  LCN: "América Latina e Caribe",
  MEA: "Oriente Médio e Norte da África",
  NAC: "América do Norte",
  SAS: "Sul da Ásia",
  SSF: "África Subsaariana",
};

const RENDAS = { LIC: "Renda baixa", LMC: "Renda média-baixa", UMC: "Renda média-alta", HIC: "Renda alta" };

const CATEGORIAS = {
  "Doenças cardiovasculares": "Crônica, não transmissível",
  "Doenças respiratórias crônicas": "Crônica, não transmissível",
  "Infecções respiratórias": "Transmissível",
};

const CONTEXTO = {
  ihd: {
    porque: [
      "O número de mortes sobe porque a população cresce e envelhece, sobretudo na Ásia e na África, mesmo onde o risco por pessoa cai.",
      "Mais de três quartos das mortes cardiovasculares ocorrem em países de renda baixa e média, onde a atenção primária detecta tarde a doença.",
      "Nos países ricos a taxa padronizada por idade vem caindo, com menos tabagismo, estatinas e acesso a cateterismo e stents.",
      "Europa Oriental e Ásia Central têm as taxas mais altas: dieta salgada, álcool, tabaco e hipertensão pouco controlada.",
      "Em 2020–2021 a pandemia adiou consultas e cirurgias, e a COVID-19 também agrava infartos.",
    ],
    fonte: { nome: "OMS, nota sobre doenças cardiovasculares (jul/2025)", url: "https://www.who.int/news-room/fact-sheets/detail/cardiovascular-diseases-(cvds)" },
  },
  avc: {
    porque: [
      "A hipertensão é o principal motor: 1,4 bilhão de adultos têm pressão alta e 44% não sabem disso.",
      "O peso é maior no Leste Asiático e na África Subsaariana, onde o sal na dieta é alto e o tratamento contínuo é raro.",
      "Dois terços dos hipertensos vivem em países de renda baixa e média.",
      "Onde há controle da pressão e unidades de AVC, a mortalidade padronizada cai, mas o envelhecimento mantém o total em alta.",
    ],
    fonte: { nome: "OMS, nota sobre hipertensão (set/2025)", url: "https://www.who.int/news-room/fact-sheets/detail/hypertension" },
  },
  dpoc: {
    porque: [
      "Nos países ricos o tabaco responde por mais de 70% dos casos; nos de renda baixa e média, por 30% a 40%.",
      "Nesses países, a fumaça de lenha, carvão e esterco usados para cozinhar é um risco central, sobretudo para mulheres.",
      "Quase 90% das mortes por DPOC antes dos 70 anos ocorrem em países de renda baixa e média, onde a espirometria muitas vezes não existe.",
      "O total cresce com o envelhecimento e com a poluição do ar no Sul e no Leste da Ásia.",
    ],
    fonte: { nome: "OMS, nota sobre DPOC (jun/2026)", url: "https://www.who.int/news-room/fact-sheets/detail/chronic-obstructive-pulmonary-disease-(copd)" },
  },
  iri: {
    porque: [
      "Matam sobretudo crianças pequenas e idosos. As mortes infantis se concentram no Sul da Ásia e na África Subsaariana.",
      "Desnutrição, HIV, casas lotadas e fumaça de cozinha aumentam o risco.",
      "Só um terço das crianças com pneumonia bacteriana recebe o antibiótico de que precisa.",
      "A queda em 2020–2021 coincide com o distanciamento e as máscaras, que reduziram a circulação de outros vírus e bactérias respiratórias.",
      "A queda foi temporária: em 2023 as mortes voltaram ao nível de 2019. Onde as vacinas contra pneumococo e Hib chegaram, as mortes infantis caíram.",
    ],
    fonte: { nome: "OMS, nota sobre pneumonia em crianças (nov/2022)", url: "https://www.who.int/news-room/fact-sheets/detail/pneumonia" },
  },
  covid: {
    porque: [
      "Não existia antes de 2020 e, em 2021, foi a principal causa de morte no mundo.",
      "Em 2020 as mortes se espalharam por todas as regiões; em 2021 a variante Delta levou o Sul da Ásia a cerca de 2,4 milhões de mortes estimadas.",
      "As estimativas da OMS ficam bem acima das mortes notificadas, porque muitos países testavam e registravam pouco.",
      "A queda a partir de 2022 acompanha a vacinação em massa e a imunidade adquirida. O acesso às vacinas foi desigual: em 2021 a taxa padronizada nos países de renda baixa foi quase o triplo da dos países ricos.",
    ],
    fonte: { nome: "OMS, Global Health Estimates 2023", url: "https://www.who.int/data/global-health-estimates" },
  },
};

/* Soluções inteligentes: intervenção custo-efetiva + quanto se investe. */
const SOLUCOES = [
  {
    agentes: ["ihd", "avc"],
    titulo: "Controle da hipertensão na atenção primária",
    ideia: "Protocolos simples de tratamento, remédios baratos de dose fixa, medição da pressão por agentes de saúde e menos sal na comida industrializada (programa HEARTS da OMS).",
    indicador: { campo: "hipertensao_controlada", nome: "Hipertensos com pressão controlada", unidade: "%", nota: "adultos de 30 a 79 anos, padronizado por idade" },
    numeros: [
      { valor: "1 em 5", texto: "hipertensos tem a pressão controlada no mundo (2024)" },
      { valor: "13,5 mi", texto: "pessoas em tratamento por protocolo HEARTS em mais de 40 países de renda baixa e média desde 2017" },
      { valor: "76 mi", texto: "mortes evitadas até 2050 se metade dos hipertensos tivesse a pressão controlada (projeção da OMS)" },
      { valor: "US$ 100 bi", texto: "por ano economizados em gastos de saúde no mesmo cenário (projeção da OMS)" },
    ],
    fontes: [
      { nome: "OMS, relatório global sobre hipertensão 2025", url: "https://www.who.int/news/item/23-09-2025-uncontrolled-high-blood-pressure-puts-over-a-billion-people-at-risk" },
      { nome: "OMS, nota sobre hipertensão", url: "https://www.who.int/news-room/fact-sheets/detail/hypertension" },
    ],
  },
  {
    agentes: ["ihd", "avc", "dpoc"],
    titulo: "Pacote “Best Buys” contra doenças crônicas",
    ideia: "Impostos sobre tabaco, álcool e bebidas açucaradas, rótulos de advertência, proibição de gordura trans e tratamento de hipertensão e diabetes: as medidas de melhor custo-benefício da OMS.",
    numeros: [
      { valor: "US$ 3", texto: "a mais por pessoa por ano bastariam para implantar o pacote nos países de renda baixa e média" },
      { valor: "12 mi", texto: "vidas salvas até 2030 e 28 milhões de infartos e AVCs evitados" },
      { valor: "US$ 1 tri", texto: "em benefícios econômicos até 2030" },
      { valor: "60%", texto: "dos países desaceleraram a redução da mortalidade por doenças crônicas na última década" },
    ],
    fontes: [
      { nome: "OMS, “Saving lives, spending less” (set/2025)", url: "https://www.who.int/news/item/18-09-2025-who-urges-cost-effective-solutions-on-ncds-and-mental-health-amidst-slowing-progress" },
    ],
  },
  {
    agentes: ["dpoc"],
    titulo: "Fim do tabaco e cozinha limpa",
    ideia: "Imposto alto sobre cigarros, embalagens com advertência e ambientes livres de fumo; subsídio a gás, eletricidade e fogões limpos para quem cozinha com lenha ou carvão.",
    indicador: { campo: "combustivel_limpo", nome: "População que cozinha com combustível limpo", unidade: "%", nota: "gás, eletricidade, biogás ou etanol" },
    numeros: [
      { valor: "6,1 bi", texto: "pessoas cobertas por ao menos uma medida antitabaco da OMS (MPOWER)" },
      { valor: "15%", texto: "da população mundial tem imposto sobre tabaco no nível recomendado" },
      { valor: "2,1 bi", texto: "pessoas ainda cozinham com fogo aberto ou fogões poluentes" },
      { valor: "2,9 mi", texto: "mortes por ano (2021) causadas pela poluição do ar dentro de casa" },
    ],
    fontes: [
      { nome: "OMS, relatório sobre a epidemia global de tabaco 2025", url: "https://www.paho.org/en/news/23-6-2025-tobacco-control-efforts-protect-61-billion-people-whos-new-report" },
      { nome: "OMS, nota sobre poluição do ar doméstica (dez/2025)", url: "https://www.who.int/news-room/fact-sheets/detail/household-air-pollution-and-health" },
    ],
  },
  {
    agentes: ["iri"],
    titulo: "Vacinas, antibiótico barato e diagnóstico na comunidade",
    ideia: "Vacina pneumocócica e contra Hib no calendário infantil, amoxicilina oral distribuída por agentes comunitários e oxímetro de pulso para detectar casos graves.",
    indicador: { campo: "pcv3", nome: "Cobertura da vacina pneumocócica (3ª dose)", unidade: "%", nota: "crianças até 1 ano, estimativa OMS/UNICEF. A renda média-alta fica baixa porque a China (0%) não inclui a vacina no calendário público" },
    numeros: [
      { valor: "US$ 9 bi", texto: "prometidos à Gavi para 2026–2030, abaixo da meta de US$ 11,9 bilhões" },
      { valor: "740 mil", texto: "crianças menores de 5 anos morreram de pneumonia em 2019" },
      { valor: "1 em 3", texto: "crianças com pneumonia bacteriana recebe o antibiótico necessário" },
    ],
    fontes: [
      { nome: "Gavi, reposição de recursos (jun/2025)", url: "https://www.gavi.org/news/media-room/world-leaders-recommit-immunisation-amid-global-funding-shortfall" },
      { nome: "OMS, nota sobre pneumonia em crianças", url: "https://www.who.int/news-room/fact-sheets/detail/pneumonia" },
    ],
  },
  {
    agentes: ["covid"],
    titulo: "Vacinação em massa e vigilância de pandemias",
    ideia: "Compras conjuntas de vacinas, testes e oxigênio para países pobres (ACT-Accelerator e COVAX) e vigilância genômica para detectar variantes cedo.",
    numeros: [
      { valor: "13,1 bi", texto: "doses de vacina contra COVID-19 aplicadas no mundo até janeiro de 2023" },
      { valor: "~2 bi", texto: "doses entregues pelo COVAX a 146 economias até o fim do programa, em dez/2023" },
      { valor: "US$ 17,8 bi", texto: "comprometidos com o ACT-Accelerator em 2020–2021, contra um déficit de US$ 15,4 bilhões" },
    ],
    fontes: [
      { nome: "OMS, briefing ao Conselho Executivo (2023)", url: "https://apps.who.int/gb/COVID-19/pdf_files/2023/05_01/Item1.pdf" },
      { nome: "Gavi, COVAX", url: "https://www.gavi.org/covax" },
      { nome: "OMS, ACT-Accelerator", url: "https://www.who.int/initiatives/act-accelerator" },
    ],
  },
];

/* Investimento: o cenário geral do financiamento da saúde. */
const INVESTIMENTO = [
  { valor: "−21%", texto: "na ajuda internacional para a saúde em 2025: de US$ 49,6 bi para US$ 39,1 bi, o menor valor desde 2009", fonte: { nome: "IHME, Financing Global Health 2025", url: "https://www.healthdata.org/news-events/newsroom/news-releases/funding-lifesaving-global-health-programs-forecasted-reach-15" } },
  { valor: "2022", texto: "foi o ano em que o gasto público em saúde por pessoa caiu em todos os grupos de renda, depois do pico da pandemia", fonte: { nome: "OMS, Global Spending on Health 2024", url: "https://www.who.int/news/item/12-12-2024-new-who-report-reveals-governments-deprioritizing-health-spending" } },
  { valor: "4,5 bi", texto: "pessoas sem acesso a serviços básicos de saúde; 2 bilhões enfrentam dificuldade financeira por gastos com saúde", fonte: { nome: "OMS, Global Spending on Health 2024", url: "https://www.who.int/news/item/12-12-2024-new-who-report-reveals-governments-deprioritizing-health-spending" } },
];
