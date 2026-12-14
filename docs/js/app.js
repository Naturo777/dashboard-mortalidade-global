/* Dashboard: Mortalidade no mundo, 2017–2023 */
(() => {
  "use strict";

  // ---------------------------------------------------------- paleta
  // Validada com validate_palette.js --mode dark --surface #1e1f22 (todas as verificações passam)
  const COR_AGENTE = ["#e76624", "#338ced", "#d28e05", "#00a888", "#9887ef"];
  const CURTO = ["Coração", "AVC", "DPOC", "Pneumonias", "COVID-19"];
  // Sequencial laranja (um só matiz, escuro → claro sobre fundo escuro)
  // O primeiro degrau ficou mais claro: antes (#4a2c12) quase se confundia com o painel e com "sem dado"
  const RAMPA = ["#653a14", "#844a10", "#a6590d", "#cc6e10", "#f08c22", "#ffb45e", "#ffd8a6"];
  const TEXTO_ESCURO_A_PARTIR = 3; // do degrau 3 em diante o texto escuro tem contraste maior que 4,5:1
  // "Peso de ..." com o artigo certo
  const PESO_DE = ["Peso das doenças do coração", "Peso do AVC", "Peso da DPOC", "Peso das pneumonias", "Peso da COVID-19"];
  const ANO_COVID = 2020;
  // Grupos de renda são ordinais: degraus do mesmo laranja
  const COR_RENDA = { LIC: "#ffd8a6", LMC: "#ffb45e", UMC: "#f08c22", HIC: "#b35f0e" };
  const TINTA = "#ececed", TINTA2 = "#a3a5aa", TINTA3 = "#7c7f86", GRADE = "#2c2e33", PAINEL = "#1e1f22";

  // ---------------------------------------------------------- formatação
  const nf = (d = 0) => new Intl.NumberFormat("pt-BR", { maximumFractionDigits: d, minimumFractionDigits: d });
  const fmtMortes = (n) => {
    if (n == null || isNaN(n)) return "–";
    if (n >= 1e6) return nf(2).format(n / 1e6) + " mi";
    if (n >= 1e4) return nf(0).format(n / 1e3) + " mil";
    if (n >= 1e3) return nf(1).format(n / 1e3) + " mil";
    return nf(0).format(n);
  };
  const fmtEixo = (v) => (v >= 1e6 ? nf(0).format(v / 1e6) + " mi" : v >= 1e3 ? nf(0).format(v / 1e3) + " mil" : nf(0).format(v));
  const fmtPop = (v) => (v >= 1e9 ? nf(2).format(v / 1e9) + " bi" : v >= 1e6 ? nf(1).format(v / 1e6) + " mi" : nf(0).format(v / 1e3) + " mil");
  const fmtPct = (x, d = 0) => (x > 0 ? "+" : x < 0 ? "−" : "") + nf(d).format(Math.abs(x)) + "%";
  const fmtUS = (x) => (x == null ? "–" : "US$ " + (x >= 100 ? nf(0).format(x) : nf(1).format(x)));
  const nomesPais = (() => {
    try { return new Intl.DisplayNames(["pt-BR"], { type: "region" }); } catch { return null; }
  })();

  // ---------------------------------------------------------- estado
  const estado = { ano: 2023, agente: 0, regiao: "", pais: null };
  let D, GEO, paises, ANOS, A;
  const graficos = {};

  // ---------------------------------------------------------- carga
  Promise.all([
    fetch("data/dados.json").then((r) => r.json()),
    fetch("data/mundo.geojson").then((r) => r.json()),
  ]).then(([dados, geo]) => {
    D = dados; GEO = geo;
    if (typeof Chart === "undefined") throw new Error("a biblioteca de gráficos (Chart.js) não carregou. Verifique a conexão e recarregue a página");
    preparar();
    montarFiltros();
    configurarChart();
    desenharMapaBase();
    montarAgentes();
    montarSolucoes();
    montarSobre();
    atualizar();
  }).catch((e) => {
    document.getElementById("conteudo").textContent = "Não foi possível carregar os dados: " + e.message;
  });

  // Índices: M[agente][ano] = Float64Array por país; POP[ano] = Float64Array por país
  let M, POP, TP, GASTO;
  function preparar() {
    ANOS = D.meta.anos;
    A = D.agentes;
    paises = D.paises.map(([iso3, iso2, nomeEn, regiao, renda], i) => ({
      i, iso3, regiao, renda,
      nome: (nomesPais && iso2 && nomesPais.of(iso2)) || nomeEn,
    }));
    const n = paises.length;
    const vazio = () => Object.fromEntries(ANOS.map((a) => [a, new Float64Array(n).fill(NaN)]));
    M = [0, 1, 2, 3, 4, 5].map(vazio);
    D.mortes.forEach(([p, ano, a, v]) => { M[a][ano][p] = v; });
    POP = vazio();
    D.populacao.forEach(([p, ano, v]) => { POP[ano][p] = v; });
    TP = {}; // taxas padronizadas por idade, 2019+
    D.taxas_padronizadas.forEach(([p, ano, a, v]) => {
      ((TP[a] ??= {})[ano] ??= new Float64Array(n).fill(NaN))[p] = v;
    });
    GASTO = {};
    D.gasto_paises.forEach(([p, ano, pib, pc, orc]) => { (GASTO[ano] ??= [])[p] = { pib, pc, orc }; });
    estado.ano = ANOS[ANOS.length - 1];
  }

  const noEscopo = (p) =>
    estado.pais != null ? p.i === estado.pais : !estado.regiao || p.regiao === estado.regiao;
  const nomeEscopo = () =>
    estado.pais != null ? paises[estado.pais].nome : estado.regiao ? REGIOES[estado.regiao] : "Mundo";

  function soma(arr, filtro = noEscopo) {
    let s = 0;
    for (const p of paises) if (filtro(p) && !isNaN(arr[p.i])) s += arr[p.i];
    return s;
  }
  const mortesEm = (a, ano, filtro) => soma(M[a][ano], filtro);
  const popEm = (ano, filtro) => soma(POP[ano], filtro);

  // ---------------------------------------------------------- filtros
  function montarFiltros() {
    const fAno = document.getElementById("fAno");
    ANOS.slice().reverse().forEach((a) => fAno.add(new Option(a, a)));
    const fAg = document.getElementById("fAgente");
    A.forEach((a, i) => fAg.add(new Option(a.nome, i + 1)));
    const fReg = document.getElementById("fRegiao");
    Object.entries(REGIOES).forEach(([c, n]) => fReg.add(new Option(n, c)));
    fAno.value = estado.ano;

    fAno.addEventListener("change", () => { estado.ano = +fAno.value; atualizar(); });
    fAg.addEventListener("change", () => { estado.agente = +fAg.value; atualizar(); });
    fReg.addEventListener("change", () => { estado.regiao = fReg.value; estado.pais = null; atualizar(); });
    document.getElementById("filtros").addEventListener("reset", () => {
      Object.assign(estado, { ano: ANOS[ANOS.length - 1], agente: 0, regiao: "", pais: null });
      setTimeout(() => { fAno.value = estado.ano; atualizar(); });
    });

    document.querySelectorAll(".btn-tabela").forEach((b) => {
      b.setAttribute("aria-pressed", "false");
      b.addEventListener("click", () => {
        const alvo = document.getElementById(b.dataset.tabela);
        const abrir = alvo.hidden;
        alvo.hidden = !abrir;
        b.setAttribute("aria-pressed", String(abrir));
        b.textContent = abrir ? "Gráfico" : "Tabela";
        const graf = b.closest(".painel").querySelector(".grafico");
        if (graf) graf.hidden = abrir;
      });
    });
  }

  // ---------------------------------------------------------- Chart.js
  function configurarChart() {
    Chart.defaults.color = TINTA2;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.font.size = 12;
    Chart.defaults.borderColor = GRADE;
    Chart.defaults.animation.duration = 300;
    Chart.defaults.maintainAspectRatio = false;
    Object.assign(Chart.defaults.plugins.tooltip, {
      backgroundColor: "#0d0e0f", borderColor: "#34363b", borderWidth: 1, titleColor: TINTA,
      bodyColor: TINTA, padding: 10, cornerRadius: 6, boxPadding: 4, usePointStyle: true,
    });
    Chart.defaults.plugins.legend.labels.usePointStyle = true;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.color = TINTA;
  }

  // Valor na ponta das barras horizontais
  const rotuloNaPonta = {
    id: "rotuloNaPonta",
    afterDatasetsDraw(chart, _a, opt) {
      if (!opt || !opt.formatar) return;
      const { ctx } = chart;
      ctx.save();
      ctx.font = "600 12px " + Chart.defaults.font.family;
      ctx.fillStyle = TINTA;
      ctx.textBaseline = "middle";
      chart.getDatasetMeta(0).data.forEach((bar, i) => {
        const v = chart.data.datasets[0].data[i];
        ctx.fillText(opt.formatar(v), bar.x + 6, bar.y);
      });
      ctx.restore();
    },
  };

  // Nome de cada série na ponta da linha, empurrando rótulos que colidem
  const nomeNaPonta = {
    id: "nomeNaPonta",
    afterDatasetsDraw(chart, _a, opt) {
      if (!opt || !opt.ativo) return;
      const { ctx, chartArea } = chart;
      const itens = [];
      chart.data.datasets.forEach((ds, i) => {
        const meta = chart.getDatasetMeta(i);
        if (meta.hidden || !meta.data.length) return;
        const pt = meta.data[meta.data.length - 1];
        itens.push({ y: pt.y, x: pt.x, texto: ds.label, cor: ds.borderColor, alfa: ds.borderWidth > 2 || !opt.foco ? 1 : 0.55 });
      });
      itens.sort((a, b) => a.y - b.y);
      for (let i = 1; i < itens.length; i++) if (itens[i].y - itens[i - 1].y < 14) itens[i].y = itens[i - 1].y + 14;
      const excesso = itens.length ? itens[itens.length - 1].y - chartArea.bottom : 0;
      if (excesso > 0) itens.forEach((it) => (it.y -= excesso));
      ctx.save();
      ctx.font = "12px " + Chart.defaults.font.family;
      ctx.textBaseline = "middle";
      itens.forEach((it) => {
        ctx.globalAlpha = it.alfa;
        ctx.fillStyle = it.cor;
        ctx.beginPath(); ctx.arc(it.x + 10, it.y, 3.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = TINTA;
        ctx.fillText(it.texto, it.x + 18, it.y);
      });
      ctx.restore();
    },
  };

  function criarOuAtualizar(id, config) {
    if (graficos[id]) {
      graficos[id].data = config.data;
      graficos[id].options = config.options;
      graficos[id].update();
    } else {
      graficos[id] = new Chart(document.getElementById(id), config);
    }
    return graficos[id];
  }

  function tabelaHTML(alvo, cab, linhas) {
    const el = typeof alvo === "string" ? document.getElementById(alvo) : alvo;
    el.textContent = "";
    const t = document.createElement("table");
    const th = t.createTHead().insertRow();
    cab.forEach((c) => { const x = document.createElement("th"); x.textContent = c; th.appendChild(x); });
    const tb = t.createTBody();
    linhas.forEach((l) => { const r = tb.insertRow(); l.forEach((c) => { r.insertCell().textContent = c; }); });
    el.appendChild(t);
  }

  // ---------------------------------------------------------- tooltip HTML (mapa e calor)
  const tip = document.getElementById("tip");
  function mostrarTip(ev, titulo, linhas) {
    tip.textContent = "";
    const b = document.createElement("b"); b.textContent = titulo; tip.appendChild(b);
    linhas.forEach((l) => { const s = document.createElement("div"); s.textContent = l; tip.appendChild(s); });
    tip.hidden = false;
    moverTip(ev);
  }
  function moverTip(ev) {
    const w = tip.offsetWidth, h = tip.offsetHeight;
    let x = ev.clientX + 14, y = ev.clientY + 14;
    if (x + w > innerWidth - 8) x = ev.clientX - w - 14;
    if (y + h > innerHeight - 8) y = ev.clientY - h - 14;
    tip.style.left = x + "px"; tip.style.top = y + "px";
  }
  const esconderTip = () => { tip.hidden = true; };

  // ---------------------------------------------------------- mapa
  const LAT_N = 84, LAT_S = -57, W = 960, H = Math.round((W * (LAT_N - LAT_S)) / 360);
  const proj = ([lon, lat]) => [((lon + 180) / 360) * W, ((LAT_N - Math.max(LAT_S, Math.min(LAT_N, lat))) / (LAT_N - LAT_S)) * H];
  const caminhos = {};
  function desenharMapaBase() {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    // "sem dado" em hachura: não se confunde com o tom mais escuro da escala
    const defs = document.createElementNS(ns, "defs");
    const pat = document.createElementNS(ns, "pattern");
    pat.setAttribute("id", "semDado"); pat.setAttribute("width", "4"); pat.setAttribute("height", "4");
    pat.setAttribute("patternUnits", "userSpaceOnUse"); pat.setAttribute("patternTransform", "rotate(45)");
    const fundoPat = document.createElementNS(ns, "rect");
    fundoPat.setAttribute("width", "4"); fundoPat.setAttribute("height", "4"); fundoPat.setAttribute("fill", "#26282c");
    const linha = document.createElementNS(ns, "rect");
    linha.setAttribute("width", "1.4"); linha.setAttribute("height", "4"); linha.setAttribute("fill", "#4a4d54");
    pat.append(fundoPat, linha); defs.appendChild(pat); svg.appendChild(defs);
    const indice = Object.fromEntries(paises.map((p) => [p.iso3, p]));
    const anel = (r) => r.map((c, k) => (k ? "L" : "M") + proj(c).map((v) => v.toFixed(1)).join(",")).join("") + "Z";
    GEO.features.forEach((f) => {
      const g = f.geometry;
      const polys = g.type === "Polygon" ? [g.coordinates] : g.coordinates;
      const path = document.createElementNS(ns, "path");
      path.setAttribute("d", polys.map((pl) => pl.map(anel).join("")).join(""));
      const p = indice[f.properties.iso3];
      if (p) {
        caminhos[p.i] = path;
        path.addEventListener("mousemove", (ev) => {
          const v = valorMapa(p.i);
          const ext = [];
          ext.push(isNaN(v.taxa) ? "Sem estimativa" : nf(1).format(v.taxa) + " mortes por 100 mil" + (v.padronizada ? " (padronizada por idade)" : " (taxa bruta)"));
          if (!isNaN(v.mortes)) ext.push(fmtMortes(v.mortes) + " mortes em " + estado.ano);
          ext.push(REGIOES[p.regiao] + " · " + (RENDAS[p.renda] || "renda não classificada"));
          ext.push(estado.pais === p.i ? "Clique para voltar ao mundo" : "Clique para ver só este país");
          mostrarTip(ev, p.nome, ext);
        });
        path.addEventListener("mouseleave", esconderTip);
        path.addEventListener("click", () => escolherPais(p));
      } else {
        path.classList.add("sem-dado");
      }
      svg.appendChild(path);
    });
    const box = document.getElementById("mapa");
    box.style.aspectRatio = `${W} / ${H}`;
    box.appendChild(svg);
  }

  // Clicar num país fora da região filtrada limpa a região (antes o filtro continuava mostrando a outra)
  function escolherPais(p) {
    estado.pais = estado.pais === p.i ? null : p.i;
    if (estado.pais != null && estado.regiao && p.regiao !== estado.regiao) estado.regiao = "";
    atualizar();
  }
  const covidAntes = () => estado.agente === 5 && estado.ano < ANO_COVID;

  function valorMapa(i) {
    const a = estado.agente, ano = estado.ano;
    const padronizada = !!(TP[a] && TP[a][ano]);
    const mortes = M[a][ano][i];
    const taxa = padronizada ? TP[a][ano][i] : (mortes / POP[ano][i]) * 1e5;
    return { taxa, mortes, padronizada };
  }

  function quantis(vals, k) {
    const s = vals.filter((v) => !isNaN(v)).sort((a, b) => a - b);
    return Array.from({ length: k - 1 }, (_, j) => s[Math.floor(((j + 1) / k) * (s.length - 1))]);
  }

  function atualizarMapa() {
    const valores = paises.map((p) => valorMapa(p.i).taxa);
    const cortes = quantis(valores, RAMPA.length);
    const classe = (v) => { let c = 0; while (c < cortes.length && v > cortes[c]) c++; return c; };
    paises.forEach((p) => {
      const el = caminhos[p.i];
      if (!el) return;
      const v = valores[p.i];
      el.classList.toggle("sem-dado", isNaN(v) || v === 0 && estado.agente === 5 && estado.ano < 2020);
      el.style.fill = isNaN(v) ? "" : RAMPA[classe(v)];
      el.classList.toggle("selecionado", estado.pais === p.i);
      el.classList.toggle("fora", !!estado.regiao && p.regiao !== estado.regiao);
    });
    document.getElementById("mapa").classList.toggle("com-regiao", !!estado.regiao);

    const ag = estado.agente ? A[estado.agente - 1].nome : "Todas as causas";
    const pad = valorMapa(0).padronizada;
    document.getElementById("tituloMapa").textContent = `Mortes por 100 mil habitantes · ${ag}`;
    document.getElementById("tagMapa").textContent = estado.pais != null ? "País: " + paises[estado.pais].nome : String(estado.ano);
    document.getElementById("notaMapa").textContent = covidAntes()
      ? `A COVID-19 surgiu no fim de 2019: a OMS só estima mortes pela doença a partir de ${ANO_COVID}. Escolha outro ano ou outro agente.`
      : pad
      ? "Taxa padronizada por idade: compara países com estruturas etárias diferentes. Cores em 7 faixas com o mesmo número de países. Clique em um país para filtrar."
      : "Para 2017 e 2018 a OMS só publica a taxa bruta por país (sem padronizar por idade); países mais envelhecidos aparecem mais claros. Clique em um país para filtrar.";

    // Legenda em degraus, igual ao mapa: cada caixa é uma faixa, com o valor onde ela começa
    const esc = document.getElementById("escala");
    esc.textContent = "";
    const validos = valores.filter((v) => !isNaN(v));
    if (!covidAntes() && validos.length) {
      const limites = [Math.min(...validos), ...cortes];
      const fmtLim = (v) => (v < 10 ? nf(1).format(v) : nf(0).format(v));
      const degraus = document.createElement("span"); degraus.className = "degraus";
      RAMPA.forEach((c, k) => {
        const d = document.createElement("span");
        const sw = document.createElement("i"); sw.style.background = c;
        const t = document.createElement("small"); t.textContent = (k ? "> " : "") + fmtLim(limites[k]);
        d.append(sw, t); degraus.appendChild(d);
      });
      esc.appendChild(degraus);
    }
    const sd = document.createElement("span"); sd.className = "sd";
    sd.appendChild(document.createElement("i")); sd.append("sem dado");
    esc.appendChild(sd);
  }

  // ---------------------------------------------------------- KPIs
  function atualizarKPIs() {
    const { ano, agente } = estado;
    const m = mortesEm(agente, ano), pop = popEm(ano);
    const ref = ano > ANOS[0] ? ano - 1 : null;
    document.getElementById("kMortes").textContent = fmtMortes(m);
    const notaM = document.getElementById("kMortesNota");
    notaM.textContent = "";
    if (ref) {
      const mAnt = mortesEm(agente, ref);
      if (mAnt > 0) {
        const v = ((m - mAnt) / mAnt) * 100;
        const s = document.createElement("span"); s.className = v > 0 ? "sobe" : "desce";
        s.textContent = (v > 0 ? "▲ " : "▼ ") + fmtPct(v, 1);
        notaM.append(s, ` vs ${ref} · ${nomeEscopo()}`);
      } else notaM.textContent = nomeEscopo();
    } else notaM.textContent = nomeEscopo();

    document.getElementById("kTaxa").textContent = pop ? nf(1).format((m / pop) * 1e5) : "–";
    document.getElementById("kTaxaNota").textContent = "taxa bruta · " + fmtPop(pop) + " de habitantes";

    const total = mortesEm(0, ano);
    let cinco = 0; for (let a = 1; a <= 5; a++) cinco += mortesEm(a, ano);
    const pesoEl = document.getElementById("kPeso");
    const pesoNome = pesoEl.previousElementSibling;
    if (agente) {
      pesoNome.textContent = PESO_DE[agente - 1];
      pesoEl.textContent = nf(1).format((m / total) * 100) + "%";
    } else {
      pesoNome.textContent = "Peso dos 5 agentes";
      pesoEl.textContent = nf(1).format((cinco / total) * 100) + "%";
    }

    // Gasto público: agregado oficial para o mundo; média ponderada pela população para região ou país
    const g = gastoEscopo(ano);
    document.getElementById("kGasto").textContent = g.pc != null ? fmtUS(g.pc) : "–";
    document.getElementById("kGastoNota").textContent = g.pc != null
      ? `por pessoa em ${g.ano}` + (g.pib != null ? ` · ${nf(1).format(g.pib)}% do PIB` : "")
      : "sem dado para este recorte";
  }

  function gastoEscopo(ano) {
    for (let a = ano; a >= ANOS[0]; a--) {
      if (estado.pais == null && !estado.regiao) {
        const w = D.gasto_grupos.WLD[a];
        if (w && w.per_capita != null) return { ano: a, pc: w.per_capita, pib: w.pct_pib };
        continue;
      }
      const lin = GASTO[a] || [];
      let sp = 0, sw = 0, sb = 0, swb = 0;
      paises.forEach((p) => {
        const g = lin[p.i]; const w = POP[Math.min(a, ANOS[ANOS.length - 1])][p.i];
        if (!noEscopo(p) || !g || isNaN(w)) return;
        if (g.pc != null) { sp += g.pc * w; sw += w; }
        if (g.pib != null) { sb += g.pib * w; swb += w; }
      });
      if (sw) return { ano: a, pc: sp / sw, pib: swb ? sb / swb : null };
    }
    return { pc: null };
  }

  // ---------------------------------------------------------- ranking
  function atualizarRanking() {
    const { ano } = estado;
    const itens = A.map((a, k) => ({ k, nome: CURTO[k], completo: a.nome, v: mortesEm(k + 1, ano) }))
      .sort((x, y) => y.v - x.v);
    const max = Math.max(...itens.map((i) => i.v));
    criarOuAtualizar("cRanking", {
      type: "bar",
      data: {
        labels: itens.map((i) => i.nome),
        datasets: [{
          data: itens.map((i) => i.v),
          backgroundColor: itens.map((i) => COR_AGENTE[i.k] + (estado.agente && estado.agente - 1 !== i.k ? "55" : "")),
          borderRadius: 4, borderSkipped: "start", maxBarThickness: 22, categoryPercentage: 0.8, barPercentage: 0.9,
        }],
      },
      options: {
        indexAxis: "y",
        layout: { padding: { right: 70 } },
        scales: {
          x: { display: false, max: max * 1.02, beginAtZero: true },
          y: { grid: { display: false }, border: { display: false }, ticks: { color: TINTA, font: { size: 12.5 } } },
        },
        plugins: {
          legend: { display: false },
          rotuloNaPonta: { formatar: fmtMortes },
          tooltip: { callbacks: { title: (c) => itens[c[0].dataIndex].completo, label: (c) => " " + fmtMortes(c.raw) + " mortes em " + ano } },
        },
      },
      plugins: [rotuloNaPonta],
    });
    tabelaHTML("tblRanking", ["Agente", "Mortes " + ano], itens.map((i) => [i.completo, fmtMortes(i.v)]));

    // Países com maior taxa no recorte
    const box = document.getElementById("tblPaises");
    box.textContent = "";
    if (estado.pais != null) return;
    if (covidAntes()) {
      const p = document.createElement("p"); p.className = "nota";
      p.textContent = `Sem mortes por COVID-19 antes de ${ANO_COVID}.`;
      box.appendChild(p);
      return;
    }
    const lista = paises.filter((p) => !estado.regiao || p.regiao === estado.regiao)
      .map((p) => ({ p, t: valorMapa(p.i).taxa }))
      .filter((x) => !isNaN(x.t) && x.t > 0)
      .sort((a, b) => b.t - a.t).slice(0, 5);
    const h = document.createElement("h3");
    h.textContent = "Maiores taxas · " + (estado.agente ? CURTO[estado.agente - 1] : "todas as causas");
    box.appendChild(h);
    const div = document.createElement("div");
    tabelaHTML(div, ["País", "por 100 mil"], lista.map((x) => [x.p.nome, nf(0).format(x.t)]));
    div.querySelectorAll("tbody td:first-child").forEach((td) => {
      const b = document.createElement("span"); b.className = "bolinha"; td.prepend(b);
    });
    box.appendChild(div);
  }

  // ---------------------------------------------------------- série
  function atualizarSerie() {
    const foco = estado.agente;
    const datasets = A.map((a, k) => ({
      label: CURTO[k],
      data: ANOS.map((ano) => mortesEm(k + 1, ano)),
      borderColor: COR_AGENTE[k],
      backgroundColor: COR_AGENTE[k],
      borderWidth: foco === k + 1 ? 3 : 2,
      pointRadius: 3, pointHoverRadius: 6, pointBorderColor: PAINEL, pointBorderWidth: 1.5,
      tension: 0.25,
      ...(foco && foco !== k + 1 ? { borderColor: COR_AGENTE[k] + "66", backgroundColor: COR_AGENTE[k] + "66" } : {}),
    }));
    const estreito = innerWidth < 640;
    criarOuAtualizar("cSerie", {
      type: "line",
      data: { labels: ANOS, datasets },
      options: {
        interaction: { mode: "index", intersect: false },
        layout: { padding: { right: estreito ? 8 : 96 } },
        scales: {
          x: { grid: { display: false }, ticks: { color: TINTA2 } },
          y: { beginAtZero: true, ticks: { callback: (v) => fmtEixo(v) }, border: { display: false } },
        },
        plugins: {
          legend: { display: estreito, position: "bottom" },
          nomeNaPonta: { ativo: !estreito, foco },
          tooltip: { itemSort: (a, b) => b.raw - a.raw, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmtMortes(c.raw)}` } },
        },
      },
      plugins: [nomeNaPonta],
    });
    document.getElementById("serieEscopo").textContent = "· " + nomeEscopo();
    tabelaHTML("tblSerie", ["Ano", ...CURTO], ANOS.map((ano, j) => [ano, ...datasets.map((d) => fmtMortes(d.data[j]))]));
  }

  // ---------------------------------------------------------- calor região × agente
  function atualizarCalor() {
    const ano = estado.ano;
    const cols = [{ a: 0, nome: "Todas" }, ...CURTO.map((n, k) => ({ a: k + 1, nome: n }))];
    const regs = Object.keys(REGIOES);
    const val = regs.map((r) => {
      const f = (p) => p.regiao === r;
      const pop = popEm(ano, f);
      return cols.map((c) => (mortesEm(c.a, ano, f) / pop) * 1e5);
    });
    const box = document.getElementById("calorRegiao");
    box.textContent = "";
    const t = document.createElement("table");
    const hr = t.createTHead().insertRow();
    hr.appendChild(document.createElement("th"));
    cols.forEach((c) => { const th = document.createElement("th"); th.textContent = c.nome; hr.appendChild(th); });
    const tb = t.createTBody();
    regs.forEach((r, i) => {
      const tr = tb.insertRow();
      const th = document.createElement("th"); th.textContent = REGIOES[r]; tr.appendChild(th);
      cols.forEach((c, j) => {
        const coluna = val.map((l) => l[j]);
        const max = Math.max(...coluna), v = val[i][j];
        const td = tr.insertCell();
        td.textContent = v < 10 ? nf(1).format(v) : nf(0).format(v);
        const nivel = max > 0 ? Math.min(RAMPA.length - 1, Math.floor((v / max) * (RAMPA.length - 1) + 0.0001)) : 0;
        td.style.background = RAMPA[nivel];
        td.style.color = nivel >= TEXTO_ESCURO_A_PARTIR ? "#141517" : TINTA;
        if (estado.regiao === r) td.style.outline = "1.5px solid " + TINTA;
        td.addEventListener("mousemove", (ev) => mostrarTip(ev, REGIOES[r], [
          `${c.a ? A[c.a - 1].nome : "Todas as causas"}`,
          `${nf(1).format(v)} mortes por 100 mil em ${ano} (taxa bruta)`,
          `${fmtMortes(mortesEm(c.a, ano, (p) => p.regiao === r))} mortes`,
        ]));
        td.addEventListener("mouseleave", esconderTip);
      });
    });
    box.appendChild(t);
    const nota = document.createElement("p");
    nota.className = "nota";
    nota.textContent = "Cada coluna tem sua escala: a célula mais clara é a região com a maior taxa daquele agente. Taxa bruta, sem padronizar por idade (regiões mais envelhecidas, como a Europa, ficam acima).";
    box.appendChild(nota);
  }

  // ---------------------------------------------------------- cartões dos agentes
  function montarAgentes() {
    const box = document.getElementById("cartoesAgentes");
    const total = A.map((_, k) => ANOS.reduce((s, ano) => s + mortesEm(k + 1, ano, () => true), 0));
    const ordem = A.map((_, k) => k).sort((x, y) => total[y] - total[x]);
    ordem.forEach((k, pos) => {
      const a = A[k], ctx = CONTEXTO[a.id];
      const serie = ANOS.map((ano) => mortesEm(k + 1, ano, () => true));
      const card = document.createElement("article");
      card.className = "painel agente";

      const cab = document.createElement("div"); cab.className = "agente-cab";
      const n = document.createElement("span"); n.className = "agente-pos"; n.textContent = pos + 1;
      const tit = document.createElement("div");
      const h = document.createElement("h3");
      const bol = document.createElement("i"); bol.style.background = COR_AGENTE[k];
      h.append(bol, a.nome);
      const cat = document.createElement("p"); cat.className = "agente-cat";
      cat.textContent = `${a.grupo} · ${CATEGORIAS[a.grupo]}`;
      tit.append(h, cat); cab.append(n, tit);

      const nums = document.createElement("div"); nums.className = "agente-nums";
      const add = (v, t) => { const d = document.createElement("div"); const b = document.createElement("b"); b.textContent = v; const s = document.createElement("span"); s.textContent = t; d.append(b, s); nums.appendChild(d); };
      add(fmtMortes(total[k]), "mortes em 2017–2023");
      if (a.id === "covid") {
        const pico = serie.indexOf(Math.max(...serie));
        add(fmtMortes(serie[pico]), "no pico, em " + ANOS[pico]);
        add(fmtPct(((serie[6] - serie[pico]) / serie[pico]) * 100, 1), `de ${ANOS[pico]} a 2023`);
      } else {
        add(fmtMortes(serie[6]), "em 2023");
        add(fmtPct(((serie[6] - serie[0]) / serie[0]) * 100, 1), "de 2017 a 2023");
      }

      const mini = document.createElement("div"); mini.className = "mini";
      const cv = document.createElement("canvas");
      cv.setAttribute("role", "img");
      cv.setAttribute("aria-label", `Mortes por ${a.nome} no mundo, 2017 a 2023`);
      mini.appendChild(cv);

      const ul = document.createElement("ul");
      ctx.porque.forEach((t) => { const li = document.createElement("li"); li.textContent = t; ul.appendChild(li); });
      const fonte = document.createElement("p"); fonte.className = "fonte";
      const ln = document.createElement("a"); ln.href = ctx.fonte.url; ln.target = "_blank"; ln.rel = "noopener"; ln.textContent = ctx.fonte.nome;
      fonte.append("Fonte do contexto: ", ln, ". Números: OMS, GHE 2023.");

      card.append(cab, nums, mini, ul, fonte);
      box.appendChild(card);

      new Chart(cv, {
        type: "line",
        data: { labels: ANOS, datasets: [{ data: serie, borderColor: COR_AGENTE[k], backgroundColor: COR_AGENTE[k] + "22", fill: true, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4, tension: 0.3 }] },
        options: {
          interaction: { mode: "index", intersect: false },
          scales: { x: { display: true, grid: { display: false }, border: { display: false }, ticks: { font: { size: 10.5 }, maxRotation: 0, callback: (v, i) => (i === 0 || i === 6 || (a.id === "covid" && i === 4) ? ANOS[i] : "") } }, y: { display: false, beginAtZero: true } },
          plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => " " + fmtMortes(c.raw) + " mortes" } } },
        },
      });
    });
  }

  // ---------------------------------------------------------- soluções e investimento
  function ponderadoPorRenda(campo) {
    const linhas = D[campo];
    const ultimo = Math.max(...linhas.map((l) => l[1]));
    const anoPop = ANOS[ANOS.length - 1];
    const r = {};
    Object.keys(RENDAS).forEach((g) => { r[g] = { s: 0, w: 0 }; });
    linhas.forEach(([p, ano, v]) => {
      if (ano !== ultimo) return;
      const pais = paises[p], w = POP[Math.min(ano, anoPop)][p];
      if (!r[pais.renda] || isNaN(w)) return;
      r[pais.renda].s += v * w; r[pais.renda].w += w;
    });
    return { ano: ultimo, valores: Object.keys(RENDAS).map((g) => (r[g].w ? r[g].s / r[g].w : null)) };
  }

  function montarSolucoes() {
    // Faixa de investimento
    const inv = document.getElementById("investimento");
    INVESTIMENTO.forEach((x) => {
      const c = document.createElement("div"); c.className = "painel inv";
      const b = document.createElement("b"); b.textContent = x.valor;
      const p = document.createElement("p"); p.textContent = x.texto;
      const f = document.createElement("p"); f.className = "fonte";
      const a = document.createElement("a"); a.href = x.fonte.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = x.fonte.nome;
      f.appendChild(a);
      c.append(b, p, f);
      inv.appendChild(c);
    });

    // Gasto público por grupo de renda
    const grupos = ["HIC", "UMC", "LMC", "LIC"];
    const G = D.gasto_grupos;
    const ult = ANOS.filter((a) => G.LIC[a] && G.HIC[a]).pop();
    const razao = G.HIC[ult].per_capita / G.LIC[ult].per_capita;
    document.getElementById("leadGasto").textContent =
      `Em ${ult}, governos de países de renda alta gastaram ${fmtUS(G.HIC[ult].per_capita)} por pessoa em saúde; os de renda baixa, ${fmtUS(G.LIC[ult].per_capita)}: ${nf(0).format(razao)} vezes menos. Escala logarítmica.`;
    const dsG = grupos.map((g) => ({
      label: RENDAS[g], data: ANOS.map((a) => (G[g][a] ? G[g][a].per_capita : null)),
      borderColor: COR_RENDA[g], backgroundColor: COR_RENDA[g], borderWidth: 2, pointRadius: 3, pointBorderColor: PAINEL, tension: 0.2,
    }));
    dsG.push({ label: "Mundo", data: ANOS.map((a) => (G.WLD[a] ? G.WLD[a].per_capita : null)), borderColor: TINTA2, backgroundColor: TINTA2, borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, tension: 0.2 });
    criarOuAtualizar("cGasto", {
      type: "line",
      data: { labels: ANOS, datasets: dsG },
      options: {
        interaction: { mode: "index", intersect: false },
        layout: { padding: { right: innerWidth < 640 ? 8 : 140 } },
        scales: {
          x: { grid: { display: false } },
          y: { type: "logarithmic", min: 4, max: 6000, border: { display: false },
               afterBuildTicks: (ax) => { ax.ticks = [5, 10, 30, 100, 300, 1000, 3000].map((v) => ({ value: v })); },
               ticks: { callback: (v) => "US$ " + nf(0).format(v) } },
        },
        plugins: {
          legend: { display: innerWidth < 640, position: "bottom" },
          nomeNaPonta: { ativo: innerWidth >= 640 },
          tooltip: { itemSort: (a, b) => b.raw - a.raw, callbacks: { label: (c) => ` ${c.dataset.label}: ${fmtUS(c.raw)}` } },
        },
      },
      plugins: [nomeNaPonta],
    });
    tabelaHTML("tblGasto", ["Ano", ...grupos.map((g) => RENDAS[g]), "Mundo"],
      ANOS.map((a, j) => [a, ...dsG.map((d) => fmtUS(d.data[j]))]));

    // Cartões de soluções
    const box = document.getElementById("cartoesSolucoes");
    SOLUCOES.forEach((s) => {
      const c = document.createElement("article"); c.className = "painel solucao";
      const chips = document.createElement("div"); chips.className = "chips";
      s.agentes.forEach((id) => {
        const k = A.findIndex((a) => a.id === id);
        const ch = document.createElement("span"); ch.className = "chip";
        const i = document.createElement("i"); i.style.background = COR_AGENTE[k];
        ch.append(i, CURTO[k]); chips.appendChild(ch);
      });
      const h = document.createElement("h3"); h.textContent = s.titulo;
      const ideia = document.createElement("p"); ideia.className = "ideia"; ideia.textContent = s.ideia;
      const nums = document.createElement("div"); nums.className = "numeros";
      s.numeros.forEach((n) => {
        const d = document.createElement("div");
        const b = document.createElement("b"); b.textContent = n.valor;
        const t = document.createElement("span"); t.textContent = n.texto;
        d.append(b, t); nums.appendChild(d);
      });
      c.append(chips, h, ideia, nums);

      if (s.indicador) {
        const ind = document.createElement("div"); ind.className = "indicador";
        const r = ponderadoPorRenda(s.indicador.campo);
        const h4 = document.createElement("h4"); h4.textContent = `${s.indicador.nome}, por grupo de renda (${r.ano})`;
        const p = document.createElement("p"); p.textContent = s.indicador.nota + "; média ponderada pela população. Fonte: OMS, GHO.";
        const mini = document.createElement("div"); mini.className = "mini";
        const cv = document.createElement("canvas");
        cv.setAttribute("role", "img"); cv.setAttribute("aria-label", h4.textContent);
        mini.appendChild(cv);
        ind.append(h4, p, mini);
        c.appendChild(ind);
        const ordem = ["LIC", "LMC", "UMC", "HIC"];
        const vals = ordem.map((g) => r.valores[Object.keys(RENDAS).indexOf(g)]);
        requestAnimationFrame(() => new Chart(cv, {
          type: "bar",
          data: { labels: ordem.map((g) => RENDAS[g]), datasets: [{ data: vals, backgroundColor: ordem.map((g) => COR_RENDA[g]), borderRadius: 4, borderSkipped: "start", maxBarThickness: 16 }] },
          options: {
            indexAxis: "y",
            layout: { padding: { right: 44 } },
            scales: { x: { display: false, min: 0, max: 100 }, y: { grid: { display: false }, border: { display: false }, ticks: { color: TINTA, font: { size: 11.5 } } } },
            plugins: { legend: { display: false }, rotuloNaPonta: { formatar: (v) => (v == null ? "–" : nf(0).format(v) + "%") },
                       tooltip: { callbacks: { label: (c) => " " + nf(1).format(c.raw) + "%" } } },
          },
          plugins: [rotuloNaPonta],
        }));
      }

      const f = document.createElement("p"); f.className = "fonte";
      f.append("Fontes: ");
      s.fontes.forEach((x, i) => {
        const a = document.createElement("a"); a.href = x.url; a.target = "_blank"; a.rel = "noopener"; a.textContent = x.nome;
        f.append(a, i < s.fontes.length - 1 ? " · " : ".");
      });
      c.appendChild(f);
      box.appendChild(c);
    });
  }

  // Dispersão: gasto público por pessoa × taxa padronizada (todas as causas)
  function atualizarDispersao() {
    const anosTP = Object.keys(TP[0]).map(Number);
    const ano = Math.min(Math.max(estado.ano, Math.min(...anosTP)), Math.max(...anosTP));
    const lin = GASTO[ano] || [];
    const pts = [];
    paises.forEach((p) => {
      const g = lin[p.i], t = TP[0][ano][p.i];
      if (!g || g.pc == null || g.pc <= 0 || isNaN(t)) return;
      pts.push({ x: g.pc, y: t, p });
    });
    // correlação de Spearman (postos), robusta à escala log
    const posto = (arr) => { const o = arr.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = []; o.forEach(([, i], k) => (r[i] = k)); return r; };
    const rx = posto(pts.map((d) => d.x)), ry = posto(pts.map((d) => d.y));
    const n = pts.length, mx = (n - 1) / 2;
    let sxy = 0, sxx = 0;
    for (let i = 0; i < n; i++) { sxy += (rx[i] - mx) * (ry[i] - mx); sxx += (rx[i] - mx) ** 2; }
    const rho = sxy / sxx;
    document.getElementById("dispersaoAno").textContent = "· " + ano;
    document.getElementById("leadDispersao").textContent =
      `Cada ponto é um país (${n}). Quanto mais o governo gasta por pessoa, menor tende a ser a mortalidade padronizada por idade: correlação de postos de ${nf(2).format(rho)}. Gasto não é tudo: eficiência, renda e saneamento também pesam.` +
      (estado.ano !== ano ? ` A taxa padronizada só existe a partir de ${Math.min(...anosTP)}.` : "");
    const destaque = (p) => (estado.pais != null ? p.i === estado.pais : estado.regiao ? p.regiao === estado.regiao : true);
    criarOuAtualizar("cDispersao", {
      type: "scatter",
      data: { datasets: [{
        data: pts,
        backgroundColor: pts.map((d) => (destaque(d.p) ? "#f7931ecc" : "#7c7f8640")),
        borderColor: pts.map((d) => (destaque(d.p) ? PAINEL : "transparent")),
        borderWidth: 1, pointRadius: pts.map((d) => (estado.pais === d.p.i ? 8 : 4.5)), pointHoverRadius: 7,
      }] },
      options: {
        scales: {
          x: { type: "logarithmic", min: 0.3, max: 10000, title: { display: true, text: "Gasto público em saúde por pessoa (US$, escala log)" },
               afterBuildTicks: (ax) => { ax.ticks = [1, 10, 100, 1000, 10000].map((v) => ({ value: v })); },
               ticks: { callback: (v) => "US$ " + nf(0).format(v) }, grid: { color: GRADE } },
          y: { title: { display: true, text: "Mortes por 100 mil (padronizada por idade)" }, border: { display: false }, beginAtZero: true },
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { title: (c) => c[0].raw.p.nome, label: (c) => [` Gasto: ${fmtUS(c.raw.x)} por pessoa`, ` Mortalidade: ${nf(0).format(c.raw.y)} por 100 mil`] } },
        },
        onClick: (_e, els) => { if (els.length) escolherPais(pts[els[0].index].p); },
      },
    });
  }

  // ---------------------------------------------------------- sobre
  function montarSobre() {
    const ul = document.getElementById("listaFontes");
    const itens = [
      ["Mortes por causa, país e ano: OMS, Global Health Estimates 2023 (estimativas publicadas em set/2026; 183 países; soma dos países = total mundial).", "https://www.who.int/data/global-health-estimates"],
      ["Taxas padronizadas por idade (2019–2023): planilha da OMS de taxas por país.", "https://www.who.int/data/gho/data/themes/mortality-and-global-health-estimates/ghe-leading-causes-of-death"],
      ["Gasto público em saúde (% do PIB e US$ por pessoa): OMS, Global Health Expenditure Database, via API do Banco Mundial.", "https://data.worldbank.org/indicator/SH.XPD.GHED.PC.CD"],
      ["Cobertura da vacina pneumocócica, controle da hipertensão e combustível limpo: OMS, Global Health Observatory.", "https://www.who.int/data/gho"],
      ["Mapa: Natural Earth, 1:110m (domínio público).", "https://www.naturalearthdata.com/"],
      ["Agentes = as 5 causas com mais mortes somadas de 2017 a 2023 no nível de detalhe usado pela OMS para rankings. 2017–2023 são os 7 anos mais recentes com estimativas oficiais completas.", null],
      ["Os números de investimento nos cartões vêm dos relatórios citados em cada um. Projeções da OMS estão marcadas como projeções.", null],
    ];
    itens.forEach(([t, u]) => {
      const li = document.createElement("li");
      li.append(t + " ");
      if (u) { const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Link"; li.appendChild(a); }
      ul.appendChild(li);
    });
    const [y, m, d] = D.meta.gerado_em.split("-");
    document.getElementById("metaGerado").textContent = `${d}/${m}/${y}`;
  }

  // ---------------------------------------------------------- ciclo
  function atualizar() {
    document.getElementById("fRegiao").value = estado.regiao;
    document.getElementById("fAgente").value = estado.agente;
    atualizarMapa();
    atualizarKPIs();
    atualizarRanking();
    atualizarSerie();
    atualizarCalor();
    atualizarDispersao();
  }

  let espera;
  addEventListener("resize", () => {
    clearTimeout(espera);
    espera = setTimeout(() => { if (D) { atualizarSerie(); } }, 200);
  });
})();
