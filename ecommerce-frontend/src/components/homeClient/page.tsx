"use client";

import { useEffect, useRef, useState } from "react";
import { 
  ArrowRight, 
  ShoppingBag, 
  TrendingUp, 
  ShieldCheck, 
  Truck, 
  RefreshCcw, 
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { useAuthStore } from "@/store/useAuthStore";
import Link from "next/link";
import { motion } from "motion/react";
import { SplashIntro } from "./SplashIntro";
import type { Product } from "@/types";
import { ProductDialog } from "../products/ProductDialog";
import { Controller, useForm } from 'react-hook-form';
import { Field, FieldLabel, FieldError } from "../ui/field";
import type { NewsletterForm } from "@/types";
import emailjs from "@emailjs/browser";
import { toast } from "@/components/ui/toast";

export function HomePage() {
  const [mounted, setMounted] = useState(false);
  const { user } = useAuthStore();
  const [trendingProducts, setTrendingProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [landingReveal, setLandingReveal] = useState(false);
  const [skipLandingAnim, setSkipLandingAnim] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Guarantee autoplay: React's `muted` attribute alone doesn't always
  // set the muted property before playback starts, so browsers can block
  // autoplay and leave the poster frame frozen. Set it imperatively too.
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = true;
    v.play().catch(() => {});
  }, []);

  useEffect(() => {
    setMounted(true);

    async function fetchHomepageData() {
      try {
        const res = await fetch(`/api/products?take=4`);
        
        if (res.ok) {
          const data = await res.json();
          setTrendingProducts(data.data);
        }
      } catch (error) {
        console.log("Failed to fetch trending products:", error);
      } finally {
        setIsLoading(false);
      }
    }

    fetchHomepageData();
  }, []);

  const form = useForm<NewsletterForm>({
    mode: "onChange",
    defaultValues: {
      email: ""
    }
  });

  async function onSubmit(data: NewsletterForm) {
    const templateParams = {
      name: 'ASSAM ECOMMERCE',
      title : "Welcome to the ASSAM ECOMMERCE Club!",
      message: "Thanks for subscribing! We'll be informing you about our latest offers, promotions, and giveaways.",
      to_name : user?.name || "Guest",
      to_email : data.email,
      reply_to: "support@shopxyz.com"
    }
    
    try {
      await emailjs.send(
        process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID!,
        process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID!,
        templateParams,
        process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY!
      );
      
      toast.add({
        type: "success",
        title: `Welcome to the ASSAM ECOMMERCE Club`,
        description: "An email has been sent as invitation."
      });
      
      form.reset();
    } catch (err: any) {
      console.log("Email not sent", err);
      toast.add({
        type: "error",
        title: "Error",
        description: "Failed to subscribe. Please try again."
      });
    }
  }

  return (
    <>
      <SplashIntro
        ready={!isLoading}
        onExitStart={() => setLandingReveal(true)}
        onFinish={(skipped) => {
          if (skipped) setSkipLandingAnim(true);
          setLandingReveal(true);
        }}
      />
      {mounted && (
      <motion.div
        initial={skipLandingAnim ? false : { opacity: 0 }}
        animate={landingReveal ? { opacity: 1 } : { opacity: 0 }}
        transition={
          skipLandingAnim
            ? { duration: 0 }
            : { duration: 1.2, ease: [0.76, 0, 0.24, 1] }
        }
      >
    <div className="flex flex-col min-h-screen bg-background overflow-hidden">
      
      {/* 1. HERO SECTION — full-viewport video background, Sail Racing style */}
      <section className="relative w-full h-svh min-h-[540px] overflow-hidden bg-black text-white">
        <video
          ref={videoRef}
          className="absolute inset-0 h-full w-full object-cover"
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          poster="/videos/poster.jpg"
          aria-hidden="true"
          disablePictureInPicture
        >
          <source src="/videos/assam-tvc.webm" type="video/webm" />
          <source src="/videos/assam-tvc.mp4" type="video/mp4" />
        </video>
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/10 to-black/45" aria-hidden="true" />

        <div className="absolute inset-x-0 bottom-0 z-10">
          <div className="container mx-auto px-4 md:px-6 pb-16 md:pb-24 flex flex-col items-center text-center">
            <h1 className="font-heading text-5xl md:text-7xl lg:text-[6.5rem] font-black tracking-tighter leading-[0.95] text-[#FFF8DC] drop-shadow-xl">
             Authentic Assamese Products <br className="hidden md:block" />
              At Your Fingertips
            </h1>
            

            <div className="mt-10 flex flex-col sm:flex-row gap-4">
              {user ? (
                <Link href="/products">
                  <Button size="lg" className="h-14 px-8 text-base group transition-all hover:scale-105 bg-[#0F2419] text-[#FFF8DC] border-0 hover:bg-[#1E3A28] hover:text-[#FFF8DC] shadow-lg">
                    <ShoppingBag className="mr-2 h-5 w-5 group-hover:animate-bounce" />
                    Start Shopping
                    <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/signup"> 
                    <Button size="lg" className="h-14 px-8 text-base group transition-all hover:scale-105 bg-[#0F2419] text-[#FFF8DC] border-0 hover:bg-[#1E3A28] hover:text-[#FFF8DC] shadow-lg">
                      Create a ASSAM ECOMMERCE account  
                    </Button>
                  </Link>
                  <Link href="/login">
                    <Button size="lg" variant="outline" className="h-14 px-8 text-base group transition-all hover:scale-105 bg-white/10 border-white/40 text-white backdrop-blur-md hover:bg-white/20 hover:text-white">
                      Log in
                      <ArrowRight className="ml-2 h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

    
    
      {/* 4. TRENDING PRODUCTS */}
      <section className="bg-muted/30 py-24 border-t">
        <div className="container mx-auto px-4">
          <div className="flex flex-col items-center text-center mb-16 space-y-4">
            <Badge variant="outline" className="px-4 py-1 text-sm bg-background">
              <TrendingUp className="h-4 w-4 mr-2 text-primary" /> Just Dropped
            </Badge>
            <h2 className="font-heading text-3xl md:text-4xl font-bold tracking-tight">Trending Right Now</h2>
            <p className="text-muted-foreground max-w-2xl">Handpicked styles pulled directly from our latest stock.</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {isLoading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="flex flex-col space-y-3">
                  <div className="h-87.5 bg-muted/60 rounded-xl animate-pulse" />
                  <div className="h-4 bg-muted/60 rounded w-[80%] animate-pulse" />
                  <div className="h-4 bg-muted/60 rounded w-[40%] animate-pulse" />
                </div>
              ))
            ) : trendingProducts.length === 0 ? (
              <div className="col-span-full py-12 text-center text-muted-foreground">
                No products available right now. Check back soon!
              </div>
            ) : (
              trendingProducts.map((product) => (
                <Card key={product.id} onClick={() => setSelectedProduct(product)} className="group overflow-hidden border-none shadow-sm hover:shadow-xl transition-all duration-500 bg-background cursor-pointer">
                  <div className="relative aspect-4/5 overflow-hidden bg-muted flex items-center justify-center">
                    
                    {product.tags && product.tags.length > 0 && (
                      <Badge className="absolute top-4 left-4 z-10 shadow-md bg-background text-foreground hover:bg-background">
                        {product.tags.split(",")[0]}
                      </Badge>
                    )}

                    {product.image_url ? (
                      <div 
                        className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-110"
                        style={{ backgroundImage: `url(${product.image_url})` }}
                      />
                    ) : (
                      <ShoppingBag className="h-16 w-16 text-muted-foreground/30" />
                    )}
                    
                    <div className="absolute inset-x-0 bottom-0 p-4 opacity-0 translate-y-8 transition-all duration-300 group-hover:opacity-100 group-hover:translate-y-0 bg-linear-to-t from-black/60 to-transparent">
                      <Button className="w-full shadow-lg" size="sm">
                        <ShoppingBag className="mr-2 h-4 w-4" /> View Product
                      </Button>
                    </div>
                  </div>
                  
                  <CardContent className="p-5">
                    <div className="flex justify-between items-start gap-2 mb-2">
                      <h3 className="font-semibold text-base line-clamp-1 group-hover:text-primary transition-colors">
                        {product.name}
                      </h3>
                    </div>
                    <p className="font-bold text-lg">₹{Number(product.price).toLocaleString("en-IN")}</p>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
          
          <div className="mt-12 text-center">
            <Button size="lg" variant="outline" className="rounded-full px-8 hover:bg-primary hover:text-primary-foreground transition-colors">
              <Link href="/products">View All Products</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* 5. NEWSLETTER CTA */}
      <section className="relative overflow-hidden py-24 bg-[#0F2419] text-[#FFF8DC]">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-[-50%] right-[-10%] w-[70%] h-[150%] bg-linear-to-b from-[#C9972B]/25 to-transparent rotate-12 blur-[100px]" />
        </div>
        
        <div className="container mx-auto px-4 relative z-10">
          <div className="max-w-3xl mx-auto text-center space-y-8">
            <h2 className="font-heading text-4xl md:text-5xl font-bold tracking-tight">Join the XYZ Club.</h2>
            <p className="text-[#B9C4A8] text-lg">
              Subscribe to get special offers, free giveaways, and once-in-a-lifetime deals.
            </p>
            
            {/* Inline Form Styling Applied Here */}
            <form id="form-rhf" onSubmit={form.handleSubmit(onSubmit)} className="flex flex-col sm:flex-row items-start max-w-md mx-auto gap-3 w-full">
              <Controller
                name="email"
                control={form.control}
                rules={{
                  required: "Email is required",
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: "Invalid email address"
                  }
                }}
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid} className="w-full flex-1 relative">
                    <FieldLabel htmlFor={field.name} className="sr-only">Email</FieldLabel>
                    <Input
                      {...field}
                      id={field.name}
                      type="email"
                      aria-invalid={fieldState.invalid}
                      autoComplete="off"
                      placeholder='Example: me@gmail.com'
                      className={`h-12 bg-white/10 border-white/20 text-[#FFF8DC] placeholder:text-[#FFF8DC]/50 focus-visible:ring-[#C9972B] w-full ${fieldState.invalid ? "border-red-500 focus-visible:ring-red-500" : ""}`}
                    />
                    {fieldState.invalid && (
                      <FieldError errors={[fieldState.error]} className="absolute -bottom-6 left-1 text-[0.8rem] font-medium text-red-400" />
                    )}
                  </Field>
                )}
              />
              <Button type="submit" form="form-rhf" size="lg" className="h-12 shrink-0 w-full sm:w-auto min-w-30 bg-[#C9972B] text-[#0F2419] hover:bg-[#D9A441]">
                Subscribe
              </Button>
            </form>

            <p className="text-xs text-[#8FA383] pt-4">
              By subscribing, you agree to our Terms of Service and Privacy Policy.
            </p>
          </div>
        </div>
      </section>

      {/* RENDER DIALOG CONDITIONALLY */}
      {selectedProduct && (
        <ProductDialog 
          product={selectedProduct} 
          isOpen={!!selectedProduct} 
          onOpenChange={(open) => {
            if (!open) setSelectedProduct(null);
          }} 
        />
      )}

    </div>
      </motion.div>
      )}
    </>
  );
}

export default HomePage;