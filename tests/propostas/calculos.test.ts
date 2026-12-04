import { describe, expect, it } from "vitest";
import {
  calcularMargemProposta,
  MENSAGEM_PARAMETROS_IMPOSSIVEIS,
  type EntradaMargemProposta,
} from "@/modules/propostas/calculos";

/** Caso de exemplo da spec (docs/spec-v1-margem-e-desconto.md, seção 6). */
const casoSpec: EntradaMargemProposta = {
  precoTabelaCentavos: 3340524, // R$ 33.405,24
  custoProdutosCentavos: 645000, // R$ 6.450,00
  impostoNotaPb: 1800, // 18%
  comissaoPb: 100, // 1%
  taxasRecebimentoPb: 100, // 1%
  fixoReferenciaPb: 3500, // 35%
  lucroMinimoPb: 1500, // 15%
  lucroAlvoPb: 2000, // 20%
};

describe("calcularMargemProposta: caso da spec", () => {
  const r = calcularMargemProposta(casoSpec);

  it("deduções de 20% = R$ 6.681,05", () => {
    expect(r.deducoesPb).toBe(2000);
    expect(r.deducoesCentavos).toBe(668105);
    // as linhas do painel somam o total
    expect(r.impostoNotaCentavos + r.comissaoCentavos + r.taxasRecebimentoCentavos).toBe(668105);
  });

  it("MC = R$ 20.274,19 (60,69%)", () => {
    expect(r.margemContribuicaoCentavos).toBe(2027419);
    expect(r.margemContribuicaoPb).toBe(6069);
  });

  it("lucro estimado = 25,69% (≈ R$ 8.582) e semáforo verde", () => {
    expect(r.lucroPb).toBe(2569);
    expect(r.lucroCentavos).toBe(858236);
    expect(r.semaforo).toBe("verde");
  });

  it("preço mínimo = R$ 21.500,00", () => {
    expect(r.precoMinimoCentavos).toBe(2150000);
  });

  it("desconto máximo = 35,64% (R$ 11.905,24)", () => {
    expect(r.descontoMaximoPb).toBe(3564);
    expect(r.descontoMaximoCentavos).toBe(1190524);
  });

  it("sem desconto aplicado, não há alerta nem aprovação", () => {
    expect(r.precoCentavos).toBe(3340524);
    expect(r.descontoAplicadoCentavos).toBe(0);
    expect(r.alertas).toEqual([]);
    expect(r.exigeAprovacaoDono).toBe(false);
  });
});

describe("calcularMargemProposta: desconto aplicado", () => {
  it("recalcula sobre o preço com desconto", () => {
    const r = calcularMargemProposta({ ...casoSpec, descontoAplicadoPb: 1000 }); // 10%
    expect(r.descontoAplicadoCentavos).toBe(334052);
    expect(r.precoCentavos).toBe(3006472);
    // desconto máximo continua sendo sobre o preço de tabela
    expect(r.descontoMaximoPb).toBe(3564);
    expect(r.exigeAprovacaoDono).toBe(false);
  });

  it("desconto igual ao máximo exibido não exige aprovação", () => {
    const r = calcularMargemProposta({ ...casoSpec, descontoAplicadoPb: 3564 });
    expect(r.exigeAprovacaoDono).toBe(false);
    // o arredondamento deixa o preço R$ 0,39 abaixo do mínimo exato; aceito de propósito
    expect(r.precoCentavos).toBe(2149961);
    expect(r.alertas).toEqual([]);
  });

  it("desconto acima do máximo exige aprovação do dono", () => {
    const r = calcularMargemProposta({ ...casoSpec, descontoAplicadoPb: 3565 });
    expect(r.exigeAprovacaoDono).toBe(true);
    expect(r.alertas).toContain("desconto_acima_do_maximo");
  });
});

describe("calcularMargemProposta: custo variável", () => {
  it("soma produtos, mão de obra terceirizada e deslocamento", () => {
    const r = calcularMargemProposta({
      ...casoSpec,
      custoProdutosCentavos: 500000,
      maoObraTerceiraCentavos: 100000,
      deslocamentoCentavos: 45000,
    });
    expect(r.custoVariavelCentavos).toBe(645000);
    expect(r.margemContribuicaoCentavos).toBe(2027419);
    expect(r.precoMinimoCentavos).toBe(2150000);
  });
});

describe("calcularMargemProposta: casos-limite", () => {
  it("fixo alto gera 'parâmetros impossíveis'", () => {
    const r = calcularMargemProposta({ ...casoSpec, fixoReferenciaPb: 6500 }); // 20 + 65 + 15 = 100%
    expect(r.precoMinimoCentavos).toBeNull();
    expect(r.descontoMaximoPb).toBeNull();
    expect(r.descontoMaximoCentavos).toBeNull();
    expect(r.alertas).toContain("parametros_impossiveis");
    expect(MENSAGEM_PARAMETROS_IMPOSSIVEIS).toBe(
      "Parâmetros impossíveis: reduza o fixo ou o lucro mínimo",
    );
    // a margem continua sendo mostrada
    expect(r.margemContribuicaoCentavos).toBe(2027419);
  });

  it("parâmetros impossíveis: qualquer desconto exige aprovação", () => {
    const r = calcularMargemProposta({ ...casoSpec, fixoReferenciaPb: 7000, descontoAplicadoPb: 100 });
    expect(r.exigeAprovacaoDono).toBe(true);
  });

  it("preço de tabela já abaixo do mínimo: desconto máximo 0% e alerta", () => {
    const r = calcularMargemProposta({ ...casoSpec, precoTabelaCentavos: 2000000 }); // R$ 20.000
    expect(r.precoMinimoCentavos).toBe(2150000);
    expect(r.descontoMaximoPb).toBe(0);
    expect(r.descontoMaximoCentavos).toBe(0);
    expect(r.alertas).toContain("preco_abaixo_do_minimo");
    // MC = 20.000 − 6.450 − 4.000 = 9.550 (47,75%); lucro 12,75% → amarelo
    expect(r.margemContribuicaoCentavos).toBe(955000);
    expect(r.lucroPb).toBe(1275);
    expect(r.semaforo).toBe("amarelo");
  });

  it("preço abaixo do mínimo: qualquer desconto exige aprovação", () => {
    const r = calcularMargemProposta({
      ...casoSpec,
      precoTabelaCentavos: 2000000,
      descontoAplicadoPb: 1,
    });
    expect(r.exigeAprovacaoDono).toBe(true);
  });

  it("desconto que leva o preço abaixo do mínimo gera alerta", () => {
    const r = calcularMargemProposta({ ...casoSpec, descontoAplicadoPb: 4000 });
    expect(r.alertas).toContain("preco_abaixo_do_minimo");
    expect(r.alertas).toContain("desconto_acima_do_maximo");
  });

  it("lucro negativo deixa o semáforo vermelho", () => {
    const r = calcularMargemProposta({ ...casoSpec, precoTabelaCentavos: 1000000 });
    // MC = 10.000 − 6.450 − 2.000 = 1.550 (15,5%); lucro −19,5%
    expect(r.lucroPb).toBe(-1950);
    expect(r.lucroCentavos).toBe(-195000);
    expect(r.semaforo).toBe("vermelho");
  });
});

describe("calcularMargemProposta: fronteiras do semáforo", () => {
  // preço R$ 1.000, deduções 20%, fixo 35%, alvo 20%
  const base: EntradaMargemProposta = { ...casoSpec, precoTabelaCentavos: 100000 };

  it("lucro exatamente no alvo = verde", () => {
    expect(calcularMargemProposta({ ...base, custoProdutosCentavos: 25000 }).semaforo).toBe("verde");
  });
  it("lucro um centavo abaixo do alvo = amarelo", () => {
    expect(calcularMargemProposta({ ...base, custoProdutosCentavos: 25001 }).semaforo).toBe("amarelo");
  });
  it("lucro exatamente zero = amarelo", () => {
    expect(calcularMargemProposta({ ...base, custoProdutosCentavos: 45000 }).semaforo).toBe("amarelo");
  });
  it("lucro um centavo negativo = vermelho", () => {
    expect(calcularMargemProposta({ ...base, custoProdutosCentavos: 45001 }).semaforo).toBe("vermelho");
  });
});

describe("calcularMargemProposta: validação da entrada", () => {
  it("rejeita preço de tabela zero ou negativo", () => {
    expect(() => calcularMargemProposta({ ...casoSpec, precoTabelaCentavos: 0 })).toThrow();
    expect(() => calcularMargemProposta({ ...casoSpec, precoTabelaCentavos: -1 })).toThrow();
  });
  it("rejeita centavos não inteiros", () => {
    expect(() => calcularMargemProposta({ ...casoSpec, custoProdutosCentavos: 10.5 })).toThrow();
  });
  it("rejeita percentuais fora de 0–100%", () => {
    expect(() => calcularMargemProposta({ ...casoSpec, impostoNotaPb: 10001 })).toThrow();
    expect(() => calcularMargemProposta({ ...casoSpec, comissaoPb: -1 })).toThrow();
  });
  it("rejeita desconto de 100% ou mais", () => {
    expect(() => calcularMargemProposta({ ...casoSpec, descontoAplicadoPb: 10000 })).toThrow();
  });
});
