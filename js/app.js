import { kvGet, kvSet } from './data/db.js';
import { modal, toast } from './ui/dom.js';
import { finalizeActivity } from './recorder.js';
import { saveActivity } from './data/db.js';
import home from './ui/home.js';
import maps from './ui/maps.js';
import record from './ui/record.js';
import you from './ui/you.js';
import activity from './ui/activity.js';
import routeEditor from './ui/route-editor.js';
import segmentEditor from './ui/segment-editor.js';
import share from './ui/share.js';

const ROUTES = [
  [/^\/inicio$/, home, 'inicio'],
  [/^\/mapas$/, maps, 'mapas'],
  [/^\/gravar(?:\/(continuar))?$/, record, 'gravar'],
  [/^\/voce$/, you, 'voce'],
  [/^\/treino\/([\w-]+)$/, activity, 'inicio'],
  [/^\/rota\/nova$/, routeEditor, 'mapas'],
  [/^\/segmento\/novo\/([\w-]+)$/, segmentEditor, 'mapas'],
  [/^\/compartilhar\/([\w-]+)$/, share, 'inicio'],
];

const viewEl = document.getElementById('view');
let current = null;

async function render() {
  const path = (location.hash || '#/inicio').slice(1);
  let match = null;
  for (const [re, view, tab] of ROUTES) {
    const m = path.match(re);
    if (m) { match = { view, tab, params: m.slice(1) }; break; }
  }
  if (!match) { location.replace('#/inicio'); return; }
  if (current?.unmount) { try { current.unmount(); } catch (e) { console.error(e); } }
  document.body.classList.remove('fullscreen');
  viewEl.replaceChildren();
  window.scrollTo(0, 0);
  for (const a of document.querySelectorAll('#tabbar a')) a.classList.toggle('active', a.dataset.tab === match.tab);
  current = match.view;
  try {
    await match.view.mount(viewEl, match.params);
  } catch (e) {
    console.error(e);
    toast('Algo deu errado ao abrir esta tela.');
  }
}

window.addEventListener('hashchange', render);

async function checkUnsaved() {
  const draft = await kvGet('inProgress');
  if (!draft || location.hash.startsWith('#/gravar')) return;
  const choice = await modal({
    title: 'Você tem um treino não salvo',
    body: 'O app foi fechado durante uma gravação. O que quer fazer com ele?',
    dismissable: false,
    actions: [
      { label: 'Continuar gravando', value: 'resume' },
      { label: 'Salvar como está', value: 'save', kind: 'ghost' },
      { label: 'Descartar', value: 'discard', kind: 'danger' },
    ],
  });
  if (choice === 'resume') location.hash = '#/gravar/continuar';
  else if (choice === 'save') {
    const a = finalizeActivity(draft);
    if (a.points.length < 2) { await kvSet('inProgress', undefined); toast('O treino não tinha pontos de GPS suficientes.'); return; }
    await saveActivity(a); await kvSet('inProgress', undefined);
    location.hash = `#/treino/${a.id}`;
  } else if (choice === 'discard') { await kvSet('inProgress', undefined); toast('Treino descartado'); }
}

render().then(checkUnsaved);

if ('serviceWorker' in navigator && location.hostname !== 'localhost' && location.hostname !== '127.0.0.1') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
