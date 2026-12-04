/**
 * Representação numérica do sistema. Nunca usar float para dinheiro.
 *
 * - Dinheiro: centavos inteiros (`Centavos`). R$ 33.405,24 = 3340524.
 * - Percentuais: pontos-base inteiros (`PontosBase`). 1% = 100; 100% = 10000.
 *
 * Contas intermediárias usam `bigint` e só arredondam no fim, de forma explícita.
 */

export type Centavos = number;
export type PontosBase = number;

/** 100% em pontos-base. */
export const PB_100 = 10000;
export const PB_100_BIG = 10000n;

export class ErroEntradaInvalida extends RangeError {
  constructor(mensagem: string) {
    super(mensagem);
    this.name = "ErroEntradaInvalida";
  }
}

export type ModoArredondamento = "meio" | "cima" | "baixo";

/**
 * Divide inteiros com arredondamento explícito.
 * - "meio": para o mais próximo; empate vai para longe do zero.
 * - "cima": teto. "baixo": piso.
 */
export function dividirArredondando(
  numerador: bigint,
  denominador: bigint,
  modo: ModoArredondamento,
): bigint {
  if (denominador === 0n) throw new ErroEntradaInvalida("Divisão por zero");
  if (denominador < 0n) {
    numerador = -numerador;
    denominador = -denominador;
  }
  const quociente = numerador / denominador; // trunca em direção a zero
  const resto = numerador % denominador;
  if (resto === 0n) return quociente;

  switch (modo) {
    case "baixo":
      return numerador < 0n ? quociente - 1n : quociente;
    case "cima":
      return numerador > 0n ? quociente + 1n : quociente;
    case "meio": {
      const restoAbs = resto < 0n ? -resto : resto;
      if (2n * restoAbs >= denominador) return numerador < 0n ? quociente - 1n : quociente + 1n;
      return quociente;
    }
  }
}

/** Converte `bigint` para `number`, garantindo que cabe sem perda. */
export function paraNumeroSeguro(valor: bigint): number {
  const n = Number(valor);
  if (!Number.isSafeInteger(n)) throw new ErroEntradaInvalida(`Valor fora do limite seguro: ${valor}`);
  return n;
}

/**
 * Converte um decimal (texto "1234.56" ou número) para inteiro escalado por 10^casas,
 * sem passar por aritmética de float. Arredonda a casa seguinte, meio para longe do zero.
 */
function decimalParaInteiro(valor: string | number, casas: number): number {
  let texto: string;
  if (typeof valor === "number") {
    if (!Number.isFinite(valor)) throw new ErroEntradaInvalida(`Número inválido: ${valor}`);
    texto = String(valor);
    // String() usa notação científica para valores muito pequenos ou muito grandes
    if (/e/i.test(texto)) {
      if (Math.abs(valor) >= 1e21) throw new ErroEntradaInvalida(`Número grande demais: ${valor}`);
      texto = valor.toFixed(casas + 2);
    }
  } else {
    texto = valor.trim();
  }

  const m = /^(-?)(\d+)(?:\.(\d+))?$/.exec(texto);
  if (!m) throw new ErroEntradaInvalida(`Decimal inválido: "${texto}" (use ponto como separador decimal)`);
  const [, sinal, inteiro, fracao = ""] = m;

  const fracaoAjustada = fracao.padEnd(casas + 1, "0");
  const principal = BigInt(inteiro + fracaoAjustada.slice(0, casas));
  const proximoDigito = Number(fracaoAjustada[casas]);
  const absoluto = proximoDigito >= 5 ? principal + 1n : principal;

  return paraNumeroSeguro(sinal === "-" ? -absoluto : absoluto);
}

/** "33405.24" ou 33405.24 → 3340524 centavos. */
export function reaisParaCentavos(valor: string | number): Centavos {
  return decimalParaInteiro(valor, 2);
}

/** 18 (%) → 1800 pontos-base; "60.69" → 6069. */
export function pontosBaseDe(percentual: string | number): PontosBase {
  return decimalParaInteiro(percentual, 2);
}

/**
 * Arredonda várias partes (já escaladas) de modo que a soma das partes arredondadas
 * seja igual ao total arredondado (método do maior resto). Usado para as linhas
 * do painel (imposto, comissão, taxas) baterem com o total de deduções.
 * As partes não podem ser negativas.
 */
export function ratearArredondando(partesEscaladas: bigint[], escala: bigint): number[] {
  if (escala <= 0n) throw new ErroEntradaInvalida("Escala deve ser positiva");
  if (partesEscaladas.some((p) => p < 0n)) throw new ErroEntradaInvalida("Partes não podem ser negativas");

  const total = partesEscaladas.reduce((a, b) => a + b, 0n);
  const alvo = dividirArredondando(total, escala, "meio");

  const pisos = partesEscaladas.map((p) => p / escala);
  let falta = alvo - pisos.reduce((a, b) => a + b, 0n);

  const ordemPorResto = partesEscaladas
    .map((p, i) => ({ i, resto: p % escala }))
    .sort((a, b) => (b.resto > a.resto ? 1 : b.resto < a.resto ? -1 : a.i - b.i));

  const resultado = [...pisos];
  for (const { i } of ordemPorResto) {
    if (falta <= 0n) break;
    resultado[i] = (resultado[i] ?? 0n) + 1n;
    falta -= 1n;
  }
  return resultado.map(paraNumeroSeguro);
}

/** Garante centavos inteiros dentro do limite seguro. */
export function exigirCentavos(nome: string, valor: number, opcoes: { minimo?: number } = {}): bigint {
  if (!Number.isSafeInteger(valor)) {
    throw new ErroEntradaInvalida(`${nome} deve ser um número inteiro de centavos (recebido: ${valor})`);
  }
  if (opcoes.minimo !== undefined && valor < opcoes.minimo) {
    throw new ErroEntradaInvalida(`${nome} deve ser no mínimo ${opcoes.minimo} (recebido: ${valor})`);
  }
  return BigInt(valor);
}

/** Garante pontos-base inteiros num intervalo (padrão 0% a 100%). */
export function exigirPontosBase(
  nome: string,
  valor: number,
  opcoes: { minimo?: number; maximo?: number } = {},
): bigint {
  const { minimo = 0, maximo = PB_100 } = opcoes;
  if (!Number.isInteger(valor) || valor < minimo || valor > maximo) {
    throw new ErroEntradaInvalida(
      `${nome} deve ser inteiro entre ${minimo} e ${maximo} pontos-base (recebido: ${valor})`,
    );
  }
  return BigInt(valor);
}
