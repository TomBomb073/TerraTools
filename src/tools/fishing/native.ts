import { invoke, isTauri } from "@tauri-apps/api/core";

export interface MonitorInfo {
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CapturedFrame {
  width: number;
  height: number;
  screenWidth: number;
  screenHeight: number;
  pngBase64: string;
}

export function desktopAvailable(): boolean {
  return isTauri();
}

export function listMonitors(): Promise<MonitorInfo[]> {
  return invoke("list_monitors");
}

export function captureRegion(x: number, y: number, width: number, height: number, maxWidth?: number): Promise<CapturedFrame> {
  return invoke("capture_region", { x, y, width, height, maxWidth: maxWidth ?? null });
}

export function mouseClick(x: number, y: number): Promise<void> {
  return invoke("mouse_click", { x, y });
}

export function mouseMove(x: number, y: number): Promise<void> {
  return invoke("mouse_move", { x, y });
}

export function snipRegion(): Promise<{ x: number; y: number; width: number; height: number } | null> {
  return invoke("snip_region");
}

export async function pngToImageData(base64: string): Promise<ImageData> {
  const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is unavailable");
  context.drawImage(bitmap, 0, 0);
  return context.getImageData(0, 0, bitmap.width, bitmap.height);
}
