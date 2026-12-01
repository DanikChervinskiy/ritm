import { state, commit } from '../store.js';
import { ui, header, checkBtn, habitBtn, habitIcon, weekStrip } from '../ui.js';
import { today, weekDays, parseDate, WD_SHORT, fmtLongDate, esc, icon, ring, plural, num } from '../util.js';
import { renderGrouped } from '../categories.js';
import { openSheet } from '../goalSheet.js';
import { status, showsOn, daysLabel, hasDays, dayProgress, streak, weekCount, goalsForView, materialize, isGoalDone, repeatLabel } from '../logic.js';

export function render() {
  const sel = ui.selDay;
  const t = today();
  const days = weekDays(sel).map((d, i) => {
    const p = dayProgress(d);
    const cls = ['day'];
    if (d === sel) cls.push('sel');
    else if (p.total && p.done === p.total) cls.push('full');
    else if (p.done + p.partial > 0) cls.push('part');
    if (d === t) cls.push('today');
    return `<button class="${cls.join(' ')}" data-action="selDay" data-day="${d}" aria-label="${fmtLongDate(d)}" aria-pressed="${d === sel}">
      <span class="mono small muted">${WD_SHORT[i]}</span><span class="n">${parseDate(d).getDate()}</span><span class="dot"></span></button>`;
  }).join('');

  const habits = state.habits.filter((h) => !h.archived && showsOn(h, sel));
  const p = dayProgress(sel);
  const habitRows = habits.length
    ? renderGrouped(habits, 'habit', habitRow)
    : state.habits.some((h) => !h.archived) ? `<div class="empty">На этот день привычек нет</div>` : `<div class="empty">Привычек пока нет. <a href="#/habits">Добавить</a></div>`;
  function habitRow(h) {
      const st = status(h.id, sel);
      const s = streak(h.id);
      const meta = hasDays(h) ? `${daysLabel(h)} · ${num(weekCount(h.id, sel), weekCount(h.id, sel) % 1 ? 1 : 0)} из ${h.days.length} за неделю` : h.perWeek < 7 ? `${num(weekCount(h.id, sel), weekCount(h.id, sel) % 1 ? 1 : 0)} из ${h.perWeek} за неделю` : s ? `серия ${s} ${plural(s, 'день', 'дня', 'дней')}` : 'начни серию сегодня';
      return `<div class="list-row">
        ${habitIcon(h, 36)}
        <div class="grow stack" style="gap:1px"><span style="font-weight:600" class="${st === 'done' ? 'done-text' : ''}">${esc(h.name)}</span>
          <span class="small muted">${st === 'partial' ? '<span class="part-tag">частично · </span>' : ''}${meta}</span>${state.settings.weekDots ? weekStrip(h, sel) : ''}</div>
        ${habitBtn(h, sel, st)}
      </div>`;
  }

  const tasks = goalsForView('day', sel).sort((a, b) => Number(isGoalDone(a)) - Number(isGoalDone(b)) || a.created - b.created);
  const taskRow = (g) => {
    const done = isGoalDone(g);
    const rep = g.repeat ? `<span class="small row" style="gap:3px;color:var(--accent)">${icon('refresh', 11)}${repeatLabel(g)}</span>` : '';
    const right = g.target
      ? `<span class="small muted" style="white-space:nowrap">${g.current || 0} / ${g.target}</span>
         <button class="icon-btn ink" style="width:34px;height:34px" data-action="goalStep" data-id="${g.id}" data-d="1" aria-label="Плюс один: ${esc(g.title)}">${icon('plus', 15)}</button>`
      : '';
    return `<div class="list-row" style="min-height:44px">
      ${g.target ? `<span class="habit-ic" style="width:36px;height:36px" aria-hidden="true">${icon('goals', 18)}</span>` : checkBtn(done, 'toggleTask', { id: g.id }, (done ? 'Снять отметку: ' : 'Выполнено: ') + g.title, true)}
      <div class="grow stack" style="gap:1px;min-width:0">
        <button type="button" class="plain-btn ${done ? 'done-text' : ''}" style="font-size:14px;font-weight:500;text-align:left" data-action="taskEdit" data-id="${g.id}" aria-label="Изменить: ${esc(g.title)}">${esc(g.title)}</button>${rep}
      </div>${right}
    </div>`;
  };
  const taskRows = renderGrouped(tasks, 'goal', taskRow);
  const tasksDone = tasks.filter(isGoalDone).length;
  const addBtn = `<button class="btn light block" data-action="taskNew" style="margin-top:8px">${icon('plus', 16)}Создать задачу</button>`;
  const hint = habits.length ? '<span class="small muted" style="padding:8px 0 4px">Привычка: нажми — выполнено · двойное нажатие или удержание — частично</span>' : '';
  const head = header(sel === t ? 'Сегодня' : fmtLongDate(sel).split(',')[0], fmtLongDate(sel), `<a class="icon-btn" href="#/goals" aria-label="Цели и задачи">${icon('calendar')}</a>`);

  // Настройка «одним списком»: привычки и задачи дня в одной карточке.
  if (state.settings.mergeToday) {
    const total = p.total + tasks.length;
    const doneAll = p.done + tasksDone;
    const sc = total ? (p.done + p.partial / 2 + tasksDone) / total : 0;
    const anyHabits = habits.length ? renderGrouped(habits, 'habit', habitRow) : '';
    return `${head}
  <div class="week">${days}</div>
  <section class="card" aria-label="На день" style="gap:4px;padding-bottom:10px;max-width:760px;width:100%">
    <div class="row between" style="padding-bottom:6px">
      <div class="stack" style="gap:2px"><span class="label">На день</span><span class="big">${doneAll} <span class="muted" style="font-size:16px;font-weight:500">/ ${total}${p.partial ? ` · ${p.partial} частично` : ''}</span></span></div>
      ${ring(sc, 52, 6, 'var(--accent)', `Выполнено ${doneAll} из ${total}`)}
    </div>
    ${anyHabits}${anyHabits && taskRows ? '<hr class="cat-div">' : ''}${taskRows}
    ${!anyHabits && !taskRows ? '<div class="empty">На этот день пока пусто</div>' : ''}
    ${hint}
    ${addBtn}
  </section>`;
  }

  return `${head}
  <div class="week">${days}</div>
  <div class="grid-desk">
    <section class="card" aria-label="Привычки за день" style="gap:4px;padding-bottom:6px">
      <div class="row between" style="padding-bottom:6px">
        <div class="stack" style="gap:2px"><span class="label">Привычки</span><span class="big">${p.done} <span class="muted" style="font-size:16px;font-weight:500">/ ${p.total}${p.partial ? ` · ${p.partial} частично` : ''}</span></span></div>
        ${ring(p.score, 52, 6, 'var(--accent)', `Выполнено ${p.done} из ${p.total}, частично ${p.partial}`)}
      </div>
      ${habitRows}
      ${hint}
    </section>
    <section class="card" aria-label="Задачи дня">
      <div class="row between"><span class="label">Задачи дня</span><span class="small muted">${tasksDone} / ${tasks.length}</span></div>
      <div>${taskRows || '<div class="small muted" style="padding:4px 0">Задач на этот день нет</div>'}</div>
      ${addBtn}
    </section>
  </div>`;
}

export const actions = {
  selDay(el) { ui.selDay = el.dataset.day; commit(() => {}); },
  toggleTask(el) { commit((s) => { const g = materialize(s, el.dataset.id); if (g) g.done = !g.done; }); },
  taskNew() { openSheet({ horizon: 'day', day: ui.selDay }); },
  taskEdit(el) { openSheet({ id: el.dataset.id }); }
};
