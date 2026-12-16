# BoletoValidator Pro

API pública de **consulta e validação** de boletos brasileiros: confere os
dígitos verificadores de linha digitável e código de barras (padrão FEBRABAN,
Módulo 10 e Módulo 11), extrai banco, valor, vencimento e campo livre, audita
divergências entre linha, barras e Pix, e renderiza o código de barras em SVG.

> **O que esta API não faz:** não paga boleto, não compensa, não registra
> cobrança em banco, não confirma que um boleto existe no sistema bancário,
> quem é o beneficiário real ou se ele já foi quitado. Um resultado
> `valido: true` significa apenas que os dígitos conferem matematicamente.
> A rota de geração produz números sintéticos para homologação/teste — não
> emite boleto real nem cobra ninguém.

- **Linguagem:** JavaScript (ESM), sem dependências no `package.json`.
- **Onde roda:** Cloudflare Worker (`worker.js` + SDK
  `boletovalidator-pro.js`), com a raiz respondendo o catálogo JSON da API.
- **Versão:** `2.5.0` (campo `version` do `package.json` e do `/health`).
- **Chave de API:** **não é obrigatória.** As rotas públicas são só leitura,
  com cota antiabuso por IP. Enviar uma chave qualquer/falsa **não** eleva a
  cota nem os tetos.

## Host público

```
https://boletovalidator-pro-api.maputo3.workers.dev
```

`GET /health` respondeu HTTP 200 em 2026-12-15:

```json
{
  "ok": true,
  "service": "BoletoValidator Pro API",
  "version": "2.5.0",
  "status": "online"
}
```

## Rotas

| Método | Rota | Para quê |
|---|---|---|
| GET | `/` ou `/app` | Catálogo JSON de rotas da API. |
| GET | `/health`, `/status` | Estado do serviço. |
| GET ou POST | `/api/validar` | Valida linha digitável (47 dígitos), código de barras (44) ou arrecadação/concessionária (48). Aliases: `/api/validar-boleto`, `/api/boleto/validar`. |
| POST | `/api/auditar` | Auditoria cruzada linha × barras × Pix × valores impressos. Alias: `/api/boleto/auditar`. |
| GET ou POST | `/api/campo-livre` | Decodifica o campo livre (agência/conta/nosso número, conforme o banco). Alias: `/api/boleto/campo-livre`. |
| POST | `/api/seguranca/anti-injection` | Varredura de texto/documento em busca de comandos de prompt injection. Alias: `/api/anti-injection`. |
| POST | `/api/pix/comparar` | Compara os dados do boleto com um payload Pix copia e cola. Alias: `/api/boleto/pix-comparar`. |
| GET | `/api/barcode` | Código de barras gráfico (ITF) em SVG ou JSON. Alias: `/api/boleto/barcode`. |
| POST | `/api/boleto/lote` | Valida vários boletos de uma vez. Alias: `/api/validar-boleto/lote`. |
| GET ou POST | `/api/gerar` | Gera linha digitável/código de barras **sintéticos** para homologação. Alias: `/api/boleto/gerar`. |

Métodos diferentes de GET/POST/OPTIONS retornam `405`; rota desconhecida,
`404`. Nenhuma rota altera, registra ou paga coisa alguma.

### Parâmetros e respostas

**Validar** — `boleto` (ou `linha`/`codigo`) na query ou no corpo JSON.
Aceita com ou sem pontuação/espaços. Sem o parâmetro: `400`. Dígitos
incompatíveis: `422` com `valido: false` e o `motivo`. Válido: `200` com
`ok: true`, `valido: true` e os dados extraídos (banco, valor, vencimento,
código de barras de 44 dígitos etc.; os campos variam conforme o tipo —
bancário ou arrecadação).

**Auditar** — corpo JSON com `boleto` e, opcionalmente, `valorImpresso`,
`beneficiarioImpresso` e `payloadPix`. Retorna o laudo com status e score;
`422` quando o boleto é inválido ou quando detecta prompt injection
(`codigo: "PROMPT_INJECTION_DETECTADO"`).

**Campo livre** — `boleto`, ou o par `banco` (3 dígitos) + `campoLivre`
(25 dígitos). Sem dados suficientes: `400`. A interpretação de
agência/conta/nosso número depende do layout de cada banco e pode não
existir para bancos não mapeados.

**Anti-injection** — `texto` (ou `documento`) no corpo JSON ou na query.
Texto suspeito: `422` com `status: "ALERTA_DE_SEGURANCA"`; caso contrário,
`200` com `status: "SEGURO"`. É uma varredura por padrões conhecidos, não
uma garantia de que um documento seja seguro.

**Comparar Pix** — `payloadPix` (ou `pix`) é obrigatório (`400` sem ele);
`boleto` e `beneficiario` são opcionais. Retorna `ok`/`compativel` e as
divergências encontradas.

**Barcode** — `boleto` (ou `codigo`), `height` opcional (padrão `65`) e
`format=svg` para receber o SVG direto (`image/svg+xml`); sem `format`,
retorna JSON com `codigoBarras` e `barcodeSvg`. Código inválido: `400`.

**Lote** — corpo JSON `{"boletos": ["...", "..."]}`, **até 5 itens** por
requisição na cota pública; acima disso, `413` com `maxItems: 5`. Array
vazio/ausente: `400`; método diferente de POST: `405`. A resposta traz
`totalSolicitado`, `totalValidos`, `totalInvalidos` e `resultados`.

**Gerar (sintético)** — `banco` (3 dígitos), `valor` (número maior que zero)
e `vencimento` (`YYYY-MM-DD`), na query ou no corpo JSON. Retorna
`boletoGerado` com linha digitável e código de barras calculados. Serve só
para testar integração/homologação: o número gerado **não** é um boleto
registrado, não tem beneficiário real e não deve ser usado para cobrar.

## Exemplos

Sem chave, direto no host público (linha de exemplo, fictícia):

```bash
# Saúde
curl "https://boletovalidator-pro-api.maputo3.workers.dev/health"

# Validar uma linha digitável
curl "https://boletovalidator-pro-api.maputo3.workers.dev/api/validar?boleto=34191090080000028310109257470006496450000012500"

# Campo livre
curl "https://boletovalidator-pro-api.maputo3.workers.dev/api/campo-livre?boleto=34191090080000028310109257470006496450000012500"

# Código de barras em SVG
curl "https://boletovalidator-pro-api.maputo3.workers.dev/api/barcode?boleto=34191090080000028310109257470006496450000012500&format=svg"

# Lote (até 5)
curl -X POST "https://boletovalidator-pro-api.maputo3.workers.dev/api/boleto/lote" \
  -H "Content-Type: application/json" \
  -d '{"boletos": ["34191090080000028310109257470006496450000012500", "123"]}'

# Auditoria cruzada
curl -X POST "https://boletovalidator-pro-api.maputo3.workers.dev/api/auditar" \
  -H "Content-Type: application/json" \
  -d '{"boleto": "34191090080000028310109257470006496450000012500", "valorImpresso": 125.00}'

# Gerar número sintético para homologação (não é cobrança real)
curl "https://boletovalidator-pro-api.maputo3.workers.dev/api/gerar?banco=341&valor=125.00&vencimento=2030-01-01"
```

JavaScript (navegador ou Node 18+):

```js
const base = "https://boletovalidator-pro-api.maputo3.workers.dev";

const res = await fetch(
  `${base}/api/validar?boleto=34191090080000028310109257470006496450000012500`
);
const dados = await res.json();
console.log(res.status, dados.ok, dados.valido);
```

Uso local do SDK, a partir de um clone deste repositório (o pacote não é
publicado no npm):

```js
import { validarLocal, auditarBoleto } from "./boletovalidator-pro.js";

const resultado = validarLocal("34191.09008 00000.283101 09257.470006 4 96450000012500");
console.log(resultado.valido);
```

## Limites antiabuso (sem chave)

- Cota por IP (o código do repositório usa 60 requisições/minuto; o contador
  é local por isolate do Worker, não uma cota global centralizada). Ao
  exceder: `429` com `Retry-After` e cabeçalhos `X-RateLimit-*`.
- Lote: máximo de **5 boletos** por requisição (`413` acima disso).
- Corpo da requisição: máximo de **32 KiB** no serviço publicado (`413`
  acima disso).
- Nenhum cabeçalho/chave eleva esses limites na cota pública — chave falsa
  ou inventada é ignorada para fins de cota.
- Trate `429`/`413` com espera e redução de ritmo; não tente contornar a
  cota. Para volume alto legítimo, fale com o dono do projeto.

## Estado do repositório × serviço publicado

- Host público conferido em 2026-12-15: `GET /health` 200, `PUT` 405 com
  `Allow`, respostas de dados `private, no-store`, `X-RateLimit-Limit: 60`,
  lote de 6 com chave falsa = `413`. A raiz HTML publicada ainda traz marca
  antiga; neste repositório a raiz já responde o catálogo JSON acima — a
  troca no ar depende de deploy aprovado pelo dono (não feito neste PR).
- Este PR consolida no repo o antiabuso do serviço publicado (sem elevação
  por prefixo de chave, teto de corpo, lote limitado) e o `wrangler.toml`
  equivalente ao vivo (observabilidade com `redact_query_string`).
- Divergência menor conhecida: `wrangler.toml`/bindings declaram
  `API_VERSION = "2.0.0"`, enquanto `package.json` e o `/health` dizem `2.5.0`.

## Desenvolvimento local

```bash
git clone https://github.com/clepta2/boletovalidator-pro.git
cd boletovalidator-pro
npm test   # node test.js
```

Não há dependências para instalar. Publicar (`wrangler deploy`) exige conta
Cloudflare própria e só deve ser feito depois de sincronizar o código com o
serviço no ar (ver seção anterior).

## Licença

Licença proprietária — todos os direitos reservados. Veja `LICENSE`; o
`package.json` declara `SEE LICENSE IN LICENSE`, seguindo o arquivo
existente. O acesso público de leitura à API não exige chave (cota
antiabuso por IP), conforme o próprio `LICENSE`.
