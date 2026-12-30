// The two ends of the wordmark share the stitch charts used by the dividers.
(() => {
  const header = document.querySelector('.masthead');
  const motif = document.getElementById('motif');
  const trim = document.getElementById('trim');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const star = edgings.racunko;
  const smooth = value => {
    const t = Math.max(0, Math.min(1, value));
    return t * t * (3 - 2 * t);
  };

  function chart(text) {
    const rows = text.trim().split(/\s+/);
    const offset = (11 - rows.length) / 2;
    return Array.from({ length: 121 }, (_, i) =>
      Number(rows[Math.floor(i / 11) - offset]?.[i % 11 - offset] === '#'));
  }

  function stitch(x, y, size) {
    if (size < .02) return '';
    const r = .34 * size;
    return `M${x - r} ${y - r}l${r} ${2 * r} ${r} ${-2 * r}`;
  }

  const diamond = chart(edgings.diamond);
  const current = chart(star);
  let start = current.slice(), end = current.slice();
  let active, changed = -Infinity, frame;
  let spread = 0, from = 0, to = 0, moved = -Infinity;

  function draw(now) {
    const progress = reduced.matches ? 1 : (now - changed) / 370;
    const reach = reduced.matches ? 1 : (now - moved) / 510;
    spread = from + (to - from) * smooth(reach);
    let mark = '', edging = '';

    // A row at a time, keeping stitches shared by both patterns in place.
    for (let i = 0; i < 121; i++) {
      const x = i % 11 - 5, y = Math.floor(i / 11) - 5;
      const t = smooth(2 * progress - (y + 5) / 10);
      current[i] = start[i] + (end[i] - start[i]) * t;
      mark += stitch(x * .86, y * .77, current[i]);
      edging += stitch(84 + x * .8, y * .7, diamond[i] * smooth(spread * 2 - (x + 5) / 10));
    }
    for (let i = 0; i < 4; i++) {
      edging += stitch(72 + i * 2, 0, (1 - i * .2) * (.7 + .3 * spread));
      edging += stitch(90 + i * 2, 0, (1 - i * .2) * smooth(3 * spread - 1 - i / 3));
    }
    motif.setAttribute('d', mark);
    trim.setAttribute('d', edging);
    frame = null;
    if (progress < 1 || reach < 1) frame = requestAnimationFrame(draw);
  }

  function select(id) {
    if (id === active) return;
    active = id;
    start = current.slice();
    end = chart(patterns[id] || star);
    changed = performance.now();
    if (frame == null) draw(changed);
  }

  function extend(value) {
    if (value === to) return;
    from = spread;
    to = value;
    moved = performance.now();
    if (frame == null) draw(moved);
  }

  const main = document.querySelector('main');
  const project = node => node?.closest?.('[data-pattern]')?.dataset.pattern;
  main.addEventListener('pointerover', e => {
    if (e.pointerType !== 'touch') select(project(e.target));
  });
  main.addEventListener('pointerleave', () => select(project(document.activeElement)));
  main.addEventListener('focusin', e => select(project(e.target)));
  main.addEventListener('focusout', e => select(project(e.relatedTarget)));

  // Each pair of letters previews one of the featured projects.
  const word = header.querySelector('h1');
  const featured = Array.from(main.querySelectorAll('.projects:not(.index) li'), project);
  function trace(event) {
    const rect = word.getBoundingClientRect();
    const position = (event.clientX - rect.left) / rect.width;
    select(featured[Math.floor(position * featured.length)]);
    extend(position > -.4 && position < 1.4 ? 1 : 0);
  }
  function rest() {
    select(project(document.activeElement));
    extend(0);
  }
  header.addEventListener('pointerenter', trace);
  header.addEventListener('pointermove', trace);
  header.addEventListener('pointerleave', rest);
  header.addEventListener('pointercancel', rest);
  draw(performance.now());
})();
