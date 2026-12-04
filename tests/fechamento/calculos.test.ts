import { describe, expect, it } from "vitest";
import {
  calcularFechamentoMes,
  calcularPctFixoMedia,
  situacaoDoFixo,
  totalizarLancamentos,
  verificarPodeFechar,
  type FechamentoParaMedia,
} from "@/modules/fechamento/calculos";

describe("totalizarLancamentos", () => {
  it("soma por tipo: receita positiva, saídas viram totais positivos", () => {
    const totais = totalizarLancamentos([
      { tipo: "receita", valorCentavos: 6000000 },
      { tipo: "receita", valorCentavos: 4000000 },
      { tipo: "custo_variavel", valorCentavos: -3000000 },
      { tipo: "despesa_variavel", valorCentavos: -2000000 },
      { tipo: "fixo", valorCentavos: -3000000 },
      { tipo: "fixo", valorCentavos: -500000 },
      { tipo: "ignorar", valorCentavos: -999999 },
    ]);
    expect(totais).toEqual({
      faturamentoCentavos: 10000000,
      custoVariavelCentavos: 3000000,
      despesaVariavelCentavos: 2000000,
      fixoCentavos: 3500000,
      quantidadeAClassificar: 0,
    });
  });

  it("estorno numa categoria de custo reduz o total", () => {
    const totais = totalizarLancamentos([
      { tipo: "fixo", valorCentavos: -100000 },
      { tipo: "fixo", valorCentavos: 20000 },
    ]);
    expect(totais.fixoCentavos).toBe(80000);
  });

  it("conta os lançamentos a classificar", () => {
    const totais = totalizarLancamentos([
      { tipo: "a_classificar", valorCentavos: -100 },
      { tipo: "a_classificar", valorCentavos: 200 },
    ]);
    expect(totais.quantidadeAClassificar).toBe(2);
  });
});

describe("verificarPodeFechar", () => {
  it("bloqueia o fechamento com lançamentos a classificar", () => {
    const r = verificarPodeFechar({ quantidadeAClassificar: 3 });
    expect(r.pode).toBe(false);
    if (!r.pode) expect(r.motivo).toBe("Há 3 lançamentos a classificar.");
  });
  it("singular para 1 lançamento", () => {
    const r = verificarPodeFechar({ quantidadeAClassificar: 1 });
    if (!r.pode) expect(r.motivo).toBe("Há 1 lançamento a classificar.");
  });
  it("libera quando tudo está classificado", () => {
    expect(verificarPodeFechar({ quantidadeAClassificar: 0 }).pode).toBe(true);
  });
});

describe("calcularFechamentoMes", () => {
  it("calcula MC, lucro e % de fixo do mês", () => {
    const r = calcularFechamentoMes({
      faturamentoCentavos: 10000000,
      custoVariavelCentavos: 3000000,
      despesaVariavelCentavos: 2000000,
      fixoCentavos: 3500000,
    });
    expect(r.margemContribuicaoCentavos).toBe(5000000);
    expect(r.margemContribuicaoPb).toBe(5000);
    expect(r.lucroCentavos).toBe(1500000);
    expect(r.lucroPb).toBe(1500);
    expect(r.pctFixoMesPb).toBe(3500);
  });

  it("sem faturamento, os percentuais ficam nulos", () => {
    const r = calcularFechamentoMes({
      faturamentoCentavos: 0,
      custoVariavelCentavos: 0,
      despesaVariavelCentavos: 0,
      fixoCentavos: 3500000,
    });
    expect(r.lucroCentavos).toBe(-3500000);
    expect(r.pctFixoMesPb).toBeNull();
    expect(r.margemContribuicaoPb).toBeNull();
    expect(r.lucroPb).toBeNull();
  });
});

describe("situacaoDoFixo (frase-guia do painel)", () => {
  it("faltam R$ X de margem", () => {
    expect(situacaoDoFixo({ margemContribuicaoCentavos: 2000000, fixoCentavos: 3500000 })).toEqual({
      tipo: "faltam",
      valorCentavos: 1500000,
    });
  });
  it("fixo coberto, com o lucro até agora", () => {
    expect(situacaoDoFixo({ margemContribuicaoCentavos: 5000000, fixoCentavos: 3500000 })).toEqual({
      tipo: "coberto",
      valorCentavos: 1500000,
    });
  });
  it("margem exatamente igual ao fixo conta como coberto", () => {
    expect(situacaoDoFixo({ margemContribuicaoCentavos: 100, fixoCentavos: 100 })).toEqual({
      tipo: "coberto",
      valorCentavos: 0,
    });
  });
});

describe("calcularPctFixoMedia", () => {
  const fechamentos: FechamentoParaMedia[] = [
    { mes: "2026-07", status: "fechado", faturamentoCentavos: 5000000, fixoCentavos: 4000000 },
    { mes: "2026-10", status: "fechado", faturamentoCentavos: 12000000, fixoCentavos: 3400000 },
    { mes: "2026-08", status: "fechado", faturamentoCentavos: 10000000, fixoCentavos: 3500000 },
    { mes: "2026-09", status: "fechado", faturamentoCentavos: 8000000, fixoCentavos: 3600000 },
    { mes: "2026-11", status: "aberto", faturamentoCentavos: 1000000, fixoCentavos: 9000000 },
  ];

  it("usa os 3 últimos meses fechados: soma do fixo / soma do faturamento", () => {
    // (35 + 36 + 34) / (100 + 80 + 120) = 105 / 300 = 35%
    const r = calcularPctFixoMedia(fechamentos, { pctFixoManualPb: 3000 });
    expect(r).toEqual({
      pctPb: 3500,
      origem: "media_3m",
      mesesUsados: ["2026-10", "2026-09", "2026-08"],
    });
  });

  it("respeita o mês limite (inclusive)", () => {
    const r = calcularPctFixoMedia(fechamentos, { ateMes: "2026-09", pctFixoManualPb: null });
    // (40 + 35 + 36) / (50 + 100 + 80) = 111 / 230 = 48,26%
    expect(r.pctPb).toBe(4826);
    expect(r.mesesUsados).toEqual(["2026-09", "2026-08", "2026-07"]);
  });

  it("com menos de 3 meses fechados, usa os disponíveis", () => {
    const r = calcularPctFixoMedia(fechamentos, { ateMes: "2026-08", pctFixoManualPb: 3000 });
    // (40 + 35) / (50 + 100) = 50%
    expect(r).toEqual({ pctPb: 5000, origem: "media_parcial", mesesUsados: ["2026-08", "2026-07"] });
  });

  it("sem meses fechados, usa o valor manual dos parâmetros", () => {
    const r = calcularPctFixoMedia([], { pctFixoManualPb: 3000 });
    expect(r).toEqual({ pctPb: 3000, origem: "manual", mesesUsados: [] });
  });

  it("sem meses e sem valor manual, fica indisponível", () => {
    const r = calcularPctFixoMedia([], { pctFixoManualPb: null });
    expect(r).toEqual({ pctPb: null, origem: "indisponivel", mesesUsados: [] });
  });

  it("faturamento somado zero cai para o manual", () => {
    const r = calcularPctFixoMedia(
      [{ mes: "2026-10", status: "fechado", faturamentoCentavos: 0, fixoCentavos: 100 }],
      { pctFixoManualPb: 3000 },
    );
    expect(r.origem).toBe("manual");
    expect(r.pctPb).toBe(3000);
  });

  it("rejeita mês em formato inválido", () => {
    expect(() =>
      calcularPctFixoMedia(
        [{ mes: "2026-1", status: "fechado", faturamentoCentavos: 1, fixoCentavos: 1 }],
        { pctFixoManualPb: null },
      ),
    ).toThrow();
  });
});
