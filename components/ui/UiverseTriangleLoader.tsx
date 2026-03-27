"use client";

import { useId, useMemo, type CSSProperties } from "react";
import styles from "./UiverseTriangleLoader.module.css";
import { cn } from "@heroui/react";

export type UiverseTriangleLoaderProps = {
  /** Visual scale (CSS variable `--size`, default 1). */
  scale?: number;
  className?: string;
  "aria-label"?: string;
};

/**
 * Triangle mask loader (Uiverse.io by andrew-manzyk).
 * Safe to mount multiple instances — mask id is unique per component.
 */
export function UiverseTriangleLoader({
  scale = 1,
  className,
  "aria-label": ariaLabel = "Loading",
}: UiverseTriangleLoaderProps) {
  const reactId = useId();
  const maskId = useMemo(() => `uiverse-triangle-mask-${reactId.replace(/:/g, "")}`, [reactId]);

  const maskUrl = `url(#${maskId})`;

  return (
    <div
      className={cn(styles.root, className)}
      style={{ "--size": scale } as CSSProperties}
      role="status"
      aria-label={ariaLabel}
    >
      <svg
        className={styles.svg}
        width={100}
        height={100}
        viewBox="0 0 100 100"
        aria-hidden
      >
        <defs>
          <mask id={maskId}>
            <polygon points="0,0 100,0 100,100 0,100" fill="black" />
            <polygon points="25,25 75,25 50,75" fill="white" />
            <polygon points="50,25 75,75 25,75" fill="white" />
            <polygon points="35,35 65,35 50,65" fill="white" />
            <polygon points="35,35 65,35 50,65" fill="white" />
            <polygon points="35,35 65,35 50,65" fill="white" />
            <polygon points="35,35 65,35 50,65" fill="white" />
          </mask>
        </defs>
      </svg>
      <div
        className={styles.box}
        style={
          {
            maskImage: maskUrl,
            WebkitMaskImage: maskUrl,
          } as CSSProperties
        }
      />
    </div>
  );
}
