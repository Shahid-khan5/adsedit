// Shapes from Lucide (https://lucide.dev), ISC License.
import { For } from "solid-js";

const icon = (...paths: string[]) => (props: { class?: string }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class={props.class}>
    <For each={paths}>{(d) => <path d={d} />}</For>
  </svg>
);

export const CheckIcon = icon("M20 6 9 17l-5-5");
export const XIcon = icon("M18 6 6 18", "m6 6 12 12");
export const PlusIcon = icon("M5 12h14", "M12 5v14");
export const ArrowUpIcon = icon("m5 12 7-7 7 7", "M12 19V5");
export const ArrowRightIcon = icon("M5 12h14", "m12 5 7 7-7 7");
export const LayersIcon = icon("m12 2 10 5-10 5L2 7z", "m2 12 10 5 10-5", "m2 17 10 5 10-5");
export const ImageIcon = icon("M3 5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z", "m21 15-4-4-11 10", "M9 9h.01");
export const ChartIcon = icon("M3 3v18h18", "M8 17v-5", "M13 17V7", "M18 17v-8");
export const CircleIcon = icon("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20");
export const RouteIcon = icon("M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15", "M6 16a3 3 0 1 0 0 6 3 3 0 0 0 0-6", "M18 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6");
export const DownloadIcon = icon("M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4", "m7 10 5 5 5-5", "M12 15V3");
export const MoreIcon = icon("M5 12h.01", "M12 12h.01", "M19 12h.01");
export const UpDownIcon = icon("m7 15 5 5 5-5", "m7 9 5-5 5 5");
export const StopIcon = icon("M7 7h10v10H7z");
export const PlugIcon = icon("M12 22v-5", "M9 8V2", "M15 8V2", "M18 8v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4V8Z");
export const FileIcon = icon("M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z", "M14 2v4a2 2 0 0 0 2 2h4", "M10 9H8", "M16 13H8", "M16 17H8");
export const EyeIcon = icon("M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0", "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6");
export const ClockIcon = icon("M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20", "M12 6v6l4 2");
export const PaperclipIcon = icon("m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48");
export const CopyIcon = icon("M8 8m0 2a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-8a2 2 0 0 1-2-2z", "M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2");
export const SearchIcon = icon("M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z", "m21 21-4.35-4.35");
export const SquarePenIcon = icon("M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7", "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z");
export const SunIcon = icon("M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z", "M12 2v2", "M12 20v2", "m4.93 4.93 1.41 1.41", "m17.66 17.66 1.41 1.41", "M2 12h2", "M20 12h2", "m6.34 17.66-1.41 1.41", "m19.07 4.93-1.41 1.41");
export const MoonIcon = icon("M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z");
export const MenuIcon = icon("M4 6h16", "M4 12h16", "M4 18h16");
