import { Drawing } from "./drawing";

/** 表と虫めがねの図。検索と表の事例カードに使用する */
export function SearchTable() {
  return (
    <Drawing viewBox="0 0 520 248" className="max-h-[265px]" aria-hidden="true">
      <g transform="translate(120 41) rotate(-6 130 90)">
        <rect
          x="7"
          y="8"
          width="261"
          height="171"
          rx="10"
          fill="var(--art-shadow)"
          stroke="none"
        />
        <rect width="261" height="171" rx="10" />
        <use href="#art-dots" color="var(--foreground)" />
        <path d="M0 26h261" />
        <rect x="15" y="42" width="174" height="23" rx="5" />
        <rect
          x="198"
          y="42"
          width="48"
          height="23"
          rx="5"
          fill="var(--art-orange)"
        />
        <path d="M25 53h55" strokeWidth="3" />
        <path
          d="M15 81h231v72H15Zm0 24h231m-231 24h231M56 81v72m112-72v72"
          fill="none"
        />
        <path
          d="M25 94h19m-19 23h19m-19 24h19M68 94h68m-68 23h83m-83 24h52"
          strokeWidth="4"
        />
      </g>
      <g transform="translate(332 135) rotate(-8)">
        <path d="M34 34 81 81" stroke="var(--art-line)" strokeWidth="23" />
        <path d="M34 34 81 81" stroke="var(--art-orange)" strokeWidth="19" />
        <circle r="55" fill="var(--art-orange)" />
        <circle r="45" />
        <path d="M-39-22h78M-44 3h88M-34 28h68M-10-44v87" fill="none" />
        <path d="M-34-10h12M-34 16h12M2-10h29M2 16h23" strokeWidth="6" />
      </g>
      <use href="#art-spark" x="404" y="65" />
      <use href="#art-cross" x="85" y="154" />
    </Drawing>
  );
}
