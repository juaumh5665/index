// Página pública da Central de Ajuda (um vídeo ou uma trilha inteira).
// Usada por /api/v (vídeo) e /api/t (trilha). Sem login.
export const SUPABASE_URL = 'https://jvvgdkjohfomuafsafsx.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_W8TlRO__dGOD539G6-9oFQ_aavbH2MA';
export const HOST = 'https://stackos.com.br';
// Arquivos da Central (mp4/jpg/vtt) ficam no Storage do Supabase; /ajuda-videos/* no site redireciona pra cá
export const ARQ_AJUDA = SUPABASE_URL + '/storage/v1/object/public/ajuda-videos/';
export const imgAjuda = (u) => ARQ_AJUDA + String(u || '').replace(/^\/ajuda-videos\//, '').replace(/\.mp4$/i, '.jpg');
export const TRILHAS = { dono: 'Dono e administração', caixa: 'Caixa e operação', floor: 'Floor e TV', torneio: 'Torneio por dentro', cash: 'Cash Game', convites: 'Convites', bar: 'Bar e Restaurante' };
export const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const urlOk = (u) => /^\/ajuda-videos\/[A-Za-z0-9._-]+\.mp4$/.test(u || '');

export async function rpc(nome, args) {
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${nome}`, {
            method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args)
        });
        return r.ok ? await r.json() : null;
    } catch (_) { return null; }
}

export function meta({ titulo, desc, url, img }) {
    return `<title>${esc(titulo)} · StackOS</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:type" content="video.other">
<meta property="og:site_name" content="StackOS · Central de Ajuda">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${esc(url)}">
${img ? `<meta property="og:image" content="${esc(img)}">
<meta property="og:image:secure_url" content="${esc(img)}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="960">
<meta property="og:image:height" content="540">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${esc(img)}">` : ''}
<meta name="robots" content="noindex">`;
}

export function pagina(metaHtml, dados) {
    const json = JSON.stringify(dados).replace(/</g, '\\u003c');
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
${metaHtml}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=JetBrains+Mono:wght@700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
html,body{margin:0;background:#0a0a0b;color:#e4e4e7;font-family:'Manrope',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:1180px;margin:0 auto;padding:16px 16px calc(32px + env(safe-area-inset-bottom,0px))}
.topo{display:flex;align-items:center;gap:10px;padding:4px 0 14px}
.logo{width:30px;height:30px;border-radius:8px;background:#f59e0b;color:#0a0a0b;display:flex;align-items:center;justify-content:center;font-weight:800}
.marca{font-weight:800;font-size:15px;color:#fff}.marca small{display:block;font-size:11px;font-weight:600;color:#a1a1aa}
.grade{display:grid;grid-template-columns:minmax(0,1fr) 320px;gap:16px;align-items:start}
@media (max-width:880px){.grade{grid-template-columns:minmax(0,1fr)}}
.player{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px 12px 0 0;overflow:hidden;border:1px solid #27272a;border-bottom:0}
.player video{position:absolute;inset:0;width:100%;height:100%;background:#000}
.ctrl{display:flex;flex-wrap:wrap;align-items:center;gap:6px;padding:8px 10px;background:#111113;border:1px solid #27272a;border-radius:0 0 12px 12px}
.ctrl button{cursor:pointer;min-height:36px;min-width:44px;padding:0 10px;border-radius:8px;border:1px solid #3f3f46;background:transparent;color:#a1a1aa;font:800 12px 'Manrope',sans-serif}
.ctrl button[aria-pressed="true"]{border-color:#f59e0b;background:#1c1a12;color:#f59e0b}
.ctrl .rot{font-size:12px;color:#71717a;margin:0 2px 0 8px}
.trilha{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f59e0b;margin:14px 0 4px}
h1{margin:0;font-size:clamp(20px,4vw,26px);font-weight:800;color:#fff;letter-spacing:-.01em;text-wrap:balance}
.desc{margin:8px 0 0;font-size:15px;line-height:1.55;color:#a1a1aa;max-width:65ch}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}
.chips button{cursor:pointer;display:inline-flex;gap:6px;align-items:center;min-height:36px;padding:0 10px;border-radius:999px;border:1px solid #27272a;background:#111113;color:#d4d4d8;font:600 13px 'Manrope',sans-serif}
.chips b{font-family:'JetBrains Mono',monospace;font-size:11px;color:#f59e0b}
.lado{background:#111113;border:1px solid #27272a;border-radius:12px;padding:8px}
.lado h2{margin:6px 8px 8px;font-size:14px;color:#fff;display:flex;justify-content:space-between;gap:8px}
.lado h2 span{font-weight:600;color:#71717a;font-size:12px}
.lado ol{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:2px;max-height:70vh;overflow:auto}
.lado button{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:flex;gap:10px;align-items:center;padding:9px 8px;border-radius:8px;min-height:44px}
.lado button:hover,.lado button.on{background:#1c1a12}
.lado .t{flex:none;width:42px;font-family:'JetBrains Mono',monospace;font-size:12px;color:#71717a}
.lado button.on .t{color:#f59e0b}
.lado .x{font-size:14px;color:#d4d4d8;line-height:1.35}
.lado button.on .x{color:#fff;font-weight:700}
.prox{position:absolute;right:12px;bottom:12px;width:min(300px,85%);background:rgba(17,17,19,.96);border:1px solid #3f3f46;border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:8px}
.prox .a{display:flex;gap:6px}
.prox button{cursor:pointer;min-height:38px;border-radius:8px;font:800 13px 'Manrope',sans-serif}
.cta{margin-top:18px;display:flex;flex-wrap:wrap;gap:10px;align-items:center;background:#111113;border:1px solid #27272a;border-radius:12px;padding:14px 16px}
.cta p{margin:0;flex:1 1 240px;font-size:13px;color:#a1a1aa;line-height:1.5}
.cta a{display:inline-flex;align-items:center;min-height:44px;padding:0 16px;border-radius:10px;background:#f59e0b;color:#0a0a0b;font-weight:800;font-size:14px;text-decoration:none}
.msg{padding:60px 16px;text-align:center;color:#a1a1aa}
.msg b{display:block;color:#fff;font-size:18px;margin-bottom:6px}
</style>
</head>
<body>
<div class="wrap">
  <div class="topo"><div class="logo">S</div><div class="marca">StackOS<small>Central de Ajuda</small></div></div>
  <div id="conteudo"><div class="msg">Carregando…</div></div>
</div>
<script>window.__PAGINA = ${json};</script>
<script>
(function () {
  var P = window.__PAGINA || {}, el = document.getElementById('conteudo');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function seg(t) { var p = String(t || '').split(':').map(Number); return p.some(isNaN) ? 0 : p.reduce(function (a, n) { return a * 60 + n; }, 0); }
  var lista = P.tipo === 'trilha' ? (P.videos || []) : (P.video ? [P.video] : []);
  if (!lista.length) { el.innerHTML = '<div class="msg"><b>' + (P.tipo === 'trilha' ? 'Trilha não encontrada' : 'Vídeo não encontrado') + '</b>Confira o link ou peça um novo a quem enviou.</div>'; return; }
  var q = new URLSearchParams(location.search);
  var idx = 0; if (P.tipo === 'trilha') { var pv = parseInt(q.get('v') || '', 10); var k = lista.findIndex(function (v) { return v.num === pv; }); if (k >= 0) idx = k; }
  var ini = Math.max(0, parseInt(q.get('t') || '0', 10) || 0);
  var vel = 1, cc = false, timer = null;
  function render() {
    var v = lista[idx], caps = Array.isArray(v.capitulos) ? v.capitulos : [];
    var vtt = v.video_url.replace(/\\.mp4$/, '.vtt');
    document.title = v.titulo + ' · StackOS';
    var lado = P.tipo === 'trilha'
      ? '<aside class="lado"><h2>' + esc(P.nome) + '<span>' + (idx + 1) + ' de ' + lista.length + '</span></h2><ol>' + lista.map(function (x, i) { return '<li><button type="button" data-i="' + i + '" class="' + (i === idx ? 'on' : '') + '"><span class="t">' + String(i + 1).padStart(2, '0') + '</span><span class="x">' + esc(x.titulo) + (x.duracao ? ' <span style="color:#71717a;font-weight:600;font-size:12px">· ' + esc(x.duracao) + '</span>' : '') + '</span></button></li>'; }).join('') + '</ol></aside>'
      : (caps.length ? '<aside class="lado"><h2>Neste vídeo</h2><ol>' + caps.map(function (c) { return '<li><button type="button" data-s="' + seg(c.t) + '"><span class="t">' + esc(c.t) + '</span><span class="x">' + esc(c.txt) + '</span></button></li>'; }).join('') + '</ol></aside>' : '');
    el.innerHTML = '<div class="grade"><div>' +
      '<div class="player"><video id="vid" src="' + esc(v.video_url) + '" poster="' + esc(v.video_url.replace(/\\.mp4$/, '.jpg')) + '" crossorigin="anonymous" controls playsinline preload="metadata"><track kind="subtitles" srclang="pt-BR" label="Português" src="' + esc(vtt) + '"></video><div id="prox" class="prox" style="display:none"></div></div>' +
      '<div class="ctrl"><button type="button" id="cc" aria-pressed="' + cc + '">CC Legenda</button><span class="rot">Velocidade</span>' + [1, 1.25, 1.5].map(function (x) { return '<button type="button" data-vel="' + x + '" aria-pressed="' + (x === vel) + '">' + String(x).replace('.', ',') + 'x</button>'; }).join('') + '</div>' +
      '<div class="trilha">' + esc(P.tipo === 'trilha' ? P.nome + ' · ' + (idx + 1) + ' de ' + lista.length : (P.nomeTrilha || 'Manual em vídeo')) + (v.duracao ? ' · ' + esc(v.duracao) : '') + '</div>' +
      '<h1>' + esc(v.titulo) + '</h1>' + (v.descricao ? '<p class="desc">' + esc(v.descricao) + '</p>' : '') +
      (P.tipo === 'trilha' && caps.length ? '<div class="chips">' + caps.filter(function (c) { return seg(c.t) > 0; }).map(function (c) { return '<button type="button" data-s="' + seg(c.t) + '"><b>' + esc(c.t) + '</b>' + esc(c.txt) + '</button>'; }).join('') + '</div>' : '') +
      '</div>' + lado + '</div>' +
      '<div class="cta"><p>' + (P.tipo === 'trilha' ? 'Estes são manuais em vídeo do StackOS.' : 'Este é um dos manuais em vídeo do StackOS.') + ' Os outros estão na Central de Ajuda, dentro do sistema.</p><a href="/app?ajuda=' + v.num + '">Abrir no StackOS</a></div>';
    var vid = document.getElementById('vid');
    vid.playbackRate = vel;
    try { vid.textTracks[0].mode = cc ? 'showing' : 'disabled'; } catch (e) {}
    vid.addEventListener('loadedmetadata', function () { try { vid.textTracks[0].mode = cc ? 'showing' : 'disabled'; } catch (e) {} if (ini) { vid.currentTime = ini; ini = 0; } }, { once: true });
    document.getElementById('cc').onclick = function () { cc = !cc; this.setAttribute('aria-pressed', String(cc)); try { vid.textTracks[0].mode = cc ? 'showing' : 'disabled'; } catch (e) {} };
    [].forEach.call(document.querySelectorAll('[data-vel]'), function (b) { b.onclick = function () { vel = Number(b.dataset.vel); vid.playbackRate = vel; [].forEach.call(document.querySelectorAll('[data-vel]'), function (o) { o.setAttribute('aria-pressed', String(Number(o.dataset.vel) === vel)); }); }; });
    [].forEach.call(document.querySelectorAll('[data-s]'), function (b) { b.onclick = function () { vid.currentTime = Number(b.dataset.s); vid.play().catch(function () {}); }; });
    [].forEach.call(document.querySelectorAll('[data-i]'), function (b) { b.onclick = function () { ir(Number(b.dataset.i), true); }; });
    var capBts = [].slice.call(document.querySelectorAll('.lado [data-s]'));
    vid.addEventListener('timeupdate', function () { var t = vid.currentTime, at = null; capBts.forEach(function (b) { if (Number(b.dataset.s) <= t + .3) at = b; }); capBts.forEach(function (b) { b.classList.toggle('on', b === at); }); });
    vid.addEventListener('ended', function () {
      if (P.tipo !== 'trilha' || idx >= lista.length - 1) return;
      var n = 5, box = document.getElementById('prox'), pr = lista[idx + 1];
      function des() { box.innerHTML = '<div style="font-size:12px;color:#a1a1aa">Próximo vídeo em <b style="color:#f59e0b">' + n + '</b> s</div><div style="font-size:15px;font-weight:800;color:#fff">' + esc(pr.titulo) + '</div><div class="a"><button type="button" id="ja" style="flex:1;border:0;background:#f59e0b;color:#0a0a0b">Assistir agora</button><button type="button" id="cn" style="padding:0 12px;border:1px solid #3f3f46;background:transparent;color:#d4d4d8">Cancelar</button></div>'; document.getElementById('ja').onclick = function () { ir(idx + 1, true); }; document.getElementById('cn').onclick = function () { clearInterval(timer); box.style.display = 'none'; }; }
      box.style.display = 'flex'; des();
      clearInterval(timer); timer = setInterval(function () { n--; if (n <= 0) { clearInterval(timer); ir(idx + 1, true); } else des(); }, 1000);
    });
  }
  function ir(i, tocar) {
    clearInterval(timer); idx = i; render();
    if (P.tipo === 'trilha') { try { history.replaceState(null, '', location.pathname + '?v=' + lista[idx].num); } catch (e) {} }
    if (tocar) { var v = document.getElementById('vid'); v.play().catch(function () {}); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  }
  render();
})();
</script>
</body>
</html>`;
}
