import { LayerStackToggle } from "@/components/home/layer-stack-toggle";
import { Drawing } from "@/components/illustrations/drawing";

const LAYER_MOTION_CLASS =
  "transition-transform duration-650 ease-[cubic-bezier(0.22,0.8,0.23,1)]";

/** デザイン・コード・WordPress の 3 層がボタン操作で重なり合うヒーロー図 */
export function LayerStack() {
  return (
    <LayerStackToggle>
      <Drawing
        viewBox="0 0 580 508"
        role="img"
        aria-label="デザイン、コード、WordPressの3層が重なってサイトになる図"
      >
        <defs>
          <pattern
            id="art-hatch"
            width="5"
            height="5"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(35)"
          >
            <path d="M1 0v5" stroke="var(--art-stripe)" strokeWidth="1.5" />
          </pattern>
          <pattern
            id="art-fine"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(38)"
          >
            <path d="M0 0v4" stroke="#24241f" strokeWidth="1.8" />
          </pattern>
          <g id="art-edge" strokeWidth="1.8">
            <path
              d="M0 206V219Q0 229 10 229H324Q334 229 334 219V206Z"
              fill="var(--art-side)"
            />
            <path
              d="M0 206V219Q0 229 10 229H324Q334 229 334 219V206Z"
              fill="url(#art-fine)"
            />
          </g>
          <clipPath id="art-panorama">
            <rect x="17" y="44" width="300" height="104" rx="3" />
          </clipPath>
          <g id="art-land" clipPath="url(#art-panorama)" stroke="none">
            <rect
              x="17"
              y="44"
              width="300"
              height="104"
              fill="var(--art-sky)"
            />
            <circle cx="234" cy="83" r="24" fill="#fff2cf" />
            <path
              d="M17 107Q46 93 69 101T119 103Q147 89 164 96T205 103Q219 104 255 94T320 77V152H17"
              fill="#ffae72"
            />
            <path
              d="M17 96Q50 81 90 92T173 121Q197 128 228 115T320 89V152H17"
              fill="#fff0cb"
            />
            <path
              d="M17 96Q50 81 90 92T173 121Q197 128 228 115T320 89V152H17"
              fill="url(#art-fine)"
            />
            <path
              d="M17 123Q60 133 109 117T205 110Q253 126 283 110L320 103V152H17"
              fill="#eb5727"
            />
            <path
              d="M17 109Q44 110 100 133T212 130Q265 108 319 112V153H17Z"
              fill="#292922"
            />
            <g stroke="#fff2cf" strokeWidth="1" fill="none">
              <path d="M210 145q57-32 115-27m-96 27q40-20 90-22m-74 23q42-16 74-17m-54 17q28-9 54-10m-29 10 30-5M23 115q31 4 81 27m-83-21q25 3 68 22m-68-16q20 4 50 17m-49-11 31 11m-30-5 15 5" />
            </g>
            <path
              d="M102 72q4-2 8 2 1-6 7-7m9 13q4-2 7 1 1-5 6-6m-48 5q3-1 5 1 1-3 4-4"
              stroke="#24241f"
              strokeWidth="1.8"
              fill="none"
            />
          </g>
        </defs>

        <use href="#art-cross" x="88" y="87" />
        <use href="#art-cross" x="492" y="50" />
        <use href="#art-cross" x="78" y="399" />
        <use href="#art-spark" transform="translate(474 89) scale(.96)" />
        <use href="#art-spark" transform="translate(505 77) scale(.48)" />
        <use href="#art-spark" transform="translate(106 430) scale(.68)" />

        {/* 外側の <g> を移動専用、内側の <g transform="matrix(...)"> を配置専用に分けて上書きを防ぐ */}
        <g
          className={`${LAYER_MOTION_CLASS} group-data-[joined=true]:[transform:translateY(-85px)]`}
        >
          <g transform="matrix(.94 -.38 .8 .52 42 356)">
            <rect
              x="-16"
              y="27"
              width="334"
              height="218"
              rx="11"
              fill="url(#art-hatch)"
              stroke="none"
            />
            <use href="#art-edge" className="[--art-side:#bd411c]" />
            <rect width="334" height="218" rx="10" fill="var(--art-orange)" />
            <g stroke="#24241f" fill="none">
              <rect x="15" y="26" width="304" height="176" rx="4" />
              <path d="M122 26v176m0-120h197m-197 40h197m-197 40h197" />
              <path
                d="M141 101h37m21 0h57m-115 41h62m21 0h47m-130 40h45m18 0h32"
                strokeWidth="5"
              />
              <path d="M296 101h5m-5 41h5m-5 40h5" strokeWidth="6" />
              <circle cx="69" cy="151" r="37" fill="#24241f" />
              <circle cx="69" cy="151" r="32" stroke="var(--art-orange)" />
              <text
                x="69"
                y="169"
                textAnchor="middle"
                fontFamily="Georgia,serif"
                fontSize="53"
                fontWeight="bold"
                fill="var(--art-orange)"
                stroke="none"
              >
                W
              </text>
            </g>
          </g>
        </g>

        <g>
          <g transform="matrix(.94 -.38 .8 .52 42 254)">
            <use href="#art-edge" className="[--art-side:#6e6d63]" />
            <rect width="334" height="218" rx="10" fill="var(--art-code)" />
            <path d="M12 116h310m-212 0v90" stroke="#75746c" fill="none" />
            <g strokeWidth="6" fill="none">
              <path
                d="M130 133h23m56 0h29m-108 56h38m-34-28h24m35 14h35"
                stroke="#ff7142"
              />
              <path
                d="M164 133h33m-49 14h33m-3 14h37m-57 14h24m-3 14h14m65-28h32"
                stroke="#fff8e4"
              />
              <path d="M191 147h63m-27 14h21m-9 14h46" stroke="#aab6a0" />
            </g>
            <path
              d="m38 143-17 17 17 17m43-34 17 17-17 17m-13-43-17 52"
              fill="none"
              strokeWidth="6"
              stroke="#ff7444"
            />
          </g>
        </g>

        <g
          className="transition-opacity duration-350 ease-out group-data-[joined=true]:opacity-0"
          strokeDasharray="4 5"
          fill="none"
          strokeWidth="1.25"
        >
          <path d="M47 157v198m173-92v202m306-323v202" />
          <path d="M61 164v184m449-198v190" />
        </g>

        <g
          className={`${LAYER_MOTION_CLASS} group-data-[joined=true]:[transform:translateY(91px)]`}
        >
          <g transform="matrix(.94 -.38 .8 .52 42 152)">
            <use href="#art-edge" />
            <rect width="334" height="218" rx="10" />
            <path d="M0 27h334" fill="none" />
            <use href="#art-dots" color="var(--foreground)" />
            <path d="M267 14h13m8 0h13m8 0h9" strokeWidth="3.2" />
            <use href="#art-land" />
            <rect x="17" y="44" width="300" height="104" fill="none" rx="3" />
            <path d="M20 165h104" strokeWidth="7" />
            <path d="M18 181h182m-182 9h149" strokeWidth="3" />
            <rect
              x="245"
              y="166"
              width="72"
              height="28"
              rx="14"
              fill="var(--art-orange)"
            />
            <path
              d="M270 180h23m-7-6 7 6-7 6"
              fill="none"
              stroke="#24241f"
              strokeWidth="2.5"
            />
          </g>
        </g>

        <g
          className={`${LAYER_MOTION_CLASS} group-data-[joined=true]:[transform:translate(-17px,85px)]`}
        >
          <use
            href="#art-cursor"
            transform="translate(447 150) rotate(-9) scale(1.18)"
          />
          <path
            d="m431 149-13-5m20-6-5-12m18 10 3-11"
            fill="none"
            strokeWidth="3.5"
          />
        </g>
      </Drawing>
    </LayerStackToggle>
  );
}
