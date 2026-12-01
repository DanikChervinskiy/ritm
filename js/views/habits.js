import { state, commit, uid } from '../store.js';
import { ui, header, habitIcon, weekStrip } from '../ui.js';
import { today, addDays, weekStart, weekDays, esc, icon, fmtLongDate, plural, HABIT_ICONS, guessIcon } from '../util.js';
import { renderSortable, categorySelect } from '../categories.js';
import { status, cycleStatus, streak, bestStreak, rate, overallRate, isDue, hasDays, daysLabel, WD_NAMES } from '../logic.js';

const WEEKS = 15;
const ICON_NAMES = { habits: 'галочка', book: 'книга', water: 'вода', gym: 'зал', run: 'бег', walk: 'ходьба', bike: 'велосипед', phoneoff: 'без телефона', phone: 'звонок', sun: 'утро', moon: 'вечер', bed: 'сон', cross: 'вера', globe: 'язык', leaf: 'спокойствие', apple: 'питание', pill: 'витамины', music: 'музыка', code: 'код', money: 'деньги', heart: 'здоровье', pen: 'запись', broom: 'уборка', flame: 'огонь', star: 'звезда', clock: 'время' };

export function render() {
  const habits = state.habits.filter((h) => !h.archived);
  if (!ui.habitSel || !habits.find((h) => h.id === ui.habitSel)) ui.habitSel = habits[0]?.id || null;
  const sel = habits.find((h) => h.id === ui.habitSel);
  const t = today();

  const r30 = overallRate(30);
  const rPrev = overallRate(30, 30);
  const best = habits.reduce((m, h) => Math.max(m, bestStreak(h.id)), 0);
  const delta = r30 != null && rPrev != null ? Math.round((r30 - rPrev) * 100) : null;

  let heat = '';
  if (sel) {
    const start = addDays(weekStart(t), -7 * (WEEKS - 1));
    const cells = [];
    for (let i = 0; i < WEEKS * 7; i++) {
      const d = addDays(start, i);
      const future = d > t;
      const st = future ? null : status(sel.id, d);
      const off = !isDue(sel, d) ? ' off' : '';
      cells.push(future
        ? `<button class="future" disabled aria-hidden="true" tabindex="-1"></button>`
        : `<button class="${st === 'done' ? 'on' : st === 'partial' ? 'part' : ''}${off}${d === t ? ' today' : ''}" data-action="heatToggle" data-day="${d}" aria-pressed="${st === 'done' ? 'true' : st === 'partial' ? 'mixed' : 'false'}" aria-label="${fmtLongDate(d)}${st === 'done' ? ', выполнено' : st === 'partial' ? ', частично' : ''}"></button>`);
    }
    heat = `<div class="heat" style="grid-template-columns:repeat(${WEEKS},minmax(0,1fr))">${cells.join('')}</div>`;
  }

  const chips = habits.map((h) => `<button class="chip row" style="gap:6px" data-action="pickHabit" data-id="${h.id}" aria-pressed="${h.id === ui.habitSel}">${icon(h.icon || 'habits', 15)}${esc(h.name)}</button>`).join('');
  const wd = weekDays(t);
  const below = !!state.settings.weekDots;
  const rows = renderSortable(habits, 'habit', (h) => {
    const dots = wd.map((d) => { const st = status(h.id, d); return `<i class="${st === 'done' ? 'on' : st === 'partial' ? 'part' : !isDue(h, d) ? 'off' : d > t ? 'future' : ''}"></i>`; }).join('');
    const s = streak(h.id);
    return `<div class="list-row sort-row" data-sort-item="${h.id}">
      ${habitIcon(h, 32)}
      <div class="grow stack" style="gap:1px;min-width:0"><span style="font-weight:600;overflow-wrap:anywhere;line-height:1.25">${esc(h.name)}</span>
        <span class="small muted">${s ? `серия ${s} ${plural(s, 'день', 'дня', 'дней')}` : 'нет серии'} · ${hasDays(h) ? daysLabel(h) : h.perWeek < 7 ? h.perWeek + '× в неделю' : 'каждый день'}</span>${below ? weekStrip(h, t) : ''}</div>
      ${below ? '' : `<div class="dots" aria-label="Эта неделя">${dots}</div>`}
      <span style="width:40px;text-align:right;font-weight:600;font-size:13px">${Math.round(rate(h.id) * 100)}%</span>
      <button class="icon-btn" style="width:36px;height:36px;border:0;background:transparent" data-action="editHabit" data-id="${h.id}" aria-label="Изменить: ${esc(h.name)}">${icon('next', 16)}</button>
    </div>`;
  }, 'habits');

  const edit = state.habits.find((h) => h.id === ui.habitEdit);
  if (edit && !ui.habitDays) ui.habitDays = [...(edit.days || [])];
  const editDays = ui.habitDays || [];
  const editForm = edit ? `
    <form class="card" data-submit="saveHabit" aria-label="Изменить привычку">
      <div class="row between"><h2>Привычка</h2><button type="button" class="icon-btn" data-action="closeEdit" aria-label="Закрыть">${icon('close', 18)}</button></div>
      <label class="field"><span>Название</span><input class="input" name="name" value="${esc(edit.name)}" required></label>
      <div class="field"><span>Иконка</span>
        <div class="icon-grid" role="radiogroup" aria-label="Иконка">${HABIT_ICONS.map((ic) => `<button type="button" role="radio" aria-checked="${(ui.habitIcon || edit.icon || 'habits') === ic}" aria-pressed="${(ui.habitIcon || edit.icon || 'habits') === ic}" aria-label="Иконка: ${ICON_NAMES[ic] || ic}" data-action="pickIcon" data-ic="${ic}">${icon(ic, 20)}</button>`).join('')}</div></div>
      <label class="field"><span>Категория</span>${categorySelect('habit', edit.categoryId || '')}</label>
      <div class="field"><span>Дни недели</span>
        <div class="row" style="gap:6px;flex-wrap:wrap" role="group" aria-label="Дни недели">${WD_NAMES.map((n, i) => `<button type="button" class="chip" data-action="pickDay" data-d="${i + 1}" aria-pressed="${editDays.includes(i + 1)}">${n}</button>`).join('')}</div>
        <span class="small muted">${editDays.length && editDays.length < 7 ? 'Привычка только в эти дни: в остальные её нет на «Сегодня» и в статистике.' : 'Не выбрано — привычка на каждый день.'}</span></div>
      <label class="field" ${editDays.length && editDays.length < 7 ? 'hidden' : ''}><span>Сколько раз в неделю</span>
        <select class="input" name="perWeek">${[7, 6, 5, 4, 3, 2, 1].map((n) => `<option value="${n}" ${n === edit.perWeek ? 'selected' : ''}>${n === 7 ? 'Каждый день' : n + ' ' + plural(n, 'раз', 'раза', 'раз')}</option>`).join('')}</select></label>
      <div class="row"><button class="btn grow">Сохранить</button><button type="button" class="btn danger" data-action="deleteHabit" data-id="${edit.id}">${icon('trash', 16)}Удалить</button></div>
    </form>` : '';

  return `
  ${header('Привычки', 'Статистика', `<button class="icon-btn round ink" data-action="focusNewHabit" aria-label="Добавить привычку">${icon('plus')}</button>`)}
  <div class="grid3">
    <div class="card" style="gap:2px;padding:14px 12px"><span class="big">${r30 == null ? '—' : Math.round(r30 * 100) + '%'}</span><span class="small muted">за 30 дней</span></div>
    <div class="card" style="gap:2px;padding:14px 12px"><span class="big row" style="gap:4px">${best}<span style="color:var(--accent)">${icon('flame', 16)}</span></span><span class="small muted">лучшая серия</span></div>
    <div class="card" style="gap:2px;padding:14px 12px"><span class="big">${delta == null ? '—' : (delta > 0 ? '+' : '') + delta + '%'}</span><span class="small muted">к прошлым 30 дням</span></div>
  </div>
  ${editForm}
  <div class="grid-desk">
    ${sel ? `<section class="card" aria-label="Карта выполнения">
      <div class="chips">${chips}</div>
      <div class="row between"><span style="font-weight:600">${esc(sel.name)}</span><span class="small muted">${Math.round(rate(sel.id, WEEKS * 7) * 100)}%</span></div>
      ${heat}
      <div class="row between small muted mono"><span>${WEEKS} недель назад</span><span>сегодня</span></div>
      <span class="small muted">Нажатие на клетку: выполнено → частично → пусто. Вся история — в разделе <a href="#/stats">Статистика</a>.</span>
    </section>` : ''}
    <section class="card" aria-label="Все привычки" style="gap:0">
      <div class="row between" style="padding-bottom:6px"><span class="label">Эта неделя</span>${below ? '' : '<span class="mono small muted">П В С Ч П С В</span>'}</div>
      ${habits.length ? rows : '<div class="empty">Добавь первую привычку ниже</div>'}
      ${habits.length > 1 ? '<span class="small muted" style="padding:8px 0 0">Зажми привычку и перетащи — можно и в другую категорию.</span>' : ''}
      <form class="stack" data-submit="addHabit" style="gap:8px;margin-top:8px">
        <div class="addbar" style="background:var(--card-2)">
          <label class="sr-only" for="newHabit">Новая привычка</label>
          <input id="newHabit" name="name" placeholder="Новая привычка…" autocomplete="off">
          <button class="icon-btn round ink" aria-label="Добавить привычку" style="width:36px;height:36px">${icon('plus', 16)}</button>
        </div>
        <label class="field"><span>Категория новой привычки</span>${categorySelect('habit', ui.habitNewCat || '', { name: 'categoryId', id: 'newHabitCat' })}</label>
      </form>
    </section>
  </div>`;
}

export const actions = {
  pickHabit(el) { ui.habitSel = el.dataset.id; commit(() => {}); },
  heatToggle(el) { commit((s) => cycleStatus(s, ui.habitSel, el.dataset.day)); },
  pickIcon(el) {
    ui.habitIcon = el.dataset.ic;
    el.parentElement.querySelectorAll('button').forEach((b) => { const on = b === el; b.setAttribute('aria-pressed', on); b.setAttribute('aria-checked', on); });
  },
  pickDay(el) {
    const d = Number(el.dataset.d);
    const cur = ui.habitDays || [];
    ui.habitDays = cur.includes(d) ? cur.filter((x) => x !== d) : [...cur, d].sort();
    commit(() => {});
  },
  focusNewHabit() { document.getElementById('newHabit')?.focus(); },
  addHabit(form) {
    const name = form.name.value.trim();
    if (!name) return;
    const id = uid();
    const cat = form.categoryId.value && form.categoryId.value !== '__new' ? form.categoryId.value : null;
    ui.habitNewCat = cat; // следующая привычка — в ту же категорию
    commit((s) => s.habits.push({ id, name, icon: guessIcon(name), perWeek: 7, created: today(), ...(cat ? { categoryId: cat } : {}) }));
    ui.habitSel = id;
    requestAnimationFrame(() => document.getElementById('newHabit')?.focus());
  },
  editHabit(el) { ui.habitEdit = el.dataset.id; ui.habitIcon = null; ui.habitDays = null; commit(() => {}); window.scrollTo({ top: 0, behavior: 'smooth' }); },
  closeEdit() { ui.habitEdit = null; ui.habitDays = null; commit(() => {}); },
  saveHabit(form) {
    const name = form.name.value.trim();
    if (!name) return;
    commit((s) => { const h = s.habits.find((x) => x.id === ui.habitEdit); if (h) { h.name = name; const days = ui.habitDays || []; if (days.length && days.length < 7) { h.days = [...days]; h.perWeek = days.length; } else { delete h.days; h.perWeek = Number(form.perWeek.value); } if (ui.habitIcon) h.icon = ui.habitIcon; const c = form.categoryId.value; if (c && c !== '__new') h.categoryId = c; else delete h.categoryId; } });
    ui.habitEdit = null; ui.habitDays = null; commit(() => {});
  },
  deleteHabit(el) {
    const h = state.habits.find((x) => x.id === el.dataset.id);
    if (!h || !confirm(`Удалить привычку «${h.name}» вместе с историей?`)) return;
    ui.habitEdit = null;
    commit((s) => {
      s.habits = s.habits.filter((x) => x.id !== h.id);
      for (const key of ['checks', 'partial']) for (const d of Object.keys(s[key] || {})) { s[key][d] = s[key][d].filter((id) => id !== h.id); if (!s[key][d].length) delete s[key][d]; }
    });
  }
};
