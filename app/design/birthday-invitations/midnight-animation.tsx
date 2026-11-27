import { useId } from "react";
import styles from "./midnight-animation.module.css";

const artwork = "/design/birthday/midnight.webp";
const width = (1098 / 1433) * 640;

const layers = [
  { motion: "decorations", path: "M0 0H362V92H114V140H79V191H0Z M392 302H435V344H392Z M0 266H64V329H0Z M74 545H490.4V640H74Z M393 427H490.4V545H393Z" },
  { motion: "top", path: "M383 0H490.4V90H458C456 55 433 21 387 34Z" },
  { motion: "right", path: "M456 91L490.4 82V180C478 161 454 155 436 164L433 142Z" },
  { motion: "upperRight", path: "M360 28H434C453 42 465 69 461 95C456 123 443 139 430 148H416C390 132 357 111 360 28Z" },
  { motion: "lowerRight", path: "M405 192C414 158 444 153 466 162C487 166 490.4 176 490.4 192V274L473 282L471 268C439 266 400 238 405 192Z" },
  { motion: "lowerLeft", path: "M0 349C33 331 57 352 63 377C68 402 57 429 43 449L0 444Z" },
  { motion: "left", path: "M0 377C33 383 38 432 19 456L0 476Z" },
  { motion: "lowerGold", path: "M31 439C53 439 70 460 69 490C68 519 47 534 25 538L0 500V471Z" },
  { motion: "bottom", path: "M26 555C54 552 78 577 70 612L59 640H0V584Z" },
  { motion: "bottomGold", path: "M0 492C26 496 42 527 27 559C20 576 9 587 0 595Z" },
  { motion: "heading", path: "M140 92H340V122H140Z" },
  { motion: "two", path: "M77 140H195V325H77Z" },
  { motion: "portrait", path: "M278 130C325 130 360 176 360 233C360 292 325 338 278 338C233 338 196 292 196 233C196 176 233 130 278 130Z" },
  { motion: "details", path: "M85 339H394V548H85Z" },
] as const;

export default function MidnightAnimation() {
  const prefix = useId();

  return (
    <svg className={styles.scene} viewBox={`0 0 ${width} 640`} aria-hidden="true">
      <defs>
        <image id={prefix + "-art"} href={artwork} width={width} height="640" />
        {layers.map(({ motion, path }) => (
          <clipPath key={motion} id={prefix + "-" + motion}>
            <path d={path} />
          </clipPath>
        ))}
      </defs>
      <rect width={width} height="640" fill="#000" />
      {layers.map(({ motion }) => (
        <g key={motion} className={styles[motion]}>
          <use href={"#" + prefix + "-art"} clipPath={`url(#${prefix}-${motion})`} />
        </g>
      ))}
      <use className={styles.finished} href={"#" + prefix + "-art"} />
    </svg>
  );
}
