/* StackOS — Preencher torneio pelo flyer (BETA)
   ------------------------------------------------------------------
   Lê o flyer no próprio navegador (OCR grátis, Tesseract.js, sem IA paga),
   interpreta com regras de poker e PREENCHE o formulário "Novo torneio"
   que já existe. Não cria nada sozinho e não toca em nenhum cálculo:
   o operador confere e clica em "Criar torneio" como sempre.

   - Desligado por padrão. Liga em Configurações › Torneios (clubes.config.flyer_torneio.ativo).
   - Desligado → o botão BETA do Novo torneio continua mostrando o aviso de sempre.
   - Torneio base (opcional): usa o Repetir Torneio (_selecionarRepetir + _executarCloneTorneio)
     para trazer blinds, rake, staff e premiação; o flyer só sobrescreve o que ele diz.
*/
(function () {
    'use strict';
    if (window.StackFlyerTorneio) return;

    var TESS_URL = 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';
    var COR = { flyer: '#a78bfa', base: '#38bdf8', conf: '#f59e0b' };

    function sb() { return window.sb || null; }
    function clube() { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } }
    function toast(m) { try { window.showToast(m); } catch (_) { console.log(m); } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function ativo() { var c = clube(); return !!(c && c.config && c.config.flyer_torneio && c.config.flyer_torneio.ativo === true); }
    function listaTorneios() { try { return (typeof torneios !== 'undefined' && Array.isArray(torneios)) ? torneios : []; } catch (_) { return []; } }
    function brl(v) { return 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: (v % 1) ? 2 : 0, maximumFractionDigits: 2 }); }
    function fichas(v) { return Number(v).toLocaleString('pt-BR') + ' fichas'; }

    // ===================== 1. LEITURA (OCR grátis) =====================
    var _tessPromise = null;
    function carregarTesseract() {
        if (window.Tesseract) return Promise.resolve(window.Tesseract);
        if (_tessPromise) return _tessPromise;
        _tessPromise = new Promise(function (ok, falha) {
            var s = document.createElement('script'); s.src = TESS_URL; s.async = true;
            s.onload = function () { window.Tesseract ? ok(window.Tesseract) : falha(new Error('leitor não carregou')); };
            s.onerror = function () { _tessPromise = null; falha(new Error('sem conexão para baixar o leitor')); };
            document.head.appendChild(s);
        });
        return _tessPromise;
    }

    // Amplia, passa pra cinza e estica o contraste (ajuda muito em arte escura). inverter=true → texto escuro em caixa clara.
    function prepararImagem(img, inverter, limiar) {
        var alvo = 2800, esc = Math.min(2.5, Math.max(1, alvo / Math.max(img.naturalWidth, img.naturalHeight)));
        var w = Math.round(img.naturalWidth * esc), h = Math.round(img.naturalHeight * esc);
        var cv = document.createElement('canvas'); cv.width = w; cv.height = h;
        var cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, w, h);
        var d = cx.getImageData(0, 0, w, h), p = d.data, min = 255, max = 0, i, g;
        for (i = 0; i < p.length; i += 4) { g = 0.299 * p[i] + 0.587 * p[i + 1] + 0.114 * p[i + 2]; p[i] = g; if (g < min) min = g; if (g > max) max = g; }
        var f = 255 / Math.max(1, max - min);
        for (i = 0; i < p.length; i += 4) { g = (p[i] - min) * f; if (limiar) g = g > limiar ? 255 : 0; if (inverter) g = 255 - g; p[i] = p[i + 1] = p[i + 2] = g; }
        cx.putImageData(d, 0, 0);
        return cv;
    }

    async function lerTexto(img, progresso) {
        var T = await carregarTesseract();
        progresso(12, 'Preparando o leitor de português…');
        var worker = await T.createWorker('por', 1, {
            logger: function (m) { if (m && m.status === 'recognizing text') progresso(16 + Math.round((m.progress || 0) * 27) + (lerTexto._passo || 0), 'Lendo o texto do flyer… (' + (lerTexto._n || 1) + ' de 3)'); }
        });
        // 3 leituras diferentes (testadas em flyers reais): cada uma pega coisas que as outras perdem
        var PASSES = [
            { psm: '6', inv: false, lim: 140 },   // por blocos, preto e branco: linhas de bônus, late reg
            { psm: '11', inv: true, lim: 170 },   // invertida: texto escuro em caixa dourada (data, late reg)
            { psm: '11', inv: false, lim: 0 }     // esparsa, tons de cinza: texto solto
        ];
        try {
            var out = [];
            for (var i = 0; i < PASSES.length; i++) {
                lerTexto._passo = i * 27; lerTexto._n = i + 1;
                await worker.setParameters({ tessedit_pageseg_mode: PASSES[i].psm, preserve_interword_spaces: '1' });
                var r = await worker.recognize(prepararImagem(img, PASSES[i].inv, PASSES[i].lim));
                out.push(r.data.text || '');
            }
            return out.join('\n');
        } finally { try { await worker.terminate(); } catch (_) {} }
    }

    // ===================== 2. INTERPRETAÇÃO (regras de poker) =====================
    function semAcento(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, ''); }
    function numBR(s) { // "1.360,00" → 1360 ; "100" → 100 ; "2,5" → 2.5
        s = String(s).replace(/\s/g, '');
        if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/[.,](?=\d{3}\b)/g, '').replace(',', '.');
        var n = parseFloat(s); return isNaN(n) ? null : n;
    }
    // Dinheiro: "R$ 100", "RS 100", "R$100,00", "R 100" (OCR às vezes come o $)
    var RX_DIN = /\bR\s?[$S5]{0,2}\s?(\d{1,3}(?:[.\s]\d{3})*(?:,\d{1,2})?|\d+(?:,\d{1,2})?)/g;
    // Fichas: "25K", "25 K", "25.000 FICHAS", "25 MIL"
    var RX_FICHAS = /(\d{1,4}(?:[.,]\d{1,3})?)\s?(K|MIL)(?:\b|(?=FICH))|(\d{1,3}(?:\.\d{3})+|\d{4,7})\s?(?:FICHAS|FX|FCH|CHIPS)/;

    function extrairValores(txt) {
        var t = semAcento(txt).toUpperCase(), din = [], m;
        RX_DIN.lastIndex = 0;
        while ((m = RX_DIN.exec(t))) { var v = numBR(m[1]); if (v != null && v > 0 && v < 100000) din.push(v); }
        var f = null, mf = t.match(RX_FICHAS);
        if (mf) {
            if (mf[1]) { var b = numBR(mf[1]); f = b != null ? Math.round(b * 1000) : null; }
            else if (mf[3]) f = numBR(mf[3].replace(/\./g, ''));
        }
        return { din: din, fichas: f };
    }

    var ROTULOS = [
        { k: 'jackpot', rx: /JACK\s?-?\s?(POT|PHOTO|FOTO)|JACKPHOTO|JACKPOT/ },
        { k: 'passaporte', rx: /PASSAPORTE|BOMBO|SOLIDARI|ALIMENTO|BRINQUEDO|DOACAO|AGASALHO|LEITE/ },
        { k: 'buyin_duplo', rx: /BUY\s?-?\s?IN\s+DUPLO|DUPLO\s+BUY|ENTRADA\s+DUPLA/ },
        { k: 'rebuy_duplo', rx: /REBUY\s+DUPLO|R\.?\s?DUPLA|RE-?BUY\s+DUPLO|RECOMPRA\s+DUPLA/ },
        { k: 'addon', rx: /ADD\s?-?\s?ON/ },
        { k: 'rebuy', rx: /\bRE\s?-?\s?BUY\b|RECOMPRA/ },
        { k: 'reentrada', rx: /RE\s?-?\s?ENTRADA|RE\s?-?\s?ENTRY|REENTRY/ },
        { k: 'buyin', rx: /BUY\s?-?\s?IN|BUYIN|INSCRICAO/ },
        { k: 'triplo', rx: /TRIPL[AO]/ }   // sem campo no sistema: só serve pra não roubar o valor de outra linha
    ];

    function interpretar(texto) {
        var linhas = String(texto || '').split(/\n+/).map(function (l) { return l.replace(/\s+/g, ' ').trim(); }).filter(function (l) { return l.length > 1; });
        var U = linhas.map(function (l) { return semAcento(l).toUpperCase(); });
        var r = { trechos: {} };
        function limpaTrecho(t) { return String(t || '').replace(/^[^A-Za-z0-9$]+/, '').replace(/[|~]+/g, ' ').replace(/\s+/g, ' ').trim(); }
        // As 3 leituras votam: valores simples ficam com o mais frequente; linhas de compra ficam com a versão mais completa
        var votos = {}, compras = {};
        function guardar(k, val, trecho) {
            if (val && typeof val === 'object' && !Array.isArray(val)) { (compras[k] = compras[k] || []).push({ val: val, trecho: limpaTrecho(trecho) }); return; }
            var chave = JSON.stringify(val); (votos[k] = votos[k] || {});
            votos[k][chave] = votos[k][chave] || { n: 0, val: val, trecho: limpaTrecho(trecho) }; votos[k][chave].n++;
        }

        for (var i = 0; i < U.length; i++) {
            var u = U[i];
            for (var j = 0; j < ROTULOS.length; j++) {
                var rot = ROTULOS[j];
                if (!rot.rx.test(u)) continue;
                if (rot.k === 'triplo' || (rot.k === 'buyin' && /PROMO|EARLY|DUPLO|ANTECIPAD/.test(u))) break;
                // Valor na mesma linha ou nas 2 seguintes (o OCR costuma quebrar "BUY IN | R$ 100 – 25K")
                var alvo = linhas[i], v = extrairValores(u);
                for (var k = 1; k <= 2 && (!v.din.length) && i + k < U.length; k++) {
                    if (ROTULOS.some(function (o) { return o.rx.test(U[i + k]); })) break;
                    var v2 = extrairValores(U[i + k]); if (v2.din.length) { v = v2; alvo = linhas[i] + ' ' + linhas[i + k]; }
                }
                if (!v.din.length && v.fichas == null) break;
                if (rot.k === 'jackpot' && (v.fichas == null || /ACUMULAD/.test(u))) break;   // valor acumulado não é a compra do jackpot
                var obj = { valor: v.din.length ? v.din[0] : null, extra: v.din.length > 1 ? v.din[1] : null, fichas: v.fichas };
                if (rot.k === 'passaporte') obj.nome = /BOMBO/.test(u) ? ('Bombom ou ' + (obj.valor ? brl(obj.valor) : 'valor')) : (/SOLIDARI|ALIMENTO|DOACAO|AGASALHO|LEITE|BRINQUEDO/.test(u) ? 'Solidário' : 'Passaporte');
                guardar(rot.k, obj, alvo);
                break;
            }
            // Tempo de nível: "BLINDS 15 MINUTOS", "NÍVEIS DE 20 MIN"
            var mt = u.match(/(?:BLINDS?|NIVE(?:L|IS)|NIVEL)[^\d]{0,20}(\d{1,2})\s?(?:MIN|')/) || u.match(/(\d{1,2})\s?MINUT/);
            if (mt && +mt[1] >= 3 && +mt[1] <= 60) guardar('tempo', +mt[1], linhas[i]);
            // Horários
            var mh = u.match(/(?:INICIO|INICIA|COMECA|HORARIO|AS)\D{0,8}(\d{1,2})\s?[H:]\s?(\d{2})?/) || (/INICIO/.test(U[i - 1] || '') ? u.match(/^\D{0,4}(\d{1,2})\s?[H:]\s?(\d{2})?/) : null);
            if (mh && +mh[1] < 24) guardar('inicio', [+mh[1], +(mh[2] || 0)], linhas[i]);
            var ml = u.match(/(?:LATE\s?-?\s?REG(?:ISTRATION)?|REGISTRO\s+ATE|INSCRICOES\s+ATE|ENTRADAS?\s+ATE)\D{0,10}(\d{1,2})\s?[H:]\s?(\d{2})?/);
            if (ml && +ml[1] < 24) guardar('late', [+ml[1], +(ml[2] || 0)], linhas[i]);
            else if (/LATE\s?-?\s?REG/.test(u) && r.late == null) {
                for (var q2 = 1; q2 <= 2 && i + q2 < U.length; q2++) {
                    var mx = U[i + q2].match(/\b(\d{1,2})\s?H\s?(\d{2})\b/);
                    if (mx && +mx[1] < 24) { guardar('late', [+mx[1], +mx[2]], linhas[i] + ' ' + linhas[i + q2]); break; }
                }
            }
            var md = u.match(/\b([0-3]?\d)\s?\/\s?([01]?\d)\b(?!\s?\/?\s?\d{3})/);
            if (md && +md[1] >= 1 && +md[1] <= 31 && +md[2] >= 1 && +md[2] <= 12) guardar('data', String(md[1]).padStart(2, '0') + '/' + String(md[2]).padStart(2, '0'), linhas[i]);
            var mn = u.match(/(?:LATE\s?-?\s?REG|ENTRADAS?\s+ATE)[^\d]{0,12}NIVEL\s?(\d{1,2})|ATE\s+O\s+(?:FINAL\s+DO\s+)?(\d{1,2})\s?[OoºA°]?\s?NIVEL/);
            if (mn) guardar('lateNivel', +(mn[1] || mn[2]), linhas[i]);
            var mg = u.match(/(\d{1,3}(?:[.,]\d{3})*|\d+)\s?(K|MIL)?\s?(?:GTD|GARANTID)/);
            if (mg) { var g = numBR(mg[1]); if (g != null) guardar('garantido', mg[2] ? g * 1000 : g, linhas[i]); }
        }
        var redondo = function (v) { return Array.isArray(v) && v.length === 2 && v[1] % 15 === 0 ? 1 : 0; };
        Object.keys(votos).forEach(function (k) {
            var melhor = null; Object.keys(votos[k]).forEach(function (c) { var o = votos[k][c]; if (!melhor || o.n > melhor.n || (o.n === melhor.n && redondo(o.val) > redondo(melhor.val))) melhor = o; });
            r[k] = melhor.val; r.trechos[k] = melhor.trecho;
        });
        // Linhas de compra: cada campo (valor, extra, fichas, nome) é votado separadamente entre as leituras
        Object.keys(compras).forEach(function (k) {
            var lst = compras[k], fin = {};
            ['valor', 'extra', 'fichas', 'nome'].forEach(function (f) {
                var cont = {}, ordem = [];
                lst.forEach(function (c) { var v = c.val[f]; if (v == null) return; var key = String(v); if (!cont[key]) { cont[key] = { n: 0, v: v }; ordem.push(key); } cont[key].n++; });
                var best = null; ordem.forEach(function (key) { if (!best || cont[key].n > best.n) best = cont[key]; });
                fin[f] = best ? best.v : null;
            });
            if (fin.nome && /^Bombom ou/.test(fin.nome) && fin.valor) fin.nome = 'Bombom ou ' + brl(fin.valor);
            var trecho = (lst.find(function (c) { return c.val.valor === fin.valor && c.val.fichas === fin.fichas; }) || lst[0]).trecho;
            r[k] = fin; r.trechos[k] = trecho;
        });
        // Nome: linhas "só de letras" a partir de TORNEIO/EVENT/etc.; escolhe o melhor entre as leituras
        var NOME_RX = /TORNEIO|EVENT|STACK|TURBO|BOUNTY|GUERRA|FREEROLL|ROLLER|SUPER|MAIN|DEEP|ENCERRAMENTO|ABERTURA|CHAMPIONSHIP|SERIES|FESTIVAL|ESPECIAL|MYSTERY|KNOCKOUT/;
        var melhorNome = null;
        for (var n = 0; n < U.length; n++) {
            if (!NOME_RX.test(U[n])) continue;
            var partes = [];
            for (var q = n; q <= Math.min(U.length - 1, n + 2); q++) {
                var lim = U[q].replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
                var letras = lim.replace(/[^A-Z]/g, '').length;
                if (letras < 4 || letras / Math.max(1, lim.length) < 0.7 || /R\$|\bRS\b|FICHAS|\d{2}[H:]\d{2}|\d{1,2}\s?\/\s?\d{1,2}|FEIRA|SABADO|DOMINGO|INICIO|BUY|REENTR/.test(U[q])) { if (q > n) break; else continue; }
                partes.push(lim);
            }
            var nome = partes.join(' ').split(' ').filter(function (w) { return w.length >= 2 || /^\d+K?$/.test(w); }).map(corrigirPalavra).join(' ').trim();
            if (nome.length >= 6) {
                var ws = nome.split(' '), conhecidas = ws.filter(function (w) { return VOCAB.indexOf(w) >= 0; }).length;
                var nota = conhecidas * 2 - (ws.length - conhecidas);
                if (!melhorNome || nota > melhorNome.nota) melhorNome = { nota: nota, nome: nome, trecho: partes.join(' / ') };
            }
        }
        if (melhorNome) { r.nome = melhorNome.nome.replace(/\b([A-Z])([A-Z]*)\b/g, function (_, a, b) { return a + b.toLowerCase(); }).replace(/\b(Do|Da|De|Dos|Das|E)\b/g, function (w) { return w.toLowerCase(); }); r.trechos.nome = melhorNome.trecho; }
        return r;
    }

    // Corrige palavras de nome de torneio mal lidas ("NGERRAMENT" → "ENCERRAMENTO") por semelhança
    var VOCAB = ('TORNEIO ENCERRAMENTO ABERTURA SEGUNDA TERCA QUARTA QUINTA SEXTA SABADO DOMINGO GUERRA ARENA MAIN EVENT DEEP STACK TURBO HYPER ' +
        'BOUNTY MYSTERY HIGH ROLLER SUPER FREEROLL GARANTIDO GARANTIDOS ESPECIAL NATAL ANIVERSARIO CAMPEONATO ETAPA FINAL RANKING SERIES CHAMPIONSHIP ' +
        'KNOCKOUT PROGRESSIVO SATELITE TRIPLO DUPLO SPARTAN CLUBE CLUB POKER NOITE SEMANAL MENSAL ANUAL ANO DO DA DE DOS DAS').split(' ');
    function lev(a, b) {
        var m = a.length, n = b.length, d = [], i, j;
        for (i = 0; i <= m; i++) d[i] = [i];
        for (j = 1; j <= n; j++) d[0][j] = j;
        for (i = 1; i <= m; i++) for (j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return d[m][n];
    }
    function corrigirPalavra(w) {
        if (w.length < 5 || VOCAB.indexOf(w) >= 0) return w;
        var melhor = w, nota = 0;
        VOCAB.forEach(function (v) { if (v.length < 5) return; var s = 1 - lev(w, v) / Math.max(w.length, v.length); if (s > nota) { nota = s; melhor = v; } });
        return nota >= 0.7 ? melhor : w;
    }

    // Nível em que cai o late reg (sem contar intervalos — por isso vai como "confira")
    function nivelDoLate(info, tempo) {
        if (info.lateNivel) return info.lateNivel;
        if (!info.inicio || !info.late || !tempo) return null;
        var a = info.inicio[0] * 60 + info.inicio[1], b = info.late[0] * 60 + info.late[1];
        if (b <= a) b += 24 * 60;
        var n = Math.floor((b - a) / tempo);
        return n >= 1 && n <= 40 ? n : null;
    }

    // Torneio base sugerido: o mais recente com mesmo buy-in e stack; senão mesmo buy-in; senão o mais recente
    function ordenarRecentes(lst) {
        var ts = function (t) { var v = t.criadoEm || t.iniciadoEm || t.criado_em || 0; return typeof v === 'number' ? v : (Date.parse(v) || 0); };
        return lst.slice().sort(function (a, b) { return ts(b) - ts(a); });
    }
    function sugerirBase(info) {
        var lst = ordenarRecentes(listaTorneios());
        var bi = info.buyin && info.buyin.valor, st = info.buyin && info.buyin.fichas;
        return lst.find(function (t) { return bi && st && +t.buyin === bi && +t.stack === st; }) ||
               lst.find(function (t) { return bi && +t.buyin === bi; }) || lst[0] || null;
    }

    // ===================== 3. PROPOSTA DE CAMPOS =====================
    // Cada item: { chave, rotulo, valorTxt, origem:'flyer'|'base'|'conf', trecho, aplicar(): [ids alterados] }
    function montarProposta(info, base) {
        var P = [];
        var add = function (o) { P.push(o); };
        if (info.nome) add({ chave: 'nome', rotulo: 'Nome', valorTxt: info.nome, origem: 'conf', trecho: 'lido: “' + info.trechos.nome + '” · confira a grafia', campos: { 't-nome': info.nome } });
        else add({ chave: 'nome', rotulo: 'Nome', valorTxt: '—', origem: 'conf', trecho: 'não consegui ler · digite no formulário', campos: {} });
        if (info.inicio) add({ chave: 'inicio', rotulo: 'Início', valorTxt: String(info.inicio[0]).padStart(2, '0') + 'h' + String(info.inicio[1]).padStart(2, '0'), origem: 'flyer', trecho: info.trechos.inicio + ' · só informativo', campos: {} });
        if (info.garantido) add({ chave: 'gtd', rotulo: 'Garantido', valorTxt: brl(info.garantido), origem: 'flyer', trecho: info.trechos.garantido + ' · confira a premiação', campos: {} });

        var b = info.buyin;
        if (b && b.valor) {
            var c = { 't-buyin': b.valor }; if (b.fichas) c['t-stack'] = b.fichas;
            add({ chave: 'buyin', rotulo: 'Buy-in / stack', valorTxt: brl(b.valor) + (b.fichas ? ' · ' + fichas(b.fichas) : ''), origem: 'flyer', trecho: info.trechos.buyin, campos: c });
            if (b.extra) {
                // "+ R$ 20": taxa adm ou staff adicional? Decide pelo padrão do torneio base.
                var ehStaff = base && !(Number(base.taxaAdm) > 0) && base.staffFixoAtivo && base.staffFixoModo === 'adicional';
                if (ehStaff) add({ chave: 'extra', rotulo: 'Staff fixo (adicional)', valorTxt: brl(b.extra), origem: 'flyer', trecho: '“+ ' + brl(b.extra) + '” · como no torneio base', campos: { 't-staff-fixo-valor': b.extra } });
                else add({ chave: 'extra', rotulo: 'Taxa administrativa', valorTxt: brl(b.extra), origem: base && Number(base.taxaAdm) > 0 ? 'flyer' : 'conf', trecho: '“+ ' + brl(b.extra) + '”' + (base && Number(base.taxaAdm) > 0 ? ' · padrão do clube' : ' · confira se é taxa ou staff'), campos: { 't-taxa-adm': b.extra } });
            }
        } else add({ chave: 'buyin', rotulo: 'Buy-in / stack', valorTxt: '—', origem: 'conf', trecho: 'não consegui ler · confira', campos: {} });

        var re = info.reentrada;
        if (re && re.valor) {
            var rmMax = base && Number(base.reentryMultiploMax) > 1 ? Number(base.reentryMultiploMax) : 0;
            var mesmo = b && b.valor === re.valor && (!re.fichas || !b.fichas || re.fichas === b.fichas);
            add({ chave: 'reentrada', rotulo: 'Reentrada', valorTxt: brl(re.valor) + (re.fichas ? ' · ' + fichas(re.fichas) : '') + (rmMax ? ' · até ' + rmMax + 'x' : ''), origem: (mesmo || rmMax) ? 'flyer' : 'conf',
                trecho: info.trechos.reentrada + (mesmo || rmMax ? '' : ' · valor diferente do buy-in: ligue a Reentrada múltipla para usar outro valor'),
                campos: {}, rm: rmMax ? { max: rmMax, valor: re.valor } : null });
        }
        var tempo = info.tempo || (base && Number(base.tempoNivel)) || null;
        if (info.tempo) add({ chave: 'tempo', rotulo: 'Tempo de nível', valorTxt: info.tempo + ' minutos', origem: 'flyer', trecho: info.trechos.tempo, campos: { 't-tempo': info.tempo } });
        var nl = nivelDoLate(info, tempo);
        if (nl) add({ chave: 'late', rotulo: 'Entradas até o nível', valorTxt: 'nível ' + nl, origem: 'conf', trecho: (info.trechos.late || info.trechos.lateNivel) + (info.lateNivel ? '' : ' · conta sem intervalos, confira'), campos: { 't-reentry': nl } });
        else add({ chave: 'late', rotulo: 'Entradas até o nível', valorTxt: base && base.reentryAte ? 'nível ' + base.reentryAte : '—', origem: 'conf', trecho: base && base.reentryAte ? 'não li o late reg · ficou o nível do torneio base, confira' : 'não consegui ler · escolha o nível', campos: {} });

        var mapa2 = [
            ['buyin_duplo', 'Buy-in duplo', 't-buyin-duplo-valor', 't-buyin-duplo-fichas'],
            ['rebuy', 'Rebuy simples', 't-rebuy-simples', 't-rebuy-simples-fichas'],
            ['rebuy_duplo', 'Rebuy duplo', 't-rebuy-duplo', 't-rebuy-duplo-fichas'],
            ['addon', 'Add-on', 't-addon-valor', 't-addon'],
            ['jackpot', 'Jackpot', 't-jackpot-valor', 't-jackpot-fichas']
        ];
        mapa2.forEach(function (m) {
            var o = info[m[0]]; if (!o || (!o.valor && !o.fichas)) return;
            var cc = {}; if (o.valor) cc[m[2]] = o.valor; if (o.fichas) cc[m[3]] = o.fichas;
            add({ chave: m[0], rotulo: m[1], valorTxt: (o.valor ? brl(o.valor) : '') + (o.fichas ? ' · ' + fichas(o.fichas) : ''), origem: 'flyer', trecho: info.trechos[m[0]], campos: cc });
        });
        var pa = info.passaporte;
        if (pa && (pa.valor || pa.fichas)) {
            var cp = { 't-passaporte-nome': pa.nome };
            if (pa.valor) cp['t-passaporte-valor'] = pa.valor;
            if (pa.fichas) { cp['t-passaporte-fichas-buyin'] = pa.fichas; cp['t-passaporte-fichas-buyin-duplo'] = pa.fichas; cp['t-passaporte-fichas-reentry'] = pa.fichas; }
            add({ chave: 'passaporte', rotulo: 'Passaporte', valorTxt: '“' + pa.nome + '”' + (pa.valor ? ' · ' + brl(pa.valor) : '') + (pa.fichas ? ' · ' + fichas(pa.fichas) : ''), origem: 'flyer', trecho: info.trechos.passaporte + (/BOMBO/i.test(pa.nome) ? ' · quem trouxer bombom: anote para o fechamento' : ''), campos: cp, passaporte: true });
        }
        if (info.data) add({ chave: 'data', rotulo: 'Data', valorTxt: info.data, origem: 'flyer', trecho: info.trechos.data + ' · só informativo (o torneio não guarda data)', campos: {} });
        if (base) extrasDoBase(info, base).forEach(add);
        if (base) add({ chave: 'base', rotulo: 'Blinds, rake, staff e premiação', valorTxt: 'iguais a “' + (base.nome || 'torneio base') + '”', origem: 'base', trecho: 'do torneio base', campos: {} });
        else add({ chave: 'base', rotulo: 'Blinds, rake, staff e premiação', valorTxt: 'padrão do formulário', origem: 'conf', trecho: 'sem torneio base · confira', campos: {} });
        return P;
    }

    // Opções ligadas no torneio base que o flyer NÃO menciona. Vêm desmarcadas = serão desligadas no formulário.
    // Marcar = manter como no torneio base. (Só mexe nos campos do formulário.)
    function extrasDoBase(info, b) {
        var L = [], tem = function (k) { return !!info[k]; };
        var x = function (chave, rotulo, valorTxt, desligar, manterPadrao) {
            L.push({ chave: chave, rotulo: rotulo, valorTxt: valorTxt, origem: 'extra', trecho: 'não está no flyer · marque para manter como no torneio base', campos: {}, desligar: desligar, manterPadrao: !!manterPadrao });
        };
        if (b.buyinPromoAtivo) x('x_promo', 'Buy-in promocional', brl(+b.buyinPromoValor || 0) + ' · ' + fichas(+b.buyinPromoFichas || 0) + ' até o nível ' + (b.buyinPromoAteNivel || '?'), { cb: ['t-buyin-promo-ativo'] });
        if (b.bonusRegistroAtivo) x('x_bonus', 'Bônus de registro', fichas(+b.bonusRegistroFichas || 0) + ' até o nível ' + (b.bonusRegistroAteNivel || '?'), { cb: ['t-bonus-registro-ativo'] });
        if ((+b.buyinDuploValor || 0) > 0 && !tem('buyin_duplo')) x('x_bdup', 'Buy-in duplo', brl(+b.buyinDuploValor) + ' · ' + fichas(+b.buyinDuploFichas || 0), { zero: ['t-buyin-duplo-valor', 't-buyin-duplo-fichas'] });
        if ((+b.rebuyValor || +b.rebuySimples || 0) > 0 && !tem('rebuy')) x('x_rb', 'Rebuy simples', brl(+b.rebuyValor || +b.rebuySimples) + ' · ' + fichas(+b.rebuyFichas || +b.rebuySimplesFichas || 0), { zero: ['t-rebuy-simples', 't-rebuy-simples-fichas'] });
        if ((+b.rebuyDuploValor || +b.rebuyDuplo || 0) > 0 && !tem('rebuy_duplo')) x('x_rbd', 'Rebuy duplo', brl(+b.rebuyDuploValor || +b.rebuyDuplo) + ' · ' + fichas(+b.rebuyDuploFichas || 0), { zero: ['t-rebuy-duplo', 't-rebuy-duplo-fichas'] });
        if (((+b.addonValor || 0) > 0 || (+b.addonFichas || 0) > 0) && !tem('addon')) x('x_add', 'Add-on', brl(+b.addonValor || 0) + ' · ' + fichas(+b.addonFichas || 0), { zero: ['t-addon-valor', 't-addon'] });
        if ((+b.jackpotValor || 0) > 0 && !tem('jackpot')) x('x_jack', 'Jackpot', brl(+b.jackpotValor) + ' · ' + fichas(+b.jackpotFichas || 0), { zero: ['t-jackpot-valor', 't-jackpot-fichas'] });
        if (b.passaporteAtivo && !tem('passaporte')) x('x_pass', 'Passaporte', (b.passaporteNome ? '“' + b.passaporteNome + '” · ' : '') + brl(+b.passaporteValor || 0), { cb: ['t-passaporte-ativo'] });
        if (b.last_chance_ativo) x('x_lc', 'Last chance', brl(+b.last_chance_valor || 0) + ' · ' + fichas(+b.last_chance_fichas || 0), { cb: ['t-last-chance-ativo'] });
        if (Number(b.reentryMultiploMax) > 1) x('x_rm', 'Reentrada múltipla', 'até ' + b.reentryMultiploMax + 'x', { rm: true }, true);
        return L;
    }
    function desligarExtra(d) {
        (d.cb || []).forEach(function (id) {
            var el = document.getElementById(id); if (!el || !el.checked) return;
            el.checked = false; try { el.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {}
            if (id === 't-passaporte-ativo') try { window.atualizarPassaporteUI && window.atualizarPassaporteUI(); } catch (_) {}
            if (id === 't-last-chance-ativo') try { window._toggleLastChanceForm && window._toggleLastChanceForm(false); } catch (_) {}
            marcar(el, COR.conf);
        });
        (d.zero || []).forEach(function (id) { setCampo(id, 0, COR.conf); });
        if (d.rm && typeof window._rmAplicarForm === 'function') try { window._rmAplicarForm(0, null); } catch (_) {}
    }

    // ===================== 4. PREENCHER O FORMULÁRIO =====================
    function marcar(el, cor) {
        if (!el) return;
        el.style.outline = '2px solid ' + cor; el.style.outlineOffset = '1px';
        el.setAttribute('data-flyer-marca', '1');
        var limpar = function () { el.style.outline = ''; el.style.outlineOffset = ''; el.removeAttribute('data-flyer-marca'); el.removeEventListener('input', limpar); };
        el.addEventListener('input', limpar);
        var sec = el.closest && el.closest('.t2-coll'); if (sec) sec.classList.add('expanded');
    }
    function setCampo(id, valor, cor) {
        var el = document.getElementById(id); if (!el || el.disabled) return false;
        el.value = valor;
        try { el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {}
        marcar(el, cor);
        return true;
    }
    function aplicarProposta(P) {
        var n = 0;
        P.forEach(function (it) {
            if (it.origem === 'extra') { if (it.aplicar === false || (it.aplicar == null && !it.manterPadrao)) desligarExtra(it.desligar); return; }
            if (it.aplicar === false) return;
            var cor = COR[it.origem] || COR.flyer;
            if (it.passaporte) {
                var cb = document.getElementById('t-passaporte-ativo');
                if (cb && !cb.checked) { cb.checked = true; try { cb.dispatchEvent(new Event('change', { bubbles: true })); } catch (_) {} try { window.atualizarPassaporteUI && window.atualizarPassaporteUI(); } catch (_) {} }
                marcar(cb, cor);
            }
            if (it.rm && typeof window._rmAplicarForm === 'function') { try { window._rmAplicarForm(it.rm.max, it.rm.valor); marcar(document.getElementById('t-rm-valor'), cor); n++; } catch (_) {} }
            Object.keys(it.campos || {}).forEach(function (id) { if (setCampo(id, it.campos[id], cor)) n++; });
            if (it.origem === 'conf' && it.chave === 'nome') marcar(document.getElementById('t-nome'), COR.conf);
            if (it.origem === 'conf' && it.chave === 'late' && !Object.keys(it.campos).length) marcar(document.getElementById('t-reentry'), COR.conf);
        });
        try { window.t2RecalcularTodosStatus && window.t2RecalcularTodosStatus(); } catch (_) {}
        try { window.atualizarBuyinFreeUI && window.atualizarBuyinFreeUI(); } catch (_) {}
        return n;
    }
    function limparMarcas() { document.querySelectorAll('[data-flyer-marca]').forEach(function (el) { el.style.outline = ''; el.style.outlineOffset = ''; el.removeAttribute('data-flyer-marca'); }); }

    function preencherNoFormulario(P, base, modo) {
        var aplicar = function () {
            var n = aplicarProposta(P);
            toast('🖼️ ' + n + ' campo' + (n !== 1 ? 's' : '') + ' preenchido' + (n !== 1 ? 's' : '') + ' pelo flyer — confira as bordas coloridas e clique em Criar torneio');
            try { window.logAudit && window.logAudit('BETA_FLYER_IA', 'Preencheu o Novo torneio pelo flyer', { acao: 'preencheu', campos: P.filter(function (x) { return x.origem === 'flyer'; }).map(function (x) { return x.chave; }), base: base ? base.nome : null }); } catch (_) {}
        };
        limparMarcas();
        if (base && typeof window._selecionarRepetir === 'function' && typeof window._executarCloneTorneio === 'function') {
            window._selecionarRepetir(base.id);
            window._executarCloneTorneio();            // abre o Novo torneio com a cópia do torneio base (mesmo caminho do Repetir)
            setTimeout(aplicar, 650);                  // depois que o Repetir terminou de aplicar (ele usa 150ms)
        } else {
            if (modo !== 'form') { if (typeof window.abrirNovoTorneioV2 === 'function') window.abrirNovoTorneioV2(); else if (typeof window.openModal === 'function') window.openModal('modal-novo-torneio'); }
            setTimeout(aplicar, modo === 'form' ? 50 : 500);
        }
    }

    // ===================== 5. JANELA (upload → leitura → conferência) =====================
    var EST = null;
    function css() {
        if (document.getElementById('sft-css')) return;
        var s = document.createElement('style'); s.id = 'sft-css';
        s.textContent =
            '#sft-ov{position:fixed;inset:0;z-index:99998;background:rgba(0,0,0,.78);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:1rem}' +
            '#sft-box{background:#0f0f12;border:1px solid #2a2a30;border-radius:.9rem;width:min(1040px,100%);max-height:92vh;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 30px 80px rgba(0,0,0,.6);color:#e4e4e7;font-family:inherit}' +
            '#sft-box .hd{display:flex;align-items:center;gap:.6rem;padding:1rem 1.2rem;border-bottom:1px solid #1f1f24}' +
            '#sft-box .hd b{font-size:1rem;color:#fff}#sft-box .beta{font-size:.58rem;font-weight:800;letter-spacing:.06em;background:rgba(251,191,36,.15);border:1px solid rgba(251,191,36,.4);color:#fbbf24;border-radius:.25rem;padding:.05rem .3rem}' +
            '#sft-box .x{margin-left:auto;background:none;border:0;color:#71717a;font-size:1.2rem;cursor:pointer}' +
            '#sft-box .bd{padding:1.1rem 1.2rem;overflow:auto}' +
            '#sft-box .drop{border:2px dashed #3f3f46;border-radius:.8rem;padding:2rem 1rem;text-align:center;color:#a1a1aa;font-size:.85rem;cursor:pointer;transition:border-color .2s,background .2s}' +
            '#sft-box .drop:hover,#sft-box .drop.on{border-color:#a78bfa;background:rgba(139,92,246,.06)}' +
            '#sft-box .drop i{font-size:1.8rem;color:#a78bfa;display:block;margin-bottom:.5rem}' +
            '#sft-box .grid{display:grid;grid-template-columns:minmax(0,300px) minmax(0,1fr);gap:1.1rem}' +
            '@media(max-width:760px){#sft-box .grid{grid-template-columns:1fr}}' +
            '#sft-box .prev img{width:100%;border-radius:.6rem;border:1px solid #27272a;display:block}' +
            '#sft-box .bar{height:8px;background:#27272a;border-radius:9px;overflow:hidden;margin:.8rem 0 .4rem}#sft-box .bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#8b5cf6,#f59e0b);transition:width .3s}' +
            '#sft-box .leg{display:flex;flex-wrap:wrap;gap:.9rem;font-size:.72rem;color:#a1a1aa;margin-bottom:.6rem}#sft-box .leg i{display:inline-block;width:.6rem;height:.6rem;border-radius:.15rem;margin-right:.3rem;vertical-align:-1px}' +
            '#sft-box .f{display:grid;grid-template-columns:1.4rem 9.5rem minmax(0,1fr);gap:.5rem;align-items:start;padding:.5rem .6rem;border-radius:.5rem;margin-bottom:.35rem;font-size:.8rem;border:1px solid #1f1f24;background:#141418}' +
            '#sft-box .f .r{color:#a1a1aa}#sft-box .f .v{font-weight:800;color:#fff}#sft-box .f .t{font-size:.7rem;margin-top:.15rem;overflow-wrap:anywhere}' +
            '#sft-box .f.flyer{border-color:rgba(167,139,250,.45);background:rgba(139,92,246,.07)}#sft-box .f.flyer .t{color:#c4b5fd}' +
            '#sft-box .f.base{border-color:rgba(56,189,248,.35);background:rgba(56,189,248,.05)}#sft-box .f.base .t{color:#7dd3fc}' +
            '#sft-box .f.conf{border-color:rgba(245,158,11,.45);background:rgba(245,158,11,.07)}#sft-box .f.conf .t{color:#fbbf24}' +
            '#sft-box .f input{margin-top:.15rem;accent-color:#a78bfa;width:15px;height:15px}' +
            '#sft-box select{background:#18181b;border:1px solid #3f3f46;color:#e4e4e7;border-radius:.45rem;padding:.45rem .55rem;font:inherit;font-size:.8rem;width:100%}' +
            '#sft-box .lbl{font-size:.65rem;color:#71717a;font-weight:700;text-transform:uppercase;letter-spacing:.08em;margin:.9rem 0 .35rem}' +
            '#sft-box .nota{margin-top:.8rem;padding:.65rem .8rem;border-radius:.55rem;background:rgba(34,197,94,.06);border:1px solid rgba(34,197,94,.25);color:#86efac;font-size:.75rem;line-height:1.5}' +
            '#sft-box .ft{display:flex;align-items:center;gap:.6rem;justify-content:flex-end;padding:.85rem 1.2rem;border-top:1px solid #1f1f24;background:#0b0b0e;flex-wrap:wrap}' +
            '#sft-box .ft .res{margin-right:auto;font-size:.72rem;color:#71717a}' +
            '#sft-box .bt{font:inherit;font-size:.8rem;padding:.55rem 1rem;border-radius:.5rem;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;cursor:pointer}' +
            '#sft-box .bt.ok{background:linear-gradient(135deg,#f59e0b,#d97706);color:#111;border:0;font-weight:800}#sft-box .bt:disabled{opacity:.5;cursor:default}' +
            '#sft-box details{margin-top:.8rem;font-size:.72rem;color:#71717a}#sft-box details pre{white-space:pre-wrap;background:#0b0b0e;border:1px solid #1f1f24;border-radius:.4rem;padding:.5rem;max-height:160px;overflow:auto;color:#a1a1aa}';
        document.head.appendChild(s);
    }
    function fechar() { var o = document.getElementById('sft-ov'); if (o) o.remove(); EST = null; }

    function abrir(modo) {
        css(); fechar();
        EST = { modo: modo || 'lista', img: null, url: null, info: null, P: null, base: null };
        var ov = document.createElement('div'); ov.id = 'sft-ov';
        ov.innerHTML = '<div id="sft-box" role="dialog" aria-label="Preencher torneio pelo flyer">' +
            '<div class="hd"><i class="fa-solid fa-wand-magic-sparkles" style="color:#fbbf24"></i><b>Preencher torneio pelo flyer</b><span class="beta">BETA</span><button class="x" data-a="fechar" aria-label="Fechar">✕</button></div>' +
            '<div class="bd" id="sft-bd"></div><div class="ft" id="sft-ft"></div></div>';
        document.body.appendChild(ov);
        ov.addEventListener('click', function (e) {
            var a = e.target.closest && e.target.closest('[data-a]'); if (!a) { if (e.target === ov) fechar(); return; }
            var ac = a.getAttribute('data-a');
            if (ac === 'fechar') fechar();
            else if (ac === 'escolher') document.getElementById('sft-file').click();
            else if (ac === 'outro') telaUpload();
            else if (ac === 'aplicar') confirmar();
        });
        telaUpload();
    }

    function telaUpload() {
        var bd = document.getElementById('sft-bd'), ft = document.getElementById('sft-ft'); if (!bd) return;
        bd.innerHTML = '<div class="drop" data-a="escolher" id="sft-drop"><i class="fa-solid fa-cloud-arrow-up"></i><b style="color:#e4e4e7">Arraste o flyer aqui ou clique para escolher</b><br><span style="font-size:.75rem">JPG, PNG ou WebP · a leitura é feita no próprio computador, sem custo</span></div>' +
            '<input type="file" id="sft-file" accept="image/*" style="display:none">' +
            '<div style="font-size:.72rem;color:#71717a;margin-top:.8rem;line-height:1.5">O sistema lê o texto da arte, sugere um torneio do clube como base (blinds, rake, staff e premiação) e mostra tudo para você conferir. <b style="color:#a1a1aa">Nada é criado sem você clicar em “Criar torneio”.</b></div>';
        ft.innerHTML = '<button class="bt" data-a="fechar">Cancelar</button>';
        var inp = document.getElementById('sft-file'), dr = document.getElementById('sft-drop');
        inp.addEventListener('change', function () { if (inp.files && inp.files[0]) processar(inp.files[0]); });
        ['dragenter', 'dragover'].forEach(function (ev) { dr.addEventListener(ev, function (e) { e.preventDefault(); dr.classList.add('on'); }); });
        ['dragleave', 'drop'].forEach(function (ev) { dr.addEventListener(ev, function (e) { e.preventDefault(); dr.classList.remove('on'); }); });
        dr.addEventListener('drop', function (e) { var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]; if (f) processar(f); });
    }

    async function processar(arquivo) {
        if (!/^image\//.test(arquivo.type)) { toast('⚠️ Envie uma imagem (JPG, PNG ou WebP)'); return; }
        var bd = document.getElementById('sft-bd'), ft = document.getElementById('sft-ft');
        if (EST.url) try { URL.revokeObjectURL(EST.url); } catch (_) {}
        EST.url = URL.createObjectURL(arquivo);
        bd.innerHTML = '<div class="grid"><div class="prev"><img src="' + EST.url + '" alt="Flyer"></div><div><b style="color:#fff">Lendo o flyer…</b><div class="bar"><i id="sft-bar"></i></div><div id="sft-st" style="font-size:.75rem;color:#71717a">Baixando o leitor (só na primeira vez)…</div></div></div>';
        ft.innerHTML = '<button class="bt" data-a="fechar">Cancelar</button>';
        var prog = function (p, t) { var b = document.getElementById('sft-bar'), s = document.getElementById('sft-st'); if (b) b.style.width = Math.min(100, p) + '%'; if (s && t) s.textContent = t; };
        try {
            var img = await new Promise(function (ok, falha) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = falha; im.src = EST.url; });
            prog(6);
            var texto = await lerTexto(img, prog);
            if (!EST) return; // fechou no meio
            prog(100, 'Pronto');
            EST.texto = texto;
            EST.info = interpretar(texto);
            EST.base = sugerirBase(EST.info);
            telaConferencia();
            try { window.logAudit && window.logAudit('BETA_FLYER_IA', 'Leu um flyer (preencher torneio)', { acao: 'leu', achou: Object.keys(EST.info.trechos) }); } catch (_) {}
        } catch (e) {
            console.error('[Flyer]', e);
            bd.innerHTML = '<div style="padding:1rem;color:#fca5a5;font-size:.85rem">Não consegui ler o flyer: ' + esc(e.message || e) + '.<br><span style="color:#a1a1aa">Verifique a internet (o leitor é baixado na primeira vez) e tente de novo.</span></div>';
            ft.innerHTML = '<button class="bt" data-a="fechar">Fechar</button><button class="bt ok" data-a="outro">Tentar outro flyer</button>';
        }
    }

    function telaConferencia() {
        var bd = document.getElementById('sft-bd'), ft = document.getElementById('sft-ft'); if (!bd || !EST) return;
        EST.P = montarProposta(EST.info, EST.base);
        var opts = '<option value="">Nenhum — só o que o flyer diz</option>' + ordenarRecentes(listaTorneios()).slice(0, 15).map(function (t) {
            return '<option value="' + esc(t.id) + '"' + (EST.base && EST.base.id === t.id ? ' selected' : '') + '>' + esc(t.nome || 'Torneio') + ' · ' + brl(Number(t.buyin) || 0) + ' · ' + (Number(t.stack) || 0).toLocaleString('pt-BR') + '</option>';
        }).join('');
        var nF = EST.P.filter(function (x) { return x.origem === 'flyer'; }).length, nC = EST.P.filter(function (x) { return x.origem === 'conf'; }).length;
        var temExtra = EST.P.some(function (x) { return x.origem === 'extra'; });
        bd.innerHTML = '<div class="grid"><div class="prev"><img src="' + EST.url + '" alt="Flyer"><div style="margin-top:.6rem"><button class="bt" data-a="outro" style="width:100%">Usar outro flyer</button></div></div><div>' +
            '<div class="lbl" style="margin-top:0">Torneio base (o que o flyer não diz)</div><select id="sft-base">' + opts + '</select>' +
            '<div class="lbl">O que vou preencher</div>' +
            '<div class="leg"><span><i style="background:' + COR.flyer + '"></i>Lido do flyer</span><span><i style="background:' + COR.base + '"></i>Do torneio base</span><span><i style="background:' + COR.conf + '"></i>Confira</span></div>' +
            EST.P.filter(function (it) { return it.origem !== 'extra'; }).concat(temExtra ? [{ _sep: 1 }] : [], EST.P.filter(function (it) { return it.origem === 'extra'; })).map(function (it) {
                if (it._sep) return '<div class="lbl">Do torneio base, mas não está no flyer</div>';
                var i = EST.P.indexOf(it);
                var temCampo = Object.keys(it.campos || {}).length || it.passaporte || it.rm;
                if (it.origem === 'extra') return '<div class="f base"><input type="checkbox" data-i="' + i + '"' + (it.manterPadrao ? ' checked' : '') + ' title="Marcado = manter como no torneio base"><span class="r">' + esc(it.rotulo) + '</span><div><div class="v">' + esc(it.valorTxt) + '</div><div class="t">' + (it.manterPadrao ? 'não está no flyer · vai manter (desmarque para desligar)' : 'não está no flyer · vai desligar (marque para manter)') + '</div></div></div>';
                return '<div class="f ' + it.origem + '">' + (temCampo ? '<input type="checkbox" data-i="' + i + '" checked title="Preencher este campo">' : '<span></span>') +
                    '<span class="r">' + esc(it.rotulo) + '</span><div><div class="v">' + esc(it.valorTxt) + '</div><div class="t">' + esc(it.trecho || '') + '</div></div></div>';
            }).join('') +
            '<div class="nota">🔒 Nada é salvo aqui. Ao continuar, abre o <b>Novo torneio</b> de sempre já preenchido, com bordas coloridas nos campos que mudaram. Os cálculos de rake, staff, premiação e chipcount são os mesmos de hoje — você confere e clica em <b>Criar torneio</b>.</div>' +
            '<details><summary>Ver o texto que o leitor encontrou</summary><pre>' + esc(EST.texto || '') + '</pre></details>' +
            '</div></div>';
        ft.innerHTML = '<span class="res">' + nF + ' lido' + (nF !== 1 ? 's' : '') + ' do flyer · ' + nC + ' para conferir</span><button class="bt" data-a="fechar">Cancelar</button><button class="bt ok" data-a="aplicar">' + (EST.modo === 'form' && !EST.base ? 'Preencher o formulário' : 'Abrir no Novo torneio') + ' →</button>';
        document.getElementById('sft-base').addEventListener('change', function () {
            var id = this.value; EST.base = id ? listaTorneios().find(function (t) { return String(t.id) === id; }) || null : null;
            telaConferencia();
        });
    }

    function confirmar() {
        if (!EST || !EST.P) return;
        document.querySelectorAll('#sft-box .f input[type="checkbox"]').forEach(function (cb) { var it = EST.P[+cb.getAttribute('data-i')]; if (it) it.aplicar = cb.checked; });
        var P = EST.P, base = EST.base, modo = EST.modo;
        fechar();
        preencherNoFormulario(P, base, modo);
    }

    // ===================== 6. ONDE APARECE =====================
    // (a) Botão na lista de Torneios, ao lado do "Repetir" — só com a opção ligada
    function garantirBotaoLista() {
        var rep = document.querySelector('button[onclick="abrirRepetirTorneio()"]');
        var meu = document.getElementById('btn-flyer-torneio');
        if (!rep) return;
        if (!ativo()) { if (meu) meu.remove(); return; }
        if (meu) return;
        var b = document.createElement('button');
        b.id = 'btn-flyer-torneio'; b.type = 'button'; b.className = 'btn-ghost';
        b.title = 'Ler o flyer e preencher o Novo torneio (beta)';
        b.style.cssText = 'display:flex;align-items:center;gap:.35rem;border-color:rgba(167,139,250,.45);color:#c4b5fd;';
        b.innerHTML = '<i class="fa-solid fa-wand-magic-sparkles" style="font-size:.75rem;"></i> Pelo flyer <span style="font-size:.52rem;font-weight:800;letter-spacing:.06em;background:rgba(251,191,36,.15);border:1px solid rgba(251,191,36,.4);color:#fbbf24;border-radius:.25rem;padding:.02rem .25rem;">BETA</span>';
        b.addEventListener('click', function () { abrir('lista'); });
        rep.parentNode.insertBefore(b, rep.nextSibling);
    }

    // (b) Botão "Preencher pelo flyer" que já existe no Novo torneio: ligado → funciona; desligado → aviso de sempre
    function ligarBotaoModal() {
        if (typeof window._betaFlyerAbrir !== 'function' || window._betaFlyerAbrir._sft) return;
        var original = window._betaFlyerAbrir;
        var novo = function () { if (ativo()) abrir('form'); else original.apply(this, arguments); };
        novo._sft = true;
        window._betaFlyerAbrir = novo;
    }

    // (c) Opção em Configurações › Torneios
    function garantirCfg() {
        var host = document.getElementById('cfg-torneios'); if (!host) return;
        var card = document.getElementById('sft-cfg');
        if (!card) {
            card = document.createElement('div'); card.id = 'sft-cfg';
            card.style.cssText = 'background:#111114;border:1px solid rgba(167,139,250,.3);border-radius:.75rem;padding:1rem;margin-bottom:1.2rem;display:flex;gap:1rem;align-items:center;flex-wrap:wrap;';
            card.innerHTML = '<div style="flex:1;min-width:240px"><div style="font-size:.88rem;font-weight:800;color:#fafafa;display:flex;align-items:center;gap:.45rem"><i class="fa-solid fa-wand-magic-sparkles" style="color:#fbbf24"></i> Preencher torneio pelo flyer <span style="font-size:.55rem;font-weight:800;letter-spacing:.06em;background:rgba(251,191,36,.15);border:1px solid rgba(251,191,36,.4);color:#fbbf24;border-radius:.25rem;padding:.05rem .3rem">BETA</span></div>' +
                '<div style="font-size:.75rem;color:#71717a;margin-top:.25rem;line-height:1.5">Mostra o botão “Pelo flyer” em Torneios e ativa o “Preencher pelo flyer” do Novo torneio. A leitura é feita no próprio computador, sem custo. Só preenche o formulário: nada é criado sem conferência.</div></div>' +
                '<label style="display:flex;align-items:center;gap:.5rem;font-weight:700;cursor:pointer;background:#18181b;border:1px solid #27272a;border-radius:.5rem;padding:.55rem .85rem;white-space:nowrap"><input type="checkbox" id="sft-cfg-cb" style="width:1.05rem;height:1.05rem;accent-color:#a78bfa"> Ativar</label>';
            host.insertBefore(card, host.firstChild.nextSibling || host.firstChild);
            document.getElementById('sft-cfg-cb').addEventListener('change', function () { salvarCfg(this); });
        }
        var cb = document.getElementById('sft-cfg-cb'); if (cb && !cb._salvando) cb.checked = ativo();
    }
    async function salvarCfg(cb) {
        var c = clube(), s = sb(); if (!c || !s) { cb.checked = !cb.checked; return; }
        var quer = cb.checked; cb._salvando = true; cb.disabled = true;
        try {
            var r = await s.from('clubes').select('config').eq('id', c.id).maybeSingle();   // lê o que está no banco pra não apagar outras opções
            if (r.error) throw r.error;
            var cfg = Object.assign({}, (r.data && r.data.config) || c.config || {});
            cfg.flyer_torneio = Object.assign({}, cfg.flyer_torneio || {}, { ativo: quer });
            var u = await s.from('clubes').update({ config: cfg }).eq('id', c.id);
            if (u.error) throw u.error;
            c.config = cfg; if (window.sbClube && window.sbClube !== c) window.sbClube.config = cfg;
            try { window.logAudit && window.logAudit('CONFIG', 'Preencher torneio pelo flyer (beta) ' + (quer ? 'ligado' : 'desligado')); } catch (_) {}
            toast(quer ? '✨ “Preencher pelo flyer” ligado' : '“Preencher pelo flyer” desligado');
            garantirBotaoLista();
        } catch (e) { cb.checked = !quer; toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        cb._salvando = false; cb.disabled = false;
    }

    function tick() { try { ligarBotaoModal(); garantirBotaoLista(); garantirCfg(); } catch (e) { console.warn('[Flyer]', e); } }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
    setInterval(tick, 1500);

    window.StackFlyerTorneio = { abrir: abrir, interpretar: interpretar, montarProposta: montarProposta, _nivelDoLate: nivelDoLate };
})();
