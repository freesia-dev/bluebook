import HeroSection from "@/components/landing/HeroSection";
import FeaturesSection from "@/components/landing/FeaturesSection";
import ExplainerSection from "@/components/landing/ExplainerSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import FooterSection from "@/components/landing/FooterSection";
import { SaljuLayar } from "@/components/musim/HiasanDesember";

const Index = () => {
  return (
    <div className="min-h-screen">
      <SaljuLayar />
      <HeroSection />
      <FeaturesSection />
      <ExplainerSection />
      <FinalCTASection />
      <FooterSection />
    </div>
  );
};

export default Index;
