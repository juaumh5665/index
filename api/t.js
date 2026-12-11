// StackOS · página pública de uma trilha inteira da Central de Ajuda: /t/:trilha
import { rpc, meta, pagina, HOST, TRILHAS, urlOk } from './_pagina.js';

export default async function handler(req, res) {
    const id = String((req.query && req.query.trilha) || '').toLowerCase();
    const nome = TRILHAS[id];
    let vids = nome ? await rpc('ajuda_trilha_publica', { p_trilha: id }) : null;
    vids = Array.isArray(vids) ? vids.filter(v => v && urlOk(v.video_url) && v.num > 0) : [];
    const ok = vids.length > 0;
    const m = meta(ok ? {
        titulo: `Trilha: ${nome}`,
        desc: `${vids.length} vídeos curtos do StackOS, em sequência. Começa por: ${vids[0].titulo}`,
        url: `${HOST}/t/${id}`,
        img: HOST + vids[0].video_url.replace(/\.mp4$/i, '.jpg')
    } : { titulo: 'Central de Ajuda', desc: 'Manuais em vídeo do StackOS', url: `${HOST}/t/`, img: '' });
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader('Cache-Control', ok ? 'public, s-maxage=600, stale-while-revalidate=86400' : 'no-store');
    res.status(ok ? 200 : 404).send(pagina(m, { tipo: 'trilha', id, nome: nome || '', videos: vids }));
}
