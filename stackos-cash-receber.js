// ============================================================
// RECEBER PAGAMENTO NA MESA DE CASH — StackOS
// ------------------------------------------------------------
// Opção do clube "cash_receber" (padrão DESLIGADO).
// É só um ATALHO para o Caixa: o botão "Receber" abre a mesma janela
// "Pagar conta" do Caixa (abrirPagamentoJogador) já com o jogador.
// Não cria lançamento próprio, não mexe na sessão da mesa, no rake
// nem em nenhum cálculo. A etiqueta DEVE/EM DIA é só exibição
// (getSaldoJogador + comandas abertas, o mesmo que a janela do Caixa mostra).
// ============================================================
(function () {
    'use strict';

    const FLAG = 'cash_receber';
    const clube = () => { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } };
    const flag = () => { try { const c = clube(); return !!(c && c.config && c.config[FLAG]); } catch (_) { return false; } };
    const ehAdmin = () => { try { return (typeof _isCurrentAdmin === 'function' && _isCurrentAdmin()) || !!window._isSuperAdmin; } catch (_) { return false; } };
    const podeCaixa = () => {
        try {
            if (typeof abrirPagamentoJogador !== 'function') return false;
            if (typeof hasAccess === 'function' && typeof currentUser !== 'undefined' && currentUser) return !!hasAccess('caixa');
            return true;
        } catch (_) { return false; }
    };
    const ativo = () => flag() && podeCaixa();
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const fm = (v) => { try { return formatMoney(v); } catch (_) { return 'R$ ' + Number(v || 0).toFixed(2); } };
    const idOk = (id) => /^[A-Za-z0-9_-]+$/.test(String(id || ''));

    // Quanto o jogador deve agora (mesmo critério da janela do Caixa: saldo + comandas abertas)
    function situacao(jogadorId) {
        let saldo = 0, bar = 0;
        try { saldo = getSaldoJogador(jogadorId) || 0; } catch (_) {}
        try {
            bar = (barComandas || []).filter(c => c.jogadorId === jogadorId && c.status === 'aberta')
                .reduce((s, c) => s + (calcCobrarComanda(c) || 0), 0);
        } catch (_) {}
        const deve = Math.max(0, -saldo) + bar - Math.min(bar, Math.max(0, saldo));
        return { saldo, bar, deve: Math.round(deve * 100) / 100, credito: Math.max(0, saldo - bar) };
    }

    function tag(jogadorId) {
        if (!ativo() || !idOk(jogadorId)) return '';
        const s = situacao(jogadorId);
        const base = 'font-size:.62rem;font-weight:800;padding:.12rem .45rem;border-radius:.3rem;margin-left:.45rem;vertical-align:middle;letter-spacing:.02em;white-space:nowrap;';
        if (s.deve > 0.005) return `<span style="${base}color:#f87171;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);" title="Saldo devedor total do jogador (cash, torneio, bar)">DEVE ${fm(s.deve)}</span>`;
        if (s.credito > 0.005) return `<span style="${base}color:#86efac;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);" title="Crédito na conta do jogador">CRÉDITO ${fm(s.credito)}</span>`;
        return `<span style="${base}color:#a1a1aa;background:#18181b;border:1px solid #3f3f46;">EM DIA</span>`;
    }

    function btn(jogadorId, pequeno) {
        if (!ativo() || !idOk(jogadorId)) return '';
        const pad = pequeno ? '.35rem .6rem' : '.4rem .65rem';
        const fs = pequeno ? '.7rem' : '.75rem';
        return `<button onclick="CashReceber.abrir('${jogadorId}')" style="background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);color:#22c55e;border-radius:.4rem;padding:${pad};cursor:pointer;font-size:${fs};font-weight:700;font-family:'Manrope',sans-serif;white-space:nowrap;" title="Receber pagamento (abre o Caixa · jogador continua na mesa)"><i class="fa-solid fa-money-bill-wave"></i> Receber</button>`;
    }

    // Abre a janela do Caixa e, quando ela fechar, atualiza a mesa
    let _vigia = null;
    function abrir(jogadorId) {
        if (!ativo()) return;
        try { abrirPagamentoJogador(jogadorId); } catch (e) { toast('⚠️ Não foi possível abrir o pagamento'); return; }
        if (_vigia) clearInterval(_vigia);
        const t0 = Date.now();
        _vigia = setInterval(() => {
            const md = document.getElementById('modal-pagamento-jogador');
            const aberto = md && md.style.display !== 'none' && !md.classList.contains('hidden') && md.offsetParent !== null;
            if (!aberto || Date.now() - t0 > 30 * 60 * 1000) {
                clearInterval(_vigia); _vigia = null;
                try { if (typeof renderCashMesas === 'function') renderCashMesas(); } catch (_) {}
            }
        }, 700);
    }

    // ---------------- opção nas Configurações → Cash Game ----------------
    function cardOpcao() {
        const aba = document.getElementById('cfg-cash');
        if (!aba || !ehAdmin() || document.getElementById('cfg-cash-receber-card')) return;
        const card = document.createElement('div');
        card.id = 'cfg-cash-receber-card';
        card.className = 'stat-card';
        card.style.cssText = 'margin-top:1rem;padding:1.25rem 1.5rem;';
        card.innerHTML = '<div style="font-size:.65rem;color:var(--gold);font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-bottom:.75rem;"><i class="fa-solid fa-money-bill-wave"></i> Recursos da mesa</div>' +
            '<label style="display:flex;gap:.6rem;align-items:flex-start;cursor:pointer"><input type="checkbox" style="width:18px;height:18px;margin-top:2px;accent-color:#f5d572">' +
            '<span><b>💵 Receber pagamento na mesa</b> <span id="cr-cfg-st" style="font-size:.6rem;font-weight:800;padding:.12rem .4rem;border-radius:.25rem;margin-left:.3rem"></span><br><span style="font-size:.78rem;color:#a1a1aa">Mostra o botão "Receber" e a etiqueta DEVE / EM DIA em cada jogador do Cash. É um atalho para a mesma tela de pagamento do Caixa: o jogador continua na mesa e o lançamento é igual ao feito pelo Caixa. Só aparece para quem tem acesso ao Caixa.</span></span></label>';
        aba.appendChild(card);
        const cb = card.querySelector('input');
        cb.checked = flag();
        const st = () => { const e = card.querySelector('#cr-cfg-st'); if (e) { e.textContent = cb.checked ? 'LIGADO' : 'DESLIGADO'; e.style.background = cb.checked ? 'rgba(34,197,94,.15)' : '#27272a'; e.style.color = cb.checked ? '#86efac' : '#a1a1aa'; } };
        st(); cb.addEventListener('change', st);
        cb.addEventListener('change', async () => {
            const c = clube(); if (!c) return;
            const novo = Object.assign({}, c.config || {}, { [FLAG]: cb.checked });
            try {
                const { error } = await sb.from('clubes').update({ config: novo }).eq('id', c.id);
                if (error) throw error;
                c.config = novo; if (window.sbClube && window.sbClube !== c) window.sbClube.config = novo;
                toast(cb.checked ? '✅ Receber na mesa ativado' : 'Receber na mesa desativado');
                try { renderCashMesas(); } catch (_) {}
            } catch (e) { cb.checked = !cb.checked; st(); toast('⚠️ Não foi possível salvar: ' + (e.message || e)); }
        });
    }
    setInterval(() => { try { cardOpcao(); } catch (_) {} }, 1500);

    window.CashReceber = { ativo, tag, btn, abrir, situacao };
})();
