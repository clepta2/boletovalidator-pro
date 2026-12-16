# wrangler.toml equivalente ao Worker vivo v10 (maputo3)

Data da conferência: 2026-12-15. Lote pequeno, só `wrangler.toml` + este
documento. **PR draft, sem merge e sem deploy.** Rollback: fechar o PR e
apagar a branch `fix/wrangler-vivo-v10-maputo3`. Nenhum deploy foi feito
neste lote e o Worker vivo não foi alterado.

## Vivo conferido (só leitura, conta Cloudflare maputo3)

- Script `boletovalidator-pro-api`, versão 10
  `734de821-cdab-4f45-9ba9-2318b83b4325`, deployment
  `e63f9f76-9d2c-4455-b2c1-afa4d4a6551a` com 100% do tráfego.
  Host `boletovalidator-pro-api.maputo3.workers.dev`
  (`workers.dev` e previews habilitados; nenhum domínio customizado,
  nenhuma rota, nenhum cron).
- `compatibility_date = "2026-10-01"`, sem compatibility flags,
  `usage_model` standard (padrão, por isso não declarado),
  `logpush = false`, sem placement, tags nem tail consumers.
- Observabilidade: `enabled = true`, `head_sampling_rate = 1`,
  **`redact_query_string = true`**; logs habilitados com persistência e
  invocation logs; traces desabilitados (persistência e sampling em 1
  declarados como no vivo).
- Bindings: só 5 variáveis `plain_text` (`SERVICE_NAME`, `ENVIRONMENT`,
  `GITHUB_REPO`, `DOCS_URL`, `API_VERSION`), declaradas em `[vars]` com os
  mesmos valores do vivo. **Sem** KV, R2, D1, Durable Objects, queue,
  service binding ou secret no vivo — nada disso foi inventado aqui.
  Sem chave obrigatória: nenhuma var/secret de chave é declarada.

## O que mudou em relação ao wrangler.toml anterior

O repo já declarava nome, `main`, compatibility date, `workers_dev`,
observability habilitada e as mesmas 5 vars. Faltava declarar o restante
da observabilidade do vivo — em especial `redact_query_string = true`:
publicar do repo sem isso poderia derrubar a redação da query string nos
logs. Este lote declara também `preview_urls = true`, `logpush = false`,
sampling, logs e traces como no vivo.

## Divergências registradas (não resolvidas neste lote)

- **`API_VERSION = "2.0.0"`** é o valor do binding no vivo e foi mantido
  para equivalência; diverge da versão `2.5.0` do `package.json` e do
  `/health`. Corrigir é decisão separada (muda o vivo no próximo deploy).
- **Segunda publicação viva (maputo2 v9)** com rotas/limites divergentes.
  Este lote declara maputo3; não unifica contas nem decide a canônica.
- **Licença:** `package.json`/worker dizem MIT, o `LICENSE` é proprietário
  e exige chave obrigatória. Não resolvido aqui.
- **Workers Builds / CI de deploy:** desconhecido para este repo. Não
  assumir que merge publica — nem que não publica.

## Checklist pré-merge / pré-publicação (ordem)

1. [ ] Merge só **depois** do PR #2 (sync do código antiabuso v10), para
   não publicar config equivalente com código divergente do vivo.
2. [ ] Confirmar Workers Builds/CI: se merge ou push publica sozinho,
   tratar o merge como deploy e validar antes.
3. [ ] Decisão de licença (MIT × proprietário com chave obrigatória).
4. [ ] Decisão de unificar maputo3 × maputo2 (qual publicação é canônica).
5. [ ] Não publicar do repo antes de equivalência completa código + config
   conferida de novo no vivo (versão/deployment podem ter mudado).
6. [ ] Se publicar: conferir no vivo depois — health 200, versão,
   `redact_query_string = true` mantido, sem chave obrigatória e sem
   elevação por chave falsa/prefixo.
7. [ ] Rollback de emergência do vivo continua sendo a v9
   `a02fae0e-0acb-48d5-b434-1fc15fa2edae`, só emergência porque reexpõe a
   falha antiabuso. Rollback deste lote: fechar o PR e apagar a branch.
