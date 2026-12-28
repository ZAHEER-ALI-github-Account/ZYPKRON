import styles from "./pages.module.css";

/** A detail of the robot picture. `x` and `y` are its centre, and `width` is how much of the picture fits across, all from 0 to 1. */
export function RobotCrop({ x, y, width, alt }: { x: number; y: number; width: number; alt: string }) {
  return (
    <div className={styles.crop}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a prepared file that needs no processing */}
      <img
        src="/robot/robot.webp"
        alt={alt}
        loading="lazy"
        width={2048}
        height={2048}
        style={{ width: `${100 / width}%`, height: "auto", left: "50%", top: "50%", transform: `translate(${-x * 100}%, ${-y * 100}%)` }}
      />
    </div>
  );
}
