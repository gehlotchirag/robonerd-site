// Dependency-free asset integrity check: run from the repository root.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

const context = { window: {} };
for (const file of ['curriculum.js', 'lesson-media.js']) {
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), context, { filename: file });
}
const curriculum = context.window.CURR;
const media = context.window.LESSON_MEDIA;
const manifest = JSON.parse(fs.readFileSync('img/lesson-image-prompts.json', 'utf8'));
const used = new Set();
let count = 0;
let bytes = 0;
let pending = 0;

for (const [subject, grades] of Object.entries(curriculum)) {
  assert.equal(Object.keys(media[subject]).length, grades.length, `${subject}: grade coverage`);
  for (const [index, grade] of grades.entries()) {
    const images = media[subject][index + 1];
    const pendingInGrade = manifest.assets.filter(a => a.subject === subject && a.grade === index + 1 && a.status === 'pending').length;
    assert.equal(Object.keys(images).length + pendingInGrade, grade.l.length, `${subject} ${index + 1}: lesson coverage`);
    for (const lesson of grade.l) {
      const label = `${subject} ${index + 1}: ${lesson.t}`;
      const image = images[lesson.t];
      const planned = manifest.assets.find(a => a.subject === subject && a.grade === index + 1 && a.title === lesson.t);
      assert(planned, `${label}: missing prompt record`);
      assert.equal(planned.build, lesson.b, `${label}: changed build needs image review`);
      if (planned.status === 'pending') {
        assert(!image, `${label}: unfinished image must not render`);
        assert(!fs.existsSync(planned.file), `${label}: pending image should not be published`);
        pending++;
        continue;
      }
      assert(image, `${label}: missing image`);
      assert.equal(image.build, lesson.b, `${label}: image describes a different build`);
      assert(image.alt.length > 20, `${label}: missing descriptive alt text`);
      assert.match(image.src, /^\/img\/lessons\/[a-z0-9-]+\.jpg$/);
      assert(!used.has(image.src), `${label}: another lesson uses the same thumbnail file`);
      used.add(image.src);
      const data = fs.readFileSync(image.src.slice(1));
      assert.equal(data.readUInt16BE(0), 0xffd8, `${label}: invalid JPEG`);
      assert(data.length < 150000, `${label}: thumbnail exceeds 150 KB`);
      const brief = manifest.assets.find(asset => '/' + asset.file === image.src);
      assert(brief, `${label}: missing image provenance`);
      assert.equal(brief.title, lesson.t, `${label}: wrong title in prompt manifest`);
      assert.equal(brief.build, lesson.b, `${label}: wrong build in prompt manifest`);
      assert.deepEqual(brief.outcomes, Array.from(lesson.o), `${label}: changed outcomes need image review`);
      assert.equal(brief.id, lesson.id, `${label}: unstable lesson identity`);
      assert.equal(brief.sha256, crypto.createHash('sha256').update(data).digest('hex'), `${label}: image changed without provenance update`);
      // Keep the exact generation prompt, even when a later curriculum edit retains the illustration.
      if (brief.generationMode) {
        assert(['generate', 'edit'].includes(brief.generationMode), `${label}: unknown generation mode`);
        assert(brief.prompt.length > 100 && brief.generatedOn, `${label}: missing generation record`);
      } else {
        const source = brief.originalLesson || lesson;
        assert(brief.prompt.includes(source.title || source.t) && brief.prompt.includes(source.build || source.b), `${label}: incomplete original prompt`);
      }
      if (brief.originalLesson || brief.generationMode) {
        assert(brief.curriculumReview?.date && brief.curriculumReview.note.length > 30, `${label}: missing curriculum image review`);
      }
      if (brief.reuse) assert(fs.existsSync(brief.reuse), `${label}: missing original project image`);
      count++;
      bytes += data.length;
    }
  }
}
assert.equal(Object.keys(media).length, Object.keys(curriculum).length, 'Unexpected media track');
assert.equal(pending, 0, 'Every lesson must have a completed thumbnail');
assert.equal(manifest.assets.length, count + pending, 'Unused or missing image briefs');
assert.equal(fs.readdirSync('img/lessons').filter(name => name.endsWith('.jpg')).length, count, 'Unused or missing thumbnails');
console.log(`PASS: ${count} lessons have distinct, matching thumbnails, verified image hashes and prompt records (${(bytes / 1024 / 1024).toFixed(2)} MiB total); ${pending} pending.`);
