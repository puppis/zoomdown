/** Types of the desktop app's tour download, for the tests and the documentation build. */
export const TOUR_FOLDER: string;
export const TOUR_SITE: string;
export interface TourInfo {
  /** The version of ZoomDown the tour is written for. */
  version: string;
  files: number;
  bytes: number;
  /** The SHA-256 of tour.zip, in hexadecimal. */
  sha256: string;
}
export function tourDeck(target: string): string;
export function packTour(source: string, zipPath: string, version: string): Promise<TourInfo>;
export function unpackTour(zipPath: string, target: string): Promise<number>;
export function compareVersions(a: string, b: string): number;
export function tourInfo(options?: { site?: string; fetch?: typeof fetch }): Promise<TourInfo>;
export function downloadTour(parent: string, options?: { replace?: boolean; info?: TourInfo; scratch?: string; site?: string; fetch?: typeof fetch }): Promise<string>;
