export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function svg(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstChild;
}

export const ICONS = {
  run: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="4" r="2"/><path d="M6 21l3.5-6 3 2.5V22M8 11l3-3 3.5 3 3 1M11 8l-1.5 6.5"/></svg>',
  ride: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="5.5" cy="17" r="3.5"/><circle cx="18.5" cy="17" r="3.5"/><path d="M5.5 17 9 9h6l3.5 8M9 9l3.5 8L15 9M8 6h3"/></svg>',
  back: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
  plus: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  trophy: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/></svg>',
};

export const SPORT = {
  run: { label: 'Corrida', icon: ICONS.run },
  ride: { label: 'Pedal', icon: ICONS.ride },
};

export function topbar(title, { back, right } = {}) {
  return h('header', { class: 'topbar' },
    back ? h('button', { class: 'back', onclick: () => (typeof back === 'function' ? back() : history.back()) }, svg(ICONS.back), 'Voltar') : h('h1', {}, title),
    back ? h('h1', { style: { fontSize: '17px' } }, title) : null,
    right || h('span', { style: { width: '44px' } }));
}

let toastTimer;
export function toast(msg, ms = 2600) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast', role: 'status' }, msg);
  document.body.append(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), ms);
}

// actions: [{label, value, kind:'primary'|'ghost'|'danger'}] → resolve com value (ou null ao fechar)
export function modal({ title, body, actions = [], dismissable = true }) {
  return new Promise((resolve) => {
    const close = (v) => { back.remove(); resolve(v); };
    const content = typeof body === 'string' ? h('p', {}, body) : body;
    const back = h('div', { class: 'modal-back', onclick: (e) => { if (dismissable && e.target === back) close(null); } },
      h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
        h('h3', {}, title), content,
        h('div', { class: 'actions' }, actions.map((a) =>
          h('button', { class: `btn block ${a.kind === 'ghost' ? 'ghost' : a.kind === 'danger' ? 'danger' : ''}`, onclick: () => close(a.value) }, a.label)))));
    document.body.append(back);
  });
}

export async function promptText(title, value = '', label = 'Nome') {
  const input = h('input', { class: 'input', value, 'aria-label': label });
  const body = h('div', { class: 'field' }, h('label', {}, label), input);
  setTimeout(() => input.focus(), 50);
  const ok = await modal({ title, body, actions: [{ label: 'Salvar', value: true }, { label: 'Cancelar', value: false, kind: 'ghost' }] });
  return ok ? input.value.trim() : null;
}

export function formatDate(ms) {
  const d = new Date(ms);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const day = new Date(d); day.setHours(0, 0, 0, 0);
  const diff = Math.round((today - day) / 864e5);
  const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  if (diff === 0) return `Hoje às ${time}`;
  if (diff === 1) return `Ontem às ${time}`;
  return `${d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })} às ${time}`;
}

export function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

export function stat(label, value, unit) {
  return h('div', { class: 'stat' }, h('div', { class: 'label' }, label),
    h('div', { class: 'value num' }, value, unit ? h('small', {}, unit) : null));
}
