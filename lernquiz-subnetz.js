/* =========================================================
   Nessie-Hub · Lernquiz · Subnetz-Trainer
   ---------------------------------------------------------
   Erzeugt endlos neue Rechenaufgaben rund um IPv4-Subnetze.
   Nur reine Funktionen ohne Seite dahinter – so lässt sich
   jede Aufgabe auch ohne Browser nachrechnen und testen.

   Eine Aufgabe ist ein schlichtes Objekt, das sich speichern
   lässt (für „Weiter, wo du aufgehört hast“):
     typ, stufe, thema, frage, art, loesung, optionen?,
     tipp, schritte[], bits?, stellen?
   art: 'ip' | 'zahl' | 'praefix' | 'bin' | 'wahl'
   In Tipp und Schritten steht **so** für Fettdruck.
   ========================================================= */
(function () {
  'use strict';

  /* ---------- IPv4 als Zahl (0 … 2^32 − 1) ---------- */
  function ipZuZahl(s) {
    const t = String(s).split('.');
    if (t.length !== 4) return null;
    let n = 0;
    for (let i = 0; i < 4; i++) {
      if (!/^\d{1,3}$/.test(t[i]) || Number(t[i]) > 255) return null;
      n = n * 256 + Number(t[i]);
    }
    return n;
  }
  function zahlZuIp(n) {
    return [Math.floor(n / 16777216) % 256, Math.floor(n / 65536) % 256, Math.floor(n / 256) % 256, n % 256].join('.');
  }
  function ip4(a, b, c, d) { return ((a * 256 + b) * 256 + c) * 256 + d; }
  function maske(p) { return p <= 0 ? 0 : (0xFFFFFFFF << (32 - p)) >>> 0; }
  function netzVon(ip, p) { return (ip & maske(p)) >>> 0; }
  function bcVon(ip, p) { return (netzVon(ip, p) | ~maske(p)) >>> 0; }
  function okt(ip, i) { return Math.floor(ip / Math.pow(256, 3 - i)) % 256; }
  function bin8(n) { return ('0000000' + n.toString(2)).slice(-8); }
  function hoch2(n) { return Math.pow(2, n); }
  function zahl(n) { return Number(n).toLocaleString('de-AT'); }

  /* ---------- Zufall ---------- */
  function ri(rnd, a, b) { return a + Math.floor(rnd() * (b - a + 1)); }
  function wahl(rnd, a) { return a[Math.floor(rnd() * a.length)]; }
  function mische(a, rnd) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; }
    return a;
  }
  // Adresse aus einem privaten Bereich; bei großen Netzen (unter /16) aus 10.0.0.0/8
  function basisIp(rnd, p) {
    const art = p < 16 ? 0 : ri(rnd, 0, 2);
    const c = ri(rnd, 0, 255), d = ri(rnd, 0, 255);
    if (art === 0) return ip4(10, ri(rnd, 0, 255), c, d);
    if (art === 1) return ip4(172, ri(rnd, 16, 31), c, d);
    return ip4(192, 168, c, d);
  }
  // Eine Host-Adresse, bei der sich das Rechnen lohnt: weder Netz- noch
  // Broadcastadresse und im entscheidenden Oktett meist nicht schon am Blockrand
  function hostIp(rnd, p) {
    const o = Math.floor(p / 8);
    for (let n = 0; ; n++) {
      const ip = basisIp(rnd, p), nz = netzVon(ip, p), bc = bcVon(ip, p);
      if (ip === nz || ip === bc) continue;
      if (n < 50 && p % 8 && o < 3 && (okt(ip, o) === okt(nz, o) || okt(ip, o) === okt(bc, o)) && rnd() < 0.8) continue;
      return ip;
    }
  }

  /* ---------- Bausteine für die Lösungswege ---------- */
  const ORD = ['1.', '2.', '3.', '4.'];
  const VOLL = ['kein volles Oktett', 'ein volles Oktett', 'zwei volle Oktette', 'drei volle Oktette', 'vier volle Oktette'];
  const MASKENWERTE = [128, 192, 224, 240, 248, 252, 254, 255];

  // Das Oktett, in dem die Grenze zwischen Netz- und Host-Teil liegt
  function block(p) {
    const o = Math.floor(p / 8), m = okt(maske(p), o);
    return { o: o, m: m, g: 256 - m };
  }
  function blockSchritte(ip, p) {
    const b = block(p), v = okt(ip, b.o), start = v - v % b.g;
    const reihe = [];
    for (let x = 0; x < 256 && reihe.length < 3; x += b.g) reihe.push(x);
    return [
      '/' + p + ' = Maske ' + zahlZuIp(maske(p)) + ' – entscheidend ist das ' + ORD[b.o] + ' Oktett (' + b.m + ')',
      'Blockgröße: 256 − ' + b.m + ' = **' + b.g + '**',
      'Blöcke beginnen bei ' + reihe.join(', ') + (3 * b.g < 256 ? ' …' : '') + ' → ' + v + ' liegt im Block ' + start + ' bis ' + (start + b.g - 1)
    ];
  }
  function summenText(n) {
    const t = [];
    [128, 64, 32, 16, 8, 4, 2, 1].forEach(function (w) { if (n & w) t.push(w); });
    return t;
  }
  function praefixLeicht(rnd) {
    return rnd() < 0.2 ? wahl(rnd, [8, 16, 24]) : wahl(rnd, [9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 20, 21, 22, 23, 25, 26, 27, 28, 29, 30]);
  }
  function praefixGross(rnd) { return rnd() < 0.7 ? ri(rnd, 17, 23) : ri(rnd, 9, 15); }
  function bereichPrivat(ip) {
    const a = okt(ip, 0), b = okt(ip, 1);
    if (a === 10) return '10.0.0.0/8';
    if (a === 172 && b >= 16 && b <= 31) return '172.16.0.0/12';
    if (a === 192 && b === 168) return '192.168.0.0/16';
    return '';
  }

  /* ---------- Aufgaben ---------- */
  const TYPEN = {
    bin: 'Dezimal → binär',
    dez: 'Binär → dezimal',
    maske: 'Maske zum Präfix',
    praefix: 'Präfix zur Maske',
    hosts: 'Anzahl Hosts',
    oktett: 'Netzadresse bei /8, /16, /24',
    privat: 'Private Adressen',
    netz: 'Netzadresse',
    bc: 'Broadcastadresse',
    erster: 'Erster Host',
    letzter: 'Letzter Host',
    gleich: 'Selbes Subnetz?',
    anzahl: 'Subnetze und Hosts',
    bedarf: 'Präfix für n Hosts',
    teilen: 'Das n-te Subnetz',
    adresstyp: 'Netz, Host oder Broadcast?',
    wildcard: 'Wildcard-Maske',
    zusammen: 'Sammelroute'
  };
  const STUFEN = {
    1: ['bin', 'dez', 'maske', 'praefix', 'hosts', 'oktett', 'privat'],
    2: ['netz', 'bc', 'erster', 'letzter', 'gleich', 'anzahl', 'bedarf'],
    3: ['netz', 'bc', 'letzter', 'hosts', 'gleich', 'teilen', 'adresstyp', 'wildcard', 'zusammen', 'bedarf']
  };

  const GEN = {};

  GEN.bin = function (rnd) {
    const n = rnd() < 0.3 ? wahl(rnd, MASKENWERTE) : ri(rnd, 1, 254);
    const t = summenText(n);
    return {
      art: 'bin', loesung: bin8(n), stellen: n,
      frage: 'Schreib ' + n + ' als 8-stellige Binärzahl.',
      tipp: 'Stellenwerte von links: 128, 64, 32, 16, 8, 4, 2, 1. Passt ein Wert noch hinein, gibt es eine 1 und er wird abgezogen.',
      schritte: [
        t.length > 1 ? n + ' = ' + t.join(' + ') : n + ' ist genau ein Stellenwert',
        'Eine 1 bei ' + (t.length > 1 ? 'diesen Stellenwerten' : 'diesem Stellenwert') + ', sonst 0: **' + bin8(n) + '**'
      ]
    };
  };

  GEN.dez = function (rnd) {
    const n = rnd() < 0.3 ? wahl(rnd, MASKENWERTE) : ri(rnd, 1, 254);
    const t = summenText(n);
    return {
      art: 'zahl', loesung: String(n), stellen: n,
      frage: 'Welche Dezimalzahl ist die Binärzahl ' + bin8(n) + '?',
      tipp: 'Zähl die Stellenwerte 128, 64, 32, 16, 8, 4, 2, 1 dort zusammen, wo eine 1 steht.',
      schritte: t.length > 1
        ? ['Einsen stehen bei ' + t.join(', '), t.join(' + ') + ' = **' + n + '**']
        : ['Die einzige 1 steht beim Stellenwert ' + n, 'Also: **' + n + '**']
    };
  };

  GEN.maske = function (rnd) {
    const p = praefixLeicht(rnd), m = maske(p), voll = Math.floor(p / 8), rest = p % 8;
    const s = [p + ' = ' + voll + ' × 8' + (rest ? ' + ' + rest : '') + ' → ' + VOLL[voll] + ' mit 255'];
    if (rest) s.push('Im ' + ORD[voll] + ' Oktett ' + (rest === 1 ? 'eine Eins' : rest + ' Einsen') + ': ' + bin8(okt(m, voll)) + ' = ' + okt(m, voll));
    s.push('Der Rest sind Nullen: **' + zahlZuIp(m) + '**');
    return {
      art: 'ip', loesung: zahlZuIp(m),
      frage: 'Wie lautet die Subnetzmaske zu /' + p + '?',
      tipp: '/' + p + ' heißt: ' + p + ' Einsen von links, danach Nullen. Acht Einsen ergeben 255.',
      schritte: s,
      bits: rest ? { o: voll, nb: rest, zeilen: [['Maske', m]] } : null
    };
  };

  GEN.praefix = function (rnd) {
    const p = praefixLeicht(rnd), m = maske(p), voll = Math.floor(p / 8), rest = p % 8;
    const s = ['Jede 255 steht für 8 Einsen: ' + voll + ' × 8 = ' + voll * 8];
    if (rest) s.push(okt(m, voll) + ' = ' + bin8(okt(m, voll)) + ' → ' + (rest === 1 ? 'eine Eins' : rest + ' Einsen') + ' mehr');
    s.push('Zusammen: **/' + p + '**');
    return {
      art: 'praefix', loesung: String(p),
      frage: 'Welches Präfix gehört zur Subnetzmaske ' + zahlZuIp(m) + '?',
      tipp: 'Zähl die Einsen: 255 = 8, 254 = 7, 252 = 6, 248 = 5, 240 = 4, 224 = 3, 192 = 2, 128 = 1.',
      schritte: s,
      bits: rest ? { o: voll, nb: rest, zeilen: [['Maske', m]] } : null
    };
  };

  GEN.hosts = function (rnd, st) {
    const p = st === 3 ? ri(rnd, 12, 23) : ri(rnd, 24, 30), h = 32 - p, n = hoch2(h) - 2;
    return {
      art: 'zahl', loesung: String(n),
      frage: 'Wie viele nutzbare Host-Adressen hat ein Netz mit /' + p + '?',
      tipp: 'Host-Bits = 32 − ' + p + '. Dann 2 hoch Host-Bits rechnen und Netz- und Broadcastadresse abziehen.',
      schritte: [
        'Host-Bits: 32 − ' + p + ' = ' + h,
        '2^' + h + ' = ' + zahl(hoch2(h)) + ' Adressen',
        'Minus Netz- und Broadcastadresse: **' + zahl(n) + '**'
      ]
    };
  };

  GEN.oktett = function (rnd) {
    const p = wahl(rnd, [8, 16, 24]), n = p / 8;
    let ip;
    do {
      let a; do { a = ri(rnd, 1, 223); } while (a === 127);
      ip = rnd() < 0.5 ? basisIp(rnd, 24) : ip4(a, ri(rnd, 0, 255), ri(rnd, 0, 255), ri(rnd, 0, 255));
    } while (ip === netzVon(ip, p) || ip === bcVon(ip, p));
    const nz = netzVon(ip, p);
    return {
      art: 'ip', loesung: zahlZuIp(nz),
      frage: 'Wie lautet die Netzadresse von ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: '/' + p + ' entspricht der Maske ' + zahlZuIp(maske(p)) + '. Wo 255 steht, bleibt die Zahl – der Rest wird 0.',
      schritte: [
        '/' + p + ' = Maske ' + zahlZuIp(maske(p)) + ' → ' + (n === 1 ? 'das erste Oktett gehört' : 'die ersten ' + n + ' Oktette gehören') + ' zum Netz',
        'Der Rest wird 0: **' + zahlZuIp(nz) + '**'
      ]
    };
  };

  GEN.privat = function (rnd) {
    const r = function () { return ri(rnd, 0, 255); };
    let ip;
    if (rnd() < 0.5) {
      const art = ri(rnd, 0, 2);
      ip = art === 0 ? ip4(10, r(), r(), r()) : art === 1 ? ip4(172, ri(rnd, 16, 31), r(), r()) : ip4(192, 168, r(), r());
    } else {
      const art = ri(rnd, 0, 3);
      if (art === 0) ip = ip4(172, rnd() < 0.5 ? ri(rnd, 1, 15) : ri(rnd, 32, 63), r(), r());   // knapp daneben
      else if (art === 1) ip = ip4(192, wahl(rnd, [167, 169, 172, 186]), r(), r());
      else if (art === 2) ip = ip4(wahl(rnd, [9, 11, 12]), r(), r(), r());
      else ip = ip4(wahl(rnd, [8, 62, 80, 85, 193, 212]), r(), r(), r());
    }
    const b = bereichPrivat(ip);
    return {
      art: 'wahl', optionen: ['Ja', 'Nein'], loesung: b ? 'Ja' : 'Nein',
      frage: 'Ist ' + zahlZuIp(ip) + ' eine private IPv4-Adresse (RFC 1918)?',
      tipp: 'Privat sind nur drei Bereiche: 10.0.0.0/8, 172.16.0.0/12 (also 172.16 bis 172.31) und 192.168.0.0/16.',
      schritte: [
        'Privat nach RFC 1918: 10.0.0.0/8, 172.16.0.0/12 (172.16.x.x bis 172.31.x.x) und 192.168.0.0/16',
        b ? zahlZuIp(ip) + ' liegt in ' + b + ' → **Ja**' : zahlZuIp(ip) + ' liegt in keinem dieser Bereiche → **Nein**'
      ]
    };
  };

  GEN.netz = function (rnd, st) {
    const p = st === 3 ? praefixGross(rnd) : ri(rnd, 25, 30);
    const ip = hostIp(rnd, p), nz = netzVon(ip, p), b = block(p);
    return {
      art: 'ip', loesung: zahlZuIp(nz),
      frage: 'Wie lautet die Netzadresse von ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: 'Im ' + ORD[b.o] + ' Oktett steht die Maske auf ' + b.m + ', die Blockgröße ist also 256 − ' + b.m + ' = ' + b.g + '. Die Netzadresse ist der Anfang des Blocks.',
      schritte: blockSchritte(ip, p).concat(['Netzadresse = Blockanfang' + (b.o < 3 ? ', rechts davon alles 0' : '') + ': **' + zahlZuIp(nz) + '**']),
      bits: { o: b.o, nb: p % 8, zeilen: [['IP', ip], ['Maske', maske(p)], ['Netz', nz]] }
    };
  };

  GEN.bc = function (rnd, st) {
    const p = st === 3 ? praefixGross(rnd) : ri(rnd, 25, 30);
    const ip = hostIp(rnd, p), bc = bcVon(ip, p), b = block(p);
    return {
      art: 'ip', loesung: zahlZuIp(bc),
      frage: 'Wie lautet die Broadcastadresse von ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: 'Im ' + ORD[b.o] + ' Oktett steht die Maske auf ' + b.m + ', die Blockgröße ist also 256 − ' + b.m + ' = ' + b.g + '. Der Broadcast ist das Ende des Blocks.',
      schritte: blockSchritte(ip, p).concat(['Broadcast = Blockende' + (b.o < 3 ? ', rechts davon alles 255' : '') + ': **' + zahlZuIp(bc) + '**']),
      bits: { o: b.o, nb: p % 8, zeilen: [['IP', ip], ['Maske', maske(p)], ['Broadcast', bc]] }
    };
  };

  GEN.erster = function (rnd, st) {
    const p = st === 3 ? praefixGross(rnd) : ri(rnd, 25, 30);
    const ip = hostIp(rnd, p), nz = netzVon(ip, p), b = block(p);
    return {
      art: 'ip', loesung: zahlZuIp(nz + 1),
      frage: 'Wie lautet die erste nutzbare Host-Adresse im Netz von ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: 'Erst die Netzadresse bestimmen (Blockgröße ' + b.g + ' im ' + ORD[b.o] + ' Oktett), dann 1 dazuzählen.',
      schritte: blockSchritte(ip, p).concat(['Netzadresse: ' + zahlZuIp(nz), 'Erster Host = Netzadresse + 1: **' + zahlZuIp(nz + 1) + '**']),
      bits: { o: b.o, nb: p % 8, zeilen: [['IP', ip], ['Maske', maske(p)], ['Netz', nz]] }
    };
  };

  GEN.letzter = function (rnd, st) {
    const p = st === 3 ? praefixGross(rnd) : ri(rnd, 25, 30);
    const ip = hostIp(rnd, p), bc = bcVon(ip, p), b = block(p);
    return {
      art: 'ip', loesung: zahlZuIp(bc - 1),
      frage: 'Wie lautet die letzte nutzbare Host-Adresse im Netz von ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: 'Erst die Broadcastadresse bestimmen (Blockgröße ' + b.g + ' im ' + ORD[b.o] + ' Oktett), dann 1 abziehen.',
      schritte: blockSchritte(ip, p).concat(['Broadcast: ' + zahlZuIp(bc), 'Letzter Host = Broadcast − 1: **' + zahlZuIp(bc - 1) + '**']),
      bits: { o: b.o, nb: p % 8, zeilen: [['IP', ip], ['Maske', maske(p)], ['Broadcast', bc]] }
    };
  };

  GEN.gleich = function (rnd, st) {
    const p = st === 3 ? ri(rnd, 17, 23) : ri(rnd, 25, 29);
    const g = hoch2(32 - p), umfeld = st === 3 ? 65536 : 256, b = block(p);
    const a = hostIp(rnd, p), na = netzVon(a, p);
    let nb = na;
    if (rnd() < 0.5) {
      // Nachbarblock im selben /16 bzw. /24 – sieht ähnlich aus, ist aber ein anderes Netz
      const basis = a - a % umfeld;
      nb = wahl(rnd, [na - g, na + g].filter(function (x) { return x >= basis && x + g <= basis + umfeld; }));
    }
    let bb;
    for (let n = 0; ; n++) {
      bb = nb + 1 + Math.floor(rnd() * (g - 2));
      if (bb === a) continue;
      // bei großen Blöcken soll sich auch das 3. Oktett unterscheiden – sonst ist es zu leicht
      if (st === 3 && n < 30 && okt(bb, 2) === okt(a, 2)) continue;
      break;
    }
    const gleich = netzVon(bb, p) === na;
    return {
      art: 'wahl', optionen: ['Ja', 'Nein'], loesung: gleich ? 'Ja' : 'Nein',
      frage: 'Liegen ' + zahlZuIp(a) + ' und ' + zahlZuIp(bb) + ' im selben Subnetz, wenn beide /' + p + ' haben?',
      tipp: 'Bestimm für beide Adressen die Netzadresse (Blockgröße ' + b.g + ' im ' + ORD[b.o] + ' Oktett) und vergleiche sie.',
      schritte: [
        '/' + p + ' → Blockgröße im ' + ORD[b.o] + ' Oktett: 256 − ' + b.m + ' = **' + b.g + '**',
        zahlZuIp(a) + ' → Netz ' + zahlZuIp(na),
        zahlZuIp(bb) + ' → Netz ' + zahlZuIp(netzVon(bb, p)),
        gleich ? 'Gleiche Netzadresse → **Ja**' : 'Verschiedene Netzadressen → **Nein**'
      ],
      bits: { o: b.o, nb: p % 8, zeilen: [['A', a], ['B', bb], ['Maske', maske(p)]] }
    };
  };

  GEN.anzahl = function (rnd) {
    const p0 = ri(rnd, 16, 24), d = ri(rnd, 1, Math.min(6, 30 - p0)), p1 = p0 + d;
    const netzText = zahlZuIp(netzVon(basisIp(rnd, p0), p0)) + '/' + p0;
    if (rnd() < 0.5) {
      return {
        art: 'zahl', loesung: String(hoch2(d)),
        frage: 'Das Netz ' + netzText + ' wird in /' + p1 + '-Subnetze aufgeteilt. Wie viele Subnetze entstehen?',
        tipp: 'Geliehene Bits = neues Präfix − altes Präfix. Jedes geliehene Bit verdoppelt die Anzahl.',
        schritte: ['Geliehene Bits: ' + p1 + ' − ' + p0 + ' = ' + d, '2^' + d + ' = **' + hoch2(d) + '** Subnetze']
      };
    }
    const h = 32 - p1;
    return {
      art: 'zahl', loesung: String(hoch2(h) - 2),
      frage: 'Das Netz ' + netzText + ' wird in /' + p1 + '-Subnetze aufgeteilt. Wie viele nutzbare Hosts hat jedes Subnetz?',
      tipp: 'Für die Hosts zählt nur das neue Präfix: Host-Bits = 32 − ' + p1 + '.',
      schritte: ['Host-Bits im Subnetz: 32 − ' + p1 + ' = ' + h, '2^' + h + ' − 2 = **' + zahl(hoch2(h) - 2) + '**']
    };
  };

  GEN.bedarf = function (rnd, st) {
    const h = st === 3 ? ri(rnd, 9, 12) : ri(rnd, 3, 8);
    const vorher = hoch2(h - 1) - 2, platz = hoch2(h) - 2;
    // gern genau knapp über der Grenze – da passiert der typische Fehler
    const n = rnd() < 0.35 ? vorher + 1 : ri(rnd, vorher + 1, platz);
    return {
      art: 'praefix', loesung: String(32 - h),
      frage: 'Ein Subnetz soll ' + zahl(n) + ' Hosts aufnehmen. Welches Präfix passt am knappsten?',
      tipp: 'Gesucht ist die kleinste Zahl h mit 2^h − 2 ≥ ' + zahl(n) + '. Das Präfix ist dann 32 − h.',
      schritte: [
        '2^' + (h - 1) + ' − 2 = ' + zahl(vorher) + ' – zu wenig',
        '2^' + h + ' − 2 = ' + zahl(platz) + ' – reicht → ' + h + ' Host-Bits',
        'Präfix: 32 − ' + h + ' = **/' + (32 - h) + '**'
      ]
    };
  };

  GEN.teilen = function (rnd) {
    const p0 = ri(rnd, 16, 24), d = ri(rnd, 2, Math.min(8, 30 - p0)), p1 = p0 + d;
    const groesse = hoch2(32 - p1);
    const o = groesse >= 65536 ? 1 : groesse >= 256 ? 2 : 3;   // in diesem Oktett wird gezählt
    const schritt = groesse / Math.pow(256, 3 - o);
    const k = ri(rnd, 2, Math.min(hoch2(d), 12, Math.floor(255 / schritt) + 1));
    const basis = netzVon(basisIp(rnd, p0), p0), ziel = basis + (k - 1) * groesse;
    return {
      art: 'ip', loesung: zahlZuIp(ziel),
      frage: 'Das Netz ' + zahlZuIp(basis) + '/' + p0 + ' wird in /' + p1 + '-Subnetze geteilt. Wie lautet die Netzadresse des ' + k + '. Subnetzes?',
      tipp: 'Ein /' + p1 + '-Subnetz ist ' + zahl(groesse) + ' Adressen groß – im ' + ORD[o] + ' Oktett also Schritte von ' + schritt + '.',
      schritte: [
        'Größe eines /' + p1 + '-Subnetzes: 2^' + (32 - p1) + ' = ' + zahl(groesse) + ' Adressen → Schritte von **' + schritt + '** im ' + ORD[o] + ' Oktett',
        'Das 1. Subnetz beginnt bei ' + zahlZuIp(basis),
        'Das ' + k + '. liegt ' + (k - 1) + ' × ' + schritt + ' = ' + (k - 1) * schritt + ' weiter: **' + zahlZuIp(ziel) + '**'
      ]
    };
  };

  GEN.adresstyp = function (rnd) {
    const p = ri(rnd, 17, 23), g = hoch2(32 - p), b = block(p);
    const nz = netzVon(basisIp(rnd, p), p), bc = nz + g - 1, reihen = g / 256;
    const fall = ri(rnd, 0, 3);
    // Fall 2 und 3 sind die Fallen: Hosts, die auf .0 oder .255 enden
    const ip = fall === 0 ? nz : fall === 1 ? bc : fall === 2 ? nz + 256 * ri(rnd, 1, reihen - 1) : nz + 256 * ri(rnd, 0, reihen - 2) + 255;
    const typ = ip === nz ? 'Netzadresse' : ip === bc ? 'Broadcastadresse' : 'Host-Adresse';
    return {
      art: 'wahl', optionen: ['Netzadresse', 'Host-Adresse', 'Broadcastadresse'], loesung: typ,
      frage: 'Was ist ' + zahlZuIp(ip) + '/' + p + '?',
      tipp: 'Blockgröße im 3. Oktett: 256 − ' + b.m + ' = ' + b.g + '. Nur Anfang und Ende des Blocks sind Netz- bzw. Broadcastadresse.',
      schritte: [
        'Blockgröße im 3. Oktett: 256 − ' + b.m + ' = **' + b.g + '**',
        'Das Netz reicht von ' + zahlZuIp(nz) + ' bis ' + zahlZuIp(bc),
        typ === 'Netzadresse' ? 'Das ist der Anfang → **Netzadresse**'
          : typ === 'Broadcastadresse' ? 'Das ist das Ende → **Broadcastadresse**'
          : 'Das liegt mitten im Netz → **Host-Adresse**, auch wenn sie auf .' + okt(ip, 3) + ' endet'
      ],
      bits: { o: 2, nb: p % 8, zeilen: [['IP', ip], ['Netz', nz], ['Broadcast', bc]] }
    };
  };

  GEN.wildcard = function (rnd) {
    const p = ri(rnd, 16, 30), m = maske(p), w = (~m) >>> 0;
    return {
      art: 'ip', loesung: zahlZuIp(w),
      frage: 'Wie lautet die Wildcard-Maske zu /' + p + ', etwa für eine ACL oder für OSPF?',
      tipp: 'Wildcard = 255.255.255.255 minus Subnetzmaske, Oktett für Oktett.',
      schritte: [
        'Subnetzmaske zu /' + p + ': ' + zahlZuIp(m),
        '255.255.255.255 − ' + zahlZuIp(m) + ' = **' + zahlZuIp(w) + '**',
        'In der Wildcard heißt 0 „muss passen“ und 1 „egal“ – genau umgekehrt wie bei der Maske'
      ],
      bits: p % 8 ? { o: Math.floor(p / 8), nb: p % 8, zeilen: [['Maske', m], ['Wildcard', w]] } : null
    };
  };

  GEN.zusammen = function (rnd) {
    const d = ri(rnd, 1, 4), n = hoch2(d);
    const start = n * ri(rnd, 0, 256 / n - 1);
    const a = netzVon(basisIp(rnd, 16), 16) + start * 256, z = a + (n - 1) * 256;
    return {
      art: 'praefix', loesung: String(24 - d),
      frage: 'Die Netze ' + zahlZuIp(a) + '/24 ' + (n === 2 ? 'und ' : 'bis ') + zahlZuIp(z) + '/24 sollen als eine Route zusammengefasst werden. Welches Präfix hat die Sammelroute?',
      tipp: 'Zähl die /24-Netze: 2, 4, 8 oder 16 Netze sparen 1, 2, 3 oder 4 Bits gegenüber /24.',
      schritte: [
        'Im 3. Oktett ' + start + ' bis ' + (start + n - 1) + ': ' + n + ' Netze = 2^' + d,
        d + (d === 1 ? ' Bit' : ' Bits') + ' weniger als /24 → **/' + (24 - d) + '**',
        'Sammelroute: ' + zahlZuIp(a) + '/' + (24 - d) + ' – das klappt, weil ' + start + ' durch ' + n + ' teilbar ist'
      ]
    };
  };

  function aufgabe(typ, stufe, rnd) {
    const a = GEN[typ](rnd || Math.random, stufe);
    a.typ = typ;
    a.stufe = stufe;
    a.thema = TYPEN[typ];
    return a;
  }

  // Eine Runde: jede Aufgabenart kommt dran, bevor sich eine wiederholt.
  // Stufe 0 = gemischt, von leicht nach schwer.
  function runde(stufe, anzahl, rnd) {
    rnd = rnd || Math.random;
    const toepfe = {}, zuletzt = {};
    function nimm(s) {
      let t = toepfe[s];
      if (!t || !t.length) {
        t = toepfe[s] = mische(STUFEN[s].slice(), rnd);
        if (t.length > 1 && t[t.length - 1] === zuletzt[s]) { const x = t[0]; t[0] = t[t.length - 1]; t[t.length - 1] = x; }
      }
      return (zuletzt[s] = t.pop());
    }
    const stufen = [];
    for (let i = 0; i < anzahl; i++) stufen.push(stufe || 1 + i % 3);
    stufen.sort();
    return stufen.map(function (s) { return aufgabe(nimm(s), s, rnd); });
  }

  /* ---------- Eingabe prüfen ---------- */
  // gueltig: false → nur ein Formathinweis, die Antwort zählt noch nicht
  function pruefe(a, eingabe) {
    const t = String(eingabe == null ? '' : eingabe).trim();
    if (!t) return { gueltig: false, hinweis: 'Bitte zuerst eine Antwort eintippen.' };
    if (a.art === 'wahl') return { gueltig: a.optionen.indexOf(t) >= 0, ok: t === a.loesung, wert: t, hinweis: 'Bitte eine der Antworten wählen.' };
    if (a.art === 'ip') {
      // ein angehängtes Präfix wie „/27“ stört nicht
      const n = ipZuZahl(t.replace(/,/g, '.').replace(/\s+/g, '').replace(/\/\d{1,2}$/, ''));
      if (n == null) return { gueltig: false, hinweis: 'Bitte als IP-Adresse eingeben: vier Zahlen von 0 bis 255 mit Punkten dazwischen.' };
      return { gueltig: true, ok: n === ipZuZahl(a.loesung), wert: zahlZuIp(n) };
    }
    if (a.art === 'praefix') {
      const s = t.replace(/\s+/g, '').replace(/^\//, '');
      if (!/^\d{1,2}$/.test(s) || Number(s) > 32) return { gueltig: false, hinweis: 'Bitte das Präfix als Zahl von 0 bis 32 eingeben, also etwa 24 oder /24.' };
      return { gueltig: true, ok: Number(s) === Number(a.loesung), wert: '/' + Number(s) };
    }
    if (a.art === 'bin') {
      const s = t.replace(/[\s.]+/g, '');
      if (!/^[01]{1,8}$/.test(s)) return { gueltig: false, hinweis: 'Bitte nur 0 und 1 eintippen, höchstens 8 Stellen.' };
      return { gueltig: true, ok: parseInt(s, 2) === parseInt(a.loesung, 2), wert: bin8(parseInt(s, 2)) };
    }
    // ganze Zahl, gern mit Tausendertrennung wie 2.046 oder 2 046
    const s = t.replace(/\s+/g, ' ');
    if (!/^\d{1,10}$/.test(s) && !/^\d{1,3}([.,'’ ]\d{3}){1,3}$/.test(s)) return { gueltig: false, hinweis: 'Bitte eine ganze Zahl eingeben.' };
    const v = Number(s.replace(/\D/g, ''));
    return { gueltig: true, ok: v === Number(a.loesung), wert: zahl(v) };
  }
  // Die Lösung so, wie sie angezeigt wird
  function anzeige(a) {
    if (a.art === 'praefix') return '/' + a.loesung;
    if (a.art === 'zahl') return zahl(Number(a.loesung));
    return a.loesung;
  }

  const api = {
    TYPEN: TYPEN, STUFEN: STUFEN,
    aufgabe: aufgabe, runde: runde, pruefe: pruefe, anzeige: anzeige,
    ipZuZahl: ipZuZahl, zahlZuIp: zahlZuIp, maske: maske, netz: netzVon, broadcast: bcVon, okt: okt, bin8: bin8
  };
  if (typeof window !== 'undefined') window.LQ_SUBNETZ = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})();
