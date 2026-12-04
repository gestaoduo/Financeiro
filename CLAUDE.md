# CLAUDE.md — Módulo Financeiro (Muv)

## O que é este projeto
Módulo financeiro da Muv Automação. No futuro, vai controlar toda a estrutura financeira e poderá ser vendido para outras empresas (multiempresa).

**Fase 1 (agora):** importar do Bling, classificar os gastos (custo variável, despesa variável, fixo), fechar o mês, calcular o % de custo fixo e mostrar na proposta a margem, o semáforo e o **desconto máximo**.

A especificação completa da fase 1 está em `docs/spec-v1-margem-e-desconto.md`. **Leia antes de codar.**

## Regras de arquitetura (não quebrar)
1. **Multiempresa desde o início:** toda tabela de negócio tem `empresa_id`. Nenhuma consulta roda sem filtrar por empresa.
2. **Integrações isoladas:** o Bling fica só em `src/modules/integracoes/bling/`. O resto do sistema usa os modelos internos (`lancamentos`, `categorias_financeiras`) e nunca o formato do Bling. Assim, no futuro, dá para trocar ou adicionar outro ERP (Omie, Conta Azul) sem mexer no resto.
3. **Módulos com fronteira clara:** cada pasta em `src/modules/` expõe um serviço/API próprio. Um módulo não lê as tabelas de outro diretamente.
4. **Integração futura com o CRM** (propostas, feito em outro sistema): só por API. Na fase 1, os dados da proposta entram manualmente ou por importação.
5. **Fórmulas num lugar só:** todo cálculo financeiro fica em `src/modules/fechamento/` e `src/modules/propostas/calculos`, como funções puras e com testes.
6. **Dinheiro sempre em decimal/centavos (inteiro).** Nunca usar float.

## Segurança e acesso
- Os dados financeiros são **confidenciais**. Perfis: `dono` (vê tudo), `financeiro` (vê tudo, não altera parâmetros), `vendedor` (só vê semáforo, desconto máximo e preço mínimo).
- Credenciais (Bling, banco) **somente em `.env`**. Nunca commitar. Ver `.env.example`.
- Desenvolvimento e testes usam **dados fictícios** (seed). Nunca usar dados reais em ambiente de desenvolvimento.
- Registrar log de auditoria: quem importou, quem classificou, quem alterou parâmetros, quem aprovou desconto acima do máximo.

## Stack
Mesma stack do sistema principal (CRM/propostas), para depois integrar ou mover o módulo sem reescrever. Definida em 2026-12-03.

- **Linguagem/framework:** TypeScript + Next.js (App Router), React, Tailwind CSS.
- **Banco:** Supabase (Postgres). Migrations versionadas pela Supabase CLI em `supabase/migrations/`. Isolamento por empresa com RLS (`empresa_id`) além do filtro na aplicação.
- **Autenticação:** Supabase Auth. Perfil (`dono`, `financeiro`, `vendedor`) e `empresa_id` ficam numa tabela de vínculo usuário × empresa.
- **Hospedagem:** VPS com Docker (Next.js em modo `standalone`).
- **Testes:** Vitest em `tests/`.
- **Dinheiro:** centavos em `bigint` no banco e `number` inteiro no TS. **Percentuais em pontos-base** (1% = 100, 100% = 10000). Contas intermediárias em `bigint`, arredondamento explícito só no fim. Ver `src/shared/numeros.ts`. Nunca float.
- **Validação:** Zod nas fronteiras (formulários, API, mapeamento do Bling).

## Convenções
- Código e nomes em português (domínio financeiro brasileiro): `lancamentos`, `fechamento_mensal`, `margem_contribuicao`.
- Commits pequenos, com mensagem em português.
- Todo cálculo novo vem com teste em `tests/`, incluindo o caso de exemplo da spec (preço mínimo R$ 21.500, desconto máximo 35,64%).

## Glossário rápido
- **CV:** custo variável (produtos, mão de obra terceirizada da obra, deslocamento)
- **DV:** despesa variável (imposto da nota, comissão, taxas, frete)
- **CF:** custo/despesa fixa
- **MC:** margem de contribuição = venda − CV − DV
- **Lucro:** MC − CF
