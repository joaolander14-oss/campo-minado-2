/* Campo Minado 2 — modo online (PeerJS, anfitrião coordena a sala)
   Todos jogam o MESMO campo (mesma semente) e o menor tempo vence. Times de 1 a 4 (solo, dupla, trio, quarteto):
   o tempo do time é a MÉDIA dos tempos de todos os membros. Rating tipo Elo ajustado por tempo, adversário, itens, minas e hazards. */
(function () {
  'use strict';
  const VER = 1, PREFIX = 'campomin2-', CAP = 600000, MAXP = 8;
  const ICE = { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }, { urls: 'stun:global.stun.twilio.com:3478' }, { urls: 'stun:stun.cloudflare.com:3478' }] };
  const $ = s => document.querySelector(s);
  const PAR = { facil: 90, medio: 300, dificil: 700, hardcore: 600 };   // tempo de referência (s)
  const DM = { facil: .8, medio: 1, dificil: 1.25, hardcore: 1.6 };      // peso da dificuldade no rating
  const SIZES = ['Solo', 'Dupla', 'Trio', 'Quarteto'];
  const TEAMC = ['#d33', '#27c', '#2a2', '#c80', '#a3a', '#099', '#777', '#a52'];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  const MP = window.MP = { role: null, code: null, myId: null, players: [], diff: 'medio', size: 1, playing: false, live: {}, cur: null, lastResult: null };
  let peer = null, toHost = null, idc = 0, liveT = 0, progT = 0, dlT = 0, deadlineSet = false, appliedMid = -1, matchId = 0;

  /* ---------- perfil / rating ---------- */
  let prof = { name: 'Jogador' + Math.floor(Math.random() * 900 + 100), r: 1000, games: 0, wins: 0 };
  try { Object.assign(prof, JSON.parse(localStorage.getItem('cm2_profile') || '{}')); } catch (e) { }
  const saveProf = () => { try { localStorage.setItem('cm2_profile', JSON.stringify(prof)); } catch (e) { } };
  MP.profile = () => prof;
  const TIERS = [[900, 'Ferro'], [1100, 'Bronze'], [1300, 'Prata'], [1500, 'Ouro'], [1700, 'Platina'], [1e9, 'Diamante']];
  const tier = r => TIERS.find(t => r < t[0])[1];
  MP.tier = tier;
  function renderProfile() {
    $('#bOnline').innerHTML = `🌐 Online <small>${prof.r} · ${tier(prof.r)}</small>`;
    $('#lbRating').textContent = `Rating ${prof.r} (${tier(prof.r)}) · ${prof.games} partidas · ${prof.wins} vitórias`;
  }

  /* ---------- rede ---------- */
  const sendTo = (c, m) => { try { if (c && c.open) c.send(m); } catch (e) { } };
  const broadcast = m => MP.players.forEach(p => { if (p.conn) sendTo(p.conn, m); });
  const code5 = () => { const a = 'ABCDEFGHJKMNPQRSTUVWXYZ'; let s = ''; for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)]; return s; };
  function loadPeer() {
    return new Promise((res, rej) => {
      if (window.Peer) return res();
      const s = document.createElement('script');
      s.src = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
      s.onload = () => res(); s.onerror = () => rej(new Error('Sem internet: não foi possível carregar a biblioteca de rede.'));
      document.head.appendChild(s);
    });
  }
  function setMsg(t, bad) { const m = $('#lbMsg'); m.textContent = t || ''; m.className = bad ? 'bad' : ''; }
  MP.leave = function () {
    clearInterval(liveT); clearInterval(progT); clearTimeout(dlT);
    try { MP.players.forEach(p => p.conn && p.conn.close()); } catch (e) { }
    try { if (toHost) toHost.close(); } catch (e) { }
    try { if (peer) peer.destroy(); } catch (e) { }
    peer = null; toHost = null; MP.role = null; MP.code = null; MP.players = []; MP.playing = false; MP.myId = null;
    renderLobby(); renderRace();
  };
  const publicPlayers = () => MP.players.map(p => ({ id: p.id, name: p.name, rating: p.rating, host: !!p.host }));
  function lobbyChanged() { broadcast({ t: 'lobby', players: publicPlayers(), diff: MP.diff, size: MP.size }); renderLobby(); }

  /* ----- anfitrião ----- */
  function hostSetup(code) {
    MP.role = 'host'; MP.code = code; MP.myId = 'p0'; idc = 0;
    MP.players = [{ id: 'p0', name: prof.name, rating: prof.r, host: true, conn: null }];
    lobbyChanged();
  }
  MP.host = function () {
    MP.leave(); setMsg('Criando a sala…');
    return loadPeer().then(() => new Promise((res, rej) => {
      let tries = 0, code;
      const make = () => {
        code = code5(); peer = new Peer(PREFIX + code, { debug: 0, config: ICE });
        peer.on('open', () => res(code));
        peer.on('error', e => { if (e.type === 'unavailable-id' && tries++ < 5) { try { peer.destroy(); } catch (x) { } make(); } else rej(new Error('Não foi possível criar a sala (' + e.type + ').')); });
      };
      make(); setTimeout(() => { if (!MP.role) rej(new Error('Tempo esgotado ao conectar ao servidor de salas.')); }, 12000);
    })).then(code => {
      hostSetup(code);
      peer.on('connection', c => { c.on('data', d => hostRecv(c, d)); c.on('close', () => hostDrop(c)); c.on('error', () => hostDrop(c)); });
      peer.on('disconnected', () => { try { peer.reconnect(); } catch (e) { } });
      setMsg('Sala criada! Passe o código para os outros jogadores.');
    });
  };
  MP._hostLocal = function () { MP.leave(); hostSetup('TESTE'); };           // sem rede (testes)
  /* ----- bots: jogadores simulados pelo anfitrião (tempo, vidas e estatísticas sorteados conforme a habilidade) ----- */
  const SKILL = { facil: { n: 'Iniciante', r: 850, f: 1.4, h: 1.6 }, normal: { n: 'Normal', r: 1000, f: 1.0, h: .9 }, dificil: { n: 'Veterano', r: 1150, f: .75, h: .5 }, expert: { n: 'Expert', r: 1350, f: .55, h: .25 } };
  const BOTN = ['Alfa', 'Bravo', 'Charlie', 'Delta', 'Eco', 'Foxtrot', 'Golf', 'Hotel'];
  MP.addBot = function (sk) {
    if (MP.role !== 'host' || MP.playing || MP.players.length >= MAXP) return;
    const s = SKILL[sk] || SKILL.normal, id = 'p' + (++idc);
    MP.players.push({ id, name: '🤖 ' + BOTN[idc % 8] + ' (' + s.n + ')', rating: s.r + Math.round((Math.random() - .5) * 60), bot: true, skill: sk in SKILL ? sk : 'normal', conn: null });
    lobbyChanged();
  };
  MP.clearBots = function () { if (MP.role !== 'host' || MP.playing) return; MP.players = MP.players.filter(p => !p.bot); lobbyChanged(); };
  MP.fillBots = function (sk) {   // completa os times (e garante 2 times)
    if (MP.role !== 'host' || MP.playing) return;
    while (MP.players.length < MAXP && (MP.players.length % MP.size !== 0 || MP.players.length / MP.size < 2)) MP.addBot(sk);
  };
  function planBot(p, diff) {
    const s = SKILL[p.skill], d = CM2.DIFFS[diff], r = Math.random;
    const T = PAR[diff] * 1000 * s.f * (1 + (r() - .5) * .3);
    let hits = 0; const mean = s.h * DM[diff]; while (r() < mean / (1 + mean) && hits < 6) hits++;
    const dead = hits >= d.lives;
    const hitAt = Array.from({ length: Math.min(hits, d.lives) }, () => r()).sort((a, b) => a - b);
    const stats = { hits, shield: Math.min(hits, r() < .5 ? 1 : 0), used: Math.round(1 + r() * 3 * (1.2 - s.f / 2)), tbDef: Math.floor(r() * 3), tbExp: r() < .15 * DM[diff] ? 1 : 0, thief: r() < .3 ? 1 : 0, alarm: r() < .3 ? 1 : 0, locks: Math.floor(r() * 3), ice: Math.floor(r() * 6), stolen: r() < .2 ? 1 : 0 };
    const time = dead ? Math.round(T * (.3 + .5 * r())) : Math.round(T);
    return { T: time, hitAt, lives0: d.lives, result: { win: !dead, time, stats } };
  }
  function stepBots() {
    const el = Math.max(0, performance.now() - MP.t0);
    MP.players.forEach(b => {
      if (!b.bot || b.done || !b.plan) return;
      if (el >= b.plan.T) { hostFin(b.id, b.plan.result); return; }
      const f = el / b.plan.T;
      b.p = Math.min(.98, Math.pow(f, .9)); b.lives = b.plan.lives0 - b.plan.hitAt.filter(x => x * b.plan.T < el).length;
    });
  }
  function resolveBots() {   // humanos já decidiram a corrida: bots restantes terminam com o resultado planejado
    const humansDone = MP.players.filter(p => !p.bot).every(p => p.done);
    const humanWon = MP.players.some(p => !p.bot && p.done && p.win);
    if (humansDone || humanWon) MP.players.forEach(b => { if (b.bot && !b.done && b.plan) hostFin(b.id, b.plan.result); });
  }
  MP._addFake = function (name, rating) { const id = 'p' + (++idc); MP.players.push({ id, name, rating, conn: null, fake: true }); lobbyChanged(); return id; };

  function hostRecv(c, d) {
    if (!d || typeof d !== 'object') return;
    if (d.t === 'hello') {
      if (d.ver !== VER) { sendTo(c, { t: 'rej', why: 'Versão diferente do jogo. Atualize a página (Ctrl+F5).' }); return; }
      if (MP.playing) { sendTo(c, { t: 'rej', why: 'Uma corrida já está em andamento. Aguarde o fim.' }); return; }
      if (MP.players.length >= MAXP) { sendTo(c, { t: 'rej', why: 'Sala cheia (máximo ' + MAXP + ').' }); return; }
      const id = 'p' + (++idc);
      MP.players.push({ id, name: String(d.name || 'Jogador').slice(0, 14), rating: +d.rating || 1000, conn: c });
      c._pid = id; sendTo(c, { t: 'welcome', id }); lobbyChanged(); return;
    }
    const pid = c._pid; if (!pid) return;
    if (d.t === 'prog') hostProg(pid, d);
    else if (d.t === 'fin') hostFin(pid, d);
  }
  function hostDrop(c) {
    const p = MP.players.find(x => x.conn === c); if (!p) return;
    if (MP.playing) { p.conn = null; if (!p.done) hostFin(p.id, { win: false, time: null, stats: null }); }
    else { MP.players = MP.players.filter(x => x !== p); lobbyChanged(); }
  }
  MP.setDiff = d => { if (MP.role !== 'host') return; MP.diff = d; lobbyChanged(); };
  MP.setSize = n => { if (MP.role !== 'host') return; MP.size = n; lobbyChanged(); };
  const teamOf = i => Math.floor(i / MP.size);
  MP.canStart = () => MP.role === 'host' && !MP.playing && (MP.players.length === 1 || (MP.players.length % MP.size === 0 && MP.players.length / MP.size >= 2));

  MP.start = function () {
    if (!MP.canStart()) return;
    const m = { t: 'start', mid: ++matchId, seed: (Math.random() * 2 ** 32) >>> 0, diff: MP.diff, size: MP.size, practice: MP.players.length === 1,
      players: MP.players.map((p, i) => ({ id: p.id, name: p.name, rating: p.rating, team: teamOf(i) })) };
    MP.players.forEach(p => { p.done = false; p.time = null; p.stats = null; p.win = false; p.p = 0; p.lives = null; if (p.bot) p.plan = planBot(p, MP.diff); });
    MP.t0 = performance.now() + 3000;   // os bots começam junto com a contagem regressiva
    deadlineSet = false; clearTimeout(dlT);
    broadcast(m); beginMatch(m);
    clearInterval(liveT); liveT = setInterval(hostLive, 800);
  };
  function hostProg(pid, d) { const p = MP.players.find(x => x.id === pid); if (p && !p.done) { p.p = d.p; p.lives = d.lives; } }
  function hostLive() {
    stepBots();
    const list = MP.players.map(p => ({ id: p.id, p: p.p || 0, lives: p.lives, done: !!p.done, win: !!p.win, time: p.time }));
    broadcast({ t: 'live', list }); setLive(list);
  }
  function hostFin(pid, d) {
    const p = MP.players.find(x => x.id === pid); if (!p || p.done || !MP.playing) return;
    p.done = true; p.win = !!d.win; p.time = d.win ? d.time : null; p.stats = d.stats || null; if (d.win) p.p = 1;
    if (d.win && !deadlineSet) {
      deadlineSet = true; const ms = Math.max(60000, d.time);
      broadcast({ t: 'deadline', ms }); applyDeadline(ms);
      dlT = setTimeout(forceFinish, ms + 4000);
    }
    resolveBots();
    hostLive();
    if (MP.players.every(x => x.done)) finishMatch();
  }
  MP._fin = hostFin;
  function forceFinish() { MP.players.forEach(p => { if (!p.done) { p.done = true; p.time = null; } }); finishMatch(); }
  function finishMatch() {
    if (!MP.playing) return;
    clearInterval(liveT); clearTimeout(dlT);
    const cur = MP.cur, byTeam = {};
    cur.players.forEach(cp => {
      const p = MP.players.find(x => x.id === cp.id) || {};
      (byTeam[cp.team] = byTeam[cp.team] || []).push({ id: cp.id, name: cp.name, rating: cp.rating, time: p.win ? p.time : null, win: !!p.win, stats: p.stats });
    });
    const teams = Object.keys(byTeam).map(k => {
      const mem = byTeam[k], avg = mem.reduce((s, x) => s + (x.time == null ? CAP : x.time), 0) / mem.length;
      return { team: +k, members: mem, avg, finished: mem.filter(x => x.win).length };
    }).sort((a, b) => a.avg - b.avg);
    teams.forEach((t, i) => t.rank = i + 1);
    const res = { mid: cur.mid, diff: cur.diff, size: cur.size, practice: cur.practice, teams };
    broadcast({ t: 'result', res }); applyResult(res);
    MP.playing = false;
    setTimeout(() => { if (MP.role === 'host') lobbyChanged(); }, 500);
  }

  /* ----- convidado ----- */
  MP.join = function (code) {
    MP.leave(); code = String(code || '').trim().toUpperCase();
    if (!/^[A-Z]{5}$/.test(code)) return Promise.reject(new Error('Código inválido (5 letras).'));
    setMsg('Conectando…');
    return loadPeer().then(() => new Promise((res, rej) => {
      peer = new Peer({ debug: 0, config: ICE });
      let done = false; const fail = m => { if (!done) { done = true; rej(new Error(m)); } };
      const tm = setTimeout(() => fail('Não encontrei a sala (ou a rede bloqueou a conexão direta).'), 14000);
      peer.on('error', e => { clearTimeout(tm); fail(e.type === 'peer-unavailable' ? 'Sala não encontrada. Confira o código.' : 'Erro de rede: ' + e.type); });
      peer.on('open', () => {
        const c = peer.connect(PREFIX + code, { serialization: 'json', reliable: true }); toHost = c;
        c.on('open', () => sendTo(c, { t: 'hello', name: prof.name, rating: prof.r, ver: VER }));
        c.on('data', d => {
          if (!d || typeof d !== 'object') return;
          if (d.t === 'welcome') { clearTimeout(tm); done = true; MP.role = 'guest'; MP.code = code; MP.myId = d.id; setMsg('Conectado à sala ' + code); res(); }
          else if (d.t === 'rej') { clearTimeout(tm); fail(d.why); }
          else guestRecv(d);
        });
        c.on('close', () => { if (MP.role) { const was = MP.playing; MP.leave(); setMsg('Conexão com o anfitrião encerrada.', true); if (was && CM2.g && CM2.g.online) CM2.forceDNF(); } });
      });
    }));
  };
  function guestRecv(d) {
    if (d.t === 'lobby') { MP.players = d.players; MP.diff = d.diff; MP.size = d.size; renderLobby(); }
    else if (d.t === 'start') beginMatch(d);
    else if (d.t === 'live') setLive(d.list);
    else if (d.t === 'deadline') applyDeadline(d.ms);
    else if (d.t === 'result') { applyResult(d.res); MP.playing = false; }
  }

  /* ---------- partida ---------- */
  function beginMatch(m) {
    MP.cur = m; MP.playing = true; MP.live = {}; MP.lastResult = null;
    $('#lobby').classList.add('hidden'); $('#res').classList.add('hidden');
    CM2.startOnline(m.diff, m.seed);
    renderRace();
    let n = 3; const c = $('#count'); c.classList.remove('hidden'); c.textContent = n;
    const tick = setInterval(() => {
      n--;
      if (n > 0) { c.textContent = n; return; }
      clearInterval(tick); c.textContent = 'JÁ!'; CM2.go(); setTimeout(() => c.classList.add('hidden'), 600);
      clearInterval(progT);
      progT = setInterval(() => {
        const g = CM2.g; if (!g || !g.online || g.over) return;
        const pr = CM2.progress();
        if (MP.role === 'host') hostProg(MP.myId, pr); else sendTo(toHost, { t: 'prog', p: pr.p, lives: pr.lives });
      }, 700);
    }, 1000);
  }
  function applyDeadline(ms) { CM2.setDeadline(ms); }
  MP.localEnd = function (info) {
    clearInterval(progT);
    const msg = { t: 'fin', win: info.win, time: info.time, stats: info.stats };
    if (MP.role === 'host') hostFin(MP.myId, msg); else sendTo(toHost, msg);
    if (MP.playing) showWaiting(info);
  };
  MP.giveUp = function () { if (MP.playing && CM2.g && CM2.g.online && !CM2.g.over) CM2.forceDNF(); };
  function setLive(list) { MP.live = {}; list.forEach(x => MP.live[x.id] = x); renderRace(); }

  /* ---------- rating ---------- */
  function calcRating(res, id) {
    const dm = DM[res.diff], K = 32 * dm;
    const mine = res.teams.find(t => t.members.some(x => x.id === id)); if (!mine) return null;
    const me = mine.members.find(x => x.id === id), st = me.stats || {};
    const avgR = t => t.members.reduce((s, x) => s + x.rating, 0) / t.members.length;
    let sSum = 0, eSum = 0, n = 0;
    res.teams.forEach(o => {
      if (o === mine) return;
      const E = 1 / (1 + Math.pow(10, (avgR(o) - avgR(mine)) / 400));
      const S = Math.abs(o.avg - mine.avg) <= 500 ? .5 : (mine.avg < o.avg ? 1 : 0);
      sSum += S; eSum += E; n++;
    });
    const resultC = n ? (sSum - eSum) / n : 0;
    const par = PAR[res.diff];
    const tf = me.time == null ? -.5 : clamp((par - me.time / 1000) / par, -.5, .5);
    const itf = clamp(.025 * (st.used || 0) - .02 * (st.stolen || 0), -.1, .12);
    const mnf = clamp(-.1 * (st.hits || 0) + ((st.hits || 0) === 0 && me.win ? .08 : 0) + .02 * (st.shield || 0), -.5, .15);
    const hzf = clamp(.03 * (st.tbDef || 0) - .06 * (st.tbExp || 0) - .03 * (st.thief || 0) - .02 * (st.alarm || 0) + .01 * (st.locks || 0) + .01 * (st.ice || 0), -.2, .2);
    const parts = { result: Math.round(K * resultC), time: Math.round(K * .5 * tf), items: Math.round(K * .5 * itf), mines: Math.round(K * .5 * mnf), hazards: Math.round(K * .5 * hzf) };
    const delta = clamp(parts.result + parts.time + parts.items + parts.mines + parts.hazards, -60, 80);
    return { delta, parts, won: mine.rank === 1 };
  }
  MP.calcRating = calcRating;

  function applyResult(res) {
    if (res.mid === appliedMid) return; appliedMid = res.mid;
    clearInterval(progT);
    MP.lastResult = res;
    let rr = null;
    if (!res.practice) {
      rr = calcRating(res, MP.myId);
      if (rr) { prof.r = Math.max(100, prof.r + rr.delta); prof.games++; if (rr.won) prof.wins++; saveProf(); renderProfile(); }
    }
    showResult(res, rr);
    renderRace();
  }

  /* ---------- interface ---------- */
  const fmt = ms => ms == null ? 'DNF' : (ms / 1000).toFixed(1) + 's';
  function renderLobby() {
    const room = $('#lbRoom'), start = $('#lbStart');
    start.classList.toggle('hidden', !!MP.role); room.classList.toggle('hidden', !MP.role);
    renderProfile();
    if (!MP.role) return;
    const host = MP.role === 'host';
    $('#lbCode').textContent = MP.code;
    $('#lbDiff').value = MP.diff; $('#lbSize').value = MP.size;
    $('#lbDiff').disabled = $('#lbSize').disabled = !host;
    $('#lbGo').classList.toggle('hidden', !host);
    $('#lbBots').classList.toggle('hidden', !host);
    $('#lbGo').disabled = !MP.canStart();
    const n = MP.players.length;
    $('#lbHelp').textContent = n === 1 ? 'Sozinho: a corrida vale como treino (sem rating).' :
      (n % MP.size ? `Precisa de ${MP.size - (n % MP.size)} jogador(es) para fechar os times de ${SIZES[MP.size - 1].toLowerCase()}.` : (n / MP.size < 2 ? 'Precisa de pelo menos 2 times.' : 'Tudo certo — o anfitrião pode iniciar.'));
    let html = '';
    MP.players.forEach((p, i) => { const t = MP.size ? Math.floor(i / MP.size) : 0;
      html += `<div class="pl" style="border-left-color:${TEAMC[t % 8]}"><b>${esc(p.name)}</b>${p.host ? ' 👑' : ''}${p.id === MP.myId ? ' (você)' : ''}<span>${p.rating} ${tier(p.rating)}</span><em style="background:${TEAMC[t % 8]}">${MP.size === 1 ? 'Solo' : 'Time ' + (t + 1)}</em></div>`; });
    $('#lbPlayers').innerHTML = html;
  }
  function renderRace() {
    const box = $('#race'); const cur = MP.cur;
    if (!cur || (!MP.playing && !MP.lastResult)) { box.classList.add('hidden'); return; }
    box.classList.remove('hidden');
    $('#raceList').innerHTML = cur.players.map(p => {
      const l = MP.live[p.id] || { p: 0 };
      return `<div class="rp"><i style="background:${TEAMC[p.team % 8]}"></i><span>${esc(p.name)}${p.id === MP.myId ? ' ★' : ''}</span><div class="bar"><u style="width:${Math.round((l.p || 0) * 100)}%;background:${TEAMC[p.team % 8]}"></u></div><small>${l.done ? (l.win ? fmt(l.time) : '☠ DNF') : (l.lives != null ? '❤' + l.lives : '')}</small></div>`;
    }).join('') + (MP.playing ? '<button id="bGiveUp">Desistir</button>' : '');
    const gu = $('#bGiveUp'); if (gu) gu.onclick = () => { if (confirm('Desistir da corrida? Você ficará como DNF.')) MP.giveUp(); };
  }
  function showWaiting(info) {
    const r = $('#res'); r.classList.remove('hidden');
    $('#resBody').innerHTML = `<img src="icons/${info.win ? 'trophy' : 'skull'}.png" alt=""><h2>${info.win ? 'Você terminou em ' + fmt(info.time) : 'Você foi eliminado (DNF)'}</h2><p>Aguardando os outros jogadores…<br>Quem ainda não terminou tem um prazo depois do primeiro finalista.</p>`;
  }
  function showResult(res, rr) {
    const r = $('#res'); r.classList.remove('hidden');
    const me = MP.myId;
    let h = `<img src="icons/trophy.png" alt=""><h2>Resultado — ${DIFFS_NAME(res.diff)}${res.size > 1 ? ' · ' + SIZES[res.size - 1] : ''}</h2>`;
    h += '<div class="rtable">';
    res.teams.forEach(t => {
      const mineT = t.members.some(x => x.id === me);
      h += `<div class="rt${mineT ? ' me' : ''}"><div class="rth"><b>#${t.rank}</b> ${res.size === 1 ? esc(t.members[0].name) : 'Time ' + (t.team + 1)}<span>média ${fmt(t.avg)}</span></div>`;
      if (res.size > 1) h += t.members.map(x => `<div class="rm">${esc(x.name)}<span>${fmt(x.time)}</span></div>`).join('');
      h += '</div>';
    });
    h += '</div>';
    if (rr) {
      const sg = v => (v > 0 ? '+' : '') + v;
      h += `<div class="rating"><div class="big ${rr.delta >= 0 ? 'good' : 'bad'}">${sg(rr.delta)} rating</div><div>Agora: <b>${prof.r}</b> (${tier(prof.r)})</div>
        <ul class="parts"><li>Resultado vs adversários <b>${sg(rr.parts.result)}</b></li><li>Tempo <b>${sg(rr.parts.time)}</b></li><li>Itens <b>${sg(rr.parts.items)}</b></li><li>Minas <b>${sg(rr.parts.mines)}</b></li><li>Hazards (gelo, relógio, ladrão…) <b>${sg(rr.parts.hazards)}</b></li></ul></div>`;
    } else h += '<p>Treino: sem alteração de rating.</p>';
    $('#resBody').innerHTML = h;
  }
  const DIFFS_NAME = d => (CM2.DIFFS[d] || {}).name || d;

  /* eventos */
  let inited = false;
  document.addEventListener('DOMContentLoaded', init); if (document.readyState !== 'loading') init();
  function init() {
    if (inited) return; inited = true;
    $('#lbName').value = prof.name; renderProfile();
    $('#bOnline').onclick = () => { $('#lobby').classList.remove('hidden'); renderLobby(); };
    $('#lbClose').onclick = () => $('#lobby').classList.add('hidden');
    $('#resClose').onclick = () => $('#res').classList.add('hidden');
    $('#lbName').onchange = () => { prof.name = $('#lbName').value.trim().slice(0, 14) || prof.name; saveProf(); };
    $('#lbCreate').onclick = () => { prof.name = $('#lbName').value.trim().slice(0, 14) || prof.name; saveProf(); MP.host().catch(e => setMsg(e.message, true)); };
    $('#lbJoin').onclick = () => { prof.name = $('#lbName').value.trim().slice(0, 14) || prof.name; saveProf(); MP.join($('#lbCodeIn').value).catch(e => setMsg(e.message, true)); };
    $('#lbLeave').onclick = () => { MP.leave(); setMsg(''); };
    $('#lbVsBots').onclick = () => { prof.name = $('#lbName').value.trim().slice(0, 14) || prof.name; saveProf(); MP._hostLocal(); MP.setSize(1); ['facil', 'normal', 'dificil'].forEach(s => MP.addBot(s)); setMsg('Sala local com bots — escolha a dificuldade e inicie.'); };
    $('#lbAddBot').onclick = () => MP.addBot($('#lbBotSkill').value);
    $('#lbFillBots').onclick = () => MP.fillBots($('#lbBotSkill').value);
    $('#lbClearBots').onclick = () => MP.clearBots();
    $('#lbGo').onclick = () => MP.start();
    $('#lbDiff').onchange = e => MP.setDiff(e.target.value);
    $('#lbSize').onchange = e => MP.setSize(+e.target.value);
    $('#lbCopy').onclick = () => { try { navigator.clipboard.writeText(MP.code); setMsg('Código copiado!'); } catch (e) { } };
  }
})();
