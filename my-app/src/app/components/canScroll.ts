const movie = "/landing/giro-cadeira.mp4";
const clamp = (number: number) => Math.min(1, Math.max(0, number));

export function enableCanScroll(section: HTMLElement) {
  const stage = section.querySelector<HTMLElement>(".can-stage")!;
  const video = stage.querySelector("video")!;
  const canvas = stage.querySelector("canvas")!;
  const context = canvas.getContext("2d");
  if (!context) return;
  const intro = stage.querySelector<HTMLElement>(".first-line")!;
  const invitation = stage.querySelector<HTMLElement>(".second-line")!;
  const skip = stage.querySelector<HTMLAnchorElement>(".can-foot a")!;
  const label = skip.querySelector<HTMLElement>(".scroll-label")!;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let enabled = false;
  let animationFrame = 0;
  let requestedTime = 0;
  let mediaUrl: string | undefined;
  let loading: AbortController | undefined;

  // The hidden video only decodes frames. The artwork has no native player UI.
  function showFrame() {
    if (enabled && video.readyState >= 2) {
      context?.drawImage(video, 0, 0, canvas.width, canvas.height);
    }
    seek();
  }

  function seek() {
    if (
      enabled &&
      video.readyState >= 2 &&
      !video.seeking &&
      Math.abs(video.currentTime - requestedTime) > 1 / 65
    ) {
      video.currentTime = requestedTime;
    }
  }

  function draw() {
    animationFrame = 0;
    const travel = Math.max(1, section.offsetHeight - 2 * stage.offsetHeight);
    const progress = enabled
      ? clamp(-section.getBoundingClientRect().top / travel)
      : 0;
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
    // The clip contains 91 poses at 30 fps, including both endpoints.
    requestedTime = Math.round(progress * 90) / 30;
    seek();
  }
  function schedule() {
    if (!animationFrame) animationFrame = requestAnimationFrame(draw);
  }
  function setMotion(on: boolean) {
    enabled = on;
    section.classList.toggle("is-animated", on);
    if (!on) context?.clearRect(0, 0, canvas.width, canvas.height);
    label.textContent = on ? "Role para girar" : "Conheça o cardápio";
    draw();
  }
  function stop() {
    loading?.abort();
    loading = undefined;
    setMotion(false);
    if (mediaUrl) {
      video.removeAttribute("src");
      video.load();
      URL.revokeObjectURL(mediaUrl);
      mediaUrl = undefined;
    }
  }
  async function configure() {
    if (reduced.matches || !video.canPlayType("video/mp4")) {
      stop();
      return;
    }
    if (loading || mediaUrl) return;
    const request = new AbortController();
    loading = request;
    setMotion(true);
    try {
      const response = await fetch(movie, { signal: request.signal });
      if (!response.ok) throw new Error("Falha ao carregar o vídeo");
      const data = await response.blob();
      if (request.signal.aborted) return;
      // All frames remain seekable, including on hosts without HTTP range support.
      mediaUrl = URL.createObjectURL(data);
      video.preload = "auto";
      video.src = mediaUrl;
      video.load();
    } catch {
      if (!request.signal.aborted) stop();
    } finally {
      if (loading === request) loading = undefined;
    }
  }

  video.addEventListener("loadeddata", showFrame);
  video.addEventListener("seeked", showFrame);
  video.addEventListener("error", stop);
  reduced.addEventListener("change", configure);
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  void configure();
  return () => {
    reduced.removeEventListener("change", configure);
    video.removeEventListener("error", stop);
    video.removeEventListener("seeked", showFrame);
    video.removeEventListener("loadeddata", showFrame);
    window.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    cancelAnimationFrame(animationFrame);
    stop();
  };
}
