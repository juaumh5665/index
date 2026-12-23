/* StackOS — Publicidade nas TVs (telas do app)
   Painel de admin (?admin=1) → Publicidade: campanhas da StackOS, chave geral, adicional por clube e relatório.
   Configurações → Publicidade na TV: anúncios do próprio clube (adicional). A aba fica ESCONDIDA até o clube
   ter o adicional ou o super admin ligar o cadeado.
   Não mexe em torneio, caixa, rake ou financeiro. O desenho dos anúncios fica em stackos-publicidade-tv.js.
   window.StackPublicidade = { admin, clube, payload, exibiu } */
(function () {
    'use strict';
    if (window.StackPublicidade) return;
    var WHATS = '5546999195950';
    function db() { try { return (typeof sb !== 'undefined' && sb) || window.sb || null; } catch (_) { return window.sb || null; } }
    function clubeAtual() { try { return (typeof sbClube !== 'undefined' && sbClube) || null; } catch (_) { return null; } }
    function toast(m) { try { window.showToast(m); } catch (_) { try { showToast(m); } catch (e) { console.log(m); } } }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
    function P() { return window.PublicidadeTV; }
    function hoje() { return new Date().toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }); }
    function dm(d) { return d ? String(d).slice(0, 10).split('-').reverse().join('/') : ''; }
    function num(n) { return Number(n || 0).toLocaleString('pt-BR'); }
    function periodo(a) { return a.inicio && a.fim ? dm(a.inicio) + ' a ' + dm(a.fim) : a.inicio ? 'Desde ' + dm(a.inicio) : a.fim ? 'Até ' + dm(a.fim) : 'Sem prazo'; }
    function situacao(a) { var h = hoje(); if (a.fim && a.fim < h) return ['Terminou', '#a1a1aa']; if (!a.ativo) return ['Desligado', '#a1a1aa']; if (a.inicio && a.inicio > h) return ['Começa em ' + dm(a.inicio), '#fbbf24']; return ['Ligado', '#4ade80']; }

    // ---------- estilos ----------
    function estilos() {
        if (document.getElementById('sp-css')) return;
        var s = document.createElement('style'); s.id = 'sp-css';
        s.textContent = '.sp{display:grid;gap:1.25rem;font-size:.88rem;line-height:1.5}.sp h2{font-size:1.4rem;font-weight:800;margin:0;color:#fff}.sp h3{font-size:1rem;font-weight:700;margin:0;color:#fff}.sp p{margin:0;color:#a1a1aa;max-width:680px}' +
            '.sp .c{background:#18181b;border:1px solid #27272a;border-radius:.75rem;padding:1.1rem 1.2rem}.sp .l{display:flex;gap:1rem;align-items:center;justify-content:space-between;flex-wrap:wrap}' +
            '.sp button.b{min-height:40px;padding:0 .9rem;border-radius:.5rem;border:1px solid #3f3f46;background:#1f1f23;color:#fafafa;font-weight:600;font-size:.83rem;cursor:pointer;font-family:inherit}.sp button.b.o{background:#f5c542;border-color:#f5c542;color:#1a1400}.sp button.b.v{border-color:#7f1d1d;color:#fca5a5}.sp button.b:disabled{opacity:.5;cursor:default}' +
            '.sp input:not([type=checkbox]):not([type=color]),.sp select{min-height:42px;width:100%;box-sizing:border-box;background:#0f0f12;border:1px solid #3f3f46;border-radius:.5rem;color:#fafafa;padding:0 .7rem;font-size:.9rem;font-family:inherit;color-scheme:dark}.sp input[type=color]{width:100%;height:42px;background:#0f0f12;border:1px solid #3f3f46;border-radius:.5rem;padding:4px;box-sizing:border-box}' +
            '.sp label.f{display:grid;gap:.3rem;font-size:.8rem;font-weight:600;color:#d4d4d8}.sp .g2{display:grid;grid-template-columns:1fr 1fr;gap:.7rem}.sp .ck{display:flex;align-items:center;gap:.55rem;min-height:34px;cursor:pointer;color:#e4e4e7}.sp .ck input{width:18px;height:18px;accent-color:#f5c542;flex:none}' +
            '.sp .sw{width:46px;height:40px;border:0;background:none;padding:0;position:relative;cursor:pointer;flex:none}.sp .sw::before{content:"";position:absolute;left:0;right:0;top:8px;bottom:8px;border-radius:99px;background:#3f3f46}.sp .sw::after{content:"";position:absolute;top:11px;left:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:left .2s}.sp .sw[aria-checked=true]::before{background:#16a34a}.sp .sw[aria-checked=true]::after{left:25px}' +
            '.sp .ad{display:grid;grid-template-columns:60px minmax(0,1.4fr) minmax(0,1.2fr) auto;gap:1rem;align-items:center;padding:.75rem .9rem}.sp .mini{width:60px;height:60px;border-radius:.6rem;display:grid;place-items:center;overflow:hidden;flex:none}.sp .mini svg{width:42px!important;height:42px!important;animation:none!important}.sp .mini img{width:100%;height:100%;object-fit:cover}.sp small{display:block;color:#a1a1aa;font-size:.8rem}.sp .tg{font-size:.76rem;font-weight:700;white-space:nowrap}' +
            '.sp .bar{display:grid;grid-template-columns:minmax(90px,170px) 1fr 60px;gap:.8rem;align-items:center;margin-top:.6rem}.sp .bar i{display:block;height:13px;border-radius:4px;background:#a78bfa;min-width:2px}.sp .bar b{text-align:right}' +
            '.sp .tb{width:100%;border-collapse:collapse;min-width:620px}.sp .tb th{text-align:left;font-size:.78rem;color:#a1a1aa;font-weight:600;padding:.4rem .5rem}.sp .tb td{border-top:1px solid #27272a;padding:.35rem .5rem;vertical-align:middle}' +
            '.sp-tv{position:relative;overflow:hidden;border-radius:.5rem;background:#000;width:100%;padding-top:56.25%}.sp-tv>.pb{position:absolute;left:0;top:0;width:100%;height:100%}' +
            '.sp-jogo{position:absolute;right:0;top:0;width:100%;height:100%;transform-origin:100% 0;transition:transform .9s cubic-bezier(.6,0,.2,1);background:radial-gradient(circle at 50% 40%,#17654a,#0a3325 70%);color:#fff;text-align:center}.sp-jogo b{font-weight:400;display:block}' +
            '.sp-col,.sp-fx{position:absolute;overflow:hidden;transition:transform .9s cubic-bezier(.6,0,.2,1)}.sp-col{left:0;top:0;width:24.05%;height:100%;transform:translateX(-101%)}.sp-fx{left:24%;right:0;bottom:0;height:24.05%;transform:translateY(101%)}.sp-L .sp-jogo{transform:scale(.76)}.sp-L .sp-col,.sp-L .sp-fx{transform:none}' +
            '.sp-pa{position:absolute;inset:0;opacity:0;transition:opacity .5s;display:flex;background:#050505}.sp-P .sp-pa{opacity:1}.sp-pc{width:31.5%;background:linear-gradient(#2b2b2b,#161616);border-right:.35em solid #e8c766;color:#e8c766;text-align:center;padding-top:3em}.sp-pc b{display:block;font-weight:400;font-size:12em;line-height:1.05}.sp-pc i{font-style:normal;font-size:3.8em}.sp-pa>.x{flex:1;position:relative;overflow:hidden}' +
            '#sp-dlg{position:fixed;inset:0;background:rgba(0,0,0,.75);z-index:100000;overflow:auto;padding:1rem;display:flex;align-items:flex-start;justify-content:center}#sp-dlg>form{background:#111113;border:1px solid #3f3f46;border-radius:1rem;padding:1.3rem;width:min(960px,100%);display:grid;grid-template-columns:1fr 1.15fr;gap:1.3rem;margin:auto 0;color:#fafafa}#sp-dlg .t{grid-column:1/-1}' +
            '@media(max-width:760px){.sp .ad{grid-template-columns:60px 1fr}.sp .ad>:nth-child(3),.sp .ad>:nth-child(4){grid-column:1/-1}#sp-dlg>form{grid-template-columns:1fr}}';
        document.head.appendChild(s);
    }
    function mini(a) { return '<div class="mini" style="' + P().fundo(a) + '">' + (a.imagem_url ? '<img src="' + esc(a.imagem_url) + '" alt="">' : P().icone(a)) + '</div>'; }
    function sw(ligado, attrs, nome) { return '<button type="button" class="sw" role="switch" aria-checked="' + !!ligado + '" aria-label="' + esc(nome) + '" ' + attrs + '></button>'; }

    // ---------- prévia (TV de mentira) ----------
    function previa(host) {
        P().css();
        host.innerHTML = '<div class="sp-tv"><div class="pb"><div class="sp-jogo"><b style="font-size:4.6em;margin-top:.5em">10K DO CLUBE</b><b data-r style="font-size:20em;color:#ffd21f;line-height:1.05">09:05</b><b style="font-size:7em">400 / 800</b><b style="font-size:2.2em;color:#cfe9dd;margin-top:.5em">PRÓXIMO: 500 / 1.000</b></div><div class="sp-col"></div><div class="sp-fx"></div>' +
            '<div class="sp-pa"><div class="sp-pc"><i>INTERVALO</i><b data-p>14:00</b><i style="font-size:2em;color:#fff">PRÓXIMO NÍVEL</i><b style="font-size:4em">600 / 1.200</b></div><div class="x"></div></div></div></div>';
        var pb = host.querySelector('.pb'), modo = 'L', an = null, j = 545, p = 840, ro;
        function esc_() { pb.style.fontSize = (host.clientWidth / 100) + 'px'; }
        esc_(); try { ro = new ResizeObserver(esc_); ro.observe(host); } catch (_) {}
        var iv = setInterval(function () { if (!host.isConnected) { clearInterval(iv); if (ro) ro.disconnect(); return; } var f = function (n) { return String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0'); }; j = j > 61 ? j - 1 : 545; p = p > 1 ? p - 1 : 840; host.querySelector('[data-r]').textContent = f(j); host.querySelector('[data-p]').textContent = f(p); }, 1000);
        function pinta() {
            if (!an) return; var c = host.querySelector('.sp-col'), f = host.querySelector('.sp-fx'), x = host.querySelector('.x'), st = P().fundo(an);
            c.style.cssText = f.style.cssText = x.style.cssText = st; c.innerHTML = P().htmlColuna(an); f.innerHTML = P().htmlFaixa(an); x.innerHTML = P().htmlCheio(an); P().qrs(host); P().ajustar(f);
        }
        return { anuncio: function (a) { an = a; pinta(); }, modo: function (m) { modo = m; pb.className = 'pb' + (m === 'L' ? ' sp-L' : m === 'P' ? ' sp-P' : ''); } };
    }

    // ---------- editor (campanha da StackOS ou anúncio do clube) ----------
    var LADO = 1600;
    function reduzir(file) {   // limita o tamanho; mantém PNG (transparência) quando já é leve
        return new Promise(function (res, rej) {
            if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) return rej(new Error('Use uma imagem PNG, JPG ou WebP'));
            var u = URL.createObjectURL(file), im = new Image();
            im.onload = function () {
                var k = Math.min(1, LADO / Math.max(im.naturalWidth, im.naturalHeight));
                if (k === 1 && file.size < 600000) { URL.revokeObjectURL(u); return res(file); }
                var c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
                c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u);
                var tipo = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/webp';
                c.toBlob(function (b) { b ? res(b) : rej(new Error('Não consegui ler a imagem')); }, tipo, 0.88);
            };
            im.onerror = function () { URL.revokeObjectURL(u); rej(new Error('Não consegui ler a imagem')); }; im.src = u;
        });
    }
    async function subir(blob) {
        var c = clubeAtual(); if (!c || !c.id) throw new Error('Clube não carregado');
        var ext = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' }[blob.type] || 'jpg';
        var path = c.id + '/publicidade/' + Date.now() + Math.random().toString(36).slice(2, 6) + '.' + ext;
        var r = await db().storage.from('tv-customizations').upload(path, blob, { upsert: false, contentType: blob.type, cacheControl: '31536000' });
        if (r.error) throw r.error;
        var u = db().storage.from('tv-customizations').getPublicUrl(path);
        return u && u.data && u.data.publicUrl;
    }
    function editor(a, o) {   // o: { stackos, clubes, soVer, aoSalvar }
        estilos(); fechar();
        var novo = !a.id, blob = null, blobUrl = '', imgAtual = a.imagem_url || '', salvando = false;
        var d = document.createElement('div'); d.id = 'sp-dlg'; d.className = 'sp';
        var todos = !a.clubes;
        d.innerHTML = '<form autocomplete="off"><div class="t l"><h2>' + (o.soVer ? 'Experimente um anúncio' : (novo ? (o.stackos ? 'Nova campanha' : 'Novo anúncio') : 'Editar ' + esc(a.nome))) + '</h2><button type="button" class="b" data-x>Fechar</button></div>' +
            '<div style="display:grid;gap:.8rem;align-content:start"><label class="f">Marca<input id="sp-nome" maxlength="30" required></label><label class="f"><span style="display:flex;justify-content:space-between">Frase do anúncio<span id="sp-cont" style="color:#a1a1aa;font-weight:500"></span></span><input id="sp-frase" maxlength="45" placeholder="Ex.: 10% de desconto para jogadores"></label>' +
            '<div class="g2"><label class="f">Categoria<select id="sp-cat">' + P().CATEGORIAS.map(function (c) { return '<option>' + esc(c) + '</option>'; }).join('') + '</select></label><label class="f">Cor de fundo<input id="sp-cor" type="color"></label></div>' +
            '<label class="f">Link do QR code (opcional)<input id="sp-link" maxlength="400" placeholder="Site, Instagram ou WhatsApp"></label>' +
            (o.soVer ? '' : '<div class="g2"><label class="f">Começa<input id="sp-ini" type="date"></label><label class="f">Termina<input id="sp-fim" type="date"></label></div>' +
            '<div><label class="ck"><input type="checkbox" id="sp-L"> Moldura em L durante o jogo</label><label class="ck"><input type="checkbox" id="sp-P"> Tela no intervalo</label></div>') +
            (o.stackos ? '<div><label class="ck"><input type="checkbox" id="sp-todos"' + (todos ? ' checked' : '') + '> Todos os clubes, inclusive os que entrarem depois</label><div id="sp-cl" style="max-height:150px;overflow:auto;padding-left:.3rem">' + o.clubes.map(function (c) { return '<label class="ck"><input type="checkbox" value="' + c.id + '"' + (!todos && a.clubes.indexOf(c.id) >= 0 ? ' checked' : '') + '> ' + esc(c.nome) + '</label>'; }).join('') + '</div></div>' : '') + '</div>' +
            '<div style="display:grid;gap:.7rem;align-content:start"><div class="l"><h3>Prévia na TV</h3><div style="display:flex;gap:.4rem"><button type="button" class="b" data-m="L">Moldura</button><button type="button" class="b" data-m="P">Intervalo</button></div></div><div id="sp-pv"></div>' +
            '<label class="f">Arte ou logo da marca (opcional)<input id="sp-img" type="file" accept="image/png,image/jpeg,image/webp" style="padding:.55rem"></label><div class="l"><small style="flex:1">Sem arte, o sistema monta o anúncio com a marca, a frase e a cor.</small><button type="button" class="b" data-semimg>Tirar arte</button></div></div>' +
            '<div class="t l" style="justify-content:flex-end">' + (!novo && !o.soVer ? '<button type="button" class="b v" data-del style="margin-right:auto">Excluir</button>' : '') + (o.soVer ? '<button type="button" class="b o" data-quero>Quero contratar</button>' : '<button class="b o" data-ok>Salvar</button>') + '</div></form>';
        document.body.appendChild(d);
        var $ = function (i) { return d.querySelector('#sp-' + i); };
        $('nome').value = a.nome || ''; $('frase').value = a.frase || ''; $('cat').value = P().CATEGORIAS.indexOf(a.categoria) >= 0 ? a.categoria : 'Outros'; $('cor').value = a.cor || '#1d4ed8'; $('link').value = a.link || '';
        if (!o.soVer) { $('ini').value = a.inicio || ''; $('fim').value = a.fim || ''; $('L').checked = a.moldura !== false; $('P').checked = a.intervalo !== false; }
        var pv = previa($('pv')), tq = null;
        function link() { var l = $('link').value.trim(); return !l ? null : /^https?:\/\//i.test(l) ? l : 'https://' + l.replace(/^\/+/, ''); }
        function atual() { return { nome: $('nome').value.trim() || 'Sua marca', frase: $('frase').value.trim(), categoria: $('cat').value, cor: $('cor').value, link: link(), imagem_url: blobUrl || imgAtual || null }; }
        function pinta() { pv.anuncio(atual()); $('cont').textContent = $('frase').value.length + '/45'; d.querySelector('[data-semimg]').hidden = !(blobUrl || imgAtual); var cl = $('cl'); if (cl) cl.style.display = $('todos').checked ? 'none' : 'block'; }
        function modo(m) { pv.modo(m); d.querySelectorAll('[data-m]').forEach(function (b) { b.classList.toggle('o', b.dataset.m === m); }); }
        pinta(); setTimeout(function () { modo('L'); }, 350);
        d.oninput = function () { $('cont').textContent = $('frase').value.length + '/45'; clearTimeout(tq); tq = setTimeout(pinta, 250); };
        $('img').onchange = async function (e) { var f = e.target.files[0]; if (!f) return; try { blob = await reduzir(f); if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = URL.createObjectURL(blob); pinta(); } catch (er) { toast('⚠️ ' + er.message); e.target.value = ''; } };
        d.onclick = async function (e) {
            var b = e.target.closest('button'); if (!b) return;
            if (b.hasAttribute('data-x')) return fechar();
            if (b.dataset.m) return modo(b.dataset.m);
            if (b.hasAttribute('data-semimg')) { blob = null; if (blobUrl) URL.revokeObjectURL(blobUrl); blobUrl = ''; imgAtual = ''; $('img').value = ''; return pinta(); }
            if (b.hasAttribute('data-quero')) return contratar();
            if (b.hasAttribute('data-del')) {
                if (!confirm('Excluir "' + a.nome + '"?\n\nAs exibições dele também saem do relatório. Para só parar de mostrar, desligue o anúncio.')) return;
                var r = await db().from('pub_anuncios').delete().eq('id', a.id).select('id');
                if (r.error || !r.data || !r.data.length) return toast('⚠️ Não consegui excluir');
                toast('✓ Excluído'); fechar(); o.aoSalvar();
            }
        };
        d.querySelector('form').onsubmit = async function (e) {
            e.preventDefault(); if (salvando || o.soVer) return;
            var x = atual(), ok = d.querySelector('[data-ok]'); x.nome = $('nome').value.trim(); x.frase = x.frase || null;
            x.inicio = $('ini').value || null; x.fim = $('fim').value || null; x.moldura = $('L').checked; x.intervalo = $('P').checked;
            if (!x.nome) return toast('⚠️ Informe a marca');
            if (!x.moldura && !x.intervalo) return toast('⚠️ Escolha onde o anúncio aparece');
            if (x.inicio && x.fim && x.fim < x.inicio) return toast('⚠️ A data final é antes da inicial');
            if (o.stackos) { x.clubes = $('todos').checked ? null : Array.prototype.map.call($('cl').querySelectorAll(':checked'), function (c) { return c.value; }); if (x.clubes && !x.clubes.length) return toast('⚠️ Escolha pelo menos um clube'); }
            salvando = true; ok.disabled = true; ok.textContent = 'Salvando…';
            try {
                x.imagem_url = blob ? await subir(blob) : (imgAtual || null); x.atualizado_em = new Date().toISOString();
                var q; if (novo) { x.origem = o.stackos ? 'stackos' : 'clube'; x.clube_id = o.stackos ? null : clubeAtual().id; x.ativo = !o.stackos; q = await db().from('pub_anuncios').insert(x).select('id'); }
                else q = await db().from('pub_anuncios').update(x).eq('id', a.id).select('id');
                if (q.error) throw q.error; if (!q.data || !q.data.length) throw new Error('O sistema não aceitou a gravação');
                toast(novo && o.stackos ? '✓ Campanha salva, ainda desligada' : '✓ Anúncio salvo'); fechar(); o.aoSalvar();
            } catch (er) { toast('⚠️ Não salvou: ' + (er.message || er)); salvando = false; ok.disabled = false; ok.textContent = 'Salvar'; }
        };
    }
    function fechar() { var d = document.getElementById('sp-dlg'); if (d) d.remove(); }
    function contratar() {
        var c = clubeAtual();
        window.open('https://wa.me/' + WHATS + '?text=' + encodeURIComponent('Olá! Quero saber mais sobre o adicional de publicidade na TV' + (c && c.nome ? ' para o clube ' + c.nome : '') + '.'), '_blank');
    }
    async function ligar(a, aoFim) {
        var h = hoje(); if (!a.ativo && a.fim && a.fim < h) return toast('⚠️ O prazo terminou. Edite a data final antes de ligar.');
        var r = await db().from('pub_anuncios').update({ ativo: !a.ativo, atualizado_em: new Date().toISOString() }).eq('id', a.id).select('id');
        if (r.error || !r.data || !r.data.length) return toast('⚠️ Não consegui salvar'); aoFim();
    }

    // ==================== PAINEL DE ADMIN ====================
    var A = null, rel = { id: '', mes: '' };
    async function admin() {
        estilos(); var root = document.getElementById('admin-publicidade-root'); if (!root) return;
        if (!A) root.innerHTML = '<div class="sp"><p>Carregando…</p></div>';
        try {
            var s = db(), r = await Promise.all([s.from('pub_config').select('*').eq('id', 1).maybeSingle(), s.from('pub_anuncios').select('*').eq('origem', 'stackos').order('criado_em', { ascending: true }), s.from('pub_clube').select('*'), s.rpc('listar_clubes_admin'), s.from('pub_exibicoes').select('anuncio_id, clube_id, dia, qtd').gte('dia', hoje().slice(0, 4) - 1 + '-01-01')]);
            for (var i = 0; i < r.length; i++) if (r[i].error) throw r[i].error;
            var vis = {}, cl = (r[3].data || []).filter(function (c) { if (vis[c.id]) return false; vis[c.id] = 1; return true; });
            A = { cfg: r[0].data || {}, ads: r[1].data || [], pc: {}, clubes: cl.sort(function (a, b) { return String(a.nome).localeCompare(b.nome); }), ex: r[4].data || [] };
            (r[2].data || []).forEach(function (x) { A.pc[x.clube_id] = x; });
            pintaAdmin(root);
        } catch (e) { console.error('[PUBLICIDADE]', e); root.innerHTML = '<div class="sp"><div class="c"><p>Não consegui carregar: ' + esc(e.message || e) + '</p></div></div>'; }
    }
    function nomeClube(id) { var c = A.clubes.filter(function (x) { return x.id === id; })[0]; return c ? c.nome : 'Clube removido'; }
    function pintaAdmin(root) {
        var g = A.cfg, mes = hoje().slice(0, 7), total = {};
        A.ex.forEach(function (e) { if (String(e.dia).slice(0, 7) === mes) total[e.anuncio_id] = (total[e.anuncio_id] || 0) + e.qtd; });
        var testando = A.clubes.filter(function (c) { return (A.pc[c.id] || {}).teste; });
        root.innerHTML = '<div class="sp"><div class="l"><div><h2>Publicidade nas TVs</h2><p>Só você vê esta aba. Nada aparece nas TVs enquanto a chave geral estiver desligada.</p></div><button class="b o" data-a="novo">Nova campanha</button></div>' +
            '<div class="c" style="display:grid;gap:.6rem"><div class="l"><div style="flex:1;min-width:240px"><h3>Exibir anúncios nas TVs</h3><small>' + (g.ligado ? 'Ligado: as campanhas e os anúncios dos clubes estão no ar.' : 'Desligado em todos os clubes.' + (testando.length ? ' Em teste só em: ' + esc(testando.map(function (c) { return c.nome; }).join(', ')) + '.' : '')) + '</small></div>' + sw(g.ligado, 'data-a="g-ligado"', 'Exibir anúncios nas TVs') + '</div>' +
            '<div class="l" style="border-top:1px solid #27272a;padding-top:.6rem"><div style="flex:1;min-width:240px"><h3>Mostrar o cadeado aos clubes</h3><small>' + (g.cadeado_visivel ? 'Os clubes sem o adicional veem a aba com cadeado e podem experimentar a prévia.' : 'Os clubes sem o adicional não sabem que a aba existe.') + '</small></div>' + sw(g.cadeado_visivel, 'data-a="g-cadeado_visivel"', 'Mostrar o cadeado aos clubes') + '</div>' +
            '<div style="border-top:1px solid #27272a;padding-top:.8rem;display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:.7rem;align-items:end"><label class="f">Preço do adicional (R$/mês)<input id="sp-g-preco" inputmode="decimal" placeholder="A definir" value="' + (g.preco_adicional != null ? String(g.preco_adicional).replace('.', ',') : '') + '"></label><label class="f">Um anúncio a cada<select id="sp-g-min">' + op([10, 15, 20, 30, 45, 60], g.minutos, ' minutos') + '</select></label><label class="f">Duração na tela<select id="sp-g-seg">' + op([10, 12, 15, 20, 30], g.segundos, ' segundos') + '</select></label><button class="b" data-a="g-salvar">Salvar</button></div><small>O tempo daqui vale para os clubes sem o adicional. Quem tem o adicional escolhe o próprio.</small></div>' +
            '<h3>Suas campanhas</h3>' + (A.ads.length ? A.ads.map(function (a) { var s = situacao(a); return '<div class="c ad">' + mini(a) + '<div><h3>' + esc(a.nome) + '</h3><small>' + esc(a.categoria) + ' · ' + periodo(a) + '</small></div><div><small>' + [a.moldura && 'Moldura em L', a.intervalo && 'Intervalo'].filter(Boolean).join(' e ') + ' · ' + (a.clubes ? a.clubes.length + (a.clubes.length === 1 ? ' clube' : ' clubes') : 'Todos os clubes') + '</small><small>' + num(total[a.id]) + ' exibições neste mês</small></div><div class="l" style="gap:.5rem"><span class="tg" style="color:' + s[1] + '">' + s[0] + '</span><button class="b" data-a="ed" data-id="' + a.id + '">Editar</button>' + sw(a.ativo, 'data-a="on" data-id="' + a.id + '"', 'Ligar ' + a.nome) + '</div></div>'; }).join('') : '<div class="c"><p>Nenhuma campanha ainda. Crie uma quando fechar o primeiro contrato. Ela nasce desligada.</p></div>') +
            '<div class="c"><h3>Clubes</h3><p style="margin:.2rem 0 .6rem">O <b>adicional</b> libera o clube a vender os anúncios dele. <b>Teste</b> mostra os anúncios só nesse clube, a cada 2 minutos, mesmo com a chave geral desligada, e não conta no relatório.</p><div style="overflow-x:auto"><table class="tb"><thead><tr><th>Clube</th><th>Adicional</th><th>Vale até (opcional)</th><th>Meus anúncios</th><th>Teste</th></tr></thead><tbody>' +
            A.clubes.map(function (c) { var p = A.pc[c.id] || {}, venc = p.adicional && p.adicional_ate && p.adicional_ate < hoje(); return '<tr><td><b>' + esc(c.nome) + '</b>' + (venc ? '<small style="color:#fbbf24">Adicional vencido</small>' : '') + '</td><td>' + sw(p.adicional, 'data-a="c-adicional" data-id="' + c.id + '"', 'Adicional ' + c.nome) + '</td><td><input type="date" data-ate="' + c.id + '" value="' + (p.adicional_ate || '') + '" style="max-width:170px"' + (p.adicional ? '' : ' disabled') + ' aria-label="Vale até"></td><td>' + sw(p.aceita_stackos !== false, 'data-a="c-aceita_stackos" data-id="' + c.id + '"', 'Meus anúncios em ' + c.nome) + '</td><td>' + sw(p.teste, 'data-a="c-teste" data-id="' + c.id + '"', 'Teste em ' + c.nome) + '</td></tr>'; }).join('') + '</tbody></table></div></div>' +
            '<div class="c" id="sp-rel"></div></div>';
        relatorio(root.querySelector('#sp-rel'), A.ads, A.ex, nomeClube, 'Relatório para o patrocinador', 'por clube');
        root.onclick = cliqueAdmin;
        root.onchange = function (e) { var t = e.target; if (t.dataset.ate) salvarClube(t.dataset.ate, { adicional_ate: t.value || null }); };
    }
    function op(l, v, txt) { if (l.indexOf(Number(v)) < 0 && v) l = l.concat([Number(v)]).sort(function (a, b) { return a - b; }); return l.map(function (n) { return '<option value="' + n + '"' + (n === Number(v || 15) ? ' selected' : '') + '>' + n + txt + '</option>'; }).join(''); }
    async function salvarClube(id, x) {
        x.clube_id = id; x.atualizado_em = new Date().toISOString();
        var r = await db().from('pub_clube').upsert(x, { onConflict: 'clube_id' }).select('clube_id');
        if (r.error || !r.data || !r.data.length) toast('⚠️ Não consegui salvar'); else toast('✓ Salvo'); estadoEm = ''; ver(); admin();
    }
    async function salvarCfg(x) {
        x.atualizado_em = new Date().toISOString(); var r = await db().from('pub_config').update(x).eq('id', 1).select('id');
        if (r.error || !r.data || !r.data.length) toast('⚠️ Não consegui salvar'); else toast('✓ Salvo'); estadoEm = ''; ver(); admin();
    }
    function cliqueAdmin(e) {
        var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a, ad = A.ads.filter(function (x) { return x.id === b.dataset.id; })[0], x = {};
        if (a === 'novo') return editor({ inicio: hoje() }, { stackos: true, clubes: A.clubes, aoSalvar: admin });
        if (a === 'ed') return editor(ad, { stackos: true, clubes: A.clubes, aoSalvar: admin });
        if (a === 'on') return ligar(ad, admin);
        if (a === 'g-ligado') {
            if (!A.cfg.ligado) { var n = A.ads.filter(function (k) { return situacao(k)[0] === 'Ligado'; }).length; if (!confirm('Ligar os anúncios nas TVs?\n\nCampanhas suas ligadas agora: ' + n + '. Elas começam a aparecer nos clubes em até 5 minutos.')) return; }
            return salvarCfg({ ligado: !A.cfg.ligado });
        }
        if (a === 'g-cadeado_visivel') return salvarCfg({ cadeado_visivel: !A.cfg.cadeado_visivel });
        if (a === 'g-salvar') {
            var t = document.getElementById('sp-g-preco').value.trim(), v = t === '' ? null : Number(t.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'));
            if (v !== null && (!isFinite(v) || v < 0 || v > 99999)) return toast('⚠️ Preço inválido. Ex.: 99,00');
            return salvarCfg({ preco_adicional: v, minutos: Number(document.getElementById('sp-g-min').value), segundos: Number(document.getElementById('sp-g-seg').value) });
        }
        if (a.slice(0, 2) === 'c-') { var k = a.slice(2), p = A.pc[b.dataset.id] || {}; x[k] = k === 'aceita_stackos' ? p.aceita_stackos === false : !p[k]; return salvarClube(b.dataset.id, x); }
    }
    // Relatório: exibições do mês, por clube (admin) ou por dia (clube)
    function relatorio(el, ads, ex, rotulo, titulo, por) {
        if (!ads.length) { el.innerHTML = '<h3>' + titulo + '</h3><p>Aparece aqui quando o primeiro anúncio for exibido.</p>'; return; }
        var meses = {}; meses[hoje().slice(0, 7)] = 1; ex.forEach(function (e) { meses[String(e.dia).slice(0, 7)] = 1; }); meses = Object.keys(meses).sort().reverse();
        if (!ads.some(function (a) { return a.id === rel.id; })) rel.id = ads[0].id; if (meses.indexOf(rel.mes) < 0) rel.mes = meses[0];
        var soma = {}; ex.forEach(function (e) { if (e.anuncio_id === rel.id && String(e.dia).slice(0, 7) === rel.mes) { var k = por === 'por dia' ? dm(e.dia).slice(0, 5) : rotulo(e.clube_id); soma[k] = (soma[k] || 0) + e.qtd; } });
        var ks = Object.keys(soma); if (por === 'por dia') ks.sort(function (a, b) { return a.slice(0, 2) - b.slice(0, 2); }); else ks.sort(function (a, b) { return soma[b] - soma[a]; });
        var mx = Math.max.apply(0, ks.map(function (k) { return soma[k]; }).concat([1])), tt = ks.reduce(function (n, k) { return n + soma[k]; }, 0);
        el.innerHTML = '<div class="l"><div><h3>' + titulo + '</h3><small>Exibições no mês, ' + por + '</small></div><div style="display:flex;gap:.5rem;flex-wrap:wrap"><select data-r="id" style="width:auto" aria-label="Anúncio">' + ads.map(function (a) { return '<option value="' + a.id + '"' + (a.id === rel.id ? ' selected' : '') + '>' + esc(a.nome) + '</option>'; }).join('') + '</select><select data-r="mes" style="width:auto" aria-label="Mês">' + meses.map(function (m) { return '<option value="' + m + '"' + (m === rel.mes ? ' selected' : '') + '>' + m.split('-').reverse().join('/') + '</option>'; }).join('') + '</select>' + (tt ? '<button class="b" data-copia>Copiar resumo</button>' : '') + '</div></div>' +
            (tt ? ks.map(function (k) { return '<div class="bar"><span>' + esc(k) + '</span><i style="width:' + soma[k] / mx * 100 + '%"></i><b>' + num(soma[k]) + '</b></div>'; }).join('') + '<p style="margin-top:.8rem;color:#fff"><b>Total: ' + num(tt) + ' exibições</b></p>' : '<p style="margin-top:.7rem">Nenhuma exibição neste mês.</p>');
        el.onchange = function (e) { if (e.target.dataset.r) { e.stopPropagation(); rel[e.target.dataset.r] = e.target.value; relatorio(el, ads, ex, rotulo, titulo, por); } };
        var cp = el.querySelector('[data-copia]'); if (cp) cp.onclick = function () {
            var a = ads.filter(function (x) { return x.id === rel.id; })[0], t = '*' + a.nome + '*\nExibições na TV em ' + rel.mes.split('-').reverse().join('/') + '\n\n' + ks.map(function (k) { return k + ': ' + num(soma[k]); }).join('\n') + '\n\nTotal: ' + num(tt);
            navigator.clipboard.writeText(t).then(function () { toast('✓ Resumo copiado'); }, function () { toast('⚠️ Não consegui copiar'); });
        };
    }

    // ==================== TELA DO CLUBE ====================
    var E = null, estadoEm = '', lendoEstado = false;
    async function ver() {   // decide se a aba aparece (uma consulta por clube, no login)
        var c = clubeAtual(), b = document.getElementById('cfgtab-btn-publicidade'); if (!b || !c || !c.id || !db() || lendoEstado || estadoEm === c.id) return;
        lendoEstado = true;
        try { var r = await db().rpc('pub_meu_estado'); if (!r.error) { E = r.data || {}; estadoEm = c.id; b.style.display = E.visivel ? '' : 'none'; var k = b.querySelector('[data-cad]'); if (k) k.style.display = E.visivel && !E.adicional ? '' : 'none'; } } catch (_) {}
        lendoEstado = false;
    }
    setInterval(function () { try { ver(); } catch (_) {} }, 5000);
    async function clube() {
        estilos(); var root = document.getElementById('cfg-publicidade-root'); if (!root) return; root.onclick = root.onchange = null;
        root.innerHTML = '<div class="sp"><p>Carregando…</p></div>'; estadoEm = ''; await ver();
        if (!E || !E.visivel) { root.innerHTML = '<div class="sp"><div class="c"><p>Não consegui carregar agora. Tente de novo em instantes.</p></div></div>'; return; }
        var ads = [], ex = [];
        if (E.adicional) { var s = db(), r = await Promise.all([s.from('pub_anuncios').select('*').eq('origem', 'clube').eq('clube_id', clubeAtual().id).order('criado_em', { ascending: true }), s.from('pub_exibicoes').select('anuncio_id, clube_id, dia, qtd').eq('clube_id', clubeAtual().id)]); ads = r[0].data || []; ex = r[1].data || []; if (r[0].error) toast('⚠️ Não consegui carregar os anúncios'); }
        var pode = E.admin, mes = hoje().slice(0, 7), tot = {}; ex.forEach(function (e) { if (String(e.dia).slice(0, 7) === mes) tot[e.anuncio_id] = (tot[e.anuncio_id] || 0) + e.qtd; });
        root.innerHTML = '<div class="sp"><div class="l"><div><h2>Publicidade na TV</h2><p>Venda este espaço para o comércio da região e fique com o valor. Os anúncios aparecem só nas TVs do seu clube.</p></div>' + (E.adicional && pode ? '<button class="b o" data-a="novo">Novo anúncio</button>' : '') + '</div>' +
            (!E.adicional ? '<div class="c" style="border-color:#6d4fc4;background:#1a1530;display:grid;gap:.9rem"><div><h3><i class="fa-solid fa-lock" style="color:#a78bfa;margin-right:.4rem"></i>Recurso adicional' + (E.preco != null ? ' · R$ ' + Number(E.preco).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + ' por mês' : '') + '</h3><p style="margin-top:.3rem">O anúncio aparece em volta do relógio durante o jogo e na tela do intervalo, com relatório de exibições. Os logos da aba Patrocinadores continuam iguais.</p></div><div id="sp-demo" style="max-width:640px"></div><div class="l" style="justify-content:flex-start"><button class="b o" data-a="quero">Quero contratar</button><button class="b" data-a="prova">Experimentar com uma marca</button></div></div>'
            : (!E.no_ar ? '<div class="c" style="border-color:#854d0e"><p>Você já pode cadastrar os anúncios. Eles entram nas TVs quando a StackOS liberar a exibição.</p></div>' : '') +
              '<div class="c"><div class="l"><div style="flex:1;min-width:220px"><h3>Tempo dos anúncios</h3><small>Durante o jogo. Nunca aparece no último minuto do nível, na mesa final ou com o torneio em pausa.' + (E.ate ? ' Adicional válido até ' + dm(E.ate) + '.' : '') + '</small></div><label class="f">Um a cada<select id="sp-min"' + (pode ? '' : ' disabled') + '>' + op([10, 15, 20, 30, 45, 60], E.minutos, ' minutos') + '</select></label><label class="f">Duração<select id="sp-seg"' + (pode ? '' : ' disabled') + '>' + op([10, 12, 15, 20, 30], E.segundos, ' segundos') + '</select></label></div></div>' +
              (ads.length ? ads.map(function (a) { var s = situacao(a); return '<div class="c ad">' + mini(a) + '<div><h3>' + esc(a.nome) + '</h3><small>' + esc(a.categoria) + ' · ' + periodo(a) + '</small></div><div><small>' + [a.moldura && 'Moldura em L', a.intervalo && 'Intervalo'].filter(Boolean).join(' e ') + '</small><small>' + num(tot[a.id]) + ' exibições neste mês</small></div><div class="l" style="gap:.5rem"><span class="tg" style="color:' + s[1] + '">' + s[0] + '</span>' + (pode ? '<button class="b" data-a="ed" data-id="' + a.id + '">Editar</button>' + sw(a.ativo, 'data-a="on" data-id="' + a.id + '"', 'Ligar ' + a.nome) : '') + '</div></div>'; }).join('') : '<div class="c"><p>Nenhum anúncio ainda.' + (pode ? ' Clique em Novo anúncio e veja na hora como fica na TV.' : '') + '</p></div>') + '<div class="c" id="sp-rel"></div>') +
            (E.stackos && E.stackos.length ? '<div class="c"><h3>Anúncios da StackOS nesta TV</h3><p style="margin:.2rem 0 .5rem">Se o seu clube já tem um anúncio da mesma categoria, o da StackOS não aparece.</p>' + E.stackos.map(function (a) { return '<div class="l" style="border-top:1px solid #27272a;padding:.5rem 0;justify-content:flex-start">' + mini(a) + '<div style="flex:1"><b>' + esc(a.nome) + '</b><small>' + esc(a.categoria) + '</small></div><span class="tg" style="color:' + (a.aparece ? '#4ade80' : '#a1a1aa') + '">' + (a.aparece ? 'Aparece' : 'Não aparece') + '</span></div>'; }).join('') + '</div>' : '') + '</div>';
        var demo = root.querySelector('#sp-demo');
        if (demo) { var pv = previa(demo), m = 0; pv.anuncio({ nome: 'Sua marca aqui', frase: 'O comércio do bairro na TV do clube', categoria: 'Restaurante', cor: '#c2410c' }); var gira = function () { if (!demo.isConnected) return; pv.modo(['', 'L', 'P'][m++ % 3]); setTimeout(gira, m % 3 === 1 ? 2500 : 6000); }; gira(); }
        if (E.adicional) relatorio(root.querySelector('#sp-rel'), ads, ex, null, 'Relatório para o anunciante', 'por dia');
        root.onclick = function (e) {
            var b = e.target.closest('[data-a]'); if (!b) return; var a = b.dataset.a, ad = ads.filter(function (x) { return x.id === b.dataset.id; })[0];
            if (a === 'novo') editor({ inicio: hoje() }, { aoSalvar: clube }); else if (a === 'ed') editor(ad, { aoSalvar: clube }); else if (a === 'on') ligar(ad, clube);
            else if (a === 'quero') contratar(); else if (a === 'prova') editor({ nome: '', categoria: 'Restaurante', cor: '#c2410c' }, { soVer: true });
        };
        root.onchange = async function (e) {
            if (e.target.id !== 'sp-min' && e.target.id !== 'sp-seg') return;
            var r = await db().rpc('pub_salvar_tempo', { p_minutos: Number(document.getElementById('sp-min').value), p_segundos: Number(document.getElementById('sp-seg').value) });
            toast(!r.error && r.data ? '✓ Tempo salvo' : '⚠️ Não consegui salvar');
        };
    }

    // ==================== TV ABERTA PELO APP ====================
    // Só consulta quando existe TV aberta (updateTV chama payload); no máximo a cada 5 minutos.
    var tv = { cfg: null, em: 0, clube: '', lendo: false };
    function payload() {
        var c = clubeAtual(); if (!c || !c.id || !db()) return null;
        if (tv.clube !== c.id) { tv.clube = c.id; tv.cfg = null; tv.em = 0; }
        if (!tv.lendo && Date.now() - tv.em > 300000) {
            tv.lendo = true;
            Promise.resolve(db().rpc('pub_tv_app')).then(function (r) { if (r && !r.error) tv.cfg = r.data && r.data.ativo ? r.data : null; tv.em = Date.now(); tv.lendo = false; }, function () { tv.em = Date.now(); tv.lendo = false; });
        }
        return tv.cfg;
    }
    function exibiu(id, espaco) { try { Promise.resolve(db().rpc('pub_exibiu_app', { p_anuncio: id, p_espaco: espaco })).then(function () {}, function () {}); } catch (_) {} }

    window.StackPublicidade = { admin: admin, clube: clube, payload: payload, exibiu: exibiu };
})();
