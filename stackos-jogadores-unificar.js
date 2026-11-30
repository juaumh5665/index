// ============================================================
// UNIFICAR / INUTILIZAR CADASTROS DE JOGADORES — StackOS
// ------------------------------------------------------------
// Opção do clube "unificar_jogadores" (padrão DESLIGADO). Só administrador.
// - Possíveis duplicados (nome igual, nome com número no fim, mesmo WhatsApp, nome parecido)
// - Unificar: compara, mostra o que está em ABERTO (torneio, cash, comanda do bar) e bloqueia;
//   prévia no servidor (nada gravado) → confirmação → RPC atômica jogadores_unificar.
// - Inutilizar: só com saldo zerado e nada em aberto; histórico mantido; dá para reativar.
// - Novo jogador: avisa quando já existe alguém com nome/WhatsApp parecido.
// Nada é apagado: o cadastro que sai fica marcado como "unificado em".
// ============================================================
(function () {
    'use strict';

    const FLAG = 'unificar_jogadores';
    const clube = () => { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } };
    const flag = () => { try { const c = clube(); return !!(c && c.config && c.config[FLAG]); } catch (_) { return false; } };
    const ehAdmin = () => { try { return (typeof _isCurrentAdmin === 'function' && _isCurrentAdmin()) || !!window._isSuperAdmin; } catch (_) { return false; } };
    const ativo = () => flag() && ehAdmin();
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fm = (v) => (typeof formatMoney === 'function') ? formatMoney(v) : ('R$ ' + Number(v || 0).toFixed(2));
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const lista = () => { try { return (typeof jogadores !== 'undefined' && Array.isArray(jogadores)) ? jogadores : []; } catch (_) { return []; } };
    const oculto = (j) => !!(j && (j.inativo || j.unificadoEm));
    const porId = (id) => lista().find(j => j && j.id === id) || null;
    const dataBR = (v) => { try { return v ? new Date(v).toLocaleDateString('pt-BR') : '—'; } catch (_) { return '—'; } };
    let operador = () => { try { return (typeof currentUser !== 'undefined' && currentUser) ? (currentUser.nome || currentUser.email || null) : null; } catch (_) { return null; } };

    // ---------------- estilos e janela ----------------
    function css() {
        if (document.getElementById('uj-css')) return;
        const s = document.createElement('style');
        s.id = 'uj-css';
        s.textContent =
            '.ujd{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);padding:16px}' +
            '.ujd-b{background:#18181b;border:1px solid #27272a;border-radius:.85rem;width:100%;max-width:760px;max-height:92vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.6);color:#e4e4e7;font-family:inherit}' +
            '.ujd-h{padding:1rem 1.25rem;border-bottom:1px solid #27272a;position:sticky;top:0;background:#18181b;z-index:1}.ujd-h h3{margin:0;font-size:1.1rem;color:#fafafa}.ujd-h div{font-size:.8rem;color:#71717a;margin-top:.15rem}' +
            '.ujd-c{padding:1rem 1.25rem;display:flex;flex-direction:column;gap:.75rem}' +
            '.ujd-f{padding:.85rem 1.25rem;border-top:1px solid #27272a;display:flex;gap:.5rem;justify-content:flex-end;flex-wrap:wrap;position:sticky;bottom:0;background:#18181b}' +
            '.uj-btn{padding:.6rem 1rem;border-radius:.5rem;border:1px solid #27272a;background:transparent;color:#a1a1aa;font-weight:700;font-size:.85rem;cursor:pointer;font-family:inherit}' +
            '.uj-btn.gold{background:#d97706;border-color:#d97706;color:#fff}.uj-btn.ok{background:#16a34a;border-color:#16a34a;color:#fff}.uj-btn.red{border-color:rgba(239,68,68,.5);color:#fca5a5}' +
            '.uj-btn:disabled{opacity:.45;cursor:not-allowed}.uj-btn.sm{padding:.35rem .6rem;font-size:.72rem}' +
            '.uj-ok,.uj-warn,.uj-bad,.uj-info{padding:.6rem .8rem;border-radius:.5rem;font-size:.84rem;line-height:1.55}' +
            '.uj-ok{background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.28);color:#bbf7d0}' +
            '.uj-warn{background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.3);color:#fde68a}' +
            '.uj-bad{background:rgba(239,68,68,.1);border:1px solid rgba(239,68,68,.45);color:#fecaca}' +
            '.uj-info{background:#0f0f12;border:1px solid #27272a;color:#a1a1aa}' +
            '.uj-t{width:100%;border-collapse:collapse;font-size:.84rem}.uj-t th{text-align:left;color:#71717a;font-size:.64rem;text-transform:uppercase;letter-spacing:.05em;padding:.4rem;border-bottom:1px solid #27272a}' +
            '.uj-t td{padding:.45rem .4rem;border-bottom:1px solid #1f1f23;vertical-align:middle}.uj-t td.n{font-variant-numeric:tabular-nums;white-space:nowrap}' +
            '.uj-t label{display:flex;gap:.4rem;align-items:center;cursor:pointer}.uj-t input[type=radio]{accent-color:#f59e0b}' +
            '.uj-chip{font-size:.66rem;font-weight:800;padding:.1rem .45rem;border-radius:999px;border:1px solid #3f3f46;color:#a1a1aa;white-space:nowrap}' +
            '.uj-chip.am{border-color:rgba(245,158,11,.45);color:#fbbf24;background:rgba(245,158,11,.1)}.uj-chip.bl{border-color:rgba(56,189,248,.4);color:#7dd3fc;background:rgba(56,189,248,.08)}' +
            '.uj-chip.rd{border-color:rgba(239,68,68,.45);color:#fca5a5;background:rgba(239,68,68,.08)}' +
            '.uj-par{border:1px solid #27272a;border-radius:.6rem;padding:.65rem .75rem;background:#141417;display:flex;flex-direction:column;gap:.45rem}' +
            '.uj-row{display:flex;gap:.4rem;flex-wrap:wrap;align-items:center}' +
            '.uj-hd{display:grid;grid-template-columns:1fr 1fr;gap:.6rem}@media(max-width:560px){.uj-hd{grid-template-columns:1fr}}' +
            '.uj-card{border:1.5px solid #27272a;border-radius:.6rem;padding:.6rem .7rem;cursor:pointer}.uj-card.on{border-color:#f59e0b;background:rgba(245,158,11,.06)}' +
            '.uj-card .tt{font-size:.66rem;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:#71717a}.uj-card.on .tt{color:#fbbf24}.uj-card b{display:block;font-size:.95rem;margin:.15rem 0}' +
            '.uj-sec{font-size:.68rem;font-weight:800;color:#a1a1aa;text-transform:uppercase;letter-spacing:.06em}' +
            '.uj-ab{margin:.2rem 0 0 1rem;padding:0}.uj-ab li{margin:.1rem 0}' +
            '#uj-banner{margin-bottom:.75rem;display:flex;gap:.6rem;align-items:center;flex-wrap:wrap}';
        document.head.appendChild(s);
    }
    function dialogo(titulo, sub, corpo, botoes) {
        css();
        const el = document.createElement('div');
        el.className = 'ujd';
        el.innerHTML = '<div class="ujd-b"><div class="ujd-h"><h3>' + titulo + '</h3>' + (sub ? '<div>' + sub + '</div>' : '') + '</div>' +
            '<div class="ujd-c">' + corpo + '</div><div class="ujd-f">' +
            botoes.map((b, i) => '<button type="button" class="uj-btn ' + (b.cls || '') + '" data-i="' + i + '"' + (b.disabled ? ' disabled' : '') + '>' + b.txt + '</button>').join('') + '</div></div>';
        document.body.appendChild(el);
        const fechar = () => { try { el.remove(); } catch (_) {} };
        el.querySelectorAll('.ujd-f button').forEach(btn => btn.addEventListener('click', () => {
            const b = botoes[Number(btn.dataset.i)];
            if (b && b.fn) b.fn(fechar, el, btn); else fechar();
        }));
        return { el, fechar };
    }

    // ---------------- possíveis duplicados ----------------
    const semAcento = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '');
    const normNome = (s) => semAcento(s).toLowerCase().replace(/\(.*?\)/g, ' ').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const nomeBase = (s) => normNome(s).replace(/\s*\d+$/, '').trim();
    const fone = (w) => { const d = String(w || '').replace(/\D/g, ''); return d.length >= 8 ? d.slice(-8) : ''; };
    function dist(a, b) {
        if (Math.abs(a.length - b.length) > 3) return 99;
        const m = []; for (let i = 0; i <= a.length; i++) { m[i] = [i]; }
        for (let j = 1; j <= b.length; j++) m[0][j] = j;
        for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
            m[i][j] = Math.min(m[i - 1][j] + 1, m[i][j - 1] + 1, m[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
        return m[a.length][b.length];
    }
    let _naoDup = new Set();
    let _naoDupCarregado = false;
    const chave = (a, b) => (a < b ? a + '|' + b : b + '|' + a);
    async function carregarNaoDup() {
        try {
            const c = clube(); if (!c) return;
            const { data } = await sb.from('jogador_nao_duplicados').select('a,b').eq('clube_id', c.id);
            _naoDup = new Set((data || []).map(r => chave(r.a, r.b)));
            _naoDupCarregado = true;
        } catch (_) {}
    }
    function sugestoes() {
        const js = lista().filter(j => j && j.id && !oculto(j));
        const pares = new Map();
        const add = (a, b, motivo, forte) => {
            if (a.id === b.id) return;
            const k = chave(a.id, b.id);
            if (_naoDup.has(k)) return;
            const p = pares.get(k) || { a, b, motivos: new Set(), forte: false };
            p.motivos.add(motivo); p.forte = p.forte || forte;
            pares.set(k, p);
        };
        // nome igual (ignorando número no fim)
        const porNome = new Map();
        js.forEach(j => { const n = nomeBase(j.nome); if (n.length >= 3) { (porNome.get(n) || porNome.set(n, []).get(n)).push(j); } });
        porNome.forEach(g => { for (let i = 0; i < g.length; i++) for (let k = i + 1; k < g.length; k++) {
            const nume = normNome(g[i].nome) !== normNome(g[k].nome);
            add(g[i], g[k], nume ? 'Nome igual + número no fim' : 'Nome igual', true);
        } });
        // mesmo WhatsApp
        const porFone = new Map();
        js.forEach(j => { const f = fone(j.whatsapp); if (f) (porFone.get(f) || porFone.set(f, []).get(f)).push(j); });
        const grupos = [];
        porFone.forEach(g => {
            if (g.length < 2) return;
            if (g.length > 2) { grupos.push(g); return; }
            const [a, b] = g;
            const tA = normNome(a.nome).split(' '), tB = normNome(b.nome).split(' ');
            const parecido = tA.some(x => x.length >= 3 && tB.includes(x)) || dist(normNome(a.nome), normNome(b.nome)) <= 3;
            add(a, b, 'Mesmo WhatsApp', parecido);
        });
        // nome parecido (erro de digitação)
        const ord = js.map(j => ({ j, n: normNome(j.nome) })).filter(x => x.n.length >= 8 && x.n.includes(' '));
        const porPrimeiro = new Map();
        ord.forEach(x => { const p = x.n.split(' ')[0]; (porPrimeiro.get(p) || porPrimeiro.set(p, []).get(p)).push(x); });
        porPrimeiro.forEach(g => { if (g.length > 40) return; for (let i = 0; i < g.length; i++) for (let k = i + 1; k < g.length; k++) {
            const d = dist(g[i].n, g[k].n);
            if (d > 0 && d <= 2) add(g[i].j, g[k].j, 'Nome parecido', true);
        } });
        const lista2 = [...pares.values()].sort((x, y) => (y.forte - x.forte) || x.a.nome.localeCompare(y.a.nome));
        const gruposF = grupos.filter(g => { for (let i = 0; i < g.length; i++) for (let k = i + 1; k < g.length; k++) if (!_naoDup.has(chave(g[i].id, g[k].id))) return true; return false; });
        return { pares: lista2, grupos: gruposF };
    }
    async function marcarNaoDup(ids) {
        const c = clube(); if (!c) return;
        const rows = [];
        for (let i = 0; i < ids.length; i++) for (let k = i + 1; k < ids.length; k++) {
            const [a, b] = ids[i] < ids[k] ? [ids[i], ids[k]] : [ids[k], ids[i]];
            rows.push({ clube_id: c.id, a, b, por: operador() });
            _naoDup.add(chave(a, b));
        }
        try { await sb.from('jogador_nao_duplicados').upsert(rows, { onConflict: 'clube_id,a,b' }); } catch (_) {}
    }

    function abrirRevisao() {
        const { pares, grupos } = sugestoes();
        let corpo = '';
        if (!pares.length && !grupos.length) corpo = '<div class="uj-ok">✓ Nenhum possível cadastro duplicado encontrado.</div>';
        pares.forEach((p, i) => {
            corpo += '<div class="uj-par" data-par="' + i + '"><div style="font-size:.9rem"><b>' + esc(p.a.nome) + '</b> · <b>' + esc(p.b.nome) + '</b></div>' +
                '<div class="uj-row">' + [...p.motivos].map(m => '<span class="uj-chip ' + (m === 'Mesmo WhatsApp' ? 'bl' : 'am') + '">' + esc(m) + '</span>').join('') +
                (p.forte ? '' : '<span class="uj-chip">nomes diferentes</span>') + '</div>' +
                '<div class="uj-row"><button type="button" class="uj-btn sm gold" data-cmp="' + i + '">Comparar e unificar</button><button type="button" class="uj-btn sm" data-nao="' + i + '">Não é a mesma pessoa</button></div></div>';
        });
        grupos.forEach((g, gi) => {
            corpo += '<div class="uj-par" data-grp="' + gi + '"><div style="font-size:.9rem">' + g.map(j => '<label style="display:inline-flex;gap:.3rem;align-items:center;margin-right:.7rem;cursor:pointer"><input type="checkbox" value="' + esc(j.id) + '" style="accent-color:#f59e0b"><b>' + esc(j.nome) + '</b></label>').join('') + '</div>' +
                '<div class="uj-row"><span class="uj-chip bl">Mesmo WhatsApp</span><span class="uj-chip">' + g.length + ' cadastros</span></div>' +
                '<div style="font-size:.76rem;color:#71717a">Mesmo número em ' + g.length + ' cadastros. Pode ser um número do clube usado no cadastro. Marque dois para comparar.</div>' +
                '<div class="uj-row"><button type="button" class="uj-btn sm gold" data-gcmp="' + gi + '">Comparar os 2 marcados</button><button type="button" class="uj-btn sm" data-gnao="' + gi + '">Não são a mesma pessoa</button></div></div>';
        });
        const d = dialogo('👥 Possíveis cadastros duplicados', 'Sugestões automáticas: quem decide é você. Marcados como "não é a mesma pessoa" não aparecem de novo.', corpo, [{ txt: 'Fechar' }]);
        d.el.querySelectorAll('[data-cmp]').forEach(b => b.addEventListener('click', () => { const p = pares[Number(b.dataset.cmp)]; d.fechar(); abrirComparar(p.a.id, p.b.id); }));
        d.el.querySelectorAll('[data-nao]').forEach(b => b.addEventListener('click', async () => { const p = pares[Number(b.dataset.nao)]; await marcarNaoDup([p.a.id, p.b.id]); b.closest('.uj-par').remove(); atualizarBanner(); }));
        d.el.querySelectorAll('[data-gcmp]').forEach(b => b.addEventListener('click', () => {
            const ids = [...b.closest('.uj-par').querySelectorAll('input:checked')].map(x => x.value);
            if (ids.length !== 2) return toast('⚠️ Marque exatamente 2 cadastros');
            d.fechar(); abrirComparar(ids[0], ids[1]);
        }));
        d.el.querySelectorAll('[data-gnao]').forEach(b => b.addEventListener('click', async () => { const g = grupos[Number(b.dataset.gnao)]; await marcarNaoDup(g.map(j => j.id)); b.closest('.uj-par').remove(); atualizarBanner(); }));
    }

    // ---------------- situação (resumo + em aberto) ----------------
    async function situacao(ids) {
        const { data, error } = await sb.rpc('jogadores_situacao', { p_ids: ids });
        if (error) throw new Error(error.message || String(error));
        return data || {};
    }
    function qtdAbertos(ab) { return ab ? (ab.torneios || []).length + (ab.cash || []).length + (ab.bar || []).length : 0; }
    function htmlAbertos(nome, ab) {
        if (!qtdAbertos(ab)) return '';
        const itens = [];
        (ab.torneios || []).forEach(t => itens.push('🏆 Torneio <b>' + esc(t.nome) + '</b> em aberto' + (t.iniciado_em ? ' (iniciado em ' + dataBR(t.iniciado_em) + ')' : ' (aguardando início)')));
        (ab.cash || []).forEach(c => itens.push('🃏 Sentado no cash <b>' + esc(c.mesa || '') + '</b>'));
        (ab.bar || []).forEach(c => itens.push('🍺 Comanda do bar aberta' + (Number(c.total) ? ' (' + fm(c.total) + ')' : '')));
        return '<div><b>' + esc(nome) + '</b><ul class="uj-ab">' + itens.map(x => '<li>' + x + '</li>').join('') + '</ul></div>';
    }

    // ---------------- comparar e unificar ----------------
    const CAMPOS = [['nome', 'Nome'], ['apelido', 'Apelido'], ['whatsapp', 'WhatsApp'], ['cidade', 'Cidade'], ['uf', 'UF'], ['email', 'E-mail']];

    function escolherOutro(j) {
        const opts = lista().filter(x => x && x.id !== j.id && !oculto(x)).sort((a, b) => a.nome.localeCompare(b.nome))
            .map(x => '<option value="' + esc(x.id) + '">' + esc(x.nome) + (x.apelido ? ' (' + esc(x.apelido) + ')' : '') + '</option>').join('');
        const d = dialogo('🔗 Unificar ' + esc(j.nome) + ' com…', 'Escolha o outro cadastro da mesma pessoa', '<select id="uj-outro" class="inp"><option value="">Selecionar jogador…</option>' + opts + '</select>', [
            { txt: 'Cancelar' },
            { txt: 'Comparar', cls: 'gold', fn: (f, el) => { const v = el.querySelector('#uj-outro').value; if (!v) return toast('⚠️ Escolha o jogador'); f(); abrirComparar(j.id, v); } },
        ]);
        try { PlayerSearch.mount('uj-outro', { placeholder: 'Digite nome ou apelido…' }); } catch (_) {}
        return d;
    }

    async function abrirComparar(idA, idB) {
        const A = porId(idA), B = porId(idB);
        if (!A || !B) return toast('⚠️ Cadastro não encontrado');
        let sit;
        try { sit = await situacao([idA, idB]); } catch (e) { return toast('⚠️ Não foi possível consultar os cadastros: ' + (e.message || e)); }
        const sA = sit[idA] || {}, sB = sit[idB] || {};
        // principal padrão: quem tem mais lançamentos
        let principal = (Number(sB.lancamentos) > Number(sA.lancamentos)) ? idB : idA;
        const render = (el) => {
            const P = principal === idA ? A : B, R = principal === idA ? B : A;
            const sP = principal === idA ? sA : sB, sR = principal === idA ? sB : sA;
            const abertos = qtdAbertos(sA.abertos) + qtdAbertos(sB.abertos);
            let h = '';
            if (abertos) {
                h += '<div class="uj-bad"><b>⛔ Não dá para unificar agora: tem coisa em aberto.</b><br>Feche antes e tente de novo.' +
                    '<div style="margin-top:.4rem">' + htmlAbertos(A.nome, sA.abertos) + htmlAbertos(B.nome, sB.abertos) + '</div></div>';
            } else {
                h += '<div class="uj-ok">✓ Nenhum dos dois está em torneio aberto, no cash ou com comanda do bar aberta.</div>';
            }
            h += '<div class="uj-hd">' + [A, B].map(j => {
                const s = j.id === idA ? sA : sB; const on = j.id === principal;
                return '<div class="uj-card' + (on ? ' on' : '') + '" data-prin="' + esc(j.id) + '"><div class="tt">' + (on ? '● Fica (principal)' : '○ Sai (unificado)') + '</div><b>' + esc(j.nome) + '</b>' +
                    '<span style="font-size:.76rem;color:#71717a">' + Number(s.lancamentos || 0) + ' lançamentos · ' + Number(s.torneios || 0) + ' torneios · último ' + dataBR(s.ultimo) + '</span>' +
                    (qtdAbertos(s.abertos) ? '<div style="margin-top:.3rem"><span class="uj-chip rd">em aberto</span></div>' : '') + '</div>';
            }).join('') + '</div>';
            h += '<div class="uj-sec">Dados do cadastro: escolha qual valor fica</div><table class="uj-t"><thead><tr><th>Campo</th><th>' + esc(P.nome) + '</th><th>' + esc(R.nome) + '</th></tr></thead><tbody>';
            CAMPOS.forEach(([k, lbl]) => {
                const vp = P[k] || '', vr = R[k] || '';
                if (!vp && !vr) return;
                const marcadoR = !vp && vr;
                h += '<tr><td>' + lbl + '</td><td><label><input type="radio" name="ujc-' + k + '" value="p"' + (marcadoR ? '' : ' checked') + '>' + (vp ? esc(vp) : '<span style="color:#52525b">vazio</span>') + '</label></td>' +
                    '<td><label><input type="radio" name="ujc-' + k + '" value="r"' + (marcadoR ? ' checked' : '') + '>' + (vr ? esc(vr) : '<span style="color:#52525b">vazio</span>') + '</label></td></tr>';
            });
            h += '</tbody></table>';
            h += '<div class="uj-sec">O que muda de dono</div><table class="uj-t"><thead><tr><th>Item</th><th>Fica</th><th>Sai</th></tr></thead><tbody>' +
                '<tr><td>Saldo no financeiro</td><td class="n">' + fm(sP.saldo) + '</td><td class="n">' + fm(sR.saldo) + '</td></tr>' +
                '<tr><td>Lançamentos (extrato)</td><td class="n">' + Number(sP.lancamentos || 0) + '</td><td class="n">' + Number(sR.lancamentos || 0) + '</td></tr>' +
                '<tr><td>Torneios jogados</td><td class="n">' + Number(sP.torneios || 0) + '</td><td class="n">' + Number(sR.torneios || 0) + '</td></tr>' +
                '<tr><td>Cash · bar</td><td class="n">' + Number(sP.cash || 0) + ' · ' + Number(sP.bar || 0) + '</td><td class="n">' + Number(sR.cash || 0) + ' · ' + Number(sR.bar || 0) + '</td></tr>' +
                '<tr><td>Créditos · tickets/vouchers</td><td class="n">' + Number(sP.creditos || 0) + ' · ' + Number(sP.tickets || 0) + '</td><td class="n">' + Number(sR.creditos || 0) + ' · ' + Number(sR.tickets || 0) + '</td></tr>' +
                '</tbody></table>' +
                '<div class="uj-info" style="font-size:.78rem">Clique no cartão para trocar qual cadastro fica. A prévia (próximo passo) é calculada no servidor e não grava nada.</div>';
            el.querySelector('.ujd-c').innerHTML = h;
            el.querySelectorAll('[data-prin]').forEach(c => c.addEventListener('click', () => { principal = c.dataset.prin; render(el); }));
            const bt = el.querySelector('.ujd-f button[data-i="1"]');
            if (bt) { bt.disabled = !!abertos; bt.title = abertos ? 'Feche o que está em aberto antes' : ''; }
        };
        const d = dialogo('🔗 Unificar cadastros', 'Escolha qual fica. Tudo do outro passa para ele.', '', [
            { txt: 'Cancelar' },
            { txt: 'Ver prévia →', cls: 'gold', fn: async (f, el, btn) => {
                const campos = {};
                const P = principal === idA ? A : B, R = principal === idA ? B : A;
                CAMPOS.forEach(([k]) => { const r = el.querySelector('input[name="ujc-' + k + '"]:checked'); if (r) campos[k] = (r.value === 'r' ? R[k] : P[k]) || ''; });
                btn.disabled = true; btn.textContent = 'Calculando…';
                try {
                    const { data, error } = await sb.rpc('jogadores_unificar', { p_principal: P.id, p_removido: R.id, p_campos: campos, p_motivo: '', p_por: operador(), p_simular: true });
                    if (error) throw new Error(error.message || String(error));
                    if (!data || !data.ok) {
                        if (data && data.erro === 'abertos') { sA.abertos = (data.abertos || {})[idA] || sA.abertos; sB.abertos = (data.abertos || {})[idB] || sB.abertos; render(el); btn.textContent = 'Ver prévia →'; return; }
                        throw new Error(erroTxt(data && data.erro));
                    }
                    f(); previa(P, R, campos, data);
                } catch (e) { btn.disabled = false; btn.textContent = 'Ver prévia →'; toast('⚠️ ' + (e.message || e)); }
            } },
        ]);
        render(d.el);
    }

    function erroTxt(c) {
        return ({ sem_permissao: 'Só administrador pode unificar.', abertos: 'Tem torneio, cash ou comanda em aberto.', ja_unificado: 'Um dos cadastros já foi unificado.',
                  motivo: 'Informe o motivo.', saldo: 'A soma dos saldos não bateu. Nada foi gravado.', sobrou: 'Sobrou lançamento no cadastro que sai. Nada foi gravado.',
                  invalido: 'Cadastros inválidos.', nao_encontrado: 'Cadastro não encontrado.' })[c] || ('Não foi possível (' + (c || 'erro') + ').');
    }

    function previa(P, R, campos, data) {
        const sp = data.principal || {}, sr = data.removido || {}, dp = data.depois || {};
        const nomeFinal = campos.nome || P.nome;
        const renome = nomeFinal !== P.nome ? ' (passa a se chamar ' + esc(nomeFinal) + ')' : '';
        let h = '<div class="uj-sec">Resultado</div><table class="uj-t"><thead><tr><th>Item</th><th>' + esc(P.nome) + ' (fica)</th><th>' + esc(R.nome) + ' (sai)</th><th>Depois</th></tr></thead><tbody>' +
            '<tr><td>Saldo no financeiro</td><td class="n">' + fm(sp.saldo) + '</td><td class="n">' + fm(sr.saldo) + '</td><td class="n"><b>' + fm(dp.saldo) + '</b></td></tr>' +
            '<tr><td>Lançamentos</td><td class="n">' + (sp.lancamentos || 0) + '</td><td class="n">' + (sr.lancamentos || 0) + '</td><td class="n"><b>' + (dp.lancamentos || 0) + '</b></td></tr>' +
            '<tr><td>Torneios</td><td class="n">' + (sp.torneios || 0) + '</td><td class="n">' + (sr.torneios || 0) + '</td><td class="n"><b>' + (dp.torneios || 0) + '</b></td></tr>' +
            '<tr><td>Cash · bar</td><td class="n">' + (sp.cash || 0) + ' · ' + (sp.bar || 0) + '</td><td class="n">' + (sr.cash || 0) + ' · ' + (sr.bar || 0) + '</td><td class="n"><b>' + (dp.cash || 0) + ' · ' + (dp.bar || 0) + '</b></td></tr>' +
            '</tbody></table>';
        const conf = data.conflitos || [];
        if (conf.length) {
            h += '<div class="uj-warn"><b>Os dois cadastros jogaram o mesmo torneio:</b><ul class="uj-ab">' + conf.map(c => '<li>' + esc(c.torneio) + ': posições ' + (c.posicoes || []).filter(x => x != null).join(' e ') + ' → fica a <b>' + c.fica + 'º</b>; quem caiu antes sobe uma posição.</li>').join('') + '</ul>As entradas e os pagamentos dos dois passam para quem fica, então o caixa não muda.</div>';
        }
        const rk = data.ranking || [];
        if (rk.length) {
            const lin = rk.slice().sort((a, b) => Math.abs(b.depois - b.antes) - Math.abs(a.depois - a.antes)).slice(0, 40)
                .map(x => '<tr><td>' + esc(x.nome || '') + '</td><td class="n">' + x.antes + '</td><td class="n"><b>' + x.depois + '</b></td><td class="n" style="color:' + (x.depois < x.antes ? '#fca5a5' : '#86efac') + '">' + (x.depois - x.antes > 0 ? '+' : '') + (x.depois - x.antes) + '</td></tr>').join('');
            h += '<div class="uj-warn"><b>O ranking muda para ' + rk.length + ' jogador' + (rk.length > 1 ? 'es' : '') + '.</b> Confira antes de confirmar. Se houver ajustes de pontos lançados à mão por causa dessa duplicidade, eles podem precisar de revisão depois.</div>' +
                '<table class="uj-t"><thead><tr><th>Jogador</th><th>Antes</th><th>Depois</th><th>Diferença</th></tr></thead><tbody>' + lin + '</tbody></table>';
        } else {
            h += '<div class="uj-ok">✓ Nenhum ponto de ranking muda.</div>';
        }
        h += '<div class="uj-ok">✓ Conferido no servidor: a soma dos saldos é a mesma antes e depois e não sobra nenhum lançamento no cadastro que sai.</div>' +
            '<div><label class="inp-label">Motivo *</label><input id="uj-motivo" class="inp" placeholder="Ex.: mesmo jogador cadastrado duas vezes"></div>' +
            '<div class="uj-info" style="font-size:.78rem">Nada é apagado. O cadastro "' + esc(R.nome) + '" que sai some da busca e fica marcado como unificado em "' + esc(P.nome) + '"' + renome + '. Depois de confirmar, esta tela recarrega para mostrar tudo atualizado.</div>';
        dialogo('🔍 Prévia da unificação', 'Sai: ' + esc(R.nome) + ' → fica: ' + esc(P.nome) + renome, h, [
            { txt: 'Voltar', fn: (f) => { f(); abrirComparar(P.id, R.id); } },
            { txt: 'Unificar cadastros', cls: 'ok', fn: async (f, el, btn) => {
                const motivo = ((el.querySelector('#uj-motivo') || {}).value || '').trim();
                if (motivo.length < 5) return toast('⚠️ Informe o motivo (mínimo 5 letras)');
                btn.disabled = true; btn.textContent = 'Unificando…';
                try {
                    const { data: r, error } = await sb.rpc('jogadores_unificar', { p_principal: P.id, p_removido: R.id, p_campos: campos, p_motivo: motivo, p_por: operador(), p_simular: false });
                    if (error) throw new Error(error.message || String(error));
                    if (!r || !r.ok) {
                        if (r && r.erro === 'abertos') { f(); toast('⛔ Algo foi aberto agora há pouco. Nada foi gravado.'); abrirComparar(P.id, R.id); return; }
                        throw new Error(erroTxt(r && r.erro));
                    }
                    try { logAudit && logAudit('JOGADOR_UNIFICA', 'Unificado: ' + R.nome + ' → ' + (campos.nome || P.nome) + ' · ' + motivo, { principal: P.id, removido: R.id }); } catch (_) {}
                    f();
                    dialogo('✅ Cadastros unificados', '', '<div class="uj-ok">Tudo de "' + esc(R.nome) + '" agora está em "' + esc(campos.nome || P.nome) + '".</div><div class="uj-info">A página vai recarregar para atualizar saldos, torneios e listas. Nas outras máquinas, apertar F5.</div>', [
                        { txt: 'Recarregar agora', cls: 'ok', fn: () => { try { location.reload(); } catch (_) {} } },
                    ]);
                    setTimeout(() => { try { location.reload(); } catch (_) {} }, 6000);
                } catch (e) { btn.disabled = false; btn.textContent = 'Unificar cadastros'; toast('⚠️ ' + (e.message || e)); }
            } },
        ]);
    }

    // ---------------- inutilizar / reativar ----------------
    async function inutilizar(id) {
        const j = porId(id); if (!j) return;
        let s;
        try { s = (await situacao([id]))[id] || {}; } catch (e) { return toast('⚠️ ' + (e.message || e)); }
        const saldo = Number(s.saldo) || 0;
        const ab = s.abertos;
        const bloqueado = Math.abs(saldo) >= 0.01 || qtdAbertos(ab) > 0;
        let h = '';
        if (qtdAbertos(ab)) h += '<div class="uj-bad"><b>⛔ Tem coisa em aberto:</b>' + htmlAbertos(j.nome, ab) + 'Feche antes de inutilizar.</div>';
        if (Math.abs(saldo) >= 0.01) h += '<div class="uj-bad"><b>⛔ Saldo ' + fm(saldo) + '</b> (' + (saldo < 0 ? 'a receber do jogador' : 'crédito do jogador') + '). Acerte o saldo antes, ou use "Unificar" se for duplicado.</div>';
        if (!bloqueado) h += '<div class="uj-ok">✓ Saldo ' + fm(0) + ' · ✓ nada em aberto</div>';
        h += '<div style="font-size:.86rem;color:#c4c4cc;line-height:1.6">O cadastro some da busca do caixa, do bar, dos convites e do ranking. O histórico continua nos relatórios. Dá para <b>reativar</b> em Jogadores → "Mostrar inutilizados".</div>' +
            '<div style="font-size:.78rem;color:#71717a">' + Number(s.lancamentos || 0) + ' lançamentos · ' + Number(s.torneios || 0) + ' torneios · último ' + dataBR(s.ultimo) + '</div>' +
            '<div><label class="inp-label">Motivo *</label><input id="uj-mot-in" class="inp" placeholder="Ex.: cadastro criado por engano"' + (bloqueado ? ' disabled' : '') + '></div>';
        dialogo('🚫 Inutilizar cadastro', esc(j.nome), h, [
            { txt: 'Cancelar' },
            { txt: 'Inutilizar', cls: 'red', disabled: bloqueado, fn: async (f, el, btn) => {
                const motivo = ((el.querySelector('#uj-mot-in') || {}).value || '').trim();
                if (motivo.length < 5) return toast('⚠️ Informe o motivo (mínimo 5 letras)');
                btn.disabled = true;
                try {
                    const { data, error } = await sb.rpc('jogador_inutilizar', { p_jogador: id, p_motivo: motivo, p_por: operador() });
                    if (error) throw new Error(error.message || String(error));
                    if (!data || !data.ok) throw new Error(data && data.erro === 'saldo' ? 'O jogador tem saldo ' + fm(data.saldo) + '.' : (data && data.erro === 'abertos' ? 'Tem torneio, cash ou comanda em aberto.' : erroTxt(data && data.erro)));
                    j.inativo = true; j.status = 'inativo'; j.inativoMotivo = motivo;
                    try { localStorage.setItem('ps_jogadores', JSON.stringify(lista())); } catch (_) {}
                    try { logAudit && logAudit('JOGADOR_INUTILIZA', 'Inutilizado: ' + j.nome + ' · ' + motivo, { id }); } catch (_) {}
                    f(); toast('✅ ' + j.nome + ' inutilizado'); try { renderJogadores(); } catch (_) {}
                } catch (e) { btn.disabled = false; toast('⚠️ ' + (e.message || e)); }
            } },
        ]);
    }
    async function reativar(id) {
        const j = porId(id); if (!j) return;
        try {
            const { data, error } = await sb.rpc('jogador_reativar', { p_jogador: id });
            if (error) throw new Error(error.message || String(error));
            if (!data || !data.ok) throw new Error(erroTxt(data && data.erro));
            j.inativo = false; delete j.status;
            try { localStorage.setItem('ps_jogadores', JSON.stringify(lista())); } catch (_) {}
            try { logAudit && logAudit('JOGADOR_REATIVA', 'Reativado: ' + j.nome, { id }); } catch (_) {}
            toast('✅ ' + j.nome + ' reativado'); try { renderJogadores(); } catch (_) {}
        } catch (e) { toast('⚠️ ' + (e.message || e)); }
    }

    // ---------------- tela Jogadores ----------------
    function atualizarBanner() {
        const pg = document.getElementById('page-jogadores'); if (!pg) return;
        let b = document.getElementById('uj-banner');
        if (!ativo()) { if (b) b.remove(); return; }
        css();
        if (!b) {
            b = document.createElement('div'); b.id = 'uj-banner';
            const filtros = document.getElementById('jogadores-filtros-perfil');
            if (filtros) filtros.insertAdjacentElement('afterend', b); else pg.prepend(b);
        }
        const { pares, grupos } = sugestoes();
        const n = pares.length + grupos.length;
        const nIn = lista().filter(j => j && j.inativo).length;
        b.innerHTML = (n ? '<div class="uj-warn" style="flex:1;display:flex;justify-content:space-between;align-items:center;gap:.6rem;padding:.5rem .8rem"><span>⚠️ <b>' + n + ' possíve' + (n > 1 ? 'is' : 'l') + ' cadastro' + (n > 1 ? 's' : '') + ' duplicado' + (n > 1 ? 's' : '') + '</b></span><button type="button" class="uj-btn sm gold" id="uj-revisar">Revisar</button></div>' : '') +
            '<label style="display:flex;gap:.4rem;align-items:center;font-size:.76rem;color:#a1a1aa;cursor:pointer;margin-left:auto"><input type="checkbox" id="uj-mostrar-in"' + (window._mostrarInutilizados ? ' checked' : '') + ' style="accent-color:#f59e0b">Mostrar inutilizados (' + nIn + ')</label>';
        const rv = document.getElementById('uj-revisar'); if (rv) rv.onclick = abrirRevisao;
        const mi = document.getElementById('uj-mostrar-in'); if (mi) mi.onchange = () => { window._mostrarInutilizados = mi.checked; try { renderJogadores(); } catch (_) {} };
    }
    let _agendado = false;
    function aoRenderLista() {
        if (!ativo()) { const b = document.getElementById('uj-banner'); if (b) b.remove(); window._mostrarInutilizados = false; return; }
        if (!_naoDupCarregado) { carregarNaoDup().then(() => atualizarBanner()); }
        if (_agendado) return; _agendado = true;
        setTimeout(() => { _agendado = false; atualizarBanner(); }, 50);
    }
    function botoesLinha(j) {
        if (!ehAdmin() || !j) return '';
        const id = esc(j.id);
        if (j.inativo) return '<button onclick="UnificarJogadores.reativar(\'' + id + '\')" class="btn-ghost" style="padding:.35rem .6rem;font-size:.72rem;margin-right:.3rem;" title="Reativar cadastro">↩ Reativar</button>';
        return '<button onclick="UnificarJogadores.unificar(\'' + id + '\')" class="btn-ghost" style="padding:.35rem .6rem;font-size:.72rem;margin-right:.3rem;" title="Unificar com outro cadastro da mesma pessoa"><i class="fa-solid fa-link"></i></button>' +
            '<button onclick="UnificarJogadores.inutilizar(\'' + id + '\')" class="btn-ghost" style="padding:.35rem .6rem;font-size:.72rem;margin-right:.3rem;" title="Inutilizar cadastro"><i class="fa-solid fa-ban"></i></button>';
    }

    // ---------------- novo jogador: aviso de parecido ----------------
    function checarNovo() {
        if (!flag()) return;
        const elN = document.getElementById('j-nome'), elW = document.getElementById('j-whatsapp'), elId = document.getElementById('j-edit-id');
        if (!elN || (elId && elId.value)) { const x = document.getElementById('uj-novo-aviso'); if (x) x.remove(); return; }
        const n = nomeBase(elN.value), f = fone(elW ? elW.value : '');
        let achados = [];
        if (n.length >= 4 || f) {
            lista().forEach(j => {
                if (!j || oculto(j)) return;
                const motivos = [];
                if (n.length >= 4 && nomeBase(j.nome) === n) motivos.push('mesmo nome');
                else if (n.length >= 8 && n.includes(' ') && dist(n, nomeBase(j.nome)) <= 2) motivos.push('nome parecido');
                if (f && fone(j.whatsapp) === f) motivos.push('mesmo WhatsApp');
                if (motivos.length) achados.push({ j, motivos });
            });
        }
        let box = document.getElementById('uj-novo-aviso');
        if (!achados.length || (box && box.dataset.ignorado === (n + '|' + f))) { if (box && !achados.length) box.remove(); return; }
        css();
        if (!box) { box = document.createElement('div'); box.id = 'uj-novo-aviso'; box.className = 'uj-warn'; box.style.marginTop = '.5rem'; elN.insertAdjacentElement('afterend', box); }
        achados = achados.slice(0, 3);
        box.innerHTML = achados.map(a => '⚠️ Já existe <b>' + esc(a.j.nome) + '</b> (' + a.motivos.join(', ') + ')').join('<br>') +
            '<div class="uj-row" style="margin-top:.45rem"><button type="button" class="uj-btn sm gold" id="uj-usar">Usar este cadastro</button><button type="button" class="uj-btn sm" id="uj-criar">Criar mesmo assim</button></div>';
        box.querySelector('#uj-usar').onclick = () => {
            const alvo = achados[0].j;
            try { closeModal('modal-jogador'); } catch (_) {}
            try { const s = document.getElementById('jogadores-search-input'); if (s) { s.value = alvo.nome; filtrarJogadores(alvo.nome); } } catch (_) {}
            toast('👉 Use o cadastro de ' + alvo.nome);
        };
        box.querySelector('#uj-criar').onclick = () => { box.dataset.ignorado = n + '|' + f; box.style.display = 'none'; };
        box.style.display = '';
    }
    document.addEventListener('input', (e) => { if (e.target && (e.target.id === 'j-nome' || e.target.id === 'j-whatsapp')) { try { checarNovo(); } catch (_) {} } });

    // ---------------- opção nas Configurações ----------------
    function cardOpcao() {
        // Fica em Configurações → Jogadores (junto com Importar Jogadores)
        const aba = document.getElementById('cfg-jogadores-cadastros') || document.getElementById('cfg-preferencias') || document.getElementById('cfg-clube');
        if (!aba || !ehAdmin() || document.getElementById('cfg-unificar-card')) return;
        const card = document.createElement('div');
        card.id = 'cfg-unificar-card';
        card.className = 'stat-card';
        card.style.cssText = 'margin-bottom:1rem;padding:1.25rem 1.5rem;';
        card.innerHTML = '<div style="font-size:.65rem;color:var(--gold);font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-bottom:.75rem;"><i class="fa-solid fa-user-gear"></i> Cadastros de jogadores</div>' +
            '<label style="display:flex;gap:.6rem;align-items:flex-start;cursor:pointer"><input type="checkbox" style="width:18px;height:18px;margin-top:2px;accent-color:#f5d572">' +
            '<span><b>👥 Unificar e inutilizar cadastros</b> <span id="uj-cfg-st" style="font-size:.6rem;font-weight:800;padding:.12rem .4rem;border-radius:.25rem;margin-left:.3rem"></span><br><span style="font-size:.78rem;color:#a1a1aa">Mostra possíveis cadastros duplicados na tela Jogadores, permite unificar (tudo passa para um cadastro só) e inutilizar cadastros criados por engano. Só administrador. Bloqueia se houver torneio, cash ou comanda em aberto.</span></span></label>';
        aba.appendChild(card);
        const cb = card.querySelector('input');
        cb.checked = flag();
        const st = () => { const e = card.querySelector('#uj-cfg-st'); if (e) { e.textContent = cb.checked ? 'LIGADO' : 'DESLIGADO'; e.style.background = cb.checked ? 'rgba(34,197,94,.15)' : '#27272a'; e.style.color = cb.checked ? '#86efac' : '#a1a1aa'; } };
        st(); cb.addEventListener('change', st);
        cb.addEventListener('change', async () => {
            const c = clube(); if (!c) return;
            const novo = Object.assign({}, c.config || {}, { [FLAG]: cb.checked });
            try {
                const { error } = await sb.from('clubes').update({ config: novo }).eq('id', c.id);
                if (error) throw error;
                c.config = novo; if (window.sbClube && window.sbClube !== c) window.sbClube.config = novo;
                toast(cb.checked ? '✅ Unificar cadastros ativado' : 'Unificar cadastros desativado');
                try { renderJogadores(); } catch (_) {}
            } catch (e) { cb.checked = !cb.checked; toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        });
    }
    setInterval(() => { try { cardOpcao(); } catch (_) {} }, 1500);

    window.UnificarJogadores = {
        ativo, aoRenderLista, botoesLinha, revisar: abrirRevisao,
        unificar: (id) => { const j = porId(id); if (j) escolherOutro(j); },
        comparar: abrirComparar, inutilizar, reativar, sugestoes,
    };
})();
