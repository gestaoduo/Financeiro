# Roadmap do Módulo Financeiro

## Fase 1 — Margem e desconto (agora)
- [x] Definir a stack (a mesma do sistema principal) e registrar no CLAUDE.md
- [ ] Estrutura base, autenticação e perfis (dono, financeiro, vendedor), `empresa_id` em tudo
- [ ] Tabelas: empresas, categorias_financeiras, lancamentos, fechamentos_mensais, parametros_financeiros, bling_raw, auditoria
- [ ] Seed com dados fictícios
- [ ] Funções puras de cálculo + testes (caso da spec)
- [ ] OAuth do Bling + importação de categorias
- [ ] Tela de classificação de categorias
- [ ] Importação de contas a pagar e a receber
- [ ] Fechamento mensal + painel do mês
- [ ] Parâmetros financeiros
- [ ] Painel de margem na proposta (entrada manual) + semáforo + desconto máximo
- [ ] Aprovação de desconto acima do máximo + log

## Fase 2 — Integração com o CRM
- [ ] API para o CRM consultar desconto máximo, preço mínimo e semáforo de uma proposta
- [ ] Propostas puxadas do CRM automaticamente
- [ ] Custo real por obra: previsto × realizado

## Fase 3 — Financeiro completo
- [ ] Fluxo de caixa (previsto × realizado, projeção de 90 dias)
- [ ] DRE gerencial
- [ ] Contas a pagar/receber dentro do próprio sistema
- [ ] Conciliação bancária
- [ ] Orçamento anual e metas
- [ ] Outros ERPs (Omie, Conta Azul) pela mesma camada de integrações

## Fase 4 — Produto (SaaS)
- [ ] Cadastro de novas empresas (onboarding)
- [ ] Planos e cobrança
- [ ] Separar em repositório e subdomínio próprios, se fizer sentido
