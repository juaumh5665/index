// ============================================================
// MODO PRIVADO — StackOS
// ------------------------------------------------------------
// Botão 👁 / 🙈 que desfoca valores (R$ e contagens) no Caixa, Dashboard,
// Fechamento do Dia e Painel do Dono. Só visual: não altera nada.
// Salvo POR COMPUTADOR (localStorage). Padrão: desligado.
// Segurar o clique sobre um valor mostra só aquele valor enquanto segura.
// ============================================================
(function () {
    'use strict';

    const KEY = 'stackos_modo_privado';
    const PAGINAS = ['page-caixa', 'page-dashboard', 'page-fechamento', 'page-painel-dono'];
    const RE_DINHEIRO = /R\$\s*[-−+]?\s*\d/;
    const RE_NUMERO = /^[-−+]?\s*\d[\d.]*(,\d+)?\s*%?$/;
    const IGNORAR = 'button, input, select, option, textarea, script, style, .mp-ignorar';

    let ligado = false;
    try { ligado = localStorage.getItem(KEY) === '1'; } catch (_) {}

    // ---------- estilos ----------
    const css = document.createElement('style');
    css.textContent = `
        body.modo-privado .mp-val { filter: blur(8px); user-select: none; transition: filter .12s; cursor: pointer; }
        body.modo-privado .mp-val.mp-peek { filter: none; }
        body.modo-privado #page-dashboard canvas, body.modo-privado #page-fechamento canvas,
        body.modo-privado #page-caixa canvas, body.modo-privado #page-painel-dono canvas { filter: blur(10px); }
        .mp-btn { background: transparent; border: 1px solid #27272a; color: #71717a; cursor: pointer; padding: .35rem .55rem;
                  border-radius: .4rem; font-size: .7rem; display: inline-flex; align-items: center; gap: .35rem; transition: all .15s; }
        .mp-btn:hover { border-color: #a78bfa; color: #c4b5fd; }
        .mp-btn.on { border-color: #7c3aed; background: rgba(124,58,237,.15); color: #c4b5fd; }
        .mp-btn .mp-lbl { font-size: .65rem; font-weight: 700; letter-spacing: .05em; }
        .mp-btn-pd { background: rgba(255,255,255,.08); border: 1px solid rgba(255,255,255,.1); color: #fbbf24; border-radius: .5rem;
                     padding: .55rem .7rem; cursor: pointer; font-size: .9rem; }
        .mp-btn-pd.on { background: rgba(124,58,237,.25); border-color: #7c3aed; color: #c4b5fd; }
    `;
    document.head.appendChild(css);

    // ---------- marcação dos valores ----------
    function marcar(raiz) {
        if (!raiz) return;
        const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT, null);
        let n;
        while ((n = walker.nextNode())) {
            const txt = (n.nodeValue || '').trim();
            if (!txt || txt.length > 40) continue;
            if (!RE_DINHEIRO.test(txt) && !RE_NUMERO.test(txt)) continue;
            const el = n.parentElement;
            if (!el || el.classList.contains('mp-val') || el.closest(IGNORAR)) continue;
            el.classList.add('mp-val');
        }
    }
    let agendado = false;
    function marcarTudo() {
        if (agendado) return;
        agendado = true;
        requestAnimationFrame(() => {
            agendado = false;
            if (!ligado) return;
            PAGINAS.forEach(id => marcar(document.getElementById(id)));
        });
    }
    let obs = null;
    function observar(on) {
        if (on && !obs) {
            obs = new MutationObserver(marcarTudo);
            PAGINAS.forEach(id => { const el = document.getElementById(id); if (el) obs.observe(el, { childList: true, subtree: true, characterData: true }); });
        } else if (!on && obs) { obs.disconnect(); obs = null; }
    }

    // ---------- segurar para ver ----------
    let espiando = null;
    function soltar() { if (espiando) { espiando.classList.remove('mp-peek'); espiando = null; } }
    document.addEventListener('pointerdown', (e) => {
        if (!ligado) return;
        const el = e.target && e.target.closest && e.target.closest('.mp-val');
        if (el) { soltar(); espiando = el; el.classList.add('mp-peek'); }
    }, true);
    ['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, soltar, true));
    document.addEventListener('pointerout', (e) => { if (espiando && e.target === espiando) soltar(); }, true);

    // ---------- botões ----------
    function atualizarBotoes() {
        document.querySelectorAll('.mp-btn, .mp-btn-pd').forEach(b => {
            b.classList.toggle('on', ligado);
            b.title = ligado ? 'Modo privado LIGADO — clique para mostrar os valores' : 'Ocultar valores (modo privado)';
            const ic = b.querySelector('i'); if (ic) ic.className = ligado ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
            const lb = b.querySelector('.mp-lbl'); if (lb) lb.textContent = ligado ? 'OCULTO' : 'VALORES';
        });
    }
    function aplicar() {
        document.body.classList.toggle('modo-privado', ligado);
        observar(ligado);
        if (ligado) marcarTudo();
        atualizarBotoes();
    }
    function alternar() {
        ligado = !ligado;
        try { localStorage.setItem(KEY, ligado ? '1' : '0'); } catch (_) {}
        aplicar();
    }
    function inserirBotoes() {
        if (!document.getElementById('mp-btn-header')) {
            const ajuda = document.querySelector('button[onclick="abrirCentralAjuda()"]');
            if (ajuda && ajuda.parentElement) {
                const b = document.createElement('button');
                b.id = 'mp-btn-header'; b.type = 'button'; b.className = 'mp-btn';
                b.innerHTML = '<i class="fa-solid fa-eye"></i> <span class="mp-lbl">VALORES</span>';
                b.addEventListener('click', alternar);
                ajuda.parentElement.insertBefore(b, ajuda);
            }
        }
        if (!document.getElementById('mp-btn-pd')) {
            const ref = document.getElementById('pd-btn-refresh');
            if (ref && ref.parentElement) {
                const b = document.createElement('button');
                b.id = 'mp-btn-pd'; b.type = 'button'; b.className = 'mp-btn-pd';
                b.innerHTML = '<i class="fa-solid fa-eye"></i>';
                b.addEventListener('click', alternar);
                ref.parentElement.insertBefore(b, ref);
            }
        }
        atualizarBotoes();
    }

    function iniciar() {
        inserirBotoes();
        aplicar();
        // páginas/headers podem ser montados depois
        let tentativas = 0;
        const iv = setInterval(() => {
            inserirBotoes();
            if (ligado && !obs) aplicar();
            if (++tentativas > 20) clearInterval(iv);
        }, 1500);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
    else iniciar();

    window.ModoPrivado = { alternar, ligado: () => ligado };
})();
