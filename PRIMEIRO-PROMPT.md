# Primeiro prompt para o Claude Code

Abra o terminal nesta pasta, digite `claude` e cole o texto abaixo:

---

Leia o CLAUDE.md, o docs/spec-v1-margem-e-desconto.md, o docs/integracao-bling.md e o docs/roadmap.md.

Este é o módulo financeiro da Muv. Na fase 1, ele importa os dados do Bling (API v3), classifica os gastos em custo variável, despesa variável e fixo, fecha o mês e calcula na proposta a margem de contribuição, o semáforo e o desconto máximo.

Antes de escrever código:
1. Me pergunte qual stack usar (linguagem, framework, banco e onde vai hospedar). Ela precisa ser a mesma do sistema principal de CRM e propostas.
2. Depois que eu responder, registre a stack no CLAUDE.md e me mostre um plano curto da fase 1, na ordem do roadmap.

Depois que eu aprovar o plano:
- Inicialize o Git, crie a estrutura e comece pelas funções de cálculo com testes, usando o caso de exemplo da spec.
- Use só dados fictícios (seed). Nada de dados reais nem credenciais no código.
- Faça commits pequenos e me avise ao final de cada etapa do roadmap.
