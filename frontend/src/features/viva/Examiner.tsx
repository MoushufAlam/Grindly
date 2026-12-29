import { useEffect, useId, useRef } from 'react';

/**
 * The examiner: a shaded, semi-realistic interviewer drawn in SVG and animated by code.
 * Idle: breathing, blinking, drifting gaze, tiny head movement.
 * Talking: lips open and close in syllables, jaw and brows move, head nods, shoulders shift, a hand gestures.
 * Everything runs in one animation frame loop that writes straight to the SVG, so React never re-renders it.
 * (A photo-based version lives in ExaminerPhoto.tsx.)
 */
const BOOKS: [string, number][] = [['#c0553f', 14], ['#3f6e9c', 10], ['#e1b64b', 16], ['#4b7a5a', 12], ['#8e6bb0', 10], ['#d8d2c6', 14]];

export function Examiner({ talking = false, woman = false }: { talking?: boolean; woman?: boolean }) {
  const uid = useId().replace(/:/g, '');
  const svg = useRef<SVGSVGElement>(null);
  const talkingRef = useRef(talking);
  talkingRef.current = talking;

  useEffect(() => {
    const root = svg.current;
    if (!root) return;
    const $ = (name: string) => root.querySelector<SVGElement>(`[data-r="${name}"]`) as SVGElement;
    const body = $('body'), head = $('head'), brows = $('brows'), gazeL = $('gazeL'), gazeR = $('gazeR');
    const lidL = $('lidL'), lidR = $('lidR'), cavity = $('cavity'), clip = $('clip'), tongue = $('tongue');
    const teeth = $('teeth'), upper = $('upper'), lower = $('lower'), chin = $('chin'), hand = $('hand');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let raf = 0;
    let open = 0, openTarget = 0, wide = 1, wideTarget = 1;
    let nextSyllable = 0, nextBlink = 1500, blinkStart = -1, nextGaze = 2000, gx = 0, gy = 0, gtx = 0, gty = 0;
    let pauseUntil = 0, nextPause = 1800, talkAmount = 0, last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(now - last, 50);
      last = now;
      const t = now / 1000;
      const speaking = talkingRef.current;
      talkAmount += ((speaking ? 1 : 0) - talkAmount) * Math.min(1, dt / 160);

      // Syllables: a new mouth shape every 90-210 ms, with short breaths between phrases.
      if (speaking) {
        if (now > nextPause) {
          pauseUntil = now + 250 + Math.random() * 300;
          nextPause = now + 1400 + Math.random() * 1800;
        }
        if (now > nextSyllable) {
          nextSyllable = now + 90 + Math.random() * 120;
          const vowel = Math.random();
          openTarget = now < pauseUntil ? 0 : vowel < 0.18 ? 0.12 : 0.3 + Math.random() * 0.7;
          wideTarget = vowel > 0.8 ? 0.72 : vowel < 0.35 ? 1.12 : 0.95;
        }
      } else {
        openTarget = 0;
        wideTarget = 1;
      }
      const ease = 1 - Math.exp(-dt / 38);
      open += (openTarget - open) * ease;
      wide += (wideTarget - wide) * ease;

      // Mouth: the cavity is a lens that grows downward; the lips follow it.
      const a = 17 * wide;
      const depth = open * 15;
      const smile = 1.4 * (1 - talkAmount * 0.6);
      const cav = `M${-a} ${-smile} Q0 -3 ${a} ${-smile} Q0 ${2 * depth + 3} ${-a} ${-smile}Z`;
      cavity.setAttribute('d', cav);
      clip.setAttribute('d', cav);
      cavity.style.opacity = open > 0.04 ? '1' : '0';
      teeth.setAttribute('height', String(2 + open * 6));
      tongue.setAttribute('cy', String(depth * 1.55 + 1));
      tongue.setAttribute('rx', String(a * 0.5));
      upper.setAttribute('d',
        `M${-a - 1} ${-smile} Q${-a * 0.5} -7.5 0 -5.2 Q${a * 0.5} -7.5 ${a + 1} ${-smile} Q${a * 0.55} -1.2 0 -1.6 Q${-a * 0.55} -1.2 ${-a - 1} ${-smile}Z`);
      lower.setAttribute('d',
        `M${-a + 1.5} ${-smile + 0.6} Q0 5.5 ${a - 1.5} ${-smile + 0.6} Q${a * 0.55} 12 0 12.5 Q${-a * 0.55} 12 ${-a + 1.5} ${-smile + 0.6}Z`);
      lower.setAttribute('transform', `translate(0 ${depth * 0.95})`);
      chin.setAttribute('transform', `translate(0 ${depth * 0.55})`);

      // Blink every 2-6 s, 140 ms long.
      if (now > nextBlink && blinkStart < 0) {
        blinkStart = now;
        nextBlink = now + 2200 + Math.random() * 3800;
      }
      let lid = 0;
      if (blinkStart >= 0) {
        const p = (now - blinkStart) / 140;
        lid = p >= 1 ? 0 : Math.sin(p * Math.PI);
        if (p >= 1) blinkStart = -1;
      }
      lidL.setAttribute('transform', `translate(175 197) scale(1 ${0.02 + lid * 0.98})`);
      lidR.setAttribute('transform', `translate(225 197) scale(1 ${0.02 + lid * 0.98})`);

      // Gaze drifts, and now and then glances aside like someone checking notes.
      if (now > nextGaze) {
        nextGaze = now + 1200 + Math.random() * 2600;
        const away = Math.random() < 0.25;
        gtx = away ? (Math.random() - 0.5) * 7 : (Math.random() - 0.5) * 1.6;
        gty = away ? 1.5 + Math.random() * 1.5 : (Math.random() - 0.5);
      }
      gx += (gtx - gx) * Math.min(1, dt / 90);
      gy += (gty - gy) * Math.min(1, dt / 90);
      gazeL.setAttribute('transform', `translate(${gx} ${gy})`);
      gazeR.setAttribute('transform', `translate(${gx} ${gy})`);

      if (!reduce) {
        // Body: slow breathing, a little weight shift, more life while speaking.
        const breath = Math.sin(t * 1.5);
        const sway = Math.sin(t * 0.55) * 1.4 + Math.sin(t * 1.3) * 0.5 * talkAmount;
        body.setAttribute('transform',
          `translate(${sway * 1.6} ${breath * 1.8 - talkAmount * Math.abs(Math.sin(t * 2.2)) * 2}) rotate(${sway * 0.25} 200 500)`);
        // Head: gentle drift, and nods on stressed syllables.
        const nod = talkAmount * (Math.sin(t * 3.1) * 1.4 + open * 1.6);
        head.setAttribute('transform',
          `translate(${Math.sin(t * 0.7) * 1.4 + sway * 1.2} ${breath * 0.8 + nod}) rotate(${Math.sin(t * 0.45) * 1.1 + talkAmount * Math.sin(t * 1.7) * 1.3} 200 300)`);
        // Brows lift on emphasis.
        brows.setAttribute('transform', `translate(0 ${-talkAmount * (open * 2.5 + Math.max(0, Math.sin(t * 1.1)) * 1.2)})`);
        // A hand rises into view while explaining.
        const lift = talkAmount * (0.55 + 0.45 * Math.sin(t * 1.4));
        hand.setAttribute('transform', `translate(${Math.sin(t * 2.3) * 3 * talkAmount} ${150 - lift * 120}) rotate(${Math.sin(t * 2.3) * 4 * talkAmount} 330 480)`);
        hand.style.opacity = String(Math.min(1, talkAmount * 1.4));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  const id = (n: string) => `${n}-${uid}`;
  const ref = (n: string) => `url(#${id(n)})`;
  return (
    <svg ref={svg} className="examiner pro" viewBox="45 60 310 440" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <defs>
        <linearGradient id={id('wall')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#dfe3ea" /><stop offset="1" stopColor="#b9c0cd" />
        </linearGradient>
        <radialGradient id={id('light')} cx="0.15" cy="0.3" r="0.7">
          <stop offset="0" stopColor="#fffaf0" stopOpacity="0.95" /><stop offset="1" stopColor="#fffaf0" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('skin')} cx="0.45" cy="0.38" r="0.75">
          <stop offset="0" stopColor="#e0a883" /><stop offset="0.7" stopColor="#cf9570" /><stop offset="1" stopColor="#b97c58" />
        </radialGradient>
        <linearGradient id={id('neck')} x1="0" x2="1">
          <stop offset="0" stopColor="#b77a56" /><stop offset="0.5" stopColor="#c8895f" /><stop offset="1" stopColor="#a96e4c" />
        </linearGradient>
        <linearGradient id={id('coat')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#363c4c" /><stop offset="1" stopColor="#1d212c" />
        </linearGradient>
        <linearGradient id={id('hair')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2c211c" /><stop offset="1" stopColor="#120d0b" />
        </linearGradient>
        <radialGradient id={id('iris')} cx="0.5" cy="0.45" r="0.6">
          <stop offset="0" stopColor="#8a5a3a" /><stop offset="0.7" stopColor="#4a2c1b" /><stop offset="1" stopColor="#1f120b" />
        </radialGradient>
        <radialGradient id={id('shade')} cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#000" stopOpacity="0.25" /><stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        <filter id={id('blur')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7" /></filter>
        <filter id={id('soft')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.6" /></filter>
        <clipPath id={id('mouth')}><path data-r="clip" d="" /></clipPath>
      </defs>

      {/* Office, softly out of focus */}
      <rect x="-1800" y="-600" width="4000" height="1600" fill={ref('wall')} />
      <g filter={ref('blur')} opacity="0.9">
        <rect x="262" y="40" width="150" height="330" fill="#8d8579" />
        {[0, 1, 2].map((r) => (
          <g key={r} transform={`translate(0 ${r * 100})`}>
            <rect x="270" y="52" width="130" height="6" fill="#6d665c" />
            {BOOKS.map(([c, w], i) => (
              <rect key={i} x={276 + BOOKS.slice(0, i).reduce((s, b) => s + b[1] + 3, 0)} y={r === 1 ? 22 : 14} width={w} height={r === 1 ? 32 : 40} fill={c} />
            ))}
          </g>
        ))}
        <rect x="-10" y="30" width="110" height="200" fill="#f4f1ea" />
        <rect x="46" y="30" width="4" height="200" fill="#c8c2b6" />
      </g>
      <rect width="400" height="500" fill={ref('light')} />
      <rect x="-1800" y="495" width="4000" height="600" fill="#1d212c" />

      {/* Torso */}
      <g data-r="body">
        <rect x="-100" y="470" width="600" height="120" fill="#1d212c" />
        <g transform="translate(0 -26)">
        <path d="M-10 500 C0 410 70 372 150 356 L250 356 C330 372 400 410 410 500Z" fill={ref('coat')} />
        <path d="M164 270 L164 366 Q200 396 236 366 L236 270Z" fill={ref('neck')} />
        <ellipse cx="200" cy="314" rx="32" ry="10" fill="#3a2014" opacity="0.2" filter={ref('soft')} />
        <path d="M150 356 L200 372 L250 356 L236 400 L200 440 L164 400Z" fill="#f2efea" />
        <path d="M150 356 L186 372 L164 404Z M250 356 L214 372 L236 404Z" fill="#dcd8d1" />
        <path d="M150 356 L124 372 L98 500 L172 500 L196 446 L162 402Z" fill="#2a2f3d" />
        <path d="M250 356 L276 372 L302 500 L228 500 L204 446 L238 402Z" fill="#2a2f3d" />
        <path d="M150 356 L162 402 L196 446 M250 356 L238 402 L204 446" fill="none" stroke="#14171f" strokeWidth="1.5" opacity="0.7" />
        <ellipse cx="200" cy="352" rx="40" ry="14" fill={ref('shade')} />
        <g data-r="hand" style={{ opacity: 0 }}>
          <path d="M300 520 C296 470 300 436 312 420 C318 412 330 414 332 424 L334 460 L340 418 C342 408 354 408 355 418 L354 462 L362 424 C364 414 376 416 376 426 L372 470 L378 446 C381 438 392 441 391 450 C388 480 384 504 376 520Z" fill={ref('skin')} />
          <path d="M290 500 L388 500 L392 560 L286 560Z" fill="#f2efea" />
        </g>
        </g>
      </g>

      {/* Head */}
      <g data-r="head">
        {woman && <path d="M128 200 C118 112 160 78 200 78 C242 78 282 112 272 200 C268 262 282 318 292 352 C262 372 238 366 232 340 L168 340 C162 366 138 372 108 352 C118 318 132 262 128 200Z" fill={ref('hair')} />}
        <ellipse cx="137" cy="222" rx="9" ry="19" fill="#c28660" />
        <ellipse cx="263" cy="222" rx="9" ry="19" fill="#c28660" />
        <ellipse cx="138" cy="224" rx="4" ry="11" fill="#a96e4c" opacity="0.6" />
        <ellipse cx="262" cy="224" rx="4" ry="11" fill="#a96e4c" opacity="0.6" />
        <path d="M140 190 C140 138 166 108 200 108 C234 108 260 138 260 190 C260 252 238 300 200 306 C162 300 140 252 140 190Z" fill={ref('skin')} />
        <path d="M142 214 C146 262 168 298 200 306 C176 290 160 262 156 224Z" fill="#8a5538" opacity="0.28" />
        <path d="M258 214 C254 262 232 298 200 306 C224 290 240 262 244 224Z" fill="#8a5538" opacity="0.28" />
        <ellipse cx="200" cy="296" rx="26" ry="9" fill="#8a5538" opacity="0.18" filter={ref('soft')} />
        <g data-r="chin"><ellipse cx="200" cy="291" rx="9" ry="3.4" fill="#fff" opacity="0.1" filter={ref('soft')} /></g>
        <ellipse cx="158" cy="246" rx="15" ry="10" fill="#d97f66" opacity="0.2" filter={ref('soft')} />
        <ellipse cx="242" cy="246" rx="15" ry="10" fill="#d97f66" opacity="0.2" filter={ref('soft')} />
        <path d="M156 252 C168 296 232 296 244 252 C236 284 164 284 156 252Z" fill="#2b1d17" opacity="0.14" />

        {[175, 225].map((cx, i) => (
          <g key={cx}>
            <ellipse cx={cx} cy="204" rx="17" ry="9" fill="#a56d4d" opacity="0.28" filter={ref('soft')} />
            <clipPath id={id(`eye${i}`)}><path d={`M${cx - 13} 204 Q${cx} 192 ${cx + 13} 204 Q${cx} 213 ${cx - 13} 204Z`} /></clipPath>
            <path d={`M${cx - 13} 204 Q${cx} 192 ${cx + 13} 204 Q${cx} 213 ${cx - 13} 204Z`} fill="#f3ece4" />
            <g clipPath={`url(#${id(`eye${i}`)})`}>
              <g data-r={i === 0 ? 'gazeL' : 'gazeR'}>
                <circle cx={cx} cy="203" r="6.6" fill={ref('iris')} />
                <circle cx={cx} cy="203" r="3" fill="#0b0605" />
                <circle cx={cx + 2.4} cy="200.8" r="1.5" fill="#fff" opacity="0.9" />
              </g>
              <ellipse cx={cx} cy="196" rx="14" ry="5" fill="#000" opacity="0.12" />
              <path data-r={i === 0 ? 'lidL' : 'lidR'} d="M-15 0 H15 V16 H-15Z" fill="#cf9570" transform={`translate(${cx} 197) scale(1 0.02)`} />
            </g>
            <path d={`M${cx - 14} 204 Q${cx} 190 ${cx + 14} 204`} fill="none" stroke="#1a110d" strokeWidth="2.2" strokeLinecap="round" />
            <path d={`M${cx - 11} 207 Q${cx} 213 ${cx + 11} 207`} fill="none" stroke="#8a5538" strokeWidth="1" opacity="0.55" />
          </g>
        ))}
        <g data-r="brows" fill="#1c1411" opacity={woman ? 0.75 : 1}>
          <path d="M156 186 Q172 176 192 184 L191 189 Q173 183 157 192Z" />
          <path d="M244 186 Q228 176 208 184 L209 189 Q227 183 243 192Z" />
        </g>
        <path d="M194 206 Q190 238 186 244 Q200 254 214 244 Q210 238 206 206" fill="none" stroke="#8a5538" strokeWidth="1.6" opacity="0.35" strokeLinecap="round" />
        <path d="M200 214 L200 244" stroke="#f0c4a2" strokeWidth="5" opacity="0.22" strokeLinecap="round" filter={ref('soft')} />
        <ellipse cx="192" cy="246" rx="3.6" ry="2.2" fill="#5a3223" opacity="0.7" />
        <ellipse cx="208" cy="246" rx="3.6" ry="2.2" fill="#5a3223" opacity="0.7" />
        <path d="M176 248 Q170 262 176 276 M224 248 Q230 262 224 276" fill="none" stroke="#8a5538" strokeWidth="1.3" opacity="0.28" strokeLinecap="round" />

        <g transform="translate(200 270)">
          <path data-r="cavity" d="" fill="#2a1011" />
          <g clipPath={ref('mouth')}>
            <rect data-r="teeth" x="-15" y="-3" width="30" height="2" rx="2" fill="#f4efe8" />
            <ellipse data-r="tongue" cx="0" cy="8" rx="9" ry="5" fill="#b9585a" />
          </g>
          <path data-r="lower" d="" fill={woman ? '#c25a58' : '#b9644f'} />
          <path data-r="upper" d="" fill={woman ? '#a8454a' : '#a4503f'} />
        </g>

        {woman ? (
          <path d="M138 232 C122 140 150 84 204 84 C258 86 282 138 262 232 C264 186 252 150 226 132 C210 158 172 172 148 174 C142 190 140 210 138 232Z" fill={ref('hair')} />
        ) : (<>
        <path d="M136 204 C124 138 150 82 204 82 C256 82 280 134 264 204 C262 176 254 156 242 148 C222 156 182 158 160 146 C150 160 142 182 136 204Z" fill={ref('hair')} />
        <path d="M160 120 C176 98 212 92 240 108 M150 136 C166 112 200 104 232 114 M176 100 C196 92 222 96 238 106" fill="none" stroke="#6b5646" strokeWidth="1.6" opacity="0.5" strokeLinecap="round" />
        <path d="M137 196 C134 176 138 160 146 150 C146 168 144 184 143 200Z M263 196 C266 176 262 160 254 150 C254 168 256 184 257 200Z" fill="#150f0c" />
        </>)}
      </g>
    </svg>
  );
}
