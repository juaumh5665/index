/* StackOS — Vitrine do Intervalo e TV de Divulgação (configuração no app)
   Configurações → Vitrine do Intervalo (clubes.config.vitrine) e → TV de Divulgação (clubes.config.divulgacao).
   Padrão: desligada. Só aparência da TV: não mexe em torneio, fichas ou financeiro.
   window.StackVitrine = { render, payload } */
(function () {
    'use strict';
    if (window.StackVitrine) return;
  // Um editor por tela: Vitrine do Intervalo (config.vitrine) e TV de Divulgação (config.divulgacao).
  // Cada um guarda os próprios slides; o desenho e as regras são os mesmos.
  function criarEditor(O) {

    var PRESETS = [
        { nome: 'Vermelho e amarelo', cores: { coluna: '#b3121b', destaque: '#ffd21f', texto: '#ffffff', fundo: '#120607' } },
        { nome: 'Verde e dourado',    cores: { coluna: '#0f5a3c', destaque: '#f5d572', texto: '#ffffff', fundo: '#05170f' } },
        { nome: 'Azul e branco',      cores: { coluna: '#14215a', destaque: '#ffffff', texto: '#ffffff', fundo: '#070d24' } },
        { nome: 'Preto e dourado',    cores: { coluna: '#1c1c1c', destaque: '#e8c766', texto: '#ffffff', fundo: '#050505' } },
        { nome: 'Roxo e rosa',        cores: { coluna: '#3b0a5c', destaque: '#ff6fb5', texto: '#ffffff', fundo: '#0f0418' } }
    ];
    var FONTES = [['anton', 'Anton (padrão)'], ['archivo', 'Archivo Black'], ['oswald', 'Oswald'], ['bebas', 'Bebas Neue'], ['montserrat', 'Montserrat'], ['inter', 'Inter']];
    var TIPOS = {
        agenda:   { nome: 'Agenda de torneios', icone: 'fa-calendar-days', dica: 'Próximos torneios do clube. Datas que já passaram somem sozinhas.' },
        apoio:    { nome: 'Apoio / patrocinadores', icone: 'fa-handshake', dica: 'Usa as logos cadastradas na aba Patrocinadores.' },
        parceiro: { nome: 'Torneio de parceiro / anúncio', icone: 'fa-bullhorn', dica: 'Texto em destaque, com imagem de fundo e QR code opcionais.' },
        flyer:    { nome: 'Flyer (imagem)', icone: 'fa-image', dica: 'Uma imagem inteira: flyer, cardápio, regras da casa, publicidade.' },
        qr:       { nome: 'QR code', icone: 'fa-qrcode', dica: 'QR grande para Instagram, WhatsApp, inscrição, ranking…' }
    };

    var estado = null, sujo = false, prev = null, prevTimer = null, flyersCampanha = null;
    function sb() { return window.sb || null; }
    function clube() { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } }
    function toast(m) { try { window.showToast(m); } catch (_) { console.log(m); } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function clone(o) { return JSON.parse(JSON.stringify(o)); }
    function novoId() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function padrao() {
        return { ativo: false, segundos: 15, fonte: 'anton', cores: clone(PRESETS[0].cores), slides: O.slidesPadrao() };
    }
    function cfgSalva() { var c = clube(); return (c && c.config && c.config[O.chave]) || null; }
    function linkOk(u) { u = String(u || '').trim(); if (!u) return ''; return /^https?:\/\//i.test(u) ? u : 'https://' + u.replace(/^\/+/, ''); }

    // Para o app mandar à TV (popup) junto com os dados do torneio
    function payload() { var v = cfgSalva(); return (v && v.ativo) ? v : null; }

    // ---------- estilos ----------
    var IN = 'padding:.55rem .65rem;background:#18181b;border:1px solid #27272a;color:#fafafa;border-radius:.4rem;font-size:.85rem;width:100%;box-sizing:border-box;';
    var LB = 'display:block;font-size:.68rem;color:#71717a;font-weight:700;text-transform:uppercase;letter-spacing:.08em;margin-bottom:.3rem;';
    var BT = 'padding:.5rem .8rem;border-radius:.4rem;font-size:.8rem;cursor:pointer;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;';
    function campo(rotulo, html, extra) { return '<label style="display:block;' + (extra || '') + '"><span style="' + LB + '">' + rotulo + '</span>' + html + '</label>'; }
    function inp(s, k, v, ph, tipo) { return '<input data-s="' + s + '" data-k="' + k + '" type="' + (tipo || 'text') + '" value="' + esc(v || '') + '" placeholder="' + esc(ph || '') + '" style="' + IN + '">'; }

    function htmlSlide(sl, i, n) {
        var T = TIPOS[sl.tipo] || { nome: sl.tipo, icone: 'fa-square' };
        var cab = '<div style="display:flex;align-items:center;gap:.6rem;margin-bottom:.8rem;">' +
            '<i class="fa-solid ' + T.icone + '" style="color:var(--gold,#f5d572);width:1.1rem;"></i>' +
            '<div style="flex:1;min-width:0;"><div style="font-weight:700;font-size:.92rem;">' + (i + 1) + '. ' + esc(T.nome) + '</div><div style="font-size:.72rem;color:#71717a;">' + esc(T.dica || '') + '</div></div>' +
            '<label style="display:flex;align-items:center;gap:.35rem;font-size:.75rem;color:#a1a1aa;cursor:pointer;"><input type="checkbox" data-s="' + i + '" data-k="ativo"' + (sl.ativo !== false ? ' checked' : '') + '> Exibir</label>' +
            '<button data-a="ver" data-s="' + i + '" title="Ver na prévia" style="' + BT + 'padding:.35rem .55rem;"><i class="fa-solid fa-eye"></i></button>' +
            '<button data-a="sobe" data-s="' + i + '" title="Subir"' + (i === 0 ? ' disabled' : '') + ' style="' + BT + 'padding:.35rem .55rem;"><i class="fa-solid fa-arrow-up"></i></button>' +
            '<button data-a="desce" data-s="' + i + '" title="Descer"' + (i === n - 1 ? ' disabled' : '') + ' style="' + BT + 'padding:.35rem .55rem;"><i class="fa-solid fa-arrow-down"></i></button>' +
            '<button data-a="remove" data-s="' + i + '" title="Remover" style="' + BT + 'padding:.35rem .55rem;border-color:#7f1d1d;color:#fca5a5;"><i class="fa-solid fa-trash"></i></button></div>';
        var g2 = 'display:grid;grid-template-columns:1fr 1fr;gap:.6rem;';
        var corpo = '<div style="' + g2 + 'margin-bottom:.6rem;">' +
            campo('Título no topo (opcional)', inp(i, 'titulo', sl.titulo, sl.tipo === 'agenda' ? 'Próximos torneios do clube' : sl.tipo === 'apoio' ? 'Apoio' : '')) +
            '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.5rem;">' + campo('Mostrar a partir de', inp(i, 'inicio', sl.inicio, '', 'date')) + campo('Até', inp(i, 'fim', sl.fim, '', 'date')) + '</div></div>';
        if (sl.tipo === 'agenda') {
            var itens = sl.itens || [];
            corpo += '<div style="display:flex;flex-direction:column;gap:.45rem;">' + itens.map(function (it, k) {
                function ci(key, ph, tipo, w) { return '<input data-s="' + i + '" data-i="' + k + '" data-k="' + key + '" type="' + (tipo || 'text') + '" value="' + esc(it[key] || '') + '" placeholder="' + ph + '" style="' + IN + (w ? 'width:' + w + ';' : '') + '">'; }
                return '<div style="display:grid;grid-template-columns:8.5rem 5.5rem 1.6fr .8fr .9fr 1.2fr auto;gap:.4rem;align-items:center;">' +
                    ci('data', '', 'date') + ci('hora', '', 'time') + ci('nome', 'Nome do torneio') + ci('buyin', 'R$ 100') + ci('garantido', 'R$ 10.000') + ci('obs', 'Observação') +
                    '<button data-a="del-item" data-s="' + i + '" data-i="' + k + '" title="Remover" style="' + BT + 'padding:.45rem .55rem;color:#fca5a5;"><i class="fa-solid fa-xmark"></i></button></div>';
            }).join('') + '</div>' +
            (itens.length ? '<div style="display:grid;grid-template-columns:8.5rem 5.5rem 1.6fr .8fr .9fr 1.2fr auto;gap:.4rem;font-size:.65rem;color:#52525b;margin-top:.25rem;"><span>Data</span><span>Hora</span><span>Torneio</span><span>Buy-in</span><span>Garantido</span><span>Observação</span><span></span></div>' : '') +
            '<button data-a="add-item" data-s="' + i + '" style="' + BT + 'margin-top:.6rem;"><i class="fa-solid fa-plus"></i> Adicionar torneio</button>' +
            '<div style="font-size:.7rem;color:#71717a;margin-top:.4rem;">Aparecem até 5 próximos, em ordem de data. O primeiro fica destacado.</div>';
        } else if (sl.tipo === 'apoio') {
            var pats = (window._tvPatrocinadoresAtivos || []).length;
            var temFeat = (typeof window.hasFeature !== 'function') || window.hasFeature('patrocinadores_tv');
            corpo += '<div style="font-size:.8rem;color:#a1a1aa;background:#0d0d0f;border:1px solid #27272a;border-radius:.4rem;padding:.7rem .8rem;">' +
                (temFeat ? (pats ? '<i class="fa-solid fa-circle-check" style="color:#22c55e;"></i> ' + pats + ' patrocinador' + (pats > 1 ? 'es ativos' : ' ativo') + ' — as logos entram neste slide (até 9).' :
                    '<i class="fa-solid fa-circle-info" style="color:#f59e0b;"></i> Nenhum patrocinador ativo. Cadastre na aba <b>Patrocinadores</b>; sem logos, este slide não aparece.') :
                    '<i class="fa-solid fa-lock" style="color:#a78bfa;"></i> Patrocinadores fazem parte do plano premium. Sem eles, este slide não aparece.') + '</div>';
        } else if (sl.tipo === 'parceiro') {
            corpo += '<div style="' + g2 + '">' + campo('Chamada (linha pequena)', inp(i, 'chamada', sl.chamada, 'Clube parceiro apresenta')) + campo('Nome em destaque', inp(i, 'nome', sl.nome, 'Main Event')) +
                campo('Linha de destaque', inp(i, 'destaque', sl.destaque, 'R$ 50.000 garantidos')) + campo('Informações', '<textarea data-s="' + i + '" data-k="info" rows="2" placeholder="10 de janeiro · 14h · Buy-in R$ 500" style="' + IN + 'resize:vertical;">' + esc(sl.info || '') + '</textarea>') + '</div>' +
                imgCampo(i, sl, 'Imagem de fundo (opcional)') + qrCampos(i, sl);
        } else if (sl.tipo === 'flyer') {
            corpo += imgCampo(i, sl, 'Imagem do flyer') + flyerCampanhaCampo(i) + qrCampos(i, sl);
        } else if (sl.tipo === 'qr') {
            corpo += '<div style="' + g2 + '">' + campo('Link do QR code', inp(i, 'link', sl.link, 'instagram.com/seuclube')) + campo('Chamada', inp(i, 'chamada', sl.chamada, 'Siga o clube')) +
                campo('Texto', '<textarea data-s="' + i + '" data-k="texto" rows="2" placeholder="Fotos, resultados e próximos torneios" style="' + IN + 'resize:vertical;">' + esc(sl.texto || '') + '</textarea>', 'grid-column:1 / -1;') + '</div>';
        }
        return '<div class="stat-card" style="padding:1rem 1.1rem;margin-bottom:.8rem;' + (sl.ativo === false ? 'opacity:.6;' : '') + '">' + cab + corpo + '</div>';
    }
    function imgCampo(i, sl, rot) {
        var tem = !!sl.imagem;
        return '<div style="margin-top:.6rem;"><span style="' + LB + '">' + rot + '</span><div style="display:flex;align-items:center;gap:.6rem;flex-wrap:wrap;">' +
            (tem ? '<img src="' + esc(sl.imagem) + '" alt="" style="height:64px;max-width:160px;object-fit:contain;border:1px solid #27272a;border-radius:.3rem;background:#0d0d0f;">' : '') +
            '<label style="' + BT + 'display:inline-flex;align-items:center;gap:.4rem;"><i class="fa-solid fa-upload"></i> ' + (tem ? 'Trocar imagem' : 'Enviar imagem') +
            '<input type="file" accept="image/png,image/jpeg,image/webp" data-up="' + i + '" style="display:none;"></label>' +
            (tem ? '<button data-a="sem-img" data-s="' + i + '" style="' + BT + 'color:#fca5a5;"><i class="fa-solid fa-xmark"></i> Remover</button>' : '') +
            '<span style="font-size:.7rem;color:#71717a;">JPG, PNG ou WebP. O sistema reduz o tamanho sozinho.</span></div></div>';
    }
    function qrCampos(i, sl) {
        return '<div style="display:grid;grid-template-columns:1.4fr 1fr;gap:.6rem;margin-top:.6rem;">' +
            campo('QR code: link (opcional)', inp(i, 'qr_link', sl.qr_link, 'wa.me/5551999999999 ou site')) + campo('Texto ao lado do QR', inp(i, 'qr_texto', sl.qr_texto, 'Aponte a câmera para se inscrever')) + '</div>';
    }
    function flyerCampanhaCampo(i) {
        if (!flyersCampanha || !flyersCampanha.length) return '';
        return '<div style="margin-top:.5rem;"><span style="' + LB + '">Ou usar um flyer já enviado nos convites</span><select data-a="flyer-camp" data-s="' + i + '" style="' + IN + '"><option value="">Escolha…</option>' +
            flyersCampanha.map(function (f) { return '<option value="' + esc(f.flyer_url) + '">' + esc((f.torneio_nome || 'Flyer') + ' · ' + new Date(f.criado_em).toLocaleDateString('pt-BR')) + '</option>'; }).join('') + '</select></div>';
    }

    function htmlTela() {
        var v = estado, c = v.cores || {};
        function cor(k, rot) { return '<label style="display:flex;flex-direction:column;gap:.3rem;font-size:.68rem;color:#71717a;font-weight:700;text-transform:uppercase;letter-spacing:.06em;">' + rot +
            '<input type="color" data-g="cores.' + k + '" value="' + esc(c[k] || '#000000') + '" style="width:100%;height:2.2rem;border:1px solid #27272a;border-radius:.4rem;background:#18181b;cursor:pointer;padding:2px;"></label>'; }
        return '<div style="max-width:980px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:1rem;flex-wrap:wrap;margin-bottom:1rem;">' +
            '<div><h2 style="font-size:1.4rem;font-weight:800;color:#fff;margin-bottom:.3rem;">' + O.titulo + '</h2>' +
            '<p style="color:#71717a;font-size:.85rem;line-height:1.5;max-width:640px;">' + O.descricao + '</p></div>' +
            '<label style="display:flex;align-items:center;gap:.5rem;font-weight:700;cursor:pointer;background:#18181b;border:1px solid #27272a;border-radius:.5rem;padding:.6rem .9rem;"><input type="checkbox" data-g="ativo"' + (v.ativo ? ' checked' : '') + ' style="width:1.1rem;height:1.1rem;"> ' + O.rotuloLigar + '</label></div>' +
            (O.extraTopo ? O.extraTopo(v) : '') +
            // prévia
            '<div class="stat-card" style="padding:1rem;margin-bottom:1rem;"><div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:.6rem;gap:.5rem;flex-wrap:wrap;">' +
            '<div style="font-weight:700;font-size:.9rem;"><i class="fa-solid fa-tv" style="color:var(--gold,#f5d572);"></i> Prévia</div>' +
            '<div style="display:flex;gap:.4rem;align-items:center;"><button data-a="prev-ant" style="' + BT + '"><i class="fa-solid fa-chevron-left"></i></button><span id="' + O.p + '-prev-pos" style="font-size:.75rem;color:#a1a1aa;min-width:4.5rem;text-align:center;"></span><button data-a="prev-prox" style="' + BT + '"><i class="fa-solid fa-chevron-right"></i></button></div></div>' +
            '<div id="' + O.p + '-prev-box" style="position:relative;width:100%;aspect-ratio:16/9;overflow:hidden;border-radius:.5rem;border:1px solid #27272a;background:#000;"><div id="' + O.p + '-prev-host" style="position:absolute;left:0;top:0;width:1920px;height:1080px;transform-origin:0 0;"></div></div>' +
            (O.notaPrevia ? '<div style="font-size:.7rem;color:#71717a;margin-top:.5rem;">' + O.notaPrevia + '</div>' : '') + '</div>' +
            // visual
            '<div class="stat-card" style="padding:1rem 1.1rem;margin-bottom:1rem;"><div style="font-weight:700;margin-bottom:.7rem;"><i class="fa-solid fa-palette" style="color:var(--gold,#f5d572);"></i> Cores e fonte</div>' +
            '<div style="display:flex;gap:.4rem;flex-wrap:wrap;margin-bottom:.8rem;">' + PRESETS.map(function (p, k) {
                return '<button data-a="preset" data-p="' + k + '" style="' + BT + 'display:inline-flex;align-items:center;gap:.4rem;"><span style="display:inline-block;width:.9rem;height:.9rem;border-radius:.2rem;background:' + p.cores.coluna + ';border:2px solid ' + p.cores.destaque + ';"></span>' + p.nome + '</button>';
            }).join('') + '</div>' +
            '<div style="display:grid;grid-template-columns:repeat(4,1fr) 1.3fr 1fr;gap:.6rem;align-items:end;">' + cor('coluna', O.rotuloColuna || 'Coluna') + cor('destaque', 'Destaque') + cor('texto', 'Texto') + cor('fundo', 'Fundo') +
            '<label style="display:block;"><span style="' + LB + '">Fonte</span><select data-g="fonte" style="' + IN + '">' + FONTES.map(function (f) { return '<option value="' + f[0] + '"' + (v.fonte === f[0] ? ' selected' : '') + '>' + f[1] + '</option>'; }).join('') + '</select></label>' +
            '<label style="display:block;"><span style="' + LB + '">Segundos por slide</span><input type="number" min="5" max="120" data-g="segundos" value="' + esc(v.segundos || 15) + '" style="' + IN + '"></label></div></div>' +
            // slides
            '<div style="font-weight:700;margin:.4rem 0 .6rem;"><i class="fa-solid fa-layer-group" style="color:var(--gold,#f5d572);"></i> ' + O.rotuloSlides + ' <span style="font-weight:400;font-size:.75rem;color:#71717a;">— giram nesta ordem; slide sem conteúdo ou fora do período é pulado</span></div>' +
            (v.slides.length ? v.slides.map(function (sl, i) { return htmlSlide(sl, i, v.slides.length); }).join('') : '<div style="color:#71717a;font-size:.85rem;padding:1rem;">Nenhum slide. Adicione abaixo.</div>') +
            '<div style="display:flex;gap:.4rem;flex-wrap:wrap;margin:.4rem 0 1.2rem;">' + Object.keys(TIPOS).map(function (t) {
                return '<button data-a="add" data-t="' + t + '" style="' + BT + '"><i class="fa-solid fa-plus"></i> ' + TIPOS[t].nome + '</button>';
            }).join('') + '</div>' +
            '<div style="position:sticky;bottom:0;background:linear-gradient(180deg,transparent,#09090b 30%);padding:1rem 0 .4rem;display:flex;align-items:center;gap:.8rem;">' +
            '<button data-a="salvar" class="btn-gold" style="padding:.7rem 1.4rem;border-radius:.45rem;font-weight:800;border:none;cursor:pointer;"><i class="fa-solid fa-floppy-disk"></i> ' + O.rotuloSalvar + '</button>' +
            '<span id="' + O.p + '-sujo" style="font-size:.8rem;color:#f59e0b;' + (sujo ? '' : 'display:none;') + '">Alterações não salvas</span></div></div>';
    }

    // ---------- prévia ----------
    function escalarPrevia() {
        var box = document.getElementById(O.p + '-prev-box'), host = document.getElementById(O.p + '-prev-host');
        if (!box || !host) return; host.style.transform = 'scale(' + (box.clientWidth / 1920) + ')';
    }
    function atualizarPrevia(irPara) {
        var host = document.getElementById(O.p + '-prev-host');
        if (!host || !window.StackVitrineTV) return;
        if (!prev || !prev.el.isConnected) { host.innerHTML = ''; prev = window.StackVitrineTV.montar(host, { cheia: !!O.cheia }); }
        escalarPrevia();
        prev.config(Object.assign({}, estado, { ativo: true }));
        prev.dados({ timer: '11:01', prox: '1.500 / 3.000', proxAnte: '3.000', jogadores: '17 DE 17', chipcount: '2.065.000', media: '121.471',
            patrocinadores: window._tvPatrocinadoresAtivos || [], clubeLogo: (clube() && clube().logo_url) || '' });
        if (irPara != null) prev.ir(irPara);
        posPrevia();
    }
    function posPrevia() { var el = document.getElementById(O.p + '-prev-pos'); if (el && prev) el.textContent = prev.total() ? (prev.atual() + 1) + ' de ' + prev.total() : 'sem slides'; }
    function agendarPrevia() { clearTimeout(prevTimer); prevTimer = setTimeout(function () { atualizarPrevia(); }, 350); }

    // ---------- edição ----------
    function marcarSujo() { sujo = true; var e = document.getElementById(O.p + '-sujo'); if (e) e.style.display = ''; }
    function redesenhar() {
        var raiz = document.getElementById(O.root); if (!raiz) return;
        var y = window.scrollY; raiz.innerHTML = htmlTela(); window.scrollTo(0, y);
        prev = null; atualizarPrevia();
    }
    function setPath(obj, path, val) { var p = path.split('.'), o = obj; for (var i = 0; i < p.length - 1; i++) { o[p[i]] = o[p[i]] || {}; o = o[p[i]]; } o[p[p.length - 1]] = val; }
    function aoMudar(ev) {
        var t = ev.target; if (!estado) return;
        var val = t.type === 'checkbox' ? t.checked : t.value;
        if (t.hasAttribute('data-g')) {
            var g = t.getAttribute('data-g');
            if (g === 'segundos') val = Math.max(5, Math.min(120, parseInt(val, 10) || 15));
            setPath(estado, g, val);
        } else if (t.hasAttribute('data-s') && t.hasAttribute('data-k')) {
            var sl = estado.slides[+t.getAttribute('data-s')]; if (!sl) return;
            var k = t.getAttribute('data-k');
            if (t.hasAttribute('data-i')) { var it = (sl.itens || [])[+t.getAttribute('data-i')]; if (it) it[k] = val; }
            else {
                if ((k === 'link' || k === 'qr_link') && ev.type === 'change') { val = linkOk(val); t.value = val; }
                sl[k] = val;
                if (k === 'ativo') { t.closest('.stat-card').style.opacity = val ? '' : '.6'; }
            }
        } else return;
        marcarSujo(); agendarPrevia();
    }
    function aoClicar(ev) {
        var b = ev.target.closest('[data-a]'); if (!b || !estado) return;
        var a = b.getAttribute('data-a'), i = +b.getAttribute('data-s'), sl = estado.slides[i];
        if (a === 'flyer-camp') return;
        ev.preventDefault();
        if (a === 'add') { var t = b.getAttribute('data-t'), n = { id: novoId(), tipo: t, ativo: true, titulo: '' }; if (t === 'agenda') n.itens = [{ data: '', hora: '19:00', nome: '', buyin: '', garantido: '', obs: '' }]; estado.slides.push(n); marcarSujo(); redesenhar(); }
        else if (a === 'remove') { if (!b.getAttribute('data-ok')) { b.setAttribute('data-ok', '1'); b.innerHTML = 'Remover?'; setTimeout(function () { if (b.isConnected) { b.removeAttribute('data-ok'); b.innerHTML = '<i class="fa-solid fa-trash"></i>'; } }, 3000); return; } estado.slides.splice(i, 1); marcarSujo(); redesenhar(); }
        else if (a === 'sobe' && i > 0) { estado.slides.splice(i - 1, 0, estado.slides.splice(i, 1)[0]); marcarSujo(); redesenhar(); }
        else if (a === 'desce' && i < estado.slides.length - 1) { estado.slides.splice(i + 1, 0, estado.slides.splice(i, 1)[0]); marcarSujo(); redesenhar(); }
        else if (a === 'add-item') { sl.itens = sl.itens || []; sl.itens.push({ data: '', hora: '19:00', nome: '', buyin: '', garantido: '', obs: '' }); marcarSujo(); redesenhar(); }
        else if (a === 'del-item') { sl.itens.splice(+b.getAttribute('data-i'), 1); marcarSujo(); redesenhar(); }
        else if (a === 'sem-img') { sl.imagem = ''; marcarSujo(); redesenhar(); }
        else if (a === 'preset') { estado.cores = clone(PRESETS[+b.getAttribute('data-p')].cores); marcarSujo(); redesenhar(); }
        else if (a === 'prev-prox' || a === 'prev-ant') { if (prev && prev.total()) { prev.ir(prev.atual() + (a === 'prev-prox' ? 1 : -1)); posPrevia(); } }
        else if (a === 'ver') {
            var vis = window.StackVitrineTV ? window.StackVitrineTV.slidesValidos(Object.assign({}, estado), { patrocinadores: window._tvPatrocinadoresAtivos || [] }) : [];
            var pos = vis.findIndex(function (v) { return v.s.id === sl.id; });
            if (pos < 0) toast('ℹ️ Este slide não aparece agora: está desligado, fora do período ou sem conteúdo.');
            else { atualizarPrevia(pos); var bx = document.getElementById(O.p + '-prev-box'); if (bx) bx.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
        }
        else if (a === 'salvar') salvar(b);
    }
    function aoEscolher(ev) {
        var t = ev.target;
        if (t.matches && t.matches('select[data-a="flyer-camp"]') && t.value) { var sl = estado.slides[+t.getAttribute('data-s')]; if (sl) { sl.imagem = t.value; marcarSujo(); redesenhar(); } return; }
        if (t.matches && t.matches('input[type=file][data-up]')) enviarImagem(t);
    }

    function reduzirImagem(file) {
        return new Promise(function (res, rej) {
            var url = URL.createObjectURL(file), img = new Image();
            img.onload = function () {
                var max = 1920, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, max / Math.max(w, h));
                var cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
                var cx = cv.getContext('2d'); cx.fillStyle = '#000'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
                URL.revokeObjectURL(url);
                cv.toBlob(function (b) { b ? res(b) : rej(new Error('falha ao converter')); }, 'image/jpeg', 0.86);
            };
            img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('imagem inválida')); };
            img.src = url;
        });
    }
    async function enviarImagem(input) {
        var file = input.files && input.files[0]; input.value = '';
        var i = +input.getAttribute('data-up'), sl = estado.slides[i], c = clube(), s = sb();
        if (!file || !sl || !c || !s) return;
        if (!/^image\/(png|jpeg|webp)$/.test(file.type)) return toast('⚠️ Use JPG, PNG ou WebP');
        if (file.size > 15 * 1024 * 1024) return toast('⚠️ Imagem muito grande (máx 15 MB)');
        toast('⏳ Enviando imagem…');
        try {
            var blob = await reduzirImagem(file), ts = Date.now(), path = c.id + '/' + O.pasta + '/' + ts + '.jpg';
            var up = await s.storage.from('tv-customizations').upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '3600' });
            if (up.error) throw up.error;
            var pub = s.storage.from('tv-customizations').getPublicUrl(path);
            sl.imagem = (pub && pub.data && pub.data.publicUrl) ? pub.data.publicUrl + '?v=' + ts : '';
            marcarSujo(); redesenhar(); toast('✅ Imagem enviada — lembre de salvar');
        } catch (e) { toast('⚠️ Não foi possível enviar: ' + (e.message || e)); }
    }

    async function salvar(btn) {
        var c = clube(), s = sb(); if (!c || !s || !estado) return;
        var limpo = clone(estado);
        limpo.slides.forEach(function (sl) {
            if (sl.tipo === 'agenda') sl.itens = (sl.itens || []).filter(function (it) { return it && String(it.nome || '').trim() && it.data; });
            ['link', 'qr_link'].forEach(function (k) { if (sl[k]) sl[k] = linkOk(sl[k]); });
        });
        var semData = (estado.slides || []).some(function (sl) { return sl.tipo === 'agenda' && (sl.itens || []).some(function (it) { return it && String(it.nome || '').trim() && !it.data; }); });
        btn.disabled = true;
        try {
            // Lê a configuração atual do banco pra não sobrescrever outras opções do clube
            var r = await s.from('clubes').select('config').eq('id', c.id).maybeSingle();
            if (r.error) throw r.error;
            var base = (r.data && r.data.config) || c.config || {};
            var novo = Object.assign({}, base); novo[O.chave] = limpo;
            var u = await s.from('clubes').update({ config: novo }).eq('id', c.id);
            if (u.error) throw u.error;
            c.config = novo; if (window.sbClube && window.sbClube !== c) window.sbClube.config = novo;
            estado = clone(limpo); sujo = false;
            try { window.logAudit && window.logAudit('CONFIG', O.titulo + ' ' + (limpo.ativo ? 'ligada' : 'desligada') + ' · ' + limpo.slides.length + ' slide(s)'); } catch (_) {}
            if (O.chave === 'vitrine') try { if (typeof window.updateTV === 'function' && window.activeTorneioIdx != null) window.updateTV(window.activeTorneioIdx); } catch (_) {}
            toast('✅ ' + O.titulo + ' salva' + (limpo.ativo ? ' e ligada' : '') + (semData ? ' — torneios da agenda sem data foram ignorados' : ''));
            redesenhar();
        } catch (e) { toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        btn.disabled = false;
    }

    async function carregarFlyersCampanha() {
        var c = clube(), s = sb(); if (!c || !s || flyersCampanha) return;
        try {
            var r = await s.from('convite_flyer_links').select('flyer_url, torneio_nome, criado_em').eq('clube_id', c.id).order('criado_em', { ascending: false }).limit(15);
            flyersCampanha = (r.data || []).filter(function (f) { return f.flyer_url; });
            if (flyersCampanha.length && document.getElementById(O.root) && estado && estado.slides.some(function (sl) { return sl.tipo === 'flyer'; })) redesenhar();
        } catch (_) { flyersCampanha = []; }
    }

    function render() {
        var raiz = document.getElementById(O.root); if (!raiz) return;
        if (O.bloqueado && O.bloqueado()) { raiz.innerHTML = O.htmlBloqueado(); return; }
        if (!estado || !sujo) { estado = clone(cfgSalva() || padrao()); estado.slides = Array.isArray(estado.slides) ? estado.slides : []; estado.cores = estado.cores || clone(PRESETS[0].cores); sujo = false; }
        if (!raiz._vitLigado) {
            raiz._vitLigado = true;
            raiz.addEventListener('input', aoMudar); raiz.addEventListener('change', function (e) { aoMudar(e); aoEscolher(e); });
            raiz.addEventListener('click', aoClicar);
            window.addEventListener('resize', escalarPrevia);
        }
        redesenhar();
        carregarFlyersCampanha();
        if (O.aoAbrir) try { O.aoAbrir(); } catch (_) {}
    }

    return { render: render, payload: payload };
  }

    function sb() { return window.sb || null; }
    function clube() { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } }
    function toast(m) { try { window.showToast(m); } catch (_) { console.log(m); } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function idNovo() { return 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    var vitrine = criarEditor({
        chave: 'vitrine', root: 'cfg-vitrine-root', p: 'vit', pasta: 'vitrine', cheia: false,
        titulo: 'Vitrine do Intervalo', rotuloLigar: 'Ligar no intervalo', rotuloSlides: 'Slides da vitrine', rotuloSalvar: 'Salvar vitrine',
        descricao: 'No intervalo, a TV mostra o tempo e as informações do torneio à esquerda e, à direita, uma vitrine que gira sozinha: agenda de torneios, apoiadores, torneios de parceiros, flyers e QR codes. Vale para a TV do link e para a TV aberta pelo sistema.',
        notaPrevia: 'Os números da coluna da esquerda são de exemplo; na TV aparecem os do torneio.',
        slidesPadrao: function () { return [{ id: idNovo(), tipo: 'agenda', ativo: true, titulo: '', itens: [] }, { id: idNovo(), tipo: 'apoio', ativo: true, titulo: '' }]; }
    });

    // ---------- TV de Divulgação: link próprio, tela cheia, sem relógio ----------
    function linkDivulgacao() {
        if (!window._divSlug) return '';
        // Link curto pra digitar no controle da TV: stackos.com.br/publi/<código> (o /divulgacao/<código> antigo continua valendo)
        var host = /(^|\.)stackos\.com\.br$/i.test(window.location.hostname) ? 'https://stackos.com.br' : window.location.origin;
        return host + '/publi/' + window._divSlug;
    }
    function blocoLink() {
        var u = linkDivulgacao();
        return '<div class="stat-card" style="padding:1rem 1.1rem;margin-bottom:1rem;"><div style="font-weight:700;margin-bottom:.5rem;"><i class="fa-solid fa-link" style="color:var(--gold,#f5d572);"></i> Link da TV de Divulgação</div>' +
            '<div style="display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;">' +
            '<input id="div-link" readonly value="' + esc(u || 'Carregando…') + '" style="flex:1;min-width:16rem;padding:.55rem .65rem;background:#0d0d0f;border:1px solid #27272a;color:#fafafa;border-radius:.4rem;font-size:.85rem;font-family:monospace;">' +
            '<button data-a="div-copiar" style="padding:.5rem .8rem;border-radius:.4rem;font-size:.8rem;cursor:pointer;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;"><i class="fa-solid fa-copy"></i> Copiar</button>' +
            '<button data-a="div-abrir" style="padding:.5rem .8rem;border-radius:.4rem;font-size:.8rem;cursor:pointer;border:1px solid #3f3f46;background:#18181b;color:#e4e4e7;"><i class="fa-solid fa-up-right-from-square"></i> Abrir</button></div>' +
            '<div style="font-size:.72rem;color:#71717a;margin-top:.5rem;line-height:1.5">No navegador da TV basta digitar <b id="div-link-curto" style="color:#e4e4e7">' + esc(u ? u.replace(/^https?:\/\//, '') : '…') + '</b> (sem https e sem www). Abra este link na TV que vai ficar só com divulgação. É separado do link da TV do torneio: não mostra relógio nem blinds. ' +
            'Com <b>um slide só</b>, a imagem fica fixa; com vários, eles giram. Um flyer <b>sem título</b> ocupa a tela inteira. Depois de salvar, a TV atualiza sozinha em até 1 minuto. ' +
            'Se você clicar em "Regenerar URL" na aba TV Pública, este link também muda.</div></div>';
    }
    function carregarSlug() {
        var c = clube(), s = sb(); if (!c || !s) return;
        s.rpc('obter_tv_slug', { p_clube_id: c.id }).then(function (r) {
            var slug = r && !r.error && r.data;
            var el = document.getElementById('div-link');
            if (slug) { window._divSlug = slug; if (el) el.value = linkDivulgacao(); var cu = document.getElementById('div-link-curto'); if (cu) cu.textContent = linkDivulgacao().replace(/^https?:\/\//, ''); }
            else if (el) el.value = 'Gere primeiro o link na aba TV Pública (Configurações › TV Pública).';
        }, function () {});
    }
    document.addEventListener('click', function (ev) {
        var b = ev.target.closest && ev.target.closest('[data-a="div-copiar"],[data-a="div-abrir"]'); if (!b) return;
        ev.preventDefault();
        var u = linkDivulgacao(); if (!u) return toast('⚠️ Link ainda não disponível. Gere o link na aba TV Pública.');
        if (b.getAttribute('data-a') === 'div-abrir') { window.open(u, '_blank'); return; }
        var ok = function () { toast('✓ Link da TV de Divulgação copiado!'); };
        try { navigator.clipboard.writeText(u).then(ok, function () { var el = document.getElementById('div-link'); if (el) { el.select(); document.execCommand('copy'); ok(); } }); }
        catch (_) { var el = document.getElementById('div-link'); if (el) { el.select(); document.execCommand('copy'); ok(); } }
    });
    var divulgacao = criarEditor({
        chave: 'divulgacao', root: 'cfg-divulgacao-root', p: 'div', pasta: 'divulgacao', cheia: true,
        titulo: 'TV de Divulgação', rotuloLigar: 'Ligar TV de Divulgação', rotuloSlides: 'Slides da TV de Divulgação', rotuloSalvar: 'Salvar TV de Divulgação', rotuloColuna: 'Detalhes',
        descricao: 'Um link à parte para uma TV que fica só com divulgação, em tela cheia: uma imagem fixa (jackpot acumulado, promoção, cardápio) ou vários slides girando — agenda, apoiadores, torneios de parceiros, flyers e QR codes. Não mostra relógio nem informações do torneio.',
        notaPrevia: '',
        extraTopo: blocoLink,
        bloqueado: function () { return typeof window.hasFeature === 'function' && !window.hasFeature('multi_tv'); },
        htmlBloqueado: function () {
            return '<div style="max-width:720px;"><h2 style="font-size:1.4rem;font-weight:800;color:#fff;margin-bottom:.5rem;">TV de Divulgação</h2>' +
                '<div class="stat-card" style="padding:1.2rem;color:#a1a1aa;font-size:.9rem;line-height:1.5;"><i class="fa-solid fa-lock" style="color:#a78bfa;"></i> A TV de Divulgação usa o link da TV Pública, que faz parte do plano premium.</div></div>';
        },
        aoAbrir: carregarSlug,
        slidesPadrao: function () { return [{ id: idNovo(), tipo: 'flyer', ativo: true, titulo: '' }]; }
    });

    window.StackVitrine = { render: vitrine.render, payload: vitrine.payload };
    window.StackDivulgacao = { render: divulgacao.render };
})();
