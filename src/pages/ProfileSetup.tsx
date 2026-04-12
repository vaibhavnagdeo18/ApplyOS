import { Navbar } from "@/components/sections/Navbar"
import {
  ArrowRight, ArrowLeft, Check, X, Upload,
  CheckCircle2, Zap, Plus, Trash2, ExternalLink,
  AlertCircle, Lock, Shield, Sparkles, Loader2
} from "lucide-react"
import { useState, useRef } from "react"
import { useNavigate } from "react-router-dom"
import { Eye, EyeOff, CheckCircle } from "lucide-react"
import { encryptWithPin } from "@/utils/crypto"

const DEFAULT_PROFILE = {
  fullName: '', college: '', degree: '',
  graduationYear: '', cgpa: '', phone: '', email: '',
  city: '', linkedin: '', github: '', portfolio: '',
  skills: [] as string[],
  experienceLevel: '',
  experienceDesc: '',
  certifications: [] as string[],
  targetRoles: [] as string[],
  jobTypes: [] as string[],
  locations: [] as string[],
  minStipend: 10000,
  platforms: ['Wellfound'] as string[],
  dailyCap: 5,
  fitThreshold: 70,
  blacklisted: [] as string[],
  resumeFile: null as File | null,
  resumeSummary: '',
  projects: [] as Array<{ name: string, techStack: string, description: string, url: string }>
}

type ProfileData = typeof DEFAULT_PROFILE

function loadSavedProfile(): ProfileData {
  try {
    const raw = localStorage.getItem("applyos_profile")
    if (raw) {
      const parsed = JSON.parse(raw)
      return { ...DEFAULT_PROFILE, ...parsed, resumeFile: null }
    }
  } catch {}
  return { ...DEFAULT_PROFILE }
}

type Credentials = Record<string, { email: string; password: string }>

function loadSavedCredentials(): Credentials {
  try {
    return JSON.parse(localStorage.getItem("applyos_credentials") || "{}")
  } catch { return {} }
}

const PLATFORM_LIST = [
  { key: "wellfound", label: "Wellfound", loginUrl: "wellfound.com" },
  { key: "unstop", label: "Unstop", loginUrl: "unstop.com" },
  { key: "linkedin", label: "LinkedIn", loginUrl: "linkedin.com" },
  { key: "ycombinator", label: "Y Combinator", loginUrl: "ycombinator.com/jobs" },
]

export default function ProfileSetup() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentStep, setCurrentStep] = useState(1);
  const [profileData, setProfileData] = useState<ProfileData>(loadSavedProfile);
  const [credentials, setCredentials] = useState<Credentials>(loadSavedCredentials);
  const [showPasswords, setShowPasswords] = useState<Record<string, boolean>>({});

  // Vault PIN modal state
  const [vaultPinModal, setVaultPinModal] = useState(false);
  const [vaultPin, setVaultPin] = useState("");
  const [vaultPinConfirm, setVaultPinConfirm] = useState("");
  const [vaultPinError, setVaultPinError] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  // Resume parsing state
  const [isParsing, setIsParsing] = useState(false);
  const [parseResult, setParseResult] = useState<string | null>(null);
  // Persistent resume filename (survives page reload; File object itself cannot be stored)
  const [storedResumeName, setStoredResumeName] = useState<string | null>(
    () => localStorage.getItem("applyos_resume_name")
  );

  const [skillInput, setSkillInput] = useState('');
  const [certInput, setCertInput] = useState('');
  const [roleInput, setRoleInput] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [companyInput, setCompanyInput] = useState('');
  const [errors, setErrors] = useState<Record<string, boolean>>({});
  const [attemptedSteps, setAttemptedSteps] = useState<number[]>([]);

  const validateStep = (step: number) => {
    const newErrors: Record<string, boolean> = {};
    if (step === 1) {
      if (!profileData.fullName.trim()) newErrors.fullName = true;
      if (!profileData.college.trim()) newErrors.college = true;
      if (!profileData.degree.trim()) newErrors.degree = true;
      if (!profileData.graduationYear) newErrors.graduationYear = true;
      if (!profileData.city.trim()) newErrors.city = true;
    } else if (step === 2) {
      if (profileData.skills.length === 0) newErrors.skills = true;
      if (!profileData.experienceLevel) newErrors.experienceLevel = true;
    } else if (step === 3) {
      if (profileData.targetRoles.length === 0) newErrors.targetRoles = true;
      if (profileData.jobTypes.length === 0) newErrors.jobTypes = true;
    } else if (step === 4) {
      if (!profileData.resumeFile && !storedResumeName) newErrors.resumeFile = true;
    }
    
    setErrors(newErrors);
    setAttemptedSteps(prev => prev.includes(step) ? prev : [...prev, step]);
  };

  const handleNext = () => {
    validateStep(currentStep); // show warnings
    setCurrentStep(s => s + 1); // always navigate anyway
    window.scrollTo(0, 0);
  };

  const handleBack = () => {
    setCurrentStep(s => s - 1);
    window.scrollTo(0, 0);
  };

  const handleComplete = () => {
    validateStep(currentStep);
    const hasCredentials = Object.values(credentials).some(c => c.email && c.password);
    if (hasCredentials) {
      setVaultPin(""); setVaultPinConfirm(""); setVaultPinError("");
      setVaultPinModal(true);
    } else {
      doSaveProfile(null);
    }
  };

  const doSaveProfile = async (pin: string | null) => {
    setIsSaving(true);
    try {
      const { resumeFile, ...profileToSave } = profileData;
      localStorage.setItem("applyos_profile", JSON.stringify(profileToSave));
      const hasCredentials = Object.values(credentials).some(c => c.email && c.password);
      if (pin && hasCredentials) {
        const encrypted = await encryptWithPin(credentials, pin);
        localStorage.setItem("applyos_credentials", encrypted);
      } else {
        localStorage.setItem("applyos_credentials", JSON.stringify(credentials));
      }
      setCurrentStep(5);
      window.scrollTo(0, 0);
    } finally {
      setIsSaving(false);
    }
  };

  const handlePinConfirm = async () => {
    if (vaultPin.length < 4) { setVaultPinError("PIN must be at least 4 digits"); return; }
    if (vaultPin !== vaultPinConfirm) { setVaultPinError("PINs don't match"); return; }
    setVaultPinModal(false);
    await doSaveProfile(vaultPin);
  };

  const handleParseResume = async () => {
    if (!profileData.resumeFile) return;
    setIsParsing(true);
    setParseResult(null);
    try {
      const formData = new FormData();
      formData.append("file", profileData.resumeFile);
      const apiBase = import.meta.env.VITE_API_URL || "http://localhost:8000"
      const res = await fetch(`${apiBase}/api/parse-resume`, { method: "POST", body: formData });
      if (!res.ok) { const e = await res.json(); throw new Error(e.detail || "Parse failed"); }
      const data = await res.json();
      const parsed = data.profile as Record<string, unknown>;
      let filled = 0;
      const updates: Partial<ProfileData> = {};
      const strFields = ["fullName","college","degree","graduationYear","cgpa","city","linkedin","github","portfolio","experienceLevel","experienceDesc","resumeSummary"] as const;
      for (const f of strFields) {
        if (parsed[f] && !profileData[f]) { (updates as Record<string, unknown>)[f] = parsed[f]; filled++; }
      }
      const listFields = ["skills","certifications","targetRoles"] as const;
      for (const f of listFields) {
        if (Array.isArray(parsed[f]) && (parsed[f] as unknown[]).length && !profileData[f].length) {
          (updates as Record<string, unknown>)[f] = parsed[f]; filled++;
        }
      }
      if (Array.isArray(parsed.projects) && parsed.projects.length && !profileData.projects.length) {
        updates.projects = parsed.projects as ProfileData["projects"]; filled++;
      }
      setProfileData(prev => ({ ...prev, ...updates }));
      setParseResult(`Auto-filled ${filled} field${filled !== 1 ? "s" : ""} from your resume`);
    } catch (e) {
      setParseResult(`Error: ${e instanceof Error ? e.message : "Parse failed — is the backend running?"}`);
    } finally {
      setIsParsing(false);
    }
  };

  const handleMultiAdd = (e: React.KeyboardEvent<HTMLInputElement>, field: 'skills' | 'certifications' | 'targetRoles' | 'locations' | 'blacklisted', inputValue: string, setInputState: (val: string) => void) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const val = inputValue.trim().replace(/^,+|,+$/g, '');
      if (val && !profileData[field].includes(val)) {
        setProfileData(prev => ({ ...prev, [field]: [...prev[field], val] }));
        setInputState('');
      } else if (profileData[field].includes(val)) {
        setInputState('');
      }
    }
  };

  const removeMultiItem = (field: 'skills' | 'certifications' | 'targetRoles' | 'locations' | 'blacklisted', item: string) => {
    setProfileData(prev => ({
      ...prev,
      [field]: prev[field].filter((i: string) => i !== item)
    }));
  };

  const addQuickChip = (field: 'skills' | 'certifications' | 'targetRoles' | 'locations' | 'blacklisted', item: string) => {
    if (!profileData[field].includes(item)) {
      setProfileData(prev => ({ ...prev, [field]: [...prev[field], item] }));
    }
  };

  const toggleJobType = (type: string) => {
    setProfileData(prev => ({
      ...prev,
      jobTypes: prev.jobTypes.includes(type)
        ? prev.jobTypes.filter(t => t !== type)
        : [...prev.jobTypes, type]
    }));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const allowed = ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document", "text/plain"];
    if (file && (allowed.includes(file.type) || file.name.endsWith(".pdf") || file.name.endsWith(".docx") || file.name.endsWith(".txt")) && file.size <= 6 * 1024 * 1024) {
      setProfileData(prev => ({ ...prev, resumeFile: file }));
      localStorage.setItem("applyos_resume_name", file.name);
      setStoredResumeName(file.name);
      setParseResult(null);
      setErrors(prev => { const newE = {...prev}; delete newE.resumeFile; return newE; });
    }
  };

  const steps = ["Identity", "Skills", "Preferences", "Resume"];

  return (
    <div className="min-h-screen" style={{ background: "#050505" }}>
      {/* Ambient glow */}
      <div className="fixed top-0 left-1/2 -translate-x-1/2 w-[800px] h-[500px] rounded-full pointer-events-none blur-[140px] z-0"
        style={{ background: "rgba(255,90,31,0.06)" }} />
      <Navbar />

      <div className="relative z-10 pt-24 pb-16">
        <div className="max-w-2xl mx-auto px-6">
          
          {currentStep < 5 && (
            <div className="flex items-center justify-between mb-8">
              {steps.map((label, idx) => {
                const stepNum = idx + 1;
                const isActive = stepNum === currentStep;
                const isCompleted = stepNum < currentStep;
                
                return (
                  <div 
                    key={label} 
                    className="flex flex-col items-center relative z-10 cursor-pointer group"
                    onClick={() => setCurrentStep(stepNum)}
                  >
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center transition-colors duration-300 ${
                      isCompleted ? 'bg-[#FF5A1F] text-white' :
                      isActive ? 'text-white' :
                      'text-white/30 group-hover:ring-2 group-hover:ring-[#FF5A1F]/30'
                    }`}
                    style={isActive ? { background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)" } :
                           !isCompleted ? { background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" } : undefined}
                    >
                      {isCompleted ? <Check size={16} /> : <span className="font-mono text-sm">{stepNum}</span>}
                    </div>
                    <span className={`mt-2 font-mono text-xs uppercase tracking-widest ${
                      isActive ? 'text-[#FF5A1F]' : isCompleted ? 'text-white/60' : 'text-white/25'
                    }`}>
                      {label}
                    </span>
                  </div>
                );
              })}
              
              <div className="absolute left-[15%] right-[15%] h-px flex -z-0 mt-[-24px]">
                 <div className={`h-px flex-1 transition-all duration-500 ${currentStep > 1 ? 'bg-[#FF5A1F]' : 'bg-white/8'}`} />
                 <div className={`h-px flex-1 transition-all duration-500 ${currentStep > 2 ? 'bg-[#FF5A1F]' : 'bg-white/8'}`} />
                 <div className={`h-px flex-1 transition-all duration-500 ${currentStep > 3 ? 'bg-[#FF5A1F]' : 'bg-white/8'}`} />
              </div>
            </div>
          )}

          {currentStep === 5 ? (
            <div className="rounded-2xl p-8 py-20 text-center"
              style={{ background: "rgba(255,255,255,0.03)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.07)", boxShadow: "0 0 60px rgba(255,90,31,0.06)" }}>
              <CheckCircle2 className="size-24 text-[#FF5A1F] mx-auto mb-6 transition-transform duration-700 ease-out scale-100" />
              <div className="font-mono font-bold text-4xl uppercase text-white mb-3">PROFILE COMPLETE</div>
              <div className="font-mono text-base text-white/40 mb-8">Your agent is ready to work.</div>
              <div className="flex items-center justify-center gap-4">
                <button onClick={() => navigate("/dashboard")}
                  className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-wide text-white rounded-xl px-8 h-12 transition-all hover:opacity-90"
                  style={{ background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)", boxShadow: "0 0 24px rgba(255,90,31,0.3)" }}>
                  GO TO DASHBOARD <ArrowRight size={16} />
                </button>
                <button onClick={() => setCurrentStep(1)}
                  className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-wide text-white/60 rounded-xl px-8 h-12 hover:text-white/90 transition-colors"
                  style={{ border: "1px solid rgba(255,255,255,0.12)", background: "rgba(255,255,255,0.04)" }}>
                  EDIT PROFILE
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl p-8"
              style={{ background: "rgba(255,255,255,0.03)", backdropFilter: "blur(10px)", border: "1px solid rgba(255,255,255,0.07)", boxShadow: "0 0 40px rgba(255,90,31,0.04)" }}>
              
              {currentStep === 1 && (
                <div>
                  <div className="font-mono text-[10px] text-[#FF5A1F] uppercase tracking-widest mb-4">
                    // STEP 1 OF 4 — WHO ARE YOU
                  </div>
                  <h2 className="font-mono font-bold text-3xl uppercase text-white mb-2">
                    TELL US WHO YOU ARE
                  </h2>
                  <p className="font-mono text-sm text-white/40 mb-8">
                    Your basic details help ApplyOS represent you on every application.
                  </p>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div className="col-span-1 md:col-span-2">
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">FULL NAME *</label>
                      <input 
                        type="text" 
                        placeholder="e.g. Jyothiraditya Mamidala"
                        className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.fullName ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                        value={profileData.fullName}
                        onChange={e => {
                           setProfileData(p => ({ ...p, fullName: e.target.value }));
                           if (errors.fullName) setErrors(e => { const { fullName, ...rest } = e; return rest; });
                        }}
                      />
                      {errors.fullName && attemptedSteps.includes(currentStep) && (
                        <p className="font-body text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} />
                          This field is required
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">COLLEGE *</label>
                      <input 
                        type="text" 
                        placeholder="CMR Engineering College"
                        className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.college ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                        value={profileData.college}
                        onChange={e => {
                          setProfileData(p => ({ ...p, college: e.target.value }));
                          if (errors.college) setErrors(e => { const { college, ...rest } = e; return rest; });
                        }}
                      />
                      {errors.college && attemptedSteps.includes(currentStep) && (
                        <p className="font-body text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} />
                          This field is required
                        </p>
                      )}
                    </div>
                    
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">DEGREE & BRANCH *</label>
                      <input 
                        type="text" 
                        placeholder="BTech Information Technology"
                        className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.degree ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                        value={profileData.degree}
                        onChange={e => {
                          setProfileData(p => ({ ...p, degree: e.target.value }));
                          if (errors.degree) setErrors(e => { const { degree, ...rest } = e; return rest; });
                        }}
                      />
                      {errors.degree && attemptedSteps.includes(currentStep) && (
                        <p className="font-body text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} />
                          This field is required
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">GRADUATION YEAR *</label>
                      <select 
                        className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink focus:outline-none transition-all duration-200 ${errors.graduationYear ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                        value={profileData.graduationYear}
                        onChange={e => {
                          setProfileData(p => ({ ...p, graduationYear: e.target.value }));
                          if (errors.graduationYear) setErrors(e => { const { graduationYear, ...rest } = e; return rest; });
                        }}
                      >
                        <option value="" disabled>Select Year</option>
                        <option value="2025">2025</option>
                        <option value="2026">2026</option>
                        <option value="2027">2027</option>
                        <option value="2028">2028</option>
                        <option value="2029">2029</option>
                      </select>
                      {errors.graduationYear && attemptedSteps.includes(currentStep) && (
                        <p className="font-body text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} />
                          This field is required
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">CGPA</label>
                      <input 
                        type="text" 
                        placeholder="8.8"
                        className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        value={profileData.cgpa}
                        onChange={e => setProfileData(p => ({ ...p, cgpa: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">PHONE</label>
                      <input
                        type="tel"
                        placeholder="+91 XXXXX XXXXX"
                        className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        value={profileData.phone}
                        onChange={e => setProfileData(p => ({ ...p, phone: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">EMAIL *</label>
                      <input
                        type="email"
                        placeholder="you@example.com"
                        className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        value={profileData.email}
                        onChange={e => setProfileData(p => ({ ...p, email: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">CITY *</label>
                      <input 
                        type="text" 
                        placeholder="Hyderabad"
                        className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.city ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                        value={profileData.city}
                        onChange={e => {
                          setProfileData(p => ({ ...p, city: e.target.value }));
                          if (errors.city) setErrors(e => { const { city, ...rest } = e; return rest; });
                        }}
                      />
                      {errors.city && attemptedSteps.includes(currentStep) && (
                        <p className="font-body text-xs text-red-500 mt-1 flex items-center gap-1">
                          <AlertCircle size={12} />
                          This field is required
                        </p>
                      )}
                    </div>

                    <div className="col-span-1 md:col-span-2">
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">LINKEDIN</label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-inkMuted">
                          <ExternalLink size={16} />
                        </div>
                        <input 
                          type="url" 
                          placeholder="linkedin.com/in/yourname"
                          className="w-full rounded-lg border border-ink/15 bg-bg pl-10 pr-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                          value={profileData.linkedin}
                          onChange={e => setProfileData(p => ({ ...p, linkedin: e.target.value }))}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">GITHUB</label>
                      <input 
                        type="url" 
                        placeholder="github.com/yourusername"
                        className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        value={profileData.github}
                        onChange={e => setProfileData(p => ({ ...p, github: e.target.value }))}
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">PORTFOLIO</label>
                      <input 
                        type="url" 
                        placeholder="yourportfolio.com (optional)"
                        className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        value={profileData.portfolio}
                        onChange={e => setProfileData(p => ({ ...p, portfolio: e.target.value }))}
                      />
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 2 && (
                <div>
                  <div className="font-mono text-[10px] text-[#FF5A1F] uppercase tracking-widest mb-4">
                    // STEP 2 OF 4 — WHAT YOU KNOW
                  </div>
                  <h2 className="font-mono font-bold text-3xl uppercase text-white mb-8">
                    SKILLS & EXPERIENCE
                  </h2>
                  
                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">YOUR SKILLS *</label>
                    <p className="font-body text-xs text-inkMuted mb-2">Type a skill and press Enter or , to add</p>
                    
                    <div className={`min-h-[48px] flex flex-wrap gap-2 mb-3 rounded-lg border bg-bg p-2 transition-all duration-200 ${errors.skills ? 'border-red-400 focus-within:border-red-400 focus-within:ring-red-100' : 'border-transparent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/10'}`}>
                      {profileData.skills.length === 0 && !skillInput && (
                        <span className="text-sm text-inkMuted/40 py-1.5 px-2">No skills added yet...</span>
                      )}
                      {profileData.skills.map(skill => (
                        <div key={skill} className="bg-accent/10 border border-accent/20 text-accent font-mono text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-2">
                          {skill}
                          <X size={12} className="cursor-pointer hover:text-accent/60" onClick={() => removeMultiItem('skills', skill)} />
                        </div>
                      ))}
                    </div>
                    
                    <input 
                      type="text" 
                      placeholder="React, Python, Machine Learning..."
                      className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.skills ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                      value={skillInput}
                      onChange={e => setSkillInput(e.target.value)}
                      onKeyDown={e => {
                        handleMultiAdd(e, 'skills', skillInput, setSkillInput);
                        if (errors.skills) setErrors(errs => { const { skills, ...rest } = errs; return rest; });
                      }}
                    />
                    
                    {errors.skills && attemptedSteps.includes(currentStep) && (
                      <p className="font-body text-xs text-red-500 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} />
                        Add at least 1 skill
                      </p>
                    )}
                    
                    <div className="mt-4">
                      <div className="font-mono text-xs text-inkMuted/60 mb-2">QUICK ADD</div>
                      <div className="flex flex-wrap gap-2">
                        {["React", "Python", "FastAPI", "Node.js", "Machine Learning", "LLMs", "TypeScript", "SQL", "Docker", "GenAI"].map(chip => (
                          <div 
                            key={chip} 
                            onClick={() => {
                              addQuickChip('skills', chip);
                              if (errors.skills) setErrors(errs => { const { skills, ...rest } = errs; return rest; });
                            }}
                            className={`border border-ink/15 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                              profileData.skills.includes(chip) 
                                ? "opacity-30 pointer-events-none" 
                                : "cursor-pointer hover:border-accent hover:text-accent hover:bg-accent/5"
                            }`}
                          >
                            {chip}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-3">EXPERIENCE LEVEL *</label>
                    <div className="grid grid-cols-2 gap-3">
                      {["Fresher", "Intern Experience", "Part-time / Freelance", "Full-time Experience"].map(level => {
                        const isSelected = profileData.experienceLevel === level;
                        return (
                          <div 
                            key={level}
                            onClick={() => {
                              setProfileData(p => ({ ...p, experienceLevel: level }));
                              if (errors.experienceLevel) setErrors(e => { const { experienceLevel, ...rest } = e; return rest; });
                            }}
                            className={`rounded-xl p-4 transition-all cursor-pointer ${
                              isSelected 
                                ? "border border-accent bg-accent/5" 
                                : errors.experienceLevel 
                                  ? "border border-red-400 bg-red-50/50"
                                  : "border border-ink/10 bg-bg hover:border-ink/25"
                            }`}
                          >
                            <div className="font-display font-700 text-sm uppercase tracking-wide text-ink">{level}</div>
                            {level === "Fresher" && <div className="font-mono text-xs text-inkMuted mt-1">0 experience</div>}
                          </div>
                        )
                      })}
                    </div>
                    {errors.experienceLevel && attemptedSteps.includes(currentStep) && (
                      <p className="font-body text-xs text-red-500 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} />
                        Select experience level
                      </p>
                    )}
                  </div>

                  {profileData.experienceLevel && profileData.experienceLevel !== "Fresher" && (
                     <div className="mb-8">
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1.5">DESCRIBE YOUR EXPERIENCE</label>
                       <textarea 
                        className="w-full rounded-lg border border-ink/15 bg-bg p-4 min-h-[90px] resize-none font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                        placeholder="e.g. Python Developer Intern at Codsoft — built automation scripts for 2 months"
                        value={profileData.experienceDesc}
                        onChange={e => setProfileData(p => ({ ...p, experienceDesc: e.target.value }))}
                      />
                     </div>
                  )}

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">CERTIFICATIONS</label>
                    <p className="font-body text-xs text-inkMuted mb-2">Type certification and press Enter</p>
                    
                    <div className="min-h-[48px] flex flex-wrap gap-2 mb-3">
                      {profileData.certifications.map(cert => (
                        <div key={cert} className="bg-accent/10 border border-accent/20 text-accent font-mono text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-2">
                          {cert}
                          <X size={12} className="cursor-pointer hover:text-accent/60" onClick={() => removeMultiItem('certifications', cert)} />
                        </div>
                      ))}
                    </div>
                    
                    <input 
                      type="text" 
                      placeholder="e.g. Google Cloud, AWS..."
                      className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                      value={certInput}
                      onChange={e => setCertInput(e.target.value)}
                      onKeyDown={e => handleMultiAdd(e, 'certifications', certInput, setCertInput)}
                    />
                    
                    <div className="mt-4">
                      <div className="font-mono text-xs text-inkMuted/60 mb-2">QUICK ADD</div>
                      <div className="flex flex-wrap gap-2">
                        {["Google Cloud", "AWS", "Anthropic MCP", "OCI AI Foundations", "Google ML", "McKinsey Forward"].map(chip => (
                          <div 
                            key={chip} 
                            onClick={() => addQuickChip('certifications', chip)}
                            className={`border border-ink/15 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                              profileData.certifications.includes(chip) 
                                ? "opacity-30 pointer-events-none" 
                                : "cursor-pointer hover:border-accent hover:text-accent hover:bg-accent/5"
                            }`}
                          >
                            {chip}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {currentStep === 3 && (
                <div>
                  <div className="font-mono text-[10px] text-[#FF5A1F] uppercase tracking-widest mb-4">
                    // STEP 3 OF 4 — WHAT YOU WANT
                  </div>
                  <h2 className="font-mono font-bold text-3xl uppercase text-white mb-6">
                    JOB PREFERENCES
                  </h2>

                  <div className="rounded-xl bg-accent/8 border border-accent/20 p-4 mb-8 flex items-start gap-3">
                    <Zap className="size-6 text-accent flex-shrink-0 mt-0.5" />
                    <div className="font-body text-sm text-ink">
                      This is what ApplyOS uses to search and apply for you. Be specific — vague preferences lead to wrong applications.
                    </div>
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">TARGET ROLES *</label>
                    <p className="font-body text-xs text-inkMuted mb-2">Type a role and press Enter</p>
                    
                    <div className={`min-h-[48px] flex flex-wrap gap-2 mb-3 rounded-lg border bg-bg p-2 transition-all duration-200 ${errors.targetRoles ? 'border-red-400 focus-within:border-red-400 focus-within:ring-red-100' : 'border-transparent focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/10'}`}>
                      {profileData.targetRoles.length === 0 && !roleInput && (
                        <span className="text-sm text-inkMuted/40 py-1.5 px-2">No roles added yet...</span>
                      )}
                      {profileData.targetRoles.map(role => (
                        <div key={role} className="bg-accent/10 border border-accent/20 text-accent font-mono text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-2">
                          {role}
                          <X size={12} className="cursor-pointer hover:text-accent/60" onClick={() => removeMultiItem('targetRoles', role)} />
                        </div>
                      ))}
                    </div>
                    
                    <input 
                      type="text" 
                      placeholder="e.g. AI Intern..."
                      className={`w-full rounded-lg border bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none transition-all duration-200 ${errors.targetRoles ? 'border-red-400 focus:border-red-400 focus:ring-red-100' : 'border-ink/15 focus:border-accent focus:ring-2 focus:ring-accent/10'}`}
                      value={roleInput}
                      onChange={e => setRoleInput(e.target.value)}
                      onKeyDown={e => {
                        handleMultiAdd(e, 'targetRoles', roleInput, setRoleInput);
                        if (errors.targetRoles) setErrors(errs => { const { targetRoles, ...rest } = errs; return rest; });
                      }}
                    />
                    
                    {errors.targetRoles && attemptedSteps.includes(currentStep) && (
                      <p className="font-body text-xs text-red-500 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} />
                        Add at least 1 target role
                      </p>
                    )}
                    
                    <div className="mt-4">
                      <div className="font-mono text-xs text-inkMuted/60 mb-2">QUICK ADD</div>
                      <div className="flex flex-wrap gap-2">
                        {["AI Intern", "ML Intern", "GenAI Developer", "LLM Engineer", "SWE Intern", "Python Developer", "Full Stack Intern", "Data Science Intern"].map(chip => (
                          <div 
                            key={chip} 
                            onClick={() => {
                              addQuickChip('targetRoles', chip);
                              if (errors.targetRoles) setErrors(errs => { const { targetRoles, ...rest } = errs; return rest; });
                            }}
                            className={`border border-ink/15 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                              profileData.targetRoles.includes(chip) 
                                ? "opacity-30 pointer-events-none" 
                                : "cursor-pointer hover:border-accent hover:text-accent hover:bg-accent/5"
                            }`}
                          >
                            {chip}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-3">JOB TYPE *</label>
                    <div className={`flex flex-wrap gap-2 p-2 rounded-lg border ${errors.jobTypes ? 'border-red-400 bg-red-50/50' : 'border-transparent'}`}>
                      {["Internship", "Full-time", "Part-time", "Remote", "Hybrid", "On-site"].map(type => (
                        <div 
                          key={type}
                          onClick={() => {
                            toggleJobType(type);
                            if (errors.jobTypes) setErrors(e => { const { jobTypes, ...rest } = e; return rest; });
                          }}
                          className={`rounded-full px-4 py-2 font-mono text-xs transition-all cursor-pointer ${
                            profileData.jobTypes.includes(type)
                            ? "text-white"
                            : "text-white/40 hover:text-white/70"
                          }`}
                          style={profileData.jobTypes.includes(type)
                            ? { background: "rgba(255,90,31,0.15)", border: "1px solid rgba(255,90,31,0.4)" }
                            : { background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.1)" }}
                        >
                          {type}
                        </div>
                      ))}
                    </div>
                    {errors.jobTypes && attemptedSteps.includes(currentStep) && (
                      <p className="font-body text-xs text-red-500 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} />
                        Select at least 1 job type
                      </p>
                    )}
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">PREFERRED LOCATIONS</label>
                    <p className="font-body text-xs text-inkMuted mb-2">Type a city and press Enter</p>
                    
                    <div className="min-h-[48px] flex flex-wrap gap-2 mb-3">
                      {profileData.locations.map(loc => (
                        <div key={loc} className="bg-accent/10 border border-accent/20 text-accent font-mono text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-2">
                          {loc}
                          <X size={12} className="cursor-pointer hover:text-accent/60" onClick={() => removeMultiItem('locations', loc)} />
                        </div>
                      ))}
                    </div>
                    
                    <input 
                      type="text" 
                      placeholder="e.g. Hyderabad..."
                      className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                      value={locationInput}
                      onChange={e => setLocationInput(e.target.value)}
                      onKeyDown={e => handleMultiAdd(e, 'locations', locationInput, setLocationInput)}
                    />
                    
                    <div className="mt-4">
                      <div className="font-mono text-xs text-inkMuted/60 mb-2">QUICK ADD</div>
                      <div className="flex flex-wrap gap-2">
                        {["Hyderabad", "Bangalore", "Mumbai", "Delhi", "Remote", "Pan India"].map(chip => (
                          <div 
                            key={chip} 
                            onClick={() => addQuickChip('locations', chip)}
                            className={`border border-ink/15 rounded-full px-3 py-1.5 font-mono text-xs transition-all ${
                              profileData.locations.includes(chip) 
                                ? "opacity-30 pointer-events-none" 
                                : "cursor-pointer hover:border-accent hover:text-accent hover:bg-accent/5"
                            }`}
                          >
                            {chip}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mb-8 grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-2">MINIMUM STIPEND / SALARY</label>
                      <div className="font-display font-900 text-2xl text-accent mb-3">
                        ₹{profileData.minStipend.toLocaleString('en-IN')} / month
                      </div>
                      <input 
                        type="range" 
                        min={0} max={100000} step={1000} 
                        value={profileData.minStipend}
                        onChange={e => setProfileData(p => ({ ...p, minStipend: parseInt(e.target.value) }))}
                        className="w-full h-1.5 rounded-full bg-ink/10 cursor-pointer appearance-none"
                        style={{ accentColor: '#E8520A' }}
                      />
                      <div className="flex justify-between mt-2 font-mono text-xs text-inkMuted">
                        <span>₹0</span>
                        <span>₹50,000</span>
                        <span>₹1,00,000</span>
                      </div>
                    </div>
                    
                    <div>
                      <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-2">DAILY APPLICATION CAP</label>
                      <div className="font-display font-900 text-2xl text-ink mb-3">
                        {profileData.dailyCap} jobs / day
                      </div>
                      <input 
                        type="range" 
                        min={1} max={20} step={1} 
                        value={profileData.dailyCap}
                        onChange={e => setProfileData(p => ({ ...p, dailyCap: parseInt(e.target.value) }))}
                        className="w-full h-1.5 rounded-full bg-ink/10 cursor-pointer appearance-none"
                        style={{ accentColor: '#E8520A' }}
                      />
                      <p className="font-body text-xs text-inkMuted mt-2">We recommend starting with 5 to avoid platform flags</p>
                    </div>

                    <div className="col-span-1 md:col-span-2">
                       <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-2">FIT SCORE THRESHOLD</label>
                       <div className="font-display font-900 text-2xl text-ink mb-3">
                        {profileData.fitThreshold}+ / 100
                       </div>
                       <input 
                        type="range" 
                        min={50} max={95} step={5} 
                        value={profileData.fitThreshold}
                        onChange={e => setProfileData(p => ({ ...p, fitThreshold: parseInt(e.target.value) }))}
                        className="w-full h-1.5 rounded-full bg-ink/10 cursor-pointer appearance-none"
                        style={{ accentColor: '#E8520A' }}
                      />
                      <p className="font-body text-xs text-inkMuted mt-2">Jobs below this score are automatically skipped</p>
                    </div>
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">
                      PLATFORM LOGIN SESSIONS
                    </label>
                    <p className="font-body text-xs text-inkMuted mb-4">
                      Connect your accounts so the agent can log in and apply directly on your behalf.
                      Credentials are stored only on your device.
                    </p>
                    <div className="space-y-3">
                      {PLATFORM_LIST.map(({ key, label }) => {
                        const cred = credentials[key] || { email: '', password: '' }
                        const isConnected = !!(cred.email && cred.password)
                        const showPw = showPasswords[key]
                        return (
                          <div key={key} className={`rounded-xl border p-4 transition-all ${isConnected ? 'border-green-500/30 bg-green-500/5' : 'border-ink/10 bg-bg'}`}>
                            <div className="flex items-center justify-between mb-3">
                              <div className="flex items-center gap-2">
                                {isConnected
                                  ? <CheckCircle size={14} className="text-green-500" />
                                  : <div className="w-3.5 h-3.5 rounded-full border border-ink/30" />
                                }
                                <span className="font-display font-700 text-sm uppercase tracking-wide text-ink">{label}</span>
                              </div>
                              {isConnected && (
                                <span className="font-mono text-[10px] text-green-500 uppercase tracking-widest">Connected</span>
                              )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              <input
                                type="email"
                                placeholder="Email"
                                className="w-full rounded-lg border border-ink/15 bg-surface px-3 h-9 font-body text-xs text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent transition-all"
                                value={cred.email}
                                onChange={e => setCredentials(prev => ({
                                  ...prev,
                                  [key]: { ...cred, email: e.target.value }
                                }))}
                              />
                              <div className="relative">
                                <input
                                  type={showPw ? "text" : "password"}
                                  placeholder="Password"
                                  className="w-full rounded-lg border border-ink/15 bg-surface px-3 pr-9 h-9 font-body text-xs text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent transition-all"
                                  value={cred.password}
                                  onChange={e => setCredentials(prev => ({
                                    ...prev,
                                    [key]: { ...cred, password: e.target.value }
                                  }))}
                                />
                                <button
                                  type="button"
                                  onClick={() => setShowPasswords(prev => ({ ...prev, [key]: !prev[key] }))}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-inkMuted/40 hover:text-inkMuted transition-colors"
                                >
                                  {showPw ? <EyeOff size={12} /> : <Eye size={12} />}
                                </button>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                    <div className="mt-3 flex items-center gap-2 p-2.5 bg-blue-500/5 border border-blue-500/20 rounded-lg">
                      <Shield size={11} className="text-blue-400 shrink-0" />
                      <span className="font-mono text-[10px] text-blue-400/80">
                        Credentials will be encrypted with AES-256-GCM + PBKDF2 (200k iterations). You'll set a PIN when saving.
                      </span>
                    </div>
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">BLACKLISTED COMPANIES (OPTIONAL)</label>
                    <p className="font-body text-xs text-inkMuted mb-2">Companies you never want to apply to</p>
                    
                    <div className="min-h-[48px] flex flex-wrap gap-2 mb-3">
                      {profileData.blacklisted.map(company => (
                        <div key={company} className="bg-accent/10 border border-accent/20 text-accent font-mono text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-2">
                          {company}
                          <X size={12} className="cursor-pointer hover:text-accent/60" onClick={() => removeMultiItem('blacklisted', company)} />
                        </div>
                      ))}
                    </div>
                    
                    <input 
                      type="text" 
                      placeholder="e.g. Infosys, TCS..."
                      className="w-full rounded-lg border border-ink/15 bg-bg px-4 h-11 font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                      value={companyInput}
                      onChange={e => setCompanyInput(e.target.value)}
                      onKeyDown={e => handleMultiAdd(e, 'blacklisted', companyInput, setCompanyInput)}
                    />
                  </div>
                </div>
              )}

              {currentStep === 4 && (
                <div>
                  <div className="font-mono text-[10px] text-[#FF5A1F] uppercase tracking-widest mb-4">
                    // STEP 4 OF 4 — YOUR PROOF OF WORK
                  </div>
                  <h2 className="font-mono font-bold text-3xl uppercase text-white mb-8">
                    RESUME & PROJECTS
                  </h2>

                  <div className="mb-8">
                    {profileData.resumeFile ? (
                      /* New file selected this session */
                      <div className="rounded-2xl p-6 space-y-3" style={{ background: "rgba(52,211,153,0.05)", border: "1px solid rgba(52,211,153,0.2)" }}>
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <CheckCircle2 className="size-10 text-green-600" />
                            <div className="font-mono text-sm text-white/80">{profileData.resumeFile.name}</div>
                          </div>
                          <button className="font-mono text-xs text-white/40 hover:text-white/70 transition-colors px-3 py-1.5 rounded-lg" style={{ border: "1px solid rgba(255,255,255,0.1)" }} onClick={() => {
                            setProfileData(p => ({ ...p, resumeFile: null }));
                            setStoredResumeName(null);
                            localStorage.removeItem("applyos_resume_name");
                            setParseResult(null);
                          }}>
                            Replace
                          </button>
                        </div>
                        {/* Parse Resume button */}
                        <button
                          onClick={handleParseResume}
                          disabled={isParsing}
                          className="w-full flex items-center justify-center gap-2 h-10 rounded-xl border border-accent/40 bg-accent/10 text-accent font-mono text-xs uppercase tracking-wide hover:bg-accent/20 transition-all disabled:opacity-50"
                        >
                          {isParsing
                            ? <><Loader2 size={13} className="animate-spin" /> Parsing with Gemini...</>
                            : <><Sparkles size={13} /> Parse & Auto-fill Profile</>
                          }
                        </button>
                        {parseResult && (
                          <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-mono ${parseResult.startsWith("Error") ? "bg-red-500/10 text-red-400 border border-red-500/20" : "bg-green-500/10 text-green-500 border border-green-500/20"}`}>
                            {parseResult.startsWith("Error") ? <AlertCircle size={11} /> : <CheckCircle size={11} />}
                            {parseResult}
                          </div>
                        )}
                      </div>
                    ) : storedResumeName ? (
                      /* Resume uploaded in a previous session — no need to re-upload */
                      <div className="rounded-2xl p-6 space-y-3" style={{ background: "rgba(255,90,31,0.05)", border: "1px solid rgba(255,90,31,0.2)" }}>
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <CheckCircle2 className="size-10 text-accent" />
                            <div>
                              <div className="font-mono text-sm text-ink">{storedResumeName}</div>
                              <div className="font-body text-xs text-inkMuted mt-0.5">Resume already on file — no need to re-upload</div>
                            </div>
                          </div>
                          <button className="font-mono text-xs text-white/40 hover:text-white/70 transition-colors px-3 py-1.5 rounded-lg" style={{ border: "1px solid rgba(255,255,255,0.1)" }} onClick={() => {
                            setProfileData(p => ({ ...p, resumeFile: null }));
                            setStoredResumeName(null);
                            localStorage.removeItem("applyos_resume_name");
                            setParseResult(null);
                            setTimeout(() => fileInputRef.current?.click(), 50);
                          }}>
                            Replace Resume
                          </button>
                        </div>
                      </div>
                    ) : (
                      /* No resume yet — show upload zone */
                      <div
                        onClick={() => fileInputRef.current?.click()}
                        className={`border-2 border-dashed rounded-2xl p-10 flex flex-col items-center gap-3 cursor-pointer transition-all ${errors.resumeFile ? 'border-red-500/50' : 'hover:border-[#FF5A1F]/40'}`}
                        style={{ background: errors.resumeFile ? "rgba(239,68,68,0.05)" : "rgba(255,255,255,0.02)", borderColor: errors.resumeFile ? "rgba(239,68,68,0.4)" : "rgba(255,255,255,0.1)" }}
                      >
                        <Upload className={`size-16 mb-2 ${errors.resumeFile ? 'text-rose-400' : 'text-white/20'}`} />
                        <div className="font-mono font-bold text-base uppercase text-white/70 text-center">DRAG YOUR RESUME HERE</div>
                        <div className="font-mono text-sm text-white/30 text-center">or click to browse</div>
                        <div className="font-mono text-xs text-white/20 text-center">PDF · DOCX · TXT · Max 6MB</div>
                      </div>
                    )}
                    <input ref={fileInputRef} type="file" accept=".pdf,.docx,.txt" className="hidden" onChange={handleFileChange} />
                    {errors.resumeFile && attemptedSteps.includes(currentStep) && (
                      <p className="font-body text-xs text-red-500 mt-2 flex items-center gap-1">
                        <AlertCircle size={12} />
                        Resume is required
                      </p>
                    )}
                  </div>

                  <div className="mb-8">
                    <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">RESUME SUMMARY</label>
                    <p className="font-body text-xs text-inkMuted mb-3">ApplyOS uses this to write cover letters that sound like you. Be honest and specific.</p>
                    <textarea 
                      className="w-full rounded-lg border border-ink/15 bg-bg p-4 min-h-[120px] resize-none font-body text-sm text-ink placeholder:text-inkMuted/40 focus:outline-none focus:border-accent focus:ring-2 focus:ring-accent/10 transition-all duration-200"
                      placeholder="BTech IT student skilled in React, Python, AI/ML. Built CareerOS using TinyFish API. Targeting AI/GenAI intern roles at product companies."
                      value={profileData.resumeSummary}
                      onChange={e => setProfileData(p => ({ ...p, resumeSummary: e.target.value.substring(0, 600) }))}
                    />
                    <div className={`font-mono text-xs text-right mt-1 ${profileData.resumeSummary.length > 500 ? 'text-accent' : 'text-inkMuted'}`}>
                      {profileData.resumeSummary.length} / 600
                    </div>
                  </div>

                  <div>
                     <label className="block font-mono text-[10px] uppercase tracking-widest text-white/40 mb-1">YOUR PROJECTS</label>
                     <p className="font-body text-xs text-inkMuted mb-3">Add up to 5 projects. Shown in your applications.</p>

                     {profileData.projects.map((project, index) => (
                       <div key={index} className="rounded-xl p-5 relative mb-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.08)" }}>
                         <Trash2 
                           className="absolute top-3 right-3 size-4 text-inkMuted/40 hover:text-red-500 cursor-pointer transition-colors"
                           onClick={() => setProfileData(p => ({ ...p, projects: p.projects.filter((_, i) => i !== index) }))}
                         />
                         
                         <div className="grid grid-cols-1 gap-4 mt-2">
                           <div>
                             <input 
                               type="text" 
                               placeholder="e.g. CareerOS"
                               className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none placeholder:text-white/20 transition-all duration-200" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                               value={project.name}
                               onChange={e => {
                                 const newP = [...profileData.projects];
                                 newP[index].name = e.target.value;
                                 setProfileData(p => ({ ...p, projects: newP }));
                               }}
                             />
                           </div>
                           <div>
                             <input 
                               type="text" 
                               placeholder="React, Python, TinyFish API, Gemini"
                               className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none placeholder:text-white/20 transition-all duration-200" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                               value={project.techStack}
                               onChange={e => {
                                 const newP = [...profileData.projects];
                                 newP[index].techStack = e.target.value;
                                 setProfileData(p => ({ ...p, projects: newP }));
                               }}
                             />
                           </div>
                           <div>
                             <input 
                               type="text" 
                               placeholder="What does it do in one sentence"
                               className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none placeholder:text-white/20 transition-all duration-200" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                               value={project.description}
                               onChange={e => {
                                 const newP = [...profileData.projects];
                                 newP[index].description = e.target.value;
                                 setProfileData(p => ({ ...p, projects: newP }));
                               }}
                             />
                           </div>
                           <div>
                             <input 
                               type="url" 
                               placeholder="github.com/... or live demo"
                               className="w-full rounded-lg px-4 h-11 font-mono text-sm text-white/80 focus:outline-none placeholder:text-white/20 transition-all duration-200" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                               value={project.url}
                               onChange={e => {
                                 const newP = [...profileData.projects];
                                 newP[index].url = e.target.value;
                                 setProfileData(p => ({ ...p, projects: newP }));
                               }}
                             />
                           </div>
                         </div>
                       </div>
                     ))}
                     
                     {profileData.projects.length < 5 && (
                       <button
                         className="w-full mt-2 h-10 font-mono text-xs uppercase tracking-wide text-[#FF5A1F] rounded-xl flex items-center justify-center gap-2 hover:bg-[#FF5A1F]/10 transition-colors"
                         style={{ border: "1px solid rgba(255,90,31,0.25)" }}
                         onClick={() => setProfileData(p => ({ ...p, projects: [...p.projects, { name: '', techStack: '', description: '', url: '' }] }))}
                       >
                         <Plus size={14} /> ADD PROJECT
                       </button>
                     )}
                  </div>
                </div>
              )}

              {/* Navigation Footer */}
              <div className="pt-6 mt-8 flex items-center justify-between" style={{ borderTop: "1px solid rgba(255,255,255,0.07)" }}>
                <div>
                  {currentStep > 1 ? (
                    <button onClick={handleBack}
                      className="flex items-center gap-2 font-mono text-xs uppercase tracking-wide text-white/40 hover:text-white/70 rounded-xl px-5 h-10 transition-colors"
                      style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)" }}>
                      <ArrowLeft size={14} /> BACK
                    </button>
                  ) : (
                    <div />
                  )}
                </div>

                {currentStep < 4 ? (
                  <button onClick={handleNext}
                    className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-wide text-white rounded-xl px-8 h-10 transition-all hover:opacity-90"
                    style={{ background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)", boxShadow: "0 0 20px rgba(255,90,31,0.25)" }}>
                    CONTINUE <ArrowRight size={14} />
                  </button>
                ) : (
                  <button onClick={handleComplete} disabled={isSaving}
                    className="flex items-center gap-2 font-mono text-sm font-bold uppercase tracking-wide text-white rounded-xl px-8 h-10 transition-all hover:opacity-90 disabled:opacity-50"
                    style={{ background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)", boxShadow: "0 0 20px rgba(255,90,31,0.25)" }}>
                    {isSaving ? <><Loader2 size={14} className="animate-spin" />SAVING...</> : <>COMPLETE PROFILE <CheckCircle2 size={14} /></>}
                  </button>
                )}
              </div>

            </div>
          )}

        </div>
      </div>

      {/* Vault PIN Modal */}
      {vaultPinModal && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="rounded-2xl p-6 max-w-sm w-full" style={{ background: "#0e0e10", border: "1px solid rgba(255,255,255,0.1)", boxShadow: "0 0 60px rgba(0,0,0,0.6)" }}>
            <div className="flex items-center gap-2 mb-1">
              <Lock size={16} className="text-[#FF5A1F]" />
              <h3 className="font-mono text-sm font-bold uppercase tracking-wide text-white">Set Vault PIN</h3>
            </div>
            <p className="font-mono text-xs text-white/40 mb-5">
              Your platform credentials will be encrypted with <span className="text-white/70">AES-256-GCM</span>.
              Set a 4–8 digit PIN — only you can unlock them.
            </p>
            <div className="space-y-3 mb-4">
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                placeholder="Enter PIN (4–8 digits)"
                className="w-full rounded-lg px-4 h-11 font-mono text-base text-white/80 text-center tracking-[0.4em] focus:outline-none placeholder:text-white/20 transition-all"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}
                value={vaultPin}
                onChange={e => { setVaultPin(e.target.value.replace(/\D/g, "")); setVaultPinError(""); }}
              />
              <input
                type="password"
                inputMode="numeric"
                maxLength={8}
                placeholder="Confirm PIN"
                className="w-full rounded-lg px-4 h-11 font-mono text-base text-white/80 text-center tracking-[0.4em] focus:outline-none placeholder:text-white/20 transition-all"
                style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.1)" }}
                value={vaultPinConfirm}
                onChange={e => { setVaultPinConfirm(e.target.value.replace(/\D/g, "")); setVaultPinError(""); }}
              />
              {vaultPinError && (
                <p className="font-mono text-xs text-rose-400 flex items-center gap-1">
                  <AlertCircle size={11} /> {vaultPinError}
                </p>
              )}
            </div>
            <div className="flex gap-2">
              <button className="flex-1 h-10 font-mono text-xs uppercase text-white/50 hover:text-white/80 rounded-xl transition-colors"
                style={{ border: "1px solid rgba(255,255,255,0.1)", background: "rgba(255,255,255,0.03)" }}
                onClick={() => setVaultPinModal(false)}>
                Cancel
              </button>
              <button
                className="flex-1 h-10 font-mono text-xs uppercase font-bold text-white rounded-xl flex items-center justify-center gap-1.5 transition-all hover:opacity-90 disabled:opacity-40"
                style={{ background: "linear-gradient(135deg, #FF5A1F, #ff8a5c)", boxShadow: "0 0 16px rgba(255,90,31,0.25)" }}
                onClick={handlePinConfirm}
                disabled={vaultPin.length < 4}
              >
                <Lock size={12} /> Encrypt & Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
