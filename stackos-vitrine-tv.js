/* StackOS — Vitrine do Intervalo (desenho da tela)
   Usado pela TV (tela de intervalo) e pela prévia nas Configurações.
   Só exibe: recebe os números do torneio prontos (tempo, próximo nível, jogadores,
   chipcount, média) e a configuração da vitrine do clube. Não calcula nada do torneio.

   API: const v = StackVitrineTV.montar(elemento [, { cheia: true }]);  // cheia = TV de Divulgação, sem a coluna do relógio
        v.config(cfgVitrine); v.dados({ timer, prox, proxAnte, jogadores, chipcount, media, patrocinadores, clubeLogo });
        v.destruir();
*/
(function () {
    'use strict';
    if (window.StackVitrineTV) return;

    var FONTES = {
        anton:      { fam: "'Anton'", g: 'Anton' },
        archivo:    { fam: "'Archivo Black'", g: 'Archivo+Black' },
        oswald:     { fam: "'Oswald'", g: 'Oswald:wght@600' },
        bebas:      { fam: "'Bebas Neue'", g: 'Bebas+Neue' },
        montserrat: { fam: "'Montserrat'", g: 'Montserrat:wght@800' },
        inter:      { fam: "'Inter'", g: 'Inter:wght@800' }
    };
    var PADRAO = { coluna: '#b3121b', destaque: '#ffd21f', texto: '#ffffff', fundo: '#120607' };
    var DIAS = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];

    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function urlOk(u) { u = String(u || '').trim(); return /^https?:\/\//i.test(u) ? u : ''; }
    function corOk(c, p) { return /^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : p; }
    function hoje() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
    function dentroDoPeriodo(s) { var h = hoje(); if (s.inicio && h < s.inicio) return false; if (s.fim && h > s.fim) return false; return true; }
    function hora(h) { var m = /^(\d{1,2}):(\d{2})/.exec(String(h || '')); if (!m) return ''; return Number(m[1]) + 'h' + (m[2] !== '00' ? m[2] : ''); }

    function carregarFonte(chave) {
        var f = FONTES[chave] || FONTES.anton;
        var id = 'vt-font-' + (chave || 'anton');
        if (!document.getElementById(id)) {
            try {
                var l = document.createElement('link'); l.id = id; l.rel = 'stylesheet';
                l.href = 'https://fonts.googleapis.com/css2?family=' + f.g + '&display=swap';
                document.head.appendChild(l);
            } catch (_) {}
        }
        return f.fam + ", Impact, 'Arial Narrow', sans-serif";
    }

    // QR: biblioteca servida pelo próprio StackOS
    var _qrPromessa = null;
    function qrLib() {
        if (window.QRCode && window.QRCode.toDataURL) return Promise.resolve(true);
        if (_qrPromessa) return _qrPromessa;
        _qrPromessa = new Promise(function (res) {
            var s = document.createElement('script'); s.src = '/qrcode-lib.js?v=1';
            s.onload = function () { res(!!(window.QRCode && window.QRCode.toDataURL)); };
            s.onerror = function () { res(false); };
            document.head.appendChild(s);
        });
        return _qrPromessa;
    }
    function preencherQRs(raiz) {
        var alvos = raiz.querySelectorAll('img[data-qr]');
        if (!alvos.length) return;
        qrLib().then(function (ok) {
            if (!ok) return;
            alvos.forEach(function (img) {
                var link = img.getAttribute('data-qr'); if (!link || img.getAttribute('src')) return;
                try { window.QRCode.toDataURL(link, { margin: 1, width: 420, errorCorrectionLevel: 'M' }, function (e, url) { if (!e && url) img.src = url; }); } catch (_) {}
            });
        });
    }

    var CSS = '' +
    '.vt-root{position:absolute;top:0;right:0;bottom:0;left:0;display:flex;overflow:hidden;background:var(--vt-fundo);color:var(--vt-txt);font-family:var(--vt-font);z-index:3}' +
    '.vt-root *{box-sizing:border-box;margin:0}' +
    '.vt-esq{position:relative;width:31.5%;height:100%;background:var(--vt-col);padding:calc(var(--u)*4.2) calc(var(--u)*3.4) calc(var(--u)*2.6);display:flex;flex-direction:column;align-items:center;text-align:center;overflow:hidden}' +
    '.vt-esq:before{content:"";position:absolute;top:0;right:0;bottom:0;left:0;background:linear-gradient(180deg,rgba(255,255,255,.06),rgba(0,0,0,.32));pointer-events:none}' +
    '.vt-esq:after{content:"";position:absolute;right:0;top:0;bottom:0;width:calc(var(--u)*.75);background:var(--vt-dest)}' +
    '.vt-esq>*{position:relative}' +
    '.vt-k{font-size:calc(var(--u)*6);color:var(--vt-dest);letter-spacing:.03em;line-height:1}' +
    '.vt-tim{display:inline-block;font-size:calc(var(--u)*20);line-height:.95;color:var(--vt-dest);text-shadow:0 calc(var(--u)*.7) 0 rgba(0,0,0,.3);font-variant-numeric:tabular-nums;white-space:nowrap}' +
    '.vt-sep{width:100%;border-top:calc(var(--u)*.35) dashed rgba(255,255,255,.45);margin:calc(var(--u)*1.9) 0 calc(var(--u)*1.3)}' +
    '.vt-lb{font-size:calc(var(--u)*3.3);color:var(--vt-txt);line-height:1.05}' +
    '.vt-v{display:inline-block;font-size:calc(var(--u)*5.1);color:var(--vt-dest);line-height:1.05;white-space:nowrap}' +
    '.vt-v small{display:block;font-size:calc(var(--u)*3.6)}' +
    '.vt-dir{position:relative;flex:1;height:100%;padding:calc(var(--u)*4.2) calc(var(--u)*5) calc(var(--u)*5.5);background:radial-gradient(ellipse at 50% 45%,rgba(255,255,255,.06),rgba(0,0,0,.35) 75%)}' +
    '.vt-slide{position:absolute;left:calc(var(--u)*5);right:calc(var(--u)*5);top:calc(var(--u)*4.2);bottom:calc(var(--u)*5.5);display:flex;flex-direction:column;opacity:0;transition:opacity .6s ease}' +
    '.vt-slide.on{opacity:1}' +
    '.vt-tag{display:flex;align-items:center;gap:calc(var(--u)*1.1);font-size:calc(var(--u)*3.2);letter-spacing:.06em;color:var(--vt-dest);flex:none}' +
    '.vt-tag i{width:calc(var(--u)*1.3);height:calc(var(--u)*1.3);background:var(--vt-dest);border-radius:50%}' +
    '.vt-corpo{flex:1;min-height:0;margin-top:calc(var(--u)*2.4);display:flex;flex-direction:column}' +
    '.vt-dots{position:absolute;left:calc(var(--u)*5);right:calc(var(--u)*5);bottom:calc(var(--u)*3);display:flex;gap:calc(var(--u)*1.1)}' +
    '.vt-dots b{flex:1;height:calc(var(--u)*.75);border-radius:9px;background:rgba(255,255,255,.18);overflow:hidden}' +
    '.vt-dots b i{display:block;height:100%;width:0;background:var(--vt-dest)}' +
    /* agenda */
    '.vt-ag{flex:1;display:flex;flex-direction:column;justify-content:center;gap:calc(var(--u)*1.6)}' +
    '.vt-row{display:flex;align-items:center;gap:calc(var(--u)*2.6);background:rgba(255,255,255,.05);border:calc(var(--u)*.2) solid rgba(255,255,255,.1);border-radius:calc(var(--u)*1.6);padding:calc(var(--u)*1.5) calc(var(--u)*2.3)}' +
    '.vt-row.hl{border-color:var(--vt-dest);background:rgba(255,255,255,.08)}' +
    '.vt-dt{width:calc(var(--u)*13.5);flex:none;text-align:center;background:var(--vt-col);border-radius:calc(var(--u)*1.1);padding:calc(var(--u)*.7) 0}' +
    '.vt-dt span{display:block;font-size:calc(var(--u)*2.4);color:var(--vt-dest);letter-spacing:.08em}.vt-dt b{display:block;font-weight:400;font-size:calc(var(--u)*4.8);line-height:1}' +
    '.vt-inf{flex:1;min-width:0}.vt-inf .n{font-size:calc(var(--u)*4.6);line-height:1.05;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.vt-inf .d{font-family:Inter,Manrope,sans-serif;font-weight:700;font-size:calc(var(--u)*2.15);opacity:.75;margin-top:calc(var(--u)*.4);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '.vt-gtd{text-align:right;flex:none}.vt-gtd span{display:block;font-family:Inter,Manrope,sans-serif;font-weight:800;font-size:calc(var(--u)*1.6);opacity:.6;letter-spacing:.2em}.vt-gtd b{font-weight:400;font-size:calc(var(--u)*4.4);color:var(--vt-dest)}' +
    /* apoio */
    '.vt-sp{flex:1;min-height:0;height:100%;display:grid;gap:calc(var(--u)*2.2);align-content:stretch}' +
    '.vt-lg{background:rgba(255,255,255,.06);border:calc(var(--u)*.2) solid rgba(255,255,255,.12);border-radius:calc(var(--u)*1.8);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:calc(var(--u)*2);min-height:0;min-width:0;overflow:hidden}' +
    '.vt-lg img{display:block;width:100%;flex:1 1 0;min-height:0;height:0;object-fit:contain}' +
    '.vt-lg span{font-family:Inter,Manrope,sans-serif;font-weight:800;font-size:calc(var(--u)*2);opacity:.8;margin-top:calc(var(--u)*.8);text-align:center}' +
    /* parceiro / texto */
    '.vt-card{position:relative;flex:1;border-radius:calc(var(--u)*2);overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:calc(var(--u)*3);border:calc(var(--u)*.25) solid rgba(255,255,255,.15);background:linear-gradient(160deg,rgba(255,255,255,.1),rgba(0,0,0,.35))}' +
    '.vt-card .bg{position:absolute;top:0;right:0;bottom:0;left:0;background-size:cover;background-position:center;opacity:.35}' +
    '.vt-card>*:not(.bg):not(.vt-selo){position:relative}' +
    '.vt-card .p{font-family:Inter,Manrope,sans-serif;font-weight:800;font-size:calc(var(--u)*2.3);letter-spacing:.35em;opacity:.85}' +
    '.vt-card .t{font-size:calc(var(--u)*12);line-height:1;margin:calc(var(--u)*1) 0;color:var(--vt-txt)}' +
    '.vt-card .g{font-size:calc(var(--u)*6.2);color:var(--vt-dest)}' +
    '.vt-card .i{font-family:Inter,Manrope,sans-serif;font-weight:700;font-size:calc(var(--u)*2.7);opacity:.88;margin-top:calc(var(--u)*1.3);white-space:pre-line}' +
    /* parceiro com imagem: imagem inteira de um lado, texto do outro */
    '.vt-card.ci{flex-direction:row;gap:calc(var(--u)*3);padding:calc(var(--u)*2.4);text-align:left;min-height:0}' +
    '.vt-card.ci .bg{filter:blur(calc(var(--u)*3));opacity:.28;transform:scale(1.15)}' +
    '.vt-card.ci .im{flex:1 1 55%;min-width:0;height:100%;display:flex;align-items:center;justify-content:center}' +
    '.vt-card.ci .im img{max-width:100%;max-height:100%;object-fit:contain;border-radius:calc(var(--u)*1.2);box-shadow:0 calc(var(--u)*1) calc(var(--u)*4) rgba(0,0,0,.55)}' +
    '.vt-card.ci .tx{flex:1 1 45%;min-width:0;display:flex;flex-direction:column;justify-content:center;align-items:flex-start;overflow:hidden;padding-top:calc(var(--u)*4)}' +
    '.vt-card.ci .t{font-size:calc(var(--u)*8.5);overflow-wrap:anywhere}' +
    '.vt-card.ci .g{font-size:calc(var(--u)*5)}' +
    '.vt-card.ci .p{letter-spacing:.25em;font-size:calc(var(--u)*2.6)}' +
    '.vt-card.ci .i{font-size:calc(var(--u)*3.4)}' +
    '.vt-card.so-img .im{flex:1 1 100%}' +
    '.vt-selo{position:absolute;top:calc(var(--u)*2.4);right:calc(var(--u)*2.4);font-family:Inter,Manrope,sans-serif;font-weight:800;font-size:calc(var(--u)*1.6);letter-spacing:.2em;background:rgba(255,255,255,.14);border-radius:99px;padding:calc(var(--u)*.7) calc(var(--u)*1.6)}' +
    /* flyer */
    '.vt-fly{flex:1;min-height:0;display:flex;align-items:center;justify-content:center}' +
    '.vt-fly img{max-width:100%;max-height:100%;object-fit:contain;border-radius:calc(var(--u)*1.4);box-shadow:0 calc(var(--u)*1) calc(var(--u)*4) rgba(0,0,0,.5)}' +
    /* qr */
    '.vt-qrb{position:absolute;right:0;bottom:0;display:flex;align-items:center;gap:calc(var(--u)*1.5);font-family:Inter,Manrope,sans-serif;font-weight:800;font-size:calc(var(--u)*1.9);text-align:right;background:rgba(0,0,0,.55);border-radius:calc(var(--u)*1.4);padding:calc(var(--u)*1)}' +
    '.vt-qrb img{width:calc(var(--u)*12);height:calc(var(--u)*12);background:#fff;border-radius:calc(var(--u)*.8)}' +
    '.vt-qrg{flex:1;display:flex;align-items:center;justify-content:center;gap:calc(var(--u)*5)}' +
    '.vt-qrg img{width:calc(var(--u)*46);height:calc(var(--u)*46);background:#fff;border-radius:calc(var(--u)*2);padding:calc(var(--u)*1.2)}' +
    '.vt-qrg .tx{max-width:45%;text-align:left}.vt-qrg .tx b{display:block;font-weight:400;font-size:calc(var(--u)*7.5);line-height:1.05}' +
    '.vt-qrg .tx span{display:block;font-family:Inter,Manrope,sans-serif;font-weight:700;font-size:calc(var(--u)*2.8);opacity:.85;margin-top:calc(var(--u)*1.5);white-space:pre-line}' +
    /* tela cheia (TV de Divulgação): sem a coluna do relógio */
    '.vt-cheia .vt-dir{padding:0}' +
    '.vt-slide.full{left:0;right:0;top:0;bottom:0}' +
    '.vt-full{position:absolute;top:0;right:0;bottom:0;left:0;overflow:hidden;background:#000}' +
    '.vt-full .bg{position:absolute;top:-6%;right:-6%;bottom:-6%;left:-6%;background-size:cover;background-position:center;filter:blur(calc(var(--u)*4)) brightness(.45)}' +
    '.vt-full img.fi{position:absolute;top:0;right:0;bottom:0;left:0;width:100%;height:100%;object-fit:contain}' +
    '.vt-full .vt-qrb{right:calc(var(--u)*3);bottom:calc(var(--u)*4)}' +
    '.vt-cheia .vt-dots{bottom:calc(var(--u)*1.6);z-index:2}' +
    '.vt-logo{flex:1;display:flex;align-items:center;justify-content:center}.vt-logo img{max-width:55%;max-height:60%;object-fit:contain}';

    function injetarCSS() {
        if (document.getElementById('vt-css')) return;
        var s = document.createElement('style'); s.id = 'vt-css'; s.textContent = CSS; document.head.appendChild(s);
    }

    // ---------- slides ----------
    function slidesValidos(cfg, dados) {
        var out = [];
        (Array.isArray(cfg.slides) ? cfg.slides : []).forEach(function (s) {
            if (!s || s.ativo === false || !dentroDoPeriodo(s)) return;
            if (s.tipo === 'agenda') {
                var h = hoje();
                var itens = (s.itens || []).filter(function (i) { return i && i.nome && i.data && i.data >= h; })
                    .sort(function (a, b) { return (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')); }).slice(0, 5);
                if (itens.length) out.push({ s: s, itens: itens });
            } else if (s.tipo === 'apoio') {
                var ps = (dados.patrocinadores || []).filter(function (p) { return p && p.logo_url; });
                if (ps.length) out.push({ s: s, ps: ps.slice(0, 9) });
            } else if (s.tipo === 'parceiro') {
                if (s.nome || s.imagem) out.push({ s: s });
            } else if (s.tipo === 'flyer') {
                if (urlOk(s.imagem)) out.push({ s: s });
            } else if (s.tipo === 'qr') {
                if (urlOk(s.link)) out.push({ s: s });
            }
        });
        return out;
    }
    var TITULO = { agenda: 'Próximos torneios do clube', apoio: 'Apoio', parceiro: 'Torneio de clube parceiro', flyer: 'Confira', qr: 'Acesse' };
    function qrBox(link, texto) {
        if (!urlOk(link)) return '';
        return '<div class="vt-qrb"><div>' + esc(texto || 'Aponte a câmera').replace(/\n/g, '<br>') + '</div><img data-qr="' + esc(urlOk(link)) + '" alt=""></div>';
    }
    function slideCheio(v, cheia) { return !!(cheia && v && v.s.tipo === 'flyer' && !String(v.s.titulo || '').trim()); }
    function htmlSlide(v, cheia) {
        var s = v.s, t = s.tipo;
        if (slideCheio(v, cheia)) {
            var u = esc(urlOk(s.imagem));
            return '<div class="vt-full"><div class="bg" style="background-image:url(\'' + u + '\')"></div><img class="fi" src="' + u + '" alt="">' + qrBox(s.qr_link, s.qr_texto) + '</div>';
        }
        var tag = '<div class="vt-tag"><i></i>' + esc((s.titulo || TITULO[t] || '').toUpperCase()) + '</div>';
        var corpo = '';
        if (t === 'agenda') {
            corpo = '<div class="vt-ag">' + v.itens.map(function (i, k) {
                var d = new Date(i.data + 'T12:00:00');
                var dd = String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
                var info = [hora(i.hora), i.buyin ? 'Buy-in ' + i.buyin : '', i.obs || ''].filter(Boolean).join(' · ');
                return '<div class="vt-row' + (k === 0 ? ' hl' : '') + '"><div class="vt-dt"><span>' + DIAS[d.getDay()] + '</span><b>' + dd + '</b></div>' +
                    '<div class="vt-inf"><div class="n">' + esc(String(i.nome).toUpperCase()) + '</div>' + (info ? '<div class="d">' + esc(info) + '</div>' : '') + '</div>' +
                    (i.garantido ? '<div class="vt-gtd"><span>GARANTIDO</span><b>' + esc(i.garantido) + '</b></div>' : '') + '</div>';
            }).join('') + '</div>';
        } else if (t === 'apoio') {
            var n = v.ps.length, cols = n === 1 ? 1 : n === 2 ? 2 : n === 4 ? 2 : 3, linhas = Math.ceil(n / cols);
            corpo = '<div class="vt-sp" style="grid-template-columns:repeat(' + cols + ',minmax(0,1fr));grid-template-rows:repeat(' + linhas + ',minmax(0,1fr))">' + v.ps.map(function (p) {
                return '<div class="vt-lg"><img src="' + esc(p.logo_url) + '" alt="">' + (p.nome ? '<span>' + esc(p.nome) + '</span>' : '') + '</div>';
            }).join('') + '</div>';
        } else if (t === 'parceiro') {
            var imgP = urlOk(s.imagem);
            var txP = (s.chamada ? '<div class="p">' + esc(String(s.chamada).toUpperCase()) + '</div>' : '') +
                (s.nome ? '<div class="t">' + esc(String(s.nome).toUpperCase()) + '</div>' : '') +
                (s.destaque ? '<div class="g">' + esc(String(s.destaque).toUpperCase()) + '</div>' : '') +
                (s.info ? '<div class="i">' + esc(s.info) + '</div>' : '');
            if (imgP) {
                corpo = '<div class="vt-card ci' + (txP ? '' : ' so-img') + '"><div class="bg" style="background-image:url(\'' + esc(imgP) + '\')"></div>' +
                    '<div class="vt-selo">PARCEIRO</div><div class="im"><img src="' + esc(imgP) + '" alt=""></div>' +
                    (txP ? '<div class="tx">' + txP + '</div>' : '') + '</div>' + qrBox(s.qr_link, s.qr_texto);
            } else {
                corpo = '<div class="vt-card"><div class="vt-selo">PARCEIRO</div>' + txP + '</div>' + qrBox(s.qr_link, s.qr_texto);
            }
        } else if (t === 'flyer') {
            corpo = '<div class="vt-fly"><img src="' + esc(urlOk(s.imagem)) + '" alt=""></div>' + qrBox(s.qr_link, s.qr_texto);
        } else if (t === 'qr') {
            corpo = '<div class="vt-qrg"><img data-qr="' + esc(urlOk(s.link)) + '" alt=""><div class="tx">' + (s.chamada ? '<b>' + esc(String(s.chamada).toUpperCase()) + '</b>' : '') + (s.texto ? '<span>' + esc(s.texto) + '</span>' : '') + '</div></div>';
        }
        return tag + '<div class="vt-corpo">' + corpo + '</div>';
    }

    function montar(host, opcoes) {
        injetarCSS();
        var cheia = !!(opcoes && opcoes.cheia);
        var raiz = document.createElement('div'); raiz.className = 'vt-root' + (cheia ? ' vt-cheia' : '');
        raiz.innerHTML = (cheia ? '' :
            '<div class="vt-esq"><div class="vt-k">INTERVALO</div><div class="vt-tim" data-f="timer">--:--</div>' +
            '<div data-b="prox"><div class="vt-sep"></div><div class="vt-lb">PRÓXIMO NÍVEL</div><div class="vt-v" data-f="prox"></div></div>' +
            '<div data-b="jog"><div class="vt-sep"></div><div class="vt-lb">JOGADORES</div><div class="vt-v" data-f="jog"></div></div>' +
            '<div data-b="chip"><div class="vt-sep"></div><div class="vt-lb">CHIPCOUNT</div><div class="vt-v" data-f="chip"></div></div>' +
            '<div data-b="media"><div class="vt-sep"></div><div class="vt-lb">MÉDIA DE FICHAS</div><div class="vt-v" data-f="media"></div></div></div>') +
            '<div class="vt-dir"><div class="vt-slide"></div><div class="vt-slide"></div><div class="vt-dots"></div></div>';
        host.appendChild(raiz);
        var cfg = {}, dados = {}, lista = [], chave = '', idx = 0, inicioSlide = Date.now(), camada = 0, ro = null;

        function escala() { var h = raiz.clientHeight || host.clientHeight || window.innerHeight; raiz.style.setProperty('--u', (h / 100) + 'px'); try { caberTodos(); } catch (_) {} }
        escala();
        try { ro = new ResizeObserver(escala); ro.observe(raiz); } catch (_) { window.addEventListener('resize', escala); }

        function aplicarVisual() {
            var c = cfg.cores || {};
            raiz.style.setProperty('--vt-col', corOk(c.coluna, PADRAO.coluna));
            raiz.style.setProperty('--vt-dest', corOk(c.destaque, PADRAO.destaque));
            raiz.style.setProperty('--vt-txt', corOk(c.texto, PADRAO.texto));
            raiz.style.setProperty('--vt-fundo', corOk(c.fundo, PADRAO.fundo));
            raiz.style.setProperty('--vt-font', carregarFonte(cfg.fonte));
            setTimeout(function () { try { caberTodos(); } catch (_) {} }, 50);
            try { document.fonts && document.fonts.ready.then(function () { caberTodos(); }); } catch (_) {}
            setTimeout(function () { try { caberTodos(); } catch (_) {} }, 1500);
        }
        // Encolhe o texto da coluna quando a fonte/número não cabe na largura (fontes largas, chipcount grande)
        function caber(el) {
            if (!el) return;
            el.style.fontSize = '';
            var esq = raiz.querySelector('.vt-esq'); if (!esq) return;
            var larg = (esq.clientWidth || 0) * 0.86;
            if (!larg) return;
            var w = el.getBoundingClientRect().width / (raiz.getBoundingClientRect().width / (raiz.offsetWidth || 1) || 1);
            if (w > larg) { var fs = parseFloat(getComputedStyle(el).fontSize) || 0; if (fs) el.style.fontSize = Math.floor(fs * larg / w) + 'px'; }
        }
        function campo(f, v, bloco) {
            var el = raiz.querySelector('[data-f="' + f + '"]');
            if (el && el.innerHTML !== v) { el.innerHTML = v; caber(el); }
            if (bloco) { var b = raiz.querySelector('[data-b="' + bloco + '"]'); if (b) b.style.display = v ? '' : 'none'; }
        }
        function caberTodos() { raiz.querySelectorAll('.vt-esq [data-f]').forEach(caber); }
        function pintarColuna() {
            campo('timer', esc(dados.timer || '--:--'));
            var px = dados.prox ? esc(dados.prox) + (dados.proxAnte ? '<small>ANTE ' + esc(dados.proxAnte) + '</small>' : '') : '';
            campo('prox', px, 'prox');
            campo('jog', dados.jogadores ? esc(dados.jogadores) : '', 'jog');
            campo('chip', dados.chipcount ? esc(dados.chipcount) : '', 'chip');
            campo('media', dados.media ? esc(dados.media) : '', 'media');
        }
        function montarLista() {
            lista = slidesValidos(cfg, dados);
            var novaChave = JSON.stringify(lista.map(function (v) { return v.s.id || v.s.tipo; })) + '|' + JSON.stringify(cfg.slides || []) + '|' + JSON.stringify((dados.patrocinadores || []).map(function (p) { return p.logo_url; }));
            if (novaChave === chave) return;
            chave = novaChave;
            if (idx >= lista.length) idx = 0;
            var dots = raiz.querySelector('.vt-dots');
            dots.innerHTML = lista.length > 1 ? lista.map(function () { return '<b><i></i></b>'; }).join('') : '';
            mostrar(idx, true);
        }
        function mostrar(i, semFade) {
            var camadas = raiz.querySelectorAll('.vt-slide');
            var prox = camadas[camada ^ 1], atual = camadas[camada];
            var cheio = lista.length ? slideCheio(lista[i], cheia) : false;
            var html = lista.length ? htmlSlide(lista[i], cheia) : (dados.clubeLogo ? '<div class="vt-logo"><img src="' + esc(dados.clubeLogo) + '" alt=""></div>' : '');
            if (semFade) { atual.classList.toggle('full', cheio); atual.innerHTML = html; atual.classList.add('on'); prox.classList.remove('on'); preencherQRs(atual); }
            else { prox.classList.toggle('full', cheio); prox.innerHTML = html; preencherQRs(prox); prox.classList.add('on'); atual.classList.remove('on'); camada ^= 1; }
            inicioSlide = Date.now();
        }
        var timer = setInterval(function () {
            if (!raiz.isConnected) return;
            var dur = Math.max(5, Math.min(120, Number(cfg.segundos) || 15)) * 1000;
            var p = (Date.now() - inicioSlide) / dur;
            var bs = raiz.querySelectorAll('.vt-dots b');
            bs.forEach(function (b, k) { var w = k < idx ? 100 : k === idx ? Math.min(100, p * 100) : 0; b.firstChild.style.width = w + '%'; });
            if (p >= 1 && lista.length > 1) { idx = (idx + 1) % lista.length; mostrar(idx, false); }
            else if (p >= 1) inicioSlide = Date.now();
        }, 250);

        return {
            el: raiz,
            config: function (c) { cfg = c || {}; aplicarVisual(); montarLista(); },
            dados: function (d) { dados = Object.assign({}, dados, d || {}); pintarColuna(); montarLista(); },
            timer: function (txt) { dados.timer = txt; campo('timer', esc(txt || '--:--')); },
            ir: function (i) { if (!lista.length) return; idx = ((i % lista.length) + lista.length) % lista.length; mostrar(idx, false); },
            total: function () { return lista.length; },
            atual: function () { return idx; },
            destruir: function () { clearInterval(timer); try { ro && ro.disconnect(); } catch (_) {} raiz.remove(); }
        };
    }

    window.StackVitrineTV = { montar: montar, slidesValidos: slidesValidos, FONTES: FONTES, PADRAO: PADRAO };
})();
