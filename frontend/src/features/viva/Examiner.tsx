/** A plain drawing of the examiner, so the call has a face without pretending to be a real person. */
export function Examiner({ talking = false, woman = false }: { talking?: boolean; woman?: boolean }) {
  return (
    <svg className={talking ? 'examiner talking' : 'examiner'} viewBox="0 0 200 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      {woman && <path d="M58 84c-4-38 14-58 42-58s46 20 42 58c-1 22 4 44 10 62-14 10-90 10-104 0 6-18 11-40 10-62z" fill="#1d1614" />}
      <path d="M22 200c2-40 30-54 78-54s76 14 78 54z" className="coat" />
      <path d="M78 146l22 34 22-34-8-8H86z" fill="#ffffff" />
      <path d="M78 144l-14 12 30 44h6v-20zM122 144l14 12-30 44h-6v-20z" className="lapel" />
      <path d="M84 118h32v26c0 9-32 9-32 0z" fill="#b97f5a" />
      <ellipse cx="100" cy="86" rx="35" ry="42" fill="#cd9570" />
      <path fill="#1d1614" d={woman ? 'M62 98c-8-46 10-70 39-70s46 24 37 70c-3-24-12-38-28-46-10 16-28 24-42 26-4 5-5 12-6 20z' : 'M63 92c-6-42 12-62 38-62s43 20 36 62c-3-20-10-31-20-36-14 8-34 10-46 8-4 6-7 15-8 28z'} />
      <g fill="none" stroke="#1d1614" strokeWidth="2.4">
        <rect x="70" y="80" width="25" height="18" rx="8" />
        <rect x="105" y="80" width="25" height="18" rx="8" />
        <path d="M95 87q5-3 10 0" />
      </g>
      <g className="eyes" fill="#1d1614"><circle cx="83" cy="89" r="2.8" /><circle cx="117" cy="89" r="2.8" /></g>
      <path d="M100 92l-3 13h6" fill="none" stroke="#a86f4c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path className="smile" d="M90 113q10 7 20 0" fill="none" stroke="#7c3f2e" strokeWidth="2.6" strokeLinecap="round" />
      <ellipse className="mouth" cx="100" cy="114" rx="8" ry="4.5" fill="#7c3f2e" />
    </svg>
  );
}
