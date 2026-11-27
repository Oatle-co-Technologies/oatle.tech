import { useId, type CSSProperties } from "react";
import styles from "./template-animation.module.css";

type Layer = { path: string; x: number; y: number; delay: number; scale?: number; angle?: number };
type Scene = { width: number; height: number; background: string; layers: Layer[] };

// The cutouts use a 0–100 coordinate grid over the original, flattened artwork.
function panel(left: number, top: number, right: number, bottom: number) {
  return `M${left} ${top}H${right}V${bottom}H${left}Z`;
}

const scenes: Record<string, Scene> = {
  party: {
    width: 1358, height: 1159, background: "#ffbee0",
    layers: [
      { path: panel(5, 0, 95, 14), x: 0, y: -16, delay: .1 },
      { path: panel(6, 16, 31, 97), x: -32, y: 15, delay: 0, angle: -12 },
      { path: panel(69, 12, 95, 97), x: 30, y: 22, delay: .25, angle: 14 },
      { path: "M47 14C58 14 65 23 65 34C65 45 58 52 47 52C36 52 29 45 29 34C29 23 36 14 47 14Z", x: 0, y: 16, delay: .68, scale: .42 },
      { path: panel(23, 52, 73, 92), x: 0, y: 17, delay: 1.5 },
    ],
  },
  royal: {
    width: 838, height: 1877, background: "#101e49",
    layers: [
      { path: panel(0, 0, 100, 16), x: 0, y: -16, delay: 0 },
      { path: panel(9, 16, 91, 29), x: -19, y: 0, delay: .35 },
      { path: "M29 33C36 28 61 28 70 30L73 48H25V35Z", x: 0, y: 19, delay: .6, scale: .62 },
      { path: panel(5, 48, 95, 60), x: 20, y: 0, delay: 1.15 },
      { path: panel(5, 60, 95, 82), x: -25, y: 0, delay: 1.45 },
      { path: panel(5, 82, 95, 98), x: 0, y: 12, delay: 1.8 },
    ],
  },
  confetti: {
    width: 1484, height: 1060, background: "#ffc3cf",
    layers: [
      { path: panel(0, 0, 39, 58), x: -37, y: -19, delay: .12, angle: -14 },
      { path: panel(44, 0, 100, 45), x: 38, y: -18, delay: .3 },
      { path: panel(67, 49, 96, 96), x: 29, y: 16, delay: .58, scale: .7, angle: 9 },
      { path: panel(0, 16, 90, 40), x: -25, y: 0, delay: 1.16 },
      { path: panel(0, 50, 66, 100), x: 0, y: 24, delay: 1.55 },
    ],
  },
  blush: {
    width: 1484, height: 1060, background: "#ff8bc3",
    layers: [
      { path: panel(0, 0, 100, 22), x: 0, y: -21, delay: .08 },
      { path: panel(35, 22, 65, 72), x: 0, y: 18, delay: .5, scale: .66 },
      { path: panel(0, 25, 35, 69), x: -28, y: 0, delay: .7 },
      { path: panel(65, 26, 100, 69), x: 28, y: 0, delay: .84 },
      { path: panel(0, 72, 100, 100), x: 0, y: 23, delay: 1.42 },
    ],
  },
  floral: {
    width: 1060, height: 1484, background: "#fffaf2",
    layers: [
      ...[0, 1, 2, 3, 4].flatMap((row) => [
        { path: panel(3, 2 + row * 19, 29, 21 + row * 19), x: -34, y: -8, delay: row * .13, angle: -10 },
        { path: panel(70, 2 + row * 19, 97, 21 + row * 19), x: 35, y: 8, delay: .14 + row * .13, angle: 10 },
      ]),
      { path: panel(29, 2, 70, 21), x: 0, y: -25, delay: .56 },
      { path: panel(29, 78, 70, 98), x: 0, y: 25, delay: .69 },
      { path: panel(29, 21, 70, 79), x: 0, y: 0, delay: 1.2, scale: .64 },
    ],
  },
  disco: {
    width: 1122, height: 1402, background: "#260917",
    layers: [
      { path: "M100 0V100H79C65 85 51 67 51 48C51 27 73 7 100 0Z", x: 35, y: 12, delay: .06, angle: 18, scale: .84 },
      { path: panel(2, 2, 53, 36), x: -44, y: 0, delay: .48 },
      { path: panel(1, 34, 50, 66), x: -9, y: -16, delay: .92, scale: 1.22 },
      { path: panel(2, 66, 55, 97), x: 0, y: 20, delay: 1.53 },
    ],
  },
  citrus: {
    width: 1122, height: 1402, background: "#fbf7ea",
    layers: [
      { path: "M0 0H78C62 10 45 14 29 20L13 38L0 46Z", x: -19, y: -24, delay: .08, angle: -12 },
      { path: "M100 61V100H23C48 92 66 89 79 76L93 65Z", x: 24, y: 25, delay: .2, angle: 12 },
      { path: panel(12, 20, 91, 41), x: 0, y: -8, delay: .75 },
      { path: panel(8, 41, 93, 57), x: 0, y: 9, delay: 1.16, scale: .76 },
      { path: panel(12, 57, 88, 82), x: 0, y: 10, delay: 1.69 },
    ],
  },
};

export default function TemplateAnimation({ designId }: { designId: string }) {
  const prefix = useId();
  const scene = scenes[designId];
  if (!scene) return null;

  return (
    <svg className={styles.scene} viewBox={`0 0 ${scene.width} ${scene.height}`} aria-hidden="true">
      <defs>
        <image id={prefix + "-art"} href={`/design/birthday/${designId}.webp`} width="100" height="100" preserveAspectRatio="none" />
        {scene.layers.map((layer, index) => (
          <clipPath key={index} id={`${prefix}-${index}`}><path d={layer.path} /></clipPath>
        ))}
      </defs>
      <g transform={`scale(${scene.width / 100} ${scene.height / 100})`}>
        <rect width="100" height="100" fill={scene.background} />
        {scene.layers.map(({ x, y, delay, scale = .96, angle = 0 }, index) => (
          <g key={index} className={styles.layer} style={{
            "--x": `${x}px`, "--y": `${y}px`, "--delay": `${delay}s`, "--scale": scale, "--angle": `${angle}deg`,
          } as CSSProperties}>
            <use href={"#" + prefix + "-art"} clipPath={`url(#${prefix}-${index})`} />
          </g>
        ))}
        <use className={styles.finished} href={"#" + prefix + "-art"} />
      </g>
    </svg>
  );
}
