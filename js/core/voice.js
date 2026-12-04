function kmPhrase(km) { return km === 1 ? '1 quilômetro' : `${km} quilômetros`; }

export function voiceLine(sport, km, lastKmSeconds, avgSpeedMps) {
  if (sport === 'run') {
    const s = Math.round(lastKmSeconds);
    const m = Math.floor(s / 60), sec = s % 60;
    return `${kmPhrase(km)}. Ritmo ${m} minutos${sec ? ` e ${sec}` : ''}.`;
  }
  return `${kmPhrase(km)}. Velocidade média ${Math.round(avgSpeedMps * 3.6)} quilômetros por hora.`;
}
