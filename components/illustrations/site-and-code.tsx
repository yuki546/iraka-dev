import { Drawing } from "./drawing";

/** サイト画面とコード窓の図。サイトとコードの事例カードに使用する */
export function SiteAndCode() {
  return (
    <Drawing viewBox="0 0 520 248" className="max-h-[265px]" aria-hidden="true">
      <g transform="translate(100 47) rotate(-6 100 70)">
        <rect
          x="6"
          y="7"
          width="210"
          height="146"
          rx="7"
          fill="var(--art-shadow)"
          stroke="none"
        />
        <rect width="210" height="146" rx="7" />
        <use href="#art-dots" color="var(--foreground)" />
        <path d="M0 24h210" />
        <rect
          x="13"
          y="36"
          width="184"
          height="63"
          rx="2"
          fill="var(--art-orange)"
        />
        <path
          d="M46 47h14v13h13v14H60v13H46V74H33V60h13Z"
          fill="#fffdf4"
          stroke="none"
        />
        <path d="M89 61h85m-85 13h59" stroke="#24241f" strokeWidth="4" />
        <path d="M15 115h110m-110 11h72" strokeWidth="4" />
      </g>
      <g transform="translate(242 84) rotate(7 90 60)">
        <rect
          x="6"
          y="7"
          width="178"
          height="124"
          rx="7"
          fill="var(--art-shadow)"
          stroke="none"
        />
        <rect width="178" height="124" rx="7" fill="var(--art-code)" />
        <use href="#art-dots" color="#faf6eb" />
        <path d="M0 25h178" stroke="#9b9b8e" />
        <g strokeWidth="5">
          <path
            d="M17 44h24m20 15h29m-68 30h34m25 15h39"
            stroke="var(--art-orange)"
          />
          <path
            d="M52 44h62m-82 15h17m52 0h43M37 74h51m-21 15h36m-86 15h53"
            stroke="#fff5e4"
          />
          <path d="M99 74h42m-27 15h39" stroke="#b6c8b5" />
        </g>
      </g>
      <use href="#art-spark" transform="translate(373 45) scale(1.3)" />
      <use href="#art-spark" transform="translate(402 58) scale(.6)" />
      <use
        href="#art-cursor"
        transform="translate(197 156) rotate(3) scale(.78)"
      />
    </Drawing>
  );
}
