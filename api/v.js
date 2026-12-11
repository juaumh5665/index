// StackOS · página pública de um vídeo da Central de Ajuda: /v/:num
import { rpc, meta, pagina, HOST, TRILHAS, urlOk } from './_pagina.js';

export default async function handler(req, res) {
    const num = parseInt(String((req.query && req.query.num) || ''), 10);
    let v = num > 0 && num < 10000 ? await rpc('ajuda_video_publico', { p_num: num }) : null;
    if (v && !urlOk(v.video_url)) v = null;
    const m = meta(v ? {
        titulo: v.titulo,
        desc: (v.descricao || 'Manual em vídeo do StackOS') + (v.duracao ? ` · ${v.duracao}` : ''),
        url: `${HOST}/v/${num}`,
        img: HOST + v.video_url.replace(/\.mp4$/i, '.jpg')
    } : { titulo: 'Central de Ajuda', desc: 'Manuais em vídeo do StackOS', url: `${HOST}/v/`, img: '' });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', v ? 'public, s-maxage=600, stale-while-revalidate=86400' : 'no-store');
    res.status(v ? 200 : 404).send(pagina(m, { tipo: 'video', video: v, nomeTrilha: v ? TRILHAS[v.trilha] : '' }));
}
