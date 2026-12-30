// Lay a repeating chart along the rule. Moving across it works new stitches
// into the leading edge and lets the ones behind slip back into the thread.
const hover = matchMedia('(any-hover: hover)');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const touch = matchMedia('(hover: none), (pointer: coarse)');
const svgNS = 'http://www.w3.org/2000/svg';
const period = 60; // columns in one repeat
const motifScale = 1.3;
const overhang = 5 * (motifScale - 1); // extra width on each side of the centrepiece
const minRadius = 38, maxRadius = 46;
const ease = t => t * t * (3 - 2 * t);

function repeatFor(id) {
  const motif = patterns[id].trim().split(/\s+/);
  const trim = (edgings[id] || edgings.diamond).trim().split(/\s+/);
  // One repeat: centrepiece, running stitch, border motif, cross, then mirror.
  return Array.from({ length: period }, (_, i) => {
    const x = i > period / 2 ? i - period : i;
    const d = Math.abs(x);
    const column = [];
    for (let y = -5; y <= 5; y++) {
      let knit;
      if (d <= 5) knit = motif[y + 5][x + 5] === '#';
      else if (d < 13) knit = !y && (d === 9 || d === 11);
      else if (d <= 21) knit = trim[y + 4]?.[d - 13] === '#';
      else if (d >= period / 2 - 2) knit = Math.abs(y) === period / 2 - d;
      else knit = !y && d % 2 === 0;
      if (knit) column.push(y);
    }
    // Scale around the centre of each repeat, leaving the edging in place.
    const scale = d <= 5 ? motifScale : 1;
    return { rows: column, scale, offset: x * (scale - 1) };
  });
}

function wireThread(row) {
  const repeat = repeatFor(row.parentElement.dataset.pattern);
  const thread = document.createElementNS(svgNS, 'svg');
  const line = document.createElementNS(svgNS, 'path');
  const border = document.createElementNS(svgNS, 'path');
  const motif = document.createElementNS(svgNS, 'path');
  thread.setAttribute('class', 'thread');
  thread.setAttribute('aria-hidden', 'true');
  thread.append(line, border, motif);

  let width, pitch, origin, center, target, progress = 0;
  let frame, last, active, scrolling;
  function draw() {
    // Open the edges a little wider when two motifs straddle the pointer.
    const phase = (center - origin) / (period * pitch);
    const span = minRadius + (maxRadius - minRadius) * Math.sin(phase * Math.PI) ** 2;
    const radius = progress * (2 - progress) * span;
    const left = center - radius * pitch;
    const right = center + radius * pitch;
    const first = Math.ceil((left - origin) / pitch - overhang);
    const end = (right - origin) / pitch + overhang;
    let trim = '', illustration = '';
    for (let i = first; i <= end; i++) {
      const { rows, scale, offset } = repeat[(i % period + period) % period];
      const x = origin + (i + offset) * pitch;
      const edge = radius - Math.abs(x - center) / pitch;
      if (edge <= 0) continue;
      for (const y of rows) {
        // Unfold each V from the seam with the outer rows trailing slightly.
        const k = ease(Math.max(0, Math.min(1, (edge - Math.abs(y) * .8) / 10)));
        if (!k) continue;
        const w = .41 * pitch * scale * k, h = .76 * pitch * scale * k;
        const top = y * h * 1.04 - h / 2;
        const stitch = `M${x - w} ${top}l${w} ${h} ${w} ${-h}`;
        if (scale === 1) trim += stitch;
        else illustration += stitch;
      }
    }
    line.setAttribute('d', `M0 0 H${left} M${right} 0 H${width}`);
    line.style.strokeOpacity = .24 + progress * .38;
    border.setAttribute('d', trim);
    motif.setAttribute('d', illustration);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = null;
    progress = 0;
    thread.remove();
  }
  function tick(now) {
    frame = null;
    const dt = Math.max(0, Math.min(64, now - last));
    last = now;
    const duration = scrolling ? (active ? 335 : -180) : (active ? 560 : -295);
    progress = Math.max(0, Math.min(1, progress + dt / duration));
    if (!active && !progress) return clear();
    center += (target - center) * (1 - Math.exp(-dt / 65));
    draw();
    if (!active || progress < 1 || Math.abs(target - center) > .05) {
      frame = requestAnimationFrame(tick);
    }
  }
  function run() {
    if (frame != null) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  function show(event, onScroll = false) {
    if (event && (!hover.matches || event.pointerType === 'touch')) return;
    if (event && reduce.matches && thread.isConnected) return;
    scrolling = onScroll;
    const rect = row.getBoundingClientRect();
    width = rect.width;
    pitch = Math.min(2.85, Math.max(2.4, width / 440), width / (2 * maxRadius));
    const margin = maxRadius * pitch;
    const x = event && !reduce.matches ? event.clientX - rect.left : width / 2;
    target = Math.max(margin, Math.min(width - margin, x));
    active = true;
    if (!thread.isConnected) {
      border.setAttribute('stroke-width', pitch * .46);
      motif.setAttribute('stroke-width', pitch * .46 * motifScale);
      center = origin = target;
      row.append(thread);
      draw();
    }
    if ((event || scrolling) && !reduce.matches) run();
    else {
      center = origin = target;
      progress = 1;
      draw();
    }
  }
  function release(event) {
    if (event?.pointerType === 'touch') return;
    if (!thread.isConnected) return;
    if (event && row.matches(':focus-visible')) return show();
    if (reduce.matches) return clear();
    active = false;
    run();
  }
  row.addEventListener('pointerenter', show);
  row.addEventListener('pointermove', show);
  row.addEventListener('pointerleave', release);
  row.addEventListener('pointercancel', release);
  row.addEventListener('focus', () => {
    if (!row.matches(':focus-visible')) return;
    if (touch.matches) scheduleScroll();
    else show();
  });
  row.addEventListener('blur', () => {
    if (touch.matches) scheduleScroll();
    else clear();
  });
  return { row, show, release, clear };
}

const threads = Array.from(document.querySelectorAll('.projects li[data-pattern] > *'), wireThread);
let reading, pending, positions, pageWidth = innerWidth;

function followScroll() {
  pending = null;
  if (!touch.matches) return;
  const height = innerHeight;
  const limit = document.documentElement.scrollHeight - height;
  const offset = Math.max(0, Math.min(scrollY, limit));
  // Follow the middle of the screen, moving the reading line towards the
  // first and last projects where the browser cannot scroll any farther.
  const middle = height * .5;
  positions ??= threads.map(({ row }) => {
    const rect = row.getBoundingClientRect();
    return scrollY + rect.top + rect.height / 2;
  });
  const focus = offset + middle
    + (positions[0] - middle) * Math.max(0, 1 - offset / height)
    + (positions[positions.length - 1] - limit - middle) * Math.max(0, 1 - (limit - offset) / height);
  let nearest = 0;
  for (let i = 1; i < positions.length; i++) {
    if (Math.abs(positions[i] - focus) < Math.abs(positions[nearest] - focus)) nearest = i;
  }
  // On a phone with a hardware keyboard, follow focus while it is in view.
  const focused = document.querySelector('.projects a:focus-visible');
  const keyboard = focused && threads.find(({ row }, i) =>
    row === focused && positions[i] >= offset && positions[i] <= offset + height);
  const next = keyboard || threads[nearest];
  if (next === reading) return;
  if (reading) {
    const bottom = reading.row.getBoundingClientRect().bottom;
    if (bottom < 0 || bottom > height) reading.clear();
    else reading.release();
  }
  reading = next;
  reading.show(null, !keyboard);
}

function scheduleScroll() {
  if (touch.matches && pending == null) pending = requestAnimationFrame(followScroll);
}
function resetThreads() {
  pageWidth = innerWidth;
  positions = null;
  threads.forEach(thread => thread.clear());
  reading = null;
  scheduleScroll();
}
window.addEventListener('scroll', scheduleScroll, { passive: true });
window.addEventListener('resize', () => {
  // Mobile address bars change the height even during a normal swipe.
  if (innerWidth !== pageWidth) resetThreads();
  else scheduleScroll();
});
window.addEventListener('pageshow', scheduleScroll);
touch.addEventListener('change', resetThreads);
reduce.addEventListener('change', resetThreads);
const layout = new ResizeObserver(() => {
  positions = null;
  scheduleScroll();
});
layout.observe(document.querySelector('main'));
threads.forEach(({ row }) => layout.observe(row));
scheduleScroll();
