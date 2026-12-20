/* Yam's Club — avatars « Les habitués du club » : têtes pixel art 22×22 dessinées en code, même style que Nico et le Père Bruno.
   Un avatar s'écrit « id:n » (perso + n° de couleur de tenue), ex. « routier:0 ».
   Une humeur (réactions du jeu en ligne) se redessine par-dessus le visage : svg(code, taille, humeur). */
(()=>{
const N = 22, OUT = '#1a0d06';
const SKIN = {
  clair: ['#f7c9a3', '#d99a74'], moyen: ['#f0b48a', '#c8845e'],
  dore: ['#ecc196', '#c8946a'], mate: ['#c98a58', '#9e6337'], fonce: ['#8d5524', '#663a16'],
};
const TENUES = [
  ['Rouge', '#b8322b'], ['Bleu', '#2f5d9c'], ['Vert', '#2e8b57'],
  ['Moutarde', '#d39a1f'], ['Noir', '#34343c'], ['Violet', '#6b3fa0'],
];
function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
}

function grid() { return Array.from({ length: N }, () => Array(N).fill(null)); }
function mk(g) {
  const px = (x, y, c) => { if (x >= 0 && x < N && y >= 0 && y < N) g[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) px(x, y, c); };
  return { px, rect };
}
function outline(g) {
  const o = g.map((r) => r.slice());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (g[y][x]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy]?.[x + dx])) o[y][x] = OUT;
  }
  return o;
}

// ---------- couches ----------
const HEAD_ROWS = { 4: [5, 16], 5: [4, 17], 6: [4, 17], 16: [4, 17], 17: [5, 16] };
function head(d, [s, sh]) {
  for (let y = 4; y <= 17; y++) { const [a, b] = HEAD_ROWS[y] || [3, 18]; d.rect(a, y, b, y, s); }
  d.rect(2, 10, 2, 12, sh); d.rect(19, 10, 19, 12, sh);      // oreilles
  d.rect(7, 18, 14, 18, s); d.rect(7, 18, 7, 18, sh); d.rect(14, 18, 14, 18, sh);
}
function body(d, style, c, skin) {
  const dk = shade(c, 0.72);
  d.rect(2, 19, 19, 19, c); d.rect(1, 20, 20, 20, c); d.rect(0, 21, 21, 21, c);
  d.rect(8, 19, 13, 19, skin[0]);                              // col rond
  if (style === 'hoodie') {
    d.rect(4, 18, 6, 19, dk); d.rect(15, 18, 17, 19, dk); d.rect(7, 19, 14, 19, dk);
    d.px(9, 20, '#efe6cf'); d.px(9, 21, '#efe6cf'); d.px(12, 20, '#efe6cf'); d.px(12, 21, '#efe6cf');
  }
  if (style === 'chemise') {
    d.rect(8, 19, 13, 19, skin[0]); d.px(7, 19, '#efe6cf'); d.px(8, 20, '#efe6cf'); d.px(14, 19, '#efe6cf'); d.px(13, 20, '#efe6cf');
    for (const x of [3, 6, 15, 18]) d.rect(x, 20, x, 21, dk);  // carreaux
    d.rect(1, 21, 21, 21, dk); d.rect(0, 21, 0, 21, c);
  }
  if (style === 'gilet-cuir') {
    d.rect(2, 19, 6, 19, '#2a2a30'); d.rect(15, 19, 19, 19, '#2a2a30');
    d.rect(1, 20, 7, 21, '#2a2a30'); d.rect(14, 20, 20, 21, '#2a2a30'); d.rect(0, 21, 0, 21, '#2a2a30'); d.rect(21, 21, 21, 21, '#2a2a30');
    d.px(4, 20, '#60606c'); d.px(17, 20, '#60606c');
  }
  if (style === 'cardigan') {
    d.rect(9, 19, 12, 21, '#efe6cf'); d.rect(8, 20, 8, 21, dk); d.rect(13, 20, 13, 21, dk);
    d.px(8, 20, '#e8c25a'); d.px(13, 21, '#e8c25a');
  }
  if (style === 'tablier') {
    d.rect(7, 20, 14, 21, '#efe6cf'); d.px(7, 19, '#efe6cf'); d.px(14, 19, '#efe6cf'); d.px(10, 21, '#cfc8b8');
  }
  if (style === 'western') {                                   // veste chinoise à col mao (couleur de la tenue, brandebourgs) sous un gilet de cuir ouvert
    const v = '#6e4219', g = c === '#d39a1f' ? '#efe6cf' : '#e8c25a';
    d.rect(2, 19, 4, 19, v); d.rect(17, 19, 19, 19, v); d.rect(0, 20, 4, 21, v); d.rect(17, 20, 21, 21, v); d.px(0, 20, null); d.px(21, 20, null);
    d.px(3, 20, '#8a5a2c'); d.px(18, 20, '#8a5a2c');
    d.rect(7, 19, 14, 19, dk); d.px(7, 19, g); d.px(14, 19, g);              // col mao, liseré
    d.rect(8, 20, 13, 20, g); d.rect(10, 20, 11, 20, shade(g, 0.7)); d.rect(9, 21, 12, 21, g); // brandebourgs, nœud au milieu
  }
  if (style === 'blouse') {                                    // épaules nues, bretelles de voile blanc, ras-de-cou noir et rangs de perles
    const w = '#f4f1ee', ws = '#d9d4d0', sk = skin[0];
    d.rect(2, 19, 19, 19, sk); d.rect(1, 20, 20, 20, sk); d.rect(0, 21, 21, 21, sk);
    d.rect(5, 19, 7, 21, w); d.rect(14, 19, 16, 21, w); d.rect(4, 20, 4, 21, w); d.rect(17, 20, 17, 21, w);   // bretelles larges
    d.px(5, 19, ws); d.px(16, 19, ws); d.px(7, 21, ws); d.px(14, 21, ws); d.px(4, 21, ws); d.px(17, 21, ws);
    d.px(1, 20, skin[1]); d.px(2, 21, skin[1]); d.px(3, 20, '#6a6a76'); d.px(2, 20, '#6a6a76'); d.px(1, 21, '#6a6a76'); // tatouage sur l'épaule
    d.rect(7, 18, 14, 18, '#17141a'); d.px(10, 18, '#9a9aa8'); d.px(11, 18, '#9a9aa8');     // ras-de-cou noir, lune
    const bk = '#17141a', gr = '#4a4652';                          // collier noir : second rang de perles noires sous le ras-de-cou
    d.rect(8, 19, 13, 19, bk); for (const x of [9, 11, 13]) d.px(x, 19, gr);
    const tt = '#3a3640';                                          // tatouage entre les seins : deux cornes qui se rejoignent, pointe rouge
    d.px(9, 20, tt); d.px(12, 20, tt); d.px(10, 21, tt); d.px(11, 21, tt); d.px(10, 20, '#8a2a2a'); d.px(11, 20, tt);
  }
  if (style === 'epaule') {                                    // chemise ample (couleur de la tenue) glissée d'une épaule : épaule nue, bretelle noire, col relevé
    const sk = skin[0], col = shade(c, 1.35);
    d.rect(2, 19, 19, 19, sk); d.rect(1, 20, 20, 20, sk); d.rect(0, 21, 21, 21, sk);
    d.rect(14, 19, 19, 19, c); d.rect(12, 20, 20, 20, c); d.rect(11, 21, 21, 21, c);   // la chemise retombe côté droit
    d.rect(0, 20, 1, 21, c); d.px(2, 21, c);                                            // manche à gauche
    d.px(13, 19, col); d.px(14, 19, col); d.px(12, 20, col); d.px(11, 21, col); d.px(15, 20, dk); d.px(17, 21, dk); d.px(19, 20, dk);
    d.px(13, 20, '#17141a'); d.px(12, 19, '#17141a'); d.px(12, 18, '#17141a');            // bretelle noire
    d.px(4, 20, skin[1]); d.px(5, 20, skin[1]); d.px(3, 21, skin[1]);                    // ombre de l'épaule
  }
  if (style === 'beige') {                                     // chemise beige froissée, col ouvert, torse visible
    const b = '#d6c9a6', bd = '#b3a57f', bl = '#e8dfc4';
    d.rect(2, 19, 19, 19, b); d.rect(1, 20, 20, 20, b); d.rect(0, 21, 21, 21, b);
    d.rect(8, 19, 13, 19, skin[0]); d.rect(9, 20, 12, 21, skin[0]); d.px(9, 21, skin[1]); d.px(12, 21, skin[1]);
    d.rect(6, 19, 7, 19, bl); d.rect(14, 19, 15, 19, bl); d.px(8, 20, bl); d.px(13, 20, bl); d.px(8, 21, bd); d.px(13, 21, bd);   // col ouvert
    for (const x of [3, 5, 16, 18]) d.rect(x, 20, x, 21, bd);   // plis
    d.rect(1, 21, 21, 21, bd); d.rect(9, 21, 12, 21, skin[0]); d.px(9, 21, skin[1]); d.px(12, 21, skin[1]);
  }
  if (style === 'veste') {                                     // veste zippée à col montant (couleur de la tenue), zip au milieu
    d.rect(5, 18, 7, 19, dk); d.rect(14, 18, 16, 19, dk); d.rect(8, 19, 13, 19, dk); d.rect(8, 20, 13, 21, dk);
    d.rect(10, 20, 11, 21, shade(c, 1.25)); d.rect(10, 19, 11, 19, dk); d.px(10, 20, '#b8b8c0'); d.px(11, 21, '#b8b8c0');
    d.rect(3, 21, 4, 21, dk); d.rect(17, 21, 18, 21, dk);
  }
  if (style === 'debardeur') {
    d.rect(2, 19, 5, 19, skin[0]); d.rect(16, 19, 19, 19, skin[0]); d.rect(1, 20, 4, 21, skin[0]); d.rect(17, 20, 20, 21, skin[0]);
    d.rect(0, 21, 0, 21, skin[0]); d.rect(21, 21, 21, 21, skin[0]); d.px(3, 20, skin[1]); d.px(18, 20, skin[1]);
  }
}
function hairBack(d, style, h) {
  if (style === 'long') { d.rect(2, 6, 3, 19, h); d.rect(18, 6, 19, 19, h); d.rect(1, 9, 1, 18, h); d.rect(20, 9, 20, 18, h); }
  if (style === 'queue') { d.rect(18, 7, 20, 9, h); d.rect(19, 10, 20, 16, h); d.px(20, 17, h); }
  if (style === 'afro') {
    const dk = shade(h, 1.6);
    for (let y = 0; y <= 14; y++) for (let x = 0; x < 22; x++) {
      const dx = (x - 10.5) / 10.3, dy = (y - 7) / 7.6;
      if (dx * dx + dy * dy <= 1) d.px(x, y, (x * 7 + y * 3) % 5 === 0 ? dk : h);
    }
  }
  if (style === 'carre') { d.rect(2, 6, 3, 15, h); d.rect(18, 6, 19, 15, h); }
  if (style === 'ondule') { d.rect(2, 6, 3, 14, h); d.rect(18, 6, 19, 14, h); d.px(1, 12, h); d.px(20, 11, h); d.px(2, 15, h); d.px(19, 15, h); }   // carré ondulé
  if (style === 'degarni') { d.rect(2, 6, 3, 12, h); d.rect(18, 6, 19, 12, h); }   // couronne courte au-dessus des oreilles
  if (style === 'laurie') {                                    // longs cheveux : pan épais à gauche qui descend sur l'épaule, côté droit dégagé derrière l'oreille
    d.rect(2, 5, 3, 21, h); d.rect(1, 8, 1, 21, h); d.rect(0, 12, 0, 20, h); d.px(4, 18, h); d.px(4, 19, h); d.px(5, 19, h);
    d.rect(18, 5, 19, 12, h); d.px(20, 9, h); d.px(20, 10, h);
  }
  if (style === 'raie') { d.rect(2, 5, 3, 14, h); d.rect(18, 5, 19, 14, h); d.rect(1, 8, 1, 13, h); d.rect(20, 8, 20, 13, h); }   // s'arrêtent juste sous les oreilles
}
function hairFront(d, style, h) {
  const hl = shade(h, 1.35);
  if (style === 'chauve') { d.px(7, 5, '#ffe2c8'); d.px(8, 5, '#ffe2c8'); d.px(7, 6, '#ffe2c8'); return; }
  if (style === 'rase') { d.rect(5, 4, 16, 4, shade(h, 0.9)); d.rect(4, 5, 17, 5, shade(h, 0.9)); d.rect(3, 7, 3, 8, shade(h, .9)); d.rect(18, 7, 18, 8, shade(h, .9)); return; }
  if (style === 'ondule') {                                    // brun cendré sur le dessus, mèches blondes ondulées qui encadrent le visage
    const bl = '#f3e3a8', bd = '#c9ad68', rt = '#a88e5e';
    d.rect(5, 3, 16, 3, h); d.rect(4, 4, 17, 5, h); d.rect(3, 5, 18, 6, h); d.rect(3, 7, 4, 8, h); d.rect(17, 7, 18, 8, h);
    d.rect(7, 4, 10, 4, hl); d.rect(5, 3, 16, 3, rt); d.rect(7, 4, 14, 4, rt); d.px(7, 4, '#c0a572'); d.px(8, 4, '#c0a572');   // racines un peu plus foncées
    d.rect(3, 9, 4, 14, bl); d.rect(5, 6, 6, 8, bl); d.px(7, 6, bl); d.px(5, 9, bl); d.px(4, 15, bl); d.px(3, 15, bd);   // mèche gauche
    d.rect(17, 9, 18, 13, bl); d.rect(15, 6, 16, 7, bl); d.px(14, 6, bl); d.px(17, 14, bl); d.px(16, 8, bl);               // mèche droite
    d.px(3, 11, bd); d.px(4, 13, bd); d.px(18, 11, bd); d.px(17, 13, bd); d.px(5, 7, bd);
    return;
  }
  if (style === 'degarni') {                                   // front dégarni : un peu de cheveux sur le dessus et les tempes
    const sk = '#f7c9a3';
    d.rect(7, 3, 14, 3, sk); d.rect(5, 3, 6, 3, h); d.rect(15, 3, 16, 3, h); d.px(7, 2, h); d.px(14, 2, h); d.rect(8, 2, 13, 2, h);
    d.rect(5, 4, 6, 4, h); d.rect(15, 4, 16, 4, h); d.rect(4, 5, 4, 6, h); d.rect(17, 5, 17, 6, h); d.rect(3, 7, 4, 9, h); d.rect(17, 7, 18, 9, h); d.px(5, 5, hl); d.px(16, 5, hl);
    return;
  }
  if (style === 'fondu') {                                     // coupe courte dégradée : dessus court, tempes presque rasées
    const f = shade(h, 1.6);
    d.rect(7, 2, 14, 2, h); d.rect(5, 3, 16, 3, h); d.rect(5, 4, 16, 4, h); d.rect(4, 5, 17, 5, h);
    d.rect(4, 6, 4, 7, f); d.rect(17, 6, 17, 7, f); d.px(3, 7, f); d.px(18, 7, f); d.px(3, 8, f); d.px(18, 8, f);
    d.rect(8, 3, 11, 3, hl); d.px(6, 5, h); d.px(15, 5, h);
    return;
  }
  if (style === 'laurie') {                                    // raie sur le côté, grande mèche qui retombe sur l'œil gauche (à gauche de l'image)
    const dk = shade(h, 0.75);
    d.rect(6, 2, 15, 2, h); d.rect(4, 3, 17, 3, h); d.rect(3, 4, 18, 6, h); d.rect(3, 7, 4, 10, h); d.rect(17, 7, 18, 8, h);
    d.rect(5, 7, 9, 7, h); d.rect(4, 8, 8, 9, h); d.rect(4, 10, 7, 11, h); d.rect(5, 12, 6, 13, h); d.px(4, 14, h);   // mèche sur le visage
    d.px(9, 8, h); d.px(10, 7, h); d.px(14, 7, h); d.px(15, 7, h); d.px(16, 8, h);
    d.rect(7, 3, 10, 3, hl); d.px(6, 5, hl); d.px(8, 8, dk); d.px(5, 11, dk); d.px(6, 13, dk);
    return;
  }
  if (style === 'raie') {                                      // raie au milieu : deux pans qui s'écartent sur le front
    d.rect(5, 3, 16, 3, h); d.rect(4, 4, 9, 5, h); d.rect(12, 4, 17, 5, h); d.rect(3, 5, 3, 9, h); d.rect(18, 5, 18, 9, h);
    d.rect(4, 6, 8, 6, h); d.rect(13, 6, 17, 6, h); d.rect(4, 7, 6, 7, h); d.rect(15, 7, 17, 7, h); d.px(4, 8, h); d.px(17, 8, h);
    d.px(7, 4, hl); d.px(6, 5, hl); d.px(14, 4, hl); d.px(15, 5, hl);
    return;
  }
  d.rect(5, 3, 16, 3, h); d.rect(4, 4, 17, 6, h); d.rect(3, 6, 18, 6, h);
  d.rect(3, 7, 4, 9, h); d.rect(17, 7, 18, 9, h);
  d.rect(7, 4, 10, 4, hl);
  if (style === 'afro') { d.rect(3, 3, 18, 6, h); d.rect(3, 7, 4, 8, h); d.rect(17, 7, 18, 8, h); d.px(6, 5, shade(h, 1.6)); d.px(12, 4, shade(h, 1.6)); d.px(15, 6, shade(h, 1.6)); d.rect(7, 4, 10, 4, h); }
  if (style === 'bataille') { for (const x of [5, 8, 11, 14, 16]) d.px(x, 2, h); d.px(9, 7, h); d.px(10, 7, h); d.px(13, 7, h); }
  if (style === 'chignon') { d.rect(8, 0, 13, 2, h); d.rect(9, 0, 10, 0, hl); }
  if (style === 'meche') { d.rect(5, 7, 10, 7, h); d.rect(5, 8, 7, 8, h); }
  if (style === 'boucle') { for (const x of [4, 7, 10, 13, 16]) d.px(x, 2, h); d.rect(3, 10, 3, 11, h); d.rect(18, 10, 18, 11, h); }
  if (style === 'crete') { d.rect(4, 4, 8, 6, shade(h, .55)); d.rect(13, 4, 17, 6, shade(h, .55)); d.rect(3, 6, 4, 9, shade(h, .55)); d.rect(17, 6, 18, 9, shade(h, .55)); d.rect(9, 0, 12, 3, h); }
}
function face(d, f, skin, h) {
  const brow = shade(h, 0.7);
  const bc = f.browc || brow;
  if (f.eyes === 'plisses') {                                  // petits yeux plissés par le sourire : sourcils droits plus haut, paupière unie, coin extérieur relevé, pommette dessous
    d.rect(4, 8, 8, 8, bc); d.rect(13, 8, 17, 8, bc);
    d.rect(4, 10, 7, 10, OUT); d.px(8, 11, OUT); d.px(6, 11, '#2b1a10'); d.rect(5, 12, 7, 12, skin[1]);
    d.rect(14, 10, 17, 10, OUT); d.px(13, 11, OUT); d.px(15, 11, '#2b1a10'); d.rect(14, 12, 16, 12, skin[1]);
  } else {
    if (f.brows !== false) { d.rect(5, f.liner ? 8 : 9, 7, f.liner ? 8 : 9, bc); d.rect(14, f.liner ? 8 : 9, 16, f.liner ? 8 : 9, bc); }
    if (f.liner) { d.rect(5, 9, 7, 9, OUT); d.rect(14, 9, 16, 9, OUT); d.px(4, 9, OUT); d.px(3, 8, OUT); d.px(17, 9, OUT); d.px(18, 8, OUT); }   // trait d'eye-liner en aile
    if (f.eyes === 'clin') d.rect(5, 10, 7, 10, OUT); else { d.px(6, 10, '#ffffff'); d.px(7, 10, OUT); d.px(6, 11, OUT); d.px(7, 11, OUT); }
    d.px(14, 10, '#ffffff'); d.px(15, 10, OUT); d.px(14, 11, OUT); d.px(15, 11, OUT);
  }
  d.px(10, 12, skin[1]); d.px(11, 12, skin[1]); d.px(10, 13, skin[1]); d.px(11, 13, skin[1]);
  if (f.piercing && !f.lips) d.px(9, 13, '#e8e8f0');
  if (f.blush) { d.px(5, 13, '#e88a8a'); d.px(16, 13, '#e88a8a'); }
  const m = f.mouth || 'sourire';
  if (f.lips) { d.rect(9, 15, 12, 15, f.lips); d.rect(10, 16, 11, 16, f.lips); d.px(10, 15, shade(f.lips, 1.35)); if (f.piercing) d.px(9, 13, '#e8e8f0'); return; }
  if (m === 'sourire') { d.rect(9, 15, 12, 15, OUT); d.px(8, 14, OUT); d.px(13, 14, OUT); }
  if (m === 'dents') { d.rect(8, 14, 13, 14, OUT); d.rect(9, 15, 12, 15, '#ffffff'); d.px(8, 15, OUT); d.px(13, 15, OUT); d.rect(9, 16, 12, 16, OUT); }
  if (m === 'neutre') { d.rect(9, 15, 12, 15, OUT); }
  if (m === 'malin') { d.rect(9, 15, 12, 15, OUT); d.px(13, 14, OUT); }
}
function beard(d, style, c) {
  const dk = shade(c, 0.78);
  if (style === 'moustache') { d.rect(8, 14, 13, 14, c); d.px(7, 15, c); d.px(14, 15, c); }
  if (style === 'bouc') { d.rect(9, 16, 12, 17, c); d.rect(8, 14, 13, 14, c); }
  if (style === 'courte') { for (let y = 13; y <= 17; y++) { const [a, b] = HEAD_ROWS[y] || [3, 18]; for (let x = a; x <= b; x++) if (y >= 14 || x < 6 || x > 15) d.px(x, y, (x + y) % 2 ? c : dk); } d.rect(9, 15, 12, 15, OUT); d.rect(9, 14, 12, 14, null); }
  if (style === 'pointue') {                                   // barbe pleine sur les joues et le menton, bouche dégagée, terminée en pointe
    const P = (x, y) => d.px(x, y, c);
    for (let y = 12; y <= 15; y++) { const [a, b] = HEAD_ROWS[y] || [3, 18]; for (let x = a; x <= a + (y >= 14 ? 3 : 0); x++) P(x, y); for (let x = b - (y >= 14 ? 3 : 0); x <= b; x++) P(x, y); }
    d.rect(3, 9, 3, 11, c); d.rect(18, 9, 18, 11, c);                          // pattes : la barbe monte jusqu'aux cheveux
    d.rect(7, 14, 14, 14, c); d.rect(6, 15, 8, 15, c); d.rect(13, 15, 15, 15, c);                  // moustache, au-dessus de la bouche
    for (let x = 5; x <= 16; x++) P(x, 16); for (let x = 5; x <= 16; x++) P(x, 17);
    for (let x = 7; x <= 14; x++) P(x, 18); for (let x = 9; x <= 12; x++) P(x, 19); d.rect(10, 20, 11, 20, dk);
    for (let x = 4; x <= 5; x++) P(x, 16); for (let x = 16; x <= 17; x++) P(x, 16);
  }
  if (style === 'longue') { for (let y = 13; y <= 20; y++) { const a = y <= 16 ? 3 : 4 + (y - 17), b = y <= 16 ? 18 : 17 - (y - 17); for (let x = a; x <= b; x++) if (y >= 14 || x < 6 || x > 15) d.px(x, y, (x * 3 + y) % 4 ? c : dk); } d.rect(9, 15, 12, 15, OUT); d.rect(9, 14, 12, 14, null); }
}
function glasses(d, style) {
  if (!style) return;
  const c = style === 'soleil' ? OUT : '#5a3a20';
  d.rect(4, 9, 8, 9, c); d.rect(4, 12, 8, 12, c); d.rect(4, 10, 4, 11, c); d.rect(8, 10, 8, 11, c);
  d.rect(13, 9, 17, 9, c); d.rect(13, 12, 17, 12, c); d.rect(13, 10, 13, 11, c); d.rect(17, 10, 17, 11, c);
  d.rect(9, 10, 12, 10, c);
  if (style === 'soleil') { d.rect(5, 10, 7, 11, '#222a44'); d.rect(14, 10, 16, 11, '#222a44'); d.px(5, 10, '#6a7aa8'); d.px(14, 10, '#6a7aa8'); }
}
function hat(d, style, c) {
  if (!style) return;
  const dk = shade(c, 0.7), lt = shade(c, 1.3);
  if (style === 'casquette') { d.rect(5, 2, 16, 2, c); d.rect(4, 3, 17, 6, c); d.rect(8, 3, 13, 4, '#efe6cf'); d.rect(3, 7, 18, 7, dk); d.rect(2, 8, 19, 8, dk); }
  if (style === 'beret') { d.rect(6, 2, 18, 2, c); d.rect(4, 3, 19, 4, c); d.rect(3, 5, 17, 5, c); d.px(11, 1, c); d.rect(7, 3, 10, 3, lt); }
  if (style === 'bandana') { d.rect(4, 4, 17, 7, c); d.rect(3, 6, 18, 7, c); d.px(6, 5, '#efe6cf'); d.px(10, 6, '#efe6cf'); d.px(14, 5, '#efe6cf'); d.rect(19, 6, 20, 8, c); d.px(21, 9, c); }
  if (style === 'lunettes') {                                  // grosses lunettes de soleil relevées sur la tête : monture blanche, verres noirs
    const w = '#f4f1ee', k = '#17141a';
    d.rect(4, 0, 17, 0, w); d.rect(4, 1, 4, 2, w); d.rect(10, 1, 11, 2, w); d.rect(17, 1, 17, 2, w); d.rect(5, 2, 9, 2, k); d.rect(12, 2, 16, 2, k);
    d.rect(5, 1, 9, 1, k); d.rect(12, 1, 16, 1, k);
  }
  if (style === 'bob') { d.rect(5, 2, 16, 5, c); d.rect(2, 6, 19, 7, dk); d.rect(5, 5, 16, 5, dk); }
  if (style === 'noel') {                                      // bonnet de Noël du vainqueur du boss : rouge, bord blanc, pompon qui retombe
    const r = '#c2362f', rk = '#8e241f', w = '#f4f1e8';
    d.rect(7, 0, 13, 0, r); d.rect(5, 1, 16, 2, r); d.rect(4, 3, 17, 5, r); d.rect(14, 1, 15, 4, rk); d.rect(17, 2, 19, 3, r); d.rect(19, 3, 20, 6, r);
    d.rect(3, 6, 18, 7, w); d.rect(19, 7, 21, 9, w); d.px(21, 9, '#d6d0c2');
  }
  if (style === 'bonnet') { d.rect(5, 1, 16, 2, c); d.rect(4, 3, 17, 5, c); d.rect(3, 6, 18, 7, dk); d.rect(9, 0, 12, 0, '#efe6cf'); }
}
function extras(d, ex) {
  if (!ex) return;
  if (ex.includes('creoles')) { d.rect(19, 13, 19, 15, '#ffd21f'); d.rect(2, 13, 2, 15, '#ffd21f'); d.px(20, 14, '#ffd21f'); d.px(1, 14, '#ffd21f'); }
  else if (ex.includes('boucle')) { d.px(19, 13, '#ffd21f'); }
  if (ex.includes('pendant')) { d.px(19, 13, '#8a6a3a'); d.rect(19, 14, 19, 15, '#c9a05a'); d.px(19, 16, '#8a6a3a'); }
  if (ex.includes('crayon')) { d.px(19, 7, '#e8c25a'); d.px(19, 8, '#e8c25a'); d.px(19, 9, '#e88a8a'); }
  if (ex.includes('taches')) { d.px(6, 13, '#c8845e'); d.px(8, 12, '#c8845e'); d.px(14, 13, '#c8845e'); d.px(13, 12, '#c8845e'); }
  if (ex.includes('cicatrice')) { d.px(15, 12, '#b56a58'); d.px(16, 13, '#b56a58'); d.px(17, 12, '#b56a58'); }
}

// ---------- humeurs : rire, clin, baille, pleure, sourire, lunettes, couronne, parle ----------
function mood(d, m, skin, shades, eyes) {
  const tear = '#6fc3ff', gold = '#ffd21f';
  const shut = (x) => { if (shades) return; if (eyes === 'plisses') d.rect(x < 10 ? 4 : 13, 11, x < 10 ? 8 : 17, 12, skin[0]); else d.rect(x, 10, x + 1, 10, skin[0]); };                    // œil fermé (invisible derrière des lunettes noires)
  const open = (y) => { d.rect(9, y, 12, 16, OUT); d.rect(10, 16, 11, 16, '#d9534a'); };      // bouche ouverte, langue au fond
  if (m === 'rire') { shut(6); shut(14); open(15); d.px(5, 12, tear); d.px(16, 12, tear); }
  if (m === 'clin') shut(14);
  if (m === 'baille') { shut(6); shut(14); open(14); }
  if (m === 'pleure') { shut(6); shut(14); d.rect(5, 12, 5, 14, tear); d.rect(16, 12, 16, 14, tear); }
  if (m === 'sourire') {
    if (!shades) { const p = eyes === 'plisses'; d.px(6, p ? 11 : 10, gold); d.px(p ? 15 : 14, p ? 11 : 10, gold); }
    d.rect(8, 14, 13, 14, OUT); d.rect(9, 15, 12, 15, '#ffffff'); d.px(8, 15, OUT); d.px(13, 15, OUT); d.rect(9, 16, 12, 16, OUT);
  }
  if (m === 'lunettes') glasses(d, 'soleil');
  if (m === 'couronne') { d.rect(6, 1, 15, 2, gold); for (const x of [6, 10, 11, 15]) d.px(x, 0, gold); d.px(8, 2, '#c2362f'); d.px(13, 2, '#c2362f'); }
  if (m === 'parle') open(15);
}

// ---------- les habitués ----------
const HABITUES = [
  { id: 'routier', nom: 'Le Routier', skin: 'moyen', hair: 'court', hc: '#5a3a20', beard: 'moustache', bc: '#4a2e18', hat: 'casquette', body: 'chemise', mouth: 'sourire', ex: 'cicatrice' },
  { id: 'mamie', nom: 'Mamie Jacotte', skin: 'clair', hair: 'chignon', hc: '#c9c4bc', glasses: 'vue', body: 'cardigan', mouth: 'sourire', blush: true },
  { id: 'etudiant', nom: "L'Étudiant", skin: 'clair', hair: 'bataille', hc: '#3a2a1e', body: 'hoodie', mouth: 'malin', ex: 'taches' },
  { id: 'serveuse', nom: 'La Serveuse', skin: 'mate', hair: 'queue', hc: '#2a1a12', body: 'tablier', mouth: 'dents', ex: 'crayon boucle' },
  { id: 'motard', nom: 'Le Motard', skin: 'moyen', hair: 'court', hc: '#2a1a12', beard: 'courte', bc: '#3a2416', hat: 'bandana', body: 'gilet-cuir', mouth: 'malin', glasses: 'soleil' },
  { id: 'papy', nom: 'Papy Pêcheur', skin: 'clair', hair: 'chauve', hc: '#d8d4cc', beard: 'moustache', bc: '#e8e4dc', hat: 'bob', body: 'debardeur', mouth: 'sourire', blush: true },
  { id: 'rockeuse', nom: 'La Rockeuse', skin: 'clair', hair: 'long', hc: '#8a2a5a', body: 'gilet-cuir', mouth: 'malin', eyes: 'clin', ex: 'boucle' },
  { id: 'turfiste', nom: 'Le Turfiste', skin: 'moyen', hair: 'court', hc: '#6a6a6a', beard: 'moustache', bc: '#5a5a5a', hat: 'beret', body: 'chemise', mouth: 'neutre', ex: 'crayon' },
  { id: 'fermier', nom: 'Le Fermier', skin: 'moyen', hair: 'court', hc: '#8a5a2a', hat: 'casquette', hatc: '#2e8b57', body: 'chemise', mouth: 'dents', blush: true },
  { id: 'flechettes', nom: 'La Reine des Fléchettes', skin: 'fonce', hair: 'boucle', hc: '#1a120c', body: 'debardeur', mouth: 'dents', ex: 'boucle' },
  { id: 'hipster', nom: 'Le Barista', skin: 'mate', hair: 'meche', hc: '#2a1a12', beard: 'longue', bc: '#2a1a12', glasses: 'vue', body: 'tablier', mouth: 'neutre' },
  { id: 'videur', nom: 'Le Videur', skin: 'fonce', hair: 'rase', hc: '#1a120c', beard: 'bouc', bc: '#1a120c', body: 'debardeur', mouth: 'neutre', glasses: 'soleil', ex: 'boucle' },
  { id: 'punk', nom: 'Le Punk', skin: 'clair', hair: 'crete', hc: '#3fae4a', body: 'gilet-cuir', mouth: 'dents', ex: 'boucle' },
  { id: 'chanteuse', nom: 'La Chanteuse', skin: 'fonce', hair: 'afro', hc: '#3a2418', body: 'tshirt', mouth: 'dents', ex: 'creoles' },
  { id: 'gege', nom: 'Tonton Gégé', skin: 'moyen', hair: 'chauve', hc: '#4a2e18', body: 'tshirt', mouth: 'dents', blush: true },
  { id: 'carre', nom: 'La Prof de Maths', skin: 'moyen', hair: 'carre', hc: '#b8742a', glasses: 'vue', body: 'cardigan', mouth: 'malin' },
  { id: 'pecheuse', nom: 'La Mareyeuse', skin: 'mate', hair: 'court', hc: '#4a2e18', hat: 'bonnet', body: 'hoodie', mouth: 'dents', blush: true },
  { id: 'lisa', nom: 'Lisa', skin: 'clair', hair: 'ondule', hc: '#e3c97f', liner: true, lips: '#7a2a3a', piercing: true, body: 'blouse', mouth: 'neutre' },
  { id: 'monsieur', nom: 'Monsieur Lunettes', skin: 'clair', hair: 'degarni', hc: '#c9a85c', glasses: 'vue', body: 'beige', mouth: 'malin' },
  { id: 'barbu', nom: 'Le Barbu', skin: 'clair', hair: 'fondu', hc: '#4a3324', beard: 'pointue', bc: '#4a3324', body: 'veste', mouth: 'neutre', mouthc: '#a9685a' },
  { id: 'pistolero', nom: 'Le Pistolero', skin: 'dore', hair: 'raie', hc: '#261b15', eyes: 'plisses', body: 'western', mouth: 'dents' },
  { id: 'laurie', nom: 'Laurie', skin: 'clair', hair: 'laurie', hc: '#3d2a22', liner: true, lips: '#c4807a', hat: 'lunettes', body: 'epaule', mouth: 'neutre', ex: 'pendant' },
];

function build(h, tenue, m, deco) {
  if (deco === 'noel') h = { ...h, hat: 'noel' };               // le bonnet de Noël remplace le couvre-chef habituel
  const skin = SKIN[h.skin];
  const g = grid(), d = mk(g);
  hairBack(d, h.hair, h.hc);
  body(d, h.body, tenue, skin);
  head(d, skin);
  hairFront(d, h.hat && h.hair !== 'long' && h.hair !== 'queue' && h.hair !== 'carre' && h.hair !== 'afro' && h.hair !== 'laurie' ? 'court' : h.hair, h.hc);
  face(d, { liner: h.liner, lips: h.lips, piercing: h.piercing, mouth: h.mouth, blush: h.blush, eyes: h.eyes, brows: h.hair === 'chauve' ? true : undefined, browc: h.hair === 'chauve' ? shade(h.hc, 0.75) : null }, skin, h.hc);
  if (h.hair === 'laurie') { const k = shade(h.hc, 0.8); d.rect(4, 8, 8, 11, h.hc); d.rect(5, 12, 6, 13, h.hc); d.px(4, 12, h.hc); d.px(9, 8, h.hc); d.px(9, 9, k); d.px(8, 11, k); d.px(5, 10, k); d.px(7, 9, k); }   // la mèche passe devant l'œil gauche
  if (h.beard) beard(d, h.beard, h.bc);
  if (h.mouthc) d.rect(9, 15, 12, 15, h.mouthc);                // bouche teintée (au lieu du trait noir)
  glasses(d, h.glasses);
  hat(d, h.hat, h.hatc || tenue);
  extras(d, h.ex);
  if (m) mood(d, m, skin, h.glasses === 'soleil', h.eyes);
  return outline(g);
}
function toSVG(g, size, bg) {
  let r = bg ? `<rect width="22" height="22" fill="${bg}"/>` : '';
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = g[y][x]; if (!c) continue; let w = 1; while (x + w < N && g[y][x + w] === c) w++;
    r += `<path fill="${c}" d="M${x} ${y}h${w + .02}v1.02h-${w + .02}z"/>`; x += w - 1;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 22 22" width="${size}" height="${size}" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
// code d'un avatar : « perso:n° de tenue », suivi de « +noel » pour le bonnet de Noël (donné par le club, pas choisi par le joueur)
const parse = (code) => { const m = /^([a-z]{2,12}):([0-5])(?:\+(noel))?$/.exec(String(code || '')); if (!m) return null; const h = HABITUES.find((x) => x.id === m[1]); return h ? { h, n: +m[2], deco: m[3] || '' } : null; };
const svg = (code, size, m) => { const p = parse(code); return p ? toSVG(build(p.h, TENUES[p.n][1], m, p.deco), size || 64) : ''; };
const api = { HABITUES, TENUES, parse, svg, of: (id, n, size) => toSVG(build(HABITUES.find((x) => x.id === id), TENUES[n][1]), size || 64) };
if (typeof window !== 'undefined') window.YamsAvatar = api;
if (typeof module !== 'undefined') module.exports = api;
})();
