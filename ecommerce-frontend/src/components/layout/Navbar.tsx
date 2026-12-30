"use client"

import Link from "next/link";
import {useState, useRef, useEffect} from 'react';
import { ShoppingCart, Package } from "lucide-react";
import {UserDropdown} from "./UserDropdown"
import {SearchBar} from './Search'
import { usePathname, useRouter } from 'next/navigation';
import { motion } from "motion/react";
import { useAuthStore } from "@/store/useAuthStore";
import { CategoryDropdown } from "./DropdownMenuItem";


export function Navbar() {
  const router = useRouter();
  const syncSession = useAuthStore((state) => state.syncSession);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  // Landing intro (SplashIntro) choreography, declarative: hide in place
  // under the curtain, then fade/drop in at the top when phase 2 launches.
  // State (not imperative controls) drives the target so concurrent
  // re-renders (e.g. auth hydration) can't cancel the transition.
  // On every other page (or when the intro is skipped) no event fires and
  // the navbar simply stays visible.
  const [introState, setIntroState] = useState<"idle" | "hidden" | "shown">("idle");
  useEffect(() => {
    const onHold = () => setIntroState("hidden");
    const onShown = () => setIntroState("shown");

    window.addEventListener("shopxyz:intro-hold", onHold);
    window.addEventListener("shopxyz:intro-phase2", onShown);
    window.addEventListener("shopxyz:intro-end", onShown);
    return () => {
      window.removeEventListener("shopxyz:intro-hold", onHold);
      window.removeEventListener("shopxyz:intro-phase2", onShown);
      window.removeEventListener("shopxyz:intro-end", onShown);
    };
  }, []);

  // Landing only: transparent over the video hero, solid past it.
  // Fixed (not sticky) while on the landing so switching variants
  // never shifts page flow. Other pages keep the sticky solid bar.
  const pathname = usePathname();
  const isLanding = pathname === "/";
  const [pastHero, setPastHero] = useState(false);
  useEffect(() => {
    if (!isLanding) return;
    const onScroll = () =>
      setPastHero(window.scrollY > window.innerHeight * 0.85);
    const raf = requestAnimationFrame(onScroll);
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
    };
  }, [isLanding]);
  const transparentLanding = isLanding && !pastHero;

  useEffect(() => {
    // syncSession hydrates user/cart/addresses, migrates legacy
    // localStorage sessions, and only clears the session on a real 401.
    let cancelled = false;
    (async () => {
      try {
        await syncSession();
      } finally {
        if (!cancelled) setIsAuthLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [syncSession]);
  

  
  return (
   <motion.nav
     animate={introState === "hidden" ? { opacity: 0, y: -16 } : { opacity: 1, y: 0 }}
     transition={
       introState === "hidden"
         ? { duration: 0 }
         : { duration: 1.2, ease: [0.76, 0, 0.24, 1] }
     }
     className={
       transparentLanding
         ? "fixed top-0 left-0 z-50 w-full border-b border-transparent text-white transition-colors duration-300"
         : isLanding
           ? "fixed top-0 left-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60 transition-colors duration-300"
           : "sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/60"
     }>
      <div className="container mx-auto flex h-16 items-center justify-between px-4 lg:px-6">
        
        {/* Left Side: Brand & Main Links */}
        <div className="flex items-center gap-8">
          <Link id="shopxyz-brand" href="/" className={transparentLanding ? "font-bold text-xl tracking-tight text-white drop-shadow" : "font-bold text-xl tracking-tight"}>
            ASSAM ECOMMERCE
          </Link>
          
          <div className="hidden md:flex items-center gap-6">
            <Link
              href="/products"
              className={`${transparentLanding ? "text-white/85 hover:text-white" : "text-muted-foreground hover:text-foreground"} transition-colors flex items-center gap-2 text-sm font-medium`}
            >
              <Package className="h-4 w-4" />
              Products
            </Link>
          </div>
           <CategoryDropdown transparent={transparentLanding} />
        </div>

        {/* Right Side: Search, Cart, & Avatar */}
        <div className="flex items-center gap-2 sm:gap-4">
          
          {/* Expanding Search Bar */}
          <SearchBar transparent={transparentLanding} />

          {/* Cart */}
          <Link
            href="/cart"
            className={`${transparentLanding ? "text-white/85 hover:text-white" : "text-muted-foreground hover:text-foreground"} transition-colors flex items-center gap-2 text-sm font-medium ml-2`}
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="hidden sm:inline">Cart</span>
          </Link>
          
          <UserDropdown isAuthLoading={isAuthLoading}/>
        </div>
      </div>
    </motion.nav>
  );
}

export default Navbar