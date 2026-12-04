const intro = document.querySelector("#intro");
const envelope = document.querySelector("#envelope");
const envelopeNote = document.querySelector("#envelope-note");
const openEnvelope = document.querySelector("#open-envelope");
const letter = document.querySelector("#letter");
const letterTitle = document.querySelector("#letter-title");
const music = document.querySelector("#letter-music");
const musicToggle = document.querySelector("#letter-music-toggle");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const openingTimers = [];
const musicVolume = 0.55;
let revealObserver;
let opening = false;
let musicContext;
let musicGain;
let pauseTimer;

document.body.classList.add("intro-locked");
letter.inert = true;

function updateMusicToggle() {
  const playing = !music.paused && !music.ended && !music.error &&
    (!musicContext || musicContext.state === "running");
  musicToggle.setAttribute("aria-pressed", String(playing && !pauseTimer));
}

function setMusicGain(volume, duration) {
  const gain = musicGain.gain;
  const now = musicContext.currentTime;
  gain.cancelScheduledValues(now);
  gain.setValueAtTime(gain.value, now);
  gain.linearRampToValueAtTime(volume, now + duration);
}

function playMusic(fadeDuration) {
  window.clearTimeout(pauseTimer);
  pauseTimer = undefined;

  if (musicContext && musicContext.state !== "running") {
    musicContext.resume().catch(updateMusicToggle);
  }

  if (musicGain) {
    setMusicGain(musicVolume, fadeDuration);
  } else {
    music.volume = musicVolume;
  }

  music.play().then(updateMusicToggle, updateMusicToggle);
}

function startMusic() {
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (AudioContext && window.location.protocol !== "file:") {
    let context;
    try {
      context = new AudioContext();
      const gain = context.createGain();
      gain.gain.value = 0;
      context.createMediaElementSource(music).connect(gain);
      gain.connect(context.destination);
      context.addEventListener("statechange", updateMusicToggle);
      musicContext = context;
      musicGain = gain;
    } catch {
      context?.close().catch(() => {});
    }
  }

  playMusic(3);
}

function pauseMusic() {
  if (!musicGain) {
    music.pause();
    return;
  }

  setMusicGain(0, 0.6);
  pauseTimer = window.setTimeout(() => {
    pauseTimer = undefined;
    music.pause();
  }, 600);
  updateMusicToggle();
}

function prepareLetterReveal() {
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;

  const items = letter.querySelectorAll(
    ".letter__header, .letter__title, .letter__body > p, .letter__section h2, " +
    ".letter__services li, .letter__section > p, .letter__signature, " +
    ".letter__logo--signature, .letter__contact, .letter__imprint",
  );

  revealObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.remove("letter__reveal--pending");
      observer.unobserve(entry.target);
    }
  }, { threshold: 0.2 });

  for (const item of items) {
    item.classList.add("letter__reveal", "letter__reveal--pending");
    revealObserver.observe(item);
  }
}

function showLetter() {
  if (intro.inert) return;

  for (const timer of openingTimers) window.clearTimeout(timer);
  openingTimers.length = 0;

  intro.inert = true;
  document.body.classList.remove("intro-locked");
  letter.inert = false;
  musicToggle.hidden = false;
  window.scrollTo(0, 0);
  letterTitle.focus({ preventScroll: true });

  if (reducedMotion.matches) {
    intro.hidden = true;
    return;
  }

  prepareLetterReveal();
  intro.classList.add("intro--leaving");
  window.setTimeout(() => { intro.hidden = true; }, 600);
}

function unfoldNote() {
  const rect = envelopeNote.getBoundingClientRect();
  const unfolded = envelopeNote.cloneNode(true);
  unfolded.removeAttribute("id");
  unfolded.setAttribute("aria-hidden", "true");
  unfolded.className = "intro__unfold grain";
  unfolded.style.setProperty("--unfold-origin", [
    rect.top,
    window.innerWidth - rect.right,
    window.innerHeight - rect.bottom,
    rect.left,
  ].map((offset) => offset + "px").join(" "));
  intro.append(unfolded);

  envelopeNote.style.visibility = "hidden";
  envelope.classList.add("envelope--leaving");

  // Give the moving sheet its own starting layout before expanding it.
  unfolded.getBoundingClientRect();
  unfolded.classList.add("intro__unfold--expanded");
  intro.classList.add("intro--unfolding");
  openingTimers.push(window.setTimeout(showLetter, 1250));
}

function openLetter() {
  if (opening) return;
  opening = true;
  openEnvelope.setAttribute("aria-disabled", "true");
  startMusic();

  if (reducedMotion.matches) {
    showLetter();
    return;
  }

  intro.classList.add("intro--opening");
  envelope.classList.add("envelope--pressed");
  openingTimers.push(
    window.setTimeout(() => {
      envelope.classList.remove("envelope--pressed");
      envelope.classList.add("envelope--open");
    }, 170),
    window.setTimeout(() => envelope.classList.add("envelope--tucked"), 790),
    window.setTimeout(() => envelope.classList.add("envelope--raised"), 1420),
    window.setTimeout(unfoldNote, 3070),
  );
}

for (const event of ["playing", "pause", "ended", "error"]) {
  music.addEventListener(event, updateMusicToggle);
}

musicToggle.addEventListener("click", () => {
  if (musicToggle.getAttribute("aria-pressed") === "true") {
    pauseMusic();
  } else {
    playMusic(1.2);
  }
});

openEnvelope.addEventListener("click", openLetter);

reducedMotion.addEventListener("change", (event) => {
  if (!event.matches || !opening) return;
  showLetter();
  intro.hidden = true;
  revealObserver?.disconnect();
  for (const item of letter.querySelectorAll(".letter__reveal--pending")) {
    item.classList.remove("letter__reveal--pending");
  }
});
