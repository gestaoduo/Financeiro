# Especificação — Módulo Financeiro (margem, custo fixo e desconto máximo)

## Objetivo

Mostrar, de forma simples e automática:

1. Quanto a empresa gasta de **custo fixo** por mês, em reais e em % do faturamento.
2. Quanto cada **proposta** deixa de **margem de contribuição** e de **lucro**.
3. **Qual o desconto máximo** que a pessoa que está vendendo pode dar sem sair de uma margem saudável.

Os dados vêm do **Bling**, por importação via API. O lançamento manual é só exceção.

---

## 1. Conceitos que o sistema usa

| Termo | O que é | Exemplos |
|---|---|---|
| **Custo variável (CV)** | Gasto que só existe por causa de uma obra/venda específica | Produtos/equipamentos, mão de obra terceirizada da obra, deslocamento/combustível/hospedagem da obra |
| **Despesa variável (DV)** | Percentual que incide sobre o valor da venda | Imposto da nota, comissão (ex.: 1% ARCHCLASS), taxa de boleto/cartão/antecipação, frete |
| **Fixo (CF)** | Gasto que existe mesmo sem obra no mês | Salários e encargos, aluguel, energia, internet, Pulse, contador, softwares, parte fixa do ARCHCLASS, pró-labore, veículos |
| **Margem de contribuição (MC)** | Venda − CV − DV | O que sobra para pagar o fixo |
| **Lucro** | MC − CF | O que sobra depois do fixo |

Regras de classificação:
- Funcionário registrado que recebe todo mês = **fixo**.
- Terceiro contratado só para uma obra e incluído no orçamento dela = **custo variável**, mesmo se for pago por mês.
- Contrato com parte fixa + percentual (ex.: ARCHCLASS) = duas linhas: a parte fixa vai em **fixo** e o percentual em **despesa variável**.
- **Impostos e variáveis nunca entram no cálculo do % de fixo.** Se entrarem, são contados duas vezes.

---

## 2. Modelo de dados

### `categorias_financeiras`
| Campo | Tipo | Observação |
|---|---|---|
| id | uuid | |
| bling_categoria_id | string | ID da categoria no Bling (único) |
| nome | string | Nome vindo do Bling |
| tipo | enum | `custo_variavel`, `despesa_variavel`, `fixo`, `receita`, `ignorar`, `a_classificar` |
| empresa | enum | `muv`, `play` (preparado para mais de uma empresa) |
| atualizado_por / em | | auditoria |

### `lancamentos`
| Campo | Tipo | Observação |
|---|---|---|
| id | uuid | |
| bling_id | string | Único; evita duplicar na reimportação |
| data_competencia | date | Usada para fechar o mês |
| data_pagamento | date | |
| valor | decimal | Positivo = receita, negativo = saída |
| categoria_id | fk | |
| obra_id / proposta_id | fk, opcional | Para ver o custo real por obra |
| origem | enum | `bling`, `manual` |
| descricao | string | |

### `fechamentos_mensais`
| Campo | Tipo |
|---|---|
| empresa, mes (AAAA-MM) | chave |
| faturamento | decimal |
| custo_variavel_total | decimal |
| despesa_variavel_total | decimal |
| fixo_total | decimal |
| margem_contribuicao | decimal |
| lucro | decimal |
| pct_fixo_mes | decimal |
| pct_fixo_media_3m | decimal |
| status | `aberto`, `fechado` |

### `parametros_financeiros` (configuração, por empresa)
| Campo | Exemplo | Observação |
|---|---|---|
| pct_imposto_nota | 18% | Alíquota média sobre a venda |
| pct_comissao_padrao | 1% | ARCHCLASS ou vendedor |
| pct_taxas_recebimento | 1% | Boleto/cartão |
| pct_fixo_referencia | automático | Vem da média de 3 meses; dá para sobrescrever |
| pct_lucro_minimo | 15% | Definido pelo dono |
| pct_lucro_alvo | 20% | Para o semáforo verde |

---

## 3. Importação do Bling

- Usar a **API v3 do Bling** (OAuth2): contas a pagar, contas a receber e categorias financeiras.
- Botão **"Importar mês"** + rotina automática diária.
- Idempotente: se o `bling_id` já existe, atualiza; se não, cria.
- Categoria nova do Bling entra como `a_classificar`.
- **O mês não pode ser fechado enquanto houver lançamentos `a_classificar`.**

---

## 4. Telas

### 4.1 Classificação de categorias (feita uma vez)
- Lista das categorias do Bling com um seletor de tipo: Custo variável / Despesa variável / Fixo / Receita / Ignorar.
- Ao lado de cada tipo, um texto de ajuda curto com a definição e os exemplos da seção 1.
- Filtro "só as não classificadas" e contador no menu: **"3 categorias a classificar"**.

### 4.2 Fechamento do mês
Cards no topo:
- **Faturamento** · **Margem de contribuição (R$ e %)** · **Custo fixo (R$ e %)** · **Lucro (R$ e %)**

Abaixo:
- Gráfico de barras dos últimos 6 meses (faturamento × fixo × lucro).
- Frase-guia: **"Para pagar o fixo deste mês faltam R$ X de margem"** ou **"Fixo coberto. Lucro até agora: R$ X"**.
- Botão **Fechar mês**, que grava `fechamentos_mensais` e atualiza `pct_fixo_media_3m`.

### 4.3 Proposta (painel de margem)
Campos que já existem: itens, custo dos produtos, preço com margem.

Novo painel:

| Linha | Valor |
|---|---|
| Preço da proposta | R$ |
| (−) Custo dos produtos | R$ |
| (−) Mão de obra terceirizada / deslocamento | R$ (campo editável) |
| (−) Imposto da nota | R$ (pct × preço) |
| (−) Comissão | R$ |
| (−) Taxas de recebimento | R$ |
| **= Margem de contribuição** | R$ e % |
| (−) Fixo de referência | % (média de 3 meses) |
| **= Lucro estimado** | R$ e % |
| **Desconto máximo permitido** | % e R$ |
| **Preço mínimo** | R$ |

Semáforo:
- 🟢 **Verde:** lucro ≥ lucro alvo
- 🟡 **Amarelo:** lucro entre 0 e o lucro alvo
- 🔴 **Vermelho:** lucro < 0 (abaixo do ponto de equilíbrio)

Campo **"Desconto aplicado (%)"**: ao digitar, o painel recalcula na hora. Se passar do máximo, aparece um alerta e é preciso aprovação do dono.

**Visões por perfil:**
- **Vendedor:** vê só o semáforo, o desconto máximo e o preço mínimo.
- **Dono/financeiro:** vê o painel completo.

---

## 5. Fórmulas

```
deducoes_pct      = pct_imposto_nota + pct_comissao + pct_taxas_recebimento
custo_variavel_rs = custo_produtos + mao_obra_terceira + deslocamento

MC_rs   = preco − custo_variavel_rs − (preco × deducoes_pct)
MC_pct  = MC_rs / preco

lucro_pct = MC_pct − pct_fixo_referencia
lucro_rs  = preco × lucro_pct

preco_minimo     = custo_variavel_rs / (1 − deducoes_pct − pct_fixo_referencia − pct_lucro_minimo)
desconto_max_pct = 1 − (preco_minimo / preco_tabela)      # se < 0, mostrar 0% e alerta vermelho

pct_fixo_mes      = fixo_total_mes / faturamento_mes
pct_fixo_media_3m = soma(fixo últimos 3 meses fechados) / soma(faturamento últimos 3 meses fechados)
```

Guardas:
- Se `1 − deducoes_pct − pct_fixo_referencia − pct_lucro_minimo ≤ 0`, mostrar o erro **"Parâmetros impossíveis: reduza o fixo ou o lucro mínimo"**.
- Se ainda não houver 3 meses fechados, usar os meses disponíveis ou o valor manual dos parâmetros.

---

## 6. Exemplo para teste (valores ilustrativos)

Entrada:
- Preço da proposta: R$ 33.405,24
- Custo dos produtos: R$ 6.450,00
- Imposto 18% + comissão 1% + taxas 1% = deduções de **20%**
- Fixo de referência: **35%**
- Lucro mínimo: **15%**

Resultado esperado:
- Deduções: R$ 6.681,05
- MC: 33.405,24 − 6.450,00 − 6.681,05 = **R$ 20.274,19 (60,69%)**
- Lucro estimado: 60,69% − 35% = **25,69% (≈ R$ 8.582)** → 🟢
- Preço mínimo: 6.450 / (1 − 0,20 − 0,35 − 0,15) = 6.450 / 0,30 = **R$ 21.500,00**
- Desconto máximo: 1 − 21.500 / 33.405,24 = **35,64%**

Escrever testes automatizados com este caso e com os casos-limite (fixo alto que gera parâmetros impossíveis; preço já abaixo do mínimo).

---

## 7. Ordem de implementação sugerida

1. Tabelas + tela de classificação de categorias.
2. Importação do Bling (categorias → lançamentos).
3. Fechamento mensal + painel do mês.
4. Parâmetros financeiros.
5. Painel de margem na proposta + semáforo + desconto máximo.
6. Perfis de visão (vendedor × dono) e aprovação de desconto acima do máximo.
7. (Depois) Custo real por obra: ligar lançamentos à proposta/obra e comparar o previsto × realizado.
