"use client";

import { usePathname } from "next/navigation";
import Footer from "./Footer";

/** Hides the marketing footer on dashboard + auth routes. */
export default function ConditionalFooter() {
  const pathname = usePathname();
  if (
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/register"
  )
    return null;
  return <Footer />;
}
