import type { PublicationFormat } from '../../types/publication'

export function Pulse() {
  return <svg className="pulse-art" viewBox="0 0 165 118" fill="none" aria-hidden="true">
    <circle cx="80" cy="58" r="55" fill="#ffebf5"/>
    <circle cx="80" cy="58" r="49" stroke="#f59bc3" strokeDasharray="3 6"/>
    <path d="M81 103C64 92 19 67 29 36Q43 1 81 31Q116 1 133 36C144 67 97 94 81 103" fill="#fa92bf"/>
    <path d="M81 96C64 85 19 60 29 31Q43 -2 81 26Q116 -2 133 31C144 62 97 87 81 96" fill="#e83984" stroke="#bb1465" strokeWidth="2"/>
    <path d="M41 37q4-14 17-11" stroke="#ffb5d5" strokeWidth="5" strokeLinecap="round"/>
    <path d="M10 58h44l10-15 13 32 12-24 6 7h56" stroke="#b5085a" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"/>
    <path d="M10 56h44l10-15 13 32 12-24 6 7h56" stroke="white" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round"/>
    <path d="M130 88h13m-6-6v12M14 18h10m-5-5v10" stroke="#639eef" strokeWidth="3" strokeLinecap="round"/>
  </svg>
}

export function Timing({clock=false}:{clock?:boolean}) {
  return <svg viewBox="0 0 64 64" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
    {clock ? <>
      <circle cx="34" cy="34" r="27" fill="#9dc6ff"/>
      <circle cx="31" cy="30" r="26" fill="#f3f9ff" stroke="#2266c7" strokeWidth="2"/>
      <path d="M31 9v3m0 36v3M10 30h3m36 0h3" stroke="#77aaf2" strokeWidth="3"/>
      <path d="M31 17v13l12 7" stroke="#2266c7" strokeWidth="4"/>
      <circle cx="31" cy="30" r="3" fill="#e83984"/>
    </> : <g transform="rotate(-6 32 32)">
      <rect x="9" y="13" width="50" height="46" rx="8" fill="#93dcc9"/>
      <rect x="5" y="10" width="50" height="45" rx="7" fill="#f4fffc" stroke="#078265" strokeWidth="2"/>
      <path d="M6 24v-7q0-6 7-6h34q7 0 7 6v7" fill="#25b392"/>
      <path d="M17 5v11m25-11v11" stroke="#075744" strokeWidth="4"/>
      <path d="M15 33h2m8 0h2m8 0h2M15 43h2m8 0h2" stroke="#96d7c6" strokeWidth="5"/>
      <circle cx="45" cy="44" r="12" fill="#058164"/><path d="m39 44 4 4 8-9" stroke="#fff" strokeWidth="3"/>
    </g>}
  </svg>
}

export function Connection() {
  return <svg className="connection" viewBox="0 0 166 111" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 93C95 109 33 4 142 30" stroke="#9bc3fc" strokeWidth="4" strokeDasharray="5 9"/>
    <path d="M95 30Q116 21 146 30" stroke="#3276da" strokeWidth="5"/>
    <path d="m132 13 26 20-30 9 10-13Z" fill="#1856ae"/>
    <path d="M89 33 68 27l-14 8 21 7m14-9-5 20-15 8 6-19" fill="#a2ceff" stroke="#2872d1" strokeWidth="2"/>
    <circle cx="127" cy="76" r="4" fill="#e83984"/><path d="M28 34h12m-6-6v12" stroke="#7ab3fa" strokeWidth="3"/>
  </svg>
}

export function FormatArt({format}:{format?:PublicationFormat}) {
  const vertical = format === 'story' || format === 'reel'
  return <svg className="format-art" viewBox="0 0 224 166" aria-hidden="true" fill="none" strokeLinejoin="round">
    <circle cx="112" cy="82" r="80" fill="#e4f0ff"/>
    <circle cx="112" cy="82" r="73" stroke="#8bbefd" strokeDasharray="3 6"/>
    <path d="M12 46h16m-8-8v16m166 69h12m-6-6v12" stroke="#6da4ef" strokeWidth="3" strokeLinecap="round"/>
    <circle cx="203" cy="50" r="4" fill="#e83984"/>
    {!format ? <g fill="#4385e2"><rect x="59" y="81" width="28" height="45" rx="6"/><rect x="98" y="39" width="28" height="87" rx="6"/><rect x="137" y="59" width="28" height="67" rx="6"/></g>
      : vertical ? <g transform="rotate(8 112 83)">
        <rect x="73" y="14" width="89" height="145" rx="16" fill="#98c2ff"/>
        <rect x="67" y="10" width="89" height="143" rx="15" fill="#2266c7" stroke="#154c9f" strokeWidth="2"/>
        <path d="M68 106Q112 102 155 45v93q0 14-14 14H83q-15 0-15-14" fill="#417ee4"/>
        {format === 'reel' ? <>
          <path d="M68 34h87M81 10l14 23m10-23 14 23m9-23 14 23" stroke="white" strokeWidth="4"/>
          <path d="M101 61v42l34-21Z" fill="white"/>
        </> : <>
          <path d="M77 21h20m4 0h20m4 0h20" stroke="white" strokeWidth="3"/>
          <circle cx="112" cy="77" r="29" stroke="#ff9fc6" strokeWidth="5" strokeDasharray="51 10"/>
          <circle cx="112" cy="77" r="20" fill="#fff"/>
        </>}
        <path d="M79 125h47m-47 10h28" stroke="#d5e8ff" strokeWidth="5" strokeLinecap="round"/>
      </g> : <>
        {format === 'carousel' && <>
          <rect x="62" y="23" width="128" height="106" rx="14" transform="rotate(13 126 76)" fill="#dacaff" stroke="#956edf" strokeWidth="2"/>
          <rect x="32" y="24" width="128" height="106" rx="14" transform="rotate(-12 96 77)" fill="#96e2cd" stroke="#149579" strokeWidth="2"/>
          <circle cx="98" cy="155" r="4" fill="#07825c"/><circle cx="112" cy="155" r="4" fill="#acc8ea"/><circle cx="126" cy="155" r="4" fill="#acc8ea"/>
        </>}
        <rect x="48" y="35" width="128" height="106" rx="14" fill="white" stroke="#2266c7" strokeWidth="2"/>
        <rect x="56" y="43" width="112" height="78" rx="8" fill="#b1d5ff"/>
        <circle cx="141" cy="63" r="12" fill="#ffcf58"/>
        <path d="m56 111 36-45 44 55H64q-8 0-8-10" fill="#3275d9"/>
        <path d="m105 121 32-37 31 30q-1 7-8 7" fill="#154c9f"/>
        <path d="M61 130h41" stroke="#95bbed" strokeWidth="4" strokeLinecap="round"/>
      </>}
  </svg>
}

export function Lens() {
  return <svg viewBox="0 0 96 96" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m59 61 24 24" stroke="#154c9f" strokeWidth="13"/>
    <path d="m65 65 18 18" stroke="#5599f4" strokeWidth="6"/>
    <circle cx="39" cy="39" r="32" fill="#ffdb83" stroke="#cb8416" strokeWidth="2"/>
    <circle cx="39" cy="39" r="26" fill="#fff" stroke="#f4b740" strokeWidth="2"/>
    <path d="m22 49 12-13 9 6 12-15m-10 1 10-1v10" stroke="#078265" strokeWidth="4"/>
    <path d="M74 14h12m-6-6v12" stroke="#f1ae37" strokeWidth="3"/>
  </svg>
}
