import BoletoValidatorPro, {
  validarLocal,
  decodificarCampoLivre,
  detectarPromptInjection,
  decodificarPix,
  compararBoletoPix,
  auditarBoleto,
  gerarBarcodeSvg,
  gerarBoleto,
  formatar,
  limpar
} from './boletovalidator-pro.js';

/**
 * worker.js ? BoletoValidator Pro API na Borda Cloudflare Anycast
 * Arquitetura Modular: Micro-fun??es At?micas (<1ms) + Rota Orquestradora de Auditoria Forense
 * 
 * Licença proprietária — ver LICENSE.
 * @see https://github.com/clepta2/boletovalidator-pro
 */

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, x-api-key',
  'Access-Control-Expose-Headers': 'X-RateLimit-Limit, X-RateLimit-Remaining, Retry-After',
  'Access-Control-Max-Age': '86400'
};

const ipBuckets = new Map();

function checkRateLimit(ipOrKey, limit = 60, windowMs = 60000) {
  const now = Date.now();
  let entry = ipBuckets.get(ipOrKey);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
    ipBuckets.set(ipOrKey, entry);
    if (ipBuckets.size > 10000) {
      for (const [k, v] of ipBuckets) {
        if (now > v.resetAt) ipBuckets.delete(k);
      }
    }
    return { ok: true, remaining: limit - 1, resetAt: entry.resetAt };
  }
  entry.count++;
  if (entry.count > limit) {
    return { ok: false, remaining: 0, resetAt: entry.resetAt };
  }
  return { ok: true, remaining: limit - entry.count, resetAt: entry.resetAt };
}

let RATE_HEADERS = {};
function jsonResponse(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store',
      ...CORS_HEADERS,
      ...RATE_HEADERS,
      ...extraHeaders
    }
  });
}

function timingSafeEqualStr(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

const MAX_BODY_BYTES = 32768;

async function readBodyLimited(request, maxBytes) {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      try { await reader.cancel(); } catch (_) {}
      return null;
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  return new TextDecoder().decode(buf);
}

var __headersInlineDefault = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/$/, '') || '/';
    const cf = request.cf || {};

    // 0. BLINDAGEM DE BORDA CLOUDFLARE WAF & ANTI-BOT
    // Se o score de bot for menor que 20 (automação maliciosa / scraper suspeito)
    if (cf.botManagement && cf.botManagement.score < 10) {
      return jsonResponse({
        ok: false,
        status: 'BLOQUEIO_DE_BORDA_WAF',
        error: 'Requisição automatizada de alto risco bloqueada pela proteção anti-bot Anycast da Cloudflare.',
        threatScore: cf.botManagement.score
      }, 403);
    }

    // 1. Preflight CORS
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.search.length > 4096) {
      return jsonResponse({ ok: false, error: 'Query string muito longa.' }, 414);
    }

    // 3. Autentica??o e Rate Limit
    // Antiabuso (vivo v10 maputo3): chave só eleva cota/lote se conferir, em
    // tempo constante, com env.API_KEY/env.PRO_KEY. Prefixo de chave, chave
    // via query string e modo demo não elevam nada.
    const apiKey = request.headers.get('x-api-key') ||
                   request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '') || '';
    const cleanKey = String(apiKey).trim();
    const isCommercial = Boolean(
      cleanKey && env && (timingSafeEqualStr(cleanKey, env.API_KEY) || timingSafeEqualStr(cleanKey, env.PRO_KEY))
    );

    const clientIp = request.headers.get('CF-Connecting-IP') || 'unknown';
    const maxReqs = isCommercial ? 300 : 60;
    const rl = checkRateLimit(clientIp, maxReqs, 60000);
    const RH = { 'X-RateLimit-Limit': String(maxReqs), 'X-RateLimit-Remaining': String(rl.remaining) };
    RATE_HEADERS = RH;

    if (!rl.ok) {
      return jsonResponse({
        ok: false,
        error: 'Limite tempor?rio de requisi??es excedido. Aguarde o per?odo indicado em Retry-After.',
        retryAfterSeconds: Math.ceil((rl.resetAt - Date.now()) / 1000)
      }, 429, {
        'Retry-After': String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))),
        'X-RateLimit-Limit': String(maxReqs),
        'X-RateLimit-Remaining': String(rl.remaining)
      });
    }

    // Blindagem de métodos: escrita não existe nesta API.
    if (request.method !== 'GET' && request.method !== 'POST') {
      return jsonResponse({ ok: false, error: 'Método não permitido. Utilize GET ou POST.' }, 405,
        { 'Allow': 'GET, POST, OPTIONS', ...RH });
    }

    let bodyJson = null;
    if (request.method === 'POST') {
      const declared = parseInt(request.headers.get('Content-Length') || '0', 10);
      if (declared > MAX_BODY_BYTES) {
        return jsonResponse({ ok: false, error: 'Corpo da requisicao muito grande.', maxBytes: MAX_BODY_BYTES }, 413);
      }
      const rawBody = await readBodyLimited(request, MAX_BODY_BYTES);
      if (rawBody === null) {
        return jsonResponse({ ok: false, error: 'Corpo da requisicao muito grande.', maxBytes: MAX_BODY_BYTES }, 413);
      }
      if (rawBody.trim()) {
        try {
          bodyJson = JSON.parse(rawBody);
        } catch (_) {
          return jsonResponse({ ok: false, error: 'JSON invalido no corpo da requisicao.' }, 400);
        }
      }
      const fieldCaps = { boleto: 128, linha: 128, codigo: 128, campoLivre: 128, banco: 16, payloadPix: 2048, pix: 2048, beneficiario: 200, texto: 10000, documento: 10000 };
      if (bodyJson && typeof bodyJson === 'object') {
        for (const [field, cap] of Object.entries(fieldCaps)) {
          if (typeof bodyJson[field] === 'string' && bodyJson[field].length > cap) {
            return jsonResponse({ ok: false, error: 'Campo muito longo: ' + field, maxLength: cap }, 413);
          }
        }
      }
    }
    for (const [field, cap] of Object.entries({ boleto: 128, linha: 128, codigo: 128, campoLivre: 128, texto: 10000, pix: 2048, beneficiario: 200 })) {
      const v = url.searchParams.get(field);
      if (v && v.length > cap) {
        return jsonResponse({ ok: false, error: 'Parametro muito longo: ' + field, maxLength: cap }, 413);
      }
    }

    // Raiz: catálogo JSON da API (sem página de demonstração embutida).
    if (pathname === '/' || pathname === '/app') {
      return jsonResponse({
        ok: true,
        service: 'BoletoValidator Pro API',
        version: '2.5.0',
        rotas: {
          health: 'GET /health',
          validar: 'GET ou POST /api/validar?boleto=...',
          auditar: 'POST /api/auditar',
          lote: 'POST /api/boleto/lote (até 5 na cota pública)',
          barcode: 'GET /api/barcode?boleto=...&format=svg'
        },
        github: 'https://github.com/clepta2/boletovalidator-pro'
      }, 200, RH);
    }

    // 4. Healthcheck mínimo (sem catálogo, plano ou oráculo de autenticação)
    if (pathname === '/health' || pathname === '/status' || (pathname === '/' && acceptHeader.includes('application/json'))) {
      return jsonResponse({
        ok: true,
        service: 'BoletoValidator Pro API',
        version: '2.5.0',
        status: 'online'
      }, 200, RH);
    }

    // ??? ROTA 1: AUDITORIA FORENSE COMPLETA (ORQUESTRADOR) ?????????????????????
    if (pathname === '/api/auditar' || pathname === '/api/boleto/auditar') {
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Utilize o m?todo POST para a rota de auditoria forense.' }, 405, { 'Allow': 'POST, OPTIONS' });
      }

      const params = bodyJson || {};
      const resultado = auditarBoleto(params);

      // Tratamento de Erro de Seguran?a Especial: Prompt Injection
      if (!resultado.ok && resultado.codigo === 'PROMPT_INJECTION_DETECTADO') {
        return jsonResponse(resultado, 422);
      }

      const statusCode = resultado.valido ? 200 : 422;
      resultado.telemetriaCloudflare = {
        datacenterColo: cf.colo || 'GRU',
        pais: cf.country || 'BR',
        cidade: cf.city || 'São Paulo',
        asn: cf.asn || null,
        httpProtocol: cf.httpProtocol || 'HTTP/2',
        tlsVersion: cf.tlsVersion || 'TLSv1.3',
        threatScore: cf.threatScore || 0,
        botScore: cf.botManagement?.score || 99,
        wafProtegido: true
      };
      return jsonResponse(resultado, statusCode, {
        'Cache-Control': 'private, no-store'
      });
    }

    // ??? ROTA 2: VALIDA??O AT?MICA FEBRABAN ??????????????????????????????????
    if (pathname === '/api/validar' || pathname === '/api/validar-boleto' || pathname === '/api/boleto/validar') {
      let boletoInput = url.searchParams.get('boleto') || url.searchParams.get('linha') || url.searchParams.get('codigo') || '';
      if (!boletoInput && bodyJson) {
        boletoInput = bodyJson.boleto || bodyJson.linha || bodyJson.codigo || '';
      }

      if (!boletoInput) {
        return jsonResponse({
          ok: false,
          valido: false,
          erro: 'Informe o par?metro ?boleto=LINHA_DIGITAVEL_OU_CODIGO_BARRAS ou no corpo JSON.'
        }, 400);
      }

      const resultado = validarLocal(boletoInput);
      return jsonResponse({
        ok: resultado.valido,
        ...resultado,
        edge: 'maputo3.workers.dev',
        telemetriaCloudflare: {
          datacenterColo: cf.colo || 'GRU',
          pais: cf.country || 'BR',
          cidade: cf.city || 'São Paulo',
          asn: cf.asn || null,
          httpProtocol: cf.httpProtocol || 'HTTP/2',
          tlsVersion: cf.tlsVersion || 'TLSv1.3',
          wafProtegido: true
        },
        audit: { timestamp: new Date().toISOString() }
      }, resultado.valido ? 200 : 422, {
        'Cache-Control': 'private, no-store'
      });
    }

    // ??? ROTA 3: DECODIFICA??O DE CAMPO LIVRE (AG?NCIA / CONTA) ??????????????
    if (pathname === '/api/campo-livre' || pathname === '/api/boleto/campo-livre') {
      let banco = url.searchParams.get('banco') || '';
      let campoLivre = url.searchParams.get('campoLivre') || '';
      let boletoInput = url.searchParams.get('boleto') || '';

      if (bodyJson) {
        banco = banco || bodyJson.banco || '';
        campoLivre = campoLivre || bodyJson.campoLivre || '';
        boletoInput = boletoInput || bodyJson.boleto || '';
      }

      if (boletoInput && (!banco || !campoLivre)) {
        const resVal = validarLocal(boletoInput);
        if (resVal.valido && resVal.codigoBarras && resVal.banco) {
          banco = resVal.banco.codigo;
          campoLivre = resVal.codigoBarras.slice(19, 44);
        }
      }

      if (!banco || !campoLivre) {
        return jsonResponse({
          ok: false,
          erro: 'Informe ?boleto=... ou os par?metros ?banco=XXX&campoLivre=YYYYYYYYYYYYYYYYYYYYYYYYY (25 d?gitos).'
        }, 400);
      }

      const decodificado = decodificarCampoLivre(banco, campoLivre);
      return jsonResponse({
        ok: Boolean(decodificado),
        banco,
        campoLivre,
        dadosBancarios: decodificado
      }, 200, { 'Cache-Control': 'private, no-store' });
    }

    // ??? ROTA 4: SEGURAN?A / ANTI-PROMPT INJECTION ???????????????????????????
    if (pathname === '/api/seguranca/anti-injection' || pathname === '/api/anti-injection') {
      let texto = url.searchParams.get('texto') || '';
      if (bodyJson) texto = texto || bodyJson.texto || bodyJson.documento || '';

      if (!texto) {
        return jsonResponse({ ok: false, erro: 'Envie o campo "texto" no corpo JSON ou via query param.' }, 400);
      }

      const resShield = detectarPromptInjection(texto);
      if (!resShield.seguro) {
        return jsonResponse({
          ok: false,
          status: 'ALERTA_DE_SEGURANCA',
          ...resShield
        }, 422);
      }

      return jsonResponse({
        ok: true,
        status: 'SEGURO',
        ...resShield
      });
    }

    // ??? ROTA 5: COMPARADOR BOLETO vs PIX ????????????????????????????????????
    if (pathname === '/api/pix/comparar' || pathname === '/api/boleto/pix-comparar') {
      const p = bodyJson || {};
      const boletoInput = p.boleto || url.searchParams.get('boleto') || '';
      const payloadPix = p.payloadPix || p.pix || url.searchParams.get('pix') || '';
      const beneficiario = p.beneficiario || url.searchParams.get('beneficiario') || '';

      if (!payloadPix) {
        return jsonResponse({ ok: false, erro: 'Informe o campo "payloadPix" (C?digo Pix Copia e Cola / EMVCo).' }, 400);
      }

      let dadosBoleto = null;
      if (boletoInput) {
        dadosBoleto = validarLocal(boletoInput);
      }

      const comp = compararBoletoPix(dadosBoleto, payloadPix, beneficiario);
      return jsonResponse({
        ok: comp.compativel,
        ...comp
      });
    }

    // ??? ROTA 6: RENDERIZADOR DE C?DIGO DE BARRAS SVG (ITF FEBRABAN) ??????????
    if (pathname === '/api/barcode' || pathname === '/api/boleto/barcode') {
      let boletoInput = url.searchParams.get('boleto') || url.searchParams.get('codigo') || '';
      const height = Math.min(200, Math.max(20, parseInt(url.searchParams.get('height') || '65', 10) || 65));
      const wantsSvgDirect = url.searchParams.get('format') === 'svg' ||
        (request.headers.get('Accept') && request.headers.get('Accept').includes('image/svg+xml'));

      if (!boletoInput && bodyJson) {
        boletoInput = bodyJson.boleto || bodyJson.codigo || '';
      }

      const limpo = limpar(boletoInput);
      let code44 = limpo;
      if (limpo.length === 47 || limpo.length === 48) {
        const val = validarLocal(limpo);
        if (val.valido && val.codigoBarras) {
          code44 = val.codigoBarras;
        }
      }

      const svg = gerarBarcodeSvg(code44, height);
      if (!svg) {
        return jsonResponse({ ok: false, erro: 'C?digo inv?lido para gera??o de c?digo de barras FEBRABAN.' }, 400);
      }

      if (wantsSvgDirect) {
        return new Response(svg, {
          status: 200,
          headers: {
            'Content-Type': 'image/svg+xml; charset=utf-8',
            ...CORS_HEADERS,
            'Cache-Control': 'private, no-store'
          }
        });
      }

      return jsonResponse({
        ok: true,
        codigoBarras: code44,
        barcodeSvg: svg
      });
    }

    // ??? ROTA 7: VALIDA??O EM LOTE ???????????????????????????????????????????
    if (pathname === '/api/boleto/lote' || pathname === '/api/validar-boleto/lote') {
      if (request.method !== 'POST') {
        return jsonResponse({ ok: false, error: 'Use POST com um array "boletos".' }, 405, { 'Allow': 'POST, OPTIONS' });
      }

      const lista = bodyJson && Array.isArray(bodyJson.boletos) ? bodyJson.boletos : null;
      if (!lista || lista.length === 0) {
        return jsonResponse({ ok: false, error: 'Envie um array n?o vazio "boletos" no corpo JSON.' }, 400);
      }

      const maxItems = isCommercial ? 50 : 5;
      if (lista.length > maxItems) {
        return jsonResponse({
          ok: false,
          error: `O lote aceita at? ${maxItems} boletos por requisi??o neste plano.`,
          maxItems
        }, 413);
      }

      if (lista.some((item) => (typeof item !== 'string' && typeof item !== 'number') || String(item).length > 128)) {
        return jsonResponse({ ok: false, error: 'Cada item do lote deve ser texto/numero de ate 128 caracteres.', maxItemLength: 128 }, 413);
      }

      const resultados = lista.map((item) => {
        const res = validarLocal(item);
        return {
          boletoInformado: String(item),
          ok: res.valido,
          ...res
        };
      });

      return jsonResponse({
        ok: true,
        totalSolicitado: lista.length,
        totalValidos: resultados.filter((item) => item.valido).length,
        totalInvalidos: resultados.filter((item) => !item.valido).length,
        resultados
      });
    }

    // ??? ROTA 8: GERADOR DE BOLETOS V?LIDOS ??????????????????????????????????
    if (pathname === '/api/gerar' || pathname === '/api/boleto/gerar') {
      let params = {};
      if (bodyJson) {
        params = bodyJson;
      } else {
        params = {
          banco: url.searchParams.get('banco') || '341',
          valor: parseFloat(url.searchParams.get('valor') || '125.00'),
          vencimento: url.searchParams.get('vencimento') || ''
        };
      }
      const gerado = gerarBoleto(params);
      return jsonResponse({
        ok: true,
        boletoGerado: gerado
      });
    }

    return jsonResponse({ ok: false, error: 'Endpoint n?o encontrado. Acesse / para visualizar o cat?logo de rotas.' }, 404);
  }
};

// --- headers lote 20261216: nosniff/referrer/reset epoch/Allow em toda resposta ---
var __headersOrigDefault = __headersInlineDefault;
var __headersWrapper = {
  async fetch(request, env, ctx) {
    const res = await __headersOrigDefault.fetch(request, env, ctx);
    const headers = new Headers(res.headers);
    if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
    if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    const nowSec = Math.floor(Date.now() / 1000);
    const resetRaw = headers.get("X-RateLimit-Reset");
    if (!resetRaw) {
      const retry = Number(headers.get("Retry-After"));
      const delta = res.status === 429 && Number.isFinite(retry) && retry > 0 ? Math.ceil(retry) : 60;
      headers.set("X-RateLimit-Reset", String(nowSec + delta));
    } else if (/^\d+$/.test(resetRaw.trim())) {
      const n = Number(resetRaw.trim());
      if (n > 1e12) headers.set("X-RateLimit-Reset", String(Math.floor(n / 1000)));
      else if (n > 0 && n < 1e9) headers.set("X-RateLimit-Reset", String(nowSec + Math.ceil(n)));
    } else {
      const parsed = Date.parse(resetRaw);
      headers.set("X-RateLimit-Reset", String(Number.isFinite(parsed) ? Math.floor(parsed / 1000) : nowSec + 60));
    }
    if (headers.has("X-RateLimit-Limit") && !headers.has("X-RateLimit-Remaining")) {
      headers.set("X-RateLimit-Remaining", headers.get("X-RateLimit-Limit"));
    }
    if (res.status === 405 && !headers.has("Allow")) headers.set("Allow", "GET, POST, OPTIONS");
    const expose = new Set((headers.get("Access-Control-Expose-Headers") || "").split(",").map((x) => x.trim()).filter(Boolean));
    ["X-RateLimit-Limit","X-RateLimit-Remaining","X-RateLimit-Reset","X-RateLimit-Scope","Retry-After","Allow"].forEach((h) => expose.add(h));
    headers.set("Access-Control-Expose-Headers", [...expose].join(", "));
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  }
};
if (__headersOrigDefault && typeof __headersOrigDefault.scheduled === "function") {
  __headersWrapper.scheduled = (...args) => __headersOrigDefault.scheduled(...args);
}
export default __headersWrapper;
