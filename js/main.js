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
const letterMusic = document.querySelector("#letter-music");
const musicToggle = document.querySelector("#letter-music-toggle");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let activeScene = intro;
let musicContext;
let musicGain;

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

function updateMusicToggle() {
  const playing = activeScene === letter && !letterMusic.paused &&
    !letterMusic.ended && !letterMusic.error &&
    (!musicContext || musicContext.state === "running");
  musicToggle.setAttribute("aria-pressed", String(playing));
}

function playLetterMusic() {
  if (musicContext && musicContext.state !== "running") {
    musicContext.resume().catch(updateMusicToggle);
  }
  letterMusic.play().then(updateMusicToggle, updateMusicToggle);
}

function prepareLetterMusic() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext || window.location.protocol === "file:") return;

  let context;
  try {
    context = new AudioContext();
    const gain = context.createGain();
    // Unlock playback on the envelope click while keeping it silent.
    gain.gain.value = 0;
    context.createMediaElementSource(letterMusic).connect(gain);
    gain.connect(context.destination);
    context.addEventListener("statechange", updateMusicToggle);
    musicContext = context;
    musicGain = gain;
  } catch {
    context?.close().catch(() => {});
    return;
  }

  playLetterMusic();
}

function startLetterMusic() {
  if (musicGain) {
    letterMusic.currentTime = 0;
    musicGain.gain.value = 1;
  }
  playLetterMusic();
}

function showLetter() {
  if (activeScene !== opening) return;

  openingVideo.pause();
  if (!openingVideo.ended || reducedMotion.matches) {
    showScene(letter, letterTitle);
    startLetterMusic();
    return;
  }

  mediaStage.classList.add("media-stage--outgoing");
  mediaStage.inert = true;
  letter.classList.add("letter-stage--arriving");
  showScene(letter, letterTitle, opening);
  startLetterMusic();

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

for (const event of ["playing", "pause", "ended", "error"]) {
  letterMusic.addEventListener(event, updateMusicToggle);
}

musicToggle.addEventListener("click", () => {
  if (!letterMusic.paused && !letterMusic.ended && musicToggle.getAttribute("aria-pressed") === "true") {
    letterMusic.pause();
  } else {
    playLetterMusic();
  }
});

openEnvelope.addEventListener("click", () => {
  if (activeScene !== envelope) return;

  prepareLetterMusic();
  showScene(opening, reducedMotion.matches ? null : skipOpening);
  playScene(openingVideo, opening, showLetter);
});

reducedMotion.addEventListener("change", (event) => {
  if (!event.matches) return;

  showEnvelope();
  showLetter();
});

playScene(introVideo, intro, showEnvelope);
