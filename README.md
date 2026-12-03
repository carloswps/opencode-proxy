# OpenCode Go Gateway

Gateway HTTP pessoal, implementado em TypeScript e executado exclusivamente no Cloudflare Workers. `GET /health` permanece público; outras rotas exigem autenticação `Authorization: Bearer <PROXY_API_KEY>`. Ainda não há integração com OpenCode Go, roteamento de modelos ou protocolos de LLM.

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

Deve retornar HTTP 200 e JSON com `success: true` e `data.status: "ok"`. Rotas não implementadas retornam HTTP 404 com o mesmo formato envelope.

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
├── infrastructure/configuration/env.ts       # Tipagem dos bindings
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
