// Planning estimates for 45-minute periods; calibrate with a classroom pilot.
window.TEACHING_PLAN = {
  periodMinutes: 45,
  reserveFraction: 0.2,
  skills: {
    decomposition: 'Break a problem into parts',
    patterns: 'Recognise and compare patterns',
    abstraction: 'Choose a useful representation',
    algorithms: 'Plan precise steps and rules',
    data: 'Collect and interpret evidence',
    debugging: 'Find, test and fix a fault',
    responsibility: 'Use technology responsibly',
    digital: 'Create and communicate digitally'
  }
};
// Shared Grade 1–2 activities are counted once across the two tracks.
window.curriculumPeriods = function (lessons) {
  const seen = new Set();
  return lessons.reduce((total, lesson) => {
    const key = lesson.shared || lesson.id;
    if (seen.has(key)) return total;
    seen.add(key);
    return total + lesson.periods;
  }, 0);
};
