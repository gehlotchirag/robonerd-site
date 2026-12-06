// Run from the repository root. Validate scheduling and prerequisites across both tracks.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ctx = { window: {} };
for (const file of ['curriculum.js', 'teaching-plan.js']) vm.runInNewContext(fs.readFileSync(file, 'utf8'), ctx, { filename: file });
const { CURR: curriculum, TEACHING_PLAN: plan, curriculumPeriods: sum } = ctx.window;
const units = new Map(), shared = new Map();
for (const [track, grades] of Object.entries(curriculum)) {
  assert.equal(grades.length, 10);
  for (const [index, grade] of grades.entries()) {
    assert(grade.readiness.length > 40 && grade.connection.length > 40);
    let reachedOptional = false;
    for (const [order, lesson] of grade.l.entries()) {
      if (lesson.opt) reachedOptional = true;
      else assert(!reachedOptional, `${track} grade ${index + 1}: core chapter follows an optional extension`);
      assert(!units.has(lesson.id), `Duplicate lesson ${lesson.id}`);
      assert(lesson.id.startsWith(`${track}-${index + 1}-`));
      assert(lesson.t && lesson.b && lesson.o.length === 3);
      assert(Number.isInteger(lesson.periods) && lesson.periods > 0);
      assert(lesson.skills.length && lesson.skills.every(key => plan.skills[key]));
      units.set(lesson.id, { ...lesson, track, grade: index + 1, order });
      if (lesson.shared) {
        assert(index < 2 && !lesson.opt, 'Only core foundation units are shared');
        const group = shared.get(lesson.shared) || [];
        group.push(lesson); shared.set(lesson.shared, group);
      }
    }
  }
}
for (const unit of units.values()) {
  for (const id of unit.requires || []) {
    const prerequisite = units.get(id);
    assert(prerequisite, `${unit.id}: missing prerequisite ${id}`);
    assert(prerequisite.grade <= unit.grade, `${unit.id}: prerequisite is in a later grade`);
    if (prerequisite.grade === unit.grade && prerequisite.track === unit.track) {
      assert(prerequisite.order < unit.order, `${unit.id}: prerequisite must be taught first`);
    }
    assert(unit.opt || !prerequisite.opt, `${unit.id}: a core unit depends on an optional unit`);
  }
}
function visit(id, path = new Set()) {
  assert(!path.has(id), `Prerequisite cycle at ${id}`);
  const next = new Set(path).add(id);
  for (const prerequisite of units.get(id).requires || []) visit(prerequisite, next);
}
for (const id of units.keys()) visit(id);
for (const [key, group] of shared) {
  assert.equal(group.length, 2, `${key}: expected one entry per track`);
  assert.equal(group[0].periods, group[1].periods, `${key}: shared time differs`);
  assert.equal(group[0].b, group[1].b, `${key}: shared activity differs`);
  assert.equal(sum(group), group[0].periods, `${key}: double-counted shared activity`);
}
const html = fs.readFileSync('index.html', 'utf8');
const guide = fs.readFileSync('teaching-guide.html', 'utf8');
for (const key of Object.keys(plan.skills)) assert(guide.includes(`id="skill-${key}"`));
for (const band of ['1-2', '3-5', '6-8', '9-10']) assert(guide.includes(`id="assessment-${band}"`));
for (const unit of units.values()) if (unit.guide) {
  const [file, anchor] = unit.guide.slice(1).split('#');
  assert(fs.readFileSync(file, 'utf8').includes(`id="${anchor}"`));
}
for (const [file, content] of [['index.html', html], ['teaching-guide.html', guide]]) {
  for (const match of content.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)) {
    const src = match[1].match(/src="\/([^"]+)"/);
    if (src) assert(fs.existsSync(src[1].split('?')[0]), `${file}: missing script ${src[1]}`);
    else new vm.Script(match[2], { filename: file });
  }
}
const rows = curriculum.robo.map((g, i) => {
  const lessons = [...g.l, ...curriculum.cs[i].l];
  const core = sum(lessons.filter(l => !l.opt));
  const reserve = Math.ceil(core * plan.reserveFraction);
  return `G${i + 1}: ${core}+${reserve} core/practice periods, ${sum(lessons.filter(l => l.opt))} optional`;
});
console.log(`PASS: ${units.size} units; prerequisite order/cycles, optional independence, shared activity totals, skill/assessment links and page script syntax.`);
console.log(rows.join('\n'));
