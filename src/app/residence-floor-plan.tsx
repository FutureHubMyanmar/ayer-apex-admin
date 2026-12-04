import { useId } from "react";
import type { ResidencePlot } from "@/lib/condo-home-content";

type Fixture =
  | "doubleBed" | "singleBed" | "sofa" | "chair" | "coffeeTable" | "roundDining" | "longDining"
  | "plant" | "sideTable" | "closet" | "shower" | "tub" | "toilet" | "vanity" | "hob" | "island";

type Placement = [fixture: Fixture, x: number, y: number, rotation?: number, scale?: number];

type Drawing = {
  viewBox: string;
  interior: string;
  terrace: string;
  wetRooms: string;
  cabinets: string;
  rugs: string;
  walls: string;
  glazing: string;
  doors: string;
  entry: string;
  furniture: Placement[];
};

const drawings: Record<ResidencePlot, Drawing> = {
  "07": {
    viewBox: "103 66 690 615",
    interior: "M197 84H459V108H676V84H748V562H640V571H197Z",
    terrace: "M118 82H200V564H637V666H185L118 538Z",
    wetRooms: "M492 113H631V250H492Z",
    cabinets: "M644 332H739V551H595V516H702V369H644Z",
    rugs: "M244 127H425V271H244Z M282 353H465V519H282Z",
    walls: "M196 120V84H459V108H676V84H748V152 M748 206V560H562 M641 563V665 M225 568H197V519 M197 363V280 M197 306H434 M483 306H490V109 M490 252H633V239 M633 190V109 M641 328H747",
    glazing: "M197 126V229 M197 363V515 M269 568H559",
    doors: "M197 235A44 44 0 0 1 241 279H197 M434 306A47 47 0 0 1 481 259V306 M633 192A48 48 0 0 0 585 240H633 M748 205A48 48 0 0 1 700 157H748 M227 523A45 45 0 0 1 272 568H227",
    entry: "M769 179l12-11v22Z",
    furniture: [
      ["doubleBed", 335, 103], ["sideTable", 270, 112], ["sideTable", 400, 112], ["closet", 466, 180, 90],
      ["shower", 525, 146], ["vanity", 598, 134], ["toilet", 520, 227, -90],
      ["closet", 722, 122, 90, .65], ["closet", 722, 268, 90], ["hob", 718, 422], ["vanity", 719, 493, 90],
      ["sofa", 434, 432, -90], ["coffeeTable", 345, 433], ["chair", 304, 500, -40], ["roundDining", 565, 445],
      ["roundDining", 421, 618], ["plant", 153, 130], ["plant", 151, 495], ["plant", 597, 631],
    ],
  },
  "12": {
    viewBox: "48 35 763 610",
    interior: "M73 121H131V106H411V86H443V78H537V106H785V519H73Z",
    terrace: "M102 516H796L728 626H102Z",
    wetRooms: "M79 126H383V226H79Z",
    cabinets: "M542 115H777V270H745V148H542Z",
    rugs: "M134 316H278V468H134Z M329 346H468V482H329Z M507 332H655V501H507Z",
    walls: "M73 518V120H132V106H412V87H443 M496 83H534V106H786V519H746 M118 519H74 M99 523V625 M229 519H312 M437 519H490 M73 228H145 M186 228H292 M335 228H390V105 M234 228V114 M260 230V294H300 M345 296H478V519 M286 294V518 M499 87V229H538V108",
    glazing: "M118 519H185 M312 519H437 M492 519H745",
    doors: "M444 82V127A47 47 0 0 0 491 82 M146 228V188A40 40 0 0 1 186 228 M293 228V188A40 40 0 0 1 333 228 M258 282A41 41 0 0 1 217 241H258 M302 297V332A43 43 0 0 0 345 297 M186 518A42 42 0 0 1 228 476V518",
    entry: "M460 49h22l-11 13Z",
    furniture: [
      ["shower", 107, 170], ["vanity", 161, 143], ["toilet", 206, 146],
      ["tub", 264, 171], ["vanity", 319, 132], ["toilet", 369, 165, 90],
      ["closet", 96, 291, 90], ["closet", 96, 406, 90], ["closet", 418, 316], ["closet", 520, 159, 90],
      ["doubleBed", 263, 392, 90], ["doubleBed", 455, 407, 90], ["sideTable", 266, 330], ["sideTable", 267, 451],
      ["vanity", 618, 133], ["hob", 698, 133], ["island", 622, 216],
      ["sofa", 527, 409, 90], ["coffeeTable", 617, 415], ["chair", 677, 470, 52], ["roundDining", 707, 323],
      ["roundDining", 414, 580], ["plant", 141, 583], ["plant", 706, 579],
    ],
  },
  "38": {
    viewBox: "30 67 940 590",
    interior: "M135 108H258V128H870V539H561V512H57V249H135Z",
    terrace: "M869 119H952V601L914 638H415V513H559V539H869Z",
    wetRooms: "M60 254H184V328H60Z M369 131H526V228H369Z",
    cabinets: "M541 131H827V267H793V164H541Z",
    rugs: "M117 332H270V497H117Z M301 332H428V497H301Z M458 340H558V496H458Z M624 371H789V511H624Z",
    walls: "M57 512V249H138V111H163 M202 110H256V128H873V172 M868 265V310 M868 407V538H816 M617 538H562V512H548 M458 512H423 M290 512H254 M107 512H57 M57 328H184V312 M184 273V250 M190 274H209 M248 274H298 M335 274H452 M489 274H573V513 M277 274V510 M438 274V511 M366 128V227H423 M458 227H527V129",
    glazing: "M108 511H250 M291 511H421 M459 512H546 M671 538H815 M869 174V263 M868 311V406",
    doors: "M163 108V151A43 43 0 0 0 202 108 M210 274A39 39 0 0 0 249 313V274 M298 274V311A37 37 0 0 0 335 274 M452 274V310A37 37 0 0 0 489 274 M423 227V191A36 36 0 0 1 459 227 M184 276A36 36 0 0 0 148 312H184 M617 538V499A39 39 0 0 1 656 538",
    entry: "M171 83h22l-11 13Z",
    furniture: [
      ["closet", 233, 156, 90], ["closet", 292, 177], ["closet", 82, 383, 90],
      ["shower", 90, 290], ["toilet", 130, 278], ["vanity", 164, 275],
      ["tub", 391, 177], ["toilet", 443, 152], ["vanity", 490, 156],
      ["doubleBed", 256, 422, 90], ["doubleBed", 414, 409, 90], ["singleBed", 502, 370], ["closet", 549, 316, 90],
      ["hob", 701, 149], ["vanity", 805, 190, 90], ["island", 675, 224],
      ["longDining", 711, 328], ["sofa", 702, 406], ["chair", 786, 496, 45], ["coffeeTable", 736, 491],
      ["longDining", 692, 594], ["plant", 912, 155], ["plant", 912, 595], ["plant", 451, 595],
    ],
  },
};

export function ResidenceFloorPlan({ plot, label }: { plot: ResidencePlot; label: string }) {
  const id = useId();
  const plan = drawings[plot];

  return (
    <svg viewBox={plan.viewBox} role="img" aria-label={label}>
      <defs>
        <pattern id={`${id}-stone`} width="34" height="34" patternUnits="userSpaceOnUse">
          <rect width="34" height="34" fill="#e8e4d9" />
          <path d="M0 34V0H34" fill="none" stroke="#cbc6b9" strokeWidth="1" />
        </pattern>
        <g id={`${id}-doubleBed`}>
          <rect x="-55" width="110" height="136" rx="5" fill="#f5f1e8" />
          <path d="M-55 9h110M-55 42h110M-55 121h110" fill="none" />
          <rect x="-47" y="13" width="44" height="22" rx="4" fill="#fffdf8" />
          <rect x="3" y="13" width="44" height="22" rx="4" fill="#fffdf8" />
        </g>
        <g id={`${id}-singleBed`}>
          <rect x="-29" width="58" height="103" rx="5" fill="#f5f1e8" />
          <rect x="-24" y="6" width="48" height="17" rx="4" fill="#fffdf8" />
          <path d="M-29 29h58M-29 93h58" fill="none" />
        </g>
        <g id={`${id}-closet`}>
          <rect x="-45" y="-14" width="90" height="28" fill="#eae3d5" />
          <path d="M-36 0h72M-30-8V8m12-16V8m12-16V8m12-16V8m12-16V8m12-16V8" />
        </g>
        <g id={`${id}-sofa`}>
          <rect x="-68" y="-26" width="136" height="52" rx="10" fill="#dfdbcf" />
          <rect x="-51" y="-16" width="102" height="34" rx="4" fill="#f3efe6" />
          <path d="M0-16v34M-51-17H51" />
          <rect x="-62" y="-19" width="11" height="39" rx="4" fill="#eee9dd" />
          <rect x="51" y="-19" width="11" height="39" rx="4" fill="#eee9dd" />
        </g>
        <g id={`${id}-chair`}>
          <rect x="-19" y="-19" width="38" height="38" rx="8" fill="#e2ddcf" />
          <rect x="-14" y="-14" width="28" height="27" rx="4" fill="#f5f1e7" />
        </g>
        <g id={`${id}-plant`}>
          <circle r="15" fill="#e4e2d4" />
          <path d="M0 0c-15 0-15-9-12-11 6 1 10 5 12 11-6-9-3-15 0-16 4 3 4 10 0 16 4-9 12-12 15-8-3 6-8 8-15 8 10 1 13 7 11 10-6 0-10-4-11-10 1 8-3 14-8 12-1-5 3-10 8-12Z" fill="#829176" stroke="#657259" />
        </g>
        <g id={`${id}-coffeeTable`}>
          <circle r="28" fill="#e8dfcb" />
          <use href={`#${id}-plant`} transform="translate(-5 -5) scale(.52)" />
          <path d="M5 2l10 3-4 9-10-3Z" fill="#f7f5ee" />
        </g>
        <g id={`${id}-roundDining`}>
          <use href={`#${id}-chair`} transform="rotate(-45) translate(0 -31) scale(.78)" />
          <use href={`#${id}-chair`} transform="rotate(45) translate(0 -31) scale(.78)" />
          <use href={`#${id}-chair`} transform="rotate(135) translate(0 -31) scale(.78)" />
          <use href={`#${id}-chair`} transform="rotate(225) translate(0 -31) scale(.78)" />
          <circle r="26" fill="#ede5d5" />
          <use href={`#${id}-plant`} transform="scale(.48)" />
        </g>
        <g id={`${id}-longDining`}>
          <use href={`#${id}-chair`} transform="translate(-38 -24) scale(.65)" />
          <use href={`#${id}-chair`} transform="translate(0 -24) scale(.65)" />
          <use href={`#${id}-chair`} transform="translate(38 -24) scale(.65)" />
          <use href={`#${id}-chair`} transform="translate(-38 24) scale(.65)" />
          <use href={`#${id}-chair`} transform="translate(0 24) scale(.65)" />
          <use href={`#${id}-chair`} transform="translate(38 24) scale(.65)" />
          <rect x="-62" y="-21" width="124" height="42" rx="3" fill="#ede5d5" />
          <use href={`#${id}-plant`} transform="scale(.57)" />
        </g>
        <g id={`${id}-sideTable`}><circle r="12" fill="#e4d9c3" /><circle r="5" fill="#f9f4e8" /></g>
        <g id={`${id}-shower`}><rect x="-24" y="-27" width="48" height="54" rx="2" fill="#e2dfd6" /><circle cy="-17" r="4" fill="#faf8f3" /></g>
        <g id={`${id}-tub`}><rect x="-18" y="-43" width="36" height="86" rx="6" fill="#fffdf7" /><rect x="-13" y="-37" width="26" height="73" rx="7" fill="none" /></g>
        <g id={`${id}-toilet`}><rect x="-10" y="-13" width="20" height="7" rx="1" fill="#fffdf7" /><rect x="-8" y="-6" width="16" height="25" rx="8" fill="#fffdf7" /></g>
        <g id={`${id}-vanity`}><rect x="-19" y="-12" width="38" height="24" rx="2" fill="#eee6d8" /><rect x="-13" y="-8" width="26" height="14" rx="4" fill="#fffdf7" /><path d="M0-11v7" /></g>
        <g id={`${id}-hob`}><rect x="-16" y="-15" width="32" height="30" rx="2" fill="#c1bfb5" /><circle cx="-7" cy="-6" r="4" /><circle cx="7" cy="-6" r="5" /><circle cx="-7" cy="6" r="5" /><circle cx="7" cy="6" r="4" /></g>
        <g id={`${id}-island`}><use href={`#${id}-chair`} transform="translate(-24 24) scale(.7)" /><use href={`#${id}-chair`} transform="translate(24 24) scale(.7)" /><rect x="-54" y="-18" width="108" height="36" fill="#e9e2d5" /><use href={`#${id}-plant`} transform="translate(6 0) scale(.52)" /></g>
      </defs>

      <path d={plan.terrace} fill={`url(#${id}-stone)`} stroke="#898b83" strokeWidth="2" />
      <path d={plan.interior} fill="#f5f1e7" />
      <path d={plan.wetRooms} fill={`url(#${id}-stone)`} />
      <path d={plan.rugs} fill="#e7e0d2" />
      <path d={plan.cabinets} fill="#e9e2d5" stroke="#9b968b" />
      <g stroke="#888378" strokeWidth="1.15" fill="#a7a599">
        {plan.furniture.map(([fixture, x, y, rotation = 0, scale = 1]) => (
          <use key={`${fixture}-${x}-${y}`} href={`#${id}-${fixture}`} transform={`translate(${x} ${y}) rotate(${rotation}) scale(${scale})`} />
        ))}
      </g>
      <path d={plan.glazing} fill="none" stroke="#777b76" strokeWidth="9" />
      <path d={plan.glazing} fill="none" stroke="#f9f7ef" strokeWidth="5" />
      <path d={plan.glazing} fill="none" stroke="#98aeb5" strokeWidth="1.25" />
      <path d={plan.walls} fill="none" stroke="#292d2b" strokeWidth="17" strokeLinejoin="miter" />
      <path d={plan.doors} fill="none" stroke="#8b8b81" strokeWidth="1.6" />
      <path d={plan.entry} fill="#a67536" />
    </svg>
  );
}
