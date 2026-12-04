import { h, SPORT, topbar, modal, toast, download, stat } from './dom.js';
import { barChart } from './charts.js';
import { listActivities, kvGet, kvSet, getSettings, saveSettings, exportAll, importAll, newId } from '../data/db.js';
import { computeRecords, RECORD_DEFS, getSummary } from '../core/records.js';
import { weeklyTotals, goalProgress } from '../core/goals.js';
import { formatDuration, formatKm, formatPace, formatSpeed } from '../core/format.js';

let sport = 'run';

function totals(acts, from) {
  let distance = 0, moving = 0, count = 0, elev = 0;
  for (const a of acts) {
    if (a.start < from) continue;
    const s = getSummary(a);
    distance += s.distance; moving += s.moving; elev += s.elevGain; count++;
  }
  return { distance, moving, count, elev };
}

function card(title, ...content) {
  return h('div', { class: 'section' }, h('div', { class: 'card' }, title ? h('div', { class: 'h2' }, title) : null, ...content));
}

function toggleRow(title, desc, checked, onchange) {
  return h('label', { class: 'toggle' },
    h('span', { class: 'txt' }, title, h('small', {}, desc)),
    h('span', { class: 'switch' }, h('input', { type: 'checkbox', checked, onchange: (e) => onchange(e.target.checked) }), h('span')));
}

async function addGoal(rerender) {
  const sportSel = h('select', { class: 'input' }, h('option', { value: 'run' }, 'Corrida'), h('option', { value: 'ride' }, 'Pedal'));
  sportSel.value = sport;
  const periodSel = h('select', { class: 'input' }, h('option', { value: 'week' }, 'Por semana'), h('option', { value: 'month' }, 'Por mês'));
  const km = h('input', { class: 'input', type: 'number', inputmode: 'decimal', min: '1', value: sport === 'run' ? '20' : '100' });
  const ok = await modal({
    title: 'Nova meta',
    body: h('div', {},
      h('div', { class: 'field' }, h('label', {}, 'Esporte'), sportSel),
      h('div', { class: 'field' }, h('label', {}, 'Período'), periodSel),
      h('div', { class: 'field' }, h('label', {}, 'Distância (km)'), km)),
    actions: [{ label: 'Criar meta', value: true }, { label: 'Cancelar', value: false, kind: 'ghost' }],
  });
  const meters = parseFloat(String(km.value).replace(',', '.')) * 1000;
  if (!ok) return;
  if (!(meters > 0)) { toast('Digite uma distância maior que zero.'); return; }
  const goals = (await kvGet('goals')) || [];
  goals.push({ id: newId(), sport: sportSel.value, period: periodSel.value, meters });
  await kvSet('goals', goals);
  toast('Meta criada');
  rerender();
}

async function render(el) {
  const [all, goals, settings] = await Promise.all([listActivities(), kvGet('goals'), getSettings()]);
  const acts = all.filter((a) => a.sport === sport);
  const rerender = () => render(el);
  const now = new Date();

  // evolução
  const weeks = weeklyTotals(acts, sport, 12);
  const chartBox = h('div');
  const labels = weeks.map((w) => new Date(w.from).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }));
  barChart(chartBox, { labels, values: weeks.map((w) => w.distance / 1000), format: (v) => `${v.toFixed(1).replace('.', ',')} km` });
  const last4 = weeks.slice(-4).reduce((s, w) => s + w.distance, 0) / 4;
  const prev4 = weeks.slice(-8, -4).reduce((s, w) => s + w.distance, 0) / 4;
  const trend = prev4 > 0 ? Math.round(((last4 - prev4) / prev4) * 100) : null;

  const year = totals(acts, new Date(now.getFullYear(), 0, 1).getTime());
  const ever = totals(acts, 0);

  // recordes
  const rec = computeRecords(acts, sport);
  const recRows = RECORD_DEFS[sport].map((d) => {
    const r = rec.efforts[d.key];
    return h('a', { class: 'row', href: r ? `#/treino/${r.activityId}` : null, style: { color: 'inherit', textDecoration: 'none' } },
      h('span', {}, d.label),
      h('span', { class: 'num', style: { fontWeight: 700, color: r ? 'var(--text)' : 'var(--muted)' } },
        r ? `${formatDuration(r.time)}${sport === 'run' ? `  ·  ${formatPace(r.time / (d.m / 1000))}/km` : ''}` : '–'));
  });
  if (rec.longest) recRows.push(h('a', { class: 'row', href: `#/treino/${rec.longest.activityId}`, style: { color: 'inherit', textDecoration: 'none' } },
    h('span', {}, sport === 'run' ? 'Corrida mais longa' : 'Pedal mais longo'), h('span', { class: 'num', style: { fontWeight: 700 } }, `${formatKm(rec.longest.distance)} km`)));
  if (rec.bestAvgSpeed) recRows.push(h('a', { class: 'row', href: `#/treino/${rec.bestAvgSpeed.activityId}`, style: { color: 'inherit', textDecoration: 'none' } },
    h('span', {}, 'Maior velocidade média (5 km ou mais)'), h('span', { class: 'num', style: { fontWeight: 700 } }, `${formatSpeed(rec.bestAvgSpeed.speed)} km/h`)));

  // metas
  const goalRows = (goals || []).map((g) => {
    const p = goalProgress(all, g);
    return h('div', {},
      h('div', { class: 'row', style: { marginBottom: '6px' } },
        h('span', {}, `${SPORT[g.sport].label}: ${formatKm(g.meters)} km ${g.period === 'week' ? 'por semana' : 'por mês'}`),
        h('button', { class: 'muted', style: { fontSize: '14px', minHeight: '32px' }, onclick: async () => {
          await kvSet('goals', (goals || []).filter((x) => x.id !== g.id)); toast('Meta removida'); rerender();
        } }, 'Remover')),
      h('div', { class: 'bar' }, h('i', { style: { width: `${Math.min(100, p.ratio * 100)}%` } })),
      h('div', { class: 'muted num', style: { fontSize: '13px', marginTop: '4px' } },
        p.ratio >= 1 ? `Meta batida: ${formatKm(p.done)} km` : `${formatKm(p.done)} de ${formatKm(p.target)} km · faltam ${formatKm(p.target - p.done)} km`));
  });

  // backup
  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'hidden', onchange: async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const n = await importAll(await f.text());
      toast(`Importado: ${n.activities} treino(s), ${n.routes} rota(s), ${n.segments} segmento(s)`);
      rerender();
    } catch (err) { toast(err.message || 'Não foi possível ler esse arquivo.'); }
  } });

  el.replaceChildren(
    topbar('Você'),
    h('div', { class: 'section' }, h('div', { class: 'seg' },
      ['run', 'ride'].map((s) => h('button', { class: sport === s ? 'on' : '', onclick: () => { sport = s; rerender(); } }, SPORT[s].label)))),
    card('Últimas 12 semanas', chartBox,
      trend != null ? h('p', { class: 'muted', style: { fontSize: '14px', margin: '8px 0 0' } },
        `Média das últimas 4 semanas: ${formatKm(last4)} km/semana (${trend >= 0 ? '+' : ''}${trend}% em relação às 4 anteriores).`) : null),
    card(`Em ${now.getFullYear()}`, h('div', { class: 'stats cols-2', style: { padding: 0 } },
      stat('Distância', formatKm(year.distance), 'km'), stat('Tempo', formatDuration(year.moving)),
      stat('Treinos', String(year.count)), stat('Altimetria', String(Math.round(year.elev)), 'm'))),
    card('Desde o início', h('div', { class: 'stats cols-2', style: { padding: 0 } },
      stat('Distância', formatKm(ever.distance), 'km'), stat('Treinos', String(ever.count)))),
    card('Recordes pessoais', h('div', { class: 'list' }, recRows)),
    card('Metas', goalRows.length ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '14px' } }, goalRows) : null,
      h('button', { class: 'btn ghost block', onclick: () => addGoal(rerender) }, 'Criar meta')),
    card('Ajustes', h('div', { style: { display: 'flex', flexDirection: 'column', gap: '18px' } },
      toggleRow('Voz a cada km', 'Fala a distância e o ritmo durante o treino.', settings.voice, async (v) => { await saveSettings({ ...settings, voice: v }); settings.voice = v; }),
      toggleRow('Tentar gravar com a tela apagada (experimental)',
        'Toca um áudio quase mudo para o iPhone não congelar o app. Pode não funcionar: faça um teste curto. No fim do treino o app mostra se o GPS parou.',
        settings.darkScreenExperimental, async (v) => { await saveSettings({ ...settings, darkScreenExperimental: v }); settings.darkScreenExperimental = v; }))),
    card('Backup', h('p', { class: 'muted', style: { fontSize: '14px', marginTop: 0 } },
      'Seus treinos ficam só neste iPhone. Exporte de vez em quando e guarde o arquivo (no app Arquivos ou no iCloud Drive).'),
      h('div', { style: { display: 'flex', gap: '10px' } },
        h('button', { class: 'btn', style: { flex: 1 }, onclick: async () => {
          download(`rastro-backup-${new Date().toLocaleDateString('sv-SE')}.json`, await exportAll(), 'application/json');
        } }, 'Exportar'),
        h('button', { class: 'btn ghost', style: { flex: 1 }, onclick: () => fileInput.click() }, 'Importar')),
      fileInput),
  );
}

export default { mount: (el) => render(el) };
