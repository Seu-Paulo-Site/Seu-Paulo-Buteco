// The original 91 frames are packed into six 4 × 4 JPEG sheets.
const totalFrames = 91;
const columns = 4;
const framesPerSheet = columns * columns;
const clamp = (number: number) => Math.min(1, Math.max(0, number));

export function enableCanScroll(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>(".can-stage")!;
  const frames = stage.querySelector<HTMLElement>(".can-frames")!;
  frames.style.backgroundSize = `${columns * 100}% ${columns * 100}%`;
  const intro = stage.querySelector<HTMLElement>(".first-line")!;
  const invitation = stage.querySelector<HTMLElement>(".second-line")!;
  const skip = stage.querySelector<HTMLAnchorElement>(".can-foot a")!;
  const label = skip.querySelector<HTMLElement>(".scroll-label")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let enabled = false;
  let visible = false;
  let travel = 1;
  let animationFrame = 0;
  let renderedProgress = -1;
  let renderedFrame = -1;
  let sheets: HTMLImageElement[] = [];
  let imageFailed = false;

  function showFrame(frame: number) {
    if (frame === renderedFrame) return;

    const sheet = Math.floor(frame / framesPerSheet);
    const cell = frame % framesPerSheet;
    const step = 100 / (columns - 1);
    frames.style.backgroundImage = `url("${sheetUrl(sheet)}")`;
    frames.style.backgroundPosition = `${(cell % columns) * step}% ${Math.floor(cell / columns) * step}%`;
    renderedFrame = frame;
  }

  function sheetUrl(index: number) {
    return `/landing/giro/quadros-${index}.jpg`;
  }

  function draw() {
    animationFrame = 0;
    const progress = enabled
      ? clamp(-section.getBoundingClientRect().top / travel)
      : 0;
    if (progress !== renderedProgress) {
      const exit = clamp((progress - 0.1) / 0.32);
      const enter = clamp((progress - 0.36) / 0.34);
      intro.style.transform = `translateY(${-100 * exit}px)`;
      intro.style.opacity = String(1 - exit);
      if (exit === 1 && intro.contains(document.activeElement))
        skip.focus({ preventScroll: true });
      intro.inert = exit === 1;
      invitation.style.transform = `translateY(${100 * (1 - enter)}px)`;
      invitation.style.opacity = String(enter);
      invitation.setAttribute("aria-hidden", String(enter === 0));
      renderedProgress = progress;
    }
    if (enabled) showFrame(Math.round(progress * (totalFrames - 1)));
  }

  function schedule() {
    if (!animationFrame) animationFrame = requestAnimationFrame(draw);
  }

  function measure() {
    travel = Math.max(1, section.offsetHeight - 2 * stage.offsetHeight);
    schedule();
  }

  function setMotion(on: boolean) {
    enabled = on;
    section.classList.toggle("is-animated", on);
    if (!on) {
      frames.style.backgroundImage = "";
      renderedFrame = -1;
    }
    label.textContent = on ? "Role para girar" : "Conheça o cardápio";
    measure();
  }

  function configure() {
    if (reduced.matches || imageFailed) {
      setMotion(false);
      return;
    }

    if (!sheets.length) {
      sheets = Array.from(
        { length: Math.ceil(totalFrames / framesPerSheet) },
        (_, index) => {
          const image = new Image();
          image.onerror = () => {
            imageFailed = true;
            setMotion(false);
          };
          image.src = sheetUrl(index);
          return image;
        },
      );
    }
    setMotion(true);
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  });
  observer.observe(section);
  // Recheck the visible hero if WebKit coalesces scroll events during momentum.
  const scrollCheck = window.setInterval(() => {
    if (enabled && visible) schedule();
  }, 100);
  reduced.addEventListener("change", configure);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", measure);
  configure();
  return () => {
    reduced.removeEventListener("change", configure);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", measure);
    window.clearInterval(scrollCheck);
    observer.disconnect();
    for (const image of sheets) {
      image.onerror = null;
    }
    cancelAnimationFrame(animationFrame);
  };
}
