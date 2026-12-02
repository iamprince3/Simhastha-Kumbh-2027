import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import { CrowdSimulatorProvider } from "@/components/hud/CrowdSimulatorProvider";
import { ServiceWorkerRegistrar } from "@/components/pwa/ServiceWorkerRegistrar";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { AudioContextProvider } from "@/lib/audio/AudioContextProvider";
import { CapabilityProvider } from "@/lib/capability/CapabilityProvider";
import { getCrowdMockData, getGhatsData } from "@/lib/data/loaders";
import { getLocaleFontClasses } from "@/lib/i18n/fonts";
import { buildLocalizedMetadata, getSiteBaseUrl } from "@/lib/i18n/metadata";
import { routing, type AppLocale } from "@/lib/i18n/routing";
import { DiyaOfferingProvider } from "@/lib/scene/DiyaOfferingContext";
import { GhatFocusProvider } from "@/lib/scene/GhatFocusContext";
import { GuidedDarshanProvider } from "@/lib/scene/GuidedDarshanContext";
import { HudUiProvider } from "@/lib/scene/HudUiContext";
import { TimeOfDayProvider } from "@/lib/scene/TimeOfDayContext";
import { TransitRouteProvider } from "@/lib/scene/TransitRouteContext";
import { CrowdTwinProvider } from "@/lib/sim/CrowdTwinContext";
import { ScrollProvider } from "@/motion/ScrollProvider";
import "../globals.css";

export const viewport: Viewport = {
  themeColor: "#FBF6EC",
};

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const activeLocale: AppLocale = hasLocale(routing.locales, locale)
    ? (locale as AppLocale)
    : routing.defaultLocale;

  const t = await getTranslations({
    locale: activeLocale,
    namespace: "meta",
  });

  return {
    metadataBase: getSiteBaseUrl(),
    ...buildLocalizedMetadata({
      locale: activeLocale,
      routePath: "",
      title: t("siteTitle"),
      description: t("siteDescription"),
      siteName: t("siteTitle"),
    }),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const activeLocale = locale as AppLocale;
  setRequestLocale(activeLocale);

  const messages = await getMessages();
  const fontClasses = getLocaleFontClasses(activeLocale);
  const ghatsData = getGhatsData();
  const crowdMock = getCrowdMockData();

  return (
    <html
      lang={activeLocale}
      data-locale={activeLocale}
      className={`${fontClasses} antialiased`}
    >
      <body className="flex min-h-[100dvh] flex-col bg-ink text-sacred-ivory">
        <NextIntlClientProvider locale={activeLocale} messages={messages}>
          <CapabilityProvider>
            <ScrollProvider locale={activeLocale}>
              <GhatFocusProvider>
                <TransitRouteProvider>
                  <TimeOfDayProvider>
                    <GuidedDarshanProvider>
                      <AudioContextProvider>
                        <DiyaOfferingProvider>
                          <HudUiProvider>
                            <CrowdSimulatorProvider
                              crowdMock={crowdMock}
                              places={ghatsData.places}
                            >
                              <CrowdTwinProvider>
                                <ServiceWorkerRegistrar />
                                <SiteHeader />
                                <main className="relative z-10 flex-1">{children}</main>
                                <SiteFooter />
                              </CrowdTwinProvider>
                            </CrowdSimulatorProvider>
                          </HudUiProvider>
                        </DiyaOfferingProvider>
                      </AudioContextProvider>
                    </GuidedDarshanProvider>
                  </TimeOfDayProvider>
                </TransitRouteProvider>
              </GhatFocusProvider>
            </ScrollProvider>
          </CapabilityProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
