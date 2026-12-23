/* StackOS — Publicidade na TV (desenho dos anúncios + exibição)
   Só aparência: entra POR CIMA da TV. Não lê nem altera cálculo, relógio ou dados do torneio.
   Fica parado enquanto o banco responder { ativo: false } (padrão: tudo desligado).

   Desenho (usado também pela prévia no app):
     PublicidadeTV.htmlColuna(anuncio), .htmlFaixa(anuncio), .htmlCheio(anuncio), .css(), .qrs(elemento)
   TV: inicia sozinho no tv.html.
     - TV pública: busca por RPC (token da TV). TV aberta pelo app: recebe pronto em d.publicidade. */
(function () {
    'use strict';
    if (window.PublicidadeTV) return;

    var ICONES = {
        'Energético': '<path d="M34 6h32l4 10v68l-5 10H35l-5-10V16z" fill="#fff"/><path d="M56 26 38 54h12l-6 24 20-32H52z" fill="#111"/>',
        'Bebida alcoólica': '<path d="M22 34h46v52a6 6 0 0 1-6 6H28a6 6 0 0 1-6-6z" fill="#f7a81b"/><path d="M68 44h10a8 8 0 0 1 8 8v16a8 8 0 0 1-8 8H68" fill="none" stroke="#f7a81b" stroke-width="7"/><path d="M18 34a12 12 0 0 1 12-16 16 16 0 0 1 28-2 12 12 0 0 1 14 18z" fill="#fff"/><path d="M34 46v34M46 46v34M57 46v34" stroke="#fff" stroke-opacity=".5" stroke-width="5"/>',
        'Acessórios de poker': '<circle cx="50" cy="50" r="42" fill="#fff"/><circle cx="50" cy="50" r="42" fill="none" stroke="#c81e2c" stroke-width="13" stroke-dasharray="22 22"/><circle cx="50" cy="50" r="26" fill="#c81e2c"/><path d="M50 33c9 10 15 14 15 21a7 7 0 0 1-12 5l3 9H44l3-9a7 7 0 0 1-12-5c0-7 6-11 15-21z" fill="#fff"/>',
        'Barbearia': '<rect x="34" y="18" width="32" height="64" fill="#fff"/><path d="M34 34 66 18v14L34 48zM34 62l32-16v14L34 76z" fill="#d62839"/><path d="M34 48l32-16v7L34 55zM34 76l32-16v7L34 82z" fill="#1d4ed8"/><rect x="28" y="8" width="44" height="12" rx="5" fill="#d7dbe2"/><rect x="28" y="80" width="44" height="12" rx="5" fill="#d7dbe2"/>',
        'Restaurante': '<circle cx="50" cy="50" r="42" fill="#fff"/><circle cx="50" cy="50" r="28" fill="none" stroke="#bbb" stroke-width="3"/><path d="M36 28v16a6 6 0 0 0 4 6v24M44 28v16a6 6 0 0 1-4 6M40 28v14M62 74V28c-9 5-10 18-8 26h8" fill="none" stroke="#222" stroke-width="5" stroke-linecap="round"/>',
        'Loja': '<path d="M18 40h64v48H18z" fill="#fff"/><path d="M12 40 20 14h60l8 26a10 10 0 0 1-19 4 10 10 0 0 1-19 0 10 10 0 0 1-19 0 10 10 0 0 1-19-4z" fill="#e63950"/><path d="M42 58h18v30H42z" fill="#333"/>',
        'Automotivo': '<path d="M10 56l8-4 12-20h36l14 20 10 4v20H10z" fill="#fff"/><path d="M34 38h13v14H26zM52 38h12l9 14H52z" fill="#334"/><circle cx="29" cy="76" r="11" fill="#222"/><circle cx="29" cy="76" r="5" fill="#ccc"/><circle cx="71" cy="76" r="11" fill="#222"/><circle cx="71" cy="76" r="5" fill="#ccc"/>',
        'Outros': '<path d="m50 8 12 28 30 3-23 20 7 30-26-16-26 16 7-30L8 39l30-3z" fill="#fff"/>'
    };
    var CATEGORIAS = ['Energético', 'Bebida alcoólica', 'Acessórios de poker', 'Barbearia', 'Restaurante', 'Loja', 'Automotivo', 'Outros'];

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function corOk(c) { return /^#[0-9a-f]{6}$/i.test(String(c || '')) ? c : '#1d4ed8'; }
    function tinta(c) { var n = parseInt(corOk(c).slice(1), 16); return ((n >> 16) * 0.299 + (n >> 8 & 255) * 0.587 + (n & 255) * 0.114) > 150 ? '#101012' : '#ffffff'; }
    function urlOk(u) { u = String(u || '').trim(); return /^(https?:\/\/|blob:|data:image\/)/i.test(u) ? u : ''; }
    function linkOk(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
    function icone(a) { return '<svg class="pb-ic" viewBox="0 0 100 100">' + (ICONES[a.categoria] || ICONES.Outros) + '</svg>'; }
    function qr(a) { var l = linkOk(a.link); return l ? '<div class="pb-qr"><img data-pbqr="' + esc(l) + '" alt=""></div>' : ''; }
    function aviso(a) { return a.categoria === 'Bebida alcoólica' ? 'Proibido para menores de 18 anos. Beba com moderação.' : ''; }
    function fundo(a) { return 'background-color:' + corOk(a.cor) + ';color:' + tinta(a.cor); }

    function htmlColuna(a) {
        var img = urlOk(a.imagem_url), q = qr(a);
        return '<div class="pb-pos" style="top:0;height:' + (q ? '62%' : '100%') + '"><div class="pb-cen">' +
            (img ? '<img class="pb-arte" src="' + esc(img) + '" alt="">' : icone(a) + '<div class="pb-m">' + esc(a.nome) + '</div>') + '</div></div>' +
            (q ? '<div class="pb-pos" style="bottom:0;height:38%"><div class="pb-cen">' + q + '<div class="pb-o">Aponte a câmera</div></div></div>' : '');
    }
    function htmlFaixa(a) {
        return '<table class="pb-tf"><tr><td class="pb-f"><span>' + esc(a.frase || a.nome) + '</span></td><td class="pb-of">' + (aviso(a) || 'Oferecimento<br>' + esc(a.nome)) + '</td></tr></table>';
    }
    function htmlCheio(a) {
        var img = urlOk(a.imagem_url), q = qr(a), av = aviso(a);
        if (img) return '<img class="pb-inteira" src="' + esc(img) + '" alt="">' + (q ? '<div class="pb-canto">' + q + '</div>' : '') + (av ? '<div class="pb-av">' + av + '</div>' : '');
        return '<table class="pb-tc"><tr><td><div class="pb-mg">' + esc(a.nome) + '</div><div class="pb-fg">' + esc(a.frase || '') + '</div></td><td class="pb-tdic">' + icone(a) + '</td></tr>' +
            (q || av ? '<tr><td colspan="2"><div class="pb-rod">' + q + '<span>' + (q ? 'Aponte a câmera e aproveite' : '') + (av ? (q ? '<br>' : '') + av : '') + '</span></div></td></tr>' : '') + '</table>';
    }

    // Medidas em "em": o tamanho base (1em = 1% da largura da tela) é definido no elemento .pb
    var CSS = '' +
        '.pb,.pb *{box-sizing:border-box}.pb{font-family:Anton,Impact,"Arial Narrow",sans-serif;line-height:1.1;font-weight:400;text-transform:none;letter-spacing:0}' +
        '.pb img{border:0}.pb table{width:100%;height:100%;border-collapse:collapse}.pb td{padding:0;vertical-align:middle}' +
        '.pb-pos{position:absolute;left:0;width:100%;display:table;table-layout:fixed}.pb-cen{display:table-cell;vertical-align:middle;text-align:center;padding:1.4em}' +
        '.pb-ic{width:11em;height:11em;display:inline-block;-webkit-animation:pbBoia 2.6s ease-in-out infinite;animation:pbBoia 2.6s ease-in-out infinite}' +
        '.pb-m{font-size:3.9em;line-height:1.04;margin-top:.35em;word-wrap:break-word;overflow-wrap:break-word}.pb-arte{max-width:100%;max-height:30em}' +
        '.pb-qr{display:inline-block;background:#fff;padding:.5em;border-radius:.5em;width:12em;height:12em;vertical-align:middle}.pb-qr img{display:block;width:100%;height:100%}' +
        '.pb-o{font:600 1.45em/1.3 Inter,Arial,sans-serif;margin-top:.6em;opacity:.9}' +
        '.pb-tf{table-layout:fixed}.pb-f{font-size:4.1em;line-height:1.1;padding-left:.7em!important}.pb-of{width:15em;padding-right:2em!important;padding-left:1em!important;text-align:right;font:600 1.4em/1.3 Inter,Arial,sans-serif;opacity:.9}' +
        '.pb-tc>tbody>tr>td{padding:1.5em 4.5em}.pb-mg{font-size:7.6em;line-height:1.02;word-wrap:break-word;overflow-wrap:break-word}.pb-fg{font:700 2.7em/1.25 Inter,Arial,sans-serif;margin-top:.6em}' +
        '.pb-tdic{width:26em;text-align:center}.pb-tdic .pb-ic{width:18em;height:18em}.pb-rod span{display:inline-block;vertical-align:middle;margin-left:1.4em;max-width:24em;font:600 1.6em/1.35 Inter,Arial,sans-serif}.pb-rod .pb-qr{width:15em;height:15em}' +
        '.pb-inteira{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:contain}.pb-canto{position:absolute;right:2em;bottom:2em}.pb-av{position:absolute;left:0;right:0;bottom:0;padding:.5em 1em;background:rgba(0,0,0,.6);color:#fff;font:600 1.4em/1.3 Inter,Arial,sans-serif;text-align:center}' +
        '.pb-canto+.pb-av{right:17em}' +
        '@-webkit-keyframes pbBoia{50%{-webkit-transform:translateY(-.5em) rotate(-3deg)}}@keyframes pbBoia{50%{transform:translateY(-.5em) rotate(-3deg)}}' +
        // TV
        '#pub-l{position:fixed;left:0;top:0;width:100%;height:100%;z-index:2147480000;pointer-events:none;overflow:hidden;visibility:hidden}' +
        '#pub-col,#pub-fx{position:absolute;overflow:hidden;-webkit-transition:-webkit-transform .9s cubic-bezier(.6,0,.2,1);transition:transform .9s cubic-bezier(.6,0,.2,1)}' +
        '#pub-col{left:0;top:0;width:24.05%;height:100%;-webkit-transform:translateX(-101%);transform:translateX(-101%)}' +
        '#pub-fx{left:24%;right:0;bottom:0;height:24.05%;-webkit-transform:translateY(101%);transform:translateY(101%)}' +
        'html.pub-prep #pub-l{visibility:visible}html.pub-on #pub-col,html.pub-on #pub-fx{-webkit-transform:none;transform:none}' +
        'html.pub-prep{background:#000!important}html.pub-prep>body{-webkit-transform-origin:100% 0;transform-origin:100% 0;-webkit-transition:-webkit-transform .9s cubic-bezier(.6,0,.2,1)!important;transition:transform .9s cubic-bezier(.6,0,.2,1)!important;-webkit-transform:scale(1);transform:scale(1)}' +
        'html.pub-prep.pub-on>body{-webkit-transform:scale(.76);transform:scale(.76)}' +
        '#pub-i{position:fixed;right:0;top:0;left:0;bottom:0;z-index:2147480000;pointer-events:none;opacity:0;visibility:hidden;-webkit-transition:opacity .6s,visibility .6s;transition:opacity .6s,visibility .6s;overflow:hidden}' +
        '#pub-i.on{opacity:1;visibility:visible}#pub-i-col{position:absolute;left:0;top:0;width:100%;height:100%}#pub-i-col{z-index:1}#pub-i-ad{position:absolute;top:0;right:0;bottom:0;overflow:hidden;z-index:5}';

    function css() {
        if (document.getElementById('pub-css')) return;
        var s = document.createElement('style'); s.id = 'pub-css'; s.appendChild(document.createTextNode(CSS)); document.head.appendChild(s);
        var l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Anton&family=Inter:wght@600;700&display=swap'; document.head.appendChild(l);
    }
    var esperandoQR = null;
    function libQR() {
        if (window.QRCode && window.QRCode.toDataURL) return Promise.resolve(true);
        if (!esperandoQR) esperandoQR = new Promise(function (res) {
            var s = document.createElement('script'); s.src = '/qrcode-lib.js?v=1';
            s.onload = function () { res(!!(window.QRCode && window.QRCode.toDataURL)); }; s.onerror = function () { esperandoQR = null; res(false); };
            document.head.appendChild(s);
        });
        return esperandoQR;
    }
    var qrPronto = {};
    function qrs(raiz) {
        var l = raiz.querySelectorAll('img[data-pbqr]');
        if (!l.length) return;
        libQR().then(function (ok) {
            if (!ok) return;
            for (var i = 0; i < l.length; i++) (function (im) {
                var u = im.getAttribute('data-pbqr');
                if (qrPronto[u]) { im.src = qrPronto[u]; return; }
                try { window.QRCode.toDataURL(u, { margin: 0, width: 420, errorCorrectionLevel: 'M' }, function (e, url) { if (!e && url) { qrPronto[u] = url; im.src = url; } }); } catch (_) {}
            })(l[i]);
        });
    }
    // Frase da faixa em UMA linha: diminui a letra até caber. Só quebra se for longa demais até no tamanho mínimo.
    function ajustar(raiz) {
        var td = raiz.querySelector('.pb-f'), sp = td && td.firstChild; if (!sp || !sp.style) return;
        var f = 4.1; sp.style.whiteSpace = 'nowrap'; td.style.fontSize = f + 'em';
        while (f > 2.7 && sp.offsetWidth > td.clientWidth - parseFloat(getComputedStyle(td).paddingLeft)) { f = Math.round((f - 0.1) * 10) / 10; td.style.fontSize = f + 'em'; }
        if (sp.offsetWidth > td.clientWidth - parseFloat(getComputedStyle(td).paddingLeft)) sp.style.whiteSpace = 'normal';
    }
    function ajustarSempre(raiz) {   // de novo quando a fonte terminar de carregar
        try { ajustar(raiz); } catch (_) {}
        try { document.fonts && document.fonts.ready.then(function () { try { ajustar(raiz); } catch (_) {} }); } catch (_) {}
        setTimeout(function () { try { ajustar(raiz); } catch (_) {} }, 400);
    }
    // Reveza: um da StackOS, um do clube, um da StackOS… (se só um lado tem anúncio, usa sozinho)
    function revezar(lista) {
        var s = lista.filter(function (a) { return a.origem === 'stackos'; }), c = lista.filter(function (a) { return a.origem !== 'stackos'; });
        if (!s.length || !c.length) return lista;
        var r = []; for (var i = 0; i < Math.max(s.length, c.length); i++) { r.push(s[i % s.length]); r.push(c[i % c.length]); }
        return r;
    }

    window.PublicidadeTV = { htmlColuna: htmlColuna, htmlFaixa: htmlFaixa, htmlCheio: htmlCheio, fundo: fundo, icone: icone, css: css, qrs: qrs, ajustar: ajustarSempre, revezar: revezar, CATEGORIAS: CATEGORIAS, esc: esc };

    // ==================== EXIBIÇÃO (só no tv.html) ====================
    var pausaTela = document.getElementById('break-screen');
    if (!pausaTela || !document.getElementById('break-timer')) return;

    var cfg = null, dado = null, dadoEm = 0, mostrando = null, fimEm = 0, ultimoSlot = null, lendo = false;
    var pausaDesde = 0, pausaProx = 0, pausaIdx = 0, colPausa = null;
    var ESPERA_1 = 8, ENTRE = 40, SEG_PAUSA = 20;   // intervalo: 1º anúncio após 8 s; depois 20 s de anúncio a cada 40 s
    var MESA_FINAL = 9;

    try { var g = sessionStorage.getItem('pub_slot'); if (g != null) ultimoSlot = Number(g); } catch (_) {}

    function aplicar(c) {
        c = (c && c.ativo && c.anuncios && c.anuncios.length) ? c : null;
        if (!c && mostrando) esconder(true);
        cfg = c;
        if (c) { css(); for (var i = 0; i < c.anuncios.length; i++) { var u = urlOk(c.anuncios[i].imagem_url); if (u) { var im = new Image(); im.src = u; } } }
    }
    function buscar() {   // TV pública
        if (!window._ehTvPublica || !window.sb || !window.pubState || !window.pubState.clubeId || !window.pubState.token || lendo) return;
        lendo = true;
        window.sb.rpc('tv_publicidade', { p_clube_id: window.pubState.clubeId, p_token: window.pubState.token }).then(function (r) {
            lendo = false; if (r && !r.error) aplicar(r.data);   // falha de internet: mantém o que tinha
        }, function () { lendo = false; });
    }
    setTimeout(buscar, 6000); setInterval(buscar, 300000);

    function contar(a, espaco) {
        try {
            if (window._ehTvPublica) window.sb.rpc('tv_publicidade_exibiu', { p_clube_id: window.pubState.clubeId, p_token: window.pubState.token, p_anuncio: a.id, p_espaco: espaco });
            else if (window.opener && !window.opener.closed && window.opener.StackPublicidade) window.opener.StackPublicidade.exibiu(a.id, espaco);
        } catch (_) {}
    }
    window.addEventListener('message', function (e) {
        var d = e.data; if (!d || !d.timer || typeof d !== 'object') return;
        dado = d; dadoEm = Date.now();
        if (!window._ehTvPublica && d.publicidade !== undefined) {
            var j = JSON.stringify(d.publicidade); if (j !== aplicar.j) { aplicar.j = j; aplicar(d.publicidade); }
        }
    });

    function el(id, pai) { var e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; pai.appendChild(e); } return e; }
    function unidade() { return Math.min(window.innerWidth / 100, window.innerHeight / 56.25) + 'px'; }
    function restante() {   // lê o relógio que já está na tela
        var t = String((document.getElementById('break-timer') || {}).textContent || ''), p = t.split(':');
        if (!window._ehTvPublica && dado) p = String(dado.timer).split(':');
        if (p.length < 2) return -1; var s = 0; for (var i = 0; i < p.length; i++) { var n = parseInt(p[i], 10); if (isNaN(n)) return -1; s = s * 60 + n; } return s;
    }
    function lista(esp) { return revezar(cfg.anuncios.filter(function (a) { return a[esp]; })); }

    function mostrarMoldura(a) {
        var h = document.documentElement, l = el('pub-l', h), c = el('pub-col', l), f = el('pub-fx', l);
        l.className = 'pb'; l.style.fontSize = unidade();
        c.style.cssText = f.style.cssText = fundo(a); c.innerHTML = htmlColuna(a); f.innerHTML = htmlFaixa(a); qrs(c); ajustarSempre(f);
        h.classList.add('pub-prep'); void h.offsetWidth;
        setTimeout(function () { h.classList.add('pub-on'); }, 60);
        mostrando = 'moldura'; fimEm = Date.now() + (cfg.segundos || 15) * 1000 + 900; contar(a, 'moldura');
    }
    function mostrarPausa(a) {
        var h = document.documentElement, i = el('pub-i', h), col = el('pub-i-col', i), ad = el('pub-i-ad', i);
        i.className = 'pb'; i.style.fontSize = unidade();
        var vit = pausaTela.classList.contains('bs-vitrine-on') && pausaTela.querySelector('.vt-esq'), larg;
        if (vit) {   // Vitrine ligada: a coluna do relógio dela continua à mostra
            larg = vit.getBoundingClientRect().right; col.style.display = 'none';
            if (colPausa) { colPausa.destruir(); colPausa = null; }
        } else if (window.StackVitrineTV) {
            col.style.display = 'block'; ad.style.left = '0';
            if (!colPausa) { colPausa = window.StackVitrineTV.montar(col); colPausa.config({ fonte: 'anton', cores: { coluna: '#1c1c1c', destaque: '#e8c766', texto: '#ffffff', fundo: '#050505' }, slides: [] }); }
            pintarPausa();
            var e2 = col.querySelector('.vt-esq'); larg = e2 ? e2.getBoundingClientRect().right : window.innerWidth * 0.315;
        } else return;
        i.style.left = vit ? larg + 'px' : '0'; ad.style.cssText = fundo(a) + ';left:' + (vit ? 0 : larg) + 'px'; ad.innerHTML = htmlCheio(a); qrs(ad);
        void i.offsetWidth; i.classList.add('on');
        mostrando = 'intervalo'; fimEm = Date.now() + SEG_PAUSA * 1000; contar(a, 'intervalo');
    }
    function pintarPausa() {
        if (!colPausa) return;
        var d = dado || {}, m = /^(.*?)\s*\(ante\s*(.+)\)\s*$/i.exec(String(d.nextBlinds || ''));
        colPausa.dados({ timer: (document.getElementById('break-timer') || {}).textContent, prox: m ? m[1] : String(d.nextBlinds || ''), proxAnte: m ? m[2] : '',
            jogadores: (d.players != null && d.totalEntries != null) ? d.players + ' DE ' + d.totalEntries : '', chipcount: d.chipCount || '', media: d.avg || '', patrocinadores: [], clubeLogo: '' });
    }
    function esconder(ja) {
        var h = document.documentElement, i = document.getElementById('pub-i');
        if (i) i.classList.remove('on');
        h.classList.remove('pub-on');
        if (ja) h.classList.remove('pub-prep'); else setTimeout(function () { if (mostrando !== 'moldura') h.classList.remove('pub-prep'); }, 1000);
        mostrando = null;
    }
    function podeMoldura() {
        if (!dado || dado.pausado || dado.isBreak) return false;
        if (document.body.classList.contains('tv-elim-ativo')) return false;                       // aviso de eliminação na tela
        if (Number(dado.totalEntries) > MESA_FINAL && Number(dado.players) <= MESA_FINAL) return false;  // mesa final
        return restante() > 60 + (cfg.segundos || 15) + 3;                                         // nunca no último minuto do nível
    }
    function passo() {
        var agora = Date.now(), pausa = pausaTela.classList.contains('show');
        if (mostrando === 'moldura' && (pausa || (dado && dado.pausado) || agora >= fimEm)) esconder(pausa);
        else if (mostrando === 'intervalo' && (!pausa || agora >= fimEm || (restante() >= 0 && restante() < 5))) { esconder(false); pausaProx = agora + ENTRE * 1000; }
        else if (mostrando === 'intervalo' && colPausa) pintarPausa();
        if (!pausa) { pausaDesde = 0; }
        if (!cfg || mostrando) return;

        if (pausa) {
            if (!pausaDesde) { pausaDesde = agora; pausaProx = agora + ESPERA_1 * 1000; }
            if (agora >= pausaProx && restante() > SEG_PAUSA + 5) { var lp = lista('intervalo'); if (lp.length) mostrarPausa(lp[pausaIdx++ % lp.length]); pausaProx = agora + ENTRE * 1000; }
            return;
        }
        // Durante o jogo: horário "redondo" do relógio, igual em todas as TVs do clube
        var min = cfg.teste ? 2 : (cfg.minutos || 15), hora = agora + ((window.pubState && Number(window.pubState.serverDriftMs)) || 0), slot = Math.floor(hora / (min * 60000));
        if (ultimoSlot == null || ultimoSlot > slot) { ultimoSlot = slot; return; }
        if (slot === ultimoSlot) return;
        var dentro = hora - slot * min * 60000;
        if (dentro > Math.min(5, min / 2) * 60000) { gravarSlot(slot); return; }   // passou da hora: espera o próximo
        if (!podeMoldura()) return;
        gravarSlot(slot);
        var lm = lista('moldura'); if (lm.length) mostrarMoldura(lm[slot % lm.length]);
    }
    function gravarSlot(s) { ultimoSlot = s; try { sessionStorage.setItem('pub_slot', String(s)); } catch (_) {} }
    setInterval(function () { try { passo(); } catch (e) { try { esconder(true); } catch (_) {} } }, 1000);
    window.addEventListener('resize', function () { ['pub-l', 'pub-i'].forEach(function (k) { var e = document.getElementById(k); if (e) e.style.fontSize = unidade(); }); });

    // Só para teste/diagnóstico
    window.PublicidadeTV._tv = { aplicar: aplicar, moldura: function (i) { mostrarMoldura(cfg.anuncios[i || 0]); }, pausa: function (i) { mostrarPausa(cfg.anuncios[i || 0]); }, esconder: esconder, estado: function () { return { mostrando: mostrando, slot: ultimoSlot, cfg: !!cfg }; }, slot: function (s) { ultimoSlot = s; } };
})();
