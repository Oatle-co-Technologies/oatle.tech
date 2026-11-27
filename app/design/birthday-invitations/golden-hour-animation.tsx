import { useId } from "react";
import styles from "./golden-hour-animation.module.css";

const width = (1186 / 1326) * 710;
const stars = [
  { x: 63, y: 88, radius: 24, delay: .05 },
  { x: 105, y: 135, radius: 27, delay: .22 },
  { x: 443, y: 135, radius: 27, delay: .31 },
  { x: 485, y: 88, radius: 25, delay: .17 },
];

function starPoints(x: number, y: number, radius: number) {
  return Array.from({ length: 10 }, (_, index) => {
    const angle = (index * Math.PI) / 5 - Math.PI / 2;
    const distance = index % 2 ? radius * .43 : radius;
    return `${x + distance * Math.cos(angle)},${y + distance * Math.sin(angle)}`;
  }).join(" ");
}

export default function GoldenHourAnimation() {
  const prefix = useId();
  const id = (name: string) => prefix + "-" + name;
  const url = (name: string) => `url(#${id(name)})`;
  const source = "#" + id("art");

  return (
    <svg className={styles.scene} viewBox={`0 0 ${width} 710`} aria-hidden="true">
      <defs>
        <image id={id("art")} href="/design/birthday/gilded.webp" width={width} height="710" />
        <linearGradient id={id("gold")} x2="0" y2="1">
          <stop stopColor="#bc8d0a" />
          <stop offset=".14" stopColor="#815702" />
          <stop offset=".27" stopColor="#613a01" />
          <stop offset=".45" stopColor="#381405" />
          <stop offset=".51" stopColor="#331307" />
          <stop offset=".68" stopColor="#603a02" />
          <stop offset=".81" stopColor="#835901" />
          <stop offset="1" stopColor="#b68705" />
        </linearGradient>
        <linearGradient id={id("fade-photo")} x2="0" y2="1">
          <stop offset=".66" stopColor="white" />
          <stop offset=".9" stopColor="black" />
        </linearGradient>
        <linearGradient id={id("fade-fringe")} x2="0" y2="1">
          <stop offset=".72" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </linearGradient>
        <linearGradient id={id("fringe-threads")} x2="0" y2="1">
          <stop stopColor="#ffe393" stopOpacity=".95" />
          <stop offset="1" stopColor="#d5a634" stopOpacity="0" />
        </linearGradient>
        <clipPath id={id("card")}><rect x="31.5" y="9" width="483.5" height="683" rx="8" /></clipPath>
        <clipPath id={id("portrait")}><ellipse cx="268" cy="342" rx="176" ry="167" /></clipPath>
        <clipPath id={id("number")}>
          <path fillRule="evenodd" d="M165 89C166 66 190 54 214 55C244 54 258 71 258 91C258 114 233 132 216 148H256V181H165V156L208 112C226 96 229 84 215 82C203 81 195 90 193 101ZM314 54C348 54 373 81 373 120C373 158 350 184 314 184C278 184 255 158 255 120C255 81 279 54 314 54ZM314 84C293 84 283 100 283 121C283 140 296 149 314 149C331 149 344 138 344 120C344 100 333 84 314 84ZM371 63H417V96H371Z" />
        </clipPath>
        <clipPath id={id("name")}><path d="M157 408H215L246 404L275 403L291 418L379 430L370 464L304 499L265 495L253 469L154 479Z" /></clipPath>
        <clipPath id={id("title")}><path d="M84 468H461V542H84Z M100 548H447V565H100Z" /></clipPath>
        <clipPath id={id("details")}><rect x="80" y="581" width="387" height="76" rx="17" /></clipPath>
        <mask id={id("photo-mask")}><rect x="92" y="175" width="352" height="334" fill={url("fade-photo")} /></mask>
        <mask id={id("fringe-mask")}><rect x="31" y="9" width="486" height="50" fill={url("fade-fringe")} /></mask>
        <filter id={id("ink")} colorInterpolationFilters="sRGB">
          <feColorMatrix type="matrix" values="0 0 0 0 1  0 0 0 0 .96  0 0 0 0 .76  0 4 0 0 -2.75" />
        </filter>
      </defs>
      <rect width={width} height="710" fill="#fbfbfb" />
      <g clipPath={url("card")}>
        <rect x="31" y="9" width="486" height="684" fill={url("gold")} />
        <g stroke={url("fringe-threads")} strokeDasharray="1 3">
          {Array.from({ length: 67 }, (_, index) => {
            const x = 33 + index * 7.2;
            return <path key={index} d={`M${x} 11V${68 + (index * 31) % 67}`} />;
          })}
        </g>
        <use href={source} mask={url("fringe-mask")} />
        <g stroke="#e6b747" strokeWidth=".9" opacity=".55">
          {stars.map(({ x, y, radius }) => <path key={x} d={`M${x} 43V${y - radius}`} />)}
        </g>
        {stars.map(({ x, y, radius, delay }) => (
          <polygon key={x} className={styles.star} style={{ animationDelay: `${delay}s` }}
            points={starPoints(x, y, radius)} fill="none" stroke="#f7d461" strokeWidth="3.6" strokeLinejoin="round" />
        ))}
        <g className={styles.portrait}>
          <use href={source} clipPath={url("portrait")} mask={url("photo-mask")} />
        </g>
        <g className={styles.number}>
          <use href={source} clipPath={url("number")} />
        </g>
        <g className={styles.name}>
          <use href={source} clipPath={url("name")} filter={url("ink")} />
        </g>
        <g className={styles.title}>
          <use href={source} clipPath={url("title")} filter={url("ink")} />
        </g>
        <g className={styles.details}>
          <use href={source} clipPath={url("details")} />
        </g>
      </g>
      <use className={styles.finished} href={source} />
    </svg>
  );
}
