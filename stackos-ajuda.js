// ============================================================
// CENTRAL DE AJUDA (manuais em vídeo) — StackOS
// ------------------------------------------------------------
// Opção do clube "central_ajuda" (padrão LIGADO desde 16/12/2026; false = desligada).
// Módulo isolado: cria o próprio item no menu e a própria página,
// sem mexer em showPage nem em nenhuma outra tela.
//  - Vídeos: tabela global ajuda_videos (só o super admin cadastra).
//  - Progresso: ajuda_progresso, por usuário.
//  - Vídeos hospedados no YouTube (não listados), tocados pelo
//    player youtube-nocookie.
// O super admin sempre vê o item (para cadastrar os vídeos) e liga /
// desliga a Central para o clube em que estiver.
// ============================================================
(function () {
    'use strict';

    const FLAG = 'central_ajuda';
    const TRILHAS = [
        { id: 'dono',  nome: 'Dono e administração', ico: 'fa-crown' },
        { id: 'caixa', nome: 'Caixa e operação',     ico: 'fa-cash-register' },
        { id: 'floor', nome: 'Floor e TV',           ico: 'fa-tv' },
        { id: 'torneio', nome: 'Torneio por dentro', ico: 'fa-trophy' },
        { id: 'cash', nome: 'Cash Game', ico: 'fa-coins' },
        { id: 'convites', nome: 'Convites', ico: 'fa-bullhorn' },
        { id: 'bar', nome: 'Bar e Restaurante', ico: 'fa-utensils' }
    ];
    const ROLE_TRILHA = { admin: 'dono', caixa: 'caixa', recepcao: 'caixa', dealer: 'floor' };

    const S = {
        videos: [], vistos: new Set(), carregado: false, carregando: null,
        aba: null, admin: false, busca: '', timer: null, aberto: null, contagem: null, soFaltam: false
    };

    // ---------------- utilitários ----------------
    const clube = () => { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } };
    const usuario = () => { try { return (typeof currentUser !== 'undefined' && currentUser) || null; } catch (_) { return null; } };
    const cliente = () => { try { return (typeof sb !== 'undefined' && sb) || window.sb || null; } catch (_) { return window.sb || null; } };
    const superAdmin = () => window._isSuperAdmin === true;
    // Padrão LIGADO para todos os clubes (inclusive novos). Só fica desligada no clube em que o
    // super admin desligar (grava central_ajuda: false).
    const flag = () => { try { const c = clube(); if (!c) return false; return !(c.config && c.config[FLAG] === false); } catch (_) { return false; } };
    const visivel = () => !!usuario() && !document.body.classList.contains('kiosk-dono') && (flag() || superAdmin());
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const idOk = (id) => /^[0-9a-f-]{36}$/i.test(String(id || ''));
    const ytOk = (id) => /^[A-Za-z0-9_-]{11}$/.test(String(id || ''));
    // Arquivo hospedado no próprio site (ex.: /ajuda-videos/01-configurar-o-clube.mp4) ou https://
    const arqOk = (u) => /^(\/ajuda-videos\/[A-Za-z0-9._-]+\.mp4|https:\/\/[^\s"'<>]+\.mp4)$/i.test(String(u || ''));
    const temVideo = (v) => !!v && (ytOk(v.youtube_id) || arqOk(v.video_url));
    const capa = (v) => ytOk(v.youtube_id) ? `https://i.ytimg.com/vi/${v.youtube_id}/mqdefault.jpg` : (arqOk(v.video_url) ? v.video_url.replace(/\.mp4$/i, '.jpg') : '');

    // Número do vídeo (prefixo do arquivo: /ajuda-videos/19-....mp4) → link público curto
    const numVideo = (v) => { const m = String((v && v.video_url) || '').match(/^\/ajuda-videos\/(\d{1,4})-/); return m ? parseInt(m[1], 10) : null; };
    const baseSite = () => (/stackos\.com\.br$/i.test(location.hostname) ? location.origin : 'https://stackos.com.br');
    const linkPublico = (v, t) => { const n = numVideo(v); return n ? `${baseSite()}/v/${n}${t > 0 ? '?t=' + Math.floor(t) : ''}` : null; };
    const fmtT = (s) => { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
    const lsGet = (k) => { try { return localStorage.getItem(k); } catch (_) { return null; } };
    const uKey = () => { const u = usuario(); return u ? String(u.id || u.email || 'u') : 'anon'; };
    const vttDe = (v) => arqOk(v.video_url) && v.video_url.startsWith('/ajuda-videos/') ? v.video_url.replace(/\.mp4$/i, '.vtt') : '';
    // Onde a pessoa parou em cada vídeo (neste aparelho)
    const posTodas = () => { try { return JSON.parse(lsGet('aj_pos_' + uKey()) || '{}') || {}; } catch (_) { return {}; } };
    const posDe = (id) => { const p = posTodas()[id]; return p && p.t > 5 ? p : null; };
    function posSalvar(id, t, d) {
        const all = posTodas();
        if (t == null) delete all[id]; else all[id] = { t: Math.floor(t), d: Math.floor(d || 0), ts: Date.now() };
        const ids = Object.keys(all).sort((a, b) => all[b].ts - all[a].ts).slice(0, 40);
        const out = {}; ids.forEach(k => out[k] = all[k]);
        try { localStorage.setItem('aj_pos_' + uKey(), JSON.stringify(out)); } catch (_) {}
    }
    // "Novo": publicado depois da primeira visita desta pessoa à Central, há no máximo 14 dias, e ainda não assistido
    const primeiraVisita = () => { const k = 'aj_visita_' + uKey(); let v = parseInt(lsGet(k) || '', 10); if (!v) { v = Date.now(); try { localStorage.setItem(k, String(v)); } catch (_) {} } return v; };
    const ehNovo = (v) => { const c = Date.parse(v.criado_em || ''); return !!c && c > primeiraVisita() && Date.now() - c < 14 * 864e5 && !S.vistos.has(v.id); };
    const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };

    function ytId(txt) {
        const s = String(txt || '').trim();
        if (ytOk(s)) return s;
        const m = s.match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/|\/live\/)([A-Za-z0-9_-]{11})/);
        return m ? m[1] : null;
    }
    function segundos(t) {
        const p = String(t || '').trim().split(':').map(n => parseInt(n, 10));
        if (!p.length || p.some(isNaN)) return 0;
        return p.reduce((a, n) => a * 60 + n, 0);
    }
    function lerCapitulos(txt) {
        return String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
            const m = l.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s*[-–—]?\s*(.+)$/);
            return m ? { t: m[1], txt: m[2].trim() } : null;
        }).filter(Boolean);
    }
    const capitulosTexto = (caps) => (Array.isArray(caps) ? caps : []).map(c => `${c.t} ${c.txt}`).join('\n');

    function trilhaPadrao() {
        const u = usuario();
        return ROLE_TRILHA[u && u.role] || 'dono';
    }
    const daTrilha = (t) => S.videos.filter(v => v.trilha === t && (v.ativo || S.admin)).sort((a, b) => (a.ordem - b.ordem) || String(a.titulo).localeCompare(b.titulo));
    const ativos = () => S.videos.filter(v => v.ativo);
    const naoVistos = () => ativos().filter(v => temVideo(v) && !S.vistos.has(v.id)).length;

    // ---------------- dados ----------------
    async function carregar(forcar) {
        if (S.carregando) return S.carregando;
        if (S.carregado && !forcar) return;
        const db = cliente(); if (!db) return;
        S.carregando = (async () => {
            try {
                const [{ data: vids, error: e1 }, { data: prog, error: e2 }] = await Promise.all([
                    db.from('ajuda_videos').select('*').order('trilha').order('ordem'),
                    db.from('ajuda_progresso').select('video_id')
                ]);
                if (e1) throw e1;
                S.videos = vids || [];
                if (!e2) S.vistos = new Set((prog || []).map(p => p.video_id));
                S.carregado = true;
            } catch (e) {
                console.warn('[Ajuda] erro ao carregar:', e);
            } finally {
                S.carregando = null;
                atualizarMenu();
            }
        })();
        return S.carregando;
    }

    async function marcarVisto(id, visto) {
        if (!idOk(id)) return;
        const db = cliente(); if (!db) return;
        const tinha = S.vistos.has(id);
        if (visto === tinha) return;
        if (visto) S.vistos.add(id); else S.vistos.delete(id);
        atualizarMenu();
        try {
            const c = clube();
            const r = visto
                ? await db.from('ajuda_progresso').upsert({ video_id: id, clube_id: c ? c.id : null }, { onConflict: 'usuario_id,video_id' })
                : await db.from('ajuda_progresso').delete().eq('video_id', id);
            if (r.error) throw r.error;
        } catch (e) {
            if (visto) S.vistos.delete(id); else S.vistos.add(id);
            atualizarMenu();
            console.warn('[Ajuda] erro ao salvar progresso:', e);
        }
    }

    // ---------------- menu e página ----------------
    function garantirMenu() {
        const nav = document.querySelector('#app-sidebar nav');
        if (!nav) return null;
        let item = document.getElementById('nav-ajuda');
        if (!item) {
            item = document.createElement('div');
            item.id = 'nav-ajuda';
            item.className = 'nav-item';
            item.setAttribute('role', 'button');
            item.style.cssText = 'display:none;align-items:center;gap:.75rem;padding:.7rem 1rem;border-radius:.5rem;font-size:.85rem;font-weight:700;color:#a1a1aa;margin-top:.35rem;border-top:1px solid #1a1a1e;';
            item.innerHTML = '<i class="fa-solid fa-circle-play nav-ico" style="width:16px;color:#f59e0b;"></i> Central de Ajuda' +
                '<span id="nav-ajuda-badge" style="display:none;margin-left:auto;background:#f59e0b;color:#0a0a0b;font-size:.6rem;padding:.1rem .4rem;border-radius:999px;font-weight:800;"></span>';
            item.addEventListener('click', () => abrir());
            nav.appendChild(item);
        }
        return item;
    }
    function garantirPagina() {
        let pg = document.getElementById('page-ajuda');
        if (pg) return pg;
        const ref = document.getElementById('page-dashboard');
        if (!ref || !ref.parentNode) return null;
        pg = document.createElement('div');
        pg.id = 'page-ajuda';
        pg.className = 'page-content';
        pg.style.display = 'none';
        ref.parentNode.appendChild(pg);
        return pg;
    }
    function atualizarMenu() {
        const item = garantirMenu(); if (!item) return;
        const mostrar = visivel();
        item.style.display = mostrar ? 'flex' : 'none';
        const b = document.getElementById('nav-ajuda-badge');
        if (b) {
            const n = S.carregado ? naoVistos() : 0;
            b.style.display = mostrar && n > 0 ? 'inline-block' : 'none';
            b.textContent = n > 99 ? '99+' : String(n);
            b.title = n + ' vídeo(s) ainda não assistido(s)';
        }
        const pg = document.getElementById('page-ajuda');
        if (pg && pg.style.display !== 'none' && !mostrar) { try { showPage('dashboard'); } catch (_) {} }
        try { atualizarTopo(); } catch (_) {}
    }

    // ---------------- botão do topo (AJUDA) ----------------
    // Com a Central ligada: botão dourado "Ajuda e vídeos" com o progresso dos Primeiros passos.
    // Desligada: volta exatamente ao botão AJUDA original (tutoriais em texto).
    let _topoOrig = null, _topoChave = null;
    function atualizarTopo() {
        const btn = document.querySelector('button[onclick="abrirCentralAjuda()"]');
        if (!btn) return;
        if (!_topoOrig) _topoOrig = { html: btn.innerHTML, css: btn.getAttribute('style') || '', title: btn.title, click: btn.onclick, over: btn.onmouseover, out: btn.onmouseout };
        const passos = ativos().filter(v => v.primeiros_passos != null && temVideo(v));
        const feitos = passos.filter(v => S.vistos.has(v.id)).length;
        const ligado = visivel() && S.carregado;
        const chave = ligado ? `on|${feitos}|${passos.length}` : 'off';
        if (chave === _topoChave) return;
        _topoChave = chave;
        if (!ligado) {
            btn.innerHTML = _topoOrig.html; btn.setAttribute('style', _topoOrig.css); btn.title = _topoOrig.title;
            btn.onclick = _topoOrig.click; btn.onmouseover = _topoOrig.over; btn.onmouseout = _topoOrig.out;
            return;
        }
        const emAndamento = passos.length > 0 && feitos < passos.length;
        const pct = passos.length ? Math.round(feitos / passos.length * 100) : 0;
        btn.setAttribute('style', 'background:#f59e0b;border:1px solid #f59e0b;color:#0a0a0b;cursor:pointer;padding:.35rem .7rem;border-radius:.45rem;font-size:.72rem;font-weight:800;display:inline-flex;align-items:center;gap:.45rem;font-family:Manrope,sans-serif;transition:background .15s;white-space:nowrap;');
        btn.innerHTML = '<i class="fa-solid fa-circle-play"></i><span>Ajuda e vídeos</span>' + (emAndamento
            ? `<span title="Primeiros passos" style="display:inline-flex;align-items:center;gap:.35rem;padding-left:.45rem;border-left:1px solid rgba(10,10,11,.25);"><span style="width:44px;height:5px;background:rgba(10,10,11,.25);border-radius:999px;overflow:hidden;display:inline-block;"><span style="display:block;width:${pct}%;height:100%;background:#0a0a0b;border-radius:999px;"></span></span><span style="font-family:var(--font-mono);font-size:.66rem;">${feitos} de ${passos.length}</span></span>`
            : '');
        btn.title = emAndamento ? `Primeiros passos: ${feitos} de ${passos.length} vídeos assistidos` : 'Central de Ajuda: vídeos e tutoriais';
        btn.onclick = (e) => { e.preventDefault(); abrir(); };
        btn.onmouseover = () => { btn.style.background = '#fbbf24'; };
        btn.onmouseout = () => { btn.style.background = '#f59e0b'; };
    }

    async function abrir() {
        if (!visivel()) return;
        const pg = garantirPagina(); if (!pg) return;
        window._paginaAtual = 'ajuda';
        try { if (typeof pdPararAutoRefresh === 'function') pdPararAutoRefresh(); } catch (_) {}
        document.querySelectorAll('.page-content').forEach(p => p.style.display = 'none');
        document.querySelectorAll('.nav-item').forEach(l => { l.classList.remove('nav-active'); l.style.color = '#a1a1aa'; });
        const nav = document.getElementById('nav-ajuda');
        if (nav) { nav.classList.add('nav-active'); nav.style.color = ''; }
        const tt = document.getElementById('page-title'); if (tt) tt.innerText = 'Central de Ajuda';
        pg.style.display = 'block'; pg.classList.add('fade-in');
        if (!S.aba) S.aba = trilhaPadrao();
        S.soFaltam = lsGet('aj_so_faltam') === '1';
        primeiraVisita();
        if (!S.carregado) { pg.innerHTML = '<div style="padding:3rem;text-align:center;color:#71717a;font-size:.9rem;"><i class="fa-solid fa-spinner fa-spin"></i> Carregando vídeos…</div>'; }
        await carregar(true);
        render();
    }

    // ---------------- render da página ----------------
    function cardVideo(v, idx, proximoId) {
        const visto = S.vistos.has(v.id);
        const pAnd = !visto ? posDe(v.id) : null;
        const novo = v.ativo && ehNovo(v);
        const tag = !v.ativo ? '<span style="color:#f87171">Desativado</span>'
            : visto ? '<span style="color:#22c55e"><i class="fa-solid fa-check"></i> Assistido</span>'
            : pAnd ? `<span style="color:#f59e0b">Em andamento · parou em ${fmtT(pAnd.t)}</span>`
            : (v.id === proximoId ? '<span style="color:#f59e0b">Próximo da trilha</span>' : '');
        const semVideo = !temVideo(v);
        const podeCompart = !semVideo && v.ativo && numVideo(v);
        return `<div style="position:relative;min-width:0;">${podeCompart ? `<div style="position:absolute;z-index:2;left:0;top:0;width:100%;aspect-ratio:16/9;pointer-events:none;"><button type="button" onclick="CentralAjuda.compartilhar('${v.id}',this)" title="Compartilhar este vídeo" aria-label="Compartilhar ${esc(v.titulo)}" class="aj-share" style="pointer-events:auto;position:absolute;right:.55rem;bottom:.55rem;cursor:pointer;width:40px;height:40px;border-radius:.55rem;border:1px solid #3f3f46;background:rgba(10,10,11,.88);color:#e4e4e7;display:flex;align-items:center;justify-content:center;font-size:.9rem;"><i class="fa-solid fa-share-nodes"></i></button></div>` : ''}<button type="button" onclick="CentralAjuda.play('${v.id}')" style="all:unset;cursor:pointer;display:flex;flex-direction:column;gap:.6rem;min-width:0;width:100%;${v.ativo ? '' : 'opacity:.55;'}">
            <div style="position:relative;aspect-ratio:16/9;border-radius:.75rem;background:#141417;border:1px solid #27272a;overflow:hidden;">
                ${semVideo ? '' : `<img src="${esc(capa(v))}" alt="" loading="lazy" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.55;">`}
                <div style="position:absolute;left:.8rem;top:.7rem;display:flex;align-items:center;gap:.45rem;"><span style="font-family:var(--font-mono);font-size:.72rem;font-weight:700;color:#a1a1aa;">${String(idx + 1).padStart(2, '0')}</span>${novo ? '<span style="background:#a855f7;color:#fff;font-size:.62rem;font-weight:800;letter-spacing:.04em;padding:.12rem .45rem;border-radius:.3rem;">NOVO</span>' : ''}</div>
                ${pAnd && pAnd.d ? `<div style="position:absolute;left:0;bottom:0;height:4px;width:${Math.min(100, Math.round(pAnd.t / pAnd.d * 100))}%;background:#f59e0b;"></div>` : ''}
                <div style="position:absolute;left:50%;top:50%;width:48px;height:48px;margin:-24px 0 0 -24px;border-radius:999px;background:${visto ? '#27272a' : '#f59e0b'};display:flex;align-items:center;justify-content:center;color:${visto ? '#e4e4e7' : '#0a0a0b'};font-size:1rem;"><i class="fa-solid ${semVideo ? 'fa-clock' : 'fa-play'}" style="margin-left:${semVideo ? 0 : 3}px"></i></div>
                ${v.duracao ? `<div style="position:absolute;right:.6rem;top:.6rem;background:rgba(10,10,11,.85);color:#e4e4e7;font-family:var(--font-mono);font-size:.7rem;font-weight:700;padding:.15rem .45rem;border-radius:.35rem;">${esc(v.duracao)}</div>` : ''}
                ${visto ? '<div style="position:absolute;left:0;right:0;bottom:0;height:4px;background:#22c55e;"></div>' : ''}
            </div>
            <div style="display:flex;flex-direction:column;gap:.25rem;">
                <div style="font-size:.9rem;font-weight:800;color:#fff;line-height:1.3;">${esc(v.titulo)}</div>
                ${v.descricao ? `<div style="font-size:.78rem;color:#a1a1aa;line-height:1.45;">${esc(v.descricao)}</div>` : ''}
                ${semVideo ? '<div style="font-size:.72rem;font-weight:700;color:#71717a;">Em breve</div>' : (tag ? `<div style="font-size:.72rem;font-weight:700;">${tag}</div>` : '')}
            </div>
        </button></div>`;
    }

    function blocoPassos() {
        const passos = ativos().filter(v => v.primeiros_passos != null).sort((a, b) => a.primeiros_passos - b.primeiros_passos);
        if (!passos.length) return '';
        const feitos = passos.filter(v => S.vistos.has(v.id)).length;
        const tudo = feitos === passos.length;
        const prox = passos.find(v => !S.vistos.has(v.id));
        const pct = Math.round(feitos / passos.length * 100);
        const pref = lsGet('aj_passos_fechado');
        const fechado = pref == null ? (tudo || window.innerWidth < 700) : pref === '1';
        const itens = passos.map((v, i) => {
            const ok = S.vistos.has(v.id), agora = prox && prox.id === v.id;
            return `<button type="button" onclick="CentralAjuda.play('${v.id}')" title="${esc(v.titulo)}" style="all:unset;cursor:pointer;box-sizing:border-box;display:flex;align-items:center;gap:.5rem;min-height:40px;padding:.4rem .7rem .4rem .45rem;border-radius:999px;background:${agora ? '#1c1a12' : '#0f0f12'};border:1px solid ${agora ? '#f59e0b' : '#27272a'};max-width:100%;">
                <span style="flex:none;width:24px;height:24px;border-radius:999px;display:flex;align-items:center;justify-content:center;font-size:.72rem;font-weight:800;background:${ok ? '#14532d' : agora ? '#f59e0b' : '#27272a'};color:${ok ? '#4ade80' : agora ? '#0a0a0b' : '#a1a1aa'};">${ok ? '<i class="fa-solid fa-check"></i>' : i + 1}</span>
                <span style="font-size:.8rem;font-weight:700;color:${ok ? '#a1a1aa' : '#fff'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(v.titulo)}</span>
            </button>`;
        }).join('');
        return `<section style="background:#111113;border:1px solid #27272a;border-radius:.9rem;padding:.8rem 1rem;display:flex;flex-direction:column;gap:.7rem;">
            <div style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center;">
                <div style="font-size:.95rem;font-weight:800;color:#fff;">Primeiros passos</div>
                <div style="display:flex;align-items:center;gap:.6rem;">
                    <div style="font-family:var(--font-mono);font-size:.78rem;font-weight:700;color:${tudo ? '#22c55e' : '#f59e0b'};">${feitos} de ${passos.length}</div>
                    <div style="width:120px;height:6px;background:#27272a;border-radius:999px;overflow:hidden;"><div style="width:${pct}%;height:100%;background:${tudo ? '#22c55e' : '#f59e0b'};"></div></div>
                </div>
                <div style="font-size:.78rem;color:#a1a1aa;flex:1 1 200px;">${tudo ? 'Tudo pronto! Você já viu o essencial do StackOS.' : (prox ? 'Próximo: ' + esc(prox.titulo) : '')}</div>
                <button type="button" onclick="CentralAjuda.passos(${fechado ? 'false' : 'true'})" aria-expanded="${!fechado}" style="cursor:pointer;background:transparent;border:1px solid #3f3f46;color:#d4d4d8;border-radius:.5rem;min-height:36px;padding:0 .75rem;font:700 .75rem Manrope,sans-serif;">${fechado ? 'Mostrar <i class="fa-solid fa-chevron-down"></i>' : 'Recolher <i class="fa-solid fa-chevron-up"></i>'}</button>
            </div>
            ${fechado ? '' : `<div style="display:flex;flex-wrap:wrap;gap:.45rem;">${itens}</div>`}
        </section>`;
    }

    function blocoContinuar() {
        const all = posTodas();
        const ids = Object.keys(all).sort((a, b) => all[b].ts - all[a].ts);
        const id = ids.find(k => { const v = S.videos.find(x => x.id === k); const p = all[k]; return v && v.ativo && temVideo(v) && !S.vistos.has(k) && p.t > 5 && (!p.d || p.t < p.d - 5); });
        if (!id) return '';
        const v = S.videos.find(x => x.id === id), p = all[id];
        const pct = p.d ? Math.min(100, Math.round(p.t / p.d * 100)) : 0;
        return `<section style="display:flex;flex-wrap:wrap;align-items:center;gap:.9rem;background:#111113;border:1px solid #f59e0b55;border-radius:.9rem;padding:.7rem .9rem;">
            <button type="button" onclick="CentralAjuda.play('${v.id}')" aria-label="Continuar ${esc(v.titulo)}" style="all:unset;cursor:pointer;flex:none;position:relative;width:120px;aspect-ratio:16/9;border-radius:.5rem;overflow:hidden;background:#18181b;">
                <img src="${esc(capa(v))}" alt="" onerror="this.remove()" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:.6;">
                <span style="position:absolute;left:50%;top:50%;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:999px;background:#f59e0b;color:#0a0a0b;display:flex;align-items:center;justify-content:center;font-size:.7rem;"><i class="fa-solid fa-play"></i></span>
                <span style="position:absolute;left:0;bottom:0;height:3px;width:${pct}%;background:#f59e0b;"></span>
            </button>
            <div style="flex:1 1 200px;min-width:0;display:flex;flex-direction:column;gap:.15rem;">
                <div style="font-size:.72rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#71717a;">Continuar de onde parou</div>
                <div style="font-size:.95rem;font-weight:800;color:#fff;">${esc(v.titulo)}</div>
            </div>
            <div style="display:flex;gap:.5rem;align-items:center;">
                <button type="button" onclick="CentralAjuda.esquecer('${v.id}')" style="cursor:pointer;min-height:40px;padding:0 .8rem;border-radius:.55rem;border:1px solid #3f3f46;background:transparent;color:#a1a1aa;font:700 .78rem Manrope,sans-serif;">Dispensar</button>
                <button type="button" onclick="CentralAjuda.play('${v.id}')" style="cursor:pointer;min-height:40px;padding:0 1rem;border-radius:.55rem;border:0;background:#f59e0b;color:#0a0a0b;font:800 .82rem Manrope,sans-serif;"><i class="fa-solid fa-play"></i> Continuar em ${fmtT(p.t)}</button>
            </div>
        </section>`;
    }

    function garantirCss() {
        if (document.getElementById('aj-css')) return;
        const st = document.createElement('style');
        st.id = 'aj-css';
        st.textContent = `
            #page-ajuda .aj-corpo{display:grid;grid-template-columns:230px minmax(0,1fr);gap:1.25rem;align-items:start}
            #page-ajuda .aj-trilhas{display:flex;flex-direction:column;gap:.35rem;position:sticky;top:1rem}
            #page-ajuda .aj-grade{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,max(290px,calc((100% - 2.2rem) / 3))),1fr));gap:1.3rem 1.1rem}
            #page-ajuda .aj-share:hover{background:#f59e0b!important;color:#0a0a0b!important;border-color:#f59e0b!important}
            @media (max-width:900px){
                #page-ajuda .aj-corpo{grid-template-columns:minmax(0,1fr)}
                #page-ajuda .aj-trilhas{flex-direction:row;flex-wrap:wrap;position:static}
                #page-ajuda .aj-grade{grid-template-columns:repeat(auto-fill,minmax(260px,1fr))}
            }`;
        document.head.appendChild(st);
    }

    function render() {
        const pg = document.getElementById('page-ajuda'); if (!pg) return;
        if (S.admin && superAdmin()) { renderAdmin(pg); return; }
        const busca = S.busca.trim().toLowerCase();
        let lista, cabecalhoLista = '';
        const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        const qn = norm(busca);
        let trechos = [];
        if (busca) {
            lista = S.videos.filter(v => (v.ativo || superAdmin()) && norm(`${v.titulo} ${v.descricao || ''}`).includes(qn));
            S.videos.filter(v => v.ativo && temVideo(v)).forEach(v => (Array.isArray(v.capitulos) ? v.capitulos : []).forEach(cp => {
                if (segundos(cp.t) > 0 && norm(cp.txt).includes(qn)) trechos.push({ v, cp });
            }));
            trechos = trechos.slice(0, 30);
            cabecalhoLista = `<div style="font-size:.85rem;color:#a1a1aa;">${lista.length} vídeo(s) e ${trechos.length} trecho(s) para “${esc(S.busca)}”</div>`;
        } else {
            lista = daTrilha(S.aba);
            if (S.soFaltam) lista = lista.filter(v => !S.vistos.has(v.id));
        }
        const proximo = lista.find(v => v.ativo && temVideo(v) && !S.vistos.has(v.id));
        const abas = TRILHAS.map(t => {
            const on = t.id === S.aba && !busca;
            const tv = daTrilha(t.id).filter(v => v.ativo && temVideo(v));
            const n = tv.length, vistos = tv.filter(v => S.vistos.has(v.id)).length, ok = n && vistos === n;
            return `<button type="button" role="tab" aria-selected="${on}" onclick="CentralAjuda.aba('${t.id}')" style="cursor:pointer;display:flex;align-items:center;gap:.6rem;text-align:left;font:700 .85rem Manrope,sans-serif;padding:.55rem .8rem;min-height:44px;border-radius:.6rem;border:1px solid ${on ? '#f59e0b' : '#27272a'};background:${on ? '#1c1a12' : '#111113'};color:${on ? '#fff' : '#d4d4d8'};">
                <i class="fa-solid ${t.ico}" style="width:16px;color:${on ? '#f59e0b' : '#71717a'};"></i><span style="flex:1;min-width:0;">${t.nome}</span>
                <span style="display:flex;flex-direction:column;align-items:flex-end;gap:3px;flex:none;"><span style="font-family:var(--font-mono);font-size:.7rem;color:${ok ? '#22c55e' : on ? '#f59e0b' : '#71717a'};">${ok ? '<i class="fa-solid fa-check"></i> ' : ''}${vistos}/${n}</span><span style="width:44px;height:3px;background:#27272a;border-radius:9px;overflow:hidden;"><span style="display:block;height:100%;width:${n ? Math.round(vistos / n * 100) : 0}%;background:${ok ? '#22c55e' : '#f59e0b'};"></span></span></span></button>`;
        }).join('');
        const vazio = !S.videos.length;
        const c = clube();
        const barraAdmin = superAdmin() ? `<div style="display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;justify-content:space-between;background:rgba(168,85,247,.06);border:1px dashed rgba(168,85,247,.35);border-radius:.7rem;padding:.7rem 1rem;">
                <label style="display:flex;align-items:center;gap:.55rem;cursor:pointer;font-size:.8rem;color:#d4d4d8;">
                    <input type="checkbox" ${flag() ? 'checked' : ''} onchange="CentralAjuda.ligar(this.checked)" style="width:18px;height:18px;accent-color:#a855f7;">
                    Central de Ajuda <b style="color:${flag() ? '#86efac' : '#f87171'};">${flag() ? 'LIGADA' : 'DESLIGADA'}</b> para ${esc(c ? c.nome || 'este clube' : 'este clube')}
                </label>
                <button type="button" onclick="CentralAjuda.gerenciar(true)" style="cursor:pointer;background:#a855f7;color:#fff;border:0;border-radius:.5rem;padding:.5rem .9rem;font:700 .8rem Manrope,sans-serif;"><i class="fa-solid fa-sliders"></i> Gerenciar vídeos</button>
            </div>` : '';

        garantirCss();
        const total = ativos().filter(temVideo).length;
        pg.innerHTML = `<div style="max-width:1680px;display:flex;flex-direction:column;gap:1.25rem;">
            ${barraAdmin}
            <header style="display:flex;flex-wrap:wrap;gap:1rem;align-items:flex-end;justify-content:space-between;">
                <div style="display:flex;flex-direction:column;gap:.35rem;min-width:0;flex:1 1 340px;">
                    <div style="font-size:.7rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f59e0b;">Manuais em vídeo</div>
                    <h1 style="margin:0;font-size:1.7rem;font-weight:800;letter-spacing:-.02em;color:#fff;">Central de Ajuda</h1>
                    <p style="margin:0;font-size:.88rem;color:#a1a1aa;max-width:620px;line-height:1.5;">${total} vídeos curtos com cada rotina do clube. Siga a trilha da sua função ou busque pelo que precisa fazer agora.</p>
                </div>
                <label style="flex:0 1 380px;display:flex;align-items:center;gap:.6rem;background:#111113;border:1px solid #27272a;border-radius:.6rem;padding:0 .85rem;height:44px;">
                    <i class="fa-solid fa-magnifying-glass" style="color:#71717a;font-size:.85rem;"></i>
                    <input id="ajuda-busca" type="search" aria-label="Buscar vídeo" placeholder="Ex.: como lançar rebuy" value="${esc(S.busca)}" oninput="CentralAjuda.buscar(this.value)" style="flex:1;min-width:0;background:transparent;border:0;outline:none;color:#e4e4e7;font:500 .88rem Manrope,sans-serif;">
                </label>
            </header>
            ${vazio ? `<div style="background:#111113;border:1px solid #27272a;border-radius:.9rem;padding:2.5rem 1.5rem;text-align:center;display:flex;flex-direction:column;gap:.5rem;align-items:center;">
                    <i class="fa-solid fa-video" style="font-size:1.6rem;color:#52525b;"></i>
                    <div style="font-size:1rem;font-weight:800;color:#fff;">Os vídeos estão sendo preparados</div>
                    <div style="font-size:.82rem;color:#a1a1aa;max-width:420px;">Em breve você encontra aqui o passo a passo de cada rotina do sistema.</div>
                </div>` : `
            ${busca ? '' : blocoContinuar()}
            ${busca ? '' : blocoPassos()}
            <section class="aj-corpo">
                ${busca ? '' : `<nav class="aj-trilhas" aria-label="Trilhas">
                    <label style="display:flex;align-items:center;gap:.55rem;min-height:40px;padding:0 .3rem;font-size:.8rem;color:#d4d4d8;cursor:pointer;"><input type="checkbox" ${S.soFaltam ? 'checked' : ''} onchange="CentralAjuda.soFaltam(this.checked)" style="width:18px;height:18px;accent-color:#f59e0b;"> Só os que faltam</label>
                    <div role="tablist" style="display:contents;">${abas}</div>
                    <button type="button" onclick="CentralAjuda.compartilharTrilha('${S.aba}',this)" style="cursor:pointer;margin-top:.35rem;display:flex;align-items:center;justify-content:center;gap:.5rem;min-height:40px;border-radius:.6rem;border:1px dashed #3f3f46;background:transparent;color:#d4d4d8;font:700 .78rem Manrope,sans-serif;"><i class="fa-solid fa-share-nodes"></i> Compartilhar a trilha</button>
                </nav>`}
                <div style="display:flex;flex-direction:column;gap:1rem;min-width:0;${busca ? 'grid-column:1/-1;' : ''}">
                    ${busca ? cabecalhoLista : (() => { const t = TRILHAS.find(x => x.id === S.aba); return t ? `<div style="display:flex;align-items:baseline;gap:.6rem;"><div style="font-size:1.1rem;font-weight:800;color:#fff;">${t.nome}</div><div style="font-size:.8rem;color:#71717a;">${lista.length} vídeo(s)</div></div>` : ''; })()}
                    ${lista.length ? `<div class="aj-grade">${lista.map((v, i) => cardVideo(v, busca ? i : daTrilha(v.trilha).indexOf(v), proximo && proximo.id)).join('')}</div>`
                        : (busca && trechos.length ? '' : `<div style="padding:2rem;text-align:center;color:#71717a;font-size:.85rem;">${busca ? 'Nenhum vídeo encontrado.' : S.soFaltam ? 'Você já assistiu todos os vídeos desta trilha.' : 'Ainda não há vídeos nesta trilha.'}</div>`)}
                    ${busca && trechos.length ? `<div style="display:flex;flex-direction:column;gap:.5rem;margin-top:.5rem;">
                        <div style="font-size:.95rem;font-weight:800;color:#fff;">Dentro dos vídeos</div>
                        <div style="display:flex;flex-direction:column;border:1px solid #27272a;border-radius:.75rem;overflow:hidden;">
                        ${trechos.map(({ v, cp }) => `<button type="button" onclick="CentralAjuda.play('${v.id}',${segundos(cp.t)})" style="all:unset;cursor:pointer;box-sizing:border-box;display:flex;align-items:center;gap:.8rem;min-height:48px;padding:.6rem .9rem;border-bottom:1px solid #1e1e23;background:#111113;">
                            <span style="flex:none;font-family:var(--font-mono);font-size:.78rem;font-weight:700;color:#f59e0b;width:42px;">${esc(cp.t)}</span>
                            <span style="min-width:0;display:flex;flex-direction:column;gap:1px;"><span style="font-size:.85rem;font-weight:700;color:#fff;">${esc(cp.txt)}</span><span style="font-size:.75rem;color:#71717a;">em ${esc(v.titulo)}</span></span>
                            <i class="fa-solid fa-play" style="margin-left:auto;color:#71717a;font-size:.75rem;"></i></button>`).join('')}
                        </div></div>` : ''}
                </div>
            </section>`}
            ${typeof window.abrirCentralAjuda === 'function' ? `<div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;background:#111113;border:1px solid #27272a;border-radius:.9rem;padding:1rem 1.3rem;">
                <div style="display:flex;flex-direction:column;gap:.2rem;min-width:0;flex:1 1 300px;">
                    <div style="font-size:.9rem;font-weight:800;color:#fff;">Prefere ler?</div>
                    <div style="font-size:.8rem;color:#a1a1aa;">Os tutoriais em texto continuam disponíveis, com o passo a passo de cada rotina.</div>
                </div>
                <button type="button" onclick="abrirCentralAjuda()" style="cursor:pointer;background:transparent;border:1px solid #3f3f46;color:#e4e4e7;border-radius:.6rem;padding:.65rem 1rem;font:700 .82rem Manrope,sans-serif;"><i class="fa-solid fa-book-open"></i> Abrir tutoriais em texto</button>
            </div>` : ''}
        </div>`;
        if (S._focoBusca) {
            const i = document.getElementById('ajuda-busca');
            if (i) { i.focus(); const n = i.value.length; try { i.setSelectionRange(n, n); } catch (_) {} }
            S._focoBusca = false;
        }
    }

    // ---------------- player ----------------
    function fecharPlayer() {
        if (S.timer) { clearTimeout(S.timer); S.timer = null; }
        try { const ve = document.getElementById('ajuda-video'); if (ve && S.aberto && ve.currentTime > 5 && !(ve.duration && ve.currentTime > ve.duration - 5)) posSalvar(S.aberto, ve.currentTime, ve.duration); } catch (_) {}
        S.aberto = null;
        fecharCompart(); cancelarProximo();
        const m = document.getElementById('ajuda-player'); if (m) m.remove();
        document.removeEventListener('keydown', escFecha);
        if (document.getElementById('page-ajuda')?.style.display !== 'none') render();
    }
    function escFecha(e) { if (e.key === 'Escape') fecharPlayer(); }

    function play(id, inicio) {
        const v = S.videos.find(x => x.id === id); if (!v) return;
        if (!temVideo(v)) { toast('🎬 Este vídeo ainda está sendo gravado'); return; }
        const tri = TRILHAS.find(t => t.id === v.trilha);
        const lista = daTrilha(v.trilha).filter(x => x.ativo || superAdmin());
        const pos = lista.findIndex(x => x.id === v.id);
        const prox = lista.slice(pos + 1).find(x => temVideo(x) && x.ativo);
        const caps = Array.isArray(v.capitulos) ? v.capitulos : [];
        const usaYt = ytOk(v.youtube_id);
        const salvo = (!usaYt && inicio == null && !S.vistos.has(v.id)) ? posDe(v.id) : null;
        const retomar = salvo && (!salvo.d || salvo.t < salvo.d - 5) ? salvo.t : 0;
        const start = Math.max(0, parseInt(inicio, 10) || 0) || retomar;
        const src = usaYt ? `https://www.youtube-nocookie.com/embed/${v.youtube_id}?rel=0&modestbranding=1&playsinline=1${start ? `&start=${start}&autoplay=1` : ''}` : v.video_url;
        // Mesmo vídeo já aberto no player próprio: só pula para o capítulo, sem recarregar
        const vidAberto = document.getElementById('ajuda-video');
        if (!usaYt && vidAberto && S.aberto === v.id && inicio != null) {
            try { vidAberto.currentTime = start; vidAberto.play().catch(() => {}); } catch (_) {}
            document.querySelectorAll('#ajuda-player [data-cap]').forEach(b => { const on = Number(b.dataset.cap) === start; b.style.background = on ? '#1c1a12' : 'transparent'; const sp = b.querySelectorAll('span'); if (sp[0]) sp[0].style.color = on ? '#f59e0b' : '#71717a'; if (sp[1]) sp[1].style.color = on ? '#fff' : '#a1a1aa'; });
            return;
        }
        const visto = S.vistos.has(v.id);

        let m = document.getElementById('ajuda-player');
        if (!m) {
            m = document.createElement('div');
            m.id = 'ajuda-player';
            m.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(5,5,6,.92);display:flex;align-items:center;justify-content:center;padding:1rem;box-sizing:border-box;';
            m.addEventListener('click', (e) => { if (e.target === m) fecharPlayer(); });
            document.body.appendChild(m);
            document.addEventListener('keydown', escFecha);
        }
        m.innerHTML = `<div role="dialog" aria-label="${esc(v.titulo)}" style="width:min(1120px,100%);max-height:100%;overflow:auto;background:#111113;border:1px solid #27272a;border-radius:1rem;display:flex;flex-wrap:wrap;">
            <div style="flex:999 1 520px;min-width:0;display:flex;flex-direction:column;">
                <div style="position:relative;width:100%;aspect-ratio:16/9;background:#000;">
                    ${usaYt ? `<iframe src="${src}" title="${esc(v.titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0;"></iframe>`
                    : `<video id="ajuda-video" src="${esc(src)}" poster="${esc(capa(v))}" crossorigin="anonymous" controls autoplay playsinline preload="metadata" title="${esc(v.titulo)}" style="position:absolute;inset:0;width:100%;height:100%;background:#000;">${vttDe(v) ? `<track kind="subtitles" srclang="pt-BR" label="Português" src="${esc(vttDe(v))}">` : ''}</video>`}
                    <div id="aj-prox" style="display:none;position:absolute;right:1rem;bottom:4.2rem;width:min(300px,80%);background:rgba(17,17,19,.96);border:1px solid #3f3f46;border-radius:.75rem;padding:.8rem;flex-direction:column;gap:.5rem;"></div>
                </div>
                ${usaYt ? '' : `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:.4rem;padding:.55rem 1.4rem;border-bottom:1px solid #1e1e23;">
                    ${vttDe(v) ? `<button type="button" id="aj-cc" onclick="CentralAjuda.legenda()" aria-pressed="false" title="Legendas" style="cursor:pointer;min-height:34px;padding:0 .7rem;border-radius:.45rem;border:1px solid #3f3f46;background:transparent;color:#a1a1aa;font:800 .75rem Manrope,sans-serif;"><i class="fa-regular fa-closed-captioning"></i> Legenda</button>` : ''}
                    <span style="display:inline-flex;align-items:center;gap:.25rem;margin-left:.3rem;"><span style="font-size:.72rem;color:#71717a;margin-right:.2rem;">Velocidade</span>
                        ${[1, 1.25, 1.5].map(x => `<button type="button" data-vel="${x}" onclick="CentralAjuda.velocidade(${x})" aria-pressed="${x === 1}" style="cursor:pointer;min-height:34px;min-width:46px;padding:0 .5rem;border-radius:.45rem;border:1px solid ${x === 1 ? '#f59e0b' : '#3f3f46'};background:${x === 1 ? '#1c1a12' : 'transparent'};color:${x === 1 ? '#f59e0b' : '#a1a1aa'};font:800 .75rem var(--font-mono),monospace;">${String(x).replace('.', ',')}x</button>`).join('')}</span>
                    ${retomar ? `<span id="aj-retomou" style="margin-left:auto;font-size:.75rem;color:#a1a1aa;">Continuando de ${fmtT(retomar)} · <a href="javascript:void(0)" onclick="CentralAjuda.recomecar()" style="color:#f59e0b;">Recomeçar</a></span>` : ''}
                </div>`}
                <div style="padding:1.1rem 1.4rem;display:flex;flex-direction:column;gap:.4rem;">
                    <div style="font-size:.7rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f59e0b;">${esc(tri ? tri.nome : '')} · ${pos + 1} de ${lista.length}</div>
                    <div style="display:flex;flex-wrap:wrap;gap:.6rem 1rem;align-items:center;justify-content:space-between;">
                        <div style="font-size:1.25rem;font-weight:800;color:#fff;min-width:0;">${esc(v.titulo)}</div>
                        ${numVideo(v) && v.ativo ? `<button type="button" onclick="CentralAjuda.compartilhar('${v.id}',this)" style="cursor:pointer;flex:none;display:inline-flex;align-items:center;gap:.5rem;min-height:40px;padding:0 .9rem;border-radius:.55rem;border:1px solid #f59e0b;background:#1c1a12;color:#f59e0b;font:800 .8rem Manrope,sans-serif;"><i class="fa-solid fa-share-nodes"></i> Compartilhar</button>` : ''}
                    </div>
                    ${v.descricao ? `<div style="font-size:.85rem;color:#a1a1aa;line-height:1.5;">${esc(v.descricao)}</div>` : ''}
                </div>
            </div>
            <aside style="flex:1 1 300px;border-left:1px solid #1e1e23;display:flex;flex-direction:column;min-width:0;">
                <div style="display:flex;align-items:center;justify-content:space-between;padding:.8rem 1rem;border-bottom:1px solid #1e1e23;">
                    <div style="font-size:.85rem;font-weight:800;color:#fff;">${caps.length ? 'Neste vídeo' : 'Vídeo'}</div>
                    <button type="button" onclick="CentralAjuda.fechar()" aria-label="Fechar" style="cursor:pointer;width:44px;height:44px;border:0;background:transparent;color:#a1a1aa;border-radius:.6rem;display:flex;align-items:center;justify-content:center;"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg></button>
                </div>
                <ol style="list-style:none;margin:0;padding:.5rem;display:flex;flex-direction:column;gap:2px;flex:1;">
                    ${caps.map(cp => { const s = segundos(cp.t); const on = start && s === start; return `<li><button type="button" data-cap="${s}" onclick="CentralAjuda.play('${v.id}',${s})" style="all:unset;cursor:pointer;box-sizing:border-box;width:100%;display:flex;gap:.7rem;align-items:baseline;padding:.6rem .65rem;border-radius:.5rem;background:${on ? '#1c1a12' : 'transparent'};">
                        <span style="flex:none;width:42px;font-family:var(--font-mono);font-size:.75rem;font-weight:700;color:${on ? '#f59e0b' : '#71717a'};">${esc(cp.t)}</span>
                        <span style="font-size:.82rem;font-weight:600;color:${on ? '#fff' : '#a1a1aa'};line-height:1.4;">${esc(cp.txt)}</span></button></li>`; }).join('')}
                </ol>
                <div style="padding:1rem;border-top:1px solid #1e1e23;display:flex;flex-direction:column;gap:.6rem;">
                    <label style="display:flex;align-items:center;gap:.6rem;font-size:.82rem;color:#a1a1aa;min-height:32px;cursor:pointer;">
                        <input id="ajuda-visto" type="checkbox" ${visto ? 'checked' : ''} onchange="CentralAjuda.visto('${v.id}',this.checked)" style="width:18px;height:18px;accent-color:#22c55e;"> Marcar como assistido
                    </label>
                    ${prox ? `<button type="button" onclick="CentralAjuda.proximo('${v.id}','${prox.id}')" style="cursor:pointer;text-align:left;background:#f59e0b;color:#0a0a0b;border:0;border-radius:.6rem;padding:.75rem 1rem;display:flex;flex-direction:column;gap:2px;font:800 .88rem Manrope,sans-serif;">
                        <span style="font-size:.68rem;font-weight:700;opacity:.75;">Próximo vídeo${prox.duracao ? ' · ' + esc(prox.duracao) : ''}</span>${esc(prox.titulo)}</button>`
                    : `<div style="font-size:.78rem;color:#71717a;">Último vídeo desta trilha.</div>`}
                </div>
            </aside>
        </div>`;
        S.aberto = v.id;
        const ve = document.getElementById('ajuda-video');
        if (ve) {
            if (start) ve.addEventListener('loadedmetadata', () => { try { ve.currentTime = start; } catch (_) {} }, { once: true });
            try { [...ve.textTracks].forEach(t => t.mode = 'disabled'); } catch (_) {}
            let ult = 0;
            ve.addEventListener('timeupdate', () => {
                if (S.aberto !== v.id) return;
                const agora = Date.now(); if (agora - ult < 2500) return; ult = agora;
                if (ve.currentTime > 5 && !(ve.duration && ve.currentTime > ve.duration - 5)) posSalvar(v.id, ve.currentTime, ve.duration);
            });
            ve.addEventListener('ended', () => {
                if (S.aberto !== v.id) return;
                posSalvar(v.id, null);
                marcarVisto(v.id, true);
                const cb = document.getElementById('ajuda-visto'); if (cb) cb.checked = true;
                if (prox) contagemProximo(v.id, prox);
            });
        }
        // Marca como assistido sozinho depois de ~60% da duração com o vídeo aberto
        if (S.timer) clearTimeout(S.timer);
        if (!visto) {
            const dur = segundos(v.duracao);
            const espera = Math.max(20, Math.round((dur || 60) * 0.6)) * 1000;
            S.timer = setTimeout(() => {
                if (S.aberto !== v.id) return;
                marcarVisto(v.id, true);
                const cb = document.getElementById('ajuda-visto'); if (cb) cb.checked = true;
            }, espera);
        }
    }

    function contagemProximo(atualId, prox) {
        const box = document.getElementById('aj-prox'); if (!box) return;
        let n = 5;
        const desenhar = () => {
            box.innerHTML = `<div style="font-size:.72rem;color:#a1a1aa;">Próximo vídeo em <b style="color:#f59e0b;">${n}</b> s</div>
                <div style="font-size:.9rem;font-weight:800;color:#fff;">${esc(prox.titulo)}</div>
                <div style="display:flex;gap:.45rem;">
                    <button type="button" onclick="CentralAjuda.proximo('${atualId}','${prox.id}')" style="cursor:pointer;flex:1;min-height:38px;border-radius:.5rem;border:0;background:#f59e0b;color:#0a0a0b;font:800 .78rem Manrope,sans-serif;"><i class="fa-solid fa-play"></i> Assistir agora</button>
                    <button type="button" onclick="CentralAjuda.cancelarProximo()" style="cursor:pointer;min-height:38px;padding:0 .8rem;border-radius:.5rem;border:1px solid #3f3f46;background:transparent;color:#d4d4d8;font:700 .78rem Manrope,sans-serif;">Cancelar</button>
                </div>`;
        };
        box.style.display = 'flex'; desenhar();
        if (S.contagem) clearInterval(S.contagem);
        S.contagem = setInterval(() => {
            if (S.aberto !== atualId || !document.getElementById('aj-prox')) { clearInterval(S.contagem); S.contagem = null; return; }
            n -= 1;
            if (n <= 0) { clearInterval(S.contagem); S.contagem = null; play(prox.id); return; }
            desenhar();
        }, 1000);
    }
    function cancelarProximo() {
        if (S.contagem) { clearInterval(S.contagem); S.contagem = null; }
        const box = document.getElementById('aj-prox'); if (box) box.style.display = 'none';
    }
    function legenda() {
        const ve = document.getElementById('ajuda-video'); const b = document.getElementById('aj-cc');
        if (!ve || !ve.textTracks || !ve.textTracks.length) return;
        const t = ve.textTracks[0]; const on = t.mode !== 'showing';
        t.mode = on ? 'showing' : 'disabled';
        if (b) { b.setAttribute('aria-pressed', String(on)); b.style.borderColor = on ? '#f59e0b' : '#3f3f46'; b.style.background = on ? '#1c1a12' : 'transparent'; b.style.color = on ? '#f59e0b' : '#a1a1aa'; }
    }
    function velocidade(x) {
        const ve = document.getElementById('ajuda-video'); if (!ve) return;
        ve.playbackRate = x;
        document.querySelectorAll('#ajuda-player [data-vel]').forEach(b => { const on = Number(b.dataset.vel) === x; b.setAttribute('aria-pressed', String(on)); b.style.borderColor = on ? '#f59e0b' : '#3f3f46'; b.style.background = on ? '#1c1a12' : 'transparent'; b.style.color = on ? '#f59e0b' : '#a1a1aa'; });
    }

    // ---------------- compartilhar ----------------
    function fecharCompart() {
        const p = document.getElementById('aj-compart'); if (p) p.remove();
        document.removeEventListener('mousedown', foraCompart, true);
        document.removeEventListener('keydown', escCompart, true);
    }
    function foraCompart(e) { const p = document.getElementById('aj-compart'); if (p && !p.contains(e.target)) fecharCompart(); }
    function escCompart(e) { if (e.key === 'Escape') { e.stopPropagation(); fecharCompart(); } }
    function compartilhar(id, ancora) {
        const v = S.videos.find(x => x.id === id); if (!v) return;
        const vid = document.getElementById('ajuda-video');
        const tAtual = (vid && S.aberto === v.id && vid.currentTime > 3) ? vid.currentTime : 0;
        popCompart(ancora, 'Compartilhar este vídeo', tAtual, (comT) => {
            const link = linkPublico(v, comT ? tAtual : 0);
            return { link, texto: `🎬 ${v.titulo}${v.duracao ? ' (' + v.duracao + ')' : ''}\n${link}` };
        });
    }
    function compartilharTrilha(trilha, ancora) {
        const t = TRILHAS.find(x => x.id === trilha); if (!t) return;
        const n = daTrilha(trilha).filter(v => v.ativo && numVideo(v)).length;
        if (!n) { toast('Esta trilha ainda não tem vídeos para compartilhar'); return; }
        popCompart(ancora, `Compartilhar a trilha “${t.nome}”`, 0, () => {
            const link = `${baseSite()}/t/${trilha}`;
            return { link, texto: `🎬 ${t.nome} · ${n} vídeos do StackOS em sequência\n${link}` };
        });
    }
    function popCompart(ancora, titulo, tAtual, montarBase) {
        fecharCompart();
        const montar = (comT) => { const r = montarBase(comT); return { link: r.link, wa: 'https://wa.me/?text=' + encodeURIComponent(r.texto) }; };
        const ini = montar(false);
        if (!ini.link) { toast('Este vídeo ainda não pode ser compartilhado'); return; }
        const p = document.createElement('div');
        p.id = 'aj-compart';
        p.setAttribute('role', 'dialog');
        p.setAttribute('aria-label', titulo);
        p.style.cssText = 'position:fixed;z-index:10050;width:300px;max-width:calc(100vw - 24px);background:#18181b;border:1px solid #3f3f46;border-radius:.8rem;box-shadow:0 12px 40px rgba(0,0,0,.55);padding:.9rem;display:flex;flex-direction:column;gap:.55rem;font-family:Manrope,sans-serif;';
        const bt = 'cursor:pointer;display:flex;align-items:center;gap:.6rem;min-height:44px;padding:0 .8rem;border-radius:.55rem;font:700 .85rem Manrope,sans-serif;text-decoration:none;';
        p.innerHTML = `<div style="font-size:.85rem;font-weight:800;color:#fff;">${esc(titulo)}</div>
            <div style="font-size:.75rem;color:#a1a1aa;line-height:1.4;">Quem receber assiste no celular, sem precisar de login.</div>
            <a id="aj-c-wa" href="${esc(ini.wa)}" target="_blank" rel="noopener" style="${bt}background:#16a34a;color:#fff;border:1px solid #16a34a;"><i class="fa-brands fa-whatsapp" style="font-size:1.1rem;"></i> Enviar no WhatsApp</a>
            <button type="button" id="aj-c-copiar" style="${bt}background:transparent;color:#e4e4e7;border:1px solid #3f3f46;"><i class="fa-regular fa-copy"></i> Copiar link</button>
            ${tAtual ? `<label style="display:flex;align-items:center;gap:.55rem;min-height:36px;font-size:.8rem;color:#d4d4d8;cursor:pointer;"><input id="aj-c-t" type="checkbox" style="width:18px;height:18px;accent-color:#f59e0b;"> Começar em ${fmtT(tAtual)}</label>` : ''}
            <div id="aj-c-link" style="font-family:var(--font-mono);font-size:.72rem;color:#71717a;word-break:break-all;user-select:all;">${esc(ini.link)}</div>`;
        document.body.appendChild(p);
        const r = ancora && ancora.getBoundingClientRect ? ancora.getBoundingClientRect() : { left: innerWidth / 2 - 150, right: innerWidth / 2 + 150, top: innerHeight / 2, bottom: innerHeight / 2 };
        const h = p.offsetHeight, w = p.offsetWidth;
        const left = Math.min(Math.max(12, r.right - w), innerWidth - w - 12);
        let top = r.bottom + 8; if (top + h > innerHeight - 12) top = Math.max(12, r.top - h - 8);
        p.style.left = left + 'px'; p.style.top = top + 'px';
        let atual = ini;
        const cb = document.getElementById('aj-c-t');
        if (cb) cb.addEventListener('change', () => { atual = montar(cb.checked); document.getElementById('aj-c-wa').href = atual.wa; document.getElementById('aj-c-link').textContent = atual.link; });
        document.getElementById('aj-c-copiar').addEventListener('click', async () => {
            let ok = false;
            try { await navigator.clipboard.writeText(atual.link); ok = true; } catch (_) {
                try { const ta = document.createElement('textarea'); ta.value = atual.link; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (_) {}
            }
            toast(ok ? '🔗 Link copiado' : 'Selecione o link e copie');
            if (ok) fecharCompart();
        });
        document.getElementById('aj-c-wa').addEventListener('click', () => setTimeout(fecharCompart, 50));
        setTimeout(() => { document.addEventListener('mousedown', foraCompart, true); document.addEventListener('keydown', escCompart, true); }, 0);
    }

    // ---------------- link direto: /app?ajuda=19 ----------------
    let _pedidoLink = null;
    try {
        const q = new URLSearchParams(location.search);
        const n = parseInt(q.get('ajuda') || '', 10);
        if (n > 0) { _pedidoLink = { n, t: Math.max(0, parseInt(q.get('t') || '0', 10) || 0) }; sessionStorage.setItem('aj_link', JSON.stringify(_pedidoLink)); }
        else { const sv = sessionStorage.getItem('aj_link'); if (sv) _pedidoLink = JSON.parse(sv); }
        if (n > 0) { q.delete('ajuda'); q.delete('t'); const rest = q.toString(); history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + location.hash); }
    } catch (_) {}
    async function atenderLink() {
        if (!_pedidoLink || !usuario() || !S.carregado) return;
        const ped = _pedidoLink; _pedidoLink = null;
        try { sessionStorage.removeItem('aj_link'); } catch (_) {}
        const v = ativos().find(x => numVideo(x) === ped.n);
        if (!visivel() || !v) { toast('🎬 Esse vídeo não está disponível na Central deste clube'); return; }
        S.aba = v.trilha;
        await abrir();
        play(v.id, ped.t || undefined);
    }

    // ---------------- administração (só super admin) ----------------
    function renderAdmin(pg) {
        const linhas = TRILHAS.map(t => {
            const vids = daTrilha(t.id);
            return `<div style="display:flex;flex-direction:column;gap:.4rem;">
                <div style="font-size:.75rem;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:#a1a1aa;margin-top:.5rem;"><i class="fa-solid ${t.ico}"></i> ${t.nome} · ${vids.length}</div>
                ${vids.length ? vids.map(v => `<div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;background:#111113;border:1px solid #27272a;border-radius:.6rem;padding:.6rem .85rem;${v.ativo ? '' : 'opacity:.6;'}">
                    <div style="font-family:var(--font-mono);font-size:.75rem;color:#71717a;width:28px;">${v.ordem}</div>
                    <div style="flex:1 1 240px;min-width:0;">
                        <div style="font-size:.85rem;font-weight:700;color:#fff;">${esc(v.titulo)}</div>
                        <div style="font-size:.72rem;color:#71717a;">${ytOk(v.youtube_id) ? 'YouTube ' + esc(v.youtube_id) : (arqOk(v.video_url) ? 'Arquivo ' + esc(v.video_url) : '<span style="color:#fbbf24">sem vídeo (aparece como “Em breve”)</span>')}${v.duracao ? ' · ' + esc(v.duracao) : ''}${v.primeiros_passos != null ? ' · primeiros passos #' + v.primeiros_passos : ''}${v.tela ? ' · tela: ' + esc(v.tela) : ''}${(v.capitulos || []).length ? ' · ' + v.capitulos.length + ' capítulos' : ''}</div>
                    </div>
                    <span style="font-size:.65rem;font-weight:800;padding:.15rem .45rem;border-radius:.3rem;background:${v.ativo ? 'rgba(34,197,94,.12)' : '#27272a'};color:${v.ativo ? '#86efac' : '#a1a1aa'};">${v.ativo ? 'ATIVO' : 'INATIVO'}</span>
                    <button type="button" onclick="CentralAjuda.editar('${v.id}')" style="cursor:pointer;background:#18181b;border:1px solid #3f3f46;color:#e4e4e7;border-radius:.45rem;padding:.4rem .7rem;font:700 .75rem Manrope,sans-serif;"><i class="fa-solid fa-pen"></i> Editar</button>
                </div>`).join('') : '<div style="font-size:.8rem;color:#52525b;padding:.3rem 0;">Nenhum vídeo.</div>'}
            </div>`;
        }).join('');
        pg.innerHTML = `<div style="max-width:1000px;display:flex;flex-direction:column;gap:1rem;">
            <div style="display:flex;flex-wrap:wrap;gap:.75rem;align-items:center;justify-content:space-between;">
                <div>
                    <div style="font-size:.7rem;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#a855f7;">Super admin · vale para todos os clubes</div>
                    <h1 style="margin:.2rem 0 0;font-size:1.4rem;font-weight:800;color:#fff;">Gerenciar vídeos</h1>
                </div>
                <div style="display:flex;gap:.5rem;">
                    <button type="button" onclick="CentralAjuda.gerenciar(false)" style="cursor:pointer;background:transparent;border:1px solid #3f3f46;color:#e4e4e7;border-radius:.5rem;padding:.55rem .9rem;font:700 .8rem Manrope,sans-serif;"><i class="fa-solid fa-arrow-left"></i> Voltar à Central</button>
                    <button type="button" onclick="CentralAjuda.editar(null)" style="cursor:pointer;background:#f59e0b;color:#0a0a0b;border:0;border-radius:.5rem;padding:.55rem .9rem;font:800 .8rem Manrope,sans-serif;"><i class="fa-solid fa-plus"></i> Novo vídeo</button>
                </div>
            </div>
            ${linhas}
        </div>`;
    }

    function editar(id) {
        if (!superAdmin()) return;
        const v = id ? S.videos.find(x => x.id === id) : null;
        const ordemSug = v ? v.ordem : (daTrilha(S.aba || 'dono').reduce((m, x) => Math.max(m, x.ordem), 0) + 1);
        const campo = 'width:100%;box-sizing:border-box;background:#0a0a0b;border:1px solid #27272a;border-radius:.5rem;padding:.6rem .75rem;color:#e4e4e7;font:500 .85rem Manrope,sans-serif;';
        const rot = 'display:flex;flex-direction:column;gap:.3rem;font-size:.72rem;font-weight:700;color:#a1a1aa;';
        let m = document.getElementById('ajuda-editor'); if (m) m.remove();
        m = document.createElement('div');
        m.id = 'ajuda-editor';
        m.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(5,5,6,.85);display:flex;align-items:center;justify-content:center;padding:1rem;box-sizing:border-box;';
        m.innerHTML = `<form onsubmit="event.preventDefault();CentralAjuda.salvar(${v ? `'${v.id}'` : 'null'})" style="width:min(640px,100%);max-height:100%;overflow:auto;background:#111113;border:1px solid #27272a;border-radius:1rem;padding:1.4rem;box-sizing:border-box;display:flex;flex-direction:column;gap:.85rem;">
            <div style="font-size:1.1rem;font-weight:800;color:#fff;">${v ? 'Editar vídeo' : 'Novo vídeo'}</div>
            <div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.6rem;">
                <label style="${rot}">Trilha<select id="aj-trilha" style="${campo}">${TRILHAS.map(t => `<option value="${t.id}" ${(v ? v.trilha : (S.aba || 'dono')) === t.id ? 'selected' : ''}>${t.nome}</option>`).join('')}</select></label>
                <label style="${rot}">Ordem na trilha<input id="aj-ordem" type="number" min="0" value="${ordemSug}" style="${campo}"></label>
                <label style="${rot}">Duração<input id="aj-duracao" type="text" placeholder="2:30" value="${esc(v ? v.duracao || '' : '')}" style="${campo}"></label>
            </div>
            <label style="${rot}">Título<input id="aj-titulo" type="text" required maxlength="120" placeholder="Lançar buy-in, rebuy e add-on" value="${esc(v ? v.titulo : '')}" style="${campo}"></label>
            <label style="${rot}">Descrição (uma linha)<input id="aj-desc" type="text" maxlength="200" value="${esc(v ? v.descricao || '' : '')}" style="${campo}"></label>
            <label style="${rot}">Link do YouTube (não listado) — deixe vazio para mostrar “Em breve”<input id="aj-yt" type="text" placeholder="https://youtu.be/..." value="${esc(v && v.youtube_id ? 'https://youtu.be/' + v.youtube_id : '')}" style="${campo}"></label>
            <label style="${rot}">Arquivo de vídeo no site (usado quando não há link do YouTube)<input id="aj-arq" type="text" placeholder="/ajuda-videos/01-configurar-o-clube.mp4" value="${esc(v ? v.video_url || '' : '')}" style="${campo}"></label>
            <label style="${rot}">Capítulos (um por linha: tempo e texto)<textarea id="aj-caps" rows="5" placeholder="0:00 Onde fica o botão&#10;0:25 Buy-in comum e buy-in duplo" style="${campo}resize:vertical;">${esc(v ? capitulosTexto(v.capitulos) : '')}</textarea></label>
            <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:.6rem;">
                <label style="${rot}">Posição nos Primeiros passos (vazio = não entra)<input id="aj-passos" type="number" min="1" value="${v && v.primeiros_passos != null ? v.primeiros_passos : ''}" style="${campo}"></label>
                <label style="${rot}">Tela do botão “?” (para a etapa 4)<input id="aj-tela" type="text" placeholder="ex.: lancar-entrada" value="${esc(v ? v.tela || '' : '')}" style="${campo}"></label>
            </div>
            <label style="display:flex;align-items:center;gap:.55rem;font-size:.82rem;color:#d4d4d8;cursor:pointer;"><input id="aj-ativo" type="checkbox" ${!v || v.ativo ? 'checked' : ''} style="width:18px;height:18px;accent-color:#22c55e;"> Ativo (aparece para os clubes)</label>
            <div style="display:flex;flex-wrap:wrap;gap:.5rem;justify-content:space-between;margin-top:.3rem;">
                <div>${v ? `<button type="button" onclick="CentralAjuda.excluir('${v.id}')" style="cursor:pointer;background:transparent;border:1px solid rgba(239,68,68,.4);color:#f87171;border-radius:.5rem;padding:.6rem .9rem;font:700 .8rem Manrope,sans-serif;"><i class="fa-solid fa-trash"></i> Excluir</button>` : ''}</div>
                <div style="display:flex;gap:.5rem;">
                    <button type="button" onclick="document.getElementById('ajuda-editor').remove()" style="cursor:pointer;background:transparent;border:1px solid #3f3f46;color:#e4e4e7;border-radius:.5rem;padding:.6rem .9rem;font:700 .8rem Manrope,sans-serif;">Cancelar</button>
                    <button type="submit" style="cursor:pointer;background:#f59e0b;color:#0a0a0b;border:0;border-radius:.5rem;padding:.6rem 1.1rem;font:800 .8rem Manrope,sans-serif;">Salvar</button>
                </div>
            </div>
        </form>`;
        document.body.appendChild(m);
        const t = document.getElementById('aj-titulo'); if (t) t.focus();
    }

    async function salvar(id) {
        if (!superAdmin()) return;
        const g = (k) => (document.getElementById(k) || {}).value || '';
        const titulo = g('aj-titulo').trim();
        if (!titulo) { toast('Informe o título'); return; }
        const ytTxt = g('aj-yt').trim();
        const yid = ytTxt ? ytId(ytTxt) : null;
        if (ytTxt && !yid) { toast('⚠️ Link do YouTube não reconhecido'); return; }
        const arq = g('aj-arq').trim();
        if (arq && !arqOk(arq)) { toast('⚠️ Arquivo de vídeo inválido (use /ajuda-videos/nome.mp4)'); return; }
        const passos = g('aj-passos').trim();
        const row = {
            trilha: g('aj-trilha'), ordem: parseInt(g('aj-ordem'), 10) || 0, titulo,
            descricao: g('aj-desc').trim() || null, youtube_id: yid, video_url: arq || null, duracao: g('aj-duracao').trim() || null,
            capitulos: lerCapitulos(g('aj-caps')), tela: g('aj-tela').trim() || null,
            primeiros_passos: passos ? parseInt(passos, 10) : null,
            ativo: !!(document.getElementById('aj-ativo') || {}).checked,
            atualizado_em: new Date().toISOString()
        };
        const db = cliente(); if (!db) return;
        try {
            const r = id && idOk(id) ? await db.from('ajuda_videos').update(row).eq('id', id) : await db.from('ajuda_videos').insert(row);
            if (r.error) throw r.error;
            const ed = document.getElementById('ajuda-editor'); if (ed) ed.remove();
            S.aba = row.trilha;
            toast('✅ Vídeo salvo');
            await carregar(true); render();
        } catch (e) { toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
    }

    // Exclusão em dois toques (sem confirm() nativo): o 1º toque arma, o 2º exclui
    let _armado = null;
    async function excluir(id) {
        if (!superAdmin() || !idOk(id)) return;
        if (_armado !== id) { _armado = id; toast('Toque em Excluir de novo para confirmar'); setTimeout(() => { if (_armado === id) _armado = null; }, 4000); return; }
        _armado = null;
        const db = cliente(); if (!db) return;
        try {
            const r = await db.from('ajuda_videos').delete().eq('id', id);
            if (r.error) throw r.error;
            const ed = document.getElementById('ajuda-editor'); if (ed) ed.remove();
            toast('Vídeo excluído');
            await carregar(true); render();
        } catch (e) { toast('⚠️ Não foi possível excluir: ' + (e.message || e)); }
    }

    async function ligar(on) {
        if (!superAdmin()) return;
        const c = clube(); if (!c) return;
        const db = cliente(); if (!db) return;
        const novo = Object.assign({}, c.config || {}, { [FLAG]: !!on });
        try {
            const { error } = await db.from('clubes').update({ config: novo }).eq('id', c.id);
            if (error) throw error;
            c.config = novo; if (window.sbClube && window.sbClube !== c) window.sbClube.config = novo;
            toast(on ? '✅ Central de Ajuda ligada para o clube' : 'Central de Ajuda desligada para o clube');
        } catch (e) { toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        render(); atualizarMenu();
    }

    // ---------------- ciclo ----------------
    let _ultimoUser = null;
    setInterval(() => {
        try {
            const u = usuario();
            const chave = u ? (u.id || u.email || 'u') + '|' + (clube() ? clube().id : '') : null;
            if (chave !== _ultimoUser) { _ultimoUser = chave; S.carregado = false; S.vistos = new Set(); S.aba = null; S.admin = false; }
            atualizarMenu();
            if (u && visivel() && !S.carregado && !S.carregando) carregar();
            if (_pedidoLink && u && S.carregado) atenderLink();
        } catch (_) {}
    }, 1500);

    window.CentralAjuda = {
        abrir, play, fechar: fecharPlayer, editar, salvar, excluir, ligar, compartilhar, compartilharTrilha,
        legenda, velocidade, cancelarProximo,
        recomecar: () => { const ve = document.getElementById('ajuda-video'); if (ve) { ve.currentTime = 0; ve.play().catch(() => {}); } if (S.aberto) posSalvar(S.aberto, null); const r = document.getElementById('aj-retomou'); if (r) r.remove(); },
        esquecer: (id) => { posSalvar(id, null); render(); },
        soFaltam: (on) => { S.soFaltam = !!on; lsSet('aj_so_faltam', on ? '1' : '0'); render(); },
        passos: (fechar) => { lsSet('aj_passos_fechado', fechar ? '1' : '0'); render(); },
        aba: (t) => { if (TRILHAS.some(x => x.id === t)) { S.aba = t; S.busca = ''; render(); } },
        buscar: (q) => { S.busca = String(q || '').slice(0, 80); S._focoBusca = true; render(); },
        visto: (id, on) => marcarVisto(id, !!on),
        proximo: (atual, prox) => { marcarVisto(atual, true); play(prox); },
        gerenciar: (on) => { S.admin = !!on && superAdmin(); render(); },
        // usado pela etapa 4 (botões "?"): vídeo ativo cadastrado para uma tela
        videoDaTela: (tela) => ativos().find(v => v.tela === tela && temVideo(v)) || null,
        ativo: visivel
    };
})();
