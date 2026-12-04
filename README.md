# Módulo Financeiro — Muv

Controle de margem, custo fixo e desconto máximo, com dados importados do Bling. Construído para virar, no futuro, um financeiro completo e multiempresa.

## Como começar
1. Crie um repositório **privado** no GitHub, na **sua** conta (você como dono e administrador).
2. Coloque esta pasta no seu computador, abra o terminal nela e rode:
   ```
   git init
   git add .
   git commit -m "Estrutura inicial do módulo financeiro"
   ```
3. Digite `claude` e cole o conteúdo do `PRIMEIRO-PROMPT.md`.
4. Para retomar outro dia de onde parou: `claude -c`.

## Estrutura
```
CLAUDE.md                     regras do projeto (o Claude Code lê sempre)
PRIMEIRO-PROMPT.md            texto para iniciar o Claude Code
docs/
  spec-v1-margem-e-desconto.md   especificação da fase 1
  integracao-bling.md            como importar do Bling
  roadmap.md                     fases e checklist
src/modules/
  integracoes/bling/          único lugar que conhece o Bling
  classificacao/              categorias → custo variável / despesa variável / fixo
  lancamentos/                entradas e saídas internas
  fechamento/                 fechamento mensal e % de fixo
  parametros/                 imposto, comissão, lucro mínimo etc.
  propostas/                  painel de margem e desconto máximo
src/shared/                   autenticação, perfis, auditoria, utilidades
tests/
```

## Segurança
- Credenciais só no `.env` (modelo em `.env.example`). O `.env` nunca vai para o Git.
- Os dados reais ficam só no banco de produção, com acesso restrito.
