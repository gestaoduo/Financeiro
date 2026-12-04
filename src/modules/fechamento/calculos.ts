/**
 * Cálculos do fechamento mensal: totais por tipo, MC, lucro, % de fixo do mês
 * e % de fixo de referência (média dos últimos 3 meses fechados).
 * Fórmulas em docs/spec-v1-margem-e-desconto.md, seção 5. Funções puras, sem I/O.
 */
import { ehMesValido, type Mes, type StatusFechamento, type TipoCategoria } from "@/shared/dominio";
import {
  dividirArredondando,
  ErroEntradaInvalida,
  exigirCentavos,
  paraNumeroSeguro,
  PB_100_BIG,
  type Centavos,
  type PontosBase,
} from "@/shared/numeros";

export interface LancamentoParaFechamento {
  tipo: TipoCategoria;
  /** Positivo = entrada, negativo = saída. */
  valorCentavos: Centavos;
}

export interface TotaisDoMes {
  faturamentoCentavos: Centavos;
  custoVariavelCentavos: Centavos;
  despesaVariavelCentavos: Centavos;
  fixoCentavos: Centavos;
}

export interface TotaisComPendencias extends TotaisDoMes {
  quantidadeAClassificar: number;
}

/**
 * Soma os lançamentos do mês por tipo de categoria.
 * Receita soma como vem; nos gastos, saída (negativa) vira total positivo e estorno reduz.
 * "ignorar" fica de fora; "a_classificar" só é contado (impede o fechamento).
 */
export function totalizarLancamentos(lancamentos: LancamentoParaFechamento[]): TotaisComPendencias {
  let receita = 0n;
  let cv = 0n;
  let dv = 0n;
  let fixo = 0n;
  let aClassificar = 0;

  for (const l of lancamentos) {
    const valor = exigirCentavos("valorCentavos", l.valorCentavos);
    switch (l.tipo) {
      case "receita":
        receita += valor;
        break;
      case "custo_variavel":
        cv -= valor;
        break;
      case "despesa_variavel":
        dv -= valor;
        break;
      case "fixo":
        fixo -= valor;
        break;
      case "a_classificar":
        aClassificar += 1;
        break;
      case "ignorar":
        break;
    }
  }

  return {
    faturamentoCentavos: paraNumeroSeguro(receita),
    custoVariavelCentavos: paraNumeroSeguro(cv),
    despesaVariavelCentavos: paraNumeroSeguro(dv),
    fixoCentavos: paraNumeroSeguro(fixo),
    quantidadeAClassificar: aClassificar,
  };
}

export type VerificacaoFechamento = { pode: true } | { pode: false; motivo: string };

/** O mês não pode ser fechado enquanto houver lançamentos a classificar. */
export function verificarPodeFechar(totais: { quantidadeAClassificar: number }): VerificacaoFechamento {
  const n = totais.quantidadeAClassificar;
  if (n <= 0) return { pode: true };
  return {
    pode: false,
    motivo: n === 1 ? "Há 1 lançamento a classificar." : `Há ${n} lançamentos a classificar.`,
  };
}

export interface ResultadoFechamentoMes extends TotaisDoMes {
  margemContribuicaoCentavos: Centavos;
  lucroCentavos: Centavos;
  /** Percentuais sobre o faturamento; `null` se o faturamento for zero ou negativo. */
  margemContribuicaoPb: PontosBase | null;
  lucroPb: PontosBase | null;
  pctFixoMesPb: PontosBase | null;
}

export function calcularFechamentoMes(totais: TotaisDoMes): ResultadoFechamentoMes {
  const fat = exigirCentavos("faturamentoCentavos", totais.faturamentoCentavos);
  const cv = exigirCentavos("custoVariavelCentavos", totais.custoVariavelCentavos);
  const dv = exigirCentavos("despesaVariavelCentavos", totais.despesaVariavelCentavos);
  const fixo = exigirCentavos("fixoCentavos", totais.fixoCentavos);

  const mc = fat - cv - dv;
  const lucro = mc - fixo;
  const pct = (valor: bigint): PontosBase | null =>
    fat > 0n ? paraNumeroSeguro(dividirArredondando(valor * PB_100_BIG, fat, "meio")) : null;

  return {
    ...totais,
    margemContribuicaoCentavos: paraNumeroSeguro(mc),
    lucroCentavos: paraNumeroSeguro(lucro),
    margemContribuicaoPb: pct(mc),
    lucroPb: pct(lucro),
    pctFixoMesPb: pct(fixo),
  };
}

export type SituacaoDoFixo =
  | { tipo: "faltam"; valorCentavos: Centavos }
  | { tipo: "coberto"; valorCentavos: Centavos };

/**
 * Frase-guia do painel do mês:
 * "Para pagar o fixo deste mês faltam R$ X de margem" ou "Fixo coberto. Lucro até agora: R$ X".
 */
export function situacaoDoFixo(valores: {
  margemContribuicaoCentavos: Centavos;
  fixoCentavos: Centavos;
}): SituacaoDoFixo {
  const diferenca = valores.margemContribuicaoCentavos - valores.fixoCentavos;
  return diferenca >= 0
    ? { tipo: "coberto", valorCentavos: diferenca }
    : { tipo: "faltam", valorCentavos: -diferenca };
}

export interface FechamentoParaMedia {
  mes: Mes;
  status: StatusFechamento;
  faturamentoCentavos: Centavos;
  fixoCentavos: Centavos;
}

export type OrigemPctFixo = "media_3m" | "media_parcial" | "manual" | "indisponivel";

export interface ResultadoPctFixoMedia {
  pctPb: PontosBase | null;
  origem: OrigemPctFixo;
  /** Do mais recente para o mais antigo. */
  mesesUsados: Mes[];
}

const MESES_NA_MEDIA = 3;

/**
 * % de fixo de referência = soma do fixo / soma do faturamento dos últimos 3 meses fechados.
 * Com menos de 3 meses, usa os disponíveis. Sem meses (ou faturamento zero), usa o valor manual.
 */
export function calcularPctFixoMedia(
  fechamentos: FechamentoParaMedia[],
  opcoes: { ateMes?: Mes; pctFixoManualPb: PontosBase | null },
): ResultadoPctFixoMedia {
  for (const f of fechamentos) {
    if (!ehMesValido(f.mes)) throw new ErroEntradaInvalida(`Mês inválido: "${f.mes}" (use AAAA-MM)`);
  }
  if (opcoes.ateMes !== undefined && !ehMesValido(opcoes.ateMes)) {
    throw new ErroEntradaInvalida(`Mês inválido: "${opcoes.ateMes}" (use AAAA-MM)`);
  }

  const usados = fechamentos
    .filter((f) => f.status === "fechado" && (opcoes.ateMes === undefined || f.mes <= opcoes.ateMes))
    .sort((a, b) => (a.mes < b.mes ? 1 : a.mes > b.mes ? -1 : 0))
    .slice(0, MESES_NA_MEDIA);

  let somaFat = 0n;
  let somaFixo = 0n;
  for (const f of usados) {
    somaFat += exigirCentavos("faturamentoCentavos", f.faturamentoCentavos);
    somaFixo += exigirCentavos("fixoCentavos", f.fixoCentavos);
  }

  if (usados.length === 0 || somaFat <= 0n) {
    return opcoes.pctFixoManualPb === null
      ? { pctPb: null, origem: "indisponivel", mesesUsados: [] }
      : { pctPb: opcoes.pctFixoManualPb, origem: "manual", mesesUsados: [] };
  }

  return {
    pctPb: paraNumeroSeguro(dividirArredondando(somaFixo * PB_100_BIG, somaFat, "meio")),
    origem: usados.length === MESES_NA_MEDIA ? "media_3m" : "media_parcial",
    mesesUsados: usados.map((f) => f.mes),
  };
}
