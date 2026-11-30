// ============================================================
// AJUSTES DE TORNEIO — StackOS
// ------------------------------------------------------------
// 1) Conferência de valores: resumo depois de criar o torneio e antes de iniciar,
//    com alertas comparando com o último torneio de mesmo nome.
//    Opção do clube "conferencia_torneio" (padrão DESLIGADO).
// 2) Valores com o torneio rodando (dentro de "Editar torneio"):
//    buy-in, buy-in duplo, rebuy simples/duplo e add-on.
//    - Tipo sem lançamento: muda direto (ex.: ativar add-on esquecido), com aviso de nível.
//    - Tipo com lançamentos: escolher "manter" (só daqui para frente) ou
//      "corrigir os anteriores" (só admin) → prévia → RPC atômica torneio_corrigir_valores.
//    Rake, taxa adm, staff, stack e fichas de tipos já vendidos continuam travados.
//    Opção do clube "corrigir_valores_torneio" (padrão DESLIGADO).
// NÃO altera nenhuma fórmula (getRake, getPrize, getStaff*): só usa para mostrar antes/depois.
// ============================================================
(function () {
    'use strict';

    const F_CONF = 'conferencia_torneio';
    const F_AJ = 'corrigir_valores_torneio';

    const clube = () => { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } };
    const flag = (k) => { try { const c = clube(); return !!(c && c.config && c.config[k]); } catch (_) { return false; } };
    const ehAdmin = () => { try { return (typeof _isCurrentAdmin === 'function' && _isCurrentAdmin()) || !!window._isSuperAdmin; } catch (_) { return false; } };
    const fm = (v) => (typeof formatMoney === 'function') ? formatMoney(v) : ('R$ ' + Number(v || 0).toFixed(2));
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const num = (v) => Number(v) || 0;
    const fx = (v) => num(v).toLocaleString('pt-BR');
    const nomeJ = (id) => { try { return getJogadorNome(id); } catch (_) { return '—'; } };
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const ehKO = (t) => !!t && ['bounty', 'pko', 'knockout'].includes(t.tipo);

    // Campos de valor que podem mudar com o torneio rodando
    // k: propriedade local · tipo: tipo da entrada · fk: fichas · col/fcol: colunas no banco
    const CAMPOS = [
        { k: 'buyin', tipo: 'buyin', label: 'Buy-in', fk: 'stack', col: 'buyin', fcol: 'stack', fichasTravadas: true },
        { k: 'buyinDuploValor', tipo: 'buyin_duplo', label: 'Buy-in duplo', fk: 'buyinDuploFichas', col: 'buyin_duplo_valor', fcol: 'buyin_duplo_fichas' },
        { k: 'rebuyValor', tipo: 'rebuy_simples', label: 'Rebuy simples', fk: 'rebuyFichas', col: 'rebuy_valor', fcol: 'rebuy_fichas', alias: 'rebuySimples' },
        { k: 'rebuyDuploValor', tipo: 'rebuy_duplo', label: 'Rebuy duplo', fk: 'rebuyDuploFichas', col: 'rebuy_duplo_valor', fcol: 'rebuy_duplo_fichas', alias: 'rebuyDuplo' },
        { k: 'addonValor', tipo: 'addon', label: 'Add-on', fk: 'addonFichas', col: 'addon_valor', fcol: 'addon_fichas' },
    ];
    const valorDe = (t, c) => num(t[c.k] || (c.alias ? t[c.alias] : 0));
    const fichasDe = (t, c) => num(t[c.fk]);

    // ---------------- Janela (por cima do "Editar torneio") ----------------
    function css() {
        if (document.getElementById('ajd-css')) return;
        const s = document.createElement('style');
        s.id = 'ajd-css';
        s.textContent =
            '.ajd{position:fixed;inset:0;z-index:10050;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.72);backdrop-filter:blur(3px);padding:16px}' +
            '.ajd-b{background:#18181b;border:1px solid #27272a;border-radius:.85rem;width:100%;max-width:720px;max-height:92vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.6);font-family:inherit;color:#e4e4e7}' +
            '.ajd-h{padding:1rem 1.25rem;border-bottom:1px solid #27272a;position:sticky;top:0;background:#18181b;z-index:1}' +
            '.ajd-h h3{margin:0;font-size:1.15rem;color:#fafafa}.ajd-h div{font-size:.82rem;color:#71717a;margin-top:.15rem}' +
            '.ajd-c{padding:1rem 1.25rem;display:flex;flex-direction:column;gap:.75rem}' +
            '.ajd-f{padding:.85rem 1.25rem;border-top:1px solid #27272a;display:flex;gap:.5rem;justify-content:flex-end;flex-wrap:wrap;position:sticky;bottom:0;background:#18181b}' +
            '.ajd-btn{padding:.7rem 1.1rem;border-radius:.5rem;border:1px solid #27272a;background:transparent;color:#a1a1aa;font-weight:700;font-size:.9rem;cursor:pointer;font-family:inherit}' +
            '.ajd-btn.ok{background:#16a34a;border-color:#16a34a;color:#fff}.ajd-btn.gold{background:#d97706;border-color:#d97706;color:#fff}' +
            '.ajd-btn:disabled{opacity:.5;cursor:not-allowed}' +
            '.ajd-ok,.ajd-warn,.ajd-bad,.ajd-info{padding:.6rem .8rem;border-radius:.5rem;font-size:.86rem;line-height:1.55}' +
            '.ajd-ok{background:rgba(34,197,94,.08);border:1px solid rgba(34,197,94,.28);color:#bbf7d0}' +
            '.ajd-warn{background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.3);color:#fde68a}' +
            '.ajd-bad{background:rgba(239,68,68,.08);border:1px solid rgba(239,68,68,.3);color:#fecaca}' +
            '.ajd-info{background:#0f0f12;border:1px solid #27272a;color:#a1a1aa}' +
            '.ajd-t{width:100%;border-collapse:collapse;font-size:.86rem}.ajd-t th{text-align:left;color:#71717a;font-size:.62rem;text-transform:uppercase;letter-spacing:.05em;padding:.35rem .4rem;border-bottom:1px solid #27272a;font-weight:700}' +
            '.ajd-t td{padding:.45rem .4rem;border-bottom:1px solid #1f1f23;vertical-align:top}.ajd-t td.n{font-variant-numeric:tabular-nums;white-space:nowrap}' +
            '.ajd-t tr.al td{background:rgba(245,158,11,.07)}' +
            '.ajd-opt{display:flex;gap:.6rem;align-items:flex-start;border:1px solid #27272a;border-radius:.55rem;padding:.7rem .85rem;cursor:pointer;font-size:.9rem}' +
            '.ajd-opt input{margin-top:3px;accent-color:#f59e0b}.ajd-opt small{display:block;color:#8a8a93;margin-top:2px;font-size:.8rem}' +
            '.ajd-item{border:1px solid #27272a;border-radius:.6rem;padding:.75rem;display:flex;flex-direction:column;gap:.5rem;background:#131316}' +
            '.ajd-old{color:#f87171;text-decoration:line-through}.ajd-new{color:#4ade80;font-weight:800}' +
            '.ajd-res{display:grid;grid-template-columns:repeat(4,1fr);gap:.45rem}@media(max-width:560px){.ajd-res{grid-template-columns:1fr 1fr}}' +
            '.ajd-res div{background:#0f0f12;border:1px solid #27272a;border-radius:.5rem;padding:.5rem .6rem;font-size:.72rem;color:#71717a}' +
            '.ajd-res b{display:block;font-size:.9rem;color:#e4e4e7;font-variant-numeric:tabular-nums;margin-top:2px}' +
            '.ajd-sec{font-size:.66rem;font-weight:800;color:#a1a1aa;text-transform:uppercase;letter-spacing:.06em}' +
            '.ajd-tag{font-size:.62rem;font-weight:800;padding:.1rem .4rem;border-radius:.3rem;white-space:nowrap}' +
            '.ajd-tag.ab{background:rgba(56,189,248,.12);color:#7dd3fc}.ajd-tag.cr{background:rgba(34,197,94,.12);color:#86efac}' +
            '.aj-intro{font-size:.82rem;color:#c4c4cc;line-height:1.55;margin-bottom:.85rem}' +
            '.aj-card{border:1px solid #2a2a30;border-radius:.6rem;padding:.75rem .85rem;margin-bottom:.6rem;background:#131316}' +
            '.aj-card.tem{border-color:rgba(245,158,11,.35);background:rgba(245,158,11,.03)}' +
            '.aj-card-h{display:flex;align-items:center;justify-content:space-between;gap:.5rem;margin-bottom:.55rem}' +
            '.aj-card-t{font-size:1rem;font-weight:800;color:#fafafa}.aj-card-t small{font-size:.72rem;color:#71717a;font-weight:600}' +
            '.aj-pill{font-size:.75rem;font-weight:800;padding:.22rem .6rem;border-radius:999px;white-space:nowrap}' +
            '.aj-pill.am{background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.4)}' +
            '.aj-pill.gr{background:rgba(113,113,122,.12);color:#a1a1aa;border:1px solid #3f3f46}' +
            '.aj-card-g{display:grid;grid-template-columns:1fr 1fr;gap:.7rem}@media(max-width:560px){.aj-card-g{grid-template-columns:1fr}}' +
            '.aj-lbl{display:block;font-size:.74rem;font-weight:700;color:#a1a1aa;margin-bottom:.3rem;text-transform:uppercase;letter-spacing:.04em}' +
            '.aj-in{font-size:1.15rem!important;font-weight:700;padding:.65rem .8rem!important;font-variant-numeric:tabular-nums}' +
            '.aj-in.trav{opacity:1!important;color:#8a8a93!important;background:#0c0c0f!important;border-style:dashed!important;cursor:not-allowed}' +
            '.aj-st{font-size:.76rem;font-weight:700;margin-top:.35rem}.aj-st.lk{color:#f87171}.aj-st.ok{color:#4ade80}' +
            '.aj-trav{border:1px solid rgba(239,68,68,.35);background:rgba(239,68,68,.05);border-radius:.6rem;padding:.75rem .85rem;margin-top:.2rem}' +
            '.aj-trav-t{font-size:.9rem;font-weight:800;color:#fca5a5;margin-bottom:.5rem}' +
            '.aj-chips{display:flex;flex-wrap:wrap;gap:.4rem}.aj-chips span{font-size:.8rem;color:#d4d4d8;background:#18181b;border:1px solid #3f3f46;border-radius:.45rem;padding:.3rem .6rem}.aj-chips b{color:#fff}' +
            '.aj-trav-s{font-size:.76rem;color:#a1a1aa;margin-top:.5rem}';
        document.head.appendChild(s);
    }
    function dialogo(titulo, sub, corpo, botoes) {
        css();
        const el = document.createElement('div');
        el.className = 'ajd';
        el.innerHTML = '<div class="ajd-b"><div class="ajd-h"><h3>' + titulo + '</h3>' + (sub ? '<div>' + sub + '</div>' : '') + '</div>' +
            '<div class="ajd-c">' + corpo + '</div><div class="ajd-f">' +
            botoes.map((b, i) => '<button type="button" class="ajd-btn ' + (b.cls || '') + '" data-i="' + i + '">' + b.txt + '</button>').join('') + '</div></div>';
        document.body.appendChild(el);
        const fechar = () => { try { el.remove(); } catch (_) {} };
        el.querySelectorAll('.ajd-f button').forEach(btn => btn.addEventListener('click', () => {
            const b = botoes[Number(btn.dataset.i)];
            if (b && b.fn) b.fn(fechar, el, btn); else fechar();
        }));
        return { el, fechar };
    }

    // ============================================================
    // 1) CONFERÊNCIA DE VALORES
    // ============================================================
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
    function anterior(t) {
        try {
            const n = norm(t.nome);
            if (!n) return null;
            const lista = ((typeof torneios !== 'undefined' ? torneios : null) || [])
                .filter(x => x && x.id !== t.id && norm(x.nome) === n && ((x.entries || []).length > 0 || x.iniciadoEm));
            if (!lista.length) return null;
            lista.sort((a, b) => num(b.iniciadoEm || b.criadoEm) - num(a.iniciadoEm || a.criadoEm));
            return lista[0];
        } catch (_) { return null; }
    }
    function staffTxt(t) {
        const p = [];
        try { if (typeof _staffFixoAtivo === 'function' ? _staffFixoAtivo(t) : t.staffFixoAtivo) p.push(fm(t.staffFixoValor) + ' por ação (' + (t.staffFixoModo === 'adicional' ? 'por fora' : 'embutido') + ')'); } catch (_) {}
        if (t.staffCascataAtivo && num(t.staffPct) > 0) p.push(num(t.staffPct) + '% cascata');
        return p.join(' + ') || 'sem staff';
    }
    function alertas(t, prev) {
        const al = {}; const gerais = [];
        const add = (k, m) => { (al[k] = al[k] || []).push(m); };
        if (prev) {
            const quando = prev.iniciadoEm ? new Date(prev.iniciadoEm).toLocaleDateString('pt-BR') : '';
            const ref = 'no último "' + esc(prev.nome) + '"' + (quando ? ' (' + quando + ')' : '');
            CAMPOS.forEach(c => {
                const a = valorDe(t, c), b = valorDe(prev, c);
                if (a !== b) add(c.k, c.label + ': ' + fm(a) + ', ' + ref + ' era ' + fm(b) + (a === 0 && b > 0 ? ' — <b>está sem ' + c.label.toLowerCase() + '?</b>' : ''));
                const fa = fichasDe(t, c), fb = fichasDe(prev, c);
                if (a > 0 && b > 0 && fa !== fb) add(c.k, c.label + ': ' + fx(fa) + ' fichas, ' + ref + ' eram ' + fx(fb));
            });
            if (num(t.taxaAdm) !== num(prev.taxaAdm)) add('taxa', 'Taxa adm: ' + fm(t.taxaAdm) + ', ' + ref + ' era ' + fm(prev.taxaAdm));
            if (num(t.rake) !== num(prev.rake)) add('rake', 'Rake: ' + num(t.rake) + '%, ' + ref + ' era ' + num(prev.rake) + '%');
            if (staffTxt(t) !== staffTxt(prev)) add('staff', 'Staff: ' + staffTxt(t) + ', ' + ref + ' era ' + staffTxt(prev));
        }
        const rs = valorDe(t, CAMPOS[2]), rd = valorDe(t, CAMPOS[3]);
        if (rs > 0 && rd > 0 && rd <= rs) add('rebuyDuploValor', 'Rebuy duplo (' + fm(rd) + ') menor ou igual ao simples (' + fm(rs) + ')');
        if (rs > 0 && rd > 0 && fichasDe(t, CAMPOS[3]) > 0 && fichasDe(t, CAMPOS[3]) <= fichasDe(t, CAMPOS[2])) add('rebuyDuploValor', 'Rebuy duplo com fichas menores ou iguais às do simples');
        CAMPOS.forEach(c => { if (!c.fichasTravadas && valorDe(t, c) > 0 && fichasDe(t, c) <= 0) add(c.k, c.label + ' com valor mas sem fichas'); });
        if (num(t.stack) <= 0) add('buyin', 'Stack inicial sem fichas');
        try {
            const temBreakAddon = (t.blinds || []).some(b => b && b.isBreak && (b.breakDeCompras || b.break_de_compras));
            if (valorDe(t, CAMPOS[4]) <= 0 && (num(t.addonAte) > 0 || temBreakAddon)) add('addonValor', 'Tem nível/intervalo de add-on configurado, mas o add-on está sem valor');
        } catch (_) {}
        if (!prev) gerais.push('Não achei um torneio anterior com o mesmo nome para comparar. Confira com atenção.');
        return { al, gerais };
    }
    function tabelaConferencia(t, al) {
        const linha = (k, label, val, extra) => '<tr class="' + (al[k] ? 'al' : '') + '"><td>' + (al[k] ? '⚠️ ' : '') + label + '</td><td class="n"><b>' + val + '</b></td><td class="n">' + (extra || '') + '</td></tr>';
        let h = '<table class="ajd-t"><thead><tr><th>Item</th><th>Valor</th><th>Fichas</th></tr></thead><tbody>';
        CAMPOS.forEach(c => {
            const v = valorDe(t, c);
            if (c.k !== 'buyin' && v <= 0 && !al[c.k]) return;
            h += linha(c.k, c.label, v > 0 || c.k === 'buyin' ? fm(v) : '—', v > 0 || c.k === 'buyin' ? fx(fichasDe(t, c)) : '');
        });
        if (t.buyinPromoAtivo) h += linha('promo', 'Early Bird', fm(t.buyinPromoValor), fx(t.buyinPromoFichas) + ' · até N' + num(t.buyinPromoAteNivel));
        if (num(t.reentryValor) > 0) h += linha('reentry', 'Reentrada', fm(t.reentryValor), num(t.reentryMultiploMax) > 1 ? 'até ' + num(t.reentryMultiploMax) + 'x' : '');
        if (t.last_chance_ativo) h += linha('lc', 'Last Chance', fm(t.last_chance_valor), fx(t.last_chance_fichas));
        h += linha('taxa', 'Taxa adm', num(t.taxaAdm) > 0 ? fm(t.taxaAdm) : '—', '');
        h += linha('rake', 'Rake', num(t.rake) + '%', '');
        h += linha('staff', 'Staff', esc(staffTxt(t)), '');
        try {
            const mc = typeof _resolverNivelMaxCompras === 'function' ? _resolverNivelMaxCompras(t) : null;
            const ma = typeof _resolverNivelMaxAddon === 'function' ? _resolverNivelMaxAddon(t) : null;
            h += linha('travas', 'Entradas / add-on até', (mc ? 'N' + mc : 'sem trava') + ' / ' + (ma ? 'N' + ma : 'sem trava'), '');
        } catch (_) {}
        return h + '</tbody></table>';
    }
    function corpoConferencia(t) {
        const prev = anterior(t);
        const { al, gerais } = alertas(t, prev);
        const msgs = [].concat(...Object.values(al));
        let h = tabelaConferencia(t, al);
        if (msgs.length) h += '<div class="ajd-warn"><b>Confira:</b><br>• ' + msgs.join('<br>• ') + '<br><span style="color:#a1a1aa">Se foi de propósito, é só confirmar.</span></div>';
        else if (prev) h += '<div class="ajd-ok">✓ Valores iguais ao último "' + esc(prev.nome) + '".</div>';
        gerais.forEach(g => { h += '<div class="ajd-info">' + g + '</div>'; });
        h += '<div class="ajd-info">Depois da primeira entrada, rake, taxa, staff e fichas ficam travados.</div>';
        return { h, temAlerta: msgs.length > 0 };
    }
    function idxDe(t) { try { return torneios.findIndex(x => x && x.id === t.id); } catch (_) { return -1; } }

    const ConfTorneio = {
        ativo: () => flag(F_CONF),
        aposCriar(t) {
            if (!flag(F_CONF) || !t) return;
            setTimeout(() => {
                const { h } = corpoConferencia(t);
                dialogo('📋 Confira os valores do torneio', esc(t.nome) + ' · recém-criado', h, [
                    { txt: '✏️ Corrigir', fn: (f) => { f(); const i = idxDe(t); if (i >= 0 && typeof abrirEditarTorneio === 'function') abrirEditarTorneio(i); } },
                    { txt: '✓ Está tudo certo', cls: 'ok', fn: (f) => { f(); try { logAudit && logAudit('TORNEIO_CONFERENCIA', 'Valores conferidos após criar: ' + t.nome, { id: t.id }); } catch (_) {} } },
                ]);
            }, 350);
        },
        antesDeIniciar(t) {
            return new Promise(resolve => {
                if (!flag(F_CONF) || !t) return resolve(true);
                const { h } = corpoConferencia(t);
                dialogo('📋 Confira antes de iniciar', esc(t.nome), h, [
                    { txt: 'Cancelar', fn: (f) => { f(); resolve(false); } },
                    { txt: '✏️ Corrigir', fn: (f) => { f(); resolve(false); const i = idxDe(t); if (i >= 0 && typeof abrirEditarTorneio === 'function') abrirEditarTorneio(i); } },
                    { txt: '✓ Confirmar e iniciar', cls: 'ok', fn: (f) => { f(); try { logAudit && logAudit('TORNEIO_CONFERENCIA', 'Valores conferidos ao iniciar: ' + t.nome, { id: t.id }); } catch (_) {} resolve(true); } },
                ]);
            });
        },
    };

    // ============================================================
    // 2) VALORES COM O TORNEIO RODANDO
    // ============================================================
    const lancados = (t, tipo) => (t.entries || []).filter(e => e && e.tipo === tipo);
    const elegiveis = (t, tipo, valor) => lancados(t, tipo).filter(e => num(e.valor) === num(valor) && !e.isPromo);

    function secaoRodando(t) {
        css();
        let h = '<div class="edit-coll edit-coll-open" id="edit-coll-ajrod">' +
            '<div class="edit-coll-head" onclick="_editToggleColl(\'ajrod\')">' +
                '<div style="display:flex;align-items:center;gap:.5rem;font-size:.95rem;font-weight:700;"><span class="edit-chev">▶</span><i class="fa-solid fa-dollar-sign" style="color:#f59e0b;"></i><span>Valores (torneio em andamento)</span></div>' +
                '<span class="edit-coll-status" style="color:#f59e0b;font-size:.75rem;font-weight:700;">Com conferência</span>' +
            '</div><div class="edit-coll-body">' +
            '<div class="aj-intro">Ao salvar, o sistema mostra o que muda. Se já existem compras com o valor antigo, você escolhe entre <b>manter como estão</b> ou <b>corrigir</b>' + (ehAdmin() ? '' : ' (corrigir os anteriores é só para administrador)') + '.</div>';
        CAMPOS.forEach(c => {
            const lanc = lancados(t, c.tipo);
            const n = lanc.length;
            const travaF = c.fichasTravadas || n > 0;
            const v = valorDe(t, c);
            const nome = (typeof _nomeAcaoTorneio === 'function' && (c.tipo === 'buyin' || c.tipo === 'buyin_duplo')) ? _nomeAcaoTorneio(t, c.tipo, c.label) : c.label;
            const pillLanc = n
                ? '<span class="aj-pill am">' + n + ' lançado' + (n > 1 ? 's' : '') + '</span>'
                : '<span class="aj-pill gr">nenhum lançado</span>';
            h += '<div class="aj-card' + (n ? ' tem' : '') + '">' +
                '<div class="aj-card-h"><span class="aj-card-t">' + esc(nome) + (nome !== c.label ? ' <small>(' + c.label + ')</small>' : '') + '</span>' + pillLanc + '</div>' +
                '<div class="aj-card-g">' +
                    '<div><label class="aj-lbl">Valor R$</label>' +
                    '<input id="aj-v-' + c.k + '" class="inp aj-in" type="number" min="0" step="0.01" value="' + v + '"></div>' +
                    '<div><label class="aj-lbl">Fichas' + (c.fichasTravadas ? ' (stack inicial)' : '') + '</label>' +
                    '<input id="aj-f-' + c.k + '" class="inp aj-in' + (travaF ? ' trav' : '') + '" type="number" min="0" value="' + fichasDe(t, c) + '"' + (travaF ? ' disabled' : '') + '>' +
                    '<div class="aj-st ' + (travaF ? 'lk' : 'ok') + '">' + (travaF ? '🔒 Travado: já existem compras' : '✏️ Pode editar: nenhuma compra') + '</div></div>' +
                '</div></div>';
        });
        h += '<div class="aj-trav"><div class="aj-trav-t">🔒 Travados com o torneio rodando</div>' +
            '<div class="aj-chips"><span>Rake <b>' + num(t.rake) + '%</b></span><span>Taxa adm <b>' + fm(t.taxaAdm) + '</b></span><span>Staff <b>' + esc(staffTxt(t)) + '</b></span><span>Stack inicial <b>' + fx(t.stack) + '</b></span></div>' +
            '<div class="aj-trav-s">Eles mudariam as contas das compras já feitas.</div>' +
            (ehKO(t) ? '<div class="aj-trav-s" style="color:#fde68a">Torneio KO: corrigir os lançamentos anteriores não está disponível (o bounty depende do valor de cada entrada). Mudanças valem só daqui para frente.</div>' : '') +
            '</div></div></div>';
        return h;
    }

    function lerMudancas(t) {
        const mud = []; let erro = null;
        CAMPOS.forEach(c => {
            const elV = document.getElementById('aj-v-' + c.k);
            const elF = document.getElementById('aj-f-' + c.k);
            if (!elV) return;
            const novo = Math.round((parseFloat(elV.value) || 0) * 100) / 100;
            if (novo < 0 || isNaN(novo)) { erro = c.label + ': valor inválido'; return; }
            const antes = valorDe(t, c);
            const fEdit = elF && !elF.disabled;
            const novoF = fEdit ? (parseInt(elF.value) || 0) : fichasDe(t, c);
            const antesF = fichasDe(t, c);
            if (novo !== antes || novoF !== antesF) mud.push({ c, antes, novo, antesF, novoF, lanc: lancados(t, c.tipo).length, elig: elegiveis(t, c.tipo, antes) });
            if (novo > 0 && !c.fichasTravadas && novoF <= 0) erro = c.label + ': informe as fichas';
        });
        return { mud, erro };
    }

    function avisoAddon(t, m) {
        if (m.c.k !== 'addonValor' || m.novo <= 0) return '';
        try {
            if (typeof _tipoBloqueadoPorTrava !== 'function') return '';
            const clone = Object.assign({}, t, { addonValor: m.novo, addonFichas: m.novoF });
            const r = _tipoBloqueadoPorTrava(clone, 'addon');
            if (r && r.bloqueado) return '<div class="ajd-warn">⚠️ Neste momento o add-on fica <b>bloqueado</b>: ' + esc(r.motivo) + '.<br>Se ainda é para vender, ajuste "Add-on até nível" em <b>Travas de nível</b> ou abra a janela de compras.</div>';
            return '<div class="ajd-ok">✓ O add-on fica liberado agora (nível atual ' + (num(t.nivelAtual) + 1) + ' na estrutura). A TV passa a mostrar na próxima atualização.</div>';
        } catch (_) { return ''; }
    }

    function aplicarConfig(t, mud) {
        const upd = {}; const agora = Date.now();
        t.cfgTs = (t.cfgTs && typeof t.cfgTs === 'object') ? t.cfgTs : {};
        mud.forEach(m => {
            if (m.novo !== m.antes) { t[m.c.k] = m.novo; if (m.c.alias) t[m.c.alias] = m.novo; upd[m.c.col] = m.novo; t.cfgTs[m.c.col] = Math.max(agora, num(t.cfgTs[m.c.col]) + 1); }
            if (m.novoF !== m.antesF && !m.c.fichasTravadas) { t[m.c.fk] = m.novoF; upd[m.c.fcol] = m.novoF; t.cfgTs[m.c.fcol] = Math.max(agora, num(t.cfgTs[m.c.fcol]) + 1); }
        });
        return upd;
    }
    async function gravarConfig(t, upd) {
        if (!Object.keys(upd).length || typeof sb === 'undefined' || !t.id) return;
        try {
            upd.cfg_ts = Object.assign({}, t.cfgTs);
            const { error } = await sb.from('torneios').update(upd).eq('id', t.id);
            if (error) throw error;
        } catch (e) { console.warn('[AJUSTE] gravar config:', e); }
    }
    function auditar(t, mud, corrigidos, motivo) {
        try {
            mud.forEach(m => {
                const partes = [];
                if (m.novo !== m.antes) partes.push(m.c.label + ' ' + fm(m.antes) + ' → ' + fm(m.novo));
                if (m.novoF !== m.antesF && !m.c.fichasTravadas) partes.push(m.c.label + ' fichas ' + fx(m.antesF) + ' → ' + fx(m.novoF));
                const cor = corrigidos[m.c.k];
                logAudit && logAudit(cor ? 'TORNEIO_CORRECAO' : 'TORNEIO_EDITA',
                    'Torneio rodando "' + t.nome + '": ' + partes.join(' · ') + (cor ? ' · ' + cor + ' lançamento(s) anterior(es) corrigido(s) · ' + motivo : (m.elig.length ? ' · lançamentos anteriores mantidos' : '')),
                    { id: t.id });
            });
        } catch (_) {}
    }

    // Prévia: contas do torneio antes/depois usando as MESMAS funções do app numa cópia
    function contas(t) {
        const g = (fn) => { try { return typeof window[fn] === 'function' ? num(window[fn](t)) : 0; } catch (_) { return 0; } };
        return { bruto: g('getBrutoTotal'), rake: g('getRake'), staff: g('getStaffFixo') + g('getStaffCascata'), prize: g('getPrize') };
    }

    function previa(t, cor, mud) {
        return new Promise(resolve => {
            const clone = Object.assign({}, t, { entries: (t.entries || []).map(e => Object.assign({}, e)) });
            const porId = new Map(clone.entries.map(e => [e.id, e]));
            const porJog = new Map();
            let totalDiff = 0;
            cor.forEach(m => {
                m.elig.forEach(e => {
                    const ce = porId.get(e.id); if (ce) ce.valor = m.novo;
                    const d = m.antes - m.novo; totalDiff += d;
                    const x = porJog.get(e.jogadorId) || { itens: {}, diff: 0 };
                    const key = m.c.label + '|' + m.antes + '|' + m.novo;
                    x.itens[key] = x.itens[key] || { label: m.c.label, de: m.antes, para: m.novo, n: 0 };
                    x.itens[key].n++; x.diff += d;
                    porJog.set(e.jogadorId, x);
                });
            });
            const a = contas(t), b = contas(clone);
            const ok = Math.abs((a.bruto - b.bruto) - totalDiff) < 0.005;
            let linhas = '';
            [...porJog.entries()].sort((p, q) => nomeJ(p[0]).localeCompare(nomeJ(q[0]))).forEach(([jid, x]) => {
                const saldo = (typeof getSaldoJogador === 'function') ? num(getSaldoJogador(jid)) : 0;
                const depois = saldo + x.diff;
                const itens = Object.values(x.itens).map(i => i.label + (i.n > 1 ? ' (' + i.n + 'x)' : '') + ': <span class="ajd-old">' + fm(i.de * i.n) + '</span> → <span class="ajd-new">' + fm(i.para * i.n) + '</span>').join('<br>');
                const sit = depois > 0.005 ? '<span class="ajd-tag cr">fica com crédito ' + fm(depois) + '</span>' : (depois < -0.005 ? '<span class="ajd-tag ab">em aberto ' + fm(-depois) + '</span>' : '<span class="ajd-tag cr">quitado</span>');
                linhas += '<tr><td>' + esc(nomeJ(jid)) + '</td><td>' + itens + '</td><td class="n">' + fm(saldo) + ' → <b>' + fm(depois) + '</b><br>' + sit + '</td></tr>';
            });
            const res = (lbl, x, y) => '<div>' + lbl + '<b>' + (Math.abs(x - y) < 0.005 ? fm(y) + '<br><span style="color:#71717a;font-weight:600">sem mudança</span>' : '<span class="ajd-old">' + fm(x) + '</span><br><span class="ajd-new">' + fm(y) + '</span>') + '</b></div>';
            let pp = '';
            try {
                const pj = t.premiacaoProj;
                const soma = pj && Array.isArray(pj.valores) ? pj.valores.reduce((s, v) => s + num(v), 0) : 0;
                if (soma > 0) pp = '<div class="ajd-warn">A premiação está montada em valores (soma ' + fm(soma) + '). Depois da correção, confira a tela de premiação com o prize pool novo.</div>';
            } catch (_) {}
            const corpo =
                '<table class="ajd-t"><thead><tr><th>Jogador</th><th>Lançado → correto</th><th>Saldo antes → depois</th></tr></thead><tbody>' + linhas + '</tbody></table>' +
                '<div class="ajd-info" style="font-size:.7rem">Quem ainda não pagou fica com o débito menor. Quem já pagou fica com a diferença de crédito no saldo (dá para devolver em dinheiro pelo caixa). Nenhum pagamento é alterado.</div>' +
                '<div class="ajd-sec">Impacto no torneio</div>' +
                '<div class="ajd-res">' + res('Arrecadado', a.bruto, b.bruto) + res('Rake', a.rake, b.rake) + res('Staff', a.staff, b.staff) + res('Prize pool', a.prize, b.prize) + '</div>' +
                (ok ? '<div class="ajd-ok" style="font-size:.72rem">✓ Conferido: o arrecadado muda exatamente ' + fm(totalDiff) + ', igual à soma das correções dos jogadores. As fórmulas de rake, staff e prize são as de sempre.</div>'
                    : '<div class="ajd-bad">⛔ As contas não fecharam (diferença inesperada no arrecadado). A correção está bloqueada. Avise o suporte.</div>') +
                pp +
                '<div><label class="inp-label">Motivo *</label><input id="ajd-motivo" class="inp" placeholder="Ex.: rebuy cadastrado errado, o certo é R$ 150"></div>';
            dialogo('🔍 Prévia da correção', esc(t.nome) + ' · ' + cor.map(m => m.c.label + ' ' + fm(m.antes) + ' → ' + fm(m.novo) + ' (' + m.elig.length + ')').join(' · '), corpo, [
                { txt: 'Voltar', fn: (f) => { f(); resolve(null); } },
                { txt: 'Confirmar correção', cls: 'ok', fn: (f, el, btn) => {
                    if (!ok) return toast('⛔ Correção bloqueada: as contas não fecharam');
                    const motivo = ((el.querySelector('#ajd-motivo') || {}).value || '').trim();
                    if (motivo.length < 5) return toast('⚠️ Informe o motivo (mínimo 5 letras)');
                    btn.disabled = true; btn.textContent = 'Gravando...';
                    f(); resolve({ motivo, jogadores: [...porJog.keys()] });
                } },
            ]);
        });
    }

    const ERROS = {
        sem_permissao: 'Só um administrador pode corrigir lançamentos anteriores.',
        encerrado: 'O torneio já foi encerrado.',
        caixa_fechado: 'O caixa do torneio já está fechado.',
        premiacao_paga: 'A premiação já foi lançada. Corrija pelo financeiro.',
        mudou: 'Algum lançamento mudou desde a prévia (outra máquina estornou ou lançou). Nada foi gravado. Feche, confira e tente de novo.',
        motivo: 'Informe o motivo.',
        soma: 'As contas não fecharam. Nada foi gravado.',
    };

    async function corrigir(t, cor, motivo) {
        const itens = cor.map(m => ({ tipo: m.c.tipo, de: m.antes, para: m.novo, ids: m.elig.map(e => e.id) }));
        let por = null;
        try { por = (typeof currentUser !== 'undefined' && currentUser) ? (currentUser.nome || currentUser.email || null) : null; } catch (_) {}
        const { data, error } = await sb.rpc('torneio_corrigir_valores', { p_torneio: t.id, p_itens: itens, p_motivo: motivo, p_por: por });
        if (error) throw new Error(error.message || String(error));
        if (!data || !data.ok) throw new Error(ERROS[data && data.erro] || ('Não foi possível corrigir (' + ((data && data.erro) || 'erro') + ').'));
        // Atualiza esta máquina na hora (as outras recebem pelo tempo real)
        const ids = new Map(); cor.forEach(m => m.elig.forEach(e => ids.set(e.id, m.novo)));
        (t.entries || []).forEach(e => { if (ids.has(e.id)) e.valor = ids.get(e.id); });
        (data.transacoes || []).forEach(row => { try { _rtTransacaoNova({ new: row }); } catch (_) {} });
        return data;
    }

    function posCorrecao(t, jogadores) {
        if (!jogadores || !jogadores.length) return;
        setTimeout(() => {
            const lista = jogadores.map(j => '<div style="display:flex;justify-content:space-between;align-items:center;gap:.5rem;padding:.35rem 0;border-bottom:1px solid #1f1f23;font-size:.8rem"><span>' + esc(nomeJ(j)) + '</span><button type="button" class="ajd-btn" data-j="' + esc(j) + '" style="padding:.35rem .7rem"><i class="fa-solid fa-print"></i> Reimprimir extrato</button></div>').join('');
            const d = dialogo('✅ Correção gravada', esc(t.nome), '<div class="ajd-ok">Lançamentos corrigidos e saldos dos jogadores ajustados. Ficou registrado no histórico do torneio.</div>' +
                '<div class="ajd-sec">Comprovantes corrigidos</div>' + lista, [{ txt: 'Fechar', cls: 'ok' }]);
            d.el.querySelectorAll('button[data-j]').forEach(b => b.addEventListener('click', () => {
                try { abrirPreviewImpressao('Extrato do Jogador', gerarExtratoJogadorTorneio(t, b.dataset.j)); } catch (e) { toast('⚠️ Não foi possível gerar o extrato'); }
            }));
        }, 600);
    }

    // Chamado pelo "Salvar" do Editar torneio. true = segue o salvamento normal; false = parar.
    function processarSalvar(t) {
        return new Promise(resolve => {
            const { mud, erro } = lerMudancas(t);
            if (erro) { toast('⚠️ ' + erro); return resolve(false); }
            if (!mud.length) return resolve(true);
            const podeCorrigir = ehAdmin() && !ehKO(t);
            let corpo = '';
            mud.forEach((m, i) => {
                const vMudou = m.novo !== m.antes;
                const fMudou = m.novoF !== m.antesF && !m.c.fichasTravadas;
                let h = '<div class="ajd-item"><div style="font-size:.85rem"><b>' + m.c.label + '</b> · ' +
                    (vMudou ? '<span class="ajd-old">' + fm(m.antes) + '</span> → <span class="ajd-new">' + fm(m.novo) + '</span>' : '') +
                    (fMudou ? (vMudou ? ' · ' : '') + 'fichas <span class="ajd-old">' + fx(m.antesF) + '</span> → <span class="ajd-new">' + fx(m.novoF) + '</span>' : '') + '</div>';
                if (!vMudou || m.lanc === 0) {
                    h += '<div class="ajd-ok">✓ Ainda não existe nenhum ' + m.c.label.toLowerCase() + ' lançado. <b>Nada do que já foi lançado muda.</b></div>' + avisoAddon(t, m);
                } else if (!m.elig.length) {
                    h += '<div class="ajd-info">Existem ' + m.lanc + ' lançados, mas nenhum com ' + fm(m.antes) + ' (promoção ou outro valor). Vale só daqui para frente.</div>';
                } else if (m.antes <= 0) {
                    h += '<div class="ajd-warn">Os ' + m.elig.length + ' lançados a ' + fm(0) + ' (free) continuam como estão. O valor novo vale só daqui para frente.</div>';
                } else {
                    h += '<div class="ajd-bad">⚠️ <b>Já existe' + (m.elig.length > 1 ? 'm ' + m.elig.length + ' lançamentos' : ' 1 lançamento') + ' de ' + m.c.label.toLowerCase() + ' a ' + fm(m.antes) + '.</b> O que fazer com ' + (m.elig.length > 1 ? 'eles' : 'ele') + '?</div>' +
                        '<label class="ajd-opt"><input type="radio" name="ajd-m' + i + '" value="corrigir"' + (podeCorrigir ? '' : ' disabled') + '><span><b>Corrigir os lançamentos anteriores</b><small>' +
                        (podeCorrigir ? 'Foi erro de cadastro. Todos passam a valer ' + fm(m.novo) + '. Abre uma prévia antes de gravar.' : (ehKO(t) ? 'Não disponível em torneio KO.' : 'Só um administrador pode corrigir os anteriores.')) + '</small></span></label>' +
                        '<label class="ajd-opt"><input type="radio" name="ajd-m' + i + '" value="manter"><span><b>Manter como estão</b><small>O valor mudou só daqui para frente (ex.: fim de promoção). ' + (m.elig.length > 1 ? 'Os ' + m.elig.length + ' continuam' : 'O lançamento continua') + ' a ' + fm(m.antes) + '.</small></span></label>';
                    m.precisaEscolha = true;
                }
                corpo += h + '</div>';
            });
            corpo += '<div class="ajd-info" style="font-size:.7rem">🪙 As compras já feitas mantêm as fichas que receberam. Rake, taxa e staff não mudam com o torneio rodando.</div>';
            dialogo('✏️ Conferir alteração de valores', esc(t.nome) + ' · torneio em andamento', corpo, [
                { txt: 'Voltar', fn: (f) => { f(); resolve(false); } },
                { txt: 'Continuar', cls: 'gold', fn: async (f, el, btn) => {
                    for (let i = 0; i < mud.length; i++) {
                        if (!mud[i].precisaEscolha) continue;
                        const r = el.querySelector('input[name="ajd-m' + i + '"]:checked');
                        if (!r) return toast('⚠️ Escolha o que fazer com os lançamentos de ' + mud[i].c.label.toLowerCase());
                        mud[i].acao = r.value;
                    }
                    f();
                    const cor = mud.filter(m => m.acao === 'corrigir');
                    const corrigidos = {};
                    let motivo = '';
                    let jogadores = [];
                    if (cor.length) {
                        const p = await previa(t, cor, mud);
                        if (!p) return resolve(false);
                        motivo = p.motivo; jogadores = p.jogadores;
                        try {
                            await corrigir(t, cor, motivo);
                            cor.forEach(m => { corrigidos[m.c.k] = m.elig.length; });
                        } catch (e) {
                            dialogo('⛔ Correção não gravada', esc(t.nome), '<div class="ajd-bad">' + esc(e.message || e) + '</div><div class="ajd-info">Nenhum valor foi alterado.</div>', [{ txt: 'Fechar', cls: 'ok' }]);
                            return resolve(false);
                        }
                    }
                    const upd = aplicarConfig(t, mud);
                    await gravarConfig(t, upd);
                    auditar(t, mud, corrigidos, motivo);
                    if (cor.length) { toast('✅ Correção gravada'); posCorrecao(t, jogadores); }
                    resolve(true);
                } },
            ]);
        });
    }

    const AjusteTorneio = { ativo: () => flag(F_AJ), secaoRodando, processarSalvar };

    // ---------------- Opções nas Configurações → Torneios (só admin) ----------------
    function cardOpcao(id, flagK, titulo, texto, depoisDe) {
        const aba = document.getElementById('cfg-trn-recursos') || document.getElementById('cfg-torneios');
        if (!aba || !ehAdmin() || document.getElementById(id)) return;
        const card = document.createElement('div');
        card.id = id;
        card.style.cssText = 'margin-bottom:1rem;padding:1rem;background:#14141a;border:1px solid #27272a;border-radius:.6rem;';
        card.innerHTML = '<label style="display:flex;gap:.6rem;align-items:flex-start;cursor:pointer">' +
            '<input type="checkbox" style="width:18px;height:18px;margin-top:2px;accent-color:#f5d572">' +
            '<span><b>' + titulo + '</b><br><span style="font-size:.78rem;color:#a1a1aa">' + texto + '</span></span></label>';
        const ref = depoisDe && document.getElementById(depoisDe);
        if (ref && ref.parentNode === aba) ref.insertAdjacentElement('afterend', card); else aba.appendChild(card);
        const cb = card.querySelector('input');
        cb.checked = flag(flagK);
        cb.addEventListener('change', async () => {
            const c = clube();
            if (!c) return;
            const novo = Object.assign({}, c.config || {}, { [flagK]: cb.checked });
            try {
                const { error } = await sb.from('clubes').update({ config: novo }).eq('id', c.id);
                if (error) throw error;
                c.config = novo;
                if (window.sbClube && window.sbClube !== c) window.sbClube.config = novo;
                toast(cb.checked ? '✅ Ativado: ' + titulo.replace(/^\S+\s/, '') : 'Desativado: ' + titulo.replace(/^\S+\s/, ''));
            } catch (e) { cb.checked = !cb.checked; toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        });
    }
    setInterval(() => {
        try {
            cardOpcao('cfg-conf-torneio-card', F_CONF, '📋 Conferência de valores do torneio',
                'Depois de criar e antes de iniciar, mostra um resumo (buy-in, rebuys, add-on, taxa, rake, staff, fichas) e avisa o que está diferente do último torneio de mesmo nome.', 'cfg-tv-pausa-card');
            cardOpcao('cfg-aj-torneio-card', F_AJ, '✏️ Corrigir valores com o torneio rodando',
                'Em "Editar torneio", libera buy-in, rebuys e add-on com o torneio em andamento. Se já houver compras com o valor antigo, pergunta se mantém ou corrige (corrigir os anteriores: só administrador, com prévia). Rake, taxa, staff e fichas já vendidas continuam travados.', 'cfg-conf-torneio-card');
        } catch (_) {}
    }, 1000);

    window.ConfTorneio = ConfTorneio;
    window.AjusteTorneio = AjusteTorneio;
})();
