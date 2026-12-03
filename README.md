# OpenCode Go Gateway

Gateway HTTP pessoal, implementado em TypeScript e executado exclusivamente no Cloudflare Workers. `GET /health` permanece público; os endpoints de catálogo e inferência exigem autenticação `Authorization: Bearer <PROXY_API_KEY>` e são encaminhados ao OpenCode Go.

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

Deve retornar HTTP 200 e JSON com `success: true` e `data.status: "ok"`. Rotas protegidas exigem `Authorization: Bearer <PROXY_API_KEY>`; as rotas ainda não implementadas retornam HTTP 404 com o envelope JSON padrão.

## OpenCode Go

Configure `OPENCODE_API_KEY` e `PROXY_API_KEY` como Worker secrets (ou localmente em `.dev.vars`). O gateway fornece:

- `GET /v1/models`: consulta o catálogo Go atual em `https://opencode.ai/inference/go/v1/models` e repassa a resposta do provedor. A lista é obtida em cada chamada, sem cache local.
- `POST /v1/chat/completions`: encaminha o corpo OpenAI Chat Completions para `https://opencode.ai/inference/go/openai/v1/chat/completions`.
- `POST /v1/responses`: encaminha o corpo OpenAI Responses para `https://opencode.ai/inference/go/openai/v1/responses`.

- `POST /v1/messages`: encaminha o formato Anthropic Messages para `https://opencode.ai/inference/go/anthropic/v1/messages`, preservando `anthropic-version` e `anthropic-beta` quando enviados.
- `POST /v1beta/models/{model}:generateContent` e `POST /v1beta/models/{model}:streamGenerateContent`: encaminham os formatos Gemini para o endpoint Go do modelo correspondente. `?alt=sse` é preservado para streaming.
- `POST /v1/embeddings`: encaminha embeddings OpenAI.
- `POST /v1/decisions`: encaminha o formato OpenAI Decisions.
- `POST /v1/systemone`: encaminha o formato System One.

O catálogo Go pode incluir modelos de decisão e embeddings; a disponibilidade e cobrança desses modelos seguem as regras da assinatura e do modelo na Console.

O cliente deve enviar `x-opencode-session` com um ID estável por conversa nos endpoints de inferência; respostas em streaming são transmitidas sem buffering.

Ambos os endpoints exigem o Bearer de entrada do gateway. A credencial do provedor é substituída pelo secret `OPENCODE_API_KEY`, nunca repassada ao cliente. O Worker usa `User-Agent: opencode-local-proxy/0.1.0` ao chamar o provedor.

## Testes e verificação de tipos

```powershell
npm test
npm run typecheck
```

Os testes rodam localmente no runtime compatível com Cloudflare Workers, sem depender de serviços externos.

## Estrutura

```text
src/
├── index.ts                                  # Entrada do Worker
├── application/services/opencode-go-service.ts # Casos de uso de modelos e chat
├── infrastructure/
│   ├── configuration/env.ts                   # Tipagem dos bindings
│   └── providers/opencode-go.ts               # Transporte HTTP para o Go
└── presentation/
    ├── middlewares/proxy-authentication.ts    # Validação do Bearer token
    └── routes/
        ├── health.ts                         # Resposta pública de saúde
        └── router.ts                         # Despacho HTTP, auth e fallback 404
tests/
└── unit/worker.test.ts                       # Testes de inicialização e respostas
```

`vitest.config.ts`, `wrangler.jsonc` e `tsconfig.json` configuram os ambientes de teste, execução e compilação de tipos.

## Secrets

`PROXY_API_KEY` é necessário para qualquer rota diferente de `/health`. Se não estiver configurado, o Worker nega essas chamadas com HTTP 503; um token ausente ou inválido recebe HTTP 401. O token deve ser enviado no cabeçalho `Authorization: Bearer <chave>`. A comparação é feita sobre hashes de tamanho fixo para evitar comparação direta de strings. `OPENCODE_API_KEY` permanece reservado para uma futura integração e ainda não é utilizado.

Nunca versione valores reais. Para desenvolvimento local, copie `.dev.vars.example` para `.dev.vars` e preencha os valores somente na cópia local, que é ignorada pelo Git.

Em implantação, cadastre os valores como secrets do Worker:

```powershell
npx wrangler secret put OPENCODE_API_KEY
npx wrangler secret put PROXY_API_KEY
```

## Próxima etapa recomendada

Definir o fluxo de autenticação dos clientes usando `PROXY_API_KEY`, mantendo testes e sem expor `OPENCODE_API_KEY`. A integração com o provedor deve ser tratada apenas em uma etapa posterior.
