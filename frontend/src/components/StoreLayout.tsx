"use client";

import { usePathname } from "next/navigation";
import Header from "./Header";
import Footer from "./Footer";
import CartDrawer from "./CartDrawer";
import FloatingWhatsApp from "./FloatingWhatsApp";
import WhitespaceAura from "./WhitespaceAura";

export default function StoreLayout({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path === "/")
    return (
      <>
        {children}
        <CartDrawer />
      </>
    );
  return (
    <>
      <WhitespaceAura />
      <Header />
      <main className="flex-1 relative z-[3]">{children}</main>
      <Footer />
      <CartDrawer />
      {path !== "/admin" && <FloatingWhatsApp />}
    </>
  );
}
