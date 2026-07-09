"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";

/** Hides the marketing navbar on dashboard + auth routes (which render their own chrome). */
export default function ConditionalNavbar() {
  const pathname = usePathname();
  if (
    pathname?.startsWith("/dashboard") ||
    pathname?.startsWith("/admin") ||
    pathname === "/login" ||
    pathname === "/register"
  )
    return null;
  return <Navbar />;
}
