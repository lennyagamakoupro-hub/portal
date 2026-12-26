// Pyli Visite : la détection des vitesses, portée À L'IDENTIQUE de ~/Bonvallet/mode-visite/vitesses/src/main.rs
// (même grille, même recherche, même lissage, mêmes seuils). Sert de Worker (mouvement d'une paire d'images),
// de script de la page (decider, morceaux) et de module Node pour l'essai d'identité.
'use strict';
var W = 216, H = 384, FPS = 15, ECART = 2, RAYON = 12, BX = 4, BY = 6;   // RAYON : recherche ±12 px (comme le Rust)
var LISSAGE = 8, PAN_MAX = 1.0, TOURNE = 4, AVANCE_MIN = 2.5, MORCEAU_MIN = 22, RAPIDE = 2;

function bloc(a, b, x0, y0, bw, bh, R) {
  var best = Infinity, bx = 0, by = 0;
  for (var dy = -R; dy <= R; dy++) {
    for (var dx = -R; dx <= R; dx++) {
      var s = 0;
      for (var y = y0; y < y0 + bh; y += 2) {
        var la = y * W, lb = (y + dy) * W + dx;
        for (var x = x0; x < x0 + bw; x += 2) { var d = a[la + x] - b[lb + x]; s += d < 0 ? -d : d; }
        if (s >= best) break;
      }
      if (s < best) { best = s; bx = dx; by = dy; }
    }
  }
  return [bx, by];
}

// [translation x, translation y, agrandissement en pixels au bord]
function mouvement(a, b, r) {
  var R = r || RAYON, m = RAYON + 1, bw = Math.floor((W - 2 * m) / BX), bh = Math.floor((H - 2 * m) / BY), cx = W / 2, cy = H / 2, p = [];
  for (var j = 0; j < BY; j++) for (var i = 0; i < BX; i++) {
    var x0 = m + i * bw, y0 = m + j * bh, d = bloc(a, b, x0, y0, bw, bh, R);
    p.push([x0 + bw / 2 - cx, y0 + bh / 2 - cy, d[0], d[1]]);
  }
  var n = p.length, tx = 0, ty = 0, num = 0, den = 0, k;
  for (k = 0; k < n; k++) tx += p[k][2]; tx /= n;
  for (k = 0; k < n; k++) ty += p[k][3]; ty /= n;
  for (k = 0; k < n; k++) num += p[k][0] * (p[k][2] - tx) + p[k][1] * (p[k][3] - ty);
  for (k = 0; k < n; k++) den += p[k][0] * p[k][0] + p[k][1] * p[k][1];
  return [tx, ty, num / den * cy];
}

// vrai = accéléré. 03/12 (l'utilisateur : « touche pas à la vidéo quand elle tourne, seulement quand je marche t accélère ») :
// on accélère SEULEMENT quand on avance sans tourner. Immobile ou en train de tourner : vitesse normale. Le Rust de l ordi garde l ancienne règle.
// ponytail: TOURNE (pixels sur 216, réglé sur IMG_9356 : balancement de la marche 1 à 3, vrai panoramique 6 à 11) à reprendre sur d autres vidéos
function decider(res) {
  var n = res.length;
  function moy(f, i) { var a = Math.max(0, i - LISSAGE), b = Math.min(i + LISSAGE + 1, n), s = 0; for (var k = a; k < b; k++) s += f(res[k]); return s / (b - a); }
  var v = [], i, j;
  for (i = 0; i < n; i++) v.push(moy(function (r) { return Math.abs(r[0]); }, i) < TOURNE && moy(function (r) { return r[2]; }, i) > AVANCE_MIN);
  i = 0;
  while (i < n) {
    j = i; while (j < n && v[j] === v[i]) j++;
    if (j - i < MORCEAU_MIN && i > 0) { var p = v[i - 1]; for (var k = i; k < j; k++) v[k] = p; }
    i = j;
  }
  return v;
}

// [[début, fin, vitesse]] en secondes de la vidéo d'origine ; nbImages = images extraites à 15 i/s
function morceaux(v, nbImages) {
  var duree = nbImages / FPS;
  function t(i) { return Math.round((i + ECART / 2) / FPS * 100) / 100; }
  function vit(b) { return b ? RAPIDE : 1; }
  var m = [], debut = 0;
  for (var i = 1; i < v.length; i++) if (v[i] !== v[i - 1]) { m.push([debut, t(i), vit(v[i - 1])]); debut = t(i); }
  m.push([debut, Math.round(duree * 100) / 100, vit(v.length ? v[v.length - 1] : false)]);
  return m.filter(function (x) { return x[1] - x[0] > 0.01; });
}

if (typeof module !== 'undefined') module.exports = { W: W, H: H, FPS: FPS, ECART: ECART, mouvement: mouvement, decider: decider, morceaux: morceaux };
else if (typeof window === 'undefined' && typeof self !== 'undefined') {
  // Worker : reçoit {i, a, b} (deux images grises W×H), rend {i, r}
  // 03/12 : en plus, le mouvement entre images VOISINES (m → b), pour la stabilisation : la paire à 2 images saturait pendant les panoramiques.
  // Recherche ±8 px (le déplacement est deux fois plus petit), pour ne pas doubler le temps d'analyse.
  self.onmessage = function (e) { var b = new Uint8Array(e.data.b); self.postMessage({ i: e.data.i, r: mouvement(new Uint8Array(e.data.a), b), v: e.data.m ? mouvement(new Uint8Array(e.data.m), b, 8) : null }); };
}
