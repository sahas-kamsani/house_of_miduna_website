import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/context";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import PageTracker from "@/components/PageTracker";

export const metadata: Metadata = {
  metadataBase: new URL("https://houseofmidhuna.com"),
  title: "House of Midhuna | Sarees, Dresses & Frocks by Varshitha",
  description:
    "House of Midhuna by Varshitha — shop silk sarees, embroidered dresses, and Paithani frocks for women with 7–10 day delivery across India.",
  keywords: [
    "House of Midhuna",
    "House of Midhuna by Varshitha",
    "houseofmidhuna",
    "silk sarees online India",
    "Kanjeevaram sarees",
    "cotton sarees",
    "embroidered dresses for women",
    "Paithani frocks",
    "women ethnic wear Hyderabad",
  ],
  alternates: {
    canonical: "https://houseofmidhuna.com/",
  },
  robots: {
    index: true,
    follow: true,
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon-48x48.png", type: "image/png", sizes: "48x48" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
  openGraph: {
    title: "House of Midhuna | Dress Your Confidence",
    description:
      "Dress Your Confidence. Wear who you are — beautifully. Fashion, beauty & travel by Varshitha.",
    type: "website",
    images: [{ url: "/images/logo.png", width: 512, height: 512, alt: "House of Midhuna" }],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const gaId = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Jost:wght@300;400;500;600&display=swap"
          rel="stylesheet"
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@graph": [
                {
                  "@type": "Organization",
                  name: "House of Midhuna",
                  alternateName: "House of Midhuna by Varshitha",
                  url: "https://houseofmidhuna.com",
                  logo: "https://houseofmidhuna.com/icon-192.png",
                  email: "varshitha@houseofmidhuna.com",
                  sameAs: [
                    "https://www.instagram.com/wardrobewins_3107/",
                    "https://www.youtube.com/@Varshithagoud3107",
                  ],
                  contactPoint: {
                    "@type": "ContactPoint",
                    telephone: "+91-93980-62893",
                    contactType: "customer service",
                    areaServed: "IN",
                    availableLanguage: ["English", "Telugu", "Hindi"],
                  },
                },
                {
                  "@type": "WebSite",
                  name: "House of Midhuna",
                  url: "https://houseofmidhuna.com",
                  potentialAction: {
                    "@type": "SearchAction",
                    target: "https://houseofmidhuna.com/shop?q={search_term_string}",
                    "query-input": "required name=search_term_string",
                  },
                },
              ],
            }),
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var on=true;try{if(localStorage.getItem("hom-animations")==="off")on=false;}catch(e){}if(on)document.documentElement.classList.add("motion");})();`,
          }}
        />
        {gaId ? (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${gaId}');`,
              }}
            />
          </>
        ) : null}
      </head>
      <body className="min-h-screen flex flex-col bg-[#fffaf1] text-[#501422]">
        <AppProvider>
          <PageTracker />
          <Header />
          <main className="flex-1 relative z-[3]">{children}</main>
          <Footer />
          <CartDrawer />
          <FloatingWhatsApp />
        </AppProvider>
      </body>
    </html>
  );
}
