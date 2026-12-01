// Окно создания и правки задачи / цели (с v0.13.0). Открывается кнопкой «Создать задачу»
// на «Главной» и в «Целях», а также нажатием на название задачи.
import { state, commit, uid } from './store.js';
import { ui } from './ui.js';
import { today, periodKey, periodTitle, esc, icon, parseNum, fmtLongDate, toast } from './util.js';
import { categorySelect } from './categories.js';
import { HORIZONS, REPEAT_TEXT, seriesOf, repeatMode, repeatChoices, weekdayOf, parentOptions, materialize, monthDayIn, MONTH_DAY_TEXT } from './logic.js';
import { addDays } from './util.js';

const NOUN = { year: 'цель на год', month: 'цель на месяц', week: 'задача на неделю', day: 'задача на день' };
const cap = (s) => s[0].toUpperCase() + s.slice(1);

// Открыть окно: horizon и day — для новой задачи; id — правка существующей.
export function openSheet({ horizon = 'day', day = today(), id = null } = {}) {
  if (id && !state.goals.some((x) => x.id === id)) commit((s) => materialize(s, id), { render: false }); // будущая копия
  const g = id ? state.goals.find((x) => x.id === id) : null;
  if (id && !g) return;
  const date = g ? (g.horizon === 'day' ? g.period : day) : day;
  ui.sheet = g
    ? { id, horizon: g.horizon, day: date, title: g.title, cat: g.categoryId || '', repeat: repeatMode(g), mday: g.repeatEvery === 'month' ? g.repeatDay : Number(date.slice(8, 10)), target: g.target || '', parentId: g.parentId || '', anim: true }
    : { id: null, horizon, day, title: '', cat: ui.goalNewCat || '', repeat: 'none', mday: Number(day.slice(8, 10)), target: '', parentId: '', anim: true };
  commit(() => {});
  requestAnimationFrame(() => { const t = document.getElementById('sheetTitle'); if (t && !g) t.focus(); });
}
export const sheetOpen = () => !!ui.sheet;

// Перед перерисовкой забираем введённое, чтобы ничего не потерялось.
function grab() {
  const f = document.getElementById('sheetForm');
  const sh = ui.sheet;
  if (!f || !sh) return;
  sh.title = f.title.value;
  sh.cat = f.categoryId.value === '__new' ? sh.cat : f.categoryId.value;
  if (f.date?.value) sh.day = f.date.value;
  sh.target = f.target.value;
  if (f.mday) sh.mday = Number(f.mday.value);
  if (f.parentId) sh.parentId = f.parentId.value;
}

export function goalSheet() {
  const sh = ui.sheet;
  if (!sh) return '';
  const anim = sh.anim; sh.anim = false;
  const hz = sh.horizon;
  const noun = NOUN[hz];
  const isDay = hz === 'day';
  const repeatBlock = isDay
    ? `<div class="field"><span>Повтор</span>
        <div class="rep-grid" role="radiogroup" aria-label="Повтор">${repeatChoices(sh.day).map(([k, n, sub]) => (k === 'month' ? [k, n, MONTH_DAY_TEXT(sh.mday)] : [k, n, sub])).map(([k, n, sub]) => `
          <button type="button" role="radio" aria-checked="${sh.repeat === k}" data-action="sheetRepeat" data-v="${k}"><b>${n}</b><span>${esc(sub)}</span></button>`).join('')}</div></div>
      ${sh.repeat === 'month' ? `<label class="field"><span>День месяца</span>
        <select class="input" name="mday" data-change="sheetMday">
          <optgroup label="Конец месяца">${[-1, -2, -3].map((v) => `<option value="${v}" ${sh.mday === v ? 'selected' : ''}>${v === -1 ? 'Последний день' : v === -2 ? 'Предпоследний день' : 'За 2 дня до конца'}</option>`).join('')}</optgroup>
          <optgroup label="Число">${Array.from({ length: 31 }, (_, i) => i + 1).map((v) => `<option value="${v}" ${sh.mday === v ? 'selected' : ''}>${v}-е число</option>`).join('')}</optgroup>
        </select></label>
        <span class="small muted" style="margin-top:-4px">${esc(monthHint(sh.mday, sh.day))}</span>` : ''}`
    : `<div class="list-row" style="border:0;padding:0;min-height:44px"><div class="grow stack" style="gap:1px"><span style="font-weight:500">Повторять ${REPEAT_TEXT[hz]}</span><span class="small muted">${sh.repeat !== 'none' ? 'выполнил — в следующем периоде появится снова' : 'одноразовая'}</span></div>
        <button type="button" class="switch" role="switch" aria-checked="${sh.repeat !== 'none'}" aria-label="Повторять ${REPEAT_TEXT[hz]}" data-action="sheetRepeat" data-v="${sh.repeat !== 'none' ? 'none' : 'every'}"><span></span></button></div>`;
  const parents = parentOptions(hz, sh.day);
  const parentName = HORIZONS.find((h) => h.id === HORIZONS.find((x) => x.id === hz).parent)?.name.toLowerCase();
  const more = sh.target || sh.parentId || ui.sheetMore;
  return `<div class="sheet-wrap${anim ? ' anim' : ''}">
    <form class="sheet" id="sheetForm" data-submit="sheetSave" role="dialog" aria-modal="true" aria-label="${sh.id ? 'Изменить' : 'Новая'} ${noun}">
      <div class="sheet-grip" aria-hidden="true"></div>
      <div class="row between"><h2>${sh.id ? 'Изменить' : 'Новая ' + noun}</h2>
        <button type="button" class="icon-btn" data-action="sheetClose" aria-label="Закрыть">${icon('close', 18)}</button></div>
      <label class="field"><span>Название</span><input class="input" id="sheetTitle" name="title" value="${esc(sh.title)}" placeholder="${cap(noun)}…" required autocomplete="off" maxlength="200"></label>
      ${isDay
        ? `<label class="field"><span>Дата</span><input class="input" type="date" name="date" value="${sh.day}" required data-change="sheetDate"></label>
           <span class="small muted" style="margin-top:-4px">${fmtLongDate(sh.day)}</span>`
        : `<div class="field"><span>Период</span><div class="input" style="display:flex;align-items:center">${esc(periodTitle(hz, sh.day))}</div></div>`}
      <label class="field"><span>Категория</span>${categorySelect('goal', sh.cat || '')}</label>
      ${repeatBlock}
      <details ${more ? 'open' : ''} data-toggle="sheetMore">
        <summary class="small muted" style="cursor:pointer">Число и связь с целью</summary>
        <div class="grid2" style="margin-top:10px">
          <label class="field"><span>Цель в числах (необязательно)</span><input class="input" name="target" inputmode="numeric" value="${esc(sh.target)}" placeholder="например, 24"></label>
          ${parentName ? `<label class="field"><span>Часть цели (${parentName})</span>
            <select class="input" name="parentId" ${parents.length ? '' : 'disabled'}><option value="">без связи</option>${parents.map((p) => `<option value="${p.id}" ${p.id === sh.parentId ? 'selected' : ''}>${esc(p.title)}</option>`).join('')}</select></label>` : ''}
        </div>
      </details>
      <button class="btn block">${sh.id ? 'Сохранить' : 'Создать'}</button>
    </form>
  </div>`;
}

// Первый день серии: выбранная дата или ближайший подходящий день после неё.
function firstMonthDay(rd, from) {
  for (let d = from, i = 0; i < 370; i++, d = addDays(d, 1)) if (Number(d.slice(8, 10)) === monthDayIn(rd, d)) return d;
  return from;
}
function monthHint(rd, day) {
  const first = firstMonthDay(rd, day);
  const why = rd > 28 ? ` В месяце, где меньше ${rd} дней, — в последний день.` : rd < 0 ? ' Учитывается длина месяца: в феврале — тоже конец месяца.' : '';
  return `Первый раз — ${fmtLongDate(first).toLowerCase()}.${why}`;
}

function close() { ui.sheet = null; commit(() => {}); }

export const sheetActions = {
  sheetClose: close,
  sheetRepeat(el) { grab(); ui.sheet.repeat = el.dataset.v; commit(() => {}); },
  sheetMday(el) { grab(); commit(() => {}); },
  sheetDate(el) { grab(); if (el.value) ui.sheet.day = el.value; commit(() => {}); },
  sheetSave(form) {
    grab();
    const sh = ui.sheet;
    const title = sh.title.trim();
    if (!title) return;
    const hz = sh.horizon;
    let day = hz === 'day' ? (sh.day || today()) : sh.day;
    if (hz === 'day' && sh.repeat === 'month') day = firstMonthDay(sh.mday, day); // сдвинуть на нужное число
    const period = periodKey(hz, day);
    const t = parseNum(String(sh.target || ''));
    const target = t && t > 0 ? Math.round(t) : null;
    const cat = sh.cat && sh.cat !== '__new' ? sh.cat : null;
    const parentId = sh.parentId || null;
    const mode = sh.repeat;
    // Поля повтора для одной цели.
    const applyRepeat = (x) => {
      delete x.repeatEvery; delete x.repeatDay;
      if (mode === 'none') { delete x.repeat; return; }
      x.repeat = true;
      if (hz === 'day' && mode === 'week') { x.repeatEvery = 'week'; x.repeatDay = weekdayOf(day); }
      if (hz === 'day' && mode === 'month') { x.repeatEvery = 'month'; x.repeatDay = sh.mday; }
    };
    if (sh.id) {
      commit((s) => {
        const g = s.goals.find((x) => x.id === sh.id);
        if (!g) return;
        g.title = title; g.target = target; g.period = period; g.parentId = parentId;
        if (cat) g.categoryId = cat; else delete g.categoryId;
        // Повтор — общий для всей серии (иначе выключенная копия пересоздалась бы).
        for (const x of s.goals) if (x.horizon === g.horizon && seriesOf(x) === seriesOf(g)) applyRepeat(x);
      });
      toast('Сохранено');
    } else {
      ui.goalNewCat = cat;
      const g = { id: uid(), title, horizon: hz, period, target, current: 0, done: false, parentId, created: Date.now(), ...(cat ? { categoryId: cat } : {}) };
      applyRepeat(g);
      commit((s) => s.goals.push(g));
      toast(hz === 'day' && day !== today() ? `Задача на ${fmtLongDate(day).toLowerCase()}` : 'Создано');
    }
    close();
  }
};

// Нажатие на затемнение вокруг окна — закрыть.
document.addEventListener('click', (e) => { if (ui.sheet && e.target.classList?.contains('sheet-wrap')) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ui.sheet) close(); });
