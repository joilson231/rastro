import { h, SPORT, topbar, toast, modal, formatDate } from './dom.js';
import { getActivity, listActivities } from '../data/db.js';
import { getSummary, activityAchievements } from '../core/records.js';
import { simplifyTrack } from '../core/geo.js';
import { fitRoute, hitSticker } from '../core/card.js';
import { formatDuration, formatKm, formatPace, formatSpeed } from '../core/format.js';

const W = 1080, H = 1920;
const GREEN = '#39ff14';
const FONT = '-apple-system, "SF Pro Display", "Segoe UI", Roboto, sans-serif';

const EMOJIS = ['🔥', '💪', '🏆', '⚡', '🚀', '😤', '🥵', '👟', '🚴', '💚', '😎', '👑', '🎯', '🌅', '🌙', '🥇'];
const TEXTS = ['BORA!', 'TÁ PAGO', 'ENTREGUEI', 'PR!', 'SEM DESCULPAS', 'NO PAIN NO GAIN', 'FOCO', 'DIA DE TREINO'];

const TEMPLATES = [
  { key: 'neon', label: 'Story neon' },
  { key: 'sticker', label: 'Adesivo' },
  { key: 'photo', label: 'Com foto' },
];

let state = null;

// ---------- desenho ----------
function font(weight, size) { return `${weight} ${size}px ${FONT}`; }

function drawRoute(ctx, xy, { glow = true, width = 14 } = {}) {
  if (xy.length < 2) return;
  const path = () => { ctx.beginPath(); xy.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); };
  ctx.save();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (glow) {
    ctx.shadowColor = GREEN; ctx.shadowBlur = 60;
    ctx.strokeStyle = 'rgba(57,255,20,0.55)'; ctx.lineWidth = width + 10; path(); ctx.stroke();
    ctx.shadowBlur = 25;
  }
  ctx.strokeStyle = GREEN; ctx.lineWidth = width; path(); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = width / 4; path(); ctx.stroke();
  // início (anel) e fim (ponto)
  const a = xy[0], b = xy[xy.length - 1];
  ctx.fillStyle = '#000'; ctx.strokeStyle = GREEN; ctx.lineWidth = 8;
  ctx.beginPath(); ctx.arc(a.x, a.y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = GREEN; ctx.shadowColor = GREEN; ctx.shadowBlur = 30;
  ctx.beginPath(); ctx.arc(b.x, b.y, 22, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function statsList(a, s) {
  const isRun = a.sport === 'run';
  return isRun
    ? [['Ritmo', `${formatPace(s.avgPace)}/km`], ['Tempo', formatDuration(s.moving)], ['Altimetria', `${Math.round(s.elevGain)} m`]]
    : [['Vel. média', `${formatSpeed(s.avgSpeed)} km/h`], ['Tempo', formatDuration(s.moving)], ['Altimetria', `${Math.round(s.elevGain)} m`]];
}

function drawBigDistance(ctx, s, x, y, { align = 'left', glow = true, size = 250 } = {}) {
  const num = formatKm(s.distance);
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.font = font(900, size);
  const nw = ctx.measureText(num).width;
  ctx.font = font(800, size * 0.32);
  const uw = ctx.measureText(' km').width;
  const total = nw + uw;
  const x0 = align === 'center' ? x - total / 2 : x;
  ctx.font = font(900, size);
  if (glow) { ctx.shadowColor = GREEN; ctx.shadowBlur = 50; }
  ctx.fillStyle = GREEN;
  ctx.fillText(num, x0, y);
  ctx.shadowBlur = 0;
  ctx.font = font(800, size * 0.32);
  ctx.fillStyle = '#fff';
  ctx.fillText(' km', x0 + nw, y);
  ctx.restore();
}

function drawStatsRow(ctx, items, x, y, width, { center = false } = {}) {
  const col = width / items.length;
  items.forEach(([label, value], i) => {
    const cx = center ? x + col * i + col / 2 : x + col * i;
    ctx.textAlign = center ? 'center' : 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = font(600, 36);
    ctx.fillText(label, cx, y);
    ctx.fillStyle = '#fff'; ctx.font = font(800, 60);
    ctx.fillText(value, cx, y + 78);
  });
  ctx.textAlign = 'left';
}

function drawBadge(ctx, text, x, y, { center = false } = {}) {
  ctx.save();
  ctx.font = font(800, 40);
  const w = ctx.measureText(text).width + 64, hh = 76;
  const x0 = center ? x - w / 2 : x;
  ctx.fillStyle = GREEN; ctx.shadowColor = GREEN; ctx.shadowBlur = 30;
  roundRect(ctx, x0, y, w, hh, hh / 2); ctx.fill();
  ctx.shadowBlur = 0; ctx.fillStyle = '#000'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x0 + 32, y + hh / 2 + 2);
  ctx.restore();
}

function drawBrand(ctx, x, y, { center = false, color = '#fff' } = {}) {
  ctx.save();
  ctx.font = font(900, 46);
  const tw = ctx.measureText('Rastro').width;
  const x0 = center ? x - (tw + 70) / 2 : x;
  ctx.strokeStyle = GREEN; ctx.lineWidth = 7; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x0 + 6, y + 4); ctx.lineTo(x0 + 22, y - 18); ctx.lineTo(x0 + 34, y - 6); ctx.lineTo(x0 + 50, y - 30); ctx.stroke();
  ctx.fillStyle = GREEN; ctx.beginPath(); ctx.arc(x0 + 52, y - 32, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color; ctx.textBaseline = 'alphabetic';
  ctx.fillText('Rastro', x0 + 70, y);
  ctx.restore();
}

function roundRect(ctx, x, y, w, hh, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + hh, r); ctx.arcTo(x + w, y + hh, x, y + hh, r);
  ctx.arcTo(x, y + hh, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function badgeText(st) {
  const best = st.ach.find((x) => x.rank === 1);
  if (best) return `🏆 Recorde pessoal · ${best.label}`;
  const second = st.ach.find((x) => x.rank === 2);
  return second ? `🥈 2º melhor · ${second.label}` : null;
}

function drawNeon(ctx, st) {
  const { a, s } = st;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 760, 50, W / 2, 760, 900);
  g.addColorStop(0, 'rgba(57,255,20,0.22)'); g.addColorStop(0.5, 'rgba(57,255,20,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // linhas de velocidade
  ctx.save(); ctx.strokeStyle = 'rgba(57,255,20,0.07)'; ctx.lineWidth = 3;
  for (let i = -6; i < 14; i++) { ctx.beginPath(); ctx.moveTo(i * 120, 0); ctx.lineTo(i * 120 + 700, H); ctx.stroke(); }
  ctx.restore();

  // cabeçalho
  ctx.fillStyle = GREEN; ctx.beginPath(); ctx.arc(110, 196, 40, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#000'; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(92, 198); ctx.lineTo(106, 212); ctx.lineTo(130, 182); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = font(900, 76); ctx.textAlign = 'left';
  ctx.fillText(a.sport === 'run' ? 'Corrida concluída' : 'Pedal concluído', 175, 222);
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = font(600, 38);
  ctx.fillText(`${a.name} · ${formatDate(a.start)}`, 72, 300);

  drawRoute(ctx, fitRoute(st.route, { x: 40, y: 340, w: W - 80, h: 820 }, 70), { width: 16 });

  drawBigDistance(ctx, s, 72, 1420, { size: 250 });
  drawStatsRow(ctx, statsList(a, s), 72, 1520, W - 144);
  const b = badgeText(st);
  if (b) drawBadge(ctx, b, 72, 1680);
  drawBrand(ctx, W - 72 - 230, 1840);
}

function drawStickerTemplate(ctx, st) {
  const { a, s } = st;
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 24;
  drawRoute(ctx, fitRoute(st.route, { x: 140, y: 420, w: W - 280, h: 640 }, 40), { width: 16 });
  ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 20;
  drawBigDistance(ctx, s, W / 2, 1310, { align: 'center', size: 220, glow: false });
  drawStatsRow(ctx, statsList(a, s), 90, 1410, W - 180, { center: true });
  drawBrand(ctx, W / 2, 1640, { center: true });
  ctx.restore();
}

function drawPhoto(ctx, st) {
  const { a, s, photo } = st;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  if (photo) {
    const k = Math.max(W / photo.width, H / photo.height);
    const pw = photo.width * k, ph = photo.height * k;
    ctx.drawImage(photo, (W - pw) / 2, (H - ph) / 2, pw, ph);
  } else {
    ctx.fillStyle = '#121212'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.font = font(700, 48); ctx.textAlign = 'center';
    ctx.fillText('Toque em "Escolher foto"', W / 2, 700); ctx.textAlign = 'left';
  }
  const top = ctx.createLinearGradient(0, 0, 0, 420);
  top.addColorStop(0, 'rgba(0,0,0,0.65)'); top.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = top; ctx.fillRect(0, 0, W, 420);
  const bot = ctx.createLinearGradient(0, H - 1050, 0, H);
  bot.addColorStop(0, 'rgba(0,0,0,0)'); bot.addColorStop(0.45, 'rgba(0,0,0,0.6)'); bot.addColorStop(1, 'rgba(0,0,0,0.9)');
  ctx.fillStyle = bot; ctx.fillRect(0, H - 1050, W, 1050);

  ctx.fillStyle = '#fff'; ctx.font = font(900, 64);
  ctx.fillText(a.sport === 'run' ? 'Corrida concluída ✓' : 'Pedal concluído ✓', 72, 190);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = font(600, 36);
  ctx.fillText(formatDate(a.start), 72, 250);

  ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 20;
  drawRoute(ctx, fitRoute(st.route, { x: 560, y: 930, w: 460, h: 420 }, 20), { width: 12 });
  ctx.restore();
  drawBigDistance(ctx, s, 72, 1520, { size: 210 });
  drawStatsRow(ctx, statsList(a, s), 72, 1610, W - 144);
  drawBrand(ctx, W - 72 - 230, 1850);
  const b = badgeText(st);
  if (b) drawBadge(ctx, b, 72, 1300 - 76);
}

function measureSticker(ctx, sk) {
  if (sk.kind === 'emoji') { const size = 170 * sk.scale; sk.w = size; sk.h = size; return; }
  ctx.font = font(900, 64 * sk.scale);
  sk.w = ctx.measureText(sk.value).width + 64 * sk.scale; sk.h = 64 * sk.scale * 1.7;
}

function drawSticker(ctx, sk, selected) {
  measureSticker(ctx, sk);
  ctx.save();
  ctx.translate(sk.x, sk.y);
  if (sk.kind === 'emoji') {
    ctx.font = `${170 * sk.scale}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sk.value, 0, 8 * sk.scale);
  } else {
    ctx.rotate(-0.08);
    ctx.fillStyle = GREEN; ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 20;
    roundRect(ctx, -sk.w / 2, -sk.h / 2, sk.w, sk.h, 18 * sk.scale); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#000'; ctx.font = font(900, 64 * sk.scale); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(sk.value, 0, 4 * sk.scale);
  }
  ctx.restore();
  if (selected) {
    ctx.save(); ctx.setLineDash([16, 12]); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4;
    ctx.strokeRect(sk.x - sk.w / 2 - 12, sk.y - sk.h / 2 - 12, sk.w + 24, sk.h + 24); ctx.restore();
  }
}

function draw(withSelection = true) {
  const st = state, ctx = st.ctx;
  if (st.template === 'neon') drawNeon(ctx, st);
  else if (st.template === 'sticker') drawStickerTemplate(ctx, st);
  else drawPhoto(ctx, st);
  st.stickers.forEach((sk, i) => drawSticker(ctx, sk, withSelection && i === st.selected));
}

// gera o PNG sem a moldura de seleção
function renderBlob() {
  return new Promise((resolve) => {
    draw(false);
    state.canvas.toBlob((b) => { draw(true); resolve(b); }, 'image/png');
  });
}

let blobTimer = null;
function refreshFile() {
  state.file = null;
  clearTimeout(blobTimer);
  blobTimer = setTimeout(async () => {
    const b = await renderBlob();
    if (state && b) state.file = new File([b], 'rastro-treino.png', { type: 'image/png' });
  }, 250);
}

function redraw() { draw(true); refreshFile(); }

// ---------- tela ----------
export default {
  async mount(el, [id]) {
    const a = await getActivity(id);
    if (!a) { location.hash = '#/inicio'; return; }
    const all = await listActivities();
    const s = getSummary(a);
    const canvas = h('canvas', { width: W, height: H, class: 'share-canvas', 'aria-label': 'Prévia da imagem' });
    state = {
      a, s, canvas, ctx: canvas.getContext('2d'),
      route: simplifyTrack(a.points.filter((p) => !p.filled), 5, 600),
      ach: activityAchievements(a, all.map((m) => (m.id === a.id ? a : m))),
      template: 'neon', photo: null, stickers: [], selected: -1, file: null,
    };
    document.body.classList.add('fullscreen');

    // arrastar figurinhas
    let drag = null;
    const toCanvas = (e) => { const r = canvas.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H }; };
    canvas.addEventListener('pointerdown', (e) => {
      const p = toCanvas(e);
      const i = hitSticker(state.stickers, p.x, p.y);
      state.selected = i;
      if (i >= 0) { drag = { dx: p.x - state.stickers[i].x, dy: p.y - state.stickers[i].y }; canvas.setPointerCapture(e.pointerId); }
      renderControls(); draw(true);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!drag || state.selected < 0) return;
      const p = toCanvas(e), sk = state.stickers[state.selected];
      sk.x = Math.max(0, Math.min(W, p.x - drag.dx)); sk.y = Math.max(0, Math.min(H, p.y - drag.dy));
      draw(true);
    });
    const end = () => { if (drag) { drag = null; refreshFile(); } };
    canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

    const photoInput = h('input', { type: 'file', accept: 'image/*', class: 'hidden', onchange: (e) => {
      const f = e.target.files[0]; if (!f) return;
      const img = new Image();
      img.onload = () => { state.photo = img; redraw(); renderControls(); };
      img.onerror = () => toast('Não foi possível abrir essa foto.');
      img.src = URL.createObjectURL(f);
    } });

    const controls = h('div', { class: 'share-controls' });
    function addSticker(kind, value) {
      state.stickers.push({ kind, value, x: W / 2 + (Math.random() - 0.5) * 200, y: 700 + (Math.random() - 0.5) * 300, scale: 1, w: 0, h: 0 });
      state.selected = state.stickers.length - 1;
      redraw(); renderControls();
    }
    function renderControls() {
      const sel = state.stickers[state.selected];
      controls.replaceChildren(...[
        h('div', { class: 'seg' }, TEMPLATES.map((t) => h('button', { class: state.template === t.key ? 'on' : '', onclick: () => { state.template = t.key; redraw(); renderControls(); } }, t.label))),
        state.template === 'photo' ? h('button', { class: 'btn ghost block', style: { marginTop: '10px' }, onclick: () => photoInput.click() }, state.photo ? 'Trocar foto' : 'Escolher foto') : null,
        state.template === 'sticker' ? h('p', { class: 'muted', style: { fontSize: '13px', margin: '8px 0 0' } }, 'Fundo transparente: toque em "Copiar adesivo", abra um story no Instagram e cole por cima da sua foto ou vídeo.') : null,
        sel ? h('div', { class: 'sticker-tools' },
          h('span', { class: 'muted' }, 'Figurinha:'),
          h('button', { class: 'btn ghost', 'aria-label': 'Diminuir', onclick: () => { sel.scale = Math.max(0.4, sel.scale - 0.2); redraw(); } }, '−'),
          h('button', { class: 'btn ghost', 'aria-label': 'Aumentar', onclick: () => { sel.scale = Math.min(3, sel.scale + 0.2); redraw(); } }, '+'),
          h('button', { class: 'btn danger', onclick: () => { state.stickers.splice(state.selected, 1); state.selected = -1; redraw(); renderControls(); } }, 'Remover'))
          : h('div', { class: 'muted', style: { fontSize: '13px', margin: '12px 0 6px' } }, 'Toque numa figurinha para colocar. Arraste na imagem para mudar de lugar.'),
        h('div', { class: 'sticker-tray' },
          EMOJIS.map((e) => h('button', { class: 'emoji', onclick: () => addSticker('emoji', e) }, e)),
          TEXTS.map((t) => h('button', { class: 'txt', onclick: () => addSticker('text', t) }, t))),
      ].filter(Boolean));
      updateActions();
    }

    async function share() {
      const file = state.file || new File([await renderBlob()], 'rastro-treino.png', { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        try { await navigator.share({ files: [file] }); } catch (e) { if (e.name !== 'AbortError') showImage(file); }
      } else showImage(file);
    }
    async function copySticker() {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': renderBlob() })]);
        toast('Adesivo copiado! Abra um story no Instagram e cole.');
      } catch { toast('Não deu para copiar. Use "Compartilhar" e salve a imagem.'); }
    }
    function showImage(file) {
      const url = URL.createObjectURL(file);
      modal({
        title: 'Salvar imagem',
        body: h('div', {}, h('p', {}, 'Toque e segure na imagem e escolha "Salvar em Fotos".'),
          h('img', { src: url, alt: 'Imagem do treino', style: { width: '100%', borderRadius: '12px', background: '#222' } })),
        actions: [{ label: 'Fechar', value: true, kind: 'ghost' }],
      });
    }

    const actions = h('div', { class: 'share-actions' });
    function updateActions() {
      actions.replaceChildren(...[
        state.template === 'sticker' && window.ClipboardItem ? h('button', { class: 'btn ghost', onclick: copySticker }, 'Copiar adesivo') : null,
        h('button', { class: 'btn', style: { flex: 1 }, onclick: share }, 'Compartilhar'),
      ].filter(Boolean));
    }

    el.replaceChildren(
      topbar(a.sport === 'run' ? 'Compartilhar corrida' : 'Compartilhar pedal', { back: () => { location.hash = `#/treino/${id}`; } }),
      h('div', { class: 'share-stage' }, canvas),
      controls, photoInput, actions);
    renderControls();
    redraw();
  },
  unmount() { state = null; document.body.classList.remove('fullscreen'); },
};
