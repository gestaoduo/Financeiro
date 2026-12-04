/**
 * Painel de margem da proposta: MC, lucro, semáforo, preço mínimo e desconto máximo.
 * Fórmulas em docs/spec-v1-margem-e-desconto.md, seção 5. Função pura, sem I/O.
 */
import {
  dividirArredondando,
  exigirCentavos,
  exigirPontosBase,
  paraNumeroSeguro,
  PB_100,
  PB_100_BIG,
  ratearArredondando,
  type Centavos,
  type PontosBase,
} from "@/shared/numeros";

export const MENSAGEM_PARAMETROS_IMPOSSIVEIS = "Parâmetros impossíveis: reduza o fixo ou o lucro mínimo";

export type Semaforo = "verde" | "amarelo" | "vermelho";

export type AlertaProposta =
  | "parametros_impossiveis"
  | "preco_abaixo_do_minimo"
  | "desconto_acima_do_maximo";

export interface EntradaMargemProposta {
  /** Preço da proposta antes do desconto. */
  precoTabelaCentavos: Centavos;
  /** Desconto digitado pelo vendedor. Padrão: 0. */
  descontoAplicadoPb?: PontosBase;

  custoProdutosCentavos: Centavos;
  maoObraTerceiraCentavos?: Centavos;
  deslocamentoCentavos?: Centavos;

  impostoNotaPb: PontosBase;
  comissaoPb: PontosBase;
  taxasRecebimentoPb: PontosBase;

  fixoReferenciaPb: PontosBase;
  lucroMinimoPb: PontosBase;
  lucroAlvoPb: PontosBase;
}

export interface ResultadoMargemProposta {
  precoTabelaCentavos: Centavos;
  descontoAplicadoPb: PontosBase;
  descontoAplicadoCentavos: Centavos;
  /** Preço final, já com o desconto. Base de todas as linhas abaixo. */
  precoCentavos: Centavos;

  custoVariavelCentavos: Centavos;

  impostoNotaCentavos: Centavos;
  comissaoCentavos: Centavos;
  taxasRecebimentoCentavos: Centavos;
  deducoesPb: PontosBase;
  deducoesCentavos: Centavos;

  margemContribuicaoCentavos: Centavos;
  margemContribuicaoPb: PontosBase;

  fixoReferenciaPb: PontosBase;
  fixoReferenciaCentavos: Centavos;

  lucroCentavos: Centavos;
  lucroPb: PontosBase;
  semaforo: Semaforo;

  /** `null` quando os parâmetros são impossíveis. */
  precoMinimoCentavos: Centavos | null;
  /** Sobre o preço de tabela. 0 se o preço de tabela já está abaixo do mínimo. */
  descontoMaximoPb: PontosBase | null;
  descontoMaximoCentavos: Centavos | null;

  alertas: AlertaProposta[];
  /** Desconto acima do máximo: precisa da aprovação do dono. */
  exigeAprovacaoDono: boolean;
}

export function calcularMargemProposta(entrada: EntradaMargemProposta): ResultadoMargemProposta {
  const S = PB_100_BIG;

  const precoTabela = exigirCentavos("precoTabelaCentavos", entrada.precoTabelaCentavos, { minimo: 1 });
  const desconto = exigirPontosBase("descontoAplicadoPb", entrada.descontoAplicadoPb ?? 0, {
    maximo: PB_100 - 1,
  });

  const custoVariavel =
    exigirCentavos("custoProdutosCentavos", entrada.custoProdutosCentavos, { minimo: 0 }) +
    exigirCentavos("maoObraTerceiraCentavos", entrada.maoObraTerceiraCentavos ?? 0, { minimo: 0 }) +
    exigirCentavos("deslocamentoCentavos", entrada.deslocamentoCentavos ?? 0, { minimo: 0 });

  const imposto = exigirPontosBase("impostoNotaPb", entrada.impostoNotaPb);
  const comissao = exigirPontosBase("comissaoPb", entrada.comissaoPb);
  const taxas = exigirPontosBase("taxasRecebimentoPb", entrada.taxasRecebimentoPb);
  const fixo = exigirPontosBase("fixoReferenciaPb", entrada.fixoReferenciaPb);
  const lucroMinimo = exigirPontosBase("lucroMinimoPb", entrada.lucroMinimoPb);
  const lucroAlvo = exigirPontosBase("lucroAlvoPb", entrada.lucroAlvoPb);

  // Preço com desconto
  const descontoCentavos = dividirArredondando(precoTabela * desconto, S, "meio");
  const preco = precoTabela - descontoCentavos;

  // Deduções: linhas arredondadas de modo a somar o total arredondado
  const deducoesPb = imposto + comissao + taxas;
  const [impostoCentavos, comissaoCentavos, taxasCentavos] = ratearArredondando(
    [preco * imposto, preco * comissao, preco * taxas],
    S,
  ) as [number, number, number];
  const deducoesCentavos = impostoCentavos + comissaoCentavos + taxasCentavos;

  // Valores exatos, escalados por 10.000 (centavos × pontos-base), sem arredondar
  const mcEscalado = preco * S - custoVariavel * S - preco * deducoesPb;
  const lucroEscalado = mcEscalado - preco * fixo;

  // Valores exibidos: cada linha do painel fecha com a anterior
  const mcCentavos = paraNumeroSeguro(preco - custoVariavel) - deducoesCentavos;
  const fixoCentavos = paraNumeroSeguro(dividirArredondando(preco * fixo, S, "meio"));
  const lucroCentavos = mcCentavos - fixoCentavos;

  let semaforo: Semaforo;
  if (lucroEscalado < 0n) semaforo = "vermelho";
  else if (lucroEscalado >= preco * lucroAlvo) semaforo = "verde";
  else semaforo = "amarelo";

  const resultadoBase = {
    precoTabelaCentavos: paraNumeroSeguro(precoTabela),
    descontoAplicadoPb: paraNumeroSeguro(desconto),
    descontoAplicadoCentavos: paraNumeroSeguro(descontoCentavos),
    precoCentavos: paraNumeroSeguro(preco),
    custoVariavelCentavos: paraNumeroSeguro(custoVariavel),
    impostoNotaCentavos: impostoCentavos,
    comissaoCentavos,
    taxasRecebimentoCentavos: taxasCentavos,
    deducoesPb: paraNumeroSeguro(deducoesPb),
    deducoesCentavos,
    margemContribuicaoCentavos: mcCentavos,
    margemContribuicaoPb: paraNumeroSeguro(dividirArredondando(mcEscalado, preco, "meio")),
    fixoReferenciaPb: paraNumeroSeguro(fixo),
    fixoReferenciaCentavos: fixoCentavos,
    lucroCentavos,
    lucroPb: paraNumeroSeguro(dividirArredondando(lucroEscalado, preco, "meio")),
    semaforo,
  };

  // Preço mínimo = CV / (1 − deduções − fixo − lucro mínimo)
  const divisor = S - deducoesPb - fixo - lucroMinimo;
  if (divisor <= 0n) {
    return {
      ...resultadoBase,
      precoMinimoCentavos: null,
      descontoMaximoPb: null,
      descontoMaximoCentavos: null,
      alertas: ["parametros_impossiveis"],
      exigeAprovacaoDono: desconto > 0n,
    };
  }

  // Arredonda para cima: o preço mínimo nunca fica abaixo do exato
  const precoMinimo = dividirArredondando(custoVariavel * S, divisor, "cima");

  let descontoMaximoPb: bigint;
  let descontoMaximoCentavos: bigint;
  if (precoMinimo >= precoTabela) {
    descontoMaximoPb = 0n;
    descontoMaximoCentavos = 0n;
  } else {
    // 1 − precoMinimoExato / precoTabela, em pontos-base, a partir dos valores exatos
    const base = divisor * precoTabela;
    descontoMaximoPb = dividirArredondando((base - custoVariavel * S) * S, base, "meio");
    descontoMaximoCentavos = precoTabela - precoMinimo;
  }

  // O vendedor vê o desconto máximo em pontos-base (ex.: 35,64%). Aplicar exatamente esse
  // valor é permitido, mesmo que o arredondamento deixe o preço alguns centavos abaixo do mínimo.
  const descontoDentroDoMaximo = desconto > 0n && desconto <= descontoMaximoPb;

  const alertas: AlertaProposta[] = [];
  if (preco < precoMinimo && !descontoDentroDoMaximo) alertas.push("preco_abaixo_do_minimo");
  if (desconto > descontoMaximoPb) alertas.push("desconto_acima_do_maximo");

  return {
    ...resultadoBase,
    precoMinimoCentavos: paraNumeroSeguro(precoMinimo),
    descontoMaximoPb: paraNumeroSeguro(descontoMaximoPb),
    descontoMaximoCentavos: paraNumeroSeguro(descontoMaximoCentavos),
    alertas,
    exigeAprovacaoDono: desconto > descontoMaximoPb,
  };
}
