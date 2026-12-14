"""
ETL - Mortalidade no mundo (2017-2023): os 5 maiores agentes de morte,
contexto regional e investimento público em saúde.

Fontes (todas abertas):
  - OMS, Global Health Estimates 2023 (set/2026): mortes por causa, país e ano
      API: https://xmart-api-public.who.int/DEX_CMS/GHE_FULL
      Planilha de taxas padronizadas por idade 2000-2023 (para comparar países)
  - Banco Mundial / OMS (Global Health Expenditure Database): gasto público em saúde
      API: https://api.worldbank.org/v2/
  - OMS, Global Health Observatory: indicadores das soluções
      (vacina pneumocócica, controle da hipertensão, combustível limpo para cozinhar)
      API: https://ghoapi.azureedge.net/api/
  - Natural Earth (domínio público): contorno dos países

Etapas:
  1. Extração       APIs da OMS e do Banco Mundial, planilha da OMS, mapa
  2. Limpeza        códigos ISO, valores ausentes, agregados x países
  3. Transformação  ranking dos agentes, totais por região e renda
  4. Carga          docs/data/dados.json e docs/data/mundo.geojson

Uso:
    python scripts/etl.py
"""

from __future__ import annotations

import json
import time
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUT = ROOT / "docs" / "data"

ANOS = list(range(2017, 2024))  # 7 anos mais recentes com estimativas oficiais completas

# Os 5 maiores agentes de morte no mundo em 2017-2023 (soma das mortes no período, OMS).
# O ranking é conferido em ranking_agentes() a cada execução.
AGENTES = [
    {"id": "ihd", "ghe": 1130, "nome": "Doença isquêmica do coração", "grupo": "Doenças cardiovasculares"},
    {"id": "avc", "ghe": 1140, "nome": "Acidente vascular cerebral (AVC)", "grupo": "Doenças cardiovasculares"},
    {"id": "dpoc", "ghe": 1180, "nome": "Doença pulmonar obstrutiva crônica (DPOC)", "grupo": "Doenças respiratórias crônicas"},
    {"id": "iri", "ghe": 390, "nome": "Infecções respiratórias inferiores (pneumonias)", "grupo": "Infecções respiratórias"},
    {"id": "covid", "ghe": 395, "nome": "COVID-19", "grupo": "Infecções respiratórias"},
]
GHE_TODAS = 0

GHE_API = "https://xmart-api-public.who.int/DEX_CMS/GHE_FULL"
ASDR_URL = ("https://cdn.who.int/media/docs/default-source/gho-documents/global-health-estimates/"
            "age-standardized-death-rates-2000-2023_bycountry_2026-10-01.xlsx?sfvrsn=1330e53_1")
WB_API = "https://api.worldbank.org/v2"
GHO_API = "https://ghoapi.azureedge.net/api"
MAPA_URL = ("https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/"
            "ne_110m_admin_0_countries.geojson")

WB_GASTO = {
    "SH.XPD.GHED.GD.ZS": "pct_pib",        # gasto público em saúde, % do PIB
    "SH.XPD.GHED.PC.CD": "per_capita",     # gasto público em saúde por pessoa, US$ correntes
    "SH.XPD.GHED.GE.ZS": "pct_orcamento",  # % do gasto total do governo
}
# Os grupos de renda vêm sem código ISO3 na API; o id do agregado identifica cada um
WB_ID_GRUPO = {"XM": "LIC", "XN": "LMC", "XT": "UMC", "XD": "HIC", "1W": "WLD"}
WB_AGREGADOS = {"WLD": "Mundo", "LIC": "Renda baixa", "LMC": "Renda média-baixa",
                "UMC": "Renda média-alta", "HIC": "Renda alta"}


# ---------------------------------------------------------------- utilitários
def baixar_json(url: str, cache: Path) -> object:
    """Baixa uma vez e guarda em data/raw (reprodutível e gentil com as APIs)."""
    if cache.exists():
        return json.loads(cache.read_text(encoding="utf-8"))
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                dados = json.load(r)
            break
        except Exception:
            if tentativa == 3:
                raise
            time.sleep(5 * (tentativa + 1))
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(dados), encoding="utf-8")
    return dados


def baixar_arquivo(url: str, destino: Path) -> Path:
    if not destino.exists():
        destino.parent.mkdir(parents=True, exist_ok=True)
        urllib.request.urlretrieve(url, destino)
    return destino


# ---------------------------------------------------------------- 1. Extração
def extrair_ghe() -> pd.DataFrame:
    codigos = ",".join(str(c) for c in [GHE_TODAS, *[a["ghe"] for a in AGENTES]])
    partes = []
    for ano in ANOS:
        q = {
            "$filter": (f"DIM_SEX_CODE eq 'TOTAL' and DIM_AGEGROUP_CODE eq 'TOTAL' and DIM_YEAR_CODE eq {ano}"
                        f" and DIM_GHECAUSE_CODE in ({codigos})"),
            "$select": "DIM_COUNTRY_CODE,DIM_YEAR_CODE,DIM_GHECAUSE_CODE,VAL_DTHS_COUNT_NUMERIC,"
                       "VAL_DTHS_RATE100K_NUMERIC,ATTR_POPULATION_NUMERIC",
            "$top": "50000",
        }
        print(f"OMS GHE {ano} ...")
        dados = baixar_json(f"{GHE_API}?{urllib.parse.urlencode(q)}", RAW / f"ghe_{ano}.json")
        partes.extend(dados["value"])
    return pd.DataFrame(partes).rename(columns={
        "DIM_COUNTRY_CODE": "iso3", "DIM_YEAR_CODE": "ano", "DIM_GHECAUSE_CODE": "ghe",
        "VAL_DTHS_COUNT_NUMERIC": "mortes", "VAL_DTHS_RATE100K_NUMERIC": "taxa_bruta",
        "ATTR_POPULATION_NUMERIC": "populacao"})


def extrair_ghe_ranking() -> pd.Series:
    """Soma 2017-2023 das causas 'ranqueáveis', para conferir que os 5 agentes são os maiores."""
    total = pd.Series(dtype=float)
    for ano in ANOS:
        linhas, pular = [], 0
        while True:
            q = {"$filter": (f"DIM_SEX_CODE eq 'TOTAL' and DIM_AGEGROUP_CODE eq 'TOTAL' and "
                             f"DIM_YEAR_CODE eq {ano} and FLAG_RANKABLE eq 1"),
                 "$select": "DIM_GHECAUSE_CODE,DIM_GHECAUSE_TITLE,VAL_DTHS_COUNT_NUMERIC",
                 "$top": "50000", "$skip": str(pular)}
            v = baixar_json(f"{GHE_API}?{urllib.parse.urlencode(q)}", RAW / f"ghe_rank_{ano}_{pular}.json")["value"]
            linhas += v
            pular += len(v)
            if len(v) < 50000:
                break
        df = pd.DataFrame(linhas)
        total = total.add(df.groupby("DIM_GHECAUSE_CODE")["VAL_DTHS_COUNT_NUMERIC"].sum(), fill_value=0)
    return total.sort_values(ascending=False)


def extrair_asdr() -> pd.DataFrame:
    arq = baixar_arquivo(ASDR_URL, RAW / "who_asdr_2000_2023.xlsx")
    codigos = {GHE_TODAS, *[a["ghe"] for a in AGENTES]}
    partes = []
    for ano in [a for a in ANOS if a >= 2019]:  # a planilha traz 2019-2023 ano a ano
        bruto = pd.read_excel(arq, sheet_name=f"ASDR {ano}", header=None)
        iso = bruto.iloc[7, 7:]
        linhas = bruto[(bruto[0] == "Persons") & (bruto[1].isin(codigos))]
        for _, l in linhas.iterrows():
            for col, cod in iso.items():
                if isinstance(cod, str) and len(cod) == 3:
                    partes.append({"iso3": cod, "ano": ano, "ghe": int(l[1]), "taxa_padronizada": l[col]})
    df = pd.DataFrame(partes)
    df["taxa_padronizada"] = pd.to_numeric(df["taxa_padronizada"], errors="coerce")
    return df.dropna()


def extrair_banco_mundial() -> tuple[pd.DataFrame, pd.DataFrame]:
    paises = baixar_json(f"{WB_API}/country?format=json&per_page=400", RAW / "wb_paises.json")[1]
    meta = pd.DataFrame([{
        "iso3": p["id"], "iso2": p["iso2Code"], "nome_en": p["name"],
        "regiao": p["region"]["id"], "renda": p["incomeLevel"]["id"],
    } for p in paises if p["region"]["value"] != "Aggregates"])

    series = []
    for codigo, nome in WB_GASTO.items():
        url = f"{WB_API}/country/all/indicator/{codigo}?format=json&date={ANOS[0]}:{ANOS[-1]}&per_page=20000"
        dados = baixar_json(url, RAW / f"wb_{codigo}.json")[1]
        series.append(pd.DataFrame([{
            "iso3": d["countryiso3code"] or WB_ID_GRUPO.get(d["country"]["id"], ""), "ano": int(d["date"]),
            nome: d["value"]} for d in dados if d["value"] is not None]))
    gasto = series[0]
    for s in series[1:]:
        gasto = gasto.merge(s, on=["iso3", "ano"], how="outer")
    return meta, gasto


def extrair_gho(indicador: str, filtro_dim1: str | None = None) -> pd.DataFrame:
    url = f"{GHO_API}/{indicador}?$filter=SpatialDimType%20eq%20%27COUNTRY%27"
    v = baixar_json(url, RAW / f"gho_{indicador}.json")["value"]
    df = pd.DataFrame(v)
    if filtro_dim1:
        df = df[df["Dim1"] == filtro_dim1]
    return df.rename(columns={"SpatialDim": "iso3", "TimeDim": "ano", "NumericValue": "valor"})[["iso3", "ano", "valor"]].dropna()


def extrair_mapa() -> dict:
    arq = baixar_arquivo(MAPA_URL, RAW / "ne_110m_admin_0_countries.geojson")
    return json.loads(arq.read_text(encoding="utf-8"))


# ------------------------------------------------- 2/3. Limpeza e transformação
def arredondar(coords, casas=2):
    if isinstance(coords[0], (int, float)):
        return [round(coords[0], casas), round(coords[1], casas)]
    return [arredondar(c, casas) for c in coords]


def preparar_mapa(geo: dict) -> dict:
    feats = []
    for f in geo["features"]:
        p = f["properties"]
        iso = p.get("ISO_A3") if p.get("ISO_A3") not in (None, "-99") else p.get("ADM0_A3")
        if iso == "ATA":  # Antártida não tem população nem estimativas
            continue
        g = f["geometry"]
        feats.append({"type": "Feature", "properties": {"iso3": iso},
                      "geometry": {"type": g["type"], "coordinates": arredondar(g["coordinates"])}})
    return {"type": "FeatureCollection", "features": feats}


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    ranking = extrair_ghe_ranking()
    top5 = list(ranking.index[:5])
    esperados = [a["ghe"] for a in AGENTES]
    print("Top 5 da OMS (2017-2023):", top5)
    if sorted(top5) != sorted(esperados):
        print("ATENÇÃO: o ranking mudou; revise a lista AGENTES.")

    ghe = extrair_ghe()
    asdr = extrair_asdr()
    meta, gasto = extrair_banco_mundial()
    pcv3 = extrair_gho("PCV3")
    hipert = extrair_gho("NCD_HYP_CONTROL_A", "SEX_BTSX")
    limpo = extrair_gho("PHE_HHAIR_PROP_POP_CLEAN_FUELS", "RESIDENCEAREATYPE_TOTL")

    # Só países com estimativas da OMS e metadados do Banco Mundial
    paises = meta[meta["iso3"].isin(ghe["iso3"].unique())].sort_values("iso3").reset_index(drop=True)
    idx = {iso: i for i, iso in enumerate(paises["iso3"])}
    cod_agente = {GHE_TODAS: 0, **{a["ghe"]: i + 1 for i, a in enumerate(AGENTES)}}

    ghe = ghe[ghe["iso3"].isin(idx)]
    mortes = [[idx[r.iso3], int(r.ano), cod_agente[int(r.ghe)], round(float(r.mortes or 0), 1)]
              for r in ghe.itertuples()]
    pop = ghe[ghe["ghe"] == GHE_TODAS][["iso3", "ano", "populacao"]].drop_duplicates()
    populacao = [[idx[r.iso3], int(r.ano), int(r.populacao)] for r in pop.itertuples()]

    asdr = asdr[asdr["iso3"].isin(idx)]
    taxas = [[idx[r.iso3], int(r.ano), cod_agente[int(r.ghe)], round(float(r.taxa_padronizada), 2)]
             for r in asdr.itertuples()]

    g_pais = gasto[gasto["iso3"].isin(idx)]
    gasto_paises = [[idx[r.iso3], int(r.ano),
                     None if pd.isna(r.pct_pib) else round(r.pct_pib, 2),
                     None if pd.isna(r.per_capita) else round(r.per_capita, 1),
                     None if pd.isna(r.pct_orcamento) else round(r.pct_orcamento, 2)]
                    for r in g_pais.itertuples()]
    g_agr = gasto[gasto["iso3"].isin(WB_AGREGADOS)]
    def limpo_num(v, casas=2):
        return None if pd.isna(v) else round(float(v), casas)

    gasto_grupos = {cod: {int(r.ano): {"pct_pib": limpo_num(r.pct_pib), "per_capita": limpo_num(r.per_capita, 1),
                                        "pct_orcamento": limpo_num(r.pct_orcamento)}
                          for r in g_agr[g_agr["iso3"] == cod].itertuples()} for cod in WB_AGREGADOS}

    def serie(df, anos=None):
        df = df[df["iso3"].isin(idx)]
        if anos:
            df = df[df["ano"].isin(anos)]
        return [[idx[r.iso3], int(r.ano), round(float(r.valor), 1)] for r in df.itertuples()]

    mapa = preparar_mapa(extrair_mapa())
    (OUT / "mundo.geojson").write_text(json.dumps(mapa, separators=(",", ":")), encoding="utf-8")

    dados = {
        "meta": {
            "anos": ANOS,
            "gerado_em": date.today().isoformat(),
            "fontes": {
                "mortes": "OMS, Global Health Estimates 2023 (publicado em set/2026)",
                "gasto": "OMS, Global Health Expenditure Database, via Banco Mundial",
                "solucoes": "OMS, Global Health Observatory",
                "mapa": "Natural Earth (domínio público)",
            },
            "ranking_mortes_2017_2023": {str(int(k)): round(float(v)) for k, v in ranking.head(8).items()},
        },
        "agentes": AGENTES,
        "paises": paises[["iso3", "iso2", "nome_en", "regiao", "renda"]].values.tolist(),
        "colunas_mortes": ["pais", "ano", "agente(0=todas)", "mortes"],
        "mortes": mortes,
        "populacao": populacao,
        "taxas_padronizadas": taxas,
        "gasto_paises": gasto_paises,
        "gasto_grupos": gasto_grupos,
        "nomes_grupos": WB_AGREGADOS,
        "pcv3": serie(pcv3, list(range(2017, 2026))),
        "hipertensao_controlada": serie(hipert[hipert["ano"] == hipert["ano"].max()]),  # só há a estimativa de 2019
        "combustivel_limpo": serie(limpo, list(range(2017, 2026))),
    }
    destino = OUT / "dados.json"
    destino.write_text(json.dumps(dados, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                       encoding="utf-8")
    print(f"Gerado {destino.relative_to(ROOT)} ({destino.stat().st_size / 1024:,.0f} KB), "
          f"{len(paises)} países")

    mundo = ghe.groupby(["ano", "ghe"])["mortes"].sum().unstack() / 1e6
    print(mundo.round(2).to_string())


if __name__ == "__main__":
    main()
