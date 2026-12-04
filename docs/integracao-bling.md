# Integração com o Bling (API v3)

## Autenticação
- A API v3 usa **OAuth 2.0**. É preciso cadastrar um aplicativo no Bling (Central de Extensões → Área do Integrador) para obter o `client_id` e o `client_secret`.
- Fluxo: authorization code → `access_token` + `refresh_token`.
- Guardar os tokens criptografados no banco, por `empresa_id`, e renovar automaticamente antes de expirar.
- O redirect/callback deve apontar para o subdomínio do sistema (ex.: `/integracoes/bling/callback`).

## Endpoints usados na fase 1
> Conferir nomes, parâmetros e paginação na documentação oficial (developer.bling.com.br) antes de implementar.

| Uso | Endpoint (v3) |
|---|---|
| Categorias financeiras | `GET /categorias/receitas-despesas` |
| Contas a pagar | `GET /contas/pagar` (filtrar por período) |
| Contas a receber | `GET /contas/receber` (filtrar por período) |

## Regras da importação
1. Importar primeiro as **categorias**. Categoria nova entra como `a_classificar`.
2. Importar as **contas a pagar e a receber** do período, mapeando para `lancamentos`.
3. **Idempotente:** usar `bling_id` como chave única. Se já existe, atualiza; se não, cria.
4. Respeitar o limite de requisições do plano: paginar, aplicar backoff em erro 429 e registrar o progresso.
5. Guardar o JSON bruto de cada registro numa tabela `bling_raw`, para depurar e reprocessar sem chamar a API de novo.
6. Botão "Importar mês" + rotina diária automática.

## Camada adaptadora
```
src/modules/integracoes/bling/
  client        # HTTP + OAuth + refresh de token + paginação + rate limit
  mappers       # formato Bling → modelos internos
  importador    # orquestra: categorias → lançamentos → log
```
O resto do sistema **nunca** importa nada desta pasta além do `importador`.

## Observação: Bling MCP x API
O Bling tem um conector **MCP oficial** para usar dentro do Claude em linguagem natural. Ele serve para consultar e analisar o Bling numa conversa, e não para o sistema. **O módulo usa a API v3 diretamente.** O MCP pode ajudar durante o desenvolvimento, para explorar os dados reais e conferir números.
