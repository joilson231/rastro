// Mantém a tela acesa (Wake Lock + vídeo mudo em loop) e, opcionalmente,
// toca áudio quase silencioso para tentar manter a página viva com a tela apagada.
let lock = null, video = null, audio = null, wanted = false;

async function requestLock() {
  try { if ('wakeLock' in navigator) lock = await navigator.wakeLock.request('screen'); } catch { lock = null; }
}

function onVisible() {
  if (wanted && document.visibilityState === 'visible') {
    requestLock();
    video?.play().catch(() => {});
    audio?.play().catch(() => {});
  }
}
document.addEventListener('visibilitychange', onVisible);

// precisa ser chamado dentro de um toque do usuário
export function keepScreenOn() {
  wanted = true;
  requestLock();
  if (!video) {
    video = document.createElement('video');
    video.setAttribute('playsinline', '');
    video.setAttribute('muted', '');
    video.muted = true; video.loop = true;
    video.src = 'assets/keepawake.mp4';
    Object.assign(video.style, { position: 'fixed', width: '1px', height: '1px', opacity: '0.01', left: '0', top: '0', pointerEvents: 'none' });
    document.body.append(video);
  }
  video.play().catch(() => {});
}

export function startQuietAudio() {
  if (!audio) {
    audio = new Audio('assets/quiet.wav');
    audio.loop = true;
    audio.setAttribute('playsinline', '');
  }
  audio.play().catch(() => {});
  if ('mediaSession' in navigator) {
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: 'Rastro gravando', artist: 'Rastro' }); } catch { /* sem suporte */ }
  }
}

export function releaseAll() {
  wanted = false;
  lock?.release?.().catch?.(() => {}); lock = null;
  if (video) { video.pause(); video.remove(); video = null; }
  if (audio) { audio.pause(); audio = null; }
}

// iOS só libera a voz depois de uma fala iniciada por toque
export function unlockSpeech() {
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0; speechSynthesis.speak(u);
  } catch { /* sem voz */ }
}

export function speak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'pt-BR'; u.rate = 1.05;
    const v = speechSynthesis.getVoices().find((x) => x.lang?.toLowerCase().startsWith('pt'));
    if (v) u.voice = v;
    speechSynthesis.speak(u);
  } catch { /* sem voz */ }
}
