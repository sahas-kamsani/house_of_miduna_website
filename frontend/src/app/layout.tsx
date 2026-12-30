import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/lib/context";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import CartDrawer from "@/components/CartDrawer";
import FloatingWhatsApp from "@/components/FloatingWhatsApp";
import PageTracker from "@/components/PageTracker";
import WhitespaceAura from "@/components/WhitespaceAura";

export const metadata: Metadata = {
  title: "House of Midhuna | Dress Your Confidence",
  description:
    "House of Midhuna — sarees, dresses, frocks, pre-orders, ethnic, western, fusion & daily wear for women. Dress Your Confidence.",
  openGraph: {
    title: "House of Midhuna | Dress Your Confidence",
    description:
      "Dress Your Confidence. Wear who you are — beautifully. Fashion, beauty & travel by Varshitha.",
    type: "website",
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
      <body className="min-h-screen flex flex-col bg-[#fbfaf7] text-[#2c2724]">
        <WhitespaceAura />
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
