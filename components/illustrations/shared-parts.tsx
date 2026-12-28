/** 複数の図で共用する SVG 部品（光・十字・カーソル・点）。トップページに 1 回だけ置き <use> で参照する */
export function SharedParts() {
  return (
    <svg
      width="0"
      height="0"
      className="pointer-events-none absolute size-0 overflow-hidden"
      aria-hidden="true"
    >
      <defs>
        <g id="art-spark" fill="var(--brand)" stroke="none">
          <path d="M0-19Q1-1 15 0 1 1 0 19-1 1-15 0-1-1 0-19" />
        </g>
        <g
          id="art-cross"
          fill="none"
          stroke="var(--art-line)"
          strokeWidth="1.5"
        >
          <path d="M0-6V6M-6 0H6" />
        </g>
        <g id="art-cursor" strokeLinejoin="round" strokeWidth="2.6">
          <path
            d="m4 6 55 31-25 5-10 25Z"
            fill="var(--art-shadow)"
            stroke="var(--art-shadow)"
          />
          <path d="m0 0 55 31-25 5-10 25Z" fill="#fffef7" stroke="#22221f" />
        </g>
        <g id="art-dots" fill="currentColor" stroke="none">
          <circle cx="15" cy="13" r="3.3" />
          <circle cx="27" cy="13" r="3.3" />
          <circle cx="39" cy="13" r="3.3" />
        </g>
      </defs>
    </svg>
  );
}
