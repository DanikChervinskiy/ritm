// Состояние интерфейса (не сохраняется) и общие куски разметки.
import { today, icon, esc, weekDays, WD_SHORT, fmtLongDate } from './util.js';
import { status, isDue } from './logic.js';

export const ui = {
  route: 'today',
  selDay: today(),
  goalsHorizon: 'day',
  goalsDay: today(),
  habitSel: null,
  habitEdit: null,
  bodyMetric: 'weight',
  bodyPeriod: 30,
  bodyForm: false,
  goalForm: false
};

let renderFn = () => {};
export function setRenderer(fn) { renderFn = fn; }
export function rerender() { renderFn(); }

export function header(title, label, right = '', { back = null } = {}) {
  // Назад — слева, бургер-меню — справа (меню выезжает справа).
  const left = back ? `<a class="icon-btn" href="${back}" aria-label="Назад">${icon('back')}</a>` : '';
  const burger = back ? '' : `<button class="icon-btn burger" data-action="openMenu" aria-label="Открыть меню">${icon('menu')}</button>`;
  return `<header class="header">
    ${left}
    <div class="titles">${label ? `<span class="label">${esc(label)}</span>` : ''}<h1>${esc(title)}</h1></div>
    ${right}${burger}
  </header>`;
}

// Кнопка привычки с тремя состояниями. Тап — выполнено/снять,
// двойной тап или удержание (на компьютере — правый клик) — частично.
export function habitBtn(h, day, st) {
  const pressed = st === 'done' ? 'true' : st === 'partial' ? 'mixed' : 'false';
  const state = st === 'done' ? 'выполнено' : st === 'partial' ? 'выполнено частично' : 'не выполнено';
  return `<button class="check habit-check" data-action="habitTap" data-id="${h.id}" data-day="${day}" aria-pressed="${pressed}"
    aria-label="${esc(h.name)}: ${state}. Нажми — выполнено, двойное нажатие или удержание — частично"><span class="box">${icon('check', 14)}</span></button>`;
}
export function habitIcon(h, size = 36) {
  return `<span class="habit-ic" style="width:${size}px;height:${size}px" aria-hidden="true">${icon(h.icon || 'habits', Math.round(size * 0.5))}</span>`;
}

export function checkBtn(pressed, action, data, label, square = false) {
  const attrs = Object.entries(data).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ');
  return `<button class="check${square ? ' sq' : ''}" data-action="${action}" ${attrs} aria-pressed="${pressed}" aria-label="${esc(label)}"><span class="box">${icon('check', square ? 13 : 14)}</span></button>`;
}

// Кружки недели под названием привычки (настройка «Кружки недели под привычкой», v0.14.0).
export function weekStrip(h, day = today()) {
  const t = today();
  const cells = weekDays(day).map((d, i) => {
    const st = status(h.id, d);
    const cls = st === 'done' ? 'on' : st === 'partial' ? 'part' : !isDue(h, d) ? 'off' : d > t ? 'future' : '';
    const word = st === 'done' ? 'выполнено' : st === 'partial' ? 'частично' : !isDue(h, d) ? 'не по расписанию' : d > t ? 'впереди' : 'не выполнено';
    return `<span class="wk${d === t ? ' today' : ''}" title="${fmtLongDate(d)}: ${word}"><b>${WD_SHORT[i]}</b><i class="${cls}"></i></span>`;
  }).join('');
  return `<span class="week-strip" role="img" aria-label="Неделя: ${weekDays(day).map((d) => { const st = status(h.id, d); return st === 'done' ? '✓' : st === 'partial' ? '½' : '·'; }).join(' ')}">${cells}</span>`;
}
