// ============================================================
// TERMO LGPD DO JOGADOR — StackOS
// ------------------------------------------------------------
// Opção do clube config.lgpd.ativo (padrão DESLIGADO). Vale só para cadastros NOVOS.
// - Configurações → Jogadores: liga/desliga, dados do clube, título e texto editáveis
//   (com versão), opção de declarar ciência dos regulamentos.
// - Novo jogador / Cadastro rápido: caixinhas "uso de imagem" e "receber divulgação"
//   (e regulamentos, se ligado). Ao salvar, grava o aceite e imprime o termo.
// - Editar jogador: estado das autorizações, reimprimir, revogar.
// - Divulgação recusada/revogada → lista de opt-out dos Convites (motivo "LGPD: ...").
// Registro em lgpd_consentimentos (só inclusão; guarda o texto impresso como prova).
// Não mexe em nenhum valor/financeiro.
// ============================================================
(function () {
    'use strict';

    const clube = () => { try { return (typeof sbClube !== 'undefined' && sbClube) || window.sbClube || null; } catch (_) { return window.sbClube || null; } };
    const ehAdmin = () => { try { return (typeof _isCurrentAdmin === 'function' && _isCurrentAdmin()) || !!window._isSuperAdmin; } catch (_) { return false; } };
    const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const toast = (m) => { try { showToast(m); } catch (_) {} };
    const db = () => { try { return (typeof sb !== 'undefined' && sb) || window.sb || null; } catch (_) { return window.sb || null; } };
    const operador = () => { try { return (typeof currentUser !== 'undefined' && currentUser) ? { nome: currentUser.nome || currentUser.email || null, id: currentUser.id || null } : { nome: null, id: null }; } catch (_) { return { nome: null, id: null }; } };
    const isUuid = (v) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(v || ''));
    const nomeJog = (id) => { try { const j = (jogadores || []).find(x => x && x.id === id); return j ? j.nome : ''; } catch (_) { return ''; } };

    const TEXTO_PADRAO =
        'Eu, {jogador}, ao me cadastrar no {clube}, fui informado(a) de que meus dados serão tratados por {razao_social}, CNPJ {cnpj}, conforme a LGPD (Lei 13.709/2018), e escolho:\n' +
        '{autorizacoes}\n' +
        'Posso revogar a qualquer momento pelo e-mail {email} ou pelo canal em que receber a comunicação.\n' +
        'Privacidade: {site}';
    // Texto padrão da 1ª versão (mais longo). Clube que nunca editou passa a usar o enxuto.
    const TEXTO_PADRAO_V1 =
        'Ao realizar meu cadastro no {clube}, eu, {jogador}, declaro ter sido informado(a) de que meus dados pessoais serão tratados por {razao_social}, CNPJ {cnpj}, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018), e faço as seguintes escolhas:\n' +
        '{autorizacoes}\n' +
        'Posso revogar estas autorizações a qualquer momento, pelo e-mail {email} ou pelo próprio canal em que receber a comunicação.\n' +
        'Política de Privacidade: {site}';
    const TITULO_PADRAO = 'TERMO DE CONSENTIMENTO LGPD';
    const ITENS = {
        imagem: ['AUTORIZO, de forma gratuita, o uso da minha imagem, nome e voz em torneios, eventos, transmissões, redes sociais, site e divulgação do clube.',
                 'NÃO AUTORIZO o uso da minha imagem, nome e voz.'],
        divulgacao: ['AUTORIZO receber divulgação de torneios, eventos e promoções por telefone, WhatsApp ou e-mail.',
                     'NÃO AUTORIZO receber divulgação.'],
        regulamento: ['ESTOU CIENTE dos regulamentos das modalidades do clube e concordo com eles.',
                      'Ciência dos regulamentos: não declarada.'],
    };

    // ---------------- configuração ----------------
    function cfg() {
        const c = clube() || {};
        const l = (c.config && c.config.lgpd) || {};
        return {
            ativo: !!l.ativo,
            razao_social: l.razao_social || '',
            cnpj: l.cnpj || '',
            email: l.email || '',
            site: l.site || '',
            titulo: l.titulo || TITULO_PADRAO,
            texto: (!l.texto || l.texto === TEXTO_PADRAO_V1) ? TEXTO_PADRAO : l.texto,
            regulamento: !!l.regulamento,
            assinatura: l.assinatura !== false, // linha de assinatura no termo (padrão: sim)
            versao: Number(l.versao) || 1,
        };
    }
    const ativo = () => cfg().ativo;

    // ---------------- montagem do termo ----------------
    function valores(jogadorNome) {
        const c = clube() || {}, k = cfg();
        return {
            clube: c.nome || '',
            jogador: (jogadorNome || '').toUpperCase(),
            razao_social: k.razao_social || c.nome || '',
            cnpj: k.cnpj || c.cnpj || '',
            email: k.email || c.email || '',
            site: k.site || '',
        };
    }
    function itensTexto(esc0) {
        const k = cfg(), out = [];
        out.push((esc0.imagem ? '[X] ' : '[ ] ') + ITENS.imagem[esc0.imagem ? 0 : 1]);
        out.push((esc0.divulgacao ? '[X] ' : '[ ] ') + ITENS.divulgacao[esc0.divulgacao ? 0 : 1]);
        if (k.regulamento) out.push((esc0.regulamento ? '[X] ' : '[ ] ') + ITENS.regulamento[esc0.regulamento ? 0 : 1]);
        return out;
    }
    // Texto puro do termo (sem cabeçalho de impressão). Linhas cujo campo ficou vazio somem.
    function textoTermo(jogadorNome, escolhas) {
        const v = valores(jogadorNome), k = cfg();
        const linhas = [];
        String(k.texto || TEXTO_PADRAO).split(/\r?\n/).forEach(l => {
            if (/\{autorizacoes\}/.test(l)) { itensTexto(escolhas).forEach(i => linhas.push(i)); return; }
            let vazio = false;
            const r = l.replace(/\{(\w+)\}/g, (m, chave) => { if (!(chave in v)) return m; if (!v[chave]) vazio = true; return v[chave]; });
            if (!vazio && r.trim()) linhas.push(r.trim());
        });
        if (!/\{autorizacoes\}/.test(k.texto || '')) itensTexto(escolhas).forEach(i => linhas.push(i));
        return linhas;
    }
    function quebrar(texto, col, recuo) {
        const out = []; let linha = '';
        const pre = recuo ? ' '.repeat(recuo) : '';
        String(texto).split(/\s+/).filter(Boolean).forEach(p => {
            while (p.length > col) { if (linha) { out.push(linha); linha = pre; } out.push(p.slice(0, col)); p = p.slice(col); }
            if (!p) return;
            if (linha.trim() && linha.length + 1 + p.length > col) { out.push(linha); linha = pre + p; }
            else linha = linha.trim() ? linha + ' ' + p : (out.length && recuo ? pre : '') + p;
        });
        if (linha.trim()) out.push(linha);
        return out;
    }
    function textoImpresso(jogadorNome, escolhas, quando) {
        const col = (typeof _printColWidth === 'function') ? _printColWidth() : 32;
        const center = (t) => (typeof _printCenter === 'function') ? _printCenter(t, col) : t;
        const line = (ch) => (typeof _printLine === 'function') ? _printLine(ch, col) : ch.repeat(col);
        const k = cfg(), c = clube() || {};
        // Cabeçalho enxuto: só o nome do clube (o CNPJ já está no texto do termo)
        let txt = '';
        if (c.nome) quebrar(String(c.nome).toUpperCase(), col).forEach(l => { txt += center(l) + '\n'; });
        quebrar(k.titulo || TITULO_PADRAO, col).forEach(l => { txt += center(l) + '\n'; });
        txt += line('-') + '\n';
        textoTermo(jogadorNome, escolhas).forEach(par => {
            const item = /^\[( |X)\] /.test(par);
            quebrar(par, col, item ? 4 : 0).forEach(l => { txt += l + '\n'; });
        });
        if (k.assinatura) {
            txt += '\n\n' + '_'.repeat(col) + '\n';
            txt += center('Assinatura do jogador') + '\n';
        }
        const d = new Date(quando || Date.now()), op = operador();
        const dt = d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', '');
        txt += line('-') + '\n';
        txt += center(dt + ' · v' + k.versao + (op.nome ? ' · ' + String(op.nome).split(' ')[0] : '')) + '\n';
        txt += center('StackOS · stackos.com.br') + '\n'; // marca do sistema (sempre)
        return txt;
    }

    function imprimir(jogadorNome, escolhas, quando) {
        const txt = textoImpresso(jogadorNome, escolhas, quando);
        const liberado = (typeof window.hasFeature === 'function') ? window.hasFeature('impressao_termica') : true;
        if (!liberado) { toast('🛡️ Termo registrado. A impressão térmica não está no plano do clube.'); return txt; }
        try { abrirPreviewImpressao('Termo LGPD', txt); } catch (e) { console.warn('[LGPD] impressão:', e); }
        try { logAudit('IMPRESSAO', 'Termo LGPD impresso · ' + (jogadorNome || '—')); } catch (_) {}
        return txt;
    }

    // ---------------- gravação (com fila se estiver sem internet) ----------------
    const FILA = 'ps_lgpd_pend';
    const lerFila = () => { try { return JSON.parse(localStorage.getItem(FILA) || '[]') || []; } catch (_) { return []; } };
    const salvarFila = (f) => { try { localStorage.setItem(FILA, JSON.stringify(f)); } catch (_) {} };
    async function inserir(row) {
        const s = db();
        if (!s || !isUuid(row.jogador_id) || !isUuid(row.clube_id)) { salvarFila(lerFila().concat([row])); return false; }
        try {
            const { error } = await s.from('lgpd_consentimentos').insert(row);
            if (error) throw error;
            return true;
        } catch (e) {
            console.warn('[LGPD] gravação ficou na fila:', e && e.message);
            salvarFila(lerFila().concat([row]));
            return false;
        }
    }
    async function enviarFila() {
        const f = lerFila(); if (!f.length) return;
        const resto = [];
        for (const row of f) {
            try { const { error } = await db().from('lgpd_consentimentos').insert(row); if (error) throw error; } catch (_) { resto.push(row); }
        }
        salvarFila(resto);
    }
    setInterval(() => { try { if (db() && clube()) enviarFila(); } catch (_) {} }, 60000);

    // Divulgação recusada/revogada → opt-out dos Convites. Autorizada → tira só o opt-out criado pela LGPD.
    async function sincronizarOptout(jogadorId, divulgacao, motivo) {
        const c = clube(), s = db(); if (!c || !s || !isUuid(jogadorId)) return;
        try {
            if (divulgacao === false) {
                await s.from('convite_optout').upsert({ clube_id: c.id, jogador_id: jogadorId, motivo: motivo || 'LGPD: não autorizou divulgação' }, { onConflict: 'clube_id,jogador_id' });
                try { if (typeof conviteOptout !== 'undefined' && conviteOptout && conviteOptout.add) conviteOptout.add(jogadorId); } catch (_) {}
            } else if (divulgacao === true) {
                await s.from('convite_optout').delete().eq('clube_id', c.id).eq('jogador_id', jogadorId).like('motivo', 'LGPD%');
            }
        } catch (e) { console.warn('[LGPD] opt-out convites:', e && e.message); }
    }

    async function registrar(jogadorId, jogadorNome, escolhas, acao) {
        const c = clube(); if (!c) return null;
        const k = cfg(), op = operador(), quando = Date.now();
        const txt = textoImpresso(jogadorNome, escolhas, quando);
        const row = {
            clube_id: c.id, jogador_id: jogadorId, acao: acao || 'aceite',
            imagem: !!escolhas.imagem, divulgacao: !!escolhas.divulgacao,
            regulamento: k.regulamento ? !!escolhas.regulamento : null,
            versao: k.versao, texto: txt, operador: op.nome, operador_id: isUuid(op.id) ? op.id : null,
            ts: new Date(quando).toISOString(),
        };
        await inserir(row);
        sincronizarOptout(jogadorId, !!escolhas.divulgacao, acao === 'revogacao' ? 'LGPD: revogou divulgação' : null);
        try { logAudit('LGPD', (acao === 'revogacao' ? 'Revogação LGPD · ' : 'Termo LGPD aceito · ') + (jogadorNome || '—'), { jogadorId, imagem: row.imagem, divulgacao: row.divulgacao, regulamento: row.regulamento, versao: row.versao }); } catch (_) {}
        return { row, quando };
    }

    async function ultimo(jogadorId) {
        const c = clube(), s = db(); if (!c || !s || !isUuid(jogadorId)) return null;
        const pend = lerFila().filter(r => r.jogador_id === jogadorId).sort((a, b) => String(b.ts).localeCompare(String(a.ts)))[0] || null;
        try {
            const { data, error } = await s.from('lgpd_consentimentos').select('*').eq('clube_id', c.id).eq('jogador_id', jogadorId).order('ts', { ascending: false }).limit(1);
            if (error) throw error;
            const b = (data && data[0]) || null;
            if (pend && (!b || String(pend.ts) > String(b.ts))) return pend;
            return b;
        } catch (_) { return pend; }
    }

    // ---------------- bloco no cadastro do jogador ----------------
    function css() {
        if (document.getElementById('lgpd-css')) return;
        const s = document.createElement('style'); s.id = 'lgpd-css';
        s.textContent =
            '.lgpd-box{border-top:1px solid #1e1e23;padding-top:1rem;margin-top:.25rem}' +
            '.lgpd-t{font-size:.7rem;color:#06b6d4;font-weight:700;text-transform:uppercase;letter-spacing:.08em;margin-bottom:.6rem}' +
            '.lgpd-ck{display:flex;align-items:flex-start;gap:.6rem;cursor:pointer;padding:.55rem .7rem;background:#0f0f12;border:1px solid #27272a;border-radius:.5rem;margin-bottom:.4rem}' +
            '.lgpd-ck input{width:16px;height:16px;accent-color:#06b6d4;margin-top:.15rem;cursor:pointer;flex:none}' +
            '.lgpd-ck b{font-size:.8rem;color:#e4e4e7;font-weight:700}.lgpd-ck span span{display:block;font-size:.68rem;color:#71717a;margin-top:.1rem}' +
            '.lgpd-h{font-size:.66rem;color:#52525b;line-height:1.45;margin-top:.35rem}' +
            '.lgpd-st{display:flex;justify-content:space-between;align-items:center;font-size:.8rem;padding:.4rem 0;border-bottom:1px solid #1e1e23}' +
            '.lgpd-pill{font-size:.62rem;font-weight:800;padding:.15rem .5rem;border-radius:999px}' +
            '.lgpd-pill.ok{background:rgba(34,197,94,.12);color:#86efac;border:1px solid rgba(34,197,94,.3)}' +
            '.lgpd-pill.no{background:rgba(239,68,68,.1);color:#fca5a5;border:1px solid rgba(239,68,68,.3)}' +
            '.lgpd-pill.nd{background:#18181b;color:#a1a1aa;border:1px solid #27272a}' +
            '.lgpd-bt{padding:.4rem .7rem;border-radius:.45rem;border:1px solid #27272a;background:transparent;color:#a1a1aa;font-weight:700;font-size:.72rem;cursor:pointer;font-family:inherit}' +
            '.lgpd-bt.cy{border-color:rgba(6,182,212,.45);color:#67e8f9}.lgpd-bt.rd{border-color:rgba(239,68,68,.45);color:#fca5a5}' +
            '.lgpd-row{display:flex;gap:.4rem;flex-wrap:wrap;margin-top:.6rem}';
        document.head.appendChild(s);
    }
    function htmlCaixinhas(p) {
        const k = cfg();
        return '<label class="lgpd-ck"><input type="checkbox" id="' + p + '-lgpd-imagem"><span><b>Uso de imagem, nome e voz</b><span>Fotos e vídeos dos torneios e eventos em redes sociais, site, transmissões e divulgação</span></span></label>' +
            '<label class="lgpd-ck"><input type="checkbox" id="' + p + '-lgpd-divulgacao"><span><b>Receber divulgação</b><span>Torneios, eventos e promoções por WhatsApp, telefone ou e-mail</span></span></label>' +
            (k.regulamento ? '<label class="lgpd-ck"><input type="checkbox" id="' + p + '-lgpd-regulamento"><span><b>Ciente dos regulamentos</b><span>Declara conhecer as regras das modalidades do clube</span></span></label>' : '');
    }
    function lerEscolhas(p) {
        const v = (id) => { const e = document.getElementById(p + '-lgpd-' + id); return !!(e && e.checked); };
        return { imagem: v('imagem'), divulgacao: v('divulgacao'), regulamento: v('regulamento') };
    }
    function boxPara(p) {
        const btn = p === 'j' ? document.getElementById('j-submit-btn') : document.querySelector('#modal-cadastro-rapido button[onclick="salvarCadastroRapido()"]');
        if (!btn) return null;
        let box = document.getElementById('lgpd-box-' + p);
        if (!box) { box = document.createElement('div'); box.id = 'lgpd-box-' + p; box.className = 'lgpd-box'; btn.insertAdjacentElement('beforebegin', box); }
        return box;
    }
    function renderNovo(p) {
        const box = boxPara(p); if (!box) return;
        box.style.display = '';
        box.innerHTML = '<div class="lgpd-t"><i class="fa-solid fa-shield-halved"></i> Autorizações LGPD</div>' + htmlCaixinhas(p) +
            '<div class="lgpd-h">O jogador pode aceitar uma e recusar a outra. Ao cadastrar, o termo sai na impressora' + (cfg().assinatura ? ' para ele assinar.' : '.') + '</div>';
    }
    async function renderEditar(jogadorId) {
        const box = boxPara('j'); if (!box) return;
        box.style.display = '';
        box.innerHTML = '<div class="lgpd-t"><i class="fa-solid fa-shield-halved"></i> Autorizações LGPD</div><div class="lgpd-h">Carregando…</div>';
        const u = await ultimo(jogadorId);
        if ((document.getElementById('j-edit-id') || {}).value !== jogadorId) return; // modal mudou
        const pill = (v) => v === true ? '<span class="lgpd-pill ok">Autorizado</span>' : (v === false ? '<span class="lgpd-pill no">Não autorizado</span>' : '<span class="lgpd-pill nd">—</span>');
        if (!u) {
            box.innerHTML = '<div class="lgpd-t"><i class="fa-solid fa-shield-halved"></i> Autorizações LGPD</div>' +
                '<div class="lgpd-h" style="font-size:.74rem;color:#a1a1aa">Sem termo registrado (cadastro anterior ao termo).</div>' +
                '<div class="lgpd-row"><button type="button" class="lgpd-bt cy" id="lgpd-colher">Registrar autorização agora</button></div><div id="lgpd-colher-form"></div>';
            box.querySelector('#lgpd-colher').onclick = () => {
                const f = box.querySelector('#lgpd-colher-form');
                f.innerHTML = '<div style="margin-top:.6rem">' + htmlCaixinhas('je') + '</div><div class="lgpd-row"><button type="button" class="lgpd-bt cy" id="lgpd-colher-ok">Salvar e imprimir termo</button></div>';
                f.querySelector('#lgpd-colher-ok').onclick = async () => {
                    const r = await registrar(jogadorId, nomeJog(jogadorId), lerEscolhas('je'), 'aceite');
                    if (r) { imprimir(nomeJog(jogadorId), lerEscolhas('je'), r.quando); toast('🛡️ Autorização registrada'); renderEditar(jogadorId); }
                };
            };
            return;
        }
        const k = cfg(), quando = new Date(u.ts);
        box.innerHTML = '<div class="lgpd-t"><i class="fa-solid fa-shield-halved"></i> Autorizações LGPD</div>' +
            '<div class="lgpd-st"><span>Uso de imagem</span>' + pill(u.imagem) + '</div>' +
            '<div class="lgpd-st"><span>Receber divulgação</span>' + pill(u.divulgacao) + '</div>' +
            (u.regulamento != null ? '<div class="lgpd-st"><span>Ciente dos regulamentos</span>' + pill(u.regulamento) + '</div>' : '') +
            '<div class="lgpd-h">' + (u.acao === 'revogacao' ? 'Alterado (revogação) em ' : 'Aceito em ') + esc(quando.toLocaleString('pt-BR')) + ' · versão ' + esc(u.versao || 1) + (u.operador ? ' · ' + esc(u.operador) : '') + (u.id ? '' : ' · <span style="color:#fbbf24">aguardando internet</span>') + '</div>' +
            '<div class="lgpd-row"><button type="button" class="lgpd-bt cy" id="lgpd-reimp">Reimprimir termo</button>' +
            (u.imagem ? '<button type="button" class="lgpd-bt rd" id="lgpd-rev-img">Revogar uso de imagem</button>' : '') +
            (u.divulgacao ? '<button type="button" class="lgpd-bt rd" id="lgpd-rev-div">Revogar divulgação</button>' : '') +
            '<button type="button" class="lgpd-bt" id="lgpd-novo">Atualizar autorizações</button></div><div id="lgpd-novo-form"></div>';
        box.querySelector('#lgpd-reimp').onclick = () => {
            if (u.texto) {
                const liberado = (typeof window.hasFeature === 'function') ? window.hasFeature('impressao_termica') : true;
                if (!liberado) return toast('🖨️ Impressão térmica não está no plano do clube');
                try { abrirPreviewImpressao('Termo LGPD (2ª via)', u.texto); logAudit('IMPRESSAO', 'Termo LGPD reimpresso · ' + nomeJog(jogadorId)); } catch (_) {}
            } else imprimir(nomeJog(jogadorId), { imagem: u.imagem, divulgacao: u.divulgacao, regulamento: u.regulamento }, quando.getTime());
        };
        const revogar = async (campo) => {
            const rotulo = campo === 'imagem' ? 'o uso de imagem' : 'o recebimento de divulgação';
            if (!confirm('Registrar que ' + (nomeJog(jogadorId) || 'o jogador') + ' revogou ' + rotulo + '?\n\nIsso fica gravado com data e operador e não pode ser desfeito (o jogador pode autorizar de novo depois).')) return;
            const novo = { imagem: !!u.imagem, divulgacao: !!u.divulgacao, regulamento: u.regulamento };
            novo[campo] = false;
            const r = await registrar(jogadorId, nomeJog(jogadorId), novo, 'revogacao');
            if (r) { toast('🛡️ Revogação registrada'); renderEditar(jogadorId); }
        };
        box.querySelector('#lgpd-novo').onclick = () => {
            const f = box.querySelector('#lgpd-novo-form');
            f.innerHTML = '<div style="margin-top:.6rem">' + htmlCaixinhas('je') + '</div><div class="lgpd-h">Gera um termo novo para o jogador assinar, com as escolhas de agora.</div><div class="lgpd-row"><button type="button" class="lgpd-bt cy" id="lgpd-novo-ok">Salvar e imprimir termo</button></div>';
            const marca = (id, v) => { const e = f.querySelector('#je-lgpd-' + id); if (e) e.checked = !!v; };
            marca('imagem', u.imagem); marca('divulgacao', u.divulgacao); marca('regulamento', u.regulamento);
            f.querySelector('#lgpd-novo-ok').onclick = async () => {
                const esc0 = lerEscolhas('je');
                const r = await registrar(jogadorId, nomeJog(jogadorId), esc0, 'aceite');
                if (r) { imprimir(nomeJog(jogadorId), esc0, r.quando); toast('🛡️ Autorizações atualizadas'); renderEditar(jogadorId); }
            };
        };
        const bi = box.querySelector('#lgpd-rev-img'); if (bi) bi.onclick = () => revogar('imagem');
        const bd = box.querySelector('#lgpd-rev-div'); if (bd) bd.onclick = () => revogar('divulgacao');
    }
    function esconder(p) { const b = document.getElementById('lgpd-box-' + p); if (b) { b.style.display = 'none'; b.innerHTML = ''; } }

    function aoAbrir(p) {
        try {
            css();
            if (!ativo()) return esconder(p);
            if (p === 'j') {
                const id = (document.getElementById('j-edit-id') || {}).value;
                if (id) renderEditar(id); else renderNovo('j');
            } else renderNovo('qr');
        } catch (e) { console.warn('[LGPD] render:', e); }
    }
    function observar(modalId, p) {
        const m = document.getElementById(modalId);
        if (!m || m.__lgpdObs) return !!m;
        m.__lgpdObs = true;
        let aberto = m.classList.contains('open');
        new MutationObserver(() => {
            const agora = m.classList.contains('open');
            if (agora && !aberto) setTimeout(() => aoAbrir(p), 30);
            aberto = agora;
        }).observe(m, { attributes: true, attributeFilter: ['class'] });
        return true;
    }
    const tObs = setInterval(() => { const a = observar('modal-jogador', 'j'), b = observar('modal-cadastro-rapido', 'qr'); if (a && b) clearInterval(tObs); }, 1000);

    // Chamado pelo app logo depois de criar o jogador (salvarJogador / salvarCadastroRapido)
    async function aposCadastro(jogador, p) {
        try {
            if (!ativo() || !jogador || !jogador.id) return;
            const escolhas = lerEscolhas(p || 'j');
            const nome = jogador.nome || nomeJog(jogador.id);
            const r = await registrar(jogador.id, nome, escolhas, 'aceite');
            if (r) imprimir(nome, escolhas, r.quando);
        } catch (e) { console.warn('[LGPD] após cadastro:', e); }
    }

    // ---------------- Configurações → Jogadores ----------------
    function cardConfig() {
        const aba = document.getElementById('cfg-importar');
        if (!aba || !ehAdmin() || document.getElementById('cfg-lgpd-card')) return;
        css();
        const k = cfg(), c = clube() || {};
        const card = document.createElement('div');
        card.id = 'cfg-lgpd-card'; card.className = 'stat-card';
        card.style.cssText = 'margin-bottom:1rem;padding:1.25rem 1.5rem;';
        const inp = (id, label, val, ph) => '<div><label class="inp-label">' + label + '</label><input id="' + id + '" class="inp" value="' + esc(val) + '" placeholder="' + esc(ph || '') + '"></div>';
        card.innerHTML =
            '<div style="font-size:.65rem;color:var(--gold);font-weight:700;text-transform:uppercase;letter-spacing:.1em;margin-bottom:.75rem;"><i class="fa-solid fa-shield-halved"></i> LGPD — termo no cadastro</div>' +
            '<label style="display:flex;gap:.6rem;align-items:flex-start;cursor:pointer"><input type="checkbox" id="lgpd-cfg-ativo" style="width:18px;height:18px;margin-top:2px;accent-color:#f5d572">' +
            '<span><b>🛡️ Pedir autorizações LGPD no cadastro de jogador novo</b> <span id="lgpd-cfg-st" style="font-size:.6rem;font-weight:800;padding:.12rem .4rem;border-radius:.25rem;margin-left:.3rem"></span><br>' +
            '<span style="font-size:.78rem;color:#a1a1aa">Ao cadastrar, o operador marca se o jogador autoriza o uso de imagem e o recebimento de divulgação, e o termo sai na impressora para assinatura. Vale só para cadastros novos. Quem não autorizar a divulgação fica fora dos Convites.</span></span></label>' +
            '<div id="lgpd-cfg-campos" style="margin-top:1rem;display:flex;flex-direction:column;gap:.75rem">' +
            '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:.6rem">' +
            inp('lgpd-cfg-razao', 'Razão social', k.razao_social, c.nome || 'Nome da empresa') +
            inp('lgpd-cfg-cnpj', 'CNPJ', k.cnpj, c.cnpj || '00.000.000/0000-00') +
            inp('lgpd-cfg-email', 'E-mail para pedidos e descadastro', k.email, c.email || 'contato@clube.com') +
            inp('lgpd-cfg-site', 'Site da política de privacidade (opcional)', k.site, 'clube.com.br/privacidade') +
            '</div>' +
            inp('lgpd-cfg-titulo', 'Título do termo', k.titulo, TITULO_PADRAO) +
            '<div><label class="inp-label">Texto do termo <span style="text-transform:none;font-weight:400;color:#71717a">· versão ' + esc(k.versao) + '</span></label>' +
            '<textarea id="lgpd-cfg-texto" class="inp" rows="7" style="resize:vertical;line-height:1.5;font-size:.8rem">' + esc(k.texto) + '</textarea>' +
            '<div style="font-size:.68rem;color:#71717a;margin-top:.3rem;line-height:1.5">Campos: {jogador} {clube} {razao_social} {cnpj} {email} {site} · <b>{autorizacoes}</b> = as escolhas marcadas. Linha com campo vazio não sai no termo. ' +
            '<a href="#" id="lgpd-cfg-restaurar" style="color:#67e8f9">Restaurar modelo</a></div></div>' +
            '<label style="display:flex;gap:.55rem;align-items:center;cursor:pointer;font-size:.82rem"><input type="checkbox" id="lgpd-cfg-reg" style="width:16px;height:16px;accent-color:#f5d572"> Incluir "ciente dos regulamentos das modalidades"</label>' +
            '<label style="display:flex;gap:.55rem;align-items:flex-start;cursor:pointer;font-size:.82rem"><input type="checkbox" id="lgpd-cfg-ass" style="width:16px;height:16px;margin-top:2px;accent-color:#f5d572"><span>Linha de assinatura do jogador no termo<br><span style="font-size:.7rem;color:#71717a">Sem a assinatura, a prova do consentimento fica só no registro do sistema (data, hora, operador e texto aceito).</span></span></label>' +
            '<div><button type="button" class="lgpd-bt cy" id="lgpd-cfg-prev">Ver como sai o termo</button></div>' +
            '<pre id="lgpd-cfg-preview" style="display:none;background:#fff;color:#111;font-family:var(--font-mono),monospace;font-size:11px;line-height:1.45;padding:12px;border-radius:6px;max-width:340px;white-space:pre-wrap;margin:0"></pre>' +
            '<div style="font-size:.7rem;color:#71717a;line-height:1.5">O texto é um modelo. Vale o clube revisar com o advogado ou contador. Alterar título, texto ou a opção de regulamentos cria uma nova versão; cada aceite guarda o texto que o jogador assinou.</div>' +
            '<div><button type="button" class="btn-gold" id="lgpd-cfg-salvar" style="padding:.65rem 1rem;border-radius:.5rem">Salvar termo LGPD</button></div>' +
            '</div>';
        const ref = document.getElementById('cfg-jogadores-cadastros');
        if (ref) ref.insertAdjacentElement('afterend', card); else aba.insertBefore(card, aba.firstChild);
        const cb = card.querySelector('#lgpd-cfg-ativo'), campos = card.querySelector('#lgpd-cfg-campos');
        cb.checked = k.ativo; card.querySelector('#lgpd-cfg-reg').checked = k.regulamento; card.querySelector('#lgpd-cfg-ass').checked = k.assinatura;
        const st = () => { const e = card.querySelector('#lgpd-cfg-st'); e.textContent = cb.checked ? 'LIGADO' : 'DESLIGADO'; e.style.background = cb.checked ? 'rgba(34,197,94,.15)' : '#27272a'; e.style.color = cb.checked ? '#86efac' : '#a1a1aa'; campos.style.opacity = cb.checked ? '1' : '.55'; };
        st(); cb.addEventListener('change', st);
        card.querySelector('#lgpd-cfg-restaurar').onclick = (e) => { e.preventDefault(); card.querySelector('#lgpd-cfg-texto').value = TEXTO_PADRAO; card.querySelector('#lgpd-cfg-titulo').value = TITULO_PADRAO; };
        const lerForm = () => ({
            ativo: cb.checked,
            razao_social: card.querySelector('#lgpd-cfg-razao').value.trim(),
            cnpj: card.querySelector('#lgpd-cfg-cnpj').value.trim(),
            email: card.querySelector('#lgpd-cfg-email').value.trim(),
            site: card.querySelector('#lgpd-cfg-site').value.trim(),
            titulo: card.querySelector('#lgpd-cfg-titulo').value.trim() || TITULO_PADRAO,
            texto: card.querySelector('#lgpd-cfg-texto').value.trim() || TEXTO_PADRAO,
            regulamento: card.querySelector('#lgpd-cfg-reg').checked,
            assinatura: card.querySelector('#lgpd-cfg-ass').checked,
        });
        card.querySelector('#lgpd-cfg-prev').onclick = () => {
            const c0 = clube(); if (!c0) return;
            const antes = c0.config, f = lerForm();
            c0.config = Object.assign({}, antes || {}, { lgpd: Object.assign({}, (antes && antes.lgpd) || {}, f, { versao: cfg().versao }) });
            let t = '';
            try { t = textoImpresso('Nome do Jogador', { imagem: true, divulgacao: false, regulamento: true }, Date.now()); } finally { c0.config = antes; }
            const pre = card.querySelector('#lgpd-cfg-preview'); pre.textContent = t; pre.style.display = '';
        };
        card.querySelector('#lgpd-cfg-salvar').onclick = async () => {
            const c0 = clube(), s = db(); if (!c0 || !s) return;
            const f = lerForm();
            if (f.ativo && !(f.razao_social || c0.nome) ) return toast('⚠️ Preencha a razão social');
            const btn = card.querySelector('#lgpd-cfg-salvar'); btn.disabled = true;
            try {
                // Lê a configuração atual do banco pra não sobrescrever outras opções do clube
                const { data: atual, error: e1 } = await s.from('clubes').select('config').eq('id', c0.id).maybeSingle();
                if (e1) throw e1;
                const base = (atual && atual.config) || c0.config || {};
                const ant = base.lgpd || {};
                const mudouTexto = (ant.texto || TEXTO_PADRAO) !== f.texto || (ant.titulo || TITULO_PADRAO) !== f.titulo || !!ant.regulamento !== f.regulamento;
                const versao = (Number(ant.versao) || 1) + (ant.versao && mudouTexto ? 1 : 0);
                const novo = Object.assign({}, base, { lgpd: Object.assign({}, f, { versao }) });
                const { error } = await s.from('clubes').update({ config: novo }).eq('id', c0.id);
                if (error) throw error;
                c0.config = novo; if (window.sbClube && window.sbClube !== c0) window.sbClube.config = novo;
                try { logAudit('CONFIG', 'Termo LGPD ' + (f.ativo ? 'ligado' : 'desligado') + ' · versão ' + versao); } catch (_) {}
                toast('✅ Termo LGPD salvo' + (f.ativo ? ' e ligado' : ''));
                card.remove(); cardConfig();
            } catch (e) { toast('⚠️ Não foi possível salvar: ' + (e.message || e)); btn.disabled = false; }
        };
    }
    setInterval(() => { try { cardConfig(); } catch (_) {} }, 1500);

    window.StackLGPD = { ativo, aposCadastro, ultimo, registrar, textoImpresso, imprimir, _textoTermo: textoTermo, _enviarFila: enviarFila };
})();
