/** Tipos do domínio financeiro compartilhados entre módulos. */

export const TIPOS_CATEGORIA = [
  "custo_variavel",
  "despesa_variavel",
  "fixo",
  "receita",
  "ignorar",
  "a_classificar",
] as const;

export type TipoCategoria = (typeof TIPOS_CATEGORIA)[number];

export const PERFIS = ["dono", "financeiro", "vendedor"] as const;
export type Perfil = (typeof PERFIS)[number];

export type StatusFechamento = "aberto" | "fechado";

/** Mês no formato AAAA-MM. */
export type Mes = string;

const REGEX_MES = /^\d{4}-(0[1-9]|1[0-2])$/;

export function ehMesValido(mes: string): mes is Mes {
  return REGEX_MES.test(mes);
}
