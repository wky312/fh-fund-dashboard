import type { ReactNode } from "react";

export type Shot = { src: string; alt: string; w: number; h: number };
export type GuideStep = { title: string; body: ReactNode; pc: Shot[]; mobile: Shot[]; mobileNote?: string };

/** 電腦版截圖寬高不一，要自己給；手機版截圖一律 439×799 */
export const pcShot = (name: string, alt: string, w: number, h: number): Shot => ({ src: `/guide/${name}.jpg`, alt, w, h });
export const mobileShot = (name: string, alt: string): Shot => pcShot(name, alt, 439, 799);
