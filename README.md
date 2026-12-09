# OpenCode Go Gateway

Gateway HTTP pessoal, implementado em TypeScript e executado exclusivamente no Cloudflare Workers. `GET /health` e `GET /openapi.json` são públicos; os endpoints de catálogo e inferência aceitam `Authorization: Bearer`, `x-api-key` ou `x-goog-api-key` e são encaminhados ao OpenCode Go.

## Objetivo

Centralizar o acesso aos modelos disponíveis na assinatura OpenCode Go para que diferentes clientes (JetBrains Rider, VS Code, Cursor, OpenCode e outros clientes compatíveis com APIs de LLM) consumam uma única API HTTP, sem expor a credencial do provedor e sem depender de VPS, Docker, Python ou banco de dados externo.

## Tecnologias

- TypeScript com `strict` habilitado
- Cloudflare Workers e Wrangler
- Web Standards APIs (`Request` e `Response`)
- Vitest com o plugin oficial atual `@cloudflare/vitest-plugin`
- npm

## Pré-requisitos

- Node.js (recomendado: versão LTS atual)
- npm
- Conta Cloudflare apenas para implantação

## Instalação

```powershell
npm install
```

## Execução local

```powershell
npm run dev
```

Por padrão, Wrangler disponibiliza o Worker em `http://localhost:8787`. Teste o endpoint:

```powershell
curl.exe http://localhost:8787/health
```

Deve retornar HTTP 200 e JSON com `success: true` e `data.status: "ok"`. Rotas protegidas exigem `Authorization: Bearer <PROXY_API_KEY>`; rotas inexistentes retornam HTTP 404 com o envelope JSON padrão.

## OpenAPI

O contrato OpenAPI 3.1 está disponível publicamente em `GET /openapi.json` e pode ser importado por clientes e ferramentas de documentação.

```powershell
curl.exe http://localhost:8787/openapi.json
```

## OpenCode Go

Configure `OPENCODE_API_KEY` e `PROXY_API_KEY` como Worker secrets (ou localmente em `.dev.vars`). O gateway fornece:

- `GET /v1/models`: consulta o catálogo Go atual em `https://opencode.ai/inference/go/v1/models` e repassa a resposta do provedor. A lista é obtida em cada chamada, sem cache local, e é filtrada por `ALLOWED_MODELS` quando configurado.
- `POST /v1/chat/completions`: encaminha o corpo OpenAI Chat Completions para `https://opencode.ai/inference/go/openai/v1/chat/completions`.
- `POST /v1/responses`: encaminha o corpo OpenAI Responses para `https://opencode.ai/inference/go/openai/v1/responses`.

- `POST /v1/messages`: encaminha o formato Anthropic Messages para `https://opencode.ai/inference/go/anthropic/v1/messages`, preservando `anthropic-version` e `anthropic-beta` quando enviados.
- `POST /v1beta/models/{model}:generateContent` e `POST /v1beta/models/{model}:streamGenerateContent`: encaminham os formatos Gemini para o endpoint Go do modelo correspondente. `?alt=sse` é preservado para streaming.
- `POST /v1/embeddings`: encaminha embeddings OpenAI.
- `POST /v1/decisions`: encaminha o formato OpenAI Decisions.
- `POST /v1/systemone`: encaminha o formato System One.

O catálogo Go pode incluir modelos de decisão e embeddings; a disponibilidade e cobrança desses modelos seguem as regras da assinatura e do modelo na Console.

O cliente pode enviar `x-opencode-session` com um ID estável por conversa nos endpoints de inferência. Quando o header não é enviado — caso da maioria das IDEs —, o gateway deriva um valor estável por cliente (IP + User-Agent) para manter roteamento e prompt cache. Respostas em streaming são transmitidas sem buffering.

Os endpoints de catálogo e inferência aceitam `Authorization: Bearer <PROXY_API_KEY>`, `x-api-key: <PROXY_API_KEY>` ou `x-goog-api-key: <PROXY_API_KEY>`. A credencial do provedor é substituída pelo secret `OPENCODE_API_KEY`, nunca repassada ao cliente. O Worker usa `User-Agent: opencode-local-proxy/1.0.0` ao chamar o provedor.

## CORS

Preflight `OPTIONS` é respondido sem autenticação, pois navegadores não enviam o Bearer nessa etapa. Por padrão qualquer origem é aceita (`access-control-allow-origin: *`). Em produção, restrinja com `CORS_ALLOWED_ORIGINS`, uma lista separada por vírgulas:

```text
CORS_ALLOWED_ORIGINS=https://app.example.com,https://studio.example.com
```

Origens fora da lista não recebem cabeçalhos CORS. Métodos permitidos: `GET`, `POST` e `OPTIONS`. Cabeçalhos permitidos incluem `authorization`, `content-type`, `anthropic-version`, `anthropic-beta` e `x-opencode-session`.

## Allowlist de modelos

`ALLOWED_MODELS` aceita uma lista separada por vírgulas de IDs exatos. Quando vazia ou ausente, todos os modelos do provedor ficam disponíveis. Quando configurada:

- `GET /v1/models` retorna apenas os modelos permitidos;
- endpoints de inferência rejeitam modelos fora da lista com HTTP 403 e código `MODEL_NOT_ALLOWED`;
- o modelo é lido do corpo JSON (OpenAI/Anthropic) ou da URL (Gemini) antes do encaminhamento.

```text
ALLOWED_MODELS=model-a,model-b
```

## Uso em IDEs

O gateway fala OpenAI Chat Completions, OpenAI Responses, Anthropic Messages e Gemini, então funciona com clientes que aceitam base URL customizada.

**Pré-requisitos:**

- `PROXY_API_KEY` e `OPENCODE_API_KEY` configurados.
- Worker acessível pelo cliente. Para IDEs na mesma máquina, `npm run dev` expõe `http://localhost:8787`. Para IDEs que chamam a partir da nuvem, publique com `npm run deploy` e use `https://<worker>.<conta>.workers.dev`.
- Modelo escolhido entre os IDs retornados por `GET /v1/models`. Exemplos atuais: `deepseek-v4.1-flash`, `deepseek-v4-pro`, `glm-5.3`, `grok-4.7`, `gpt-6-luna`, `claude-haiku-5-5`.

| Cliente / tipo de API                                           | Base URL                   | Credencial                                     | Modelo         |
| --------------------------------------------------------------- | -------------------------- | ---------------------------------------------- | -------------- |
| OpenAI-compatible (Cline, Roo Code, Continue, Proxy AI, Cursor) | `http://localhost:8787/v1` | API key = `PROXY_API_KEY`                      | ID do catálogo |
| Anthropic (inclui Claude Code via `ANTHROPIC_BASE_URL`)         | `http://localhost:8787`    | API key = `PROXY_API_KEY` (header `x-api-key`) | ID do catálogo |
| Gemini nativo                                                   | `http://localhost:8787`    | `x-goog-api-key` = `PROXY_API_KEY`             | ID do catálogo |

Exemplo de provedor customizado no `opencode.json`:

```jsonc
{
  "$schema": "https://opencode.ai/config.json",
  "provider": {
    "opencode-gateway": {
      "npm": "@ai-sdk/openai-compatible",
      "name": "OpenCode Go Gateway",
      "options": {
        "baseURL": "http://localhost:8787/v1",
        "apiKey": "{env:PROXY_API_KEY}",
      },
      "models": {
        "deepseek-v4.1-flash": { "name": "DeepSeek V4.1 Flash" },
      },
    },
  },
}
```

Para Claude Code:

```powershell
$env:ANTHROPIC_BASE_URL = "http://localhost:8787"
$env:ANTHROPIC_API_KEY = "<PROXY_API_KEY>"
$env:ANTHROPIC_MODEL = "claude-haiku-5-5"
```

Observações:

- O header `x-opencode-session` é opcional; o gateway o sintetiza quando ausente.
- `ALLOWED_MODELS` filtra tanto o catálogo quanto as chamadas de inferência.
- Cursor e outras IDEs que executam chamadas na nuvem não alcançam `localhost`; use o Worker publicado.
- Cada cliente deve usar um `PROXY_API_KEY` próprio se você quiser identificar o tráfego. Chaves múltiplas por perfil ainda não estão implementadas.

## Testes e verificação de tipos

```powershell
npm test          # executa unitários e integração
npm run typecheck # compila os tipos sem emitir arquivos
npm run check     # typecheck + testes
```

Os testes rodam localmente no runtime compatível com Cloudflare Workers, sem depender de serviços externos. `tests/unit` valida o envelope HTTP, a configuração e a allowlist; `tests/integration` exercita o contrato HTTP completo do Worker (health, autenticação, CORS, OpenAPI, allowlist, 404 e erros de configuração).

## Estrutura

```text
src/
├── index.ts                                   # Entrada do Worker (ExportedHandler)
├── domain/models/model-access.ts              # Regra pura de allowlist de modelos
├── application/services/opencode-go-service.ts # Casos de uso de catálogo e inferência
├── infrastructure/
│   ├── configuration/
│   │   ├── env.ts                             # Tipagem dos bindings/secrets
│   │   └── runtime-config.ts                  # Leitura das listas opcionais
│   └── providers/opencode-go.ts               # Transporte HTTP para o OpenCode Go
├── presentation/
│   ├── middlewares/
│   │   ├── cors.ts                            # Preflight e cabeçalhos CORS
│   │   └── proxy-authentication.ts            # Validação do Bearer token
│   └── routes/
│       ├── health.ts                          # Resposta pública de saúde
│       ├── openapi.ts                         # Contrato OpenAPI 3.1
│       └── router.ts                          # Despacho HTTP, auth e fallback 404
└── shared/http/api-response.ts                # Envelope JSON consistente
tests/
├── unit/
│   ├── api-response.test.ts                   # Contrato do envelope HTTP
│   ├── model-access.test.ts                   # Allowlist e configuração
│   └── worker.test.ts                         # Inicialização e respostas do Worker
└── integration/
    ├── gateway-features.test.ts               # CORS, OpenAPI e allowlist
    └── http-contract.test.ts                  # Contrato HTTP ponta a ponta
```

`vitest.config.ts`, `wrangler.jsonc` e `tsconfig.json` configuram os ambientes de teste, execução e compilação de tipos.

## Secrets

`PROXY_API_KEY` é necessário para qualquer rota diferente de `/health` e `/openapi.json`. Se não estiver configurado, o Worker nega essas chamadas com HTTP 503; uma credencial ausente ou inválida recebe HTTP 401. A chave pode ser enviada em `Authorization: Bearer <chave>`, `x-api-key` ou `x-goog-api-key`. A comparação é feita sobre hashes de tamanho fixo para evitar comparação direta de strings. `OPENCODE_API_KEY` é usada pelo transporte para autenticar as chamadas ao provedor e nunca é devolvida ao cliente.

Nunca versione valores reais. Para desenvolvimento local, copie `.dev.vars.example` para `.dev.vars` e preencha os valores somente na cópia local, que é ignorada pelo Git.

Em implantação, cadastre as credenciais como secrets do Worker:

```powershell
npx wrangler secret put OPENCODE_API_KEY
npx wrangler secret put PROXY_API_KEY
```

`ALLOWED_MODELS` e `CORS_ALLOWED_ORIGINS` não são segredos e podem ser definidos como `vars` no `wrangler.jsonc` ou como secrets, se preferir. Localmente, use `.dev.vars`.

## Próxima etapa recomendada

Adicionar controle de uso por cliente: rate limiting por chave, múltiplas chaves de entrada com perfis distintos e métricas de consumo. A allowlist, o CORS, a autenticação e o contrato OpenAPI já estão implementados e testados.
