import { useEffect, useState } from "react"
import { Routes, Route, Navigate, useLocation } from "react-router-dom"
import { Navbar } from "@/components/sections/Navbar"
import HeroSection from "@/components/landing/HeroSection"
import Stats from "@/components/landing/Stats"
import LandingHowItWorks from "@/components/landing/LandingHowItWorks"
import LandingFeatures from "@/components/landing/BounceCardFeatures"
import ProductPreview from "@/components/landing/ProductPreview"
import Testimonials from "@/components/landing/Testimonials"
import { MotionFooter } from "@/components/landing/MotionFooter"
import ProfileSetup from "@/pages/ProfileSetup"
import { Dashboard } from "@/pages/Dashboard"
import { Applications } from "@/pages/Applications"
import { FlaggedJobs } from "@/pages/FlaggedJobs"
import Onboarding from "@/pages/Onboarding"
import AdminDashboard from "@/pages/AdminDashboard"
import BootcampPartner from "@/pages/BootcampPartner"
import Upgrade from "@/pages/Upgrade"
import SignIn from "@/pages/SignIn"
import { auth, onAuthStateChanged, type User } from "@/utils/firebase"

function LandingPage() {
  return (
    <div className="relative w-full min-h-screen bg-[#050505] text-gray-100 font-inter overflow-x-hidden">
      <Navbar />
      <main className="relative z-10 w-full min-h-screen bg-bg-dark rounded-b-[40px] border-b border-white/10 shadow-2xl pb-24">
        <HeroSection />
        <Stats />
        <LandingHowItWorks />
        <LandingFeatures />
        <ProductPreview />
        <Testimonials />
      </main>
      <MotionFooter />
    </div>
  )
}

/** Wraps protected routes — redirects to /signin if not authenticated. */
function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const [user, setUser] = useState<User | null | "loading">("loading")

  useEffect(() => {
    return onAuthStateChanged(auth, (u) => setUser(u))
  }, [])

  if (user === "loading") {
    return (
      <div className="min-h-screen bg-[#050505] flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-[#FF5A1F] border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/signin" state={{ from: location.pathname }} replace />
  }

  return <>{children}</>
}

export default function App() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<LandingPage />} />
      <Route path="/signin" element={<SignIn />} />
      <Route path="/b2b" element={<BootcampPartner />} />

{/* Protected */}
      <Route path="/profile/setup" element={<ProtectedRoute><ProfileSetup /></ProtectedRoute>} />
      <Route path="/dashboard"     element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/agent"         element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
      <Route path="/applications"  element={<ProtectedRoute><Applications /></ProtectedRoute>} />
      <Route path="/flagged"       element={<ProtectedRoute><FlaggedJobs /></ProtectedRoute>} />
      <Route path="/onboarding"    element={<ProtectedRoute><Onboarding /></ProtectedRoute>} />
      <Route path="/upgrade"       element={<ProtectedRoute><Upgrade /></ProtectedRoute>} />
      <Route path="/admin"         element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
    </Routes>
  )
}
