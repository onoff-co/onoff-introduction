const intro = document.querySelector("#intro");
const envelope = document.querySelector("#envelope");
const opening = document.querySelector("#opening");
const letter = document.querySelector("#letter");
const mediaStage = document.querySelector("#media-stage");
const scenes = [intro, envelope, opening, letter];

const introVideo = document.querySelector("#intro-video");
const openingVideo = document.querySelector("#opening-video");
const openEnvelope = document.querySelector("#open-envelope");
const skipOpening = document.querySelector("#skip-opening");
const letterTitle = document.querySelector("#letter-title");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let activeScene = intro;

function showScene(scene, focusTarget, outgoingScene = null) {
  activeScene = scene;

  for (const item of scenes) {
    item.hidden = item !== scene && item !== outgoingScene;
  }

  mediaStage.hidden = scene === letter && outgoingScene === null;
  window.scrollTo(0, 0);
  focusTarget?.focus({ preventScroll: true });
}

function playScene(video, scene, advance) {
  if (reducedMotion.matches || video.error) {
    advance();
    return;
  }

  video.muted = true;
  video.play().catch(() => {
    if (activeScene === scene) {
      advance();
    }
  });
}

function showEnvelope() {
  if (activeScene !== intro) return;

  introVideo.pause();
  const focusTarget = intro.contains(document.activeElement)
    ? openEnvelope
    : null;
  showScene(envelope, focusTarget);
}

function showLetter() {
  if (activeScene !== opening) return;

  openingVideo.pause();
  if (!openingVideo.ended || reducedMotion.matches) {
    showScene(letter, letterTitle);
    return;
  }

  mediaStage.classList.add("media-stage--outgoing");
  mediaStage.inert = true;
  letter.classList.add("letter-stage--arriving");
  showScene(letter, letterTitle, opening);

  const animations = letter.getAnimations({ subtree: true });
  Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
    opening.hidden = true;
    mediaStage.hidden = true;
    mediaStage.inert = false;
    mediaStage.classList.remove("media-stage--outgoing");
    letter.classList.remove("letter-stage--arriving");
  });
}

introVideo.addEventListener("ended", showEnvelope);
introVideo.addEventListener("error", showEnvelope);

openingVideo.addEventListener("ended", showLetter);
openingVideo.addEventListener("error", showLetter);
skipOpening.addEventListener("click", showLetter);

openEnvelope.addEventListener("click", () => {
  if (activeScene !== envelope) return;

  showScene(opening, reducedMotion.matches ? null : skipOpening);
  playScene(openingVideo, opening, showLetter);
});

reducedMotion.addEventListener("change", (event) => {
  if (!event.matches) return;

  showEnvelope();
  showLetter();
});

playScene(introVideo, intro, showEnvelope);
