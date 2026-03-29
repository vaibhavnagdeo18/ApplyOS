import { Routes, Route } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import { Hero } from "@/components/sections/Hero"
import { AgentStatement } from "@/components/sections/AgentStatement"
import { Problem } from "@/components/sections/Problem"
import { HowItWorks } from "@/components/sections/HowItWorks"
import { Features } from "@/components/sections/Features"
import { ProductMockup } from "@/components/sections/ProductMockup"
import { TechStack } from "@/components/sections/TechStack"
import { Comparison } from "@/components/sections/Comparison"
import { CTASection } from "@/components/sections/CTASection"
import { Footer } from "@/components/sections/Footer"
import ProfileSetup from "@/pages/ProfileSetup"
import { Dashboard } from "@/pages/Dashboard"
import { Applications } from "@/pages/Applications"

function LandingPage() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <Hero />
      <AgentStatement />
      <Problem />
      <HowItWorks />
      <Features />
      <ProductMockup />
      <TechStack />
      <Comparison />
      <CTASection />
      <Footer />
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/profile/setup" element={<ProfileSetup />} />
<Route path="/dashboard" element={<Dashboard />} />
      <Route path="/agent" element={<Dashboard />} />
      <Route path="/applications" element={<Applications />} />
    </Routes>
  )
}
