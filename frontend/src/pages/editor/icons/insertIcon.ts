import {
  CaptureUpdateAction,
  convertToExcalidrawElements,
} from "@excalidraw/excalidraw";
import { createDroppedId } from "../droppedImages";
import { iconUrl, type IconEntry } from "./iconCatalog";

const ICON_HEIGHT = 64;
const ICON_MAX_WIDTH = 256;
const RASTER_SCALE = 4;
const SVG_MIME_TYPE = "image/svg+xml";
const PNG_MIME_TYPE = "image/png";

type Size = { width: number; height: number };

export type PreparedIcon = {
  file: { id: string; mimeType: string; dataURL: string; created: number };
  size: Size;
};

export const svgSize = (svg: string): Size => {
  const viewBox = svg.match(
    /viewBox="[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/,
  );
  if (viewBox) return { width: Number(viewBox[1]), height: Number(viewBox[2]) };
  const width = Number(svg.match(/\swidth="([\d.]+)/)?.[1]);
  const height = Number(svg.match(/\sheight="([\d.]+)/)?.[1]);
  return width > 0 && height > 0 ? { width, height } : { width: 1, height: 1 };
};

export const fitIconSize = ({ width, height }: Size): Size => {
  const scale = Math.min(ICON_HEIGHT / height, ICON_MAX_WIDTH / width);
  return { width: width * scale, height: height * scale };
};

const svgDataUrl = (svg: string): string => {
  let binary = "";
  for (const byte of new TextEncoder().encode(svg))
    binary += String.fromCharCode(byte);
  return `data:${SVG_MIME_TYPE};base64,${btoa(binary)}`;
};

const rasterize = (dataUrl: string, size: Size): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(size.width * RASTER_SCALE);
      canvas.height = Math.round(size.height * RASTER_SCALE);
      const context = canvas.getContext("2d");
      if (!context) return reject(new Error("Canvas is not available"));
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL(PNG_MIME_TYPE));
    };
    image.onerror = () => reject(new Error("Icon could not be drawn"));
    image.src = dataUrl;
  });

const contentId = async (dataUrl: string): Promise<string> => {
  if (!crypto.subtle) return createDroppedId();
  const digest = await crypto.subtle.digest(
    "SHA-1",
    new TextEncoder().encode(dataUrl),
  );
  return Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
};

export const prepareIconFile = async (
  icon: IconEntry,
): Promise<PreparedIcon> => {
  const response = await fetch(iconUrl(icon));
  if (!response.ok)
    throw new Error(`Icon ${icon.label} answered ${response.status}`);
  const svg = await response.text();
  const size = fitIconSize(svgSize(svg));
  // dark mode inverts svg images: colour icons go in as png to keep their colours, grey ones stay svg and turn light
  const dataURL = icon.monochrome
    ? svgDataUrl(svg)
    : await rasterize(svgDataUrl(svg), size);
  const mimeType = icon.monochrome ? SVG_MIME_TYPE : PNG_MIME_TYPE;
  return {
    file: {
      id: await contentId(dataURL),
      mimeType,
      dataURL,
      created: Date.now(),
    },
    size,
  };
};

export const placeIcon = (api: any, { file, size }: PreparedIcon): void => {
  const appState = api.getAppState();
  const zoom = appState.zoom.value;
  const [element] = convertToExcalidrawElements([
    {
      type: "image" as const,
      x: appState.width / 2 / zoom - appState.scrollX - size.width / 2,
      y: appState.height / 2 / zoom - appState.scrollY - size.height / 2,
      width: size.width,
      height: size.height,
      fileId: file.id as any,
      scale: [1, 1] as [number, number],
      status: "saved" as const,
    },
  ]);
  if (!api.getFiles()[file.id]) api.addFiles([file]);
  api.updateScene({
    elements: [...api.getSceneElementsIncludingDeleted(), element],
    appState: {
      selectedElementIds: { [element.id]: true },
      selectedGroupIds: {},
      editingGroupId: null,
    },
    captureUpdate: CaptureUpdateAction.IMMEDIATELY,
  });
};
