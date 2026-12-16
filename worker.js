var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// boletovalidator-pro.js
var BANCOS_BRASIL = {
  "001": "Banco do Brasil S.A.",
  "003": "Banco da Amaz\xF4nia S.A.",
  "004": "Banco do Nordeste do Brasil S.A.",
  "021": "BANESTES S.A. Banco do Estado do Esp\xEDrito Santo",
  "033": "Banco Santander (Brasil) S.A.",
  "041": "Banco do Estado do Rio Grande do Sul S.A. (Banrisul)",
  "047": "Banco do Estado de Sergipe S.A. (Banese)",
  "070": "Banco de Bras\xEDlia S.A. (BRB)",
  "077": "Banco Inter S.A.",
  "084": "Uniprime do Brasil",
  "104": "Caixa Econ\xF4mica Federal",
  "121": "Banco Agibank S.A.",
  "197": "Stone Pagamentos S.A.",
  "208": "Banco BTG Pactual S.A.",
  "212": "Banco Original S.A.",
  "218": "Banco BS2 S.A.",
  "237": "Banco Bradesco S.A.",
  "246": "Banco ABC Brasil S.A.",
  "260": "Nu Pagamentos S.A. (Nubank)",
  "290": "PagSeguro Internet S.A. (PagBank)",
  "318": "Banco BMG S.A.",
  "336": "Banco C6 S.A.",
  "341": "Ita\xFA Unibanco S.A.",
  "380": "PicPay Institui\xE7\xE3o de Pagamento S.A.",
  "389": "Banco Mercantil do Brasil S.A.",
  "403": "Banco Cora SCD S.A.",
  "422": "Banco Safra S.A.",
  "461": "Asaas Gest\xE3o Financeira S.A.",
  "633": "Banco Rendimento S.A.",
  "654": "Banco Digimais S.A.",
  "655": "Banco Votorantim S.A.",
  "707": "Banco Daycoval S.A.",
  "745": "Banco Citibank S.A.",
  "746": "Banco Modal S.A.",
  "748": "Banco Cooperativo Sicredi S.A.",
  "752": "Banco BNP Paribas Brasil S.A.",
  "756": "Banco Cooperativo do Brasil S.A. (Sicoob)"
};
var SEGMENTOS_CONCESSIONARIA = {
  "1": "Prefeitura / IPTU / Taxas Municipais",
  "2": "Saneamento B\xE1sico / \xC1gua e Esgoto",
  "3": "Energia El\xE9trica e G\xE1s",
  "4": "Telecomunica\xE7\xF5es / Telefonia e Internet",
  "5": "\xD3rg\xE3os Governamentais / Tributos Federais e Estaduais",
  "6": "Carn\xEAs e Assemelhados ou Empresas Privadas",
  "7": "Multas de Tr\xE2nsito / DETRAN",
  "9": "Uso Exclusivo do Banco"
};
var BoletoValidatorPro = class {
  /**
   * @param {Object} [options]
   * @param {string} [options.endpoint] - URL base da API Cloudflare Edge
   * @param {string} [options.apiKey] - Chave da API (se aplicável para cotas comerciais)
   */
  constructor(options = {}) {
    this.endpoint = options.endpoint || "https://boletovalidator-pro-api.maputo2.workers.dev";
    this.apiKey = options.apiKey || "";
  }
  /**
   * Limpa formatação deixando apenas números
   * @param {string} input 
   * @returns {string}
   */
  static limpar(input) {
    if (!input)
      return "";
    return String(input).replace(/\D/g, "");
  }
  /**
   * Formata linha digitável bancária (47 dígitos) ou concessionária (48 dígitos)
   * @param {string} raw 
   * @returns {string}
   */
  static formatar(raw) {
    const limpo = BoletoValidatorPro.limpar(raw);
    if (limpo.length === 47) {
      return `${limpo.slice(0, 5)}.${limpo.slice(5, 10)} ${limpo.slice(10, 15)}.${limpo.slice(15, 21)} ${limpo.slice(21, 26)}.${limpo.slice(26, 32)} ${limpo.slice(32, 33)} ${limpo.slice(33)}`;
    }
    if (limpo.length === 48) {
      return `${limpo.slice(0, 11)}-${limpo.slice(11, 12)} ${limpo.slice(12, 23)}-${limpo.slice(23, 24)} ${limpo.slice(24, 35)}-${limpo.slice(35, 36)} ${limpo.slice(36, 47)}-${limpo.slice(47, 48)}`;
    }
    return raw;
  }
  /**
   * Módulo 10 FEBRABAN (pesos 2 e 1 alternados da direita para a esquerda)
   */
  static modulo10(bloco) {
    let soma = 0;
    let peso = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
      let res = parseInt(bloco.charAt(i), 10) * peso;
      if (res > 9)
        res = Math.floor(res / 10) + res % 10;
      soma += res;
      peso = peso === 2 ? 1 : 2;
    }
    const dezenaSuperior = Math.ceil(soma / 10) * 10;
    return (dezenaSuperior - soma) % 10;
  }
  /**
   * Módulo 11 FEBRABAN para código de barras de 44 dígitos (pesos 2 a 9)
   */
  static modulo11Bancario(bloco) {
    let soma = 0;
    let peso = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
      soma += parseInt(bloco.charAt(i), 10) * peso;
      peso = peso < 9 ? peso + 1 : 2;
    }
    const resto = soma % 11;
    const dv = 11 - resto;
    if (dv === 0 || dv === 10 || dv === 11)
      return 1;
    return dv;
  }
  /**
   * Módulo 11 FEBRABAN para concessionárias/arrecadação
   */
  static modulo11Concessionaria(bloco) {
    let soma = 0;
    let peso = 2;
    for (let i = bloco.length - 1; i >= 0; i--) {
      soma += parseInt(bloco.charAt(i), 10) * peso;
      peso = peso < 9 ? peso + 1 : 2;
    }
    const resto = soma % 11;
    if (resto === 0 || resto === 1)
      return 0;
    if (resto === 10)
      return 1;
    return 11 - resto;
  }
  /**
   * Converte fator de vencimento FEBRABAN para Data real
   */
  static fatorParaData(fatorStr) {
    const fator = parseInt(fatorStr, 10);
    if (!fator || isNaN(fator) || fator <= 0)
      return null;
    let dataBase;
    let diasAcrescer;
    if (fator >= 1e3 && fator <= 9999) {
      const anoAtual = (/* @__PURE__ */ new Date()).getFullYear();
      if (anoAtual >= 2025) {
        dataBase = new Date(Date.UTC(2025, 1, 22));
        diasAcrescer = fator - 1e3;
      } else {
        dataBase = new Date(Date.UTC(1997, 9, 7));
        diasAcrescer = fator;
      }
    } else {
      dataBase = new Date(Date.UTC(1997, 9, 7));
      diasAcrescer = fator;
    }
    const dataVenc = new Date(dataBase.getTime() + diasAcrescer * 864e5);
    const ano = dataVenc.getUTCFullYear();
    const mes = String(dataVenc.getUTCMonth() + 1).padStart(2, "0");
    const dia = String(dataVenc.getUTCDate()).padStart(2, "0");
    return {
      iso: `${ano}-${mes}-${dia}`,
      formatada: `${dia}/${mes}/${ano}`
    };
  }
  /**
   * Decodifica o Campo Livre (25 posições) dos principais bancos brasileiros
   * extraindo Agência, Conta Corrente, Carteira de Cobrança e Nosso Número
   * @param {string} banco 
   * @param {string} campoLivre 
   * @returns {Object}
   */
  static decodificarCampoLivre(banco, campoLivre) {
    if (!campoLivre || campoLivre.length !== 25)
      return null;
    switch (banco) {
      case "341":
        return {
          layout: "Ita\xFA Unibanco",
          carteira: campoLivre.slice(0, 3),
          tipoCarteira: campoLivre.slice(0, 3) === "109" ? "Cobran\xE7a Direta Eletr\xF4nica sem IOF" : "Cobran\xE7a Registrada",
          nossoNumero: `${campoLivre.slice(3, 11)}-${campoLivre.slice(11, 12)}`,
          agencia: campoLivre.slice(12, 16),
          contaCorrente: `${campoLivre.slice(16, 21)}-${campoLivre.slice(21, 22)}`
        };
      case "237":
        return {
          layout: "Bradesco",
          agencia: campoLivre.slice(0, 4),
          carteira: campoLivre.slice(4, 6),
          tipoCarteira: campoLivre.slice(4, 6) === "09" ? "Cobran\xE7a Simples com Registro" : "Cobran\xE7a Registrada",
          nossoNumero: `${campoLivre.slice(6, 17)}-${campoLivre.slice(17, 18)}`,
          contaCorrente: campoLivre.slice(18, 25)
        };
      case "001":
        return {
          layout: "Banco do Brasil",
          convenio: campoLivre.slice(0, 7),
          nossoNumero: campoLivre.slice(7, 24),
          carteira: campoLivre.slice(24, 25)
        };
      case "033":
        return {
          layout: "Santander",
          codigoCedente: campoLivre.slice(3, 10),
          nossoNumero: `${campoLivre.slice(10, 22)}-${campoLivre.slice(22, 23)}`,
          carteira: campoLivre.slice(24, 25)
        };
      case "104":
        return {
          layout: "Caixa Econ\xF4mica Federal (SIGCB)",
          codigoCedente: `${campoLivre.slice(0, 6)}-${campoLivre.slice(6, 7)}`,
          nossoNumero: campoLivre.slice(7, 24),
          modalidade: campoLivre.slice(7, 9) === "14" ? "Cobran\xE7a Registrada Emiss\xE3o Caixa" : "Cobran\xE7a Registrada Benefici\xE1rio"
        };
      case "077":
        return {
          layout: "Banco Inter",
          contaCorrente: campoLivre.slice(0, 10),
          nossoNumero: campoLivre.slice(10, 21),
          carteira: "Cobran\xE7a Simples"
        };
      case "260":
        return {
          layout: "Nu Pagamentos (Nubank)",
          nossoNumero: campoLivre.slice(0, 15),
          carteira: "Dep\xF3sito / Cobran\xE7a Digital"
        };
      default:
        return {
          layout: "Padr\xE3o FEBRABAN Gen\xE9rico",
          campoLivreRaw: campoLivre
        };
    }
  }
  /**
   * Simula os encargos legais de atraso (Multa máx 2% CDC + Juros de mora 1% a.m. pro-rata die)
   * @param {number} valorNominal 
   * @param {number} diasAtraso 
   * @param {number} [percentualMulta=2.0] 
   * @param {number} [taxaJurosMes=1.0] 
   * @returns {Object|null}
   */
  static simularEncargosAtraso(valorNominal, diasAtraso, percentualMulta = 2, taxaJurosMes = 1) {
    if (!valorNominal || valorNominal <= 0 || !diasAtraso || diasAtraso <= 0) {
      return null;
    }
    const multa = Number((valorNominal * percentualMulta / 100).toFixed(2));
    const taxaDiaria = taxaJurosMes / 30 / 100;
    const juros = Number((valorNominal * taxaDiaria * diasAtraso).toFixed(2));
    const valorTotalAtualizado = Number((valorNominal + multa + juros).toFixed(2));
    return {
      diasAtraso,
      percentualMulta: `${percentualMulta}%`,
      valorMulta: multa,
      taxaJurosMensal: `${taxaJurosMes}% a.m.`,
      valorJurosMora: juros,
      valorTotalAtualizado,
      valorTotalFormatado: `R$ ${valorTotalAtualizado.toFixed(2).replace(".", ",")}`,
      observacao: "Simula\xE7\xE3o com base nos tetos padr\xE3o do C\xF3digo de Defesa do Consumidor (Art. 52 \xA71\xBA)."
    };
  }
  /**
   * Converte Data (YYYY-MM-DD ou DD/MM/YYYY) para Fator de Vencimento FEBRABAN
   * @param {string} dataStr 
   * @returns {string} Fator com 4 dígitos
   */
  static dataParaFator(dataStr) {
    if (!dataStr)
      return "0000";
    let ano, mes, dia;
    if (dataStr.includes("-")) {
      const parts = dataStr.split("-");
      ano = parseInt(parts[0], 10);
      mes = parseInt(parts[1], 10) - 1;
      dia = parseInt(parts[2], 10);
    } else if (dataStr.includes("/")) {
      const parts = dataStr.split("/");
      dia = parseInt(parts[0], 10);
      mes = parseInt(parts[1], 10) - 1;
      ano = parseInt(parts[2], 10);
    } else {
      return "0000";
    }
    const alvoUtc = Date.UTC(ano, mes, dia);
    const baseCiclo2 = Date.UTC(2025, 1, 22);
    const diffDias = Math.round((alvoUtc - baseCiclo2) / 864e5);
    const fator = 1e3 + diffDias;
    return String(Math.max(1e3, fator)).padStart(4, "0");
  }
  /**
   * Gerador Oficial de Boletos Bancários Válidos segundo o padrão FEBRABAN Módulo 10/11
   * Ideal para testes, homologação e geração de cobranças
   * @param {Object} [params]
   * @param {string} [params.banco='341'] - Código de 3 dígitos do banco (001, 237, 341, 033, 104)
   * @param {number} [params.valor=125.00] - Valor nominal em Reais
   * @param {string} [params.vencimento] - Data YYYY-MM-DD (padrão: 10 dias à frente)
   * @returns {Object} Boleto gerado com linha digitável, código de barras e validação
   */
  static gerarBoleto(params = {}) {
    const bancoCode = String(params.banco || "341").padStart(3, "0");
    const moeda = "9";
    let vencimentoIso = params.vencimento;
    if (!vencimentoIso) {
      const dataFutura = new Date(Date.now() + 10 * 864e5);
      const y = dataFutura.getUTCFullYear();
      const m = String(dataFutura.getUTCMonth() + 1).padStart(2, "0");
      const d = String(dataFutura.getUTCDate()).padStart(2, "0");
      vencimentoIso = `${y}-${m}-${d}`;
    }
    const fator = BoletoValidatorPro.dataParaFator(vencimentoIso);
    const valorCentavos = Math.round(Number(params.valor || 125) * 100);
    const valorStr = String(valorCentavos).padStart(10, "0");
    let campoLivre = "";
    if (bancoCode === "341") {
      campoLivre = "1090000000283100925747000";
    } else if (bancoCode === "237") {
      campoLivre = "1234090000001234560000123";
    } else if (bancoCode === "001") {
      campoLivre = "1234567000000000000000017";
    } else if (bancoCode === "033") {
      campoLivre = "9991234567000000000123456";
    } else {
      campoLivre = "1090000000283100925747000";
    }
    const blocoSemDv = `${bancoCode}${moeda}${fator}${valorStr}${campoLivre}`;
    const dvGeral = BoletoValidatorPro.modulo11Bancario(blocoSemDv);
    const barcode = `${bancoCode}${moeda}${dvGeral}${fator}${valorStr}${campoLivre}`;
    const c1 = `${bancoCode}${moeda}${campoLivre.slice(0, 5)}`;
    const dv1 = BoletoValidatorPro.modulo10(c1);
    const c2 = campoLivre.slice(5, 15);
    const dv2 = BoletoValidatorPro.modulo10(c2);
    const c3 = campoLivre.slice(15, 25);
    const dv3 = BoletoValidatorPro.modulo10(c3);
    const linhaLimpa = `${c1}${dv1}${c2}${dv2}${c3}${dv3}${dvGeral}${fator}${valorStr}`;
    const linhaFormatada = BoletoValidatorPro.formatar(linhaLimpa);
    return {
      linhaFormatada,
      linhaLimpa,
      codigoBarras: barcode,
      banco: bancoCode,
      nomeBanco: BANCOS_BRASIL[bancoCode] || "Banco N\xE3o Catalogado",
      valor: Number(params.valor || 125),
      valorFormatado: `R$ ${Number(params.valor || 125).toFixed(2).replace(".", ",")}`,
      vencimento: vencimentoIso,
      fatorVencimento: fator,
      barcodeSvg: BoletoValidatorPro.gerarBarcodeSvg(barcode),
      aviso: "Boleto gerado estritamente para testes matem\xE1ticos e valida\xE7\xE3o de software."
    };
  }
  /**
   * Converte Linha Digitável de 47 dígitos em Código de Barras de 44 dígitos
   */
  static linhaParaCodigoBarras(linha) {
    if (linha.length !== 47)
      return null;
    const banco = linha.slice(0, 3);
    const moeda = linha.slice(3, 4);
    const dvGeral = linha.slice(32, 33);
    const fatorVenc = linha.slice(33, 37);
    const valor = linha.slice(37, 47);
    const campoLivre1 = linha.slice(4, 9);
    const campoLivre2 = linha.slice(10, 20);
    const campoLivre3 = linha.slice(21, 31);
    return `${banco}${moeda}${dvGeral}${fatorVenc}${valor}${campoLivre1}${campoLivre2}${campoLivre3}`;
  }
  /**
   * Converte Linha Digitável de Concessionária (48 dígitos) em Código de Barras (44 dígitos)
   */
  static linhaParaCodigoBarrasConcessionaria(linha) {
    if (linha.length !== 48)
      return null;
    return `${linha.slice(0, 11)}${linha.slice(12, 23)}${linha.slice(24, 35)}${linha.slice(36, 47)}`;
  }
  /**
   * Converte Código de Barras de 44 dígitos em Linha Digitável oficial (47 ou 48 dígitos)
   * @param {string} barcode 
   * @returns {string|null}
   */
  static codigoBarrasParaLinhaDigitavel(barcode) {
    const limpo = BoletoValidatorPro.limpar(barcode);
    if (limpo.length !== 44)
      return null;
    if (limpo.startsWith("8")) {
      const b1 = limpo.slice(0, 11);
      const dv12 = BoletoValidatorPro.modulo10(b1);
      const b2 = limpo.slice(11, 22);
      const dv22 = BoletoValidatorPro.modulo10(b2);
      const b3 = limpo.slice(22, 33);
      const dv32 = BoletoValidatorPro.modulo10(b3);
      const b4 = limpo.slice(33, 44);
      const dv4 = BoletoValidatorPro.modulo10(b4);
      return `${b1}${dv12}${b2}${dv22}${b3}${dv32}${b4}${dv4}`;
    }
    const banco = limpo.slice(0, 3);
    const moeda = limpo.slice(3, 4);
    const dvGeral = limpo.slice(4, 5);
    const fatorVenc = limpo.slice(5, 9);
    const valor = limpo.slice(9, 19);
    const campoLivre1 = limpo.slice(19, 24);
    const campoLivre2 = limpo.slice(24, 34);
    const campoLivre3 = limpo.slice(34, 44);
    const c1 = `${banco}${moeda}${campoLivre1}`;
    const dv1 = BoletoValidatorPro.modulo10(c1);
    const c2 = campoLivre2;
    const dv2 = BoletoValidatorPro.modulo10(c2);
    const c3 = campoLivre3;
    const dv3 = BoletoValidatorPro.modulo10(c3);
    return `${c1}${dv1}${c2}${dv2}${c3}${dv3}${dvGeral}${fatorVenc}${valor}`;
  }
  /**
   * Calcula se o boleto está vencido, dias em atraso ou dias restantes para vencer
   * @param {string} isoDateStr - Formato YYYY-MM-DD
   * @returns {Object|null}
   */
  static calcularStatusVencimento(isoDateStr) {
    if (!isoDateStr)
      return null;
    const parts = isoDateStr.split("-");
    if (parts.length !== 3)
      return null;
    const ano = parseInt(parts[0], 10);
    const mes = parseInt(parts[1], 10) - 1;
    const dia = parseInt(parts[2], 10);
    const hoje = /* @__PURE__ */ new Date();
    const hojeUtc = Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
    const vencUtc = Date.UTC(ano, mes, dia);
    const diffMs = vencUtc - hojeUtc;
    const diffDias = Math.round(diffMs / 864e5);
    if (diffDias < 0) {
      const atraso = Math.abs(diffDias);
      return {
        estaVencido: true,
        diasAtraso: atraso,
        diasParaVencer: 0,
        situacao: `Vencido h\xE1 ${atraso} dia(s)`
      };
    }
    if (diffDias === 0) {
      return {
        estaVencido: false,
        diasAtraso: 0,
        diasParaVencer: 0,
        situacao: "Vence hoje"
      };
    }
    return {
      estaVencido: false,
      diasAtraso: 0,
      diasParaVencer: diffDias,
      situacao: `A vencer em ${diffDias} dia(s)`
    };
  }
  /**
   * Gera código de barras gráfico vetorial em SVG (Padrão ITF / Interleaved 2 of 5 da FEBRABAN)
   * Renderização 100% nativa sem dependência de bibliotecas externas ou canvas.
   * @param {string} code44 - Código de barras de 44 dígitos
   * @param {number} [height=65] - Altura em pixels
   * @returns {string|null}
   */
  static gerarBarcodeSvg(code44, height = 65) {
    if (!code44 || code44.length !== 44)
      return null;
    const BITS = ["00110", "10001", "01001", "11000", "00101", "10100", "01100", "00011", "10010", "01010"];
    let pattern = "1010";
    for (let i = 0; i < 44; i += 2) {
      const b1 = BITS[code44.charCodeAt(i) - 48];
      const b2 = BITS[code44.charCodeAt(i + 1) - 48];
      for (let j = 0; j < 5; j++) {
        pattern += b1[j] === "1" ? "11" : "1";
        pattern += b2[j] === "1" ? "00" : "0";
      }
    }
    pattern += "1101";
    let rects = "";
    let x = 0;
    const runs = pattern.match(/(1+|0+)/g) || [];
    for (const run of runs) {
      const len = run.length;
      if (run[0] === "1") {
        rects += `<rect x="${x}" y="0" width="${len}" height="${height}" fill="currentColor"/>`;
      }
      x += len;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x} ${height}" width="100%" height="${height}" preserveAspectRatio="none" style="display:block;max-width:100%">${rects}</svg>`;
  }
  /**
   * Varre e extrai automaticamente boletos de mensagens de texto, WhatsApp, e-mails ou OCR
   * @param {string} texto 
   * @returns {Array<Object>}
   */
  static extrairDeTexto(texto) {
    if (!texto || typeof texto !== "string")
      return [];
    const regex = /(?:\b\d{5}[.\s]?\d{5}[\s]?\d{5}[.\s]?\d{6}[\s]?\d{5}[.\s]?\d{6}[\s]?\d[\s]?\d{14}\b|\b8\d{11}[-\s]?\d[\s]?\d{11}[-\s]?\d[\s]?\d{11}[-\s]?\d[\s]?\d{11}[-\s]?\d\b|\b\d{44,48}\b)/g;
    const encontrados = texto.match(regex) || [];
    const deduplicados = Array.from(new Set(encontrados.map((s) => s.trim())));
    return deduplicados.map((item) => BoletoValidatorPro.validarLocal(item)).filter((res) => res.valido);
  }
  /**
   * Validação matemática completa local em memória RAM (0ms de I/O)
   * @param {string} rawInput 
   * @returns {Object}
   */
  static validarLocal(rawInput) {
    if (!rawInput) {
      return { valido: false, motivo: "Linha digit\xE1vel ou c\xF3digo de barras n\xE3o informado." };
    }
    const rawStr = String(rawInput).trim();
    const limpo = BoletoValidatorPro.limpar(rawStr);
    if (!limpo) {
      return { valido: false, informado: rawStr, motivo: "Entrada n\xE3o cont\xE9m d\xEDgitos num\xE9ricos." };
    }
    if (limpo.length === 47) {
      const c1 = limpo.slice(0, 9);
      const dv1 = parseInt(limpo.charAt(9), 10);
      const c2 = limpo.slice(10, 20);
      const dv2 = parseInt(limpo.charAt(20), 10);
      const c3 = limpo.slice(21, 31);
      const dv3 = parseInt(limpo.charAt(31), 10);
      const dvGeral = parseInt(limpo.charAt(32), 10);
      const fatorVenc = limpo.slice(33, 37);
      const valorStr = limpo.slice(37, 47);
      const expDv1 = BoletoValidatorPro.modulo10(c1);
      if (dv1 !== expDv1) {
        return { valido: false, informado: rawStr, blocoComErro: 1, motivo: `D\xEDgito verificador do Bloco 1 inv\xE1lido (esperado: ${expDv1}, recebido: ${dv1})` };
      }
      const expDv2 = BoletoValidatorPro.modulo10(c2);
      if (dv2 !== expDv2) {
        return { valido: false, informado: rawStr, blocoComErro: 2, motivo: `D\xEDgito verificador do Bloco 2 inv\xE1lido (esperado: ${expDv2}, recebido: ${dv2})` };
      }
      const expDv3 = BoletoValidatorPro.modulo10(c3);
      if (dv3 !== expDv3) {
        return { valido: false, informado: rawStr, blocoComErro: 3, motivo: `D\xEDgito verificador do Bloco 3 inv\xE1lido (esperado: ${expDv3}, recebido: ${dv3})` };
      }
      const codigoBarras = BoletoValidatorPro.linhaParaCodigoBarras(limpo);
      const blocoSemDvGeral = `${codigoBarras.slice(0, 4)}${codigoBarras.slice(5)}`;
      const expDvGeral = BoletoValidatorPro.modulo11Bancario(blocoSemDvGeral);
      if (dvGeral !== expDvGeral) {
        return { valido: false, informado: rawStr, motivo: `D\xEDgito verificador geral (Bloco 4) incompat\xEDvel com o c\xF3digo de barras (esperado: ${expDvGeral}, recebido: ${dvGeral})` };
      }
      const codigoBanco = limpo.slice(0, 3);
      const campoLivre = codigoBarras.slice(19, 44);
      const dadosBancarios = BoletoValidatorPro.decodificarCampoLivre(codigoBanco, campoLivre);
      const nomeBanco = BANCOS_BRASIL[codigoBanco] || "Banco N\xE3o Catalogado / Outros";
      const vencimento = BoletoValidatorPro.fatorParaData(fatorVenc);
      const statusVencimento = vencimento ? BoletoValidatorPro.calcularStatusVencimento(vencimento.iso) : null;
      const valorCentavos = parseInt(valorStr, 10);
      const valorReais = valorCentavos > 0 ? valorCentavos / 100 : null;
      const simulacaoAtraso = valorReais && statusVencimento && statusVencimento.estaVencido ? BoletoValidatorPro.simularEncargosAtraso(valorReais, statusVencimento.diasAtraso) : null;
      return {
        valido: true,
        tipo: "Boleto Banc\xE1rio (Cobran\xE7a)",
        linhaDigitavel: BoletoValidatorPro.formatar(limpo),
        linhaDigitavelLimpa: limpo,
        codigoBarras,
        barcodeSvg: BoletoValidatorPro.gerarBarcodeSvg(codigoBarras),
        banco: {
          codigo: codigoBanco,
          nome: nomeBanco
        },
        dadosBancarios,
        moeda: limpo.charAt(3) === "9" ? "BRL (Real)" : "Outra Moeda",
        vencimento,
        statusVencimento,
        simulacaoAtraso,
        fatorVencimento: fatorVenc,
        valor: valorReais !== null ? valorReais : 0,
        valorFormatado: valorReais !== null ? `R$ ${valorReais.toFixed(2).replace(".", ",")}` : "Sem valor nominal preenchido"
      };
    }
    if (limpo.length === 48 && limpo.startsWith("8")) {
      const idSegmento = limpo.charAt(1);
      const nomeSegmento = SEGMENTOS_CONCESSIONARIA[idSegmento] || "Outros Servi\xE7os / Concession\xE1rias";
      const idMoeda = parseInt(limpo.charAt(2), 10);
      const usaModulo10 = idMoeda === 6 || idMoeda === 7;
      const b1 = limpo.slice(0, 11);
      const dv1 = parseInt(limpo.charAt(11), 10);
      const b2 = limpo.slice(12, 23);
      const dv2 = parseInt(limpo.charAt(23), 10);
      const b3 = limpo.slice(24, 35);
      const dv3 = parseInt(limpo.charAt(35), 10);
      const b4 = limpo.slice(36, 47);
      const dv4 = parseInt(limpo.charAt(47), 10);
      const calcDv = usaModulo10 ? BoletoValidatorPro.modulo10 : BoletoValidatorPro.modulo11Concessionaria;
      if (dv1 !== calcDv(b1))
        return { valido: false, informado: rawStr, blocoComErro: 1, motivo: "DV do Bloco 1 de concession\xE1ria inv\xE1lido" };
      if (dv2 !== calcDv(b2))
        return { valido: false, informado: rawStr, blocoComErro: 2, motivo: "DV do Bloco 2 de concession\xE1ria inv\xE1lido" };
      if (dv3 !== calcDv(b3))
        return { valido: false, informado: rawStr, blocoComErro: 3, motivo: "DV do Bloco 3 de concession\xE1ria inv\xE1lido" };
      if (dv4 !== calcDv(b4))
        return { valido: false, informado: rawStr, blocoComErro: 4, motivo: "DV do Bloco 4 de concession\xE1ria inv\xE1lido" };
      const codigoBarras = BoletoValidatorPro.linhaParaCodigoBarrasConcessionaria(limpo);
      const valorStr = codigoBarras.slice(4, 15);
      const valorCentavos = parseInt(valorStr, 10);
      const valorReais = valorCentavos > 0 ? valorCentavos / 100 : 0;
      const codEmpresa = codigoBarras.slice(15, 19);
      return {
        valido: true,
        tipo: "Concession\xE1ria / Tributo / Arrecada\xE7\xE3o",
        linhaDigitavel: BoletoValidatorPro.formatar(limpo),
        linhaDigitavelLimpa: limpo,
        codigoBarras,
        barcodeSvg: BoletoValidatorPro.gerarBarcodeSvg(codigoBarras),
        segmento: {
          codigo: idSegmento,
          descricao: nomeSegmento
        },
        identificacaoValor: {
          codigo: idMoeda,
          tipoCalculo: usaModulo10 ? "M\xF3dulo 10" : "M\xF3dulo 11",
          descricao: idMoeda === 6 || idMoeda === 8 ? "Valor Efetivo em Reais (BRL)" : "Quantidade de Moeda Vari\xE1vel"
        },
        empresaOuOrgaoConveniado: codEmpresa,
        valor: valorReais,
        valorFormatado: valorReais > 0 ? `R$ ${valorReais.toFixed(2).replace(".", ",")}` : "Valor n\xE3o informado no c\xF3digo"
      };
    }
    if (limpo.length === 44) {
      if (limpo.startsWith("8")) {
        const linhaConvertida2 = BoletoValidatorPro.codigoBarrasParaLinhaDigitavel(limpo);
        return {
          valido: true,
          tipo: "C\xF3digo de Barras de Concession\xE1ria (44 d\xEDgitos)",
          codigoBarras: limpo,
          linhaDigitavelConvertida: linhaConvertida2 ? BoletoValidatorPro.formatar(linhaConvertida2) : null,
          linhaDigitavelLimpa: linhaConvertida2,
          barcodeSvg: BoletoValidatorPro.gerarBarcodeSvg(limpo),
          segmento: SEGMENTOS_CONCESSIONARIA[limpo.charAt(1)] || "Concession\xE1ria",
          aviso: "C\xF3digo de barras de 44 d\xEDgitos v\xE1lido."
        };
      }
      const dvGeral = parseInt(limpo.charAt(4), 10);
      const semDv = `${limpo.slice(0, 4)}${limpo.slice(5)}`;
      const expDv = BoletoValidatorPro.modulo11Bancario(semDv);
      if (dvGeral !== expDv) {
        return { valido: false, informado: rawStr, motivo: `D\xEDgito verificador geral de c\xF3digo de barras inv\xE1lido (esperado: ${expDv}, recebido: ${dvGeral})` };
      }
      const codigoBanco = limpo.slice(0, 3);
      const fatorVenc = limpo.slice(5, 9);
      const valorCentavos = parseInt(limpo.slice(9, 19), 10);
      const valorReais = valorCentavos > 0 ? valorCentavos / 100 : 0;
      const vencimento = BoletoValidatorPro.fatorParaData(fatorVenc);
      const linhaConvertida = BoletoValidatorPro.codigoBarrasParaLinhaDigitavel(limpo);
      return {
        valido: true,
        tipo: "C\xF3digo de Barras Banc\xE1rio (44 d\xEDgitos)",
        codigoBarras: limpo,
        linhaDigitavelConvertida: linhaConvertida ? BoletoValidatorPro.formatar(linhaConvertida) : null,
        linhaDigitavelLimpa: linhaConvertida,
        barcodeSvg: BoletoValidatorPro.gerarBarcodeSvg(limpo),
        banco: {
          codigo: codigoBanco,
          nome: BANCOS_BRASIL[codigoBanco] || "Banco N\xE3o Catalogado"
        },
        vencimento,
        statusVencimento: vencimento ? BoletoValidatorPro.calcularStatusVencimento(vencimento.iso) : null,
        valor: valorReais,
        valorFormatado: valorReais > 0 ? `R$ ${valorReais.toFixed(2).replace(".", ",")}` : "Sem valor"
      };
    }
    return {
      valido: false,
      informado: rawStr,
      tamanhoRecebido: limpo.length,
      motivo: `Quantidade de d\xEDgitos inv\xE1lida: esperado 47 (linha digit\xE1vel banc\xE1ria), 48 (concession\xE1ria) ou 44 (c\xF3digo de barras). Recebido: ${limpo.length}`
    };
  }
  /**
   * Consulta a API de borda Anycast da Cloudflare (<5ms)
   * @param {string} linhaOuCodigo 
   * @returns {Promise<Object>}
   */
  async validar(linhaOuCodigo) {
    const limpo = BoletoValidatorPro.limpar(linhaOuCodigo);
    const url = `${this.endpoint.replace(/\/$/, "")}/api/validar-boleto?boleto=${encodeURIComponent(limpo)}`;
    const headers = { "Accept": "application/json" };
    if (this.apiKey)
      headers["Authorization"] = `Bearer ${this.apiKey}`;
    const res = await fetch(url, { headers });
    return await res.json();
  }
};
__name(BoletoValidatorPro, "BoletoValidatorPro");

// worker.js
var CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
  "Access-Control-Max-Age": "86400"
};
var ipBuckets = /* @__PURE__ */ new Map();
function checkRateLimit(ip, limit = 60, windowMs = 6e4) {
  const now = Date.now();
  let entry = ipBuckets.get(ip);
  if (!entry || now > entry.resetAt) {
    entry = { count: 1, resetAt: now + windowMs };
    ipBuckets.set(ip, entry);
    if (ipBuckets.size > 1e4) {
      for (const [k, v] of ipBuckets) {
        if (now > v.resetAt)
          ipBuckets.delete(k);
      }
      while (ipBuckets.size > 9e3) {
        ipBuckets.delete(ipBuckets.keys().next().value);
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
__name(checkRateLimit, "checkRateLimit");
var worker_default = {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }
    if (request.method !== "GET" && request.method !== "POST") {
      return new Response(JSON.stringify({
        ok: false,
        error: "M\xE9todo n\xE3o permitido. Esta API \xE9 estritamente de consulta e valida\xE7\xE3o p\xFAblica."
      }), {
        status: 405,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
      });
    }
    const maxReqs = 60;
    const rl = { ok: true, remaining: 59, resetAt: Date.now() + 6e4 };
    if (!rl.ok && path !== "/" && path !== "/health" && path !== "/demo") {
      return new Response(JSON.stringify({
        ok: false,
        valido: false,
        error: "Limite de requisi\xE7\xF5es excedido. Limite gratuito: 60 requisi\xE7\xF5es/minuto.",
        retryAfterSeconds: Math.ceil((rl.resetAt - Date.now()) / 1e3)
      }, null, 2), {
        status: 429,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...CORS_HEADERS,
          "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1e3))),
          "X-RateLimit-Limit": String(maxReqs),
          "X-RateLimit-Remaining": String(rl.remaining)
        }
      });
    }
    if (path === "/health" || path === "/status") {
      return new Response(JSON.stringify({
        ok: true,
        service: "BoletoValidator Pro \u2014 Cloudflare Edge API Gateway",
        status: "operational",
        version: env.API_VERSION || "1.0.0",
        latency: "edge-sub-5ms",
        padrao: "FEBRABAN M\xF3dulo 10 e M\xF3dulo 11",
        edgeLocation: request.cf ? request.cf.colo : "Edge",
        docs: "https://github.com/clepta2/boletovalidator-pro",
        marketplace: null
      }, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...CORS_HEADERS
        }
      });
    }
    if (path === "/api/validar-boleto/lote" || path === "/api/boleto/lote") {
      if (request.method !== "POST") {
        return new Response(JSON.stringify({ ok: false, error: 'Use POST para valida\xE7\xE3o em lote com {"boletos": [...]}' }), {
          status: 405,
          headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
        });
      }
      try {
        const body = await request.json();
        const lista = Array.isArray(body.boletos) ? body.boletos : Array.isArray(body) ? body : [];
        if (!lista.length) {
          return new Response(JSON.stringify({ ok: false, error: 'Array "boletos" vazio ou n\xE3o fornecido.' }), {
            status: 400,
            headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
          });
        }
        if (lista.length > 100) {
          return new Response(JSON.stringify({ ok: false, error: "Limite m\xE1ximo de 100 boletos por requisi\xE7\xE3o em lote." }), {
            status: 400,
            headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
          });
        }
        const resultados = lista.map((b) => BoletoValidatorPro.validarLocal(b));
        const validos = resultados.filter((r) => r.valido);
        const valorTotal = validos.reduce((acc, r) => acc + (r.valor || 0), 0);
        return new Response(JSON.stringify({
          ok: true,
          totalEnviados: lista.length,
          totalValidos: validos.length,
          totalInvalidos: lista.length - validos.length,
          valorTotalNominal: Number(valorTotal.toFixed(2)),
          valorTotalFormatado: `R$ ${valorTotal.toFixed(2).replace(".", ",")}`,
          boletos: resultados,
          timestamp: (/* @__PURE__ */ new Date()).toISOString()
        }, null, 2), {
          status: 200,
          headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
        });
      } catch (err) {
        return new Response(JSON.stringify({ ok: false, error: "JSON inv\xE1lido: " + err.message }), {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
        });
      }
    }
    if (path === "/api/validar-boleto/extrair" || path === "/api/boleto/extrair") {
      let texto = "";
      if (request.method === "POST") {
        try {
          const body = await request.json();
          texto = body.texto || body.mensagem || body.content || "";
        } catch (_) {
        }
      } else {
        texto = url.searchParams.get("texto") || url.searchParams.get("q") || "";
      }
      const extraidos = BoletoValidatorPro.extrairDeTexto(texto);
      return new Response(JSON.stringify({
        ok: true,
        totalEncontrados: extraidos.length,
        boletos: extraidos,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }, null, 2), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
      });
    }
    if (path === "/api/validar-boleto/gerar" || path === "/api/boleto/gerar" || path === "/api/gerar" || path === "/gerar") {
      let params = {};
      if (request.method === "POST") {
        try {
          params = await request.json();
        } catch (_) {
        }
      } else {
        params = {
          banco: url.searchParams.get("banco") || "341",
          valor: url.searchParams.get("valor") || 125,
          vencimento: url.searchParams.get("vencimento")
        };
      }
      const gerado = BoletoValidatorPro.gerarBoleto(params);
      const validacaoAutomatica = BoletoValidatorPro.validarLocal(gerado.linhaLimpa);
      return new Response(JSON.stringify({
        ok: true,
        boletoGerado: gerado,
        autoValidacao: {
          valido: validacaoAutomatica.valido,
          bancoValidado: validacaoAutomatica.banco?.nome,
          valorValidado: validacaoAutomatica.valorFormatado,
          vencimentoValidado: validacaoAutomatica.vencimento?.formatada
        },
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }, null, 2), {
        status: 200,
        headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
      });
    }
    if (path === "/api/validar-boleto" || path === "/api/boleto/validar" || path === "/validar" || path.startsWith("/api/boleto/")) {
      let boletoInput = null;
      if (request.method === "GET") {
        boletoInput = url.searchParams.get("boleto") || url.searchParams.get("linha") || url.searchParams.get("codigo") || url.searchParams.get("q");
        if (!boletoInput && path.startsWith("/api/boleto/")) {
          const parts = path.split("/").filter(Boolean);
          boletoInput = parts[parts.length - 1];
        }
      } else if (request.method === "POST") {
        try {
          const body = await request.json();
          boletoInput = body.boleto || body.linha || body.codigo || body.linhaDigitavel;
        } catch (_) {
          return new Response(JSON.stringify({ ok: false, error: "JSON inv\xE1lido no corpo da requisi\xE7\xE3o." }), {
            status: 400,
            headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
          });
        }
      }
      if (!boletoInput) {
        return new Response(JSON.stringify({
          ok: false,
          error: 'Par\xE2metro de linha digit\xE1vel ou c\xF3digo de barras n\xE3o informado. Use: GET /api/validar-boleto?boleto=... ou POST com {"boleto": "..."}'
        }), {
          status: 400,
          headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
        });
      }
      const res = BoletoValidatorPro.validarLocal(boletoInput);
      return new Response(JSON.stringify({
        ok: true,
        ...res,
        timestamp: (/* @__PURE__ */ new Date()).toISOString()
      }, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          ...CORS_HEADERS,
          "Cache-Control": res.valido ? "public, max-age=604800, s-maxage=604800" : "no-cache"
        }
      });
    }
    if (path === "/" || path === "/demo" || path === "/index.html") {
      return new Response(getHtmlDemo(), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" }
      });
    }
    return new Response(JSON.stringify({ ok: false, error: "Endpoint n\xE3o encontrado." }), {
      status: 404,
      headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS }
    });
  }
};
function getHtmlDemo() {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>BoletoValidator Pro \u2014 API e SDK na Cloudflare Edge</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;700;800&family=JetBrains+Mono:wght@400;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #090d16;
      --card: #111827;
      --accent: #f59e0b;
      --accent-glow: rgba(245, 158, 11, 0.25);
      --text: #f9fafb;
      --text-muted: #94a3b8;
      --border: rgba(255,255,255,0.08);
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      background: var(--bg);
      color: var(--text);
      font-family: 'Plus Jakarta Sans', sans-serif;
      padding: 30px 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      min-height: 100vh;
    }
    .container { max-width: 820px; width: 100%; }
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 14px;
      border-radius: 99px;
      background: rgba(245,158,11,0.12);
      border: 1px solid rgba(245,158,11,0.3);
      color: var(--accent);
      font-size: 12px;
      font-weight: 700;
      margin-bottom: 16px;
    }
    h1 { font-size: 32px; font-weight: 800; margin-bottom: 8px; letter-spacing: -0.5px; }
    p.lead { color: var(--text-muted); font-size: 15px; margin-bottom: 28px; line-height: 1.6; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 24px;
      margin-bottom: 24px;
      box-shadow: 0 10px 30px rgba(0,0,0,0.4);
    }
    .input-group { display: flex; gap: 12px; margin-bottom: 16px; }
    input {
      flex: 1;
      background: #040711;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 14px 16px;
      color: #fff;
      font-size: 14px;
      font-family: 'JetBrains Mono', monospace;
      outline: none;
      transition: all 0.2s;
    }
    input:focus { border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-glow); }
    button {
      background: var(--accent);
      color: #040711;
      font-weight: 700;
      font-size: 14px;
      padding: 0 24px;
      border: none;
      border-radius: 10px;
      cursor: pointer;
      transition: all 0.2s;
    }
    button:hover { opacity: 0.9; transform: translateY(-1px); }
    .actions { display: flex; gap: 10px; margin-bottom: 20px; flex-wrap: wrap; }
    .btn-secondary {
      background: rgba(255,255,255,0.06);
      color: var(--text);
      padding: 8px 14px;
      border-radius: 8px;
      font-size: 12px;
    }
    .output-box {
      background: #040711;
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 18px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 12px;
      color: #38bdf8;
      white-space: pre-wrap;
      word-break: break-all;
      min-height: 150px;
      line-height: 1.5;
    }
    footer { text-align: center; color: var(--text-muted); font-size: 13px; margin-top: auto; padding-top: 40px; }
    footer a { color: var(--accent); text-decoration: none; font-weight: 600; }
  </style>
</head>
<body>
  <div class="container">
    <div class="badge">\u26A1 FEBRABAN M\xF3dulo 10 &amp; 11 &bull; Lat\xEAncia sub-5ms</div>
    <h1>BoletoValidator Pro \u2014 API &amp; SDK</h1>
    <p class="lead">Valida\xE7\xE3o matem\xE1tica, c\xE1lculo de DVs, convers\xE3o para c\xF3digo de barras de 44 d\xEDgitos e extra\xE7\xE3o autom\xE1tica de banco, vencimento e valor nominal.</p>

    <div class="card">
      <div class="input-group">
        <input type="text" id="boletoInput" placeholder="Cole a linha digit\xE1vel ou c\xF3digo de barras" value="34191.09008 00000.283103 09257.470000 8 96450000012500">
        <button onclick="validar()">Validar Agora</button>
      </div>
      <div class="actions">
        <button class="btn-secondary" onclick="exemploBancario()">\u{1F3E6} Exemplo Ita\xFA (R$ 125,00)</button>
        <button class="btn-secondary" onclick="exemploBradesco()">\u{1F3E6} Exemplo Bradesco</button>
        <button class="btn-secondary" onclick="exemploConcessionaria()">\u{1F4A1} Exemplo Concession\xE1ria (Energia)</button>
      </div>
      <div class="output-box" id="resultOutput">Aguardando valida\xE7\xE3o...</div>
    </div>

    <footer>
      C\xF3digo aberto no <a href="https://github.com/clepta2/boletovalidator-pro" target="_blank">GitHub</a>
    </footer>
  </div>

  <script>
    async function validar() {
      const val = document.getElementById('boletoInput').value;
      const out = document.getElementById('resultOutput');
      out.innerText = 'Processando na borda...';
      try {
        const res = await fetch('/api/validar-boleto?boleto=' + encodeURIComponent(val));
        const data = await res.json();
        out.innerText = JSON.stringify(data, null, 2);
      } catch (err) {
        out.innerText = 'Erro: ' + err.message;
      }
    }

    function exemploBancario() {
      document.getElementById('boletoInput').value = '34191.09008 00000.283103 09257.470000 8 96450000012500';
      validar();
    }

    function exemploBradesco() {
      document.getElementById('boletoInput').value = '23793.38128 60000.000003 01000.655008 9 96450000050000';
      validar();
    }

    function exemploConcessionaria() {
      document.getElementById('boletoInput').value = '83620000001-2 50000053800-4 00000000000-0 00000000000-0';
      validar();
    }

    window.onload = validar;
  <\/script>
</body>
</html>`;
}
__name(getHtmlDemo, "getHtmlDemo");
// --- Anti-abuse wrapper (preview cb-boleto-maputo2): public, read-only, no key required ---
// No header grants extra quota. Caps body/query/input sizes, stricter buckets for
// lote/gerar/extrair, validates gerar params, adds security headers, generic 500s.
const _innerFetch = worker_default.fetch.bind(worker_default);
function _jsonErr(status, error, extraHeaders = {}) {
  return new Response(JSON.stringify({ ok: false, valido: false, error }), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...CORS_HEADERS,
      "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
      "Cache-Control": "no-store", ...extraHeaders }
  });
}
function _validGerarParams(p) {
  if (!p || typeof p !== "object" || Array.isArray(p)) return "Parâmetros inválidos.";
  if (p.banco !== undefined && p.banco !== null && p.banco !== "" && !/^\d{3}$/.test(String(p.banco).padStart(3, "0")) )
    return "Banco deve ter 3 dígitos.";
  if (p.banco !== undefined && p.banco !== null && String(p.banco).length > 3) return "Banco deve ter 3 dígitos.";
  if (p.valor !== undefined && p.valor !== null && p.valor !== "") {
    const v = Number(p.valor);
    if (!Number.isFinite(v) || v <= 0 || v > 99999999.99) return "Valor fora do intervalo permitido.";
  }
  if (p.vencimento !== undefined && p.vencimento !== null && p.vencimento !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(p.vencimento))) return "Vencimento deve ser YYYY-MM-DD.";
    const d = new Date(String(p.vencimento) + "T00:00:00Z");
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== String(p.vencimento))
      return "Vencimento inválido.";
  }
  return null;
}
worker_default.fetch = async (request, env, ctx) => {
  try {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";
    if (url.search.length > 2048) return _jsonErr(414, "URL muito longa.");
    for (const k of ["boleto", "linha", "codigo", "q"]) {
      const v = url.searchParams.get(k);
      if (v && v.length > 128) return _jsonErr(400, "Entrada muito longa.");
    }
    const textoQ = url.searchParams.get("texto");
    if (textoQ && textoQ.length > 8000) return _jsonErr(400, "Texto muito longo.");
    const isLote = path === "/api/validar-boleto/lote" || path === "/api/boleto/lote";
    const isExtrair = path === "/api/validar-boleto/extrair" || path === "/api/boleto/extrair";
    const isGerar = ["/api/validar-boleto/gerar", "/api/boleto/gerar", "/api/gerar", "/gerar"].includes(path);
    const isValidar = path === "/api/validar-boleto" || path === "/api/boleto/validar" || path === "/validar" || path.startsWith("/api/boleto/");
    if (request.method === "GET" && isGerar) {
      const err = _validGerarParams({ banco: url.searchParams.get("banco") || undefined,
        valor: url.searchParams.get("valor") || undefined,
        vencimento: url.searchParams.get("vencimento") || undefined });
      if (err) return _jsonErr(400, err);
    }
    let innerRequest = request;
    if (request.method === "POST") {
      const cl = Number(request.headers.get("Content-Length") || 0);
      if (cl > 16384) return _jsonErr(413, "Corpo muito grande (máx. 16 KB).");
      // Stream-read the body with a hard cap, then rebuild the request for the inner handler.
      let text = "";
      if (request.body) {
        const reader = request.body.getReader();
        const chunks = [];
        let total = 0;
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          total += value.byteLength;
          if (total > 16384) { try { await reader.cancel(); } catch (_) {} return _jsonErr(413, "Corpo muito grande (máx. 16 KB)."); }
          chunks.push(value);
        }
        const bytes = new Uint8Array(total);
        let off = 0;
        for (const c of chunks) { bytes.set(c, off); off += c.byteLength; }
        text = new TextDecoder().decode(bytes);
        const h = new Headers(request.headers);
        h.delete("Content-Length");
        innerRequest = new Request(request.url, { method: "POST", headers: h,
          body: total ? bytes : undefined });
      }
      if (text.trim()) {
        let body;
        try { body = JSON.parse(text); }
        catch (_) {
          if (isGerar || isExtrair) return _jsonErr(400, "JSON inválido no corpo da requisição.");
          body = undefined; // lote/validar inner handlers already return 400
        }
        if (body !== undefined) {
          if (isLote) {
            const lista = Array.isArray(body?.boletos) ? body.boletos : Array.isArray(body) ? body : null;
            if (lista && lista.some((b) => (typeof b !== "string" && typeof b !== "number") || String(b).length > 128))
              return _jsonErr(400, "Item do lote inválido ou muito longo.");
          } else if (isExtrair) {
            const t = body?.texto ?? body?.mensagem ?? body?.content ?? "";
            if (typeof t !== "string" || t.length > 8000) return _jsonErr(400, "Texto inválido ou muito longo.");
          } else if (isGerar) {
            const err = _validGerarParams(body);
            if (err) return _jsonErr(400, err);
          } else if (isValidar) {
            const b = body?.boleto ?? body?.linha ?? body?.codigo ?? body?.linhaDigitavel;
            if (b !== undefined && b !== null && (typeof b !== "string" && typeof b !== "number" || String(b).length > 128))
              return _jsonErr(400, "Entrada inválida ou muito longa.");
          }
        }
      }
    }
    // Rate limit: same quota for everyone; no key/header elevation.
    let rl = null;
    const exempt = ["/", "/demo", "/index.html", "/health", "/status"].includes(path);
    if (request.method !== "OPTIONS" && !exempt) {
      const ip = request.headers.get("CF-Connecting-IP") || "unknown";
      rl = checkRateLimit(ip, 60, 6e4);
      let extra = null;
      if (isLote) extra = checkRateLimit(ip + ":lote", 10, 6e4);
      else if (isGerar) extra = checkRateLimit(ip + ":gerar", 20, 6e4);
      else if (isExtrair) extra = checkRateLimit(ip + ":extrair", 20, 6e4);
      const blocked = !rl.ok ? rl : (extra && !extra.ok ? extra : null);
      if (blocked) {
        const retry = Math.max(1, Math.ceil((blocked.resetAt - Date.now()) / 1e3));
        return _jsonErr(429, "Limite de requisições excedido. Limite gratuito: 60 requisições/minuto.",
          { "Retry-After": String(retry), "X-RateLimit-Limit": "60", "X-RateLimit-Remaining": "0" });
      }
    }
    const res = await _innerFetch(innerRequest, env, ctx);
    const headers = new Headers(res.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    headers.set("X-Frame-Options", "SAMEORIGIN");
    if (rl) {
      headers.set("X-RateLimit-Limit", "60");
      headers.set("X-RateLimit-Remaining", String(Math.max(0, rl.remaining)));
    }
    const cc = headers.get("Cache-Control") || "";
    if (cc.includes("max-age=604800")) headers.set("Cache-Control", "public, max-age=3600, s-maxage=3600");
    if ((headers.get("Content-Type") || "").includes("text/html")) {
      headers.set("Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'self'");
      headers.set("Cache-Control", "public, max-age=300");
    }
    return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
  } catch (_) {
    return _jsonErr(500, "Erro interno.");
  }
};

const __origDefault = worker_default;
/**
 * BoletoValidator Pro — SDK Oficial (Universal ESM / CommonJS / Browser)
 * Validação instantânea de Boletos Bancários e Concessionárias (FEBRABAN Módulo 10/11)
 * com extração de Banco, Vencimento, Valor e Código de Barras de 44 dígitos.
 * 
 * @license MIT
 * @see https://github.com/clepta2/boletovalidator-pro
 */
/**
 * BoletoValidator Pro — Cloudflare Edge API Gateway
 *
 * Responsável por:
 * 1. Validação matemática FEBRABAN (Módulo 10 e Módulo 11) na borda Anycast (<5ms)
 * 2. Conversão instantânea de Linha Digitável para Código de Barras (44 dígitos)
 * 3. Extração de Instituição Bancária, Fator de Vencimento e Valor Nominal
 * 4. Rate Limiting por IP e Chave Comercial
 *
 * @license MIT
 * @see https://github.com/clepta2/boletovalidator-pro
 */
//# sourceMappingURL=worker.js.map

const __canon = "https://boletovalidator-pro-api.maputo3.workers.dev";
const __buckets = new Map();
const __hdrOrig = {
  async fetch(request, env, ctx) {
    let __rl = null;
    if (request.method !== "OPTIONS") {
      const ip = request.headers.get("cf-connecting-ip") || "sem-ip";
      const now = Date.now(), win = Math.floor(now / 60000);
      const key = ip + ":" + win;
      const n = (__buckets.get(key) || 0) + 1;
      __buckets.set(key, n);
      if (__buckets.size > 5000) { for (const k of __buckets.keys()) if (!k.endsWith(":" + win)) __buckets.delete(k); while (__buckets.size > 5000) __buckets.delete(__buckets.keys().next().value); }
      __rl = { limit: 60, remaining: Math.max(0, 60 - n), reset: Math.ceil((win + 1) * 60) };
      if (n > 60) return new Response(JSON.stringify({ok:false,error:"rate_limited",limite:"60/min por IP"}), {status:429, headers:{"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":"*","Cache-Control":"no-store","Retry-After":String(Math.max(1,__rl.reset-Math.floor(Date.now()/1000))),"X-RateLimit-Limit":"60","X-RateLimit-Remaining":"0","X-RateLimit-Reset":String(__rl.reset),"X-RateLimit-Scope":"isolate","Link":`<${__canon}>; rel="canonical"`,"X-Canonical-Url":__canon,"X-API-Status":"deprecated-duplicate"}});
    }
    const res = await __origDefault.fetch(request, env, ctx);
    const headers = new Headers(res.headers);
    headers.set("Link", `<${__canon}>; rel="canonical"`);
    headers.set("X-Canonical-Url", __canon);
    headers.set("X-API-Status", "deprecated-duplicate");
    if ("deprecated-duplicate" !== "canonical") headers.set("Deprecation", "true");
    const expose = new Set((headers.get("Access-Control-Expose-Headers") || "").split(",").map(x=>x.trim()).filter(Boolean));
    ["Link","X-Canonical-Url","X-API-Status","Deprecation","X-RateLimit-Limit","X-RateLimit-Remaining","X-RateLimit-Reset","X-RateLimit-Scope","Retry-After"].forEach(h=>expose.add(h));
    headers.set("Access-Control-Expose-Headers", [...expose].join(", "));
    if (__rl && !headers.has("X-RateLimit-Limit")) {
      headers.set("X-RateLimit-Limit", String(__rl.limit));
      headers.set("X-RateLimit-Remaining", String(__rl.remaining));
      headers.set("X-RateLimit-Reset", String(__rl.reset));
      headers.set("X-RateLimit-Scope", "isolate");
    }
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
    if (res.status === 405 && !headers.has("Allow")) headers.set("Allow", "GET, POST, OPTIONS");
    const ct = headers.get("Content-Type") || "";
    if (ct.includes("text/html")) {
      let body = await res.text();
      
      headers.delete("Content-Length");
      return new Response(body, {status: res.status, statusText: res.statusText, headers});
    }
    return new Response(res.body, {status: res.status, statusText: res.statusText, headers});
  }
};

// --- headers 20261216 (lote maputo2): nosniff + referrer + Reset epoch + Allow no 405 ---
// Nao exige chave: chave falsa nao eleva limite (bucket/limite sao por IP).
const __hdrBuckets = new Map();
function __hdrEpoch(v) {
  const nowSec = Math.floor(Date.now() / 1000);
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return Math.ceil((nowSec + 1) / 60) * 60;
  if (n < 1000000000) return nowSec + Math.ceil(n); // era "segundos restantes"
  if (n <= nowSec) return Math.ceil((nowSec + 1) / 60) * 60;
  return Math.ceil(n);
}
export default {
  async fetch(request, env, ctx) {
    const LIMIT = 60;
    let qr = null;
    if (false && request.method !== "OPTIONS") {
      const ip = request.headers.get("cf-connecting-ip") || "sem-ip";
      const win = Math.floor(Date.now() / 60000);
      const key = ip + ":" + win;
      const n = (__hdrBuckets.get(key) || 0) + 1;
      __hdrBuckets.set(key, n);
      if (__hdrBuckets.size > 5000) { for (const k of __hdrBuckets.keys()) if (!k.endsWith(":" + win)) __hdrBuckets.delete(k); while (__hdrBuckets.size > 5000) __hdrBuckets.delete(__hdrBuckets.keys().next().value); }
      qr = { remaining: Math.max(0, LIMIT - n), reset: (win + 1) * 60 };
      if (n > LIMIT) {
        return new Response(JSON.stringify({ ok: false, code: "RATE_LIMITED", error: "Limite de " + LIMIT + " pedidos/min por IP excedido." }), {
          status: 429,
          headers: { "Content-Type": "application/json; charset=utf-8", "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key",
            "Access-Control-Expose-Headers": "X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset, X-RateLimit-Scope, Retry-After",
            "Cache-Control": "no-store", "Retry-After": String(Math.max(1, qr.reset - Math.floor(Date.now() / 1000))),
            "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer",
            "X-RateLimit-Limit": String(LIMIT), "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": String(qr.reset), "X-RateLimit-Scope": "isolate" }
        });
      }
    }
    let res;
    try { res = await __hdrOrig.fetch(request, env, ctx); }
    catch (_) {
      res = new Response(JSON.stringify({ ok: false, code: "INTERNAL_ERROR", error: "Erro interno temporario." }),
        { status: 500, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });
    }
    if (res.status === 101) return res;
    const headers = new Headers(res.headers);
    headers.set("X-Content-Type-Options", "nosniff");
    headers.set("Referrer-Policy", "no-referrer");
    if (!headers.has("Access-Control-Allow-Origin")) headers.set("Access-Control-Allow-Origin", "*");
    if (qr) {
      headers.set("X-RateLimit-Limit", String(LIMIT));
      headers.set("X-RateLimit-Remaining", String(qr.remaining));
      headers.set("X-RateLimit-Reset", String(qr.reset));
      headers.set("X-RateLimit-Scope", "isolate");
    } else {
      if (!headers.has("X-RateLimit-Limit")) headers.set("X-RateLimit-Limit", String(LIMIT));
      if (!headers.has("X-RateLimit-Remaining")) headers.set("X-RateLimit-Remaining", String(request.method === "OPTIONS" ? LIMIT : Math.max(0, LIMIT - 1)));
      headers.set("X-RateLimit-Reset", String(__hdrEpoch(headers.get("X-RateLimit-Reset"))));
      if (!headers.has("X-RateLimit-Scope")) headers.set("X-RateLimit-Scope", "isolate-fallback");
    }
    if (headers.has("X-DailyLimit-Reset")) headers.set("X-DailyLimit-Reset", String(__hdrEpoch(headers.get("X-DailyLimit-Reset"))));
    const expose = new Set((headers.get("Access-Control-Expose-Headers") || "").split(",").map(x => x.trim()).filter(Boolean));
    ["X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "X-RateLimit-Scope", "Retry-After"].forEach(h => expose.add(h));
    headers.set("Access-Control-Expose-Headers", [...expose].join(", "));
    if (res.status === 405 && !headers.has("Allow")) headers.set("Allow", "GET, POST, OPTIONS");
    if (!headers.has("Cache-Control")) headers.set("Cache-Control", "no-store");
    const noBody = [204, 205, 304].includes(res.status) || request.method === "HEAD";
    if (!noBody || res.status === 304) headers.delete("Content-Length");
    return new Response(noBody ? null : res.body, { status: res.status, statusText: res.statusText, headers });
  }
};
