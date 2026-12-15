// Small, self-contained illustrations. Each renderer accepts a normalized time,
// so playback, seeking, and the reduced-motion poster use exactly the same math.
window.createPaperFigure = (() => {
  const blue = "var(--plot-blue)",
    violet = "var(--plot-violet)",
    teal = "var(--plot-teal)";
  const orange = "var(--plot-orange)",
    faint = "var(--plot-faint)",
    ink = "var(--plot-label)",
    bg = "var(--global-bg-color)";
  const range = (n) => Array.from({ length: n }, (_, i) => i);
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const tau = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return (seed + 0.5) / 4294967296;
    };
  }
  function set(node, attrs) {
    for (const [key, val] of Object.entries(attrs)) node.setAttribute(key, val);
    return node;
  }
  function add(parent, tag, attrs, text) {
    const node = set(document.createElementNS("http://www.w3.org/2000/svg", tag), attrs);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }
  const label = (svg, x, y, text, fill = ink, anchor = "middle", size = 13) =>
    add(svg, "text", { x, y, fill, "text-anchor": anchor, "font-size": size, "font-weight": size >= 14 ? 500 : 400 }, text);
  const line = (svg, x1, y1, x2, y2, stroke = faint, width = 1) => add(svg, "line", { x1, y1, x2, y2, stroke, "stroke-width": width });
  const dot = (svg, cx, cy, r, fill) => add(svg, "circle", { cx, cy, r, fill });
  const rect = (svg, x, y, width, height, fill, rx = 0) => add(svg, "rect", { x, y, width, height, fill, rx });
  const path = (svg, d, stroke, width = 2) =>
    add(svg, "path", { d, stroke, "stroke-width": width, fill: "none", "stroke-linecap": "round", "stroke-linejoin": "round" });
  function star(svg, x, y, r, fill) {
    const points = range(10).map((i) => {
      const a = (tau * i) / 10,
        radius = i % 2 ? r * 0.46 : r;
      return [x + radius * Math.sin(a), y - radius * Math.cos(a)];
    });
    return add(svg, "polygon", { points: points.join(" "), fill, stroke: bg, "stroke-width": 1.15, "stroke-linejoin": "round" });
  }

  // Combine the x densities of Appendix D.4 with Example 1's shared block.
  // Both densities have the same independent y factor (1 + 0.8 cos(6πy))/2
  // on [-1,1]. Plot the derivative along (x,y) = (s,s), i.e. sx + sy.
  function diffusion(svg) {
    const plot = add(svg, "g", { "font-family": '"Times New Roman", Times, serif' });
    const group = "var(--score-red)",
      pooled = "var(--score-blue)";
    const bump = (y) => (Math.abs(y) < 1 ? y * Math.exp(1 - 1 / (1 - y * y)) : 0);
    const peak = bump(Math.sqrt(2 - Math.sqrt(3)));
    // Four-point Gauss–Legendre on 64 subintervals. Common factors in
    // the Gaussian kernel cancel in each log-density derivative.
    const quadrature = range(64).flatMap((i) =>
      [-0.8611363116, -0.3399810436, 0.3399810436, 0.8611363116].map((z) => {
        const u = (2 * i + 1 + z) / 64 - 1;
        return {
          u,
          w: Math.abs(z) > 0.5 ? 0.3478548451 : 0.6521451549,
          h: 1 + (0.65 * bump(u / 0.65)) / peak,
          common: 1 + 0.8 * Math.cos(6 * Math.PI * u),
        };
      })
    );
    const xs = range(261).map((i) => (i - 130) / 100);
    function scores(time) {
      const m = Math.exp(-time),
        variance = -Math.expm1(-2 * time);
      return xs.map((x) => {
        let p = 0,
          g = 0,
          dp = 0,
          dg = 0,
          c = 0,
          dc = 0;
        for (const { u, w, h, common } of quadrature) {
          const delta = m * u - x;
          const weight = w * Math.exp((-0.5 * delta * delta) / variance);
          p += weight;
          g += weight * h;
          dp += weight * delta;
          dg += weight * delta * h;
          c += weight * common;
          dc += weight * delta * common;
        }
        const base = dp / (variance * p),
          target = dg / (variance * g);
        const sharedY = dc / (variance * c);
        return [target + sharedY, base + sharedY, target - base];
      });
    }

    const title = "var(--global-text-color)";
    const dashed = { "stroke-dasharray": "5 3" };
    line(plot, 7, 12, 23, 12, group, 2.5);
    label(plot, 28, 17, "Group score", title, "start", 15);
    label(plot, 114, 17, "−", title, "middle", 17);
    set(line(plot, 128, 12, 146, 12, pooled, 2.2), dashed);
    label(plot, 151, 17, "Pooled score", title, "start", 15);
    label(plot, 240, 17, "=", title, "middle", 17);
    line(plot, 258, 12, 274, 12, teal, 2.5);
    label(plot, 279, 17, "Correction", title, "start", 15);

    // The shared inverse-hyperbolic-sine axis keeps the central features
    // legible as the common boundary terms grow by orders of magnitude.
    const Y = (value) => 76 - (44 * Math.asinh(value)) / Math.asinh(200);
    const width = 141;
    const panels = [32, 210].map((x) => {
      const X = (value) => x + (width * (value + 1.3)) / 2.6;
      for (const v of [-200, -5, 0, 5, 200]) {
        const y = Y(v);
        line(plot, x, y, x + width, y, v === 0 ? ink : faint, v === 0 ? 0.8 : 0.65);
        label(plot, x - 5, y + 3.8, String(v).replace("-", "−"), ink, "end", 11.5);
      }
      for (const v of [-1, 0, 1]) {
        const px = X(v);
        if (v) set(line(plot, px, 32, px, 120, ink, 0.8), { "stroke-dasharray": "1 2", opacity: 0.5 });
        label(plot, px, 132, v === -1 ? "−1" : v, ink, "middle", 12);
      }
      return X;
    });
    const full = path(plot, "", group, 2.5);
    const shared = set(path(plot, "", pooled, 1.9), dashed);
    const residual = path(plot, "", teal, 2.2);
    label(plot, 102, 151, "Depends on x and y", title, "middle", 14.5);
    label(plot, 280, 151, "Depends only on x", teal, "middle", 14.5);
    const scorePeak = label(plot, 73, 171, "", title, "middle", 14);
    const clock = label(plot, 180, 171, "", ink, "middle", 13.5);
    const offsetPeak = label(plot, 291, 171, "", teal, "middle", 14);
    let previousTime;
    return {
      duration: 11000,
      poster: 0.83,
      summary:
        "As noise falls, both scores develop the same ripples and sharp edges. These cancel in the difference. At each noise level, the second stage learns a smooth curve in x alone.",
      description:
        "The ripples come from y. Because the groups share the same independent y distribution, that part of the score cancels exactly. This illustration combines Example 1 with the x densities from Figure 1 and adds a shared y density proportional to 1 + 0.8 cos(6πy) on [−1, 1]. The curves show log-density derivatives along x = y as diffusion time t falls. Both panels use the same symmetric, log-like scale. Peaks are absolute maxima on this slice.",
      draw(t) {
        const progress = smooth(t / 0.78);
        const time = 0.02 * 0.08 ** progress;
        if (time === previousTime) return;
        previousTime = time;
        const values = scores(time);
        const peaks = [0, 0, 0];
        const paths = ["", "", ""];
        values.forEach((row, i) =>
          row.forEach((v, k) => {
            const X = panels[k === 2 ? 1 : 0];
            paths[k] += (i ? "L" : "M") + X(xs[i]).toFixed(2) + " " + Y(v).toFixed(2);
            peaks[k] = Math.max(peaks[k], Math.abs(v));
          })
        );
        [full, shared, residual].forEach((curve, k) => curve.setAttribute("d", paths[k]));
        scorePeak.textContent = "Peak score  " + Math.max(peaks[0], peaks[1]).toFixed(1);
        clock.textContent = "t = " + time.toFixed(4);
        offsetPeak.textContent = "Peak correction  " + peaks[2].toFixed(1);
      },
    };
  }

  // Equations 1, 3 and 4 in the looped-transformer paper. Two disjoint
  // eight-node paths, gamma = .98, normalized threshold = .5.
  function loops(svg) {
    const ids = range(16);
    const matrix = (fn) => ids.map((i) => ids.map((j) => fn(i, j)));
    const same = (i, j) => Math.floor(i / 8) === Math.floor(j / 8);
    const multiply = (a, b) => matrix((i, j) => ids.reduce((sum, k) => sum + a[i][k] * b[k][j], 0));
    let walk = matrix((i, j) => (i === j ? (i % 8 === 0 || i % 8 === 7 ? 0.75 : 0.5) : same(i, j) && Math.abs(i - j) === 1 ? 0.25 : 0));
    const frames = range(7).map((t) => {
      const alpha = 0.98 ** ((3 ** t - 1) / 2);
      const h = matrix((i, j) => alpha * walk[i][j] + (1 - alpha) / 16);
      const connected = matrix((i, j) => h[i][j] / Math.sqrt(h[i][i] * h[j][j]) > 0.5);
      walk = multiply(multiply(walk, walk), walk);
      return connected;
    });
    // Show one row of the all-pairs prediction: what can the model
    // identify as connected to A? The two physical paths never change.
    const title = "var(--global-text-color)";
    const question = label(svg, 10, 18, "Which dots can A reach?", title, "start", 16);
    const depth = label(svg, 350, 18, "", blue, "end", 14);
    const positions = ids.map((i) => [(i < 8 ? 22 : 205) + 19 * (i % 8), [79, 62, 67, 87, 79, 58, 60, 76, 76, 60, 57, 74, 90, 78, 61, 71][i]]);
    const edges = positions.map(([x, y], i) => {
      if (i % 8 === 0) return;
      const [u, v] = positions[i - 1];
      return line(svg, u, v, x, y, ink, 1.8);
    });
    const bridge = set(line(svg, 155, 76, 205, 76, orange, 2), { "stroke-dasharray": "4 4" });
    const cross = path(svg, "M176 60l8 8 M184 60l-8 8", orange, 2);
    const named = new Map([
      [0, "A"],
      [7, "B"],
      [8, "C"],
    ]);
    const nodes = positions.map(([x, y], i) => {
      const r = named.has(i) ? 10 : 5;
      const circle = set(dot(svg, x, y, r, bg), { stroke: ink, "stroke-width": 1.6 });
      const letter = named.has(i) ? label(svg, x, y + 4.6, named.get(i), ink, "middle", 13) : null;
      return { circle, letter };
    });
    const answer = label(svg, 180, 124, "", ink, "middle", 14);
    [question, depth, answer].forEach((text) => text.setAttribute("font-weight", 400));
    const phases = ["Too few loops", "Just enough", "Too many loops"].map((name, i) => {
      const x = 10 + 115 * i;
      return { rule: rect(svg, x, 141, 110, 3, faint, 1.5), text: label(svg, x + 55, 165, name, ink, "middle", 12.5) };
    });

    // Let the correct result linger as long as the two failure cases.
    const starts = [0, 0.105, 0.21, 0.335, 0.665, 0.835];
    const phasesAt = frames.map((row) => (!row[0][7] ? 0 : row[0][8] ? 2 : 1));
    return {
      duration: 12000,
      poster: 0.52,
      summary:
        "Each loop gives the transformer another pass over the graph. Filled dots show where it thinks A can go. Too many loops can make it see a path across the gap.",
      description:
        "A and B share a path. C belongs to a separate one. Filled dots show which nodes the model thinks A can reach. In this example, the fourth loop finds the whole first path. The fifth falsely connects the two paths. The model uses the paper’s analytic update with γ = 0.98 and a 0.5 threshold. The best depth depends on the graph.",
      draw(t) {
        const index = starts.filter((s) => t >= s).length - 1;
        const n = index + 1,
          state = frames[n][0],
          phase = phasesAt[n];
        const accent = [blue, teal, orange][phase];
        depth.textContent = n + (n === 1 ? " loop" : " loops");
        depth.setAttribute("fill", accent);
        answer.textContent = ["The model still misses B.", "The model finds B and stops at the gap.", "The model falsely connects A to C."][phase];
        answer.setAttribute("fill", accent);
        phases.forEach(({ rule, text }, i) => {
          rule.setAttribute("fill", phase === i ? accent : faint);
          text.setAttribute("fill", phase === i ? accent : ink);
        });
        // Stagger only the entrance of new predictions, never the graph itself.
        const elapsed = (t - starts[index]) * 12000;
        const firstNew = frames[n - 1][0].filter(Boolean).length;
        const reveal = (i) => (!state[i] ? 0 : i < firstNew ? 1 : smooth((elapsed - (i - firstNew) * 55) / 240));
        const falseLink = reveal(8);
        bridge.setAttribute("opacity", falseLink);
        cross.setAttribute("opacity", falseLink);
        nodes.forEach(({ circle, letter }, i) => {
          const amount = reveal(i),
            color = i < 8 ? blue : orange;
          set(circle, { fill: amount > 0 ? color : bg, stroke: amount > 0 ? color : ink, "fill-opacity": amount || 1 });
          if (letter) letter.setAttribute("fill", amount > 0.5 ? bg : ink);
          if (edges[i]) set(edges[i], { stroke: amount > 0 ? color : ink, "stroke-opacity": 0.48 + 0.52 * amount });
        });
      },
    };
  }

  function tacs(svg) {
    // TACS, Fig. 1(a). Keep the geometry of the parameter plane and move
    // the paper's key and path annotations alongside it for the 2:1 slot.
    const plot = add(svg, "g", { "font-family": 'Georgia, "Times New Roman", serif' });
    const black = "var(--global-text-color)";
    const gray = "var(--global-text-color-light)";
    const types = [
      [
        "Retrieval",
        "#dec71f",
        [
          [43, 44, 25.5, 15, -19],
          [144, 43, 26, 15, 16],
        ],
      ],
      [
        "Linguistic",
        "#5f8fe6",
        [
          [62, 137, 30, 17, 12],
          [105, 139, 24, 13, 0],
          [149, 139, 28, 16, -10],
        ],
      ],
      ["Factual", "#e34a3a", [[98, 95, 17, 14, 0]]],
      ["Format", "#d378b8", [[155, 86, 17, 24, 6]]],
      ["Q&A", "#3aa698", [[30, 154, 15.5, 15.5, 0]]],
    ];
    types.forEach(([name, color, regions], i) => {
      for (const [cx, cy, rx, ry, angle] of regions) {
        const region = add(plot, "g", { transform: `translate(${cx} ${cy}) rotate(${angle})`, fill: color });
        add(region, "ellipse", { rx, ry, opacity: 0.13 });
        add(region, "ellipse", { rx: rx * 0.72, ry: ry * 0.72, opacity: 0.26 });
      }
      const y = 65 + 21 * i;
      rect(plot, 234, y - 5, 10, 9, color);
      label(plot, 252, y + 4, name, black, "start", 14.5);
    });
    const arrow = (color, size) =>
      add(plot, "path", { d: `M0 0 L-${size} -${size * 0.42} L-${size * 0.73} 0 L-${size} ${size * 0.42} Z`, fill: color });
    line(plot, 6, 101, 201, 101, black, 1);
    line(plot, 101, 171, 101, 21, black, 1);
    arrow(black, 7).setAttribute("transform", "translate(203 101)");
    arrow(black, 7).setAttribute("transform", "translate(101 18) rotate(-90)");
    const theta = (x, y, index) => {
      const name = label(plot, x, y, "θ", black, "start", 16);
      name.setAttribute("font-style", "italic");
      add(name, "tspan", { "font-style": "normal", "font-size": 11, dy: 3 }, index);
    };
    theta(42, 152, 0);
    theta(207, 105, 1);
    theta(95, 12, 2);

    const start = [61, 137];
    const tracks = [
      { name: "Target-aligned", color: black, points: [start, [79, 123], [97, 94], [134, 93], [155, 82], [142, 48], [159, 38]] },
      { name: "Random subset", color: gray, points: [start, [79, 142], [103, 134], [125, 143], [150, 137], [170, 135]] },
    ].map(({ name, color, points }, index) => {
      const y = 14 + 21 * index;
      const style = index ? { "stroke-dasharray": "4 3" } : {};
      set(line(plot, 231, y, 249, y, color, 1.8), style);
      arrow(color, 6).setAttribute("transform", `translate(251 ${y})`);
      label(plot, 256, y + 4, name, black, "start", 14);
      const trace = set(add(plot, "polyline", { fill: "none", stroke: color, "stroke-width": 1.85, "stroke-linejoin": "round" }), style);
      const tip = arrow(color, 7);
      const stars = points
        .slice(1, -1)
        .map(([x, y]) => set(star(plot, x, y, 5.3, bg), { stroke: color, "stroke-width": 1.45, "stroke-linejoin": "miter" }));
      return (progress) => {
        const step = progress * (points.length - 1);
        const i = Math.min(points.length - 2, Math.floor(step));
        const [x, y] = points[i],
          [u, v] = points[i + 1];
        const head = [mix(x, u, step - i), mix(y, v, step - i)];
        trace.setAttribute("points", [...points.slice(0, i + 1), head].join(" "));
        set(tip, { transform: `translate(${head}) rotate(${(Math.atan2(v - y, u - x) * 360) / tau})`, opacity: smooth(step / 0.35) });
        stars.forEach((marker, j) => marker.setAttribute("opacity", smooth((step - j - 1) / 0.12)));
      };
    });
    dot(plot, ...start, 3.8, black);
    return {
      duration: 9000,
      poster: 0.84,
      summary:
        "The stars mark where training examples are evaluated. A random subset can miss useful regions. TACS ranks examples by their percentage drop in loss along the target-aligned path.",
      description:
        "Adapted from Figure 1(a). Both paths begin at θ₀. Colored regions show where different types of training data are useful. The dashed path stays in the linguistic region. The solid path also visits factual, format and retrieval regions. TACS scores each example by its relative drop in loss along the target-aligned path.",
      draw(t) {
        const progress = smooth(t / 0.7);
        tracks.forEach((render) => render(progress));
      },
    };
  }

  function curiosity(svg) {
    const means = [0.3, 0.76, 0.44, 0.88];
    // Illustrative predictor snapshots, not a trained model's outputs.
    const estimates = [
      [0.86, 0.53, 0.11, 0.27],
      [0.56, 0.45, 0.35, 0.46],
      [0.21, 0.58, 0.68, 0.77],
      [0.27, 0.72, 0.53, 0.67],
      [0.32, 0.79, 0.42, 0.82],
    ];
    const X = (v) => 36 + 168 * v;
    dot(svg, 22, 13, 4, teal);
    label(svg, 33, 17, "True mean", ink, "start");
    set(dot(svg, 117, 13, 4, bg), { stroke: blue, "stroke-width": 2 });
    label(svg, 128, 17, "Prediction", ink, "start");
    label(svg, 289, 17, "Curiosity", violet, "middle", 14);
    const rows = means.map((mean, i) => {
      const y = 43 + 30 * i;
      label(svg, 14, y + 4, "ABCD"[i]);
      line(svg, 36, y, 204, y, faint, 1.5);
      const gap = line(svg, X(mean), y, X(mean), y, blue, 1.8);
      set(dot(svg, X(mean), y, 4.6, teal), { stroke: bg, "stroke-width": 1.1 });
      const pred = set(dot(svg, 0, y, 3.9, bg), { stroke: blue, "stroke-width": 1.85 });
      set(rect(svg, 230, y - 4, 80, 8, faint, 1.5), { opacity: 0.66 });
      const bar = rect(svg, 230, y - 4, 80, 8, violet, 1.5);
      const number = label(svg, 354, y + 4, "", ink, "end", 12.5);
      return (k, f) => {
        const estimate = mix(estimates[k][i], estimates[k + 1][i], f);
        const error = (mean - estimate) ** 2;
        pred.setAttribute("cx", X(estimate));
        gap.setAttribute("x2", X(estimate));
        bar.setAttribute("width", (error / 0.4) * 80);
        number.textContent = error.toFixed(3);
      };
    });
    [0, 0.5, 1].forEach((n) => label(svg, X(n), 156, n, ink, "middle", 11));
    label(svg, 120, 174, "Mean reward");
    label(svg, 289, 174, "Squared error", violet);
    return {
      duration: 9500,
      poster: 0.24,
      description:
        "Four simulated bandit arms. The open markers represent illustrative predictions during offline training. The distance to the true mean reward is squared to produce each arm’s curiosity signal, shown in purple. These snapshots illustrate the training objective, not measured learning curves.",
      draw(t) {
        const step = 4 * (clamp(t / 0.78) - smooth((t - 0.88) / 0.12)),
          k = Math.min(3, Math.floor(step));
        rows.forEach((render) => render(k, smooth(step - k)));
      },
    };
  }

  function greedy(svg) {
    const plot = add(svg, "g", { "font-family": '"Times New Roman", Times, serif' });
    const axis = "var(--global-text-color)";
    const active = "var(--walk-blue)";
    const selected = "var(--walk-green)";
    const rand = random(81);
    const paths = range(12).map(() => {
      const values = [0];
      for (let i = 1; i <= 60; i++) values.push(values[i - 1] + 2 * rand() - 1);
      return { values, stop: 60 };
    });
    const stages = [
      [0, 12],
      [15, 6],
      [30, 3],
      [45, 2],
      [60, 1],
    ];
    let survivors = paths.slice();
    for (const [n, count] of stages.slice(1)) {
      survivors.sort((a, b) => b.values[n] - a.values[n]);
      survivors.splice(count).forEach((p) => (p.stop = n));
    }
    const winner = survivors[0];
    const all = paths.flatMap((p) => p.values.slice(0, p.stop + 1));
    const lo = Math.floor(Math.min(...all)),
      hi = Math.ceil(Math.max(...all));
    const X = (i) => 24 + 5.3 * i,
      Y = (v) => 145 - (115 * (v - lo)) / (hi - lo);
    label(plot, 24, 14, "Process value", axis, "start", 15);
    const counter = label(plot, 342, 14, "", selected, "end", 15);
    [lo, 0, hi].forEach((v) => {
      line(plot, 21, Y(v), 24, Y(v), axis, 0.8);
      label(plot, 18, Y(v) + 4, v, axis, "end", 12);
    });
    for (const [n, count] of stages) {
      set(line(plot, X(n), 23, X(n), 150, axis, 0.8), { opacity: 0.68 });
      label(plot, X(n), 169, n ? "Top " + count : "12", axis, "middle", 13);
    }
    const plots = paths
      .sort((a, b) => a.stop - b.stop || Number(a === winner) - Number(b === winner))
      .map((p) => {
        const curve = path(plot, "", active, 1.5),
          tip = dot(plot, 0, 0, 3, active);
        const points = p.values.map((v, k) => [X(k), Y(v)]);
        return (n) => {
          const end = Math.min(n, p.stop),
            k = Math.floor(end);
          const x = X(end),
            y = Y(mix(p.values[k], p.values[k + 1] ?? p.values[k], end - k));
          const dropped = n >= p.stop && p !== winner,
            won = n >= 60 && p === winner;
          set(curve, {
            d: "M" + points.slice(0, k + 1).join(" L") + " L" + x + "," + y,
            stroke: dropped ? ink : won ? selected : active,
            opacity: dropped ? 0.42 : won ? 1 : 0.73,
            "stroke-width": won ? 2 : dropped ? 0.95 : 1.35,
          });
          set(tip, {
            cx: x,
            cy: y,
            r: won ? 4.4 : dropped ? 2.3 : 3.1,
            stroke: bg,
            "stroke-width": 0.95,
            fill: dropped ? ink : won ? selected : active,
            opacity: dropped ? 0.6 : 1,
          });
        };
      });
    return {
      duration: 10500,
      poster: 0.87,
      description:
        "Twelve random walks start at zero with independent uniform increments. At each vertical line, only the highest current values survive. Gray traces stop at elimination. Greedy selection maximizes the chance of keeping the eventual winner under these assumptions. It can still miss the winner in a single run.",
      draw(t) {
        const n = Math.min(60, t * 72);
        plots.forEach((render) => render(n));
        const count = stages[Math.floor(n / 15)][1];
        counter.textContent = count === 1 ? "1 selected" : count + " remaining";
      },
    };
  }

  function rejection(svg) {
    // Rows are responses. A fixed set of example prefix scores determines
    // which half of the active batch continues after each reward evaluation.
    const scores = [
      [0.44, 0.85, 0.55, 0.38, 0.77, 0.28, 0.68, 0.19],
      [0, 0.58, 0.48, 0, 0.81, 0, 0.71, 0],
      [0, 0, 0, 0, 0.89, 0, 0.73, 0],
    ];
    const active = [range(8)];
    for (const stage of scores) {
      const ranked = active[active.length - 1].slice().sort((a, b) => stage[b] - stage[a]);
      active.push(ranked.slice(0, ranked.length / 2));
    }
    // Leave a narrow gutter between batches so the rejection marks stay clear.
    const X = (n) => 13 + n * 13 + 8 * Math.min(2, Math.floor(n / 8));
    const count = label(svg, 344, 15, "", teal, "end", 14);
    label(svg, 18, 15, "Generated tokens", ink, "start", 14);
    [8, 16].forEach((n) => set(line(svg, X(n) - 5.5, 23, X(n) - 5.5, 153), { "stroke-dasharray": "3 3", stroke: ink, opacity: 0.42 }));
    ["Score", "Rescore", "Select"].forEach((s, i) => label(svg, X(8 * (i + 1)) - 5.5, 173, s, ink, i === 2 ? "end" : "middle", 12));
    const rows = range(8).map((i) => {
      const y = 27 + i * 16;
      const tokens = range(24).map((k) => rect(svg, X(k), y, 10, 10, faint, 1.25));
      const marker = label(svg, 0, y + 10, "×", orange, "middle", 16);
      const badge = star(svg, 348, y + 5, 8, teal);
      const cut = active.findIndex((batch) => !batch.includes(i));
      const stop = cut < 0 ? 24 : cut * 8;
      return (n, done) => {
        const rejected = cut >= 0 && n >= stop;
        const selected = done && !rejected;
        tokens.forEach((token, k) => {
          const progress = clamp(n - k);
          const filled = k < stop && progress > 0;
          set(token, {
            fill: !filled ? faint : rejected ? ink : selected ? teal : blue,
            opacity: !filled ? 0.47 : rejected ? 0.34 : 0.93,
            width: filled ? 10 * progress : 10,
          });
        });
        set(marker, { x: X(stop) + (stop === 24 ? 7 : -5.5), stroke: bg, "stroke-width": 3, "paint-order": "stroke", opacity: rejected ? 1 : 0 });
        badge.setAttribute("opacity", selected ? 1 : 0);
      };
    });
    return {
      duration: 9200,
      poster: 0.92,
      description:
        "Each row is a candidate response. In this example, a reward model scores partial responses at two checkpoints. The lower half stops at each checkpoint, leaving two completions for final scoring. The star marks the selected response. Actual checkpoint timing depends on available memory.",
      draw(t) {
        const u = t * 3.55,
          k = Math.min(2, Math.floor(u)),
          n = (k + clamp((u - k) * 1.28)) * 8,
          done = n === 24;
        rows.forEach((render) => render(n, done));
        count.textContent = done ? "1 selected" : active[Math.floor(n / 8)].length + " active";
      },
    };
  }

  const scenes = {
    yang2026twostagescoreestimation: diffusion,
    yang2026learningextrapolatedepthlooped: loops,
    yang2026lettargetselectitself: tacs,
    yang2025incontextcuriositydistillingexploration: curiosity,
    yang2025greedyselectionindependentincrements: greedy,
    sun2024fastbestofndecodingspeculative: rejection,
  };
  return (svg, key) => scenes[key]?.(svg);
})();
