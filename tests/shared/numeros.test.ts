import { describe, expect, it } from "vitest";
import {
  dividirArredondando,
  pontosBaseDe,
  ratearArredondando,
  reaisParaCentavos,
} from "@/shared/numeros";

describe("reaisParaCentavos", () => {
  it("converte texto e número sem erro de ponto flutuante", () => {
    expect(reaisParaCentavos("33405.24")).toBe(3340524);
    expect(reaisParaCentavos(6450)).toBe(645000);
    expect(reaisParaCentavos("6450")).toBe(645000);
    expect(reaisParaCentavos(1.005)).toBe(101); // em float, 1.005 * 100 = 100.49999...
    expect(reaisParaCentavos(0.1 + 0.2)).toBe(30);
  });

  it("aceita negativos (saídas)", () => {
    expect(reaisParaCentavos("-10.5")).toBe(-1050);
    expect(reaisParaCentavos(-0.015)).toBe(-2);
  });

  it("arredonda a terceira casa (meio para longe do zero)", () => {
    expect(reaisParaCentavos("0.005")).toBe(1);
    expect(reaisParaCentavos("0.004")).toBe(0);
  });

  it("rejeita valores inválidos", () => {
    expect(() => reaisParaCentavos("abc")).toThrow();
    expect(() => reaisParaCentavos("1,50")).toThrow();
    expect(() => reaisParaCentavos(Number.NaN)).toThrow();
    expect(() => reaisParaCentavos(Number.POSITIVE_INFINITY)).toThrow();
  });
});

describe("pontosBaseDe", () => {
  it("converte percentual em pontos-base (1% = 100)", () => {
    expect(pontosBaseDe(18)).toBe(1800);
    expect(pontosBaseDe("60.69")).toBe(6069);
    expect(pontosBaseDe(0.5)).toBe(50);
  });
});

describe("dividirArredondando", () => {
  it("arredonda para o mais próximo, meio para longe do zero", () => {
    expect(dividirArredondando(7n, 2n, "meio")).toBe(4n);
    expect(dividirArredondando(-7n, 2n, "meio")).toBe(-4n);
    expect(dividirArredondando(5n, 3n, "meio")).toBe(2n);
    expect(dividirArredondando(4n, 3n, "meio")).toBe(1n);
    expect(dividirArredondando(6n, 3n, "meio")).toBe(2n);
  });

  it("arredonda para cima e para baixo", () => {
    expect(dividirArredondando(7n, 2n, "cima")).toBe(4n);
    expect(dividirArredondando(7n, 2n, "baixo")).toBe(3n);
    expect(dividirArredondando(-7n, 2n, "cima")).toBe(-3n);
    expect(dividirArredondando(-7n, 2n, "baixo")).toBe(-4n);
    expect(dividirArredondando(6n, 2n, "cima")).toBe(3n);
  });

  it("aceita denominador negativo e rejeita zero", () => {
    expect(dividirArredondando(7n, -2n, "meio")).toBe(-4n);
    expect(() => dividirArredondando(1n, 0n, "meio")).toThrow();
  });
});

describe("ratearArredondando", () => {
  it("arredonda as partes de modo que a soma bata com o total arredondado", () => {
    // 18%, 1% e 1% de R$ 33.405,24, em centavos × 10.000
    const partes = [6012943200n, 334052400n, 334052400n];
    expect(ratearArredondando(partes, 10000n)).toEqual([601295, 33405, 33405]);
  });

  it("não mexe em partes já inteiras", () => {
    expect(ratearArredondando([100n, 200n], 1n)).toEqual([100, 200]);
  });
});
