document.addEventListener("DOMContentLoaded", () => {
  const section = document.querySelector("[data-featured-papers]");
  if (!section) return;
  const items = Array.from(section.querySelectorAll("ol.bibliography > li"));
  if (!items.length) return;

  const nav = section.closest(".featured-papers-block").querySelector(".paper-navigation");
  const stage = section.querySelector(".paper-stage");
  const figure = stage.querySelector("figure");
  const svg = figure.querySelector("svg");
  const play = figure.querySelector("[data-play]");
  const expand = figure.querySelector("[data-expand]");
  const slider = figure.querySelector("input");
  const dialog = section.querySelector("dialog");
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let paused = motion.matches;
  let visible = false;
  let index = 0;
  let scene;
  let frame;
  let elapsed;
  let previous;

  function draw() {
    const progress = elapsed / scene.duration;
    scene.draw(progress);
    slider.value = Math.round(progress * 1000);
    slider.style.setProperty("--played", progress * 100 + "%");
    slider.setAttribute("aria-valuetext", Math.round(progress * 100) + "%");
  }

  function tick(now) {
    if (now - previous >= 1000 / 30) {
      elapsed = (elapsed + Math.min(now - previous, 100)) % scene.duration;
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }

  function syncPlayback() {
    cancelAnimationFrame(frame);
    play.title = paused ? "Play animation" : "Pause animation";
    play.setAttribute("aria-label", play.title);
    play.firstElementChild.className = paused ? "fa-solid fa-play" : "fa-solid fa-pause";
    if (scene && !paused && !document.hidden && (visible || dialog.open)) {
      previous = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }

  function show(i) {
    index = (i + items.length) % items.length;
    const current = items[index];
    items.forEach((item) => {
      item.hidden = item !== current;
    });
    const title = current.querySelector(".title").textContent.trim();
    nav.querySelector("[data-paper-announcement]").textContent = title;
    section.querySelector("ol").setAttribute("aria-label", title);
    svg.replaceChildren();
    scene = window.createPaperFigure?.(svg, current.querySelector(".publication-content").id);
    stage.hidden = !scene;
    if (scene) {
      const takeaway = current.querySelector(".publication-takeaway");
      if (scene.summary && takeaway) takeaway.textContent = scene.summary;
      dialog.querySelector("h3").textContent = title;
      dialog.querySelector("p").textContent = scene.description;
      svg.setAttribute("aria-label", scene.description);
      elapsed = scene.duration * (paused ? scene.poster : 0);
      draw();
    }
    syncPlayback();
  }

  section.classList.add("featured-papers-ready");
  nav.hidden = items.length < 2;
  nav.querySelector("[data-featured-papers-next]").onclick = () => show(index + 1);
  nav.querySelector("[data-featured-papers-prev]").onclick = () => show(index - 1);
  play.onclick = () => {
    paused = !paused;
    syncPlayback();
  };
  slider.oninput = () => {
    paused = true;
    elapsed = (scene.duration * slider.valueAsNumber) / 1000;
    syncPlayback();
    draw();
  };
  expand.onclick = () => {
    dialog.querySelector("p").before(figure);
    dialog.showModal();
    syncPlayback();
  };
  dialog.querySelector("button").onclick = () => dialog.close();
  dialog.onclose = () => {
    stage.append(figure);
    expand.focus({ preventScroll: true });
    syncPlayback();
  };
  motion.addEventListener("change", () => {
    paused = motion.matches;
    show(index);
  });
  document.addEventListener("visibilitychange", syncPlayback);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    stage.classList.toggle("in-view", visible);
    syncPlayback();
  }).observe(stage);
  show(0);
});
