// All artwork is drawn locally.
function paintSky(canvas, daylight) {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  const ratio = Math.min(2, 3000 / w);
  canvas.width = Math.round(w * ratio);
  canvas.height = Math.round(h * ratio);
  const c = canvas.getContext("2d");
  c.scale(ratio, ratio);
  let seed = 425;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tau = Math.PI * 2,
    sin = Math.sin,
    cos = Math.cos;
  const compact = w < 520,
    tall = h > w * 0.6;
  const mid = w * (tall ? 0.53 : compact ? 0.695 : 0.53),
    y = h * (tall ? 0.19 : 0.305),
    size = Math.min(w * 0.085, h * (tall ? 0.067 : 0.158));
  const horizon = h * (tall ? 0.74 : 0.705);
  function gradient(top, bottom, colors) {
    let g = c.createLinearGradient(0, top, 0, bottom);
    colors.forEach((a, i) => g.addColorStop(i / (colors.length - 1), a));
    return g;
  }
  function glow(x, y, r, color) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + "00");
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function circle(x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function poly(color, ...v) {
    c.beginPath();
    c.moveTo(v[0], v[1]);
    for (let j = 2; j < v.length; j += 2) c.lineTo(v[j], v[j + 1]);
    c.fillStyle = color;
    c.closePath();
    c.fill();
  }
  function line(x, y, X, Y, color, width = 1) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(X, Y);
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke();
  }
  const pal = daylight
    ? ["#4286c8", "#83c8ed", "#ffdaba", "#ffb689"]
    : ["#090e36", "#292377", "#8556c1", "#ff9aaf"];
  c.fillStyle = gradient(0, horizon, pal);
  c.fillRect(0, 0, w, h);
  c.globalCompositeOperation = "screen";
  glow(mid, y, h * 0.77, daylight ? "#fff3adbe" : "#7494fdba");
  glow(mid, horizon, h * 0.44, "#ffc289");
  if (!daylight) {
    // Diagonal veils of light and a dense band of stardust.
    for (let i = 0; i < w * 2; i++) {
      const u = i / (w * 2),
        k = h * (0.3 + 0.16 * sin(10 * u) + 0.075 * sin(21 * u + 2) + 0.02 * sin(39 * u));
      const bottom = k + h * 0.065 * sin(u * 6);
      c.globalAlpha = (0.1 + rnd() * 0.12) * (0.6 + 0.4 * cos(17 * u));
      c.fillStyle = gradient(bottom - h * 0.52, bottom, [
        "transparent",
        "#3588fd",
        "#00dfeb",
        "transparent",
      ]);
      c.fillRect(u * w, bottom - h * 0.52, 1, h * 0.52);
    }
    c.globalAlpha = 1;
    for (let i = 0; i < w * 1.1; i++) {
      const x = w * rnd(),
        b = rnd() * h * 0.62,
        r = rnd() ** 6 * 1.05 + 0.18;
      c.globalAlpha = rnd() * 0.9 + 0.1;
      circle(x, b, r, "#f8f3ff");
      if (r > 1.09) {
        glow(x, b, 7, "#65caff");
        poly(
          "#f5fbff",
          x - 3,
          b,
          x - 0.6,
          b - 0.6,
          x,
          b - 5,
          x + 0.6,
          b - 0.6,
          x + 3,
          b,
          x + 0.6,
          b + 0.6,
          x,
          b + 5,
          x - 0.6,
          b + 0.6,
        );
      }
    }
    c.globalAlpha = 1;
    for (const [a, b, l] of [
      [0.344, 0.31, 0.073],
      [0.7, 0.2, 0.05],
      [0.254, 0.18, 0.03],
    ]) {
      let x = w * a,
        z = b * h,
        g = c.createLinearGradient(x, z, x + l * w, z - l * w * 0.45);
      g.addColorStop(0, "#fff");
      g.addColorStop(1, "transparent");
      line(x, z, x + l * w, z - l * w * 0.45, g, 1.25);
      glow(x, z, 5, "#c4faff");
    }
  }
  c.globalCompositeOperation = "source-over";
  for (let i = 0; i < 29; i++) {
    let x = rnd() * w,
      b = (daylight ? 0.17 : 0.39) * h + rnd() * h * 0.34,
      s = rnd() * h * 0.07 + 2;
    c.globalAlpha = daylight ? 0.32 : 0.1;
    for (let j = 0; j < 12; j++) {
      c.fillStyle = "#ffeedc";
      c.beginPath();
      c.ellipse(x + j * s * 0.6, b, s * 1.55, rnd() * s * (daylight ? 1 : 0.23), 0, Math.PI, tau);
      c.fill();
    }
  }
  c.globalAlpha = 1;
  if (!daylight) {
    c.save();
    c.translate(mid, y);
    c.rotate(-0.32);
    c.globalCompositeOperation = "screen";
    glow(0, 0, size * 1.7, "#ff9cca");
    c.globalCompositeOperation = "source-over";
    function rings(start) {
      for (const [r, th, color] of [
        [1.39, 0.14, "#ffd7c96b"],
        [1.56, 0.095, "#fff4dcdb"],
        [1.66, 0.032, "#fff5ec"],
        [1.78, 0.012, "#fff4df"],
      ]) {
        c.beginPath();
        c.ellipse(0, 0, size * r, size * r * 0.195, 0, start, start + Math.PI);
        c.lineWidth = size * th;
        c.strokeStyle = color;
        c.stroke();
      }
    }
    rings(Math.PI);
    circle(0, 0, size, gradient(-size, size, ["#fff8d5", "#ffbcac", "#f28cc2", "#9f66da", "#694baf"]));
    c.save();
    c.clip();
    for (let i = 0; i < 60; i++) {
      let b = (rnd() * 2 - 1) * size;
      c.beginPath();
      c.ellipse(0, b - size * 0.25, size * 1.3, size * 0.24, 0, 0, Math.PI);
      c.lineWidth = rnd() * 2;
      c.strokeStyle = "#fff6d92a";
      c.stroke();
    }
    c.restore();
    rings(0);
    c.restore();
    circle(mid + size * 1.95, y - size * 0.48, size * 0.105, "#fff2d4");
  } else {
    glow(mid, y, h * 0.43, "#fff4c8ad");
    circle(mid, y, size * 0.86, "#fff7da");
    for (const [dx, dy, scale] of [
      [-0.17, -0.06, 1],
      [0.135, 0.09, 0.54],
      [-0.25, 0.14, 0.36],
    ]) {
      let x = mid + dx * w,
        b = y + dy * h,
        r = size * 0.38 * scale;
      c.save();
      c.translate(x, b);
      c.scale(r, r);
      poly("#6f3e45", -0.18, 1.72, 0.18, 1.72, 0.14, 2, -0.14, 2);
      line(-0.3, 1.35, -0.15, 1.8, "#753e3d", 0.065);
      line(0.3, 1.35, 0.15, 1.8, "#753e3d", 0.065);
      for (let k of [1, 0.68, 0.31]) {
        c.beginPath();
        c.moveTo(0, -1);
        c.bezierCurveTo(1.5 * k, -1, 1.18 * k, 0.5, 0.3 * k, 1.45);
        c.lineTo(-0.3 * k, 1.45);
        c.bezierCurveTo(-1.18 * k, 0.5, -1.5 * k, -1, 0, -1);
        c.fillStyle = k === 0.68 ? "#fff1ca" : "#f06949";
        c.fill();
      }
      c.restore();
    }
  }
  // Jagged peaks, snowfields and progressively darker forested shores.
  const rocks = daylight
    ? ["#ac99b1", "#787ea5", "#525f86", "#334c6d", "#172c4d"]
    : ["#985fa6", "#654a99", "#393477", "#20235a", "#0c1534"];
  function tree(x, b, s, col) {
    c.fillStyle = col;
    c.fillRect(x - s * 0.014, b - s * 0.68, s * 0.028, s * 0.68);
    for (let j = 0; j < 8; j++) {
      const a = b - s + s * j * 0.1,
        r = s * (0.046 + j * 0.019);
      poly(
        col,
        x,
        a,
        x - r * (0.7 + rnd() * 0.48),
        a + s * 0.28,
        x,
        a + s * 0.215,
        x + r * (0.7 + rnd() * 0.48),
        a + s * 0.28,
      );
    }
  }
  for (let j = 0; j < 4; j++) {
    let step = w / 14,
      peaks = Array.from(
        { length: 16 },
        (_, i) =>
          horizon -
          h * (0.04 + rnd() * 0.24) * (1 - j * 0.21) * Math.min(1, 0.28 + Math.abs(i / 14 - 0.52) * 5),
      );
    for (let i = 0; i < w; i++) {
      let u = i / step,
        k = Math.floor(u),
        a = i / w;
      let b =
        peaks[k] +
        (peaks[k + 1] - peaks[k]) * (u - k) +
        sin(i * 0.056 + j) * 3 +
        sin(i * 0.22) * 1.2 +
        rnd() * 2;
      if (j >= 2) b += (1 - Math.min(1, Math.abs(a - 0.54) * 5)) * h * 0.065;
      c.fillStyle = rocks[j];
      c.fillRect(i, b, 1.2, horizon - b + 1);
      if (j === 0 || j === 1) {
        let slope = peaks[k] < peaks[k + 1];
        c.fillStyle = slope ? "#ffadca54" : "#f9ddff20";
        c.fillRect(i, b, 1.2, Math.max(0, (horizon - b) * (0.24 + sin(i * 0.15) * 0.12 + rnd() * 0.07)));
      }
      if (j >= 2 && rnd() > 0.46 && b < horizon) tree(i, b + 3, rnd() * h * 0.046, rocks[j]);
    }
  }
  // Mirror the skyline with progressively longer broken ripples.
  for (let b = 0; b < h - horizon; b++) {
    let t = b / (h - horizon),
      dx = (rnd() - 0.5) * (3 + t * 25);
    c.drawImage(
      canvas,
      0,
      (horizon - b * 1.64 - 1) * ratio,
      canvas.width,
      ratio,
      dx,
      horizon + b,
      w,
      1.1,
    );
  }
  c.fillStyle = gradient(
    horizon,
    h,
    daylight ? ["#fda79050", "#3782b7bc"] : ["#af85ef52", "#353981a0", "#131839e6"],
  );
  c.fillRect(0, horizon, w, h - horizon);
  for (let i = 0; i < w * 1.3; i++) {
    let x = w * rnd(),
      b = rnd() * (h - horizon);
    c.fillStyle = rnd() > 0.5 ? "#b2ddff30" : "#16184d35";
    c.fillRect(x, horizon + b, rnd() * w * 0.043, 0.3 + rnd());
  }
  for (let i = 0; i < 180; i++) {
    let u = rnd(),
      l = rnd() * size * 0.65;
    c.fillStyle = daylight ? "#fff5bfad" : "#ffccea99";
    c.fillRect(
      mid + (rnd() - 0.5) * size * (0.42 + u * 2) - l / 2,
      horizon + u * (h - horizon),
      l,
      0.3 + rnd(),
    );
  }
  for (let side of [-1, 1]) {
    c.save();
    if (side === 1) {
      c.translate(w, 0);
      c.scale(-1, 1);
    }
    const edge = w * (side === 1 ? 0.36 : 0.455);
    for (let x = 0; x < edge; x++) {
      let t = x / edge,
        b =
          h *
          (0.68 +
            0.225 * t +
            0.014 * sin(t * 11) +
            0.006 * sin(x * 0.13) +
            0.12 * Math.max(0, (t - 0.91) / 0.09) ** 2);
      c.fillStyle = rocks[4];
      c.fillRect(x, b, 1.5, h - b);
      if (rnd() > 0.69 && t < 0.92)
        tree(x, b + 2, (0.05 + rnd() ** 2 * 0.41) * Math.min(h, w * 0.36) * (1 - t), rocks[4]);
    }
    c.restore();
  }
  // A small hiker on the rock.
  const ink = daylight ? "#142c49" : "#080e26";
  c.save();
  c.translate(w * 0.424, h * 0.899);
  const scale = Math.min(h / 250, w / 490);
  c.scale(scale, scale);
  poly(ink, -42, 0, -13, -4, 7, -4, 26, 1, 30, 7, 20, 10, 13, 30, -47, 30);
  line(-2, -15, -4, -3, ink, 3.5);
  line(2, -15, 4, -3, ink, 3.5);
  poly(ink, -5, -24, 4, -24, 6, -12, -6, -12);
  circle(0, -28, 4.1, ink);
  circle(-4, -18, 4.5, ink);
  poly("#ff6c53", 4, -25, -6, -24, -13, -28, -23, -26, -30, -30, -23, -24, -14, -24, -7, -21, 4, -22);
  c.restore();
  let shade = c.createLinearGradient(0, 0, w, 0);
  [0.88, 0.62, 0, 0, 0.63].forEach((v, i) =>
    shade.addColorStop(
      [0, 0.23, 0.426, 0.66, 1][i],
      daylight ? "rgba(15,43,79," + v * 0.9 + ")" : "rgba(8,10,41," + v + ")",
    ),
  );
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
}
