import { h, svg, SPORT, topbar, formatDate, stat } from './dom.js';
import { staticTrackMap } from './map.js';
import { listActivities, kvGet } from '../data/db.js';
import { getSummary } from '../core/records.js';
import { weeklyTotals, goalProgress } from '../core/goals.js';
import { formatDuration, formatKm, formatPace, formatSpeed } from '../core/format.js';

const PAGE = 15;
let observer = null, maps = [];

function card(a) {
  const s = getSummary(a);
  const thumb = h('div', { class: 'thumb map' });
  thumb.dataset.id = a.id;
  thumb._points = a.thumb || [];
  const el = h('article', { class: 'feed-item', role: 'link', tabindex: '0', onclick: () => { location.hash = `#/treino/${a.id}`; } },
    h('div', { class: 'head' },
      h('div', { class: 'sport-badge' }, svg(SPORT[a.sport].icon)),
      h('div', {}, h('div', { style: { fontWeight: 600, fontSize: '15px' } }, SPORT[a.sport].label), h('div', { class: 'meta' }, formatDate(a.start)))),
    h('div', { class: 'title' }, a.name),
    h('div', { class: 'stats' },
      stat('Distância', formatKm(s.distance), 'km'),
      a.sport === 'run' ? stat('Ritmo', formatPace(s.avgPace), '/km') : stat('Velocidade', formatSpeed(s.avgSpeed), 'km/h'),
      stat('Tempo', formatDuration(s.moving))),
    thumb,
    a.gaps?.length ? h('div', { class: 'badges' }, h('span', {}, 'Trechos sem GPS foram ligados em linha reta')) : null);
  observer?.observe(thumb);
  return el;
}

function weekCard(acts, goals) {
  const [w] = weeklyTotals(acts, null, 1);
  const goalRows = goals.map((g) => {
    const p = goalProgress(acts, g);
    return h('div', { style: { marginTop: '12px' } },
      h('div', { class: 'row', style: { fontSize: '14px', marginBottom: '6px' } },
        h('span', {}, `${SPORT[g.sport].label} · meta ${g.period === 'week' ? 'da semana' : 'do mês'}`),
        h('span', { class: 'num muted' }, `${formatKm(p.done)} / ${formatKm(p.target)} km`)),
      h('div', { class: 'bar' }, h('i', { style: { width: `${Math.min(100, p.ratio * 100)}%` } })));
  });
  return h('div', { class: 'section' }, h('div', { class: 'card' },
    h('div', { class: 'h2' }, 'Esta semana'),
    h('div', { class: 'stats', style: { padding: 0 } },
      stat('Distância', formatKm(w.distance), 'km'), stat('Tempo', formatDuration(w.moving)), stat('Treinos', String(w.count))),
    goalRows));
}

export default {
  async mount(el) {
    const [acts, goals] = await Promise.all([listActivities(), kvGet('goals')]);
    observer = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting || e.target._map) continue;
        e.target._map = staticTrackMap(e.target, e.target._points);
        maps.push(e.target._map);
        observer.unobserve(e.target);
      }
    }, { rootMargin: '300px' });

    if (!acts.length) {
      el.replaceChildren(topbar('Início'), h('div', { class: 'empty' },
        h('div', { class: 'sport-badge', style: { width: '64px', height: '64px', margin: '0 auto' } }, svg(SPORT.run.icon.replace(/22/g, '34'))),
        h('h2', {}, 'Nenhum treino ainda'),
        h('p', {}, 'Grave sua primeira corrida ou pedal e ela aparece aqui.'),
        h('a', { class: 'btn', href: '#/gravar', style: { marginTop: '12px', textDecoration: 'none' } }, 'Gravar um treino')));
      return;
    }
    const feed = h('div', { class: 'feed' });
    let shown = 0;
    const more = h('div', { class: 'section' }, h('button', { class: 'btn ghost block', onclick: () => page() }, 'Ver treinos mais antigos'));
    function page() {
      acts.slice(shown, shown + PAGE).forEach((a) => feed.append(card(a)));
      shown += PAGE;
      more.classList.toggle('hidden', shown >= acts.length);
    }
    el.replaceChildren(topbar('Início'), weekCard(acts, goals || []), feed, more);
    page();
  },
  unmount() {
    observer?.disconnect(); observer = null;
    maps.forEach((m) => m.remove()); maps = [];
  },
};
