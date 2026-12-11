// StackOS · página pública de um vídeo da Central de Ajuda: /v/:num
// Gera as tags Open Graph (título + miniatura) para a prévia do WhatsApp
// e já entrega os dados do vídeo na página.
const SUPABASE_URL = 'https://jvvgdkjohfomuafsafsx.supabase.co';
const SUPABASE_KEY = 'sb_publishable_W8TlRO__dGOD539G6-9oFQ_aavbH2MA';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

async function buscar(num) {
    try {
        const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/ajuda_video_publico`, {
            method: 'POST',
            headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' },
            body: JSON.stringify({ p_num: num })
        });
        if (!r.ok) return null;
        const v = await r.json();
        return v && /^\/ajuda-videos\/[A-Za-z0-9._-]+\.mp4$/.test(v.video_url || '') ? v : null;
    } catch (_) { return null; }
}

export default async function handler(req, res) {
    const num = parseInt(String((req.query && req.query.num) || ''), 10);
    const host = 'https://stackos.com.br';
    const v = num > 0 && num < 10000 ? await buscar(num) : null;
    const url = `${host}/v/${num > 0 ? num : ''}`;
    const titulo = v ? v.titulo : 'Central de Ajuda';
    const desc = v ? (v.descricao || 'Manual em vídeo do StackOS') + (v.duracao ? ` · ${v.duracao}` : '') : 'Manuais em vídeo do StackOS';
    const img = v ? host + v.video_url.replace(/\.mp4$/i, '.jpg') : '';
    const META = `<title>${esc(titulo)} · StackOS</title>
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
    const DADOS = JSON.stringify(v).replace(/</g, '\\u003c');
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', v ? 'public, s-maxage=600, stale-while-revalidate=86400' : 'no-store');
    res.status(v ? 200 : 404).send(`<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
${META}
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700;800&family=JetBrains+Mono:wght@700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
html,body{margin:0;background:#0a0a0b;color:#e4e4e7;font-family:'Manrope',system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.wrap{max-width:1100px;margin:0 auto;padding:16px 16px calc(32px + env(safe-area-inset-bottom,0px))}
.topo{display:flex;align-items:center;gap:10px;padding:4px 0 14px}
.logo{width:30px;height:30px;border-radius:8px;background:#f59e0b;color:#0a0a0b;display:flex;align-items:center;justify-content:center;font-weight:800}
.marca{font-weight:800;font-size:15px;color:#fff}.marca small{display:block;font-size:11px;font-weight:600;color:#a1a1aa}
.grade{display:grid;grid-template-columns:minmax(0,1fr) 300px;gap:16px}
@media (max-width:860px){.grade{grid-template-columns:minmax(0,1fr)}}
.player{position:relative;width:100%;aspect-ratio:16/9;background:#000;border-radius:12px;overflow:hidden;border:1px solid #27272a}
.player video{position:absolute;inset:0;width:100%;height:100%;background:#000}
.trilha{font-size:11px;font-weight:800;letter-spacing:.12em;text-transform:uppercase;color:#f59e0b;margin:14px 0 4px}
h1{margin:0;font-size:clamp(20px,4vw,26px);font-weight:800;color:#fff;letter-spacing:-.01em;text-wrap:balance}
.desc{margin:8px 0 0;font-size:15px;line-height:1.55;color:#a1a1aa;max-width:65ch}
.caps{background:#111113;border:1px solid #27272a;border-radius:12px;padding:8px;align-self:start}
.caps h2{margin:6px 8px 8px;font-size:14px;color:#fff}
.caps button{all:unset;box-sizing:border-box;cursor:pointer;width:100%;display:flex;gap:10px;align-items:baseline;padding:10px 8px;border-radius:8px;min-height:44px}
.caps button:hover,.caps button.on{background:#1c1a12}
.caps .t{flex:none;width:42px;font-family:'JetBrains Mono',monospace;font-size:12px;color:#71717a}
.caps button.on .t{color:#f59e0b}
.caps .x{font-size:14px;color:#d4d4d8;line-height:1.35}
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
  <div id="conteudo"><div class="msg">Carregando vídeo…</div></div>
</div>
<script>window.__VIDEO = ${DADOS};</script>
<script>
(function () {
  var URL_SB = 'https://jvvgdkjohfomuafsafsx.supabase.co', KEY = 'sb_publishable_W8TlRO__dGOD539G6-9oFQ_aavbH2MA';
  var TRILHAS = { dono: 'Dono e administração', caixa: 'Caixa e operação', floor: 'Floor e TV', torneio: 'Torneio por dentro', cash: 'Cash Game', convites: 'Convites', bar: 'Bar e Restaurante' };
  var el = document.getElementById('conteudo');
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function seg(t) { var p = String(t || '').split(':').map(Number); return p.some(isNaN) ? 0 : p.reduce(function (a, n) { return a * 60 + n; }, 0); }
  var m = location.pathname.match(/\\/v\\/(\\d{1,4})\\/?$/);
  var num = m ? parseInt(m[1], 10) : parseInt(new URLSearchParams(location.search).get('v') || '', 10);
  var ini = Math.max(0, parseInt(new URLSearchParams(location.search).get('t') || '0', 10) || 0);
  function erro() { el.innerHTML = '<div class="msg"><b>Vídeo não encontrado</b>Confira o link ou peça um novo a quem enviou.</div>'; }
  if (!num) return erro();
  var pronto = window.__VIDEO !== undefined ? Promise.resolve(window.__VIDEO) : fetch(URL_SB + '/rest/v1/rpc/ajuda_video_publico', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ p_num: num }) })
    .then(function (r) { return r.ok ? r.json() : null; });
  pronto.then(function (v) {
      if (!v || !/^\\/ajuda-videos\\/[A-Za-z0-9._-]+\\.mp4$/.test(v.video_url || '')) return erro();
      document.title = v.titulo + ' · StackOS';
      var caps = Array.isArray(v.capitulos) ? v.capitulos : [];
      el.innerHTML = '<div class="grade"><div>' +
        '<div class="player"><video id="vid" src="' + esc(v.video_url) + '" poster="' + esc(v.video_url.replace(/\\.mp4$/, '.jpg')) + '" controls playsinline preload="metadata"></video></div>' +
        '<div class="trilha">' + esc(TRILHAS[v.trilha] || 'Manual em vídeo') + (v.duracao ? ' · ' + esc(v.duracao) : '') + '</div>' +
        '<h1>' + esc(v.titulo) + '</h1>' + (v.descricao ? '<p class="desc">' + esc(v.descricao) + '</p>' : '') + '</div>' +
        (caps.length ? '<aside class="caps"><h2>Neste vídeo</h2>' + caps.map(function (c) { return '<button type="button" data-s="' + seg(c.t) + '"><span class="t">' + esc(c.t) + '</span><span class="x">' + esc(c.txt) + '</span></button>'; }).join('') + '</aside>' : '') +
        '</div><div class="cta"><p>Este é um dos manuais em vídeo do StackOS. Os outros estão na Central de Ajuda, dentro do sistema.</p><a href="/app?ajuda=' + num + '">Abrir no StackOS</a></div>';
      var vid = document.getElementById('vid');
      var bts = [].slice.call(document.querySelectorAll('.caps button'));
      function marca() { var t = vid.currentTime, atual = null; bts.forEach(function (b) { if (Number(b.dataset.s) <= t + .3) atual = b; }); bts.forEach(function (b) { b.classList.toggle('on', b === atual); }); }
      bts.forEach(function (b) { b.addEventListener('click', function () { vid.currentTime = Number(b.dataset.s); vid.play().catch(function () {}); }); });
      vid.addEventListener('timeupdate', marca);
      if (ini) vid.addEventListener('loadedmetadata', function () { vid.currentTime = ini; marca(); }, { once: true });
    })
    .catch(erro);
})();
</script>
</body>
</html>
`);
}
