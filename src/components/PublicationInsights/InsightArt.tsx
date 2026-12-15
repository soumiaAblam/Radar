import type { PublicationFormat } from '../../types/publication'

export function Pulse() {
  return <svg className="pulse-art" viewBox="0 0 160 116" fill="none" stroke="#df3980" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M80 106C58 93 23 70 23 41a30 30 0 0 1 57-13 30 30 0 0 1 57 13c0 29-35 52-57 65Z" fill="#ffe4ef"/>
    <path d="M8 61h49l12-21 15 37 10-21h58"/>
  </svg>
}

export function Timing({clock=false}:{clock?:boolean}) {
  return <svg viewBox="0 0 64 64" fill="none" strokeWidth="3" strokeLinecap="round" aria-hidden="true">
    {clock ? <g stroke="#3678d4">
      <circle cx="32" cy="32" r="27" fill="#e5f0ff"/>
      <path d="M32 16v16l13 7" strokeWidth="4" strokeLinejoin="round"/>
    </g> : <g stroke="#129273">
      <rect x="6" y="12" width="52" height="46" rx="8" fill="#e0f6ef"/>
      <path d="M6 26h52M19 6v12M45 6v12"/>
      <rect x="17" y="35" width="10" height="10" rx="2" fill="#129273" stroke="none"/>
    </g>}
  </svg>
}

export function Connection() {
  return <svg className="connection" viewBox="0 0 166 111" fill="none" stroke="#4385dc" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 91C75 91 65 29 136 29" strokeDasharray="9 13"/>
    <path d="M134 29h19m-21-17 21 17-21 17"/>
  </svg>
}

export function FormatArt({format}:{format?:PublicationFormat}) {
  return <svg className="format-art" viewBox="0 0 224 166" aria-hidden="true" fill="none" stroke="#3976c9" strokeWidth="3.5" strokeLinejoin="round">
    {!format ? <g fill="#bcd9ff">
      <rect x="51" y="82" width="30" height="57" rx="6"/>
      <rect x="97" y="27" width="30" height="112" rx="6"/>
      <rect x="143" y="57" width="30" height="82" rx="6"/>
    </g> : format === 'story' || format === 'reel' ? <>
      <rect x="64" y="10" width="96" height="146" rx="16" fill="#dbeaff"/>
      {format === 'reel' ? <>
        <path d="M65 39h94M84 11l16 28m14-28 16 28"/>
        <path d="M101 74v44l34-22Z" fill="#3976c9"/>
      </> : <>
        <path d="M77 26h18m8 0h18m8 0h18" strokeLinecap="round"/>
        <circle cx="112" cy="88" r="28" stroke="#df3980" strokeWidth="5" strokeDasharray="53 6"/>
      </>}
    </> : <>
      {format === 'carousel' && <>
        <rect x="59" y="22" width="133" height="106" rx="14" transform="rotate(12 125 75)" fill="#eee7ff" stroke="#9980de"/>
        <rect x="32" y="22" width="133" height="106" rx="14" transform="rotate(-10 98 75)" fill="#d5f3e9" stroke="#47a98f"/>
        <g stroke="none" fill="#b6cbe6">
          <circle cx="94" cy="156" r="5" fill="#129273"/>
          <circle cx="112" cy="156" r="5"/>
          <circle cx="130" cy="156" r="5"/>
        </g>
      </>}
      <rect x="45" y="31" width="134" height="106" rx="14" fill="#c6dfff"/>
      <circle cx="147" cy="58" r="12" fill="#ffcc5e" stroke="none"/>
      <path d="M56 118 94 70l27 33 17-21 30 36Z" fill="#3976c9" stroke="none"/>
    </>}
  </svg>
}

export function Lens() {
  return <svg viewBox="0 0 88 88" fill="none" stroke="#da972e" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m57 57 23 23" strokeWidth="8"/>
    <circle cx="36" cy="36" r="29" fill="#fff5df"/>
    <path d="m20 46 12-13 9 6 11-14m-10 1 10-1v10" stroke="#129273" strokeWidth="4"/>
  </svg>
}
