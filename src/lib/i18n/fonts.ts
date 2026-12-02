import localFont from "next/font/local";
import type { AppLocale } from "./routing";

const cormorantGaramond = localFont({
  src: "./local-fonts/cormorant-latin.woff2",
  weight: "400 700",
  variable: "--font-cormorant",
  display: "swap",
});

const tiroDevanagariHindi = localFont({
  src: [
    { path: "./local-fonts/tiro-hi-devanagari-400.woff2", weight: "400", style: "normal" },
    { path: "./local-fonts/tiro-hi-latin-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-tiro-hi",
  display: "swap",
});

const tiroDevanagariMarathi = localFont({
  src: [
    { path: "./local-fonts/tiro-mr-devanagari-400.woff2", weight: "400", style: "normal" },
    { path: "./local-fonts/tiro-mr-latin-400.woff2", weight: "400", style: "normal" },
  ],
  variable: "--font-tiro-mr",
  display: "swap",
});

const inter = localFont({
  src: "./local-fonts/inter-latin-100_900.woff2",
  weight: "100 900",
  variable: "--font-inter",
  display: "swap",
});

const notoSansDevanagari = localFont({
  src: "./local-fonts/noto-devanagari.woff2",
  weight: "400 700",
  variable: "--font-noto-devanagari",
  display: "swap",
});

export function getLocaleFontClasses(locale: AppLocale): string {
  switch (locale) {
    case "hi":
      return [
        tiroDevanagariHindi.variable,
        notoSansDevanagari.variable,
        inter.variable,
      ].join(" ");
    case "mr":
      return [
        tiroDevanagariMarathi.variable,
        notoSansDevanagari.variable,
        inter.variable,
      ].join(" ");
    case "en":
    default:
      return [
        cormorantGaramond.variable,
        inter.variable,
        notoSansDevanagari.variable,
      ].join(" ");
  }
}
