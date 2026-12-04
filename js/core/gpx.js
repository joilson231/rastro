const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toGPX(activity) {
  const pts = activity.points.filter((p) => !p.filled).map((p) =>
    `      <trkpt lat="${p.lat}" lon="${p.lon}">${p.alt != null ? `<ele>${p.alt}</ele>` : ''}<time>${new Date(p.t).toISOString()}</time></trkpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Rastro" xmlns="http://www.topografix.com/GPX/1/1">
  <trk>
    <name>${esc(activity.name || '')}</name>
    <type>${activity.sport === 'ride' ? 'cycling' : 'running'}</type>
    <trkseg>
${pts}
    </trkseg>
  </trk>
</gpx>
`;
}
