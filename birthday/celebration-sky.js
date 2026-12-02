const TAU = Math.PI * 2;
const colors = ['255, 169, 135', '255, 211, 146', '237, 149, 226', '163, 189, 255'];

export function createCelebrationSky(canvas) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 1, height = 1, age = 0, nextBurst = 0, active = false;
  let sky, sparks = [];
  const lanterns = Array.from({ length: 13 }, (_, i) => ({
    x: ((i * 37 + 8) % 101) / 101,
    y: ((i * 23 + 12) % 103) / 103,
    size: .45 + (i % 5) * .145,
    phase: i * 2.4
  }));

  function resize(w, h) {
    if (!ctx) return;
    const dpr = Math.min(devicePixelRatio || 1, 1.6);
    width = w;
    height = h;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#090c20');
    sky.addColorStop(.6, '#201328');
    sky.addColorStop(1, '#3c202e');
  }

  function burst(x, y, color) {
    const spacing = Math.min(height, width * 1.5);
    for (let i = 0; i < 64; i++) {
      const angle = i / 64 * TAU + Math.random() * .065;
      const speed = (.027 + Math.random() * .13) * spacing;
      sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        born: age, life: 1.35 + Math.random() * .9, color });
    }
  }

  function drawLantern(lantern) {
    const { x, y, size, phase } = lantern;
    const rise = reducedMotion ? 0 : age * (.018 + size * .018);
    const position = (y + rise) % 1.24;
    const lx = x * width + Math.sin(age * .55 + phase) * 13;
    const ly = (1.08 - position) * height;
    const s = (width < 600 ? 14 : 21) * size;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(.09 * Math.sin(age + phase));
    const halo = ctx.createRadialGradient(0, s * .28, 1, 0, s * .28, s * 2.65);
    halo.addColorStop(0, 'rgba(255, 157, 85, .34)');
    halo.addColorStop(1, 'rgba(255, 125, 55, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-s * 3, -s * 3, s * 6, s * 6);
    const paper = ctx.createLinearGradient(0, -s, 0, s);
    paper.addColorStop(0, '#8d4654');
    paper.addColorStop(.54, '#ec865f');
    paper.addColorStop(1, '#ffd891');
    ctx.fillStyle = paper;
    ctx.beginPath();
    ctx.moveTo(-s * .65, -s * .66);
    ctx.quadraticCurveTo(0, -s * 1.14, s * .65, -s * .66);
    ctx.bezierCurveTo(s * .78, -s * .22, s * .59, s * .45, s * .39, s * .72);
    ctx.quadraticCurveTo(0, s * .91, -s * .39, s * .72);
    ctx.bezierCurveTo(-s * .59, s * .45, -s * .78, -s * .22, -s * .65, -s * .66);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, s * .72, s * .41, s * .105, 0, 0, TAU);
    ctx.fillStyle = '#ffe3a6';
    ctx.fill();
    ctx.restore();
  }

  function render(dt) {
    if (!active || !ctx || !sky) return;
    age += dt;
    if (age >= nextBurst && (!reducedMotion || sparks.length === 0)) {
      const side = Math.round(nextBurst * 2) % 2;
      const x = width * (side ? .74 + Math.random() * .13 : .13 + Math.random() * .15);
      burst(x, height * (.21 + Math.random() * .24), colors[Math.floor(age) % colors.length]);
      nextBurst = age + 1.15 + Math.random() * .65;
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);
    lanterns.forEach(drawLantern);
    if (!reducedMotion) sparks = sparks.filter(p => age - p.born < p.life);
    ctx.lineWidth = 1.25;
    for (const p of sparks) {
      const t = reducedMotion ? .65 : age - p.born;
      const prev = Math.max(0, t - .085);
      const distance = v => (1 - Math.exp(-v * 1.12)) / 1.12;
      const x = p.x + p.vx * distance(t), y = p.y + p.vy * distance(t) + 17 * t * t;
      const a = .88 * Math.max(0, 1 - t / p.life);
      ctx.strokeStyle = `rgba(${p.color}, ${a * .78})`;
      ctx.fillStyle = `rgba(${p.color}, ${a})`;
      ctx.beginPath();
      ctx.moveTo(p.x + p.vx * distance(prev), p.y + p.vy * distance(prev) + 17 * prev * prev);
      ctx.lineTo(x, y);
      ctx.stroke();
      ctx.fillRect(x, y, 1.7, 1.7);
    }
  }

  return { resize, render, setActive(value) {
    active = value;
    canvas.hidden = !active;
    age = 0;
    sparks = [];
    nextBurst = 0;
    if (active) render(.23);
  } };
}
