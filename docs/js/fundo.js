/* Plano de fundo: corredor de hospital à noite, em perspectiva, com pessoas passando ao fundo.
   Tudo desenhado em canvas, sem imagens externas. Duas camadas:
   - corredor: paredes, portas, corrimão, luminárias e piso encerado, desenhados uma vez;
   - pessoas: silhuetas que cruzam o corredor de tempos em tempos (redesenhada ~30 fps).
   As pessoas cruzam em dois pontos: a abertura no fim do corredor e um corredor transversal
   no meio. Com prefers-reduced-motion (ou o botão) a cena fica parada, sem ninguém passando. */
"use strict";
(() => {
  const caixa = document.getElementById("fundoCorredor");
  if (!caixa || !document.createElement("canvas").getContext) return;
  const botao = document.getElementById("btnCorredor");
  const reduzirSistema = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let desligado = reduzirSistema || localStorage.getItem("corredor") === "off";
  const rnd = (a, b) => a + Math.random() * (b - a);
  const TAU = Math.PI * 2;

  const camada = (cls) => { const c = document.createElement("canvas"); c.className = cls; caixa.appendChild(c); return c; };
  const telaCorredor = camada("corredor");
  const telaPessoas = camada("pessoas");
  const cP = telaPessoas.getContext("2d");

  let W = 0, H = 0, larguraCss = 0, alturaCss = 0;
  let vx = 0, vy = 0;               // ponto de fuga
  const K_FUNDO = 0.17;             // escala da parede do fundo
  const K_CRUZ = [0.28, 0.245];      // corredor transversal (entre estas escalas)
  let pessoas = [], proxima = 0, piscando = null, proxPisca = 0;
  let raf = 0, ultimo = 0;

  // Em perspectiva: uma "fatia" do corredor na escala k (1 = boca do corredor, perto de nós)
  // Em tela em pé (celular) a altura do corredor é limitada pela largura, senão vira um tubo estreito
  const fatia = (k) => {
    const cima = Math.min(vy, W * 0.42), baixo = Math.min(H - vy, W * 0.42);
    return {
      esq: vx - (W * 0.62) * k, dir: vx + (W * 0.62) * k,
      teto: vy - cima * 1.02 * k, piso: vy + baixo * 1.02 * k,
    };
  };

  function quad(c, pts, cor) {
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
    c.closePath(); c.fillStyle = cor; c.fill();
  }
  function grad(c, x0, y0, x1, y1, paradas) {
    const g = c.createLinearGradient(x0, y0, x1, y1);
    paradas.forEach(([p, cor]) => g.addColorStop(p, cor));
    return g;
  }
  // Escalas das luminárias e portas: espaçamento regular no espaço 3D (1/z)
  const profundidades = (n, z0 = 1, passo = 0.62) => Array.from({ length: n }, (_, i) => 1 / (z0 + i * passo)).filter((k) => k > K_FUNDO);

  function desenharCorredor() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    telaCorredor.width = Math.round(W * dpr); telaCorredor.height = Math.round(H * dpr);
    const c = telaCorredor.getContext("2d");
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const P = fatia(6), F = fatia(K_FUNDO); // P passa bem das bordas da tela

    // teto, piso e paredes
    quad(c, [[P.esq, P.teto], [P.dir, P.teto], [F.dir, F.teto], [F.esq, F.teto]], grad(c, 0, 0, 0, F.teto, [[0, "#0b1012"], [1, "#1a2427"]]));
    quad(c, [[P.esq, P.piso], [P.dir, P.piso], [F.dir, F.piso], [F.esq, F.piso]], grad(c, 0, H, 0, F.piso, [[0, "#0a0e0f"], [1, "#1f2b2c"]]));
    quad(c, [[P.esq, P.teto], [F.esq, F.teto], [F.esq, F.piso], [P.esq, P.piso]], grad(c, 0, 0, F.esq, 0, [[0, "#0c1214"], [1, "#22302f"]]));
    quad(c, [[P.dir, P.teto], [F.dir, F.teto], [F.dir, F.piso], [P.dir, P.piso]], grad(c, W, 0, F.dir, 0, [[0, "#0c1214"], [1, "#22302f"]]));

    // rodapé verde-hospital e corrimão nas duas paredes
    const faixa = (alto, baixo, cor, larg) => {
      for (const lado of ["esq", "dir"]) {
        const yA = (f) => f.piso - (f.piso - f.teto) * alto, yB = (f) => f.piso - (f.piso - f.teto) * baixo;
        quad(c, [[P[lado], yA(P)], [F[lado], yA(F)], [F[lado], yB(F)], [P[lado], yB(P)]], cor);
      }
    };
    faixa(0.42, 0.0, "rgba(40,92,84,0.28)", 0);
    faixa(0.43, 0.415, "rgba(150,175,170,0.35)", 0);

    // corredor transversal: vãos iluminados nas duas paredes
    const A = fatia(K_CRUZ[0]), B = fatia(K_CRUZ[1]);
    for (const lado of ["esq", "dir"]) {
      quad(c, [[A[lado], A.teto + (A.piso - A.teto) * 0.18], [B[lado], B.teto + (B.piso - B.teto) * 0.18], [B[lado], B.piso], [A[lado], A.piso]], "#2c3d3b");
      quad(c, [[A[lado], A.teto + (A.piso - A.teto) * 0.18], [B[lado], B.teto + (B.piso - B.teto) * 0.18], [B[lado], B.teto + (B.piso - B.teto) * 0.24], [A[lado], A.teto + (A.piso - A.teto) * 0.24]], "rgba(200,230,220,0.12)");
    }

    // portas com visor iluminado, alternando os lados
    const ks = profundidades(14, 1.15, 0.5);
    ks.forEach((k1, i) => {
      if (k1 < K_FUNDO + 0.03 || k1 > 0.9) return;
      const k2 = k1 * 0.86;
      if ((k1 <= K_CRUZ[0] + 0.03 && k1 >= K_CRUZ[1] - 0.03) || (k2 <= K_CRUZ[0] && k2 >= K_CRUZ[1])) return;
      for (const lado of [i % 2 ? "esq" : "dir"]) {
        const f1 = fatia(k1), f2 = fatia(k2);
        const topo = (f) => f.piso - (f.piso - f.teto) * 0.74;
        quad(c, [[f1[lado], topo(f1)], [f2[lado], topo(f2)], [f2[lado], f2.piso], [f1[lado], f1.piso]], "#121a1b");
        // visor: pequeno retângulo de vidro com luz quente
        const vt = (f) => f.piso - (f.piso - f.teto) * 0.62, vb = (f) => f.piso - (f.piso - f.teto) * 0.5;
        const m1 = 0.3, m2 = 0.55; // posição do visor ao longo da porta
        const xm = (t) => f1[lado] + (f2[lado] - f1[lado]) * t, ym = (fn, t) => fn(f1) + (fn(f2) - fn(f1)) * t;
        quad(c, [[xm(m1), ym(vt, m1)], [xm(m2), ym(vt, m2)], [xm(m2), ym(vb, m2)], [xm(m1), ym(vb, m1)]], i % 3 ? "rgba(255,214,150,0.35)" : "rgba(160,220,255,0.25)");
      }
    });

    // abertura no fim do corredor (onde as pessoas cruzam), mais clara
    c.fillStyle = grad(c, 0, F.teto, 0, F.piso, [[0, "#30413f"], [1, "#3c4f4b"]]);
    c.fillRect(F.esq, F.teto, F.dir - F.esq, F.piso - F.teto);
    c.fillStyle = "rgba(220,245,235,0.08)";
    c.fillRect(F.esq, F.teto, F.dir - F.esq, (F.piso - F.teto) * 0.25);

    // luminárias no teto e o reflexo delas no piso encerado
    for (const k of profundidades(16, 1.0, 0.45).filter((k) => k > K_FUNDO * 1.5)) {
      const f = fatia(k);
      const cx = vx, cy = f.teto + (vy - f.teto) * 0.12;
      const lw = W * 0.09 * k, lh = Math.max(2, H * 0.018 * k);
      const halo = c.createRadialGradient(cx, cy, 0, cx, cy, lw * 1.4);
      halo.addColorStop(0, "rgba(210,240,230,0.09)");
      halo.addColorStop(1, "rgba(210,240,230,0)");
      c.fillStyle = halo;
      c.save(); c.translate(cx, cy); c.scale(1, 0.35);
      c.beginPath(); c.arc(0, 0, lw * 1.4, 0, TAU); c.fill();
      c.restore();
      c.fillStyle = "rgba(225,245,238,0.75)";
      c.fillRect(cx - lw / 2, cy - lh / 2, lw, lh);
    }
    // reflexo das luminárias no piso encerado: uma faixa de brilho suave no meio do corredor
    const fundoPiso = F.piso, perto = H;
    const faixaRef = c.createLinearGradient(0, fundoPiso, 0, perto);
    faixaRef.addColorStop(0, "rgba(200,235,225,0.10)");
    faixaRef.addColorStop(0.5, "rgba(200,235,225,0.04)");
    faixaRef.addColorStop(1, "rgba(200,235,225,0)");
    c.fillStyle = faixaRef;
    c.save(); c.filter = `blur(${Math.round(W * 0.025)}px)`;
    c.beginPath();
    c.moveTo(vx - (F.dir - F.esq) * 0.18, fundoPiso); c.lineTo(vx + (F.dir - F.esq) * 0.18, fundoPiso);
    c.lineTo(vx + W * 0.16, perto); c.lineTo(vx - W * 0.16, perto); c.closePath();
    c.fill(); c.restore();

    // placa de saída verde sobre a abertura do fundo
    const sw = (F.dir - F.esq) * 0.22, sh = sw * 0.35;
    c.fillStyle = "rgba(40,200,110,0.85)";
    c.fillRect(vx - sw / 2, F.teto - sh * 1.3, sw, sh);
    const brilho = c.createRadialGradient(vx, F.teto - sh * 0.8, 0, vx, F.teto - sh * 0.8, sw * 1.6);
    brilho.addColorStop(0, "rgba(40,200,110,0.25)");
    brilho.addColorStop(1, "rgba(40,200,110,0)");
    c.fillStyle = brilho;
    c.fillRect(vx - sw * 1.6, F.teto - sh * 0.8 - sw * 1.6, sw * 3.2, sw * 3.2);

    // vinheta: escurece as bordas para o conteúdo continuar legível
    const vin = c.createRadialGradient(vx, vy, Math.min(W, H) * 0.15, vx, vy, Math.max(W, H) * 0.75);
    vin.addColorStop(0, "rgba(5,7,8,0)");
    vin.addColorStop(1, "rgba(5,7,8,0.7)");
    c.fillStyle = vin;
    c.fillRect(0, 0, W, H);
  }

  /* ---------- pessoas ---------- */
  const TIPOS = ["jaleco", "pijama", "soro", "maca", "cadeira", "jaleco", "pijama"];

  function novaPessoa(t) {
    const fundo = Math.random() < 0.55;           // abertura do fim ou corredor transversal
    const k = fundo ? K_FUNDO : (K_CRUZ[0] + K_CRUZ[1]) / 2;
    const f = fatia(k);
    const alt = (f.piso - f.teto) * rnd(0.6, 0.68);
    const dir = Math.random() < 0.5 ? 1 : -1;
    const tipo = TIPOS[Math.floor(Math.random() * TIPOS.length)];
    const lento = tipo === "soro" || tipo === "cadeira" ? 0.55 : tipo === "maca" ? 0.8 : 1;
    const xi = dir > 0 ? f.esq - alt * 1.6 : f.dir + alt * 1.6;
    return { k, f, alt, dir, tipo, x: xi, xFim: dir > 0 ? f.dir + alt * 1.6 : f.esq - alt * 1.6, v: alt * 0.42 * lento * rnd(0.85, 1.15), fase: rnd(0, TAU), inicio: t };
  }

  // Silhueta escura (contra a luz), com braços e pernas balançando
  function desenharPessoa(c, p) {
    const { x, alt: h, dir, fase, tipo } = p;
    const y = p.f.piso;
    const s = Math.sin(fase), a = 0.32 * s;
    c.save();
    c.strokeStyle = c.fillStyle = "rgba(6,9,10,0.92)";
    c.lineCap = "round"; c.lineJoin = "round";
    const quadril = y - h * 0.47, ombro = y - h * 0.8;
    const perna = (ang) => { c.beginPath(); c.moveTo(x, quadril); c.lineTo(x + Math.sin(ang) * h * 0.47 * dir, y - (1 - Math.cos(ang)) * h * 0.47 - 1); c.stroke(); };
    const braco = (ang, fixo) => { c.beginPath(); c.moveTo(x, ombro + h * 0.03); c.lineTo(x + (fixo ?? Math.sin(ang) * h * 0.3) * dir, ombro + h * 0.03 + Math.cos(fixo != null ? 0.4 : ang) * h * 0.3); c.stroke(); };
    c.lineWidth = Math.max(1.5, h * 0.075);
    if (tipo !== "cadeira") { perna(a); perna(-a); }
    // tronco
    c.beginPath();
    const larg = h * 0.11;
    if (tipo === "jaleco") { // jaleco abre um pouco embaixo
      c.moveTo(x - larg, ombro); c.lineTo(x + larg, ombro); c.lineTo(x + larg * 1.25, y - h * 0.28); c.lineTo(x - larg * 1.25, y - h * 0.28);
    } else if (tipo === "cadeira") {
      c.moveTo(x - larg, ombro + h * 0.18); c.lineTo(x + larg, ombro + h * 0.18); c.lineTo(x + larg, y - h * 0.35); c.lineTo(x - larg, y - h * 0.35);
    } else {
      c.moveTo(x - larg, ombro); c.lineTo(x + larg, ombro); c.lineTo(x + larg * 0.95, quadril); c.lineTo(x - larg * 0.95, quadril);
    }
    c.closePath(); c.fill();
    // cabeça
    const cy = tipo === "cadeira" ? ombro + h * 0.1 : ombro - h * 0.09;
    c.beginPath(); c.arc(x, cy, h * 0.068, 0, TAU); c.fill();
    c.lineWidth = Math.max(1.2, h * 0.055);
    if (tipo === "soro") {
      // suporte de soro: haste, gancho e bolsa, empurrado à frente
      const px = x + h * 0.26 * dir;
      braco(0, h * 0.26);
      c.lineWidth = Math.max(1, h * 0.018);
      c.beginPath(); c.moveTo(px, y); c.lineTo(px, y - h * 1.05); c.stroke();
      c.beginPath(); c.moveTo(px - h * 0.07, y - h * 1.05); c.lineTo(px + h * 0.07, y - h * 1.05); c.stroke();
      c.fillRect(px - h * 0.035, y - h * 1.02, h * 0.07, h * 0.12);
      c.beginPath(); c.moveTo(px - h * 0.08, y); c.lineTo(px + h * 0.08, y); c.stroke();
      braco(-a * 0.6);
    } else if (tipo === "maca") {
      // empurra uma maca à frente
      const ini = x + h * 0.18 * dir, fim = x + h * 1.35 * dir;
      braco(0, h * 0.2);
      c.lineWidth = Math.max(1.2, h * 0.03);
      c.beginPath(); c.moveTo(ini, y - h * 0.5); c.lineTo(fim, y - h * 0.5); c.stroke();
      c.fillRect(Math.min(ini, fim), y - h * 0.58, Math.abs(fim - ini), h * 0.08);
      // paciente deitado sob o lençol
      c.beginPath(); c.ellipse((ini + fim) / 2 + h * 0.08 * dir, y - h * 0.6, Math.abs(fim - ini) * 0.4, h * 0.06, 0, Math.PI, TAU); c.fill();
      c.beginPath(); c.arc(fim - h * 0.13 * dir, y - h * 0.63, h * 0.055, 0, TAU); c.fill();
      for (const rx of [ini + h * 0.1 * dir, fim - h * 0.1 * dir]) {
        c.beginPath(); c.moveTo(rx, y - h * 0.5); c.lineTo(rx, y - h * 0.05); c.stroke();
        c.beginPath(); c.arc(rx, y - h * 0.04, h * 0.035, 0, TAU); c.fill();
      }
    } else if (tipo === "cadeira") {
      // cadeira de rodas: roda grande, encosto e alças; empurrada por trás
      const r = h * 0.2;
      c.lineWidth = Math.max(1.2, h * 0.03);
      c.beginPath(); c.arc(x - h * 0.02 * dir, y - r, r, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(x - h * 0.14 * dir, y - h * 0.62); c.lineTo(x - h * 0.14 * dir, y - h * 0.3); c.lineTo(x + h * 0.2 * dir, y - h * 0.3); c.lineTo(x + h * 0.26 * dir, y - h * 0.08); c.stroke();
      c.beginPath(); c.arc(x + h * 0.24 * dir, y - h * 0.04, h * 0.035, 0, TAU); c.fill();
      // quem empurra
      const ex = x - h * 0.42 * dir;
      c.lineWidth = Math.max(1.5, h * 0.075);
      c.save(); c.translate(ex - x, 0);
      perna(a); perna(-a);
      c.beginPath(); c.moveTo(x - larg, ombro); c.lineTo(x + larg, ombro); c.lineTo(x + larg * 0.95, quadril); c.lineTo(x - larg * 0.95, quadril); c.closePath(); c.fill();
      c.beginPath(); c.arc(x, ombro - h * 0.09, h * 0.068, 0, TAU); c.fill();
      c.lineWidth = Math.max(1.2, h * 0.055);
      c.beginPath(); c.moveTo(x, ombro + h * 0.03); c.lineTo(x + h * 0.27 * dir, y - h * 0.6); c.stroke();
      c.restore();
    } else {
      braco(-a); braco(a);
    }
    c.restore();
  }

  function recorte(c, p, reflexo) {
    // a pessoa só aparece dentro do vão em que está (abertura do fundo ou corredor transversal);
    // o reflexo, no piso logo abaixo
    const f = p.f;
    const x0 = p.k === K_FUNDO ? f.esq : fatia(K_CRUZ[0]).esq, x1 = p.k === K_FUNDO ? f.dir : fatia(K_CRUZ[0]).dir;
    const alto = f.piso - f.teto;
    c.beginPath();
    if (reflexo) c.rect(x0, f.piso, x1 - x0, alto * 0.45);
    else c.rect(x0, f.teto, x1 - x0, alto + 2);
    c.clip();
  }

  function pintar() {
    cP.clearRect(0, 0, W, H);
    // fundo primeiro, depois o transversal (mais perto)
    for (const p of [...pessoas].sort((a, b) => a.k - b.k)) {
      cP.save(); recorte(cP, p); desenharPessoa(cP, p); cP.restore();
      // reflexo fraco no piso encerado
      cP.save(); recorte(cP, p, true);
      cP.globalAlpha = 0.18; cP.translate(0, p.f.piso * 2); cP.scale(1, -1);
      desenharPessoa(cP, p);
      cP.restore();
    }
    // uma luminária que pisca de vez em quando
    if (piscando && piscando.apagada) {
      const f = fatia(piscando.k);
      const lw = W * 0.09 * piscando.k, cy = f.teto + (vy - f.teto) * 0.12;
      cP.fillStyle = "rgba(10,14,15,0.85)";
      cP.fillRect(vx - lw * 0.55, cy - lw * 0.2, lw * 1.1, lw * 0.4);
    }
  }

  function passo(t, dt) {
    if (t >= proxima && pessoas.length < 3) {
      pessoas.push(novaPessoa(t));
      proxima = t + rnd(2500, 7000);
    }
    for (const p of pessoas) {
      p.x += p.v * p.dir * (dt / 1000);
      p.fase += (p.v / p.alt) * 4.2 * (dt / 1000);
    }
    pessoas = pessoas.filter((p) => (p.dir > 0 ? p.x < p.xFim : p.x > p.xFim));
    // pisca: 2 ou 3 apagões curtos, a cada 8–20 s (lento, longe do limite de 3 por segundo)
    if (!piscando && t >= proxPisca) {
      const ks = profundidades(16, 1.0, 0.45).filter((k) => k < 0.6 && k > K_FUNDO * 1.5);
      piscando = { k: ks[Math.floor(Math.random() * ks.length)], fim: t + 1400, apagada: false };
      proxPisca = t + rnd(8000, 20000);
    }
    if (piscando) {
      const r = (piscando.fim - t) / 1400;
      piscando.apagada = r > 0 && (r > 0.85 || (r > 0.45 && r < 0.6));
      if (t >= piscando.fim) piscando = null;
    }
  }

  function quadro(t) {
    raf = requestAnimationFrame(quadro);
    const dt = Math.min(200, t - ultimo);
    if (dt < 33) return;
    ultimo = t;
    passo(t, dt);
    pintar();
  }

  function montar() {
    larguraCss = document.documentElement.clientWidth;
    alturaCss = Math.max(innerHeight, alturaCss);
    W = larguraCss; H = alturaCss;
    vx = W * 0.5; vy = H * 0.46;
    telaPessoas.width = W; telaPessoas.height = H;
    desenharCorredor();
    pessoas = [];
    proxima = performance.now() + rnd(600, 1800);
    proxPisca = performance.now() + rnd(5000, 12000);
  }

  function parar() { cancelAnimationFrame(raf); raf = 0; }
  function rodar() { if (!desligado && !document.hidden && !raf) { ultimo = performance.now(); raf = requestAnimationFrame(quadro); } }
  function estatico() { pessoas = []; piscando = null; pintar(); }

  function iniciar() { parar(); montar(); if (desligado) estatico(); else rodar(); }

  function atualizarBotao() {
    if (!botao) return;
    botao.setAttribute("aria-pressed", String(!desligado));
    botao.querySelector("span").textContent = desligado ? "Fundo parado" : "Fundo animado";
  }
  if (botao) {
    botao.hidden = false;
    atualizarBotao();
    botao.addEventListener("click", () => {
      desligado = !desligado;
      localStorage.setItem("corredor", desligado ? "off" : "on");
      atualizarBotao();
      if (desligado) { parar(); estatico(); } else { proxima = performance.now() + 500; rodar(); }
    });
  }

  let espera = 0;
  addEventListener("resize", () => {
    if (document.documentElement.clientWidth === larguraCss && innerHeight <= alturaCss) return;
    clearTimeout(espera);
    espera = setTimeout(() => { if (document.documentElement.clientWidth !== larguraCss) alturaCss = 0; iniciar(); }, 200);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) parar(); else rodar(); });

  iniciar();
})();
