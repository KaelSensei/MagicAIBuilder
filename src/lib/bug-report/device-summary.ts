/**
 * The coarse browser, system and screen a problem report carries (I-52
 * requirement 3.1).
 *
 * Pure. It runs in the browser: the user-agent string is read there and only
 * this summary is sent, so the form shows exactly what is stored.
 *
 * @module bug-report/device-summary
 */

/** The browser families a report tells apart. */
export const BROWSERS = [
  "chrome",
  "edge",
  "firefox",
  "safari",
  "opera",
  "samsung",
  "other",
] as const;

/** The systems a report tells apart. */
export const SYSTEMS = [
  "windows",
  "macos",
  "linux",
  "chromeos",
  "android",
  "ios",
  "other",
] as const;

/** Page widths: under 640 CSS px, 640 to 1,024, over 1,024. */
export const VIEWPORTS = ["small", "medium", "large"] as const;

const SMALL_BELOW = 640;
const MEDIUM_UP_TO = 1024;

/** A browser's major version stays under four digits; anything else is not one. */
export const MAX_BROWSER_MAJOR = 9999;

/** The device, as the report stores it. */
export interface DeviceSummary {
  readonly browser: (typeof BROWSERS)[number];
  /** Null when the browser is not recognised. */
  readonly browserMajor: number | null;
  readonly os: (typeof SYSTEMS)[number];
  readonly viewport: (typeof VIEWPORTS)[number];
}

/** What the browser tells about itself. */
export interface DeviceReading {
  /** `navigator.userAgent`; read here and never sent. */
  readonly userAgent: string;
  /** `navigator.maxTouchPoints`. */
  readonly touchPoints: number;
  /** `window.innerWidth`, in CSS pixels. */
  readonly viewportWidth: number;
}

/**
 * The mark each family leaves, in the order to try them: the browsers built on
 * Chrome also say "Chrome", and Chrome also says "Safari".
 */
const BROWSER_MARKS: readonly (readonly [DeviceSummary["browser"], RegExp])[] =
  [
    ["edge", /\bEdg(?:e|A|iOS)?\/(\d{1,4})/],
    ["opera", /\b(?:OPR|OPiOS|OPT)\/(\d{1,4})/],
    ["samsung", /\bSamsungBrowser\/(\d{1,4})/],
    ["firefox", /\b(?:Firefox|FxiOS)\/(\d{1,4})/],
    ["chrome", /\b(?:Chrome|CriOS)\/(\d{1,4})/],
    ["safari", /\bVersion\/(\d{1,4})\S* .*\bSafari\//],
  ];

/** Android says "Linux" too, and an iPhone says "Mac OS X". */
const SYSTEM_MARKS: readonly (readonly [DeviceSummary["os"], RegExp])[] = [
  ["windows", /\bWindows\b/],
  ["android", /\bAndroid\b/],
  ["ios", /\b(?:iPhone|iPad|iPod)\b/],
  ["chromeos", /\bCrOS\b/],
  ["macos", /\bMacintosh\b/],
  ["linux", /\bLinux\b/],
];

/** The summary of a device; "other" where it is not recognised. */
export function summarizeDevice(reading: DeviceReading): DeviceSummary {
  return {
    ...browserOf(reading.userAgent),
    os: systemOf(reading),
    viewport: viewportOf(reading.viewportWidth),
  };
}

function browserOf(
  userAgent: string
): Pick<DeviceSummary, "browser" | "browserMajor"> {
  for (const [browser, mark] of BROWSER_MARKS) {
    const major = mark.exec(userAgent)?.[1];
    if (major !== undefined) return { browser, browserMajor: Number(major) };
  }
  return { browser: "other", browserMajor: null };
}

function systemOf({ userAgent, touchPoints }: DeviceReading) {
  const os =
    SYSTEM_MARKS.find(([, mark]) => mark.test(userAgent))?.[0] ?? "other";
  // Safari on an iPad presents itself as a Mac, and no Mac has a touch screen.
  return os === "macos" && touchPoints > 1 ? "ios" : os;
}

function viewportOf(width: number): DeviceSummary["viewport"] {
  if (width < SMALL_BELOW) return "small";
  return width <= MEDIUM_UP_TO ? "medium" : "large";
}
