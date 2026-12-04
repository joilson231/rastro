/* global L */
import { h, svg, SPORT, topbar, modal, toast } from './dom.js';
import { createMap, drawTrack, latlngs, GREEN } from './map.js';
import { createRecorder, finalizeActivity } from '../recorder.js';
import { keepScreenOn, startQuietAudio, releaseAll, unlockSpeech } from '../keepawake.js';
import { formatDuration, formatKm, formatPace, formatSpeed } from '../core/format.js';
import { distanceToRoute, ghostPosition, ghostDelta } from '../core/segments.js';
import { getSettings, kvGet, kvSet, listRoutes, listActivities, saveActivity, getActivity } from '../data/db.js';

let recorder = null;      // gravação ativa (sobrevive à troca de tela)
let context = null;       // { route, ghost }
let cleanup = [];

function gpsLevel(acc, age) {
  if (!Number.isFinite(age) || age > 15000 || acc == null) return 'bad';
  if (acc <= 10) return 'l3';
  if (acc <= 20) return 'l2';
  return 'l1';
}

function gpsBars(cls) {
  return h('span', { class: `gps ${cls}`, 'aria-label': 'Sinal de GPS' }, h('i'), h('i'), h('i'));
}

// ---------------- tela de escolha ----------------
async function renderSetup(el) {
  const settings = await getSettings();
  let sport = null, routeId = '', ghostId = '';
  const [routes, acts] = await Promise.all([listRoutes(), listActivities()]);

  // aquece o GPS enquanto a pessoa escolhe
  const gpsInfo = h('span', { class: 'muted', style: { fontSize: '14px' } }, 'Procurando GPS…');
  const bars = gpsBars('bad');
  let warm = null;
  if ('geolocation' in navigator) {
    warm = navigator.geolocation.watchPosition((pos) => {
      const acc = Math.round(pos.coords.accuracy);
      bars.className = `gps ${gpsLevel(acc, 0)}`;
      gpsInfo.textContent = acc <= 30 ? `GPS pronto (±${acc} m)` : `Sinal fraco (±${acc} m). Vá para céu aberto.`;
    }, (e) => {
      gpsInfo.textContent = e.code === 1 ? 'Permita a localização: Ajustes › Privacidade › Serviços de Localização › Safari.' : 'GPS indisponível no momento.';
    }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
    cleanup.push(() => navigator.geolocation.clearWatch(warm));
  }

  const optsBox = h('div', { class: 'hidden' });
  const startBtn = h('button', { class: 'btn block', disabled: true, style: { minHeight: '58px', fontSize: '18px' } }, 'Iniciar');

  const sportBtns = ['run', 'ride'].map((s) => h('button', {
    'aria-pressed': 'false',
    onclick: () => {
      sport = s;
      sportBtns.forEach((b, i) => { const on = ['run', 'ride'][i] === s; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
      fillOptions();
      optsBox.classList.remove('hidden');
      startBtn.disabled = false;
      startBtn.textContent = `Iniciar ${SPORT[s].label.toLowerCase()}`;
    },
  }, svg(SPORT[s].icon.replace(/width="22" height="22"/, 'width="44" height="44"')), SPORT[s].label));

  function fillOptions() {
    const sameSport = acts.filter((a) => a.sport === sport);
    const routeSel = h('select', { class: 'input', onchange: (e) => { routeId = e.target.value; } },
      h('option', { value: '' }, 'Sem rota'),
      routes.map((r) => h('option', { value: r.id }, `${r.name} (${formatKm(r.distance)} km)`)));
    const ghostSel = h('select', { class: 'input', onchange: (e) => { ghostId = e.target.value; } },
      h('option', { value: '' }, 'Sem fantasma'),
      sameSport.slice(0, 50).map((a) => h('option', { value: a.id }, `${a.name} · ${new Date(a.start).toLocaleDateString('pt-BR')}`)));
    routeId = ''; ghostId = '';
    optsBox.replaceChildren(
      h('div', { class: 'field' }, h('label', {}, 'Seguir uma rota'), routeSel),
      h('div', { class: 'field' }, h('label', {}, 'Correr contra um treino seu (fantasma)'), ghostSel),
    );
  }

  startBtn.addEventListener('click', async () => {
    // tudo aqui precisa acontecer dentro do toque (regras do iOS)
    keepScreenOn();
    unlockSpeech();
    if (settings.darkScreenExperimental) startQuietAudio();
    context = {
      route: routeId ? routes.find((r) => r.id === routeId) : null,
      ghost: null,
    };
    if (ghostId) getActivity(ghostId).then((g) => { if (context) context.ghost = g; });
    recorder = createRecorder({ sport, routeId: routeId || null, ghostId: ghostId || null, settings });
    recorder.start();
    runCleanup();
    renderRecording(el);
  });

  el.replaceChildren(
    topbar('Gravar'),
    h('div', { class: 'section' },
      h('div', { class: 'row', style: { marginBottom: '14px' } }, h('span', { class: 'h2', style: { margin: 0 } }, 'O que vai fazer agora?'), h('span', { class: 'row', style: { gap: '8px' } }, gpsInfo, bars)),
      h('div', { class: 'sport-pick' }, sportBtns)),
    h('div', { class: 'section' }, optsBox, startBtn),
    h('div', { class: 'section' },
      h('div', { class: 'card' },
        h('div', { class: 'h2' }, 'Antes de sair'),
        h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '14px' } },
          'O iPhone pausa o GPS de apps da web quando a tela apaga. Durante o treino o Rastro deixa a tela acesa.'),
        h('p', { class: 'muted', style: { margin: '0 0 8px', fontSize: '14px' } },
          'Para não tocar na tela sem querer, ative o Acesso Guiado (Ajustes › Acessibilidade › Acesso Guiado) e clique 3 vezes no botão de início para travar. Clique 3 vezes de novo para sair.'),
        settings.darkScreenExperimental
          ? h('p', { style: { margin: 0, fontSize: '14px', color: GREEN } }, 'Modo experimental de tela apagada: ligado.')
          : h('p', { class: 'muted', style: { margin: 0, fontSize: '14px' } }, 'Quer testar com a tela apagada? Ligue o modo experimental em Você › Ajustes.'))),
  );
}

// ---------------- tela de gravação ----------------
function renderRecording(el) {
  document.body.classList.add('fullscreen');
  const sport = recorder.state.sport;
  const isRun = sport === 'run';

  const bars = gpsBars('bad');
  const banner = h('div', { class: 'paused-banner hidden' }, 'Pausado');
  const mapEl = h('div', { class: 'rec-map map' });
  const dist = h('div', { class: 'v num' }, '0,00');
  const time = h('div', { class: 'v num' }, '0:00');
  const pace = h('div', { class: 'v num' }, isRun ? '--:--' : '0,0');
  const note = h('p', { class: 'rec-note' });
  const actions = h('div', { class: 'rec-actions' });

  el.replaceChildren(h('div', { class: 'rec' },
    h('div', { class: 'rec-head' }, h('span', {}, SPORT[sport].label), bars),
    banner,
    mapEl,
    h('div', { class: 'rec-main' },
      h('div', { class: 'rec-metric xl' }, dist, h('div', { class: 'l' }, 'Distância (km)')),
      h('div', { class: 'rec-pair' },
        h('div', { class: 'rec-metric' }, time, h('div', { class: 'l' }, 'Tempo')),
        h('div', { class: 'rec-metric' }, pace, h('div', { class: 'l' }, isRun ? 'Ritmo (/km)' : 'Velocidade (km/h)'))),
      note),
    actions));

  const map = createMap(mapEl, { interactive: true });
  if (context?.route) {
    L.polyline(latlngs(context.route.points), { color: '#8e8e8e', weight: 5, opacity: 0.8, dashArray: '2 8' }).addTo(map);
  }
  const track = drawTrack(map, []);
  const me = L.circleMarker([0, 0], { radius: 8, color: '#000', weight: 3, fillColor: GREEN, fillOpacity: 1 });
  const ghostMarker = L.circleMarker([0, 0], { radius: 7, color: '#fff', weight: 2, fillColor: '#fff', fillOpacity: 0.35 });
  let lastCount = -1, centered = false, follow = true;
  map.on('dragstart', () => { follow = false; });
  requestAnimationFrame(() => map.invalidateSize());

  let actionState = null;
  function renderActions(status) {
    if (actionState === status) return;
    actionState = status;
    if (status === 'paused') {
      actions.replaceChildren(
        h('button', { class: 'round go', onclick: () => recorder.resume() }, 'Retomar'),
        h('button', { class: 'round stop', onclick: finish }, 'Concluir'));
    } else {
      actions.replaceChildren(h('button', { class: 'round go big', onclick: () => recorder.pause() }, 'Pausar'));
    }
  }

  recorder.setListener((s) => {
    bars.className = `gps ${gpsLevel(s.lastAcc, s.gpsAge)}`;
    dist.textContent = formatKm(s.distance);
    time.textContent = formatDuration(s.moving);
    pace.textContent = isRun ? formatPace(s.currentSpeed > 0 ? 1000 / s.currentSpeed : Infinity) : formatSpeed(s.currentSpeed);
    banner.classList.toggle('hidden', !(s.status === 'paused' || s.autopaused));
    banner.textContent = s.status === 'paused' ? 'Pausado' : 'Pausa automática: você está parado';
    renderActions(s.status);

    let msg = '', cls = 'rec-note';
    if (s.error === 'denied') { msg = 'Localização negada. Libere em Ajustes › Privacidade › Serviços de Localização.'; cls += ' warn'; }
    else if (s.status !== 'paused' && s.gpsAge <= 15000 && s.lastAcc > 30) { msg = `Sinal de GPS fraco (±${Math.round(s.lastAcc)} m). A distância volta a contar quando o sinal melhorar.`; cls += ' warn'; }
    else if (s.gpsAge > 15000 && s.status !== 'paused') { msg = s.points.length ? 'Sem sinal de GPS no momento…' : 'Procurando GPS…'; cls += ' warn'; }
    else if (context?.route && s.lastPoint && distanceToRoute(s.lastPoint, context.route) > 40) { msg = 'Fora da rota'; cls += ' warn'; }
    else if (context?.ghost && s.distance > 20) {
      const d = ghostDelta({ distance: s.distance, elapsedMs: s.moving * 1000 }, context.ghost.points);
      if (d != null) { msg = d > 0 ? `${formatDuration(d)} atrás do fantasma` : `${formatDuration(-d)} à frente do fantasma`; cls += ' ghost'; }
    }
    note.className = cls; note.textContent = msg;

    if (s.points.length !== lastCount) {
      // só acrescenta os pontos novos (redesenhar tudo a cada segundo gasta bateria)
      if (s.points.length < lastCount || lastCount < 0) { track.setLatLngs(latlngs(s.points)); }
      else for (let i = lastCount; i < s.points.length; i++) track.addLatLng([s.points[i].lat, s.points[i].lon]);
      lastCount = s.points.length;
      if (s.lastPoint) {
        const ll = [s.lastPoint.lat, s.lastPoint.lon];
        me.setLatLng(ll); if (!map.hasLayer(me)) me.addTo(map);
        if (!centered) { map.setView(ll, 16); centered = true; } else if (follow) map.panTo(ll, { animate: false });
      }
    }
    if (context?.ghost) {
      const g = ghostPosition(context.ghost.points, s.moving * 1000);
      if (g) { ghostMarker.setLatLng([g.lat, g.lon]); if (!map.hasLayer(ghostMarker)) ghostMarker.addTo(map); }
    }
  });

  async function finish() {
    const choice = await modal({
      title: 'Concluir treino?',
      actions: [
        { label: 'Salvar treino', value: 'save' },
        { label: 'Continuar gravando', value: 'back', kind: 'ghost' },
        { label: 'Descartar treino', value: 'discard', kind: 'danger' },
      ],
    });
    if (choice === 'save') {
      const a = recorder.finish();
      if (a.points.length < 2) {
        toast('Sem pontos de GPS suficientes para salvar.');
        await recorder.discard();
        endRecording();
        location.hash = '#/gravar';
        return;
      }
      await saveActivity(a);
      await kvSet('inProgress', undefined);
      endRecording();
      if (a.gaps.length) await gapReport(a);
      location.hash = `#/compartilhar/${a.id}`;
    } else if (choice === 'discard') {
      const sure = await modal({ title: 'Descartar este treino?', body: 'Não dá para desfazer.', actions: [{ label: 'Descartar', value: true, kind: 'danger' }, { label: 'Voltar', value: false, kind: 'ghost' }] });
      if (!sure) return;
      await recorder.discard();
      endRecording();
      location.hash = '#/inicio';
    }
  }

  cleanup.push(() => { recorder?.setListener(null); map.remove(); });
}

async function gapReport(a) {
  const total = a.gaps.reduce((s, g) => s + (g.to - g.from), 0) / 1000;
  const fmt = (ms) => new Date(ms).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  await modal({
    title: 'O GPS parou em alguns trechos',
    body: h('div', {},
      h('p', {}, `Ficou ${formatDuration(total)} sem sinal no total. Esses trechos foram ligados em linha reta, então a distância pode ter ficado um pouco menor.`),
      h('div', { class: 'list', style: { marginBottom: '12px' } }, a.gaps.slice(0, 8).map((g) =>
        h('div', { class: 'row' }, h('span', {}, `${fmt(g.from)} – ${fmt(g.to)}`), h('span', { class: 'num muted' }, formatDuration((g.to - g.from) / 1000)))))),
    actions: [{ label: 'Entendi', value: true }],
  });
}

function endRecording() {
  releaseAll();
  recorder = null;
  context = null;
  runCleanup();
  document.body.classList.remove('fullscreen');
}

function runCleanup() { cleanup.forEach((f) => { try { f(); } catch { /* ignora */ } }); cleanup = []; }

async function renderResume(el) {
  const draft = await kvGet('inProgress');
  if (!draft) { location.replace('#/gravar'); return; }
  const settings = await getSettings();
  el.replaceChildren(
    topbar('Continuar treino'),
    h('div', { class: 'section' },
      h('div', { class: 'card' },
        h('p', { style: { marginTop: 0 } }, `${SPORT[draft.sport].label} iniciada às ${new Date(draft.start).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}, com ${draft.points.length} pontos de GPS.`),
        h('button', {
          class: 'btn block', onclick: async () => {
            keepScreenOn(); unlockSpeech();
            if (settings.darkScreenExperimental) startQuietAudio();
            const route = draft.routeId ? (await listRoutes()).find((r) => r.id === draft.routeId) : null;
            const ghost = draft.ghostId ? await getActivity(draft.ghostId) : null;
            context = { route, ghost };
            recorder = createRecorder({ draft, settings });
            recorder.start();
            renderRecording(el);
          },
        }, 'Continuar gravando'),
        h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: async () => {
          const a = finalizeActivity(draft);
          await kvSet('inProgress', undefined);
          if (a.points.length < 2) { toast('O treino não tinha pontos de GPS suficientes.'); location.hash = '#/inicio'; return; }
          await saveActivity(a);
          location.hash = `#/treino/${a.id}`;
        } }, 'Salvar como está'),
        h('button', { class: 'btn danger block', style: { marginTop: '10px' }, onclick: async () => {
          await kvSet('inProgress', undefined); toast('Treino descartado'); renderSetup(el);
        } }, 'Descartar'))));
}

export default {
  async mount(el, [mode]) {
    if (recorder) return renderRecording(el);
    if (mode === 'continuar' || await kvGet('inProgress')) return renderResume(el);
    return renderSetup(el);
  },
  unmount() { runCleanup(); },
};
