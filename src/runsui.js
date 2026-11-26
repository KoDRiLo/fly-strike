import { $ } from './core.js';
import { PERKS } from './perks.js';
import { fmtTime, sortRuns, summarizeRuns } from './runs.js';
import { loadRuns } from './db.js';

// ───────────────────────── Історія забігів ─────────────────────────
const SHOW = 100; // скільки забігів показувати у списку (підсумки — за всі)
const FOES = {
  scout: 'розвідник', fighter: 'винищувач', kami: 'камікадзе', gunship: 'штурмовик', strafer: 'рейдер',
  mine: 'міна', emine: 'електроміна', bomber: 'бомбардувальник', spinner: 'дзиґа', ace: 'ас',
};
const perkById = Object.fromEntries(PERKS.map((p) => [p.id, p]));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const n = (v) => Math.round(v).toLocaleString('uk');
const when = (ts) => new Date(ts).toLocaleString('uk', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });

let runs = [], sort = 'new', req = 0;

function runRow(r) {
  const stats = [
    ['Рівень', r.level], ['Збито', n(r.kills)], ['Елітних', n(r.elites)], ['Босів', r.bosses],
    ['Загроза', r.threat], ['Досвід', n(r.xp)], ['Втрачено міцності', n(r.dmg)], ['Удари в щит', n(r.blocked)],
    ['Бомб', r.bombs], ['Втрачено літаків', r.deaths],
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  const perks = Object.entries(r.perks).filter(([id]) => perkById[id])
    .map(([id, lvl]) => `<span class="chip" title="${esc(perkById[id].name)}">${perkById[id].icon}${lvl > 1 ? '<sup>' + lvl + '</sup>' : ''}</span>`).join('');
  const foes = Object.entries(r.kinds).sort((a, b) => b[1] - a[1])
    .map(([t, k]) => `<span class="chip">${esc(FOES[t] || t)} <b>${n(k)}</b></span>`).join('');
  const fate = r.bossName ? 'Збито в бою з босом ' + esc(r.bossName) : r.biome ? 'Збито над біомом ' + esc(r.biome) : '';
  return `<details class="run"><summary><span class="when">${when(r.ts)}</span><b>${n(r.score)}</b>` +
    `<span>етап ${r.stage}</span><span>${fmtTime(r.time)}</span></summary>` +
    (fate ? `<p class="fate">${fate}</p>` : '') + `<div class="stats">${stats}</div>` +
    (perks ? `<h4>Перки</h4><div class="chips">${perks}</div>` : '') +
    (foes ? `<h4>Збиті вороги</h4><div class="chips">${foes}</div>` : '') + '</details>';
}
function render() {
  const s = summarizeRuns(runs);
  $('runsSum').innerHTML = [
    ['Забігів', n(s.count)], ['Рекорд', n(s.best)], ['Середній рахунок', n(s.avg)],
    ['Найдалі', 'етап ' + s.bestStage], ['Час у небі', fmtTime(s.time)], ['Збито', n(s.kills)],
  ].map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('');
  for (const b of $('runsSort').children) b.classList.toggle('on', b.dataset.s === sort);
  $('runsList').innerHTML = runs.length ? sortRuns(runs, sort).slice(0, SHOW).map(runRow).join('')
    : '<p class="empty">Ще жодного забігу. Злітайте!</p>';
}
async function toggleRuns(show) {
  $('runs').classList.toggle('hidden', !show);
  if (!show) return;
  const my = ++req;
  $('runsSum').innerHTML = '';
  $('runsList').innerHTML = '<p class="empty">Завантаження…</p>';
  try {
    const got = await loadRuns();
    if (my !== req) return; // вікно вже закрили або відкрили знову
    runs = got;
    render();
  } catch {
    if (my === req) $('runsList').innerHTML = '<p class="empty">Історія забігів недоступна в цьому браузері.</p>';
  }
}
$('runsSort').addEventListener('click', (e) => { const s = e.target.closest('button')?.dataset.s; if (s) { sort = s; render(); } });
$('runsBtn').addEventListener('click', () => toggleRuns(true));
$('runsBtn2').addEventListener('click', () => toggleRuns(true));
$('runsBack').addEventListener('click', () => toggleRuns(false));

export {
  toggleRuns,
};
