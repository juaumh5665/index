// ============================================================
// PASSAPORTE — edição com torneio rodando, venda depois da entrada e estorno — StackOS
// ------------------------------------------------------------
// Não cria cálculo novo. A venda posterior grava o passaporte NA ENTRADA que o
// jogador já tem (mesmo campo e.passaporte usado quando ele compra na hora), então:
//   - chipcount/média/TV somam pelas funções de sempre (_getFichasExtrasPassaporte)
//   - rake, staff, prize e taxa adm não mudam (o valor da entrada não é tocado)
//   - saldo do jogador: transação 'passaporte' separada, igual à compra na entrada
// Estorno: tira o passaporte da entrada e devolve o valor (transação 'estorno').
// Só aparece quando o torneio tem "Vender passaporte" ligado.
// ============================================================
(function () {
    'use strict';

    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const fm = (v) => { try { return formatMoney(v); } catch (_) { return 'R$ ' + (Number(v) || 0).toFixed(2); } };
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const nome = (t) => { try { return _nomePassaporte(t); } catch (_) { return 'Passaporte'; } };
    const nomeJog = (id) => { try { return getJogadorNome(id); } catch (_) { return '—'; } };
    const ehAdmin = () => { try { return (typeof _isCurrentAdmin === 'function' && _isCurrentAdmin()) || !!window._isSuperAdmin; } catch (_) { return false; } };
    const tAtual = () => { try { return torneios[activeTorneioIdx] || null; } catch (_) { return null; } };
    const fichasDe = (t, tp) => { try { return _getPassaporteFichas(t, tp) || 0; } catch (_) { return 0; } };
    const fichasAcoes = (t, tps) => { try { return _passaporteFichasAcoes(t, tps) || 0; } catch (_) { return 0; } };
    const TIPOS = [['buyin', 'Buy-in'], ['buyin_duplo', 'Buy-in duplo'], ['rebuy_simples', 'Rebuy simples'], ['rebuy_duplo', 'Rebuy duplo'], ['reentry', 'Re-entry'], ['addon', 'Add-on']];

    const temPass = (e) => !!(e && e.passaporte && e.passaporte.cobrado);
    const jogadorTemPass = (t, jid) => (t.entries || []).some(e => e.jogadorId === jid && temPass(e));
    const vendidos = (t) => (t.entries || []).filter(temPass);

    // Entrada (ou primeira entrada do combo) onde o passaporte será gravado + fichas
    function alvo(t, jid) {
        const ents = (t.entries || []).filter(e => e.jogadorId === jid);
        const grupos = new Map();
        ents.forEach(e => {
            const k = e.comboId ? ('c:' + e.comboId) : ('e:' + e.id);
            if (!grupos.has(k)) grupos.set(k, []);
            grupos.get(k).push(e);
        });
        let melhor = null;
        grupos.forEach(lista => {
            lista.sort((a, b) => (a.ts || 0) - (b.ts || 0));
            const f = lista.length > 1 ? fichasAcoes(t, lista.map(e => e.tipo)) : fichasDe(t, lista[0].tipo);
            const ts = lista[0].ts || 0;
            if (!melhor || f > melhor.fichas || (f === melhor.fichas && ts > melhor.ts)) {
                melhor = { entry: lista[0], fichas: f, ts, tipos: lista.map(e => e.tipo) };
            }
        });
        return melhor;
    }

    function elegiveis(t) {
        const elim = new Set((t.eliminados || []).map(e => e.jogadorId));
        const ids = [...new Set((t.entries || []).map(e => e.jogadorId))].filter(id => !elim.has(id) && !jogadorTemPass(t, id));
        return ids.map(id => ({ id, nome: nomeJog(id), alvo: alvo(t, id) })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }

    // ---------------- Aba Jogadores ----------------
    function slotVender(t) {
        const slot = document.getElementById('mt-pass-vender-slot');
        if (!slot) return;
        if (!t || !t.passaporteAtivo || t.status === 'finished' || t.status === 'encerrado') { slot.innerHTML = ''; return; }
        slot.innerHTML = `<button type="button" onclick="PassaporteExtra.abrirVender()" style="font-size:.65rem;font-weight:800;border-radius:.4rem;padding:.25rem .55rem;border:1px solid #6d28d9;color:#c4b5fd;background:rgba(124,58,237,.15);cursor:pointer;font-family:inherit;text-transform:none;letter-spacing:0;">🎫 Vender ${esc(nome(t).toLowerCase() === 'passaporte' ? 'passaporte' : nome(t))}</button>`;
    }
    function marca(t, jid) {
        if (!t || !jogadorTemPass(t, jid)) return '';
        return `<span title="${esc(nome(t))} comprado" style="margin-left:.4rem;font-size:.8rem;">🎫</span>`;
    }

    // ---------------- Lançamentos individuais ----------------
    function tagLanc(t, l) {
        if (!t || !l) return '';
        let e = null;
        if (l.kind === 'entry') e = (t.entries || []).find(x => x.id === l.id);
        else if (l.kind === 'combo') e = (l.entriesCombo || []).find(temPass);
        if (!temPass(e)) return '';
        const f = Number(e.passaporte.fichas) || 0;
        const depois = !!e.passaporte.vendidoEm;
        const titulo = `${nome(t)} ${fm(e.passaporte.valor)}${f ? ' · +' + f.toLocaleString('pt-BR') + ' fichas' : ''}${depois ? ' · vendido depois da entrada' : ''}`;
        const clic = ehAdmin() ? ` onclick="PassaporteExtra.pedirEstorno('${esc(e.id)}')" style="cursor:pointer;` : ` style="`;
        return `<span title="${esc(titulo)}${ehAdmin() ? ' — clique para estornar' : ''}"${clic}display:inline-flex;align-items:center;gap:.2rem;font-size:.6rem;font-weight:700;padding:.15rem .4rem;border-radius:.25rem;background:rgba(124,58,237,.18);color:#c4b5fd;margin-left:.3rem;">🎫${f ? ' +' + (f >= 1000 ? (f / 1000).toLocaleString('pt-BR') + 'k' : f) : ''}</span>`;
    }

    // ---------------- Modal (venda e estorno) ----------------
    function fecharModal() { const m = document.getElementById('pp-modal'); if (m) m.remove(); }
    function abrirModal(html) {
        fecharModal();
        const ov = document.createElement('div');
        ov.id = 'pp-modal';
        ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:10050;display:flex;align-items:center;justify-content:center;padding:16px;';
        ov.innerHTML = `<div style="background:#111113;border:1px solid #2a2a30;border-radius:1rem;padding:1.1rem;width:100%;max-width:440px;max-height:88vh;overflow:auto;display:flex;flex-direction:column;gap:.7rem;font-family:'Manrope',sans-serif;color:#e4e4e7;">${html}</div>`;
        ov.addEventListener('click', (ev) => { if (ev.target === ov) fecharModal(); });
        document.body.appendChild(ov);
    }

    let _sel = null;
    function abrirVender() {
        const t = tAtual();
        if (!t || !t.passaporteAtivo) return toast('⚠️ Passaporte não está ligado neste torneio');
        _sel = null;
        const lista = elegiveis(t);
        const linhas = lista.length ? lista.map(p => {
            const ok = p.alvo && p.alvo.fichas > 0;
            const por = p.alvo ? p.alvo.tipos.map(tp => { try { return _labelTipoEntry(tp, t); } catch (_) { return tp; } }).join(' + ') : '—';
            return `<button type="button" data-pp-jid="${esc(p.id)}" data-pp-nome="${esc(p.nome.toLowerCase())}" ${ok ? '' : 'disabled'} onclick="PassaporteExtra.selecionar('${esc(p.id)}')" style="text-align:left;border:1px solid #27272a;border-radius:.55rem;padding:.55rem .7rem;background:#141417;color:#e4e4e7;display:flex;justify-content:space-between;align-items:center;gap:.5rem;cursor:${ok ? 'pointer' : 'not-allowed'};opacity:${ok ? 1 : .45};font-family:inherit;">
                <span><b style="font-size:.85rem;">${esc(p.nome)}</b><br><small style="color:#71717a;font-size:.68rem;">${ok ? 'entrou por ' + esc(por) : 'nenhuma ação dele dá fichas de passaporte'}</small></span>
                <span style="font-weight:800;font-size:.8rem;">${ok ? '+' + p.alvo.fichas.toLocaleString('pt-BR') : '—'}</span></button>`;
        }).join('') : '<div style="font-size:.8rem;color:#71717a;padding:.5rem;">Todos os jogadores em jogo já têm passaporte.</div>';
        abrirModal(`
            <div style="display:flex;justify-content:space-between;align-items:center;"><b style="font-size:1rem;">🎫 Vender ${esc(nome(t))}</b><button type="button" onclick="PassaporteExtra.fechar()" style="background:none;border:0;color:#71717a;font-size:1.3rem;cursor:pointer;">&times;</button></div>
            <input id="pp-busca" class="inp" placeholder="Buscar jogador…" oninput="PassaporteExtra.filtrar(this.value)" style="width:100%;">
            <div style="font-size:.7rem;color:#71717a;">Em jogo e ainda sem passaporte:</div>
            <div id="pp-lista" style="display:flex;flex-direction:column;gap:.4rem;max-height:260px;overflow:auto;">${linhas}</div>
            <div id="pp-resumo" style="border:1px solid #27272a;border-radius:.55rem;padding:.6rem .75rem;background:#0c0c0f;font-size:.8rem;line-height:1.8;">
                <div style="display:flex;justify-content:space-between;"><span>${esc(nome(t))}</span><b>${fm(t.passaporteValor)}</b></div>
                <div style="display:flex;justify-content:space-between;"><span>Fichas extras</span><b id="pp-fichas">—</b></div>
                <div style="display:flex;justify-content:space-between;"><span>Receita</span><span style="color:#c4b5fd;">do clube · fora do rake e do prize</span></div>
            </div>
            <button type="button" id="pp-confirmar" disabled onclick="PassaporteExtra.confirmarVenda()" style="background:#7c3aed;color:#fff;border:0;font-weight:800;border-radius:.55rem;padding:.7rem;cursor:pointer;opacity:.5;font-family:inherit;">Escolha um jogador</button>
            <div style="font-size:.68rem;color:#71717a;">Lança o valor no saldo do jogador e soma as fichas no chipcount. Um por jogador.</div>`);
        setTimeout(() => { const b = document.getElementById('pp-busca'); if (b) b.focus(); }, 50);
    }
    function filtrar(q) {
        q = String(q || '').toLowerCase().trim();
        document.querySelectorAll('#pp-lista [data-pp-jid]').forEach(b => { b.style.display = (!q || b.dataset.ppNome.includes(q)) ? '' : 'none'; });
    }
    function selecionar(jid) {
        const t = tAtual(); if (!t) return;
        const a = alvo(t, jid);
        if (!a || a.fichas <= 0) return;
        _sel = jid;
        document.querySelectorAll('#pp-lista [data-pp-jid]').forEach(b => {
            const on = b.dataset.ppJid === jid;
            b.style.borderColor = on ? '#7c3aed' : '#27272a';
            b.style.background = on ? 'rgba(124,58,237,.12)' : '#141417';
        });
        const f = document.getElementById('pp-fichas'); if (f) f.textContent = '+' + a.fichas.toLocaleString('pt-BR');
        const c = document.getElementById('pp-confirmar');
        if (c) { c.disabled = false; c.style.opacity = 1; c.textContent = 'Confirmar venda · ' + nomeJog(jid); }
    }

    async function gravarPassaporteNoBanco(entryId, valor) {
        try {
            if (typeof sb === 'undefined' || !sb) return;
            const { error } = await sb.from('torneio_entries').update({ passaporte: valor }).eq('id', entryId);
            if (error) console.warn('[PASSAPORTE] banco:', error.message || error);
        } catch (e) { console.warn('[PASSAPORTE] banco:', e); }
    }
    function marcarSync(t) {
        try { if (typeof _markDirty === 'function') _markDirty('torneios', t.id); } catch (_) {}
        try { saveData(); } catch (_) {}
    }
    function rerender() {
        ['updateModalTorneio', 'renderTabJogadores', 'renderTabFinanceiro'].forEach(fn => {
            try { if (typeof window[fn] === 'function') window[fn](); } catch (_) {}
        });
    }

    let _vendendo = false;
    async function confirmarVenda() {
        if (_vendendo) return;
        const t = tAtual(); if (!t || !_sel) return;
        if (!t.passaporteAtivo) return toast('⚠️ Passaporte não está ligado neste torneio');
        if (jogadorTemPass(t, _sel)) { fecharModal(); return toast('⚠️ Este jogador já tem passaporte'); }
        const a = alvo(t, _sel);
        if (!a || a.fichas <= 0) return toast('⚠️ Nenhuma ação deste jogador dá fichas de passaporte');
        const valor = Number(t.passaporteValor) || 0;
        _vendendo = true;
        try {
            const jid = _sel;
            const pp = { cobrado: true, valor, fichas: a.fichas, vendidoEm: Date.now(), vendidoPor: (typeof currentUser !== 'undefined' && currentUser && currentUser.nome) || null };
            a.entry.passaporte = pp;
            if (valor > 0) {
                registrarTransacao({ jogadorId: jid, tipo: 'passaporte', valor: -valor, descricao: `${nome(t)} · ${t.nome} · ${nomeJog(jid)}`, origem: 'torneio', refId: t.id });
            }
            marcarSync(t);
            await gravarPassaporteNoBanco(a.entry.id, pp);
            try { logAudit && logAudit('TORNEIO_PASSAPORTE', `${nome(t)} vendido depois da entrada · ${nomeJog(jid)} · ${fm(valor)} · +${a.fichas} fichas · ${t.nome}`, { id: t.id, jogadorId: jid }); } catch (_) {}
            fecharModal();
            toast(`🎫 ${nome(t)} vendido para ${nomeJog(jid)}`);
            rerender();
            if (t.imprimirComprovanteCompra) imprimir(t, jid, pp);
        } finally { _vendendo = false; }
    }

    function imprimir(t, jid, pp) {
        try {
            const col = _printColWidth();
            let txt = _printHeaderCfg();
            txt += _printCenter('COMPROVANTE DE COMPRA', col) + '\n';
            txt += _printLine('-', col) + '\n';
            txt += ('Torneio: ' + (t.nome || '')).substring(0, col) + '\n';
            txt += 'Data: ' + new Date().toLocaleString('pt-BR') + '\n';
            if (typeof currentUser !== 'undefined' && currentUser && currentUser.nome) txt += 'Operador: ' + currentUser.nome.substring(0, col - 10) + '\n';
            txt += _printLine('-', col) + '\n';
            txt += _printCenter('JOGADOR', col) + '\n' + _printCenter(String(nomeJog(jid)).toUpperCase().substring(0, col), col) + '\n';
            txt += _printLine('-', col) + '\n';
            txt += _printPad(nome(t), fm(pp.valor), col) + '\n';
            if (pp.fichas) txt += '   + ' + Number(pp.fichas).toLocaleString('pt-BR') + ' fichas\n';
            txt += _printLine('-', col) + '\n';
            txt += _printPad('TOTAL', fm(pp.valor), col) + '\n';
            if (pp.fichas) txt += _printPad('Fichas entregues', Number(pp.fichas).toLocaleString('pt-BR'), col) + '\n';
            if (t.comprovanteAssinatura !== false) txt += '\n\n' + _printCenter('_'.repeat(Math.min(col - 4, 26)), col) + '\n' + _printCenter('Assinatura do jogador', col) + '\n';
            txt += '\n' + _printFooter();
            abrirPreviewImpressao('Comprovante · ' + nome(t), txt);
        } catch (e) { console.warn('[PASSAPORTE] comprovante:', e); }
    }

    // ---------------- Estorno do passaporte ----------------
    function pedirEstorno(entryId) {
        if (!ehAdmin()) return toast('⚠️ Apenas admins podem estornar');
        const t = tAtual(); if (!t) return;
        const e = (t.entries || []).find(x => x.id === entryId);
        if (!temPass(e)) return;
        abrirModal(`
            <b style="font-size:1rem;">Estornar ${esc(nome(t))}</b>
            <div style="font-size:.82rem;line-height:1.7;">Jogador: <b>${esc(nomeJog(e.jogadorId))}</b><br>Devolve <b>${fm(e.passaporte.valor)}</b> ao saldo e tira <b>${(Number(e.passaporte.fichas) || 0).toLocaleString('pt-BR')}</b> fichas do chipcount.<br><span style="color:#71717a;font-size:.74rem;">A entrada do jogador continua como está.</span></div>
            <input id="pp-motivo" class="inp" placeholder="Motivo (obrigatório)" style="width:100%;">
            <div style="display:flex;gap:.5rem;"><button type="button" onclick="PassaporteExtra.fechar()" style="flex:1;background:#18181b;border:1px solid #27272a;color:#e4e4e7;border-radius:.55rem;padding:.6rem;cursor:pointer;font-family:inherit;">Voltar</button>
            <button type="button" onclick="PassaporteExtra.confirmarEstorno('${esc(entryId)}')" style="flex:1;background:#b91c1c;border:0;color:#fff;font-weight:800;border-radius:.55rem;padding:.6rem;cursor:pointer;font-family:inherit;">Estornar</button></div>`);
    }
    let _estornando = false;
    async function confirmarEstorno(entryId) {
        if (_estornando) return;
        const t = tAtual(); if (!t) return;
        const e = (t.entries || []).find(x => x.id === entryId);
        if (!temPass(e)) { fecharModal(); return; }
        const motivo = (document.getElementById('pp-motivo')?.value || '').trim();
        if (!motivo) return toast('⚠️ Informe o motivo');
        _estornando = true;
        try {
            const valor = Number(e.passaporte.valor) || 0;
            const fichas = Number(e.passaporte.fichas) || 0;
            e.passaporte = null;
            if (valor > 0) {
                registrarTransacao({ jogadorId: e.jogadorId, tipo: 'estorno', valor: valor, descricao: `Estorno de ${nome(t)} · ${t.nome} · ${motivo}`.slice(0, 200), origem: 'torneio', refId: t.id });
            }
            marcarSync(t);
            await gravarPassaporteNoBanco(e.id, null);
            try { logAudit && logAudit('TORNEIO_PASSAPORTE', `Estorno de ${nome(t)} · ${nomeJog(e.jogadorId)} · ${fm(valor)} · -${fichas} fichas · ${t.nome} · ${motivo}`, { id: t.id, jogadorId: e.jogadorId }); } catch (_) {}
            fecharModal();
            toast(`↩️ ${nome(t)} estornado`);
            rerender();
        } finally { _estornando = false; }
    }

    // ---------------- Edição do torneio ----------------
    function secaoEditar(t) {
        const pf = t.passaporteFichas || {};
        const vend = vendidos(t);
        const tot = vend.reduce((s, e) => s + (Number(e.passaporte.valor) || 0), 0);
        const fic = vend.reduce((s, e) => s + (Number(e.passaporte.fichas) || 0), 0);
        const campo = (k, l) => `<div><label class="inp-label" style="font-size:.6rem;">${l}</label><input id="edit-pp-f-${k}" class="inp" type="number" min="0" step="1000" value="${Number(pf[k]) || 0}"></div>`;
        return '<div class="edit-coll" id="edit-coll-passaporte">' +
            '<div class="edit-coll-head" onclick="_editToggleColl(\'passaporte\')">' +
                '<div style="display:flex;align-items:center;gap:.5rem;"><span class="edit-chev">▶</span><i class="fa-solid fa-passport" style="color:#a78bfa;font-size:.8rem;"></i><span>' + esc(nome(t)) + '</span></div>' +
                '<span class="edit-coll-status" style="color:' + (t.passaporteAtivo ? '#a78bfa' : '#71717a') + ';font-size:.7rem;">' + (t.passaporteAtivo ? 'Ativo · ' + fm(t.passaporteValor) : 'Desligado') + '</span>' +
            '</div>' +
            '<div class="edit-coll-body">' +
                '<label style="display:flex;align-items:center;gap:.5rem;cursor:pointer;margin-bottom:.6rem;"><input type="checkbox" id="edit-pp-ativo"' + (t.passaporteAtivo ? ' checked' : '') + ' style="width:16px;height:16px;accent-color:#a78bfa;"> <span style="font-size:.82rem;">Vender passaporte neste torneio</span></label>' +
                (vend.length ? '<div style="font-size:.72rem;color:#c4b5fd;background:rgba(124,58,237,.1);border:1px solid rgba(124,58,237,.3);border-radius:.45rem;padding:.5rem .65rem;margin-bottom:.6rem;">Vendidos até agora: <b>' + vend.length + '</b> · ' + fm(tot) + ' · ' + fic.toLocaleString('pt-BR') + ' fichas. Esses ficam como foram vendidos.</div>' : '') +
                '<div style="display:grid;grid-template-columns:1.4fr 1fr;gap:.55rem;margin-bottom:.55rem;">' +
                    '<div><label class="inp-label">Nome no cupom</label><input id="edit-pp-nome" class="inp" maxlength="30" placeholder="Passaporte" value="' + esc(t.passaporteNome || '') + '"></div>' +
                    '<div><label class="inp-label">Valor (R$)</label><input id="edit-pp-valor" class="inp" type="number" min="0" step="0.5" value="' + (Number(t.passaporteValor) || 0) + '"></div>' +
                '</div>' +
                '<div style="font-size:.66rem;color:#71717a;margin-bottom:.3rem;">Fichas extras por ação:</div>' +
                '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.45rem;">' + TIPOS.map(([k, l]) => campo(k, l)).join('') + '</div>' +
                '<div style="font-size:.7rem;color:#fbbf24;background:rgba(245,158,11,.08);border:1px solid rgba(245,158,11,.25);border-radius:.45rem;padding:.5rem .65rem;margin-top:.6rem;">Mudanças valem só para as próximas vendas. Receita do clube: fora do rake, staff e prize.</div>' +
            '</div>' +
        '</div>';
    }
    // true = alterou; false = nada mudou; null = inválido (não salvar)
    function lerEditar(t) {
        const g = (id) => document.getElementById(id);
        if (!g('edit-pp-ativo')) return false;
        const ativo = !!g('edit-pp-ativo').checked;
        const valor = Math.round((parseFloat(g('edit-pp-valor').value) || 0) * 100) / 100;
        const nm = String(g('edit-pp-nome').value || '').replace(/[<>&"'`]/g, '').trim().slice(0, 30);
        if (valor < 0) { toast('⚠️ Valor do passaporte inválido'); return null; }
        if (!ativo && t.passaporteAtivo && vendidos(t).length) {
            toast('⚠️ Já há passaportes vendidos neste torneio — não dá para desligar (eles sairiam do caixa). Estorne-os antes, se for o caso.');
            return null;
        }
        const pf = Object.assign({}, t.passaporteFichas || {});
        TIPOS.forEach(([k]) => { const el = g('edit-pp-f-' + k); if (el) pf[k] = Math.max(0, parseInt(el.value, 10) || 0); });
        if (!('avulso' in pf)) pf.avulso = 0;
        const antes = JSON.stringify([!!t.passaporteAtivo, Number(t.passaporteValor) || 0, t.passaporteNome || '', t.passaporteFichas || {}]);
        const depois = JSON.stringify([ativo, valor, nm, pf]);
        if (antes === depois) return false;
        t.passaporteAtivo = ativo;
        t.passaporteValor = valor;
        t.passaporteNome = nm;
        t.passaporteFichas = pf;
        try { logAudit && logAudit('TORNEIO_EDITA', `Passaporte · ${t.nome}: ${ativo ? 'ligado' : 'desligado'} · ${fm(valor)}${nm ? ' · "' + nm + '"' : ''}`, { id: t.id }); } catch (_) {}
        return true;
    }

    window.PassaporteExtra = {
        slotVender, marca, tagLanc, abrirVender, filtrar, selecionar, confirmarVenda,
        pedirEstorno, confirmarEstorno, secaoEditar, lerEditar, fechar: fecharModal, _alvo: alvo, _elegiveis: elegiveis,
    };
})();
