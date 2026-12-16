# Sync do Worker vivo v10 (maputo3) para o repo

Data da conferência: 2026-12-15. Lote pequeno, só `worker.js` + este documento.
Sem merge e sem deploy neste lote; rollback é fechar o PR draft e apagar a
branch `sync/vivo-v10-maputo3`.

## O que foi sincronizado (declarado: maputo3)

- Worker vivo conferido só em leitura na conta Cloudflare maputo3:
  script `boletovalidator-pro-api`, versão 10
  `734de821-cdab-4f45-9ba9-2318b83b4325`, deployment
  `e63f9f76-9d2c-4455-b2c1-afa4d4a6551a` com 100% do tráfego,
  `redact_query_string=true` na observabilidade do script.
- Host público `https://boletovalidator-pro-api.maputo3.workers.dev`:
  `GET /health` respondeu HTTP 200 com versão `2.5.0` e
  `Cache-Control: private, no-store`.
- O código baixado do vivo é o bundle publicado (imports embutidos). Este
  lote reaplica o comportamento antiabuso desse bundle no `worker.js` fonte
  do repo, mantendo os imports (`boletovalidator-pro.js`, `site-assets.js`)
  e as rotas existentes. Não é cópia do bundle.
- Comportamento reaplicado: chave só eleva cota (60 para 300/min) e lote
  (5 para 50) se conferir em tempo constante com `env.API_KEY` ou
  `env.PRO_KEY`; prefixo de chave, chave via query string e modo demo não
  elevam nada; bucket de rate limit sempre por IP (`CF-Connecting-IP`),
  com assets estáticos isentos do 429; query string acima de 4096 retorna
  414; corpo POST limitado a 32 KiB (declarado e em stream) com 413; JSON
  inválido retorna 400; tetos por campo no corpo e na query com 413; item
  de lote só texto/número até 128 caracteres; altura do barcode limitada
  a 20–200; respostas JSON e rotas de dados com
  `Cache-Control: private, no-store`; `/health` e `/status` mínimos
  (`ok`, `service`, `version`, `status`), sem catálogo, plano ou oráculo
  de autenticação.

## Divergências que continuam abertas (não resolvidas neste lote)

- **Segunda publicação viva (maputo2):** existe outro Worker de boleto
  vivo na conta maputo2, versão 9, preview
  `2707a0f2-e715-43fb-b3f1-d533bd56d8e3`, deployment
  `89961fc9-f628-4324-bb0c-483c64dd6b72`, com conjunto de rotas/limites
  divergente. Este sync declara maputo3 como referência do código; **não**
  decide qual publicação é a canônica, não desliga nenhuma conta e não
  unifica rotas. Decisão do dono.
- **`wrangler.toml` × vivo:** o repo declara `[observability] enabled = true`
  sem `redact_query_string`; no vivo ele está `true`. Publicar a partir do
  repo sem ajustar isso pode perder a redação da query string nos logs.
  `API_VERSION = "2.0.0"` no `wrangler.toml` (e nos bindings do vivo)
  diverge da versão `2.5.0` do `package.json` e do `/health`. Este lote não
  altera `wrangler.toml`.
- **Workers Builds:** não confirmado para este repo. Não assumir que merge
  ou PR publica automaticamente; deploy continua sendo ato separado e
  aprovado.
- **Licença:** `package.json` declara MIT e o `worker.js` traz
  `@license MIT`, mas o `LICENSE` da raiz é proprietário (todos os direitos
  reservados) e ainda exige chave de API obrigatória, o que conflita com o
  serviço público sem chave obrigatória. Licença pendente de confirmação do
  dono; nada aqui concede direito além do `LICENSE` e o repo não deve ser
  publicado/aberto com base neste lote.
- **Referências antigas restantes:** a rota alias `/ponte-suite.css`
  continua no `worker.js` porque continua no vivo v10; o HTML embutido via
  `site-assets.js` (fora do escopo deste lote) ainda traz link de
  marketplace da publicação maputo2. Limpeza disso é lote separado, com
  conferência no vivo antes de remover rota.
- **README:** o PR draft #1 (`docs/readme-boleto-lote01`) documenta o host
  maputo3 e avisa que o antiabuso não estava no repo. Se este lote e o #1
  forem ambos aprovados, o aviso do README precisa ser atualizado no merge
  (ordem de merge é decisão do dono/orquestrador).

## Validação deste lote

- `node --check worker.js` aprovado.
- Harness local stubado, sem rede (imports substituídos por stubs):
  health 200 mínimo com `no-store`; chave falsa com prefixo antigo e chave
  via query não elevam o lote (6 itens retorna 413, `maxItems` 5); boleto
  sintético inválido retorna 422; método PUT retorna 405; corpo acima de
  32 KiB retorna 413; JSON inválido retorna 400.
- Scan de segredo nas linhas alteradas: sem chave/token real (só nomes de
  variáveis de ambiente). Scan de ponte: só o alias `/ponte-suite.css`
  pré-existente e presente no vivo, declarado acima.
- Nenhum deploy, nenhuma cobrança, nenhum e-mail e nenhuma alteração no
  Worker vivo foram feitos neste lote. Isto não declara nível aceitável do
  serviço; é só sincronização de código em branch + PR draft.
