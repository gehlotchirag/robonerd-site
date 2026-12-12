/* Programme planner: level, grade, kit sharing, extra projects, time and mix -> lessons, kit and price per student. */
(function () {
  var D = window.PLANNER, root = document.getElementById('planner');
  if (!D || !root) return;

  var BOOK = D.book || 200, GST = D.gst || 0.18, GROUP = 4, WEEKS = 30;
  var SHARE = [
    ['Hands-on', 'Own parts, only class tools shared'],
    ['Recommended', 'Share costly parts and tools'],
    ['Save more', 'Share every reusable part'],
    ['Save most', 'Also share wires']
  ];
  var LEVELS = [
    { id: 'ess', tag: 'For tight budgets', name: 'Essential', c: 'var(--green)', who: 'Core projects with most parts shared in groups of 4.', comp: 2, addons: false,
      rows: [['Kits', 'Every reusable part shared, 1 per 4'], ['Projects', 'Core projects for the grade'], ['Training', 'Teacher training included'], ['Events', 'Class showcase']] },
    { id: 'std', tag: 'Most schools', name: 'Standard', c: 'var(--blue)', who: 'Costly parts and tools shared, the rest their own.', comp: 1, addons: false,
      rows: [['Kits', 'Costly parts shared, 1 per 4'], ['Projects', 'Core projects for the grade'], ['Training', 'Training + Robonerd Certified Teacher'], ['Events', 'Parent showcase + hackathon']] },
    { id: 'adv', tag: 'For schools that want more', name: 'Advanced', c: 'var(--purple)', who: 'Every student has their own parts, plus every extra project.', comp: 0, addons: true,
      rows: [['Kits', 'Own parts + drone, camera, robot arm where offered'], ['Projects', 'Core + all extra projects'], ['Training', 'Training + Robonerd Certified Teacher'], ['Events', 'Parent showcase + hackathon']] }
  ];
  var S = { lv: 'std', g: 6, comp: 1, on: {}, ov: {}, ppw: 2, mix: 30, students: 40 };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function inr(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function up10(n) { return Math.ceil(n / 10) * 10; }
  function $(sel) { return root.querySelector(sel); }

  function opts(g) {
    var k = D.kits[g - 1], out = k.mods.map(function (m) { return { id: m.id, name: m.name, desc: m.desc, items: m.items, kind: 'mod' }; });
    (D.kits[g - 1].el || []).forEach(function (e) { out.push({ id: e.id, name: e.name, desc: 'Elective module for Grades 7–10.', p: e.p, items: [], kind: 'el' }); });
    return out;
  }
  function allMods(g) { var o = {}; opts(g).forEach(function (m) { if (m.kind === 'mod') o[m.id] = true; }); return o; }
  function tier(it) { return it.c ? 3 : it.k ? 1 : 2; }
  function share(it, key, comp, ov) {
    var o = ov[key];
    if (o && o !== 'auto') return o === 'class' ? S.students : +o;
    return tier(it) <= comp ? Math.max(it.s, GROUP) : it.s;
  }
  function groups(g, on) {
    return [{ id: 'core', items: D.kits[g - 1].core.items }].concat(opts(g).filter(function (m) { return m.kind === 'mod' && on[m.id]; }));
  }
  function kitPrice(g, comp, on, ov) {
    var c = 0;
    groups(g, on).forEach(function (m) { m.items.forEach(function (it, i) { c += it.q * it.p / share(it, g + '-' + m.id + '-' + i, comp, ov); }); });
    opts(g).forEach(function (m) { if (m.kind === 'el' && on[m.id]) c += m.p; });
    return c;
  }
  function modPrice(g, m) {
    if (m.kind === 'el') return m.p;
    return m.items.reduce(function (a, it, i) { return a + it.q * it.p / share(it, g + '-' + m.id + '-' + i, S.comp, S.ov); }, 0);
  }
  function books(g, mix) { return g <= 2 ? 1 : (mix === 0 || mix === 100) ? 1 : 2; }
  function bookName(g, mix) {
    return g <= 2 ? 'combined Robotics + Computer Science book' : mix === 0 ? 'Robotics book' : mix === 100 ? 'Computer Science book' : 'Robotics and Computer Science books';
  }
  function perStudent(g, comp, on, ov, mix) {
    var kit = mix === 100 ? 0 : kitPrice(g, comp, on, ov), del = mix === 100 ? 0 : D.kits[g - 1].deliv, gst = (kit + del) * GST, bk = books(g, mix) * BOOK;
    return { kit: kit, del: del, gst: gst, books: bk, total: up10(kit + del + gst + bk) };
  }
  function fit(list, budget) { var u = 0; return list.map(function (l) { var ok = u + l[1] <= budget; if (ok) u += l[1]; return { t: l[0], p: l[1], ok: ok }; }); }

  function chip(label, on, attrs) { return '<button type="button" class="pl-chip' + (on ? ' on' : '') + '" aria-pressed="' + on + '" ' + attrs + '>' + esc(label) + '</button>'; }

  function render() {
    var g = S.g, cs = S.mix === 100, lvl = LEVELS.filter(function (l) { return l.id === S.lv; })[0];

    $('#pl-levels').innerHTML = LEVELS.map(function (l) {
      var on = S.lv === l.id, p = perStudent(g, l.comp, l.addons ? allMods(g) : {}, {}, S.mix).total;
      return '<button type="button" class="pl-level' + (on ? ' on' : '') + '" style="--c:' + l.c + '" aria-pressed="' + on + '" data-lv="' + l.id + '">' +
        '<span class="pl-tag">' + esc(l.tag) + '</span><span class="pl-name">' + esc(l.name) + '</span><span class="pl-who">' + esc(l.who) + '</span>' +
        '<span class="pl-price">' + inr(p) + ' <small>per student &middot; Grade ' + g + '</small></span>' +
        '<span class="pl-rows">' + l.rows.map(function (r) { return '<span><b>' + esc(r[0]) + '</b>' + esc(r[1]) + '</span>'; }).join('') + '</span>' +
        '<span class="pl-cta">' + (on ? '&#10003; Starting point' : 'Start from ' + esc(l.name)) + '</span></button>';
    }).join('');

    $('#pl-grades').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return chip('G' + n, S.g === n, 'data-g="' + n + '"'); }).join('');

    var nShared = 0, nAll = 0;
    if (!cs) groups(g, S.on).forEach(function (m) { m.items.forEach(function (it, i) { nAll++; if (share(it, g + '-' + m.id + '-' + i, S.comp, S.ov) > 1) nShared++; }); });
    $('#pl-share').innerHTML = SHARE.map(function (s, i) {
      var on = S.comp === i;
      return '<button type="button" class="pl-step' + (on ? ' on' : '') + '" aria-pressed="' + on + '" data-comp="' + i + '"><b>' + esc(s[0]) + (i === 1 ? ' <i>Best</i>' : '') + '</b><span>' + esc(s[1]) + '</span></button>';
    }).join('');
    $('#pl-share-note').textContent = cs ? 'No kit for computer science only' : nShared + ' of ' + nAll + ' parts shared';

    var os = opts(g);
    $('#pl-addons').innerHTML = os.length ? os.map(function (m) {
      var on = !!S.on[m.id], v = up10(modPrice(g, m) * (1 + GST));
      return '<label class="pl-addon' + (on ? ' on' : '') + '"><input type="checkbox" data-addon="' + m.id + '"' + (on ? ' checked' : '') + '><span><span class="pl-addon-h"><b>' +
        esc(m.kind === 'el' ? 'Elective: ' + m.name : m.name) + '</b><em>' + (cs ? '' : v ? '+' + inr(v) + '/student' : 'Included') + '</em></span><span>' + esc(m.desc) + '</span></span></label>';
    }).join('') : '<p class="pl-muted">No extra projects for this grade yet. Drones, camera vision and robot arms start from Grade 7.</p>';

    $('#pl-ppw').innerHTML = [1, 2, 3].map(function (p) { return chip(p + (p === 1 ? ' period' : ' periods'), S.ppw === p, 'data-ppw="' + p + '"'); }).join('');
    $('#pl-mix').value = S.mix;
    $('#pl-mix-label').textContent = (100 - S.mix) + ' / ' + S.mix;
    $('#pl-students').value = S.students;

    var budget = S.ppw * WEEKS, roboB = Math.round(budget * (100 - S.mix) / 100), csB = budget - roboB;
    var R = fit(D.robo[g - 1].l, roboB), C = fit(D.cs[g - 1].l, csB);
    var inc = (S.mix < 100 ? R.filter(function (x) { return x.ok; }).length : 0) + (S.mix > 0 ? C.filter(function (x) { return x.ok; }).length : 0);
    var pr = perStudent(g, S.comp, S.on, S.ov, S.mix);

    $('#pl-per').textContent = inr(pr.total);
    $('#pl-per-sub').textContent = 'Grade ' + g + ' · ' + (cs ? 'no kit' : SHARE[S.comp][0].toLowerCase());
    $('#pl-class-h').textContent = 'For ' + S.students + ' students';
    $('#pl-class').textContent = inr(pr.total * S.students);
    $('#pl-kits').textContent = cs ? 'No kit needed' : nShared === 0 ? S.students + ' kits' : Math.ceil(S.students / GROUP) + ' groups of ' + GROUP;
    $('#pl-lessons').textContent = inc;
    $('#pl-periods').textContent = budget + ' periods · about ' + WEEKS + ' weeks';
    $('#pl-lines').innerHTML =
      '<div><span>Kit and project parts</span><b>' + (cs ? '—' : inr(pr.kit)) + '</b></div>' +
      '<div><span>Packing and delivery</span><b>' + (cs ? '—' : inr(pr.del)) + '</b></div>' +
      '<div><span>GST 18% on kit and delivery</span><b>' + (cs ? '—' : inr(pr.gst)) + '</b></div>' +
      '<div><span>Books (' + books(g, S.mix) + ' × ' + inr(BOOK) + ', no GST)</span><b>' + inr(pr.books) + '</b></div>' +
      '<div><span>Teacher training</span><b>Included</b></div>';

    var chosen = os.filter(function (m) { return S.on[m.id]; });
    var outs = [];
    if (S.mix < 100) R.forEach(function (x) { if (x.ok) outs.push(['o', x.t]); });
    if (!cs) chosen.forEach(function (m) { outs.push(['p', m.name + ': ' + m.desc]); });
    if (S.mix > 0) C.forEach(function (x) { if (x.ok) outs.push(['t', x.t]); });
    $('#pl-outcomes').innerHTML = outs.map(function (o) { return '<li class="' + o[0] + '">' + esc(o[1]) + '</li>'; }).join('');

    var rows = [];
    if (!cs) groups(g, S.on).forEach(function (m) {
      m.items.forEach(function (it, i) {
        var key = g + '-' + m.id + '-' + i, sh = share(it, key, S.comp, S.ov), val = S.ov[key] || 'auto';
        var tag = sh <= 1 ? 'Each student' : sh >= S.students ? '1 per class' : '1 per ' + sh;
        var sel = [['auto', 'Kit setting'], ['1', 'Each student'], ['2', '1 per 2'], ['4', '1 per 4'], ['6', '1 per 6'], ['class', '1 per class']].map(function (o) {
          return '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('');
        rows.push('<li><span>' + esc((it.q > 1 ? it.q + ' × ' : '') + it.n) + '</span><span class="pl-part-r"><em class="' + (sh > 1 ? 'sh' : 'own') + '">' + tag + '</em>' +
          '<select aria-label="Sharing for ' + esc(it.n) + '" data-part="' + key + '"' + (val === 'auto' ? '' : ' class="set"') + '>' + sel + '</select></span></li>');
      });
    });
    if (!cs) chosen.forEach(function (m) { if (m.kind === 'el') rows.push('<li><span>' + esc(m.name) + ' module parts</span><span class="pl-part-r"><em class="el">Elective</em></span></li>'); });
    $('#pl-parts').innerHTML = cs ? '<li><span>No kit: computer science runs in your computer lab.</span></li>' : rows.join('');
    $('#pl-reset').hidden = !Object.keys(S.ov).length;
    $('#pl-books').textContent = 'Plus the printed ' + bookName(g, S.mix) + ', teacher training, lesson plans for the teacher and a progress report for parents.';

    function track(name, list, color) {
      if (!list) return '<p class="pl-muted">Not included in this plan.</p>';
      return list.map(function (x) { return '<li class="' + (x.ok ? '' : 'ext') + '"><span>' + esc(x.t) + '</span><em>' + (x.ok ? x.p + ' periods' : 'Extension') + '</em></li>'; }).join('');
    }
    $('#pl-robo').innerHTML = track('Robotics', S.mix === 100 ? null : R);
    $('#pl-cs').innerHTML = track('Computer Science', S.mix === 0 ? null : C);

    root._plan = { g: g, level: lvl.name, share: cs ? 'No kit' : SHARE[S.comp][0], addons: chosen.map(function (m) { return m.name; }), ppw: S.ppw, mix: S.mix, students: S.students, per: pr.total, total: pr.total * S.students, lessons: inc };
  }

  root.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b || !root.contains(b)) return;
    if (b.dataset.lv) { var l = LEVELS.filter(function (x) { return x.id === b.dataset.lv; })[0]; S.lv = l.id; S.comp = l.comp; S.on = l.addons ? allMods(S.g) : {}; S.ov = {}; }
    else if (b.dataset.g) { S.g = +b.dataset.g; var lv = LEVELS.filter(function (x) { return x.id === S.lv; })[0]; S.on = lv.addons ? allMods(S.g) : {}; }
    else if (b.dataset.comp) S.comp = +b.dataset.comp;
    else if (b.dataset.ppw) S.ppw = +b.dataset.ppw;
    else if (b.id === 'pl-reset') S.ov = {};
    else if (b.id === 'pl-send') { sendPlan(); return; }
    else if (b.id === 'pl-wa') { sendWhatsApp(); return; }
    else return;
    render();
  });
  root.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset.addon) S.on[t.dataset.addon] = t.checked;
    else if (t.dataset.part) { if (t.value === 'auto') delete S.ov[t.dataset.part]; else S.ov[t.dataset.part] = t.value; }
    else if (t.id === 'pl-mix') S.mix = +t.value;
    else if (t.id === 'pl-students') S.students = Math.max(1, Math.min(5000, parseInt(t.value, 10) || 1));
    else return;
    render();
  });
  root.addEventListener('input', function (e) { if (e.target.id === 'pl-mix') { S.mix = +e.target.value; render(); } });

  function planText() {
    var p = root._plan;
    return 'Plan from the website: Grade ' + p.g + ', ' + p.level + ' level' + (p.mix === 100 ? ', computer science only' : ', kit sharing ' + p.share) +
      (p.addons.length && p.mix < 100 ? ', extra projects: ' + p.addons.join(', ') : '') + ', ' + p.ppw + ' period' + (p.ppw > 1 ? 's' : '') + ' a week, ' +
      (100 - p.mix) + '% robotics / ' + p.mix + '% computer science, ' + p.students + ' students. Shown price ' + inr(p.per) + ' per student (' + inr(p.total) + ' total).';
  }
  function utmLine() {
    try {
      var q = new URLSearchParams(location.search), keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'], f = {}, any = false;
      keys.forEach(function (k) { var v = (q.get(k) || '').trim().slice(0, 100); if (v) { f[k] = v; any = true; } });
      if (any) sessionStorage.setItem('robonerd_utm', JSON.stringify(f));
      var u = JSON.parse(sessionStorage.getItem('robonerd_utm') || 'null');
      if (!u) return '';
      var parts = keys.map(function (k) { return u[k]; }).filter(Boolean);
      return parts.length ? '\nSource: ' + parts.join(' / ') : '';
    } catch (e) { return ''; }
  }
  utmLine();
  function track(ev, params) { try { if (typeof window.fbq === 'function') window.fbq(ev === 'PlanBuilt' ? 'trackCustom' : 'track', ev, params); } catch (e) {} }
  function sendPlan() {
    var p = root._plan;
    try { sessionStorage.setItem('robonerd_plan', JSON.stringify({ text: planText(), g: p.g, students: p.students })); } catch (e) {}
    track('PlanBuilt', { grade: p.g, level: p.level, value: p.total, currency: 'INR' });
    location.href = '/#contact';
  }
  function sendWhatsApp() {
    var p = root._plan;
    track('Lead', { content_name: 'robonerd_plan', content_category: 'whatsapp', value: p.total, currency: 'INR' });
    window.open('https://wa.me/919820272106?text=' + encodeURIComponent('Hello Robonerd, I would like this plan for our school.\n\n' + planText() + utmLine()), '_blank', 'noopener');
  }

  render();
})();
