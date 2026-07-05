import Hero from "@/components/Hero";
import OperatingSystem from "@/components/OperatingSystem";
import Features from "@/components/Features";
import Proposals from "@/components/Proposals";
import HowItWorks from "@/components/HowItWorks";
import Pricing from "@/components/Pricing";
import Testimonials from "@/components/Testimonials";
import FAQ from "@/components/FAQ";
import BookDemo from "@/components/BookDemo";

export default function Home() {
  return (
    <main>
      <Hero />
      <OperatingSystem />
      <Features />
      <Proposals />
      <HowItWorks />
      <Pricing />
      <Testimonials />
      <FAQ />
      <BookDemo />
    </main>
  );
}
