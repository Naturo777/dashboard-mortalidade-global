# Os males da humanidade: os 5 maiores agentes de morte (2017–2023)

Dashboard interativo sobre as causas de morte que mais mataram no mundo nos 7 anos mais recentes com estimativas oficiais completas. Para cada agente há o contexto regional e social da alta ou da queda. Uma seção reúne soluções de bom custo-benefício e quanto governos e doadores investem nelas.

**Acesse:** https://naturo777.github.io/dashboard-mortalidade-global/

## Perguntas que o dashboard responde

- Quais causas mais mataram no mundo de 2017 a 2023 e como cada uma evoluiu?
- Onde a mortalidade é mais alta, comparando países pela taxa padronizada por idade?
- Por que cada agente sobe ou desce em cada região ou grupo de renda?
- Que intervenções funcionam, e quanto os governos investem em saúde?

## Os 5 agentes

Ranking pela soma das mortes de 2017 a 2023 nas estimativas da OMS:

| # | Agente | Categoria | Mortes 2017–2023 | 2017 → 2023 |
|---|---|---|---|---|
| 1 | Doença isquêmica do coração | Cardiovascular, crônica | 61,7 mi | +12,5% |
| 2 | AVC | Cardiovascular, crônica | 45,4 mi | +9,1% |
| 3 | DPOC | Respiratória crônica | 22,2 mi | +21,6% |
| 4 | Infecções respiratórias inferiores (pneumonias) | Transmissível | 18,2 mi | +0,2% |
| 5 | COVID-19 | Transmissível | 18,1 mi | pico de 9,4 mi em 2021 e −90% até 2023 |

## Principais achados

- Os 5 agentes somaram 38,7% das 60,8 milhões de mortes de 2023.
- As doenças cardiovasculares crescem em número absoluto no Leste Asiático, no Sul da Ásia e na África Subsaariana, com populações que crescem e envelhecem. Na Europa e na América do Norte o total cai.
- A taxa de mortalidade padronizada por idade dos países de renda baixa (1.850 por 100 mil em 2023) é mais que o dobro da dos países ricos (797).
- Em 2021 a taxa padronizada de COVID-19 nos países de renda baixa foi quase o triplo da dos países de renda alta.
- As pneumonias caíram em 2020–2021 com o distanciamento social e voltaram ao nível de 2019 em 2023.
- Em 2023 os governos de países de renda alta gastaram US$ 3.847 por pessoa em saúde. Os de renda baixa gastaram US$ 7,30, cerca de 527 vezes menos.
- Entre os países, gastar mais por pessoa acompanha uma mortalidade menor: a correlação de postos é de −0,84 em 2023.
- A ajuda internacional para saúde caiu 21% em 2025, para US$ 39,1 bilhões (IHME).

## Fontes

| Dado | Fonte |
|---|---|
| Mortes por causa, país e ano | OMS, [Global Health Estimates 2023](https://www.who.int/data/global-health-estimates), API `xmart-api-public.who.int/DEX_CMS/GHE_FULL` |
| Taxas padronizadas por idade (2019–2023) | Planilha de taxas por país da OMS (GHE 2023) |
| Gasto público em saúde | OMS, Global Health Expenditure Database, via [API do Banco Mundial](https://data.worldbank.org/indicator/SH.XPD.GHED.PC.CD) |
| Vacina pneumocócica, controle da hipertensão, combustível limpo | OMS, [Global Health Observatory](https://www.who.int/data/gho) |
| Contorno dos países | [Natural Earth](https://www.naturalearthdata.com/) 1:110m, domínio público |
| Números de investimento e de impacto das soluções | Relatórios da OMS, IHME e Gavi citados em cada cartão |

## Como funciona

```
scripts/etl.py      extrai (APIs da OMS e do Banco Mundial), limpa, transforma e carrega
docs/data/          dados.json (agregado) e mundo.geojson
docs/               dashboard estático: HTML, CSS e JavaScript com Chart.js
```

Etapas do ETL:

1. **Extração.** Paginação na API OData da OMS e nas APIs do Banco Mundial e do GHO, com cache em `data/raw/`.
2. **Limpeza.** Códigos ISO3, exclusão de agregados, valores ausentes e identificação dos grupos de renda, que chegam sem código ISO.
3. **Transformação.** Confere a cada execução que os 5 agentes continuam sendo os maiores e monta as séries por país, ano e agente.
4. **Carga.** JSON compacto (cerca de 360 KB) e GeoJSON simplificado.

O mapa é desenhado em SVG puro, sem biblioteca de mapas. A paleta dos agentes foi validada para daltonismo sobre o fundo escuro.

### Rodar localmente

```powershell
py -3.12 -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python scripts\etl.py
.venv\Scripts\python -m http.server 8000 --directory docs
```

## Limitações

- As estimativas da OMS são modeladas e podem diferir das mortes registradas, sobretudo em países com registro civil incompleto.
- Para 2017 e 2018 a planilha da OMS não traz a taxa padronizada por país. Nesses anos o mapa usa a taxa bruta.
- O total mundial é a soma de 183 países com estimativas.
- Os indicadores das soluções por grupo de renda são médias ponderadas pela população total, uma aproximação.

---
Projeto de portfólio de **Marcelo Falcão** · Analista de Dados
