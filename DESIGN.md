---
name: Os males da humanidade
description: Relatório de saúde pública em grafite e laranja, sobre um corredor de hospital.
colors:
  pagina: "#141517"
  painel: "#1e1f22"
  painel-2: "#26282c"
  borda: "#34363b"
  tinta: "#ececed"
  tinta-2: "#a3a5aa"
  tinta-3: "#8d9097"
  laranja: "#f7931e"
  laranja-escuro: "#c46f0d"
typography:
  body:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  headline:
    fontFamily: "IBM Plex Sans, Segoe UI, Arial, sans-serif"
    fontSize: "22px"
    fontWeight: 600
    letterSpacing: "-0.01em"
rounded:
  md: "6px"
---

# DESIGN.md · Os males da humanidade

## Overview

**Estrela-guia: o relatório técnico de saúde pública.** IBM Plex Sans dá o tom clínico e técnico; o grafite é o ambiente do corredor de hospital (`js/fundo.js`); o laranja é o único destaque, como num alerta.

## Colors

O laranja marca o dado em foco (país selecionado, valor destacado, investimento). `tinta-3` foi clareado para `#8d9097` para ter contraste AA nos painéis. A hachura cinza da legenda significa "sem dados" e deve ficar só com esse papel.

## Components

- **Títulos de bloco**: sem barrinha decorativa antes do texto.
- **Cartões de investimento**: borda laranja translúcida de 1 px por inteiro, nunca uma faixa lateral.

## Do's and Don'ts

- Não faça: faixas laterais, barrinhas antes dos títulos, fonte de sistema, um segundo destaque de cor.
