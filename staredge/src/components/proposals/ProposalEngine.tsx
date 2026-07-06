"use client";

/*
 * Ported solar Proposal Engine (builder wizard + 9-page A4 preview + PDF export).
 * The PDF pages are captured by html2canvas, so they intentionally use plain
 * <img> (next/image's optimisation/lazy-loading breaks the capture) and loose
 * `any`-typed presentational props carried over from the reference component.
 */
/* eslint-disable @typescript-eslint/no-explicit-any, @next/next/no-img-element, react-hooks/static-components, react/no-unescaped-entities */

import { useState, useRef } from 'react';
import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';
import {
  Sun, LayoutGrid, BarChart, Settings,
  MapPin, FileText, Zap, ShieldCheck, Download, Upload,
  ChevronRight, CheckCircle, AlertCircle,
  Wrench, X, Leaf, TrendingUp, Home, Shield,
  Phone, Mail, Globe, Building,
  Clock, DollarSign, Award, Activity,
  Crown, Layers, Package, Printer, Save
} from 'lucide-react';
import { BRAND_DB, getBrandLogo } from '@/lib/brandDatabase';
import {
  createProposal, updateProposal,
  type Proposal, type ProposalDetail, type ProposalFormData,
  type ProposalInput,
} from '@/lib/proposalsApi';

// Cover backgrounds served from /public (chosen by project scale).
const COVER_IMAGES: Record<string, string> = {
  Residential: '/proposal/residential.png',
  Commercial: '/proposal/commercial.png',
  Industrial: '/proposal/industrial.png',
};

// ==========================================
// MAIN COMPONENT (default export)
// ==========================================
type EngineProps = {
  existing?: ProposalDetail | null;
  prefill?: Partial<ProposalFormData>;
  companyDefaults?: Partial<ProposalFormData>;
  projectId?: string | null;
  onClose: () => void;
  onSaved: (saved: Proposal) => void;
};

const DEFAULT_FORM: ProposalFormData = {
  // Step 1: Company
  companyName: 'SolarTech EPC',
  companyAddress: 'Plot No. 2, Utsav Villa, Ponsar, Maroli, Navsari, Gujarat, 396436',
  companyPhone: '+91 93280 53120',
  companyEmail: 'sales@staredgenergy.com',
  companyWebsite: 'www.solartech.com',
  logo: null,
  logoSize: 100,
  layoutImage: null,

  // Step 2: Client
  clientName: 'Rahul Sharma',
  clientLocation: 'Vasant Vihar, New Delhi',
  proposalNo: '',
  proposalDate: '',
  monthlyBill: 5000,
  projectScale: 'Residential',

  // Step 3: System Components
  systemSize: 10,
  systemType: 'On-Grid',
  roofType: 'Flat RCC',
  shadowConditions: 'Minimal (No major obstructions)',
  panelBrand: 'Waaree',
  inverterBrand: 'Growatt',
  cableBrand: 'Polycab',
  bosBrand: 'L&T',
  structureType: 'Tata Structura',
  panelCount: 19,

  // Step 4: Financials
  costPerKw: 52000,
  gstPercent: 8.9,
  subsidy: 78000,
  discount: 52000,
  tariff: 8.5,
};

export default function ProposalEngine({ existing = null, prefill, companyDefaults, projectId = null, onClose, onSaved }: EngineProps) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const [view, setView] = useState<'builder' | 'preview'>('builder');
  const [formStep, setFormStep] = useState(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  // Tracks the persisted id so re-saving a freshly-created proposal updates it
  // (rather than creating a duplicate on every click).
  const [savedId, setSavedId] = useState<string | null>(existing?._id || null);

  const [formData, setFormData] = useState<ProposalFormData>(() => ({
    ...DEFAULT_FORM,
    proposalNo: `SE-${Date.now().toString().slice(-6)}`,
    proposalDate: new Date().toISOString().split('T')[0],
    ...companyDefaults,
    ...prefill,
    ...(existing?.fullConfig?.formData || {}),
  }));

  const handleInputChange = (e: any) => {
    const { name, value } = e.target;

    setFormData(prev => {
      const next = { ...prev, [name]: value };

      // Auto-adjust logic on System Type (Project Scale) change
      if (name === 'projectScale') {
        if (value === 'Residential') {
          next.systemSize = 5;
          next.costPerKw = 55000;
          next.inverterBrand = 'Growatt';
          next.panelBrand = 'Waaree';
          next.structureType = 'Tata Structura';
        } else if (value === 'Commercial') {
          next.systemSize = 50;
          next.costPerKw = 45000;
          next.inverterBrand = 'Schneider Electric';
          next.panelBrand = 'Tata Power Solar';
          next.bosBrand = 'L&T';
          next.structureType = 'JSW Steel';
        } else if (value === 'Industrial') {
          next.systemSize = 500;
          next.costPerKw = 38000;
          next.inverterBrand = 'Sungrow';
          next.panelBrand = 'Adani Solar';
          next.bosBrand = 'ABB';
          next.structureType = 'Apollo Tubes';
        }
      }

      return next;
    });
  };

  const handleLogoUpload = (e: any) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, logo: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  const handleLayoutUpload = (e: any) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => setFormData(prev => ({ ...prev, layoutImage: reader.result as string }));
      reader.readAsDataURL(file);
    }
  };

  // PDF download
  const handleDownloadPDF = async () => {
    if (!pdfRef.current) {
      console.error("PDF Ref not found");
      return;
    }

    setIsGenerating(true);

    try {
      await new Promise(resolve => setTimeout(resolve, 500));

      const container = pdfRef.current;
      // Get all A4 page wrappers (direct children of the pdf container)
      const pages = container.querySelectorAll(':scope > div');

      if (!pages.length) {
        throw new Error("No pages found");
      }

      const pdf = new jsPDF('p', 'mm', 'a4');
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();

      for (let i = 0; i < pages.length; i++) {
        const page = pages[i] as HTMLElement;

        // Scroll this page into view and wait for render
        page.scrollIntoView({ block: 'start' });
        await new Promise(r => setTimeout(r, 200));

        const canvas = await html2canvas(page, {
          scale: 2,
          useCORS: true,
          allowTaint: false,
          logging: false,
          backgroundColor: '#ffffff',
          width: page.offsetWidth,
          height: page.offsetHeight,
        });

        const imgData = canvas.toDataURL('image/jpeg', 0.95);

        if (i > 0) pdf.addPage();
        pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight, undefined, 'FAST');
      }

      pdf.save(`Solar_Proposal_${formData.clientName.replace(/\s+/g, '_') || 'Draft'}.pdf`);
    } catch (error) {
      console.error("Critical PDF Failure:", error);
      alert("Browser-based download encountered an error. Please use 'Print Mode' to save your proposal.");
    } finally {
      setIsGenerating(false);
    }
  };

  // ==========================================
  // Hardened Calculations Engine
  // ==========================================
  const calc = () => {
    const size = parseFloat(formData.systemSize as any) || 0;
    const cpkw = parseFloat(formData.costPerKw as any) || 0;
    const gstPct = parseFloat(formData.gstPercent as any) || 0;
    const sub = parseFloat(formData.subsidy as any) || 0;
    const disc = parseFloat(formData.discount as any) || 0;
    const trf = parseFloat(formData.tariff as any) || 0;
    const bill = parseFloat(formData.monthlyBill as any) || 0;

    const baseCost = size * cpkw;
    const gstAmount = baseCost * (gstPct / 100);
    const totalProjectCost = baseCost + gstAmount;
    const finalCost = Math.max(0, totalProjectCost - sub - disc);

    // Technicals (kW * 120 per month)
    const baseMonthlyGen = size * 120;
    // Seasonal Adjustment (Jan - Dec)
    const seasonalFactors = [0.90, 0.95, 1.05, 1.10, 1.15, 1.10, 0.90, 0.85, 1.00, 1.05, 0.95, 0.90];
    const monthlyGenerationData = seasonalFactors.map(factor => baseMonthlyGen * factor);
    const annualGen = monthlyGenerationData.reduce((acc, val) => acc + val, 0);

    // Advanced Savings with 3% Annual Tariff Escalation
    const escalationRate = 0.03;
    let currentAnnualSavings = annualGen * trf;
    const baseAnnualSavings = currentAnnualSavings;
    let cumulativeSavings = 0;
    const savingsTimeline = [{ year: 0, cumulative: 0 }];

    for (let i = 1; i <= 25; i++) {
        cumulativeSavings += currentAnnualSavings;
        savingsTimeline.push({ year: i, cumulative: cumulativeSavings });
        currentAnnualSavings *= (1 + escalationRate);
    }

    const lifetimeSavings = cumulativeSavings;
    const totalProfit = Math.max(0, lifetimeSavings - finalCost);
    const monthlySavings = baseAnnualSavings / 12;
    const billOffsetPct = bill > 0 ? Math.min(100, (monthlySavings / bill) * 100) : 100;

    // Exact fractional payback calculation
    let exactPayback = 0;
    for (let i = 1; i <= 25; i++) {
        if (savingsTimeline[i].cumulative >= finalCost) {
            const prevCum = savingsTimeline[i-1].cumulative;
            const currentYearSavings = savingsTimeline[i].cumulative - prevCum;
            const fraction = (finalCost - prevCum) / currentYearSavings;
            exactPayback = (i - 1) + fraction;
            break;
        }
    }
    if(exactPayback === 0 && finalCost > 0) exactPayback = 25;

    return {
      baseCost, gstAmount, totalProjectCost, finalCost,
      monthlyGen: baseMonthlyGen, annualGen, monthlyGenerationData,
      annualSavings: baseAnnualSavings, monthlySavings, payback: exactPayback,
      lifetimeSavings, totalProfit, billOffsetPct,
      savingsTimeline,
      subsidy: sub, discount: disc
    };
  };

  const metrics = calc();

  // Persist the proposal (create or update) with the full engine payload.
  const handleSave = async () => {
    setIsSaving(true);
    try {
      const payload: ProposalInput = {
        projectId: existing?.projectId ?? projectId ?? null,
        proposalNo: formData.proposalNo,
        clientName: formData.clientName,
        clientLocation: formData.clientLocation,
        systemCapacityKw: Number(formData.systemSize) || 0,
        systemType: formData.systemType,
        projectScale: formData.projectScale,
        panelBrand: formData.panelBrand,
        inverterBrand: formData.inverterBrand,
        quotedAmount: Math.round(metrics.finalCost),
        status: existing?.status || 'Draft',
        fullConfig: { formData, metrics },
      };
      const saved = savedId
        ? await updateProposal(savedId, payload)
        : await createProposal(payload);
      setSavedId(saved._id);
      setSaveSuccess(true);
      onSaved(saved);
      setTimeout(() => setSaveSuccess(false), 4000);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to save proposal');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="font-sans text-black bg-slate-50 min-h-screen selection:bg-[#2BA774] selection:text-white relative">
      {view === 'builder' && (
        <ProposalBuilder
          onClose={onClose}
          formData={formData}
          handleInputChange={handleInputChange}
          handleLogoUpload={handleLogoUpload}
          handleLayoutUpload={handleLayoutUpload}
          formStep={formStep}
          setFormStep={setFormStep}
          handleGenerate={() => setView('preview')}
        />
      )}
      {view === 'preview' && (
        <ProposalPreview
          setView={setView}
          onBack={() => setView('builder')}
          formData={formData}
          metrics={metrics}
          pdfRef={pdfRef}
          handleDownload={handleDownloadPDF}
          handleSave={handleSave}
          isGenerating={isGenerating}
          isSaving={isSaving}
          saveSuccess={saveSuccess}
          handleInputChange={handleInputChange}
        />
      )}
    </div>
  );
}

// ==========================================
// 2. PROPOSAL BUILDER (4-STEP WIZARD)
// ==========================================
function ProposalBuilder({ onClose, formData, handleInputChange, handleLogoUpload, handleLayoutUpload, formStep, setFormStep, handleGenerate }: any) {
  const steps = [
    { id: 1, title: 'Company & Logo' },
    { id: 2, title: 'Client Info' },
    { id: 3, title: 'System Specs' },
    { id: 4, title: 'Costing' },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-black flex flex-col relative overflow-hidden">
      <div className="absolute top-[-20%] right-[-10%] w-[50%] h-[50%] bg-[#2BA774]/10 rounded-full blur-[150px] pointer-events-none"></div>
      
      <header className="h-20 border-b border-slate-200 flex items-center px-8 backdrop-blur-md bg-white/80 z-20 sticky top-0 justify-between">
        <button onClick={() => onClose()} className="flex items-center text-slate-600 hover:text-black transition-colors">
          <ChevronRight size={20} className="rotate-180 mr-2" /> Back
        </button>
        <div className="flex items-center space-x-2">
          <Sun className="text-[#2BA774]" size={24} />
          <span className="font-bold text-xl tracking-tight">Staredge Engine</span>
        </div>
        <div className="flex items-center space-x-2 text-sm font-medium">
          <span className="text-slate-500">Solar Proposal Builder</span>
        </div>
      </header>

      <main className="flex-1 flex flex-col lg:flex-row max-w-7xl mx-auto w-full z-10 p-6 lg:p-12 gap-12">
        {/* Left: Stepper */}
        <div className="lg:w-1/3">
          <h2 className="text-3xl font-bold mb-8">Build your proposal</h2>
          <div className="space-y-6">
            {steps.map((step) => (
              <div key={step.id} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold border-2 transition-colors ${
                  formStep === step.id ? 'bg-[#2BA774] border-[#2BA774] text-white shadow-[0_0_15px_rgba(34,197,94,0.3)]' :
                  formStep > step.id ? 'bg-emerald-50 border-emerald-200 text-emerald-600' : 'bg-white border-slate-200 text-slate-400'
                }`}>
                  {formStep > step.id ? <CheckCircle size={20} className="text-[#2BA774]" /> : step.id}
                </div>
                <div className={`ml-4 text-lg font-medium ${formStep === step.id ? 'text-black' : 'text-slate-500'}`}>
                  {step.title}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 bg-white border border-slate-200 rounded-2xl shadow-sm hidden lg:block">
             <h4 className="text-emerald-600 font-bold mb-2 flex items-center"><Crown size={16} className="mr-2" /> Pro Tip</h4>
             <p className="text-sm text-slate-600 leading-relaxed">Ensure your company logo is high resolution. You can adjust the logo scale in Step 1 to make it look perfect on the PDF cover page.</p>
          </div>
        </div>

        {/* Right: Form Area */}
        <div className="lg:w-2/3 bg-white border border-slate-200 rounded-3xl p-8 shadow-xl relative">
          
          {/* STEP 1: COMPANY & LOGO */}
          {formStep === 1 && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold mb-6 text-black border-b border-slate-100 pb-4">1. Company & Branding</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                <div className="col-span-1 md:col-span-2 bg-slate-50 border border-slate-200 rounded-2xl p-6">
                  <label className="block text-sm font-medium text-black mb-4">Company Logo Upload</label>
                  <div className="flex flex-col sm:flex-row items-center gap-6">
                    <label className="flex flex-col items-center justify-center w-40 h-40 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:bg-slate-100 transition-colors shrink-0 overflow-hidden relative">
                      {formData.logo ? (
                        <div className="w-full h-full flex items-center justify-center p-2">
                          <img 
                            src={formData.logo} 
                            alt="Preview" 
                            style={{ height: `${(formData.logoSize / 200) * 100}%`, width: '100%', objectFit: 'contain' }} 
                          />
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center pt-5 pb-6">
                          <Upload size={24} className="text-[#2BA774] mb-2" />
                          <p className="text-xs text-slate-500">Click to upload</p>
                        </div>
                      )}
                      <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                    </label>
                    <div className="flex-1 w-full">
                      <label className="block text-sm text-slate-600 mb-2">Logo Scale / Size on Cover Page</label>
                      <input 
                        type="range" min="50" max="200" 
                        name="logoSize" value={formData.logoSize} onChange={handleInputChange} 
                        className="w-full accent-[#2BA774] cursor-pointer"
                      />
                      <p className="text-xs text-slate-500 mt-2 text-right">{formData.logoSize}% Scale</p>
                    </div>
                  </div>
                </div>
                
                <InputField label="Company Name" name="companyName" value={formData.companyName} onChange={handleInputChange} />
                <InputField label="Phone Number" name="companyPhone" value={formData.companyPhone} onChange={handleInputChange} />
                <div className="md:col-span-2">
                  <InputField label="Full Address" name="companyAddress" value={formData.companyAddress} onChange={handleInputChange} />
                </div>
                <InputField label="Email Address" name="companyEmail" value={formData.companyEmail} onChange={handleInputChange} />
                <InputField label="Website" name="companyWebsite" value={formData.companyWebsite} onChange={handleInputChange} />
              </div>
            </div>
          )}

          {/* STEP 2: CLIENT */}
          {formStep === 2 && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold mb-6 text-black border-b border-slate-100 pb-4">2. Client Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <InputField label="Client / Project Name" name="clientName" value={formData.clientName} onChange={handleInputChange} />
                <InputField label="Installation Address" name="clientLocation" value={formData.clientLocation} onChange={handleInputChange} />
                
                <div className="relative">
                  <InputField label="Current Monthly Bill" name="monthlyBill" type="number" value={formData.monthlyBill} onChange={handleInputChange} />
                  <span className="absolute left-4 top-[38px] text-slate-500 font-medium">₹</span>
                </div>
                
                <InputField label="Proposal Date" name="proposalDate" type="date" value={formData.proposalDate} onChange={handleInputChange} />
                
                <div>
                  <label className="block text-sm font-semibold text-black mb-2">System Type <span className="text-red-500">*</span></label>
                  <select name="projectScale" value={formData.projectScale} onChange={handleInputChange} required className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium appearance-none">
                    <option value="Residential">🏠 Residential</option>
                    <option value="Commercial">🏢 Commercial</option>
                    <option value="Industrial">🏭 Industrial</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* STEP 3: SYSTEM */}
          {formStep === 3 && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold mb-6 text-black border-b border-slate-100 pb-4">3. System Specifications</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="relative">
                  <InputField label="System Size" name="systemSize" type="number" value={formData.systemSize} onChange={handleInputChange} />
                  <span className="absolute right-4 top-[38px] text-slate-500 font-medium">kW</span>
                </div>
                
                <InputField label="Number of Panels" name="panelCount" type="number" value={formData.panelCount} onChange={handleInputChange} />

                <div>
                  <label className="block text-sm font-semibold text-black mb-2">Grid Connectivity</label>
                  <select name="systemType" value={formData.systemType} onChange={handleInputChange} className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium appearance-none">
                    <option>On-Grid</option>
                    <option>Off-Grid</option>
                    <option>Hybrid</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-semibold text-black mb-2">Shadow Conditions</label>
                  <select name="shadowConditions" value={formData.shadowConditions} onChange={handleInputChange} className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium appearance-none">
                    <option>Minimal (No major obstructions)</option>
                    <option>Moderate (Nearby trees/buildings)</option>
                    <option>Heavy (Complex shading)</option>
                  </select>
                </div>
                
                <BrandSelector label="Solar Panel Brand" name="panelBrand" options={BRAND_DB.panels} value={formData.panelBrand} onChange={handleInputChange} />
                <BrandSelector label="Inverter Brand" name="inverterBrand" options={BRAND_DB.inverters} value={formData.inverterBrand} onChange={handleInputChange} />
                <BrandSelector label="Solar Cable Brand" name="cableBrand" options={BRAND_DB.cables} value={formData.cableBrand} onChange={handleInputChange} />
                <div className="flex flex-col gap-3">
                  <BrandSelector label="ACDB / DCDB Brand" name="bosBrand" options={BRAND_DB.bos} value={formData.bosBrand} onChange={handleInputChange} />
                  <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 shadow-inner">
                    <h5 className="text-[10px] uppercase tracking-widest text-emerald-700 font-bold mb-1.5 flex items-center"><Award size={12} className="mr-1" /> Industry Insight</h5>
                    <div className="grid grid-cols-1 gap-1 text-[11px] text-slate-600">
                      <div className="flex justify-between border-b border-emerald-100 pb-1"><span className="text-slate-500">Residential</span> <span className="font-medium text-black">Havells / Custom</span></div>
                      <div className="flex justify-between border-b border-emerald-100 pb-1"><span className="text-slate-500">Commercial</span> <span className="font-medium text-black">L&T / Schneider</span></div>
                      <div className="flex justify-between"><span className="text-slate-500">Industrial</span> <span className="font-medium text-black">ABB / Siemens</span></div>
                    </div>
                  </div>
                </div>
                <BrandSelector label="Mounting Structure" name="structureType" options={BRAND_DB.structures} value={formData.structureType} onChange={handleInputChange} />
                
                <div>
                  <label className="block text-sm font-semibold text-black mb-2">Roof Type</label>
                  <select name="roofType" value={formData.roofType} onChange={handleInputChange} className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium appearance-none">
                    <option>Flat RCC</option>
                    <option>Sloped Tin Shed</option>
                    <option>Tiled Roof</option>
                    <option>Ground Mount</option>
                  </select>
                </div>
                
                <div>
                  <label className="block text-sm font-medium text-black mb-2">Engineering Layout (Optional)</label>
                  <label className="w-full bg-slate-50 border border-slate-200 border-dashed rounded-xl px-4 py-3 text-slate-500 hover:text-[#2BA774] hover:border-[#2BA774] transition-all cursor-pointer flex items-center justify-center">
                    <Upload size={18} className="mr-2" />
                    {formData.layoutImage ? 'Change 3D Layout Image' : 'Upload 3D Layout Image'}
                    <input type="file" accept="image/*" onChange={handleLayoutUpload} className="hidden" />
                  </label>
                  {formData.layoutImage && (
                    <div className="mt-3 relative w-full h-32 rounded-lg overflow-hidden border border-slate-200 shadow-sm">
                      <img src={formData.layoutImage} alt="Layout Preview" className="w-full h-full object-cover" />
                      <button onClick={(e) => { e.preventDefault(); handleInputChange({ target: { name: 'layoutImage', value: null }}); }} className="absolute top-2 right-2 bg-white/80 hover:bg-red-500 rounded-full p-1 text-black hover:text-white transition-colors">
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: FINANCIALS */}
          {formStep === 4 && (
            <div className="space-y-6">
              <h3 className="text-2xl font-bold mb-6 text-black border-b border-slate-100 pb-4">4. Financial & Costing Inputs</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <PrefixInputField label="Base Cost per kW" name="costPerKw" type="number" value={formData.costPerKw} onChange={handleInputChange} prefix="₹" />
                <SuffixInputField label="Applicable GST" name="gstPercent" type="number" value={formData.gstPercent} onChange={handleInputChange} suffix="%" />
                <PrefixInputField label="Subsidy Amount" name="subsidy" type="number" value={formData.subsidy} onChange={handleInputChange} prefix="- ₹" />
                <PrefixInputField label="Additional Discount" name="discount" type="number" value={formData.discount} onChange={handleInputChange} prefix="- ₹" />
                <div className="md:col-span-2">
                  <PrefixInputField label="Current Grid Tariff (per unit)" name="tariff" type="number" value={formData.tariff} onChange={handleInputChange} prefix="₹" />
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="mt-10 flex justify-between pt-6 border-t border-slate-200">
            <button 
              onClick={() => formStep > 1 ? setFormStep(formStep - 1) : onClose()}
              className="px-6 py-3 rounded-xl border border-slate-300 hover:bg-slate-100 transition-colors font-medium text-black"
            >
              {formStep === 1 ? 'Cancel' : 'Previous Step'}
            </button>
            
            {formStep < 4 ? (
              <button 
                onClick={() => setFormStep(formStep + 1)} 
                className="px-8 py-3 rounded-xl bg-[#2BA774] text-white hover:bg-emerald-600 transition-colors font-bold flex items-center shadow-lg shadow-[#2BA774]/20"
              >
                Next Step <ChevronRight size={18} className="ml-2" />
              </button>
            ) : (
              <button 
                onClick={handleGenerate} 
                className="px-8 py-3 rounded-xl bg-[#2BA774] text-black hover:bg-green-500 transition-all font-bold flex items-center shadow-[0_0_20px_rgba(34,197,94,0.4)]"
              >
                Generate 9-Page Proposal <FileText size={18} className="ml-2" />
              </button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

function InputField({ label, name, type = "text", value, onChange, className = "" }: any) {
  return (
    <div>
      <label className="block text-sm font-semibold text-black mb-2">{label}</label>
      <input 
        type={type} 
        name={name} 
        value={value} 
        onChange={onChange} 
        className={`w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium placeholder:text-slate-400 placeholder:font-normal ${className}`}
        placeholder={`Enter ${label.toLowerCase()}`}
      />
    </div>
  );
}

function PrefixInputField({ label, name, type = "text", value, onChange, prefix }: any) {
  return (
    <div>
      <label className="block text-sm font-semibold text-black mb-2">{label}</label>
      <div className="flex items-center bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden focus-within:border-[#2BA774] focus-within:ring-4 focus-within:ring-[#2BA774]/10 hover:border-slate-300 transition-all">
        <span className="px-3 text-slate-500 font-semibold text-sm border-r border-slate-200 bg-slate-50 py-3 shrink-0 select-none">{prefix}</span>
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          className="flex-1 px-4 py-3 text-black font-medium bg-transparent focus:outline-none placeholder:text-slate-400 placeholder:font-normal min-w-0"
          placeholder="0"
        />
      </div>
    </div>
  );
}

function SuffixInputField({ label, name, type = "text", value, onChange, suffix }: any) {
  return (
    <div>
      <label className="block text-sm font-semibold text-black mb-2">{label}</label>
      <div className="flex items-center bg-white border border-slate-200 shadow-sm rounded-xl overflow-hidden focus-within:border-[#2BA774] focus-within:ring-4 focus-within:ring-[#2BA774]/10 hover:border-slate-300 transition-all">
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          className="flex-1 px-4 py-3 text-black font-medium bg-transparent focus:outline-none placeholder:text-slate-400 placeholder:font-normal min-w-0"
          placeholder="0"
        />
        <span className="px-3 text-slate-500 font-semibold text-sm border-l border-slate-200 bg-slate-50 py-3 shrink-0 select-none">{suffix}</span>
      </div>
    </div>
  );
}

function BrandSelector({ label, name, options, value, onChange }: any) {
  const isCustom = !options.some((opt: any) => opt.name === value) && value !== '';
  const selectedBrand = options.find((opt: any) => opt.name === value);
  
  // Group options by tier for organized dropdown
  const tiers = [...new Set(options.map((o: any) => o.tier))] as string[];
  
  return (
    <div>
      <label className="block text-sm font-semibold text-black mb-2">{label}</label>
      <div className="space-y-3">
        {/* Selected brand preview with logo */}
        {selectedBrand && (
          <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 shadow-sm">
            <img 
              src={selectedBrand.logo || getBrandLogo(selectedBrand.name)} 
              alt={selectedBrand.name} 
              className="w-8 h-8 rounded-full object-contain bg-white border border-slate-200"
            />
            <span className="text-black font-bold text-sm flex-1">{selectedBrand.name}</span>
            <span className={`text-[9px] font-bold px-2.5 py-1 rounded-full uppercase tracking-widest ${
              selectedBrand.tier === 'Tier 1' ? 'bg-emerald-100 text-emerald-700' :
              selectedBrand.tier === 'Emerging' ? 'bg-blue-100 text-blue-700' :
              selectedBrand.tier === 'Budget' ? 'bg-amber-100 text-amber-700' :
              'bg-slate-200 text-slate-600'
            }`}>{selectedBrand.tier}</span>
          </div>
        )}
        
        <select 
          name={name} 
          value={isCustom ? "Other" : value} 
          onChange={onChange} 
          className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-black focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all font-medium appearance-none"
        >
          {tiers.map((tier: string) => (
            <optgroup key={tier} label={`── ${tier} ──`}>
              {options.filter((opt: any) => opt.tier === tier).map((opt: any, i: number) => (
                <option key={`${tier}-${i}`} value={opt.name}>⬤ {opt.name} ({opt.country})</option>
              ))}
            </optgroup>
          ))}
          <optgroup label="── Custom ──">
            <option value="Other">✏️ Other (Custom Brand)</option>
          </optgroup>
        </select>
        
        {isCustom && (
          <input 
            type="text" 
            name={name} 
            value={value === 'Other' ? '' : value} 
            onChange={onChange} 
            placeholder="Type custom brand name..."
            className="w-full bg-white border border-slate-200 shadow-sm rounded-xl px-4 py-3 text-[#2BA774] font-bold focus:outline-none focus:border-[#2BA774] focus:ring-4 focus:ring-[#2BA774]/10 hover:border-slate-300 transition-all text-sm placeholder:font-normal placeholder:text-slate-400"
          />
        )}
      </div>
    </div>
  );
}

// ==========================================
// 3. PDF PREVIEW ENGINE (9 PAGES) â€” exported for CompareQuotes modal
// ==========================================
export function ProposalPreview({ onBack, formData, metrics, pdfRef, handleDownload, handleSave, isGenerating, isSaving, saveSuccess, handleInputChange }: any) {

  // A4 Print Wrapper
  const PageWrapper = ({ children, pageNum, hideFooter = false }: any) => (
    <div className="w-[210mm] h-[297mm] bg-white text-black mx-auto mb-8 relative flex flex-col shrink-0 box-border shadow-2xl overflow-hidden print:shadow-none print:mb-0 print:w-[210mm] print:h-[297mm] print:break-after-page font-sans">

      <div className="relative z-10 h-full flex flex-col">
        {children}
      </div>

      {/* Corporate Footer */}
      {!hideFooter && (
        <div className="absolute bottom-0 left-0 w-full h-12 flex items-center justify-between px-12 border-t border-slate-100 bg-white z-50">
          <div className="text-xs text-slate-400 font-bold tracking-wider">{formData.companyName}</div>
          <span className="w-6 h-6 rounded-full bg-green-50 flex items-center justify-center text-green-600 font-bold text-xs">{pageNum}</span>
        </div>
      )}
    </div>
  );

  return (
    <div className={`bg-slate-100 flex flex-col relative print:bg-white print:overflow-visible print:block print:h-auto print:min-h-0 ${isGenerating ? 'h-auto overflow-visible pb-32' : 'min-h-screen overflow-auto'}`}>
      
      {/* Floating Toolbar */}
      <div className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-white/90 backdrop-blur-2xl border border-slate-200 rounded-full px-6 py-3 flex items-center space-x-6 z-50 shadow-2xl print:hidden">
        <button onClick={onBack} className="text-black hover:text-[#2BA774] flex items-center font-bold text-sm transition-colors">
          <ChevronRight size={18} className="rotate-180 mr-1.5" /> Back
        </button>

        {handleInputChange && (
          <div className="flex items-center space-x-3 bg-slate-50 px-4 py-1.5 rounded-full border border-slate-200">
            <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Logo Size</span>
            <input 
              type="range" min="50" max="250" 
              name="logoSize" value={formData.logoSize} onChange={handleInputChange} 
              className="w-24 accent-[#2BA774] cursor-pointer"
            />
            <span className="text-[10px] font-bold text-[#2BA774] min-w-[30px]">{formData.logoSize}px</span>
          </div>
        )}

        <div className="h-6 w-px bg-slate-200"></div>
        <button 
          onClick={async () => {
            // Open a clean window with just the proposal content — no React DOM constraints
            const printContent = document.getElementById('pdf-content-to-capture');
            if (!printContent) return;
            
            const printWindow = window.open('', '_blank', 'width=900,height=700');
            if (!printWindow) { alert('Please allow popups for this site.'); return; }
            
            // Collect all stylesheets from the current page
            const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style'))
              .map(s => s.outerHTML).join('\n');
            
            printWindow.document.write(`
              <!DOCTYPE html>
              <html>
              <head>
                <title>Solar Proposal - ${formData.clientName}</title>
                ${styles}
                <style>
                  body { margin: 0; padding: 0; background: white; }
                  @page { size: A4 portrait; margin: 0; }
                  @media print {
                    body { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
                  }
                </style>
              </head>
              <body>${printContent.innerHTML}</body>
              </html>
            `);
            printWindow.document.close();
            
            // Wait for images to load, then print
            printWindow.onload = () => {
              setTimeout(() => {
                printWindow.focus();
                printWindow.print();
                printWindow.close();
              }, 1000);
            };
          }} 
          className="text-black hover:text-[#2BA774] flex items-center font-bold text-sm transition-colors"
        >
          <Printer size={18} className="mr-1.5" /> Print Mode
        </button>
        <div className="h-6 w-px bg-slate-200"></div>
        {handleDownload && (
          <button 
            onClick={handleDownload} 
            disabled={isGenerating}
            className="bg-[#2BA774] hover:bg-emerald-600 text-white px-6 py-2 rounded-full font-black text-sm transition-all shadow-[0_0_20px_rgba(43,167,116,0.3)] hover:shadow-[0_0_20px_rgba(43,167,116,0.5)] flex items-center disabled:opacity-50"
          >
            <Download size={18} className="mr-2" /> {isGenerating ? 'Generating...' : 'Download PDF'}
          </button>
        )}
        {handleSave && (
          <>
            <div className="h-6 w-px bg-slate-200"></div>
            <button
              onClick={handleSave}
              disabled={isSaving || saveSuccess}
              className={`px-6 py-2 rounded-full font-black text-sm flex items-center transition-all disabled:opacity-70 ${
                saveSuccess
                  ? "bg-emerald-500 text-white cursor-default"
                  : "bg-slate-900 text-white hover:bg-slate-800 shadow-md"
              }`}
            >
              {isSaving ? 'Saving...' : saveSuccess ? <><CheckCircle size={18} className="mr-1.5" /> Saved</> : <><Save size={18} className="mr-1.5" /> Save Proposal</>}
            </button>
          </>
        )}
      </div>

      <div className="print:w-full py-24 print:py-0 flex flex-col items-center print:block print:h-auto print:overflow-visible" id="pdf-content-to-capture" ref={pdfRef}>

        <PageWrapper pageNum={1} hideFooter>
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', backgroundColor: '#ffffff', position: 'relative', overflow: 'hidden' }}>
            
            {/* Full Bleed Background Image with sophisticated fade */}
            <div 
              style={{ 
                position: 'absolute', top: 0, left: 0, width: '100%', height: '100%',
                backgroundImage: `url(${COVER_IMAGES[formData.projectScale] || COVER_IMAGES.Residential})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
                opacity: 1.0,
                printColorAdjust: 'exact',
                WebkitPrintColorAdjust: 'exact',
              } as any}
            >
            </div>

            {/* Premium Content Overlay */}
            <div style={{ position: 'relative', zIndex: 10, flex: 1, display: 'flex', flexDirection: 'column' }}>
              
              {/* 1. Header Branding */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '60px 80px' }}>
                <div style={{ 
                  backgroundColor: 'rgba(255, 255, 255, 0.9)', 
                  padding: '10px 20px', 
                  borderRadius: '10px', 
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {formData.logo ? (
                    <img src={formData.logo} alt="Logo" style={{ height: `${formData.logoSize || 50}px`, maxWidth: '160px', objectFit: 'contain' }} />
                  ) : (
                    <span style={{ fontWeight: 900, fontSize: '20px', color: '#000000' }}>{formData.companyName}</span>
                  )}
                </div>
                <div style={{ 
                  color: '#ffffff', 
                  fontWeight: 800, 
                  fontSize: '12px', 
                  textTransform: 'uppercase', 
                  letterSpacing: '0.25em',
                  textShadow: '0 2px 4px rgba(0,0,0,0.3)'
                }}>
                  Technical Proposal
                </div>
              </div>

              {/* 2. Middle Section: Image (Taken from background full bleed) */}
              <div style={{ flex: 1 }}></div>

              {/* 3. Bottom Section: Split Metadata Box */}
              <div style={{ 
                backgroundColor: 'rgba(255, 255, 255, 0.95)',
                margin: '0 40px 60px 40px',
                borderRadius: '30px',
                padding: '50px 60px',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                backdropFilter: 'blur(10px)',
                boxShadow: '0 20px 50px rgba(0,0,0,0.15)',
                border: '1px solid rgba(255,255,255,0.5)'
              }}>
                {/* Left Part: Company Info Cluster (Vertical Stack) */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '16px', flex: 1.2 }}>
                  {formData.logo ? (
                    <img src={formData.logo} alt="Company Logo" style={{ height: '70px', maxWidth: '140px', objectFit: 'contain' }} />
                  ) : (
                    <div style={{ width: '60px', height: '60px', borderRadius: '12px', backgroundColor: '#2BA774', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 900, fontSize: '24px' }}>
                      {formData.companyName.charAt(0)}
                    </div>
                  )}
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <h4 style={{ margin: 0, fontSize: '22px', fontWeight: 900, color: '#0d162f', lineHeight: '1.1' }}>
                      {formData.companyName || 'eduexam'}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
                      <span style={{ fontSize: '11px', fontWeight: 800, textTransform: 'uppercase', color: '#64748b', letterSpacing: '0.1em' }}>Proposal no:</span>
                      <span style={{ fontSize: '14px', fontWeight: 800, color: '#2BA774' }}>{formData.proposalNo || 'SE-945752'}</span>
                    </div>
                  </div>
                </div>

                {/* Right Part: Client Details Cluster */}
                <div style={{ flex: 1, borderLeft: '1px solid #e2e8f0', paddingLeft: '60px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
                  <div>
                    <h2 style={{ margin: 0, fontSize: '24px', fontWeight: 900, color: '#0d162f', letterSpacing: '0.05em' }}>SOLAR PROPOSAL</h2>
                    <p style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#2BA774', marginTop: '4px' }}>
                      {formData.systemType?.toUpperCase() || 'ONGRID'} {formData.systemSize || '10'}KW
                    </p>
                  </div>
                  
                  <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 20px', alignItems: 'baseline' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Client name:</span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#0d162f' }}>{formData.clientName || 'Ravi Mathur'}</span>
                    
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>System type:</span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#0d162f' }}>{formData.systemType || 'On-Grid'}</span>

                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Project Category:</span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#0d162f' }}>{formData.projectScale || 'Residential'}</span>

                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Date:</span>
                    <span style={{ fontSize: '15px', fontWeight: 800, color: '#0d162f' }}>
                      {new Date(formData.proposalDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) || '8, December 2025'}
                    </span>
                    
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase' }}>Address:</span>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#475569', lineHeight: '1.4' }}>
                      {formData.clientLocation || '4A, Spaced Out Cafe, Hauz Khas, New Delhi, 11001'}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Accent Decor - Premium Stripe */}
            <div style={{ position: 'absolute', bottom: 0, left: 0, width: '100%', height: '12px', background: '#2BA774' }}></div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 2: EXECUTIVE SUMMARY
        ================================== */}
        <PageWrapper pageNum={2}>
          <div className="p-16 h-full flex flex-col">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Executive Summary</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-12"></div>
            
            <p className="text-lg text-slate-600 leading-relaxed mb-12">
              {formData.projectScale === 'Residential' 
                ? `Thank you for choosing renewable energy! Based on your monthly electricity bill of ₹${parseFloat(formData.monthlyBill as any).toLocaleString()}, we have designed a simple, high-quality solar system that will help you drastically cut down your power bills and enjoy long-term savings.`
                : formData.projectScale === 'Commercial'
                ? `Based on the site analysis and your current commercial electricity expenditure of ₹${parseFloat(formData.monthlyBill as any).toLocaleString()}, we recommend the following system architecture to optimize your energy offset, improve green credentials, and maximize your operational return on investment.`
                : `This comprehensive technical proposal outlines the deployment of a utility-scale solar asset. Addressing your industrial power expenditure of ₹${parseFloat(formData.monthlyBill as any).toLocaleString()}/month, our engineering scope incorporates robust Tier-1 components tailored for heavy-duty generation, ensuring stringent LCOE efficiency and large-scale financial accuracy.`
              }
            </p>

            {/* Highlight Cards */}
            <div className="grid grid-cols-2 gap-8 mb-12">
              
              <div className="bg-slate-50 rounded-3xl p-8 border border-slate-100 flex items-center shadow-sm relative overflow-hidden">
                <div className="absolute -right-4 -bottom-4 text-slate-200"><LayoutGrid size={100} /></div>
                <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mr-6 shrink-0 relative z-10">
                  <Zap className="text-blue-600" size={32} />
                </div>
                <div className="relative z-10">
                  <p className="text-sm text-slate-500 uppercase font-bold tracking-wider mb-1">Recommended System Size</p>
                  <p className="text-3xl font-black text-black">{formData.systemSize || 0} <span className="text-lg text-slate-500">kWp</span></p>
                </div>
              </div>

              <div className="bg-emerald-50 rounded-3xl p-8 border border-emerald-100 flex items-center shadow-sm relative overflow-hidden">
                <div className="absolute -right-4 -bottom-4 text-emerald-100"><DollarSign size={100} /></div>
                <div className="w-16 h-16 bg-emerald-200 rounded-full flex items-center justify-center mr-6 shrink-0 relative z-10">
                  <TrendingUp className="text-emerald-700" size={32} />
                </div>
                <div className="relative z-10">
                  <p className="text-sm text-emerald-700 uppercase font-bold tracking-wider mb-1">Est. Monthly Savings</p>
                  <p className="text-3xl font-black text-emerald-900">₹{Math.round(metrics.monthlySavings || 0).toLocaleString()}</p>
                </div>
              </div>

              <div className="bg-slate-900 rounded-3xl p-8 flex items-center shadow-lg relative overflow-hidden" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
                <div className="absolute -right-4 -bottom-4 text-white/5"><BarChart size={100} /></div>
                <div className="w-16 h-16 bg-white/10 rounded-full flex items-center justify-center mr-6 shrink-0 relative z-10">
                  <Activity className="text-[#2BA774]" size={32} />
                </div>
                <div className="relative z-10">
                  <p className="text-sm text-slate-400 uppercase font-bold tracking-wider mb-1">Est. Return on Investment</p>
                  <p className="text-3xl font-black text-white">{metrics.finalCost > 0 ? Math.round(((metrics.annualSavings || 0) / metrics.finalCost) * 100) : 0}% <span className="text-lg text-slate-400">/ yr</span></p>
                </div>
              </div>

              <div className="bg-green-50 rounded-3xl p-8 border border-green-100 flex items-center shadow-sm relative overflow-hidden">
                <div className="absolute -right-4 -bottom-4 text-green-100"><Leaf size={100} /></div>
                <div className="w-16 h-16 bg-green-200 rounded-full flex items-center justify-center mr-6 shrink-0 relative z-10">
                  <ShieldCheck className="text-green-700" size={32} />
                </div>
                <div className="relative z-10">
                  <p className="text-sm text-green-700 uppercase font-bold tracking-wider mb-1">CO₂ Reduction (Lifetime)</p>
                  <p className="text-3xl font-black text-green-900">{Math.round((metrics.annualGen || 0) * 0.82 / 1000 * 25)} <span className="text-lg text-green-700">Tons</span></p>
                </div>
              </div>

            </div>

            <div className="bg-orange-50 border-l-4 border-orange-500 p-6 rounded-r-xl shadow-sm mt-auto">
              <h4 className="font-bold text-orange-900 text-lg mb-2 flex items-center"><Award size={20} className="mr-2"/> Offset Analysis</h4>
              <p className="text-orange-800 leading-relaxed">
                This system is engineered to offset approximately <strong>{Math.round(metrics.billOffsetPct)}%</strong> of your current electricity bills. The estimated payback period for this investment is remarkably short at <strong>{(metrics.payback || 0).toFixed(1)} years</strong>.
              </p>
            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 3: SYSTEM DESIGN DETAILS
        ================================== */}
        <PageWrapper pageNum={3}>
          <div className="p-12 h-full flex flex-col">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">System Design & Components</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-6"></div>

            <div className="flex-1 flex flex-col">
              
              <div className="grid grid-cols-2 gap-6 mb-6">
                {/* Site Conditions */}
                <div className="border border-slate-200 rounded-2xl p-5 shadow-sm bg-slate-50">
                  <h3 className="font-bold text-lg text-black mb-3 border-b border-slate-200 pb-2 flex items-center">
                    <Home size={18} className="mr-2 text-blue-500" /> Site Assessment
                  </h3>
                  <div className="space-y-3 text-sm">
                    <div className="flex justify-between"><span className="text-slate-500">Roof Type</span><span className="font-bold text-black">{formData.roofType}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Shadow Conditions</span><span className="font-bold text-black">{formData.shadowConditions}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">Grid Connectivity</span><span className="font-bold text-black">{formData.systemType}</span></div>
                  </div>
                </div>
                
                {/* Layout Diagram */}
                <div className={`border-2 ${!formData.layoutImage ? 'border-dashed border-slate-300 bg-white flex flex-col items-center justify-center text-slate-400' : 'border-slate-200 bg-slate-50'} rounded-2xl relative overflow-hidden group`}>
                  {formData.layoutImage ? (
                     <img src={formData.layoutImage} alt="3D Engineering Layout" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <LayoutGrid className="w-10 h-10 mb-2 text-slate-300 relative z-10" />
                      <p className="font-bold text-sm text-slate-500 uppercase tracking-widest relative z-10">Layout Mapping</p>
                      <p className="text-[10px] mt-1 font-medium relative z-10">Layout will appear here once uploaded</p>
                    </>
                  )}
                </div>
              </div>

              {/* Component Specifications */}
              <h3 className="font-bold text-xl text-black mb-3 border-b border-slate-100 pb-2 flex items-center">
                <Settings size={20} className="mr-2 text-[#2BA774]" /> Component Specifications
              </h3>
              
              <div className="flex-1 flex flex-col gap-2.5">
                 <ComponentCard 
                   type="Solar Panel" 
                   brand={formData.panelBrand} 
                   qty={`${formData.panelCount || 0} Modules`} 
                   spec="High Efficiency Mono PERC, 540W+" 
                   dbList={BRAND_DB.panels} 
                 />
                 <ComponentCard 
                   type="Grid-Tied Inverter" 
                   brand={formData.inverterBrand} 
                   qty="1 Unit" 
                   spec={`${formData.systemSize || 0}kW MPPT Tracking System`} 
                   dbList={BRAND_DB.inverters} 
                 />
                 <ComponentCard 
                   type="Solar Cables (DC/AC)" 
                   brand={formData.cableBrand} 
                   qty="1 Lot" 
                   spec="UV Resistant, XLPE Armoured Cables" 
                   dbList={BRAND_DB.cables} 
                 />
                 <ComponentCard 
                   type="ACDB / DCDB Switchgear" 
                   brand={formData.bosBrand} 
                   qty="1 Set" 
                   spec="IP65 Enclosures with SPD & MCBs" 
                   dbList={BRAND_DB.bos} 
                 />
                 <ComponentCard 
                   type="Mounting Structure" 
                   brand={formData.structureType} 
                   qty="1 Lot" 
                   spec="Corrosion Resistant, 150kmph Wind Load" 
                   dbList={BRAND_DB.structures} 
                 />
              </div>

            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 4: COST BREAKDOWN & TERMS
        ================================== */}
        <PageWrapper pageNum={4}>
          <div className="p-12 h-full flex flex-col">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Cost Breakdown</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-6"></div>

            {/* COST TABLE */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden shrink-0">
              <table className="w-full text-left flex flex-col">
                <thead>
                  <tr className="bg-slate-900 text-white flex w-full" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
                    <th className="py-4 px-6 font-bold text-sm tracking-widest uppercase flex-1">Description</th>
                    <th className="py-4 px-6 font-bold text-sm text-right tracking-widest uppercase w-48">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-black bg-white flex flex-col text-sm">
                  <tr className="hover:bg-slate-50 transition-colors flex w-full">
                    <td className="py-4 px-6 flex-1">
                      <p className="font-bold text-black text-base">Solar Installation</p>
                      <p className="text-xs text-slate-500 mt-1">Base System Cost</p>
                    </td>
                    <td className="py-4 px-6 text-right font-bold text-base w-48 flex items-center justify-end text-black">₹{Math.round(metrics.baseCost).toLocaleString()}</td>
                  </tr>
                  
                  <tr className="hover:bg-slate-50 transition-colors flex w-full">
                    <td className="py-4 px-6 font-medium text-slate-600 flex-1 flex items-center"><Layers className="mr-3 text-slate-400" size={16}/> GST ({formData.gstPercent}%)</td>
                    <td className="py-4 px-6 text-right font-semibold text-slate-600 w-48">₹{Math.round(metrics.gstAmount).toLocaleString()}</td>
                  </tr>
                  
                  {metrics.subsidy > 0 && (
                    <tr className="bg-emerald-50/50 flex w-full border-t border-emerald-100">
                      <td className="py-4 px-6 font-medium text-emerald-700 flex-1 flex items-center"><Award className="mr-3 text-emerald-500" size={16}/> Estimated Subsidy</td>
                      <td className="py-4 px-6 text-right font-bold text-emerald-600 w-48">- ₹{Math.round(metrics.subsidy).toLocaleString()}</td>
                    </tr>
                  )}
                  
                  {metrics.discount > 0 && (
                    <tr className="bg-blue-50/50 flex w-full border-t border-blue-100">
                      <td className="py-4 px-6 font-medium text-blue-700 flex-1 flex items-center"><CheckCircle className="mr-3 text-blue-500" size={16}/> Special Discount</td>
                      <td className="py-4 px-6 text-right font-bold text-blue-600 w-48">- ₹{Math.round(metrics.discount).toLocaleString()}</td>
                    </tr>
                  )}
                </tbody>
                <tfoot>
                  <tr className="bg-black text-white flex w-full items-center shadow-inner" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
                    <td className="py-5 px-6 font-black text-xl uppercase tracking-widest flex-1">Final Cost</td>
                    <td className="py-5 px-6 font-black text-2xl text-right w-64 text-[#2BA774]">₹{Math.round(metrics.finalCost).toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
              <div className="text-center bg-slate-50 py-2 border-t border-slate-200">
                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">
                  <CheckCircle size={12} className="inline mr-1 text-[#2BA774] relative -top-[1px]"/>
                  Inclusive of all taxes and installation
                </p>
              </div>
            </div>

            {/* SCOPE OF WORK */}
            <div className="mt-8">
              <div className="mb-4">
                <h3 className="font-black text-xl text-black uppercase tracking-widest">Scope</h3>
                <p className="text-sm text-slate-500 font-medium">What we cover under our services</p>
              </div>
              <div className="grid grid-cols-2 gap-3 mb-4">
                <div className="bg-[#2BA774]/10 border border-[#2BA774]/20 p-3 rounded-xl flex items-center shadow-sm">
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm mr-3 shrink-0"><LayoutGrid size={16} className="text-[#2BA774]"/></div>
                  <span className="font-bold text-black text-sm">System Design</span>
                </div>
                <div className="bg-[#2BA774]/10 border border-[#2BA774]/20 p-3 rounded-xl flex items-center shadow-sm">
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm mr-3 shrink-0"><Wrench size={16} className="text-[#2BA774]"/></div>
                  <span className="font-bold text-black text-sm">Installation</span>
                </div>
                <div className="bg-[#2BA774]/10 border border-[#2BA774]/20 p-3 rounded-xl flex items-center shadow-sm">
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm mr-3 shrink-0"><ShieldCheck size={16} className="text-[#2BA774]"/></div>
                  <span className="font-bold text-black text-sm">5 Years Free AMC</span>
                </div>
                <div className="bg-[#2BA774]/10 border border-[#2BA774]/20 p-3 rounded-xl flex items-center shadow-sm">
                  <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center shadow-sm mr-3 shrink-0"><Zap size={16} className="text-[#2BA774]"/></div>
                  <span className="font-bold text-black text-sm">Net Metering Support</span>
                </div>
              </div>
              
              <div className="bg-slate-50 border-l-4 border-slate-300 p-3 rounded-r-lg">
                <p className="text-[11px] text-slate-600 font-medium leading-tight">
                  <AlertCircle size={14} className="inline mr-1 text-slate-400 relative -top-[1px]"/>
                  Delay in net metering is entirely dependent on DISCOM. We do not control their operations or timelines.
                </p>
              </div>
            </div>

            {/* PAYMENT TERMS TIMELINE */}
            <div className="mt-auto mb-4">
              <h3 className="font-black text-xl text-black uppercase tracking-widest mb-8">Payment Terms</h3>
              <div className="relative flex justify-between px-6">
                <div className="absolute top-6 left-12 right-12 h-1 bg-[#2BA774]/30 z-0 rounded-full"></div>
                
                {[ 
                  { label: 'Advance', val: '10%', icon: <DollarSign size={20}/> },
                  { label: 'Procurement', val: '60%', icon: <Package size={20}/> },
                  { label: 'On Installation', val: '20%', icon: <Wrench size={20}/> },
                  { label: 'Net Metering', val: '10%', icon: <Zap size={20}/> }
                ].map((step, i) => (
                  <div key={i} className="relative z-10 flex flex-col items-center bg-white px-2 w-1/4">
                    <div className="w-14 h-14 rounded-full bg-white border-4 border-[#2BA774] text-[#2BA774] flex items-center justify-center shadow-md mb-3">
                      {step.icon}
                    </div>
                    <div className="text-2xl font-black text-black">{step.val}</div>
                    <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1 text-center whitespace-nowrap">{step.label}</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-center text-slate-400 mt-8 font-medium italic">Flexible payment options available upon request</p>
            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 5: ENERGY GENERATION ANALYSIS
        ================================== */}
        <PageWrapper pageNum={5}>
          <div className="p-16 h-full flex flex-col">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Performance - Round the Year Generation</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-6"></div>
            <p className="text-lg text-slate-600 mb-8 italic font-medium">
              "Estimated solar energy production based on system capacity and seasonal variation"
            </p>

            <div className="flex-1 flex flex-col space-y-6">
              
              {/* PERFORMANCE METRICS SECTION */}
              <div className="grid grid-cols-4 gap-4">
                 <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 line-clamp-1 text-ellipsis">Performance Ratio</p>
                    <p className="text-2xl font-black text-black mb-1">80%</p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase">System efficiency indicator</p>
                 </div>
                 <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 line-clamp-1 text-ellipsis">Avg Units/kW/Day</p>
                    <p className="text-2xl font-black text-blue-600 mb-1">4.0 <span className="text-sm text-blue-500 font-bold">Units</span></p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase">Standard daily yield</p>
                 </div>
                 <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 shadow-sm text-center">
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-1 line-clamp-1 text-ellipsis">Avg Monthly Gen.</p>
                    <p className="text-2xl font-black text-amber-500 mb-1">{Math.round(metrics.monthlyGen).toLocaleString()} <span className="text-sm font-bold">kWh</span></p>
                    <p className="text-[10px] text-slate-400 font-medium uppercase">Base Calculation</p>
                 </div>
                 <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 shadow-sm text-center">
                    <p className="text-xs font-bold text-emerald-700 uppercase tracking-widest mb-1 line-clamp-1 text-ellipsis">Annual Generation</p>
                    <p className="text-2xl font-black text-[#2BA774] mb-1">{Math.round(metrics.annualGen).toLocaleString()} <span className="text-sm font-bold">kWh</span></p>
                    <p className="text-[10px] text-emerald-600 font-medium uppercase">Total yearly output</p>
                 </div>
              </div>

              {/* TABLE & GRAPHS ROW */}
              <div className="flex gap-6 flex-1 min-h-0">
                 
                 {/* Left: Monthly Generation Table */}
                 <div className="w-[30%] bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden flex flex-col h-full">
                    <table className="w-full text-sm text-left h-full flex flex-col">
                      <thead className="bg-slate-900 text-white flex w-full" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
                        <tr className="flex w-full">
                          <th className="py-4 px-5 flex-1 font-bold tracking-widest uppercase text-xs">Month</th>
                          <th className="py-4 px-5 w-28 text-right font-bold tracking-widest uppercase text-xs">Yield (kWh)</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 flex flex-col flex-1 bg-white">
                        {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((month, i) => {
                          const isPeak = i === 3 || i === 4;
                          const isLow = i === 6 || i === 7;
                          return (
                            <tr key={month} className={`flex w-full flex-1 items-center px-5 ${isPeak ? 'bg-amber-50/50' : isLow ? 'bg-blue-50/30' : ''}`}>
                              <td className={`flex-1 font-medium ${isPeak ? 'text-amber-700 font-bold' : 'text-slate-600'}`}>{month}</td>
                              <td className={`w-28 text-right font-bold ${isPeak ? 'text-amber-600' : 'text-black'}`}>
                                {Math.round(metrics.monthlyGenerationData[i]).toLocaleString()}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                 </div>

                 {/* Right: Charts */}
                 <div className="w-[70%] flex flex-col gap-6">
                    
                    {/* GRAPH 1: Monthly Distribution (Bar Chart) */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex-1 flex flex-col relative overflow-hidden">
                      <h3 className="font-bold text-black mb-6 flex items-center text-sm uppercase tracking-wide">
                        <BarChart size={18} className="mr-2 text-blue-500" /> Monthly Generation Pattern
                      </h3>
                      <div className="flex-1 flex items-end gap-3 border-b-2 border-l-2 border-slate-100 pb-1 pl-3 relative">
                        {metrics.monthlyGenerationData.map((val: number, i: number) => {
                           const max = Math.max(...metrics.monthlyGenerationData) * 1.15;
                           const pct = max > 0 ? (val / max) * 100 : 0;
                           const isPeak = i === 3 || i === 4;
                           const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
                           return (
                             <div key={i} className="flex-1 flex flex-col items-center group relative z-10 h-full justify-end">
                               <div className="absolute -top-7 bg-slate-800 text-white text-[10px] font-bold py-1 px-2 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
                                 {Math.round(val)}
                               </div>
                               <div className={`w-full rounded-t-sm transition-all shadow-sm ${isPeak ? 'bg-amber-400 hover:bg-amber-500' : 'bg-[#2BA774] hover:bg-green-600'}`} style={{ height: `${Math.max(5, pct)}%`, printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}></div>
                               <span className={`text-[10px] mt-2 font-bold ${isPeak ? 'text-amber-600' : 'text-slate-400'}`}>{months[i]}</span>
                             </div>
                           );
                        })}
                      </div>
                    </div>

                    {/* GRAPH 2: Performance Curve (Line Chart) */}
                    <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex-1 flex flex-col">
                      <h3 className="font-bold text-black mb-4 flex items-center text-sm uppercase tracking-wide">
                        <TrendingUp size={18} className="mr-2 text-orange-500" /> Generation Trend Curve
                      </h3>
                      
                      <div className="flex-1 relative border-b-2 border-l-2 border-slate-100 pl-3">
                         <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible absolute inset-0">
                           <defs>
                             <linearGradient id="curveGradient" x1="0" y1="0" x2="0" y2="1">
                               <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.2"/>
                               <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.2"/>
                             </linearGradient>
                           </defs>
                           
                           {(() => {
                             const maxGen = Math.max(...metrics.monthlyGenerationData) * 1.15 || 1;
                             const points = metrics.monthlyGenerationData.map((val: number, i: number) => {
                               const x = (i / 11) * 100;
                               const y = 100 - ((val / maxGen) * 100);
                               return `${x},${y}`;
                             });
                             const pathStr = points.join(' L ');
                             
                             return (
                               <>
                                 <path d={`M 0 100 L ${pathStr} L 100 100 Z`} fill="url(#curveGradient)" />
                                 <path d={`M ${pathStr}`} fill="none" stroke="#3b82f6" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinecap="round" strokeLinejoin="round" />
                                 {metrics.monthlyGenerationData.map((val: number, i: number) => (
                                    <circle key={i} cx={(i / 11) * 100} cy={100 - ((val / maxGen) * 100)} r="3.5" fill="#ffffff" stroke="#3b82f6" strokeWidth="2" vectorEffect="non-scaling-stroke" />
                                 ))}
                               </>
                             );
                           })()}
                         </svg>
                      </div>
                      <div className="h-4"></div>
                    </div>

                 </div>
              </div>
              
              {/* DISCLAIMER FOOTER */}
              <div className="bg-orange-50 p-4 rounded-xl border border-orange-100 flex items-start shadow-sm shrink-0">
                <AlertCircle className="text-orange-500 mr-3 shrink-0 mt-0.5" size={18} />
                <p className="text-xs text-orange-900 font-medium leading-relaxed italic">
                  Generation figures are indicative and may vary based on actual site conditions, weather patterns, shading profiles, and long-term system performance. Note the distinct dip in generation during monsoon months (July & August).
                </p>
              </div>

            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 6: SAVINGS & ROI ANALYSIS
        ================================== */}
        <PageWrapper pageNum={6}>
          <div className="p-16 h-full flex flex-col bg-slate-50/50">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Savings vs Investment Timeline</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-6"></div>
            <p className="text-lg text-slate-600 mb-10 italic font-medium">
              "Visualizing your solar investment growth and break-even over time"
            </p>

            {/* Top Summary Cards */}
            <div className="grid grid-cols-4 gap-6 mb-10">
              <div className="bg-white p-5 rounded-2xl border border-slate-200 text-center shadow-sm">
                <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-3"><DollarSign className="text-slate-600" size={20}/></div>
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Total Investment</p>
                <p className="text-xl font-black text-black">₹{Math.round(metrics.finalCost).toLocaleString()}</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-emerald-100 text-center shadow-sm">
                <div className="w-10 h-10 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3"><TrendingUp className="text-emerald-600" size={20}/></div>
                <p className="text-[10px] font-bold text-emerald-700 uppercase tracking-widest mb-1">Annual Savings</p>
                <p className="text-xl font-black text-emerald-600">₹{Math.round(metrics.annualSavings).toLocaleString()}</p>
                <p className="text-[9px] text-slate-400 mt-1">Year 1 Estimate</p>
              </div>
              <div className="bg-white p-5 rounded-2xl border border-blue-100 text-center shadow-sm">
                <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3"><Clock className="text-blue-600" size={20}/></div>
                <p className="text-[10px] font-bold text-blue-700 uppercase tracking-widest mb-1">Payback Period</p>
                <p className="text-xl font-black text-blue-600">{metrics.payback.toFixed(1)} <span className="text-sm">Yrs</span></p>
              </div>
              <div className="bg-slate-900 p-5 rounded-2xl border border-slate-800 text-center shadow-md relative overflow-hidden" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact', minWidth: 0 } as any}>
                <div className="absolute -right-4 -bottom-4 opacity-20"><Award size={64} className="text-[#2BA774]" /></div>
                <div className="relative z-10">
                  <div className="w-10 h-10 bg-[#2BA774]/20 rounded-full flex items-center justify-center mx-auto mb-3"><Activity className="text-[#2BA774]" size={20}/></div>
                  <p className="text-[10px] font-bold text-slate-300 uppercase tracking-widest mb-1 whitespace-nowrap overflow-hidden text-ellipsis">Total Profit (25 Yrs)</p>
                  <p className="text-xl font-black text-[#2BA774] leading-tight">₹{Math.round(metrics.totalProfit).toLocaleString()}</p>
                </div>
              </div>
            </div>

            {/* The Main Graph Section */}
            <div className="flex-1 bg-white border border-slate-200 rounded-3xl p-8 shadow-md flex flex-col relative">
               <div className="flex-1 relative w-full mt-4">
                 <svg viewBox="0 0 800 350" preserveAspectRatio="none" className="w-full h-full absolute inset-0 overflow-visible">
                    <defs>
                      <linearGradient id="savingsFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#2BA774" stopOpacity="0.4"/>
                        <stop offset="100%" stopColor="#2BA774" stopOpacity="0.4"/>
                      </linearGradient>
                      <filter id="glow">
                        <feGaussianBlur stdDeviation="3" result="coloredBlur"/>
                        <feMerge>
                          <feMergeNode in="coloredBlur"/>
                          <feMergeNode in="SourceGraphic"/>
                        </feMerge>
                      </filter>
                    </defs>

                    {(() => {
                       const padX = 50;
                       const padTop = 20;
                       const padBot = 30;
                       const innerW = 800 - padX * 2;
                       const innerH = 350 - padTop - padBot;
                       const maxVal = Math.max(metrics.lifetimeSavings, metrics.finalCost * 1.2) || 1;

                       const getX = (year: number) => padX + (year / 25) * innerW;
                       const getY = (val: number) => padTop + innerH - (val / maxVal) * innerH;

                       const gridLines = [0, 0.25, 0.5, 0.75, 1].map(pct => {
                         const y = padTop + innerH - (pct * innerH);
                         const val = maxVal * pct;
                         return (
                           <g key={pct}>
                             <line x1={padX} y1={y} x2={800-padX} y2={y} stroke="#f1f5f9" strokeWidth="1" strokeDasharray={pct === 0 ? "" : "4 4"} />
                             <text x={padX - 10} y={y + 4} textAnchor="end" className="text-[10px] fill-slate-400 font-bold">
                               ₹{(val / 100000).toFixed(0)}L
                             </text>
                           </g>
                         );
                       });

                       const pathPoints = metrics.savingsTimeline.map((p: any) => `${getX(p.year)},${getY(p.cumulative)}`).join(' L ');
                       const areaPath = `M ${getX(0)},${getY(0)} L ${pathPoints} L ${getX(25)},${getY(0)} Z`;
                       
                       const invY = getY(metrics.finalCost);
                       const breakX = getX(metrics.payback);

                       const milestones = [1, 3, 5, 10, 15, 20, 25];

                       return (
                         <>
                           {gridLines}
                           
                           <line x1={padX} y1={invY} x2={800-padX} y2={invY} stroke="#ef4444" strokeWidth="2" strokeDasharray="6 4" />
                           <text x={800-padX + 10} y={invY + 4} className="text-[10px] font-bold fill-red-500">Investment</text>

                           <path d={areaPath} fill="url(#savingsFill)" />
                           <path d={`M ${pathPoints}`} fill="none" stroke="#2BA774" strokeWidth="3" filter="url(#glow)" strokeLinecap="round" strokeLinejoin="round" />
                           
                           {metrics.finalCost > 0 && metrics.payback <= 25 && (
                             <g>
                               <line x1={breakX} y1={padTop} x2={breakX} y2={getY(0)} stroke="#3b82f6" strokeWidth="1.5" strokeDasharray="4 4" opacity="0.6"/>
                               <circle cx={breakX} cy={invY} r="6" fill="#3b82f6" stroke="#ffffff" strokeWidth="2" />
                               
                               <rect x={Math.min(breakX - 60, 800 - padX - 160)} y={invY - 45} width="160" height="35" rx="4" fill="#1e293b" />
                               <text x={Math.min(breakX - 60, 800 - padX - 160) + 80} y={invY - 30} textAnchor="middle" className="text-[10px] font-bold fill-white">Break-even Achieved</text>
                               <text x={Math.min(breakX - 60, 800 - padX - 160) + 80} y={invY - 18} textAnchor="middle" className="text-[8px] font-medium fill-blue-300">Electricity is virtually FREE</text>
                             </g>
                           )}

                           {milestones.map(yr => {
                              const point = metrics.savingsTimeline[yr];
                              if(!point) return null;
                              const px = getX(yr);
                              const py = getY(point.cumulative);
                              return (
                                <g key={`m-${yr}`}>
                                  <circle cx={px} cy={py} r="4" fill="#ffffff" stroke="#16a34a" strokeWidth="2" />
                                  <text x={px} y={py - 12} textAnchor="middle" className="text-[11px] font-bold fill-emerald-700">
                                    ₹{(point.cumulative / 100000).toFixed(1)}L
                                  </text>
                                  <text x={px} y={getY(0) + 16} textAnchor="middle" className="text-[10px] font-bold fill-slate-500">
                                    Yr {yr}
                                  </text>
                                </g>
                              );
                           })}
                         </>
                       );
                    })()}
                 </svg>
               </div>
            </div>

            <div className="mt-8 bg-orange-50/50 border border-orange-100 p-4 rounded-xl flex items-start shadow-sm shrink-0">
              <AlertCircle className="text-orange-500 mr-3 shrink-0 mt-0.5" size={18} />
              <p className="text-xs text-orange-900 font-medium leading-relaxed italic">
                Savings are estimated based on current electricity tariffs (with an assumed standard 3% annual tariff escalation) and may vary with future rate changes, system performance degradation, and environmental conditions.
              </p>
            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 7: SCOPE OF WORK
        ================================== */}
        <PageWrapper pageNum={7}>
          <div className="p-16 h-full flex flex-col">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Scope of Work</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-12"></div>

            <p className="text-lg text-slate-600 mb-10 leading-relaxed">
              We provide a complete end-to-end turnkey solution. From initial design to final net-metering, our team handles every aspect of your solar transition.
            </p>

            <div className="flex-1">
              <table className="w-full text-left bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden text-lg">
                <thead className="bg-slate-900 text-white" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
                  <tr>
                    <th className="py-6 px-8 font-bold tracking-widest uppercase">Service / Deliverable</th>
                    <th className="py-6 px-8 font-bold tracking-widest uppercase text-center w-40">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-black">
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">Site Survey & 3D Shadow Analysis</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">Custom Engineering & System Design</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">Procurement of Tier-1 Components</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">Physical Installation & Civil Work</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">AC/DC Electrical Integration & Testing</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="hover:bg-slate-50 transition-colors">
                    <td className="py-6 px-8 font-medium">DISCOM Net-Metering Application</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                  <tr className="bg-green-50/50">
                    <td className="py-6 px-8 font-bold text-green-800">5 Years Comprehensive AMC (Operations & Maintenance)</td>
                    <td className="py-6 px-8 text-center"><CheckCircle className="text-[#2BA774] mx-auto" size={24}/></td>
                  </tr>
                </tbody>
              </table>
            </div>

            <div className="bg-orange-50 border-l-4 border-orange-500 p-6 rounded-r-xl shadow-sm mt-auto">
              <div className="flex items-start">
                <AlertCircle className="text-orange-600 mr-4 shrink-0 mt-1" size={28} />
                <div>
                  <h4 className="font-bold text-orange-900 mb-1 uppercase tracking-wide">Important Disclaimer</h4>
                  <p className="text-sm font-medium text-orange-800 leading-relaxed">
                    While we handle the entire application process, the physical installation of the bi-directional Net Meter depends solely on the local DISCOM's availability and operations. We do not control DISCOM timelines.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 8: PAYMENT TERMS (TIMELINE)
        ================================== */}
        <PageWrapper pageNum={8}>
          <div className="p-16 h-full flex flex-col bg-slate-900 text-white relative overflow-hidden" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
            <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-500/10 rounded-full blur-[100px]"></div>
            
            <h2 className="text-3xl font-black text-white mb-2 uppercase tracking-wide relative z-10">Payment Terms</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-16 relative z-10"></div>

            <p className="text-lg text-slate-300 leading-relaxed mb-16 max-w-2xl relative z-10">
              Our payment milestones are structured to align with project progress, ensuring complete transparency and trust throughout the installation journey.
            </p>

            <div className="flex-1 flex flex-col relative z-10 px-8">
              <div className="absolute left-[59px] top-4 bottom-12 w-1 bg-slate-800 rounded-full"></div>

              <div className="space-y-16">
                
                <div className="flex items-start group">
                  <div className="w-14 h-14 rounded-full bg-slate-800 border-4 border-slate-900 flex flex-col items-center justify-center text-white shrink-0 z-10 shadow-[0_0_0_4px_rgba(30,41,59,1)] group-hover:bg-blue-600 transition-colors">
                    <span className="text-xl font-black">10<span className="text-xs">%</span></span>
                  </div>
                  <div className="ml-10 pt-2">
                    <h3 className="text-2xl font-bold text-white mb-2">Advance Booking</h3>
                    <p className="text-slate-400 text-lg">Payable along with the signing of the work order and contract to initiate engineering drawings and DISCOM applications.</p>
                  </div>
                </div>

                <div className="flex items-start group">
                  <div className="w-14 h-14 rounded-full bg-slate-800 border-4 border-slate-900 flex flex-col items-center justify-center text-white shrink-0 z-10 shadow-[0_0_0_4px_rgba(30,41,59,1)] group-hover:bg-amber-500 transition-colors">
                    <span className="text-xl font-black">60<span className="text-xs">%</span></span>
                  </div>
                  <div className="ml-10 pt-2">
                    <h3 className="text-2xl font-bold text-white mb-2">Material Procurement & Delivery</h3>
                    <p className="text-slate-400 text-lg">Payable upon the safe delivery of primary materials (Solar Panels and Inverters) at your project site.</p>
                  </div>
                </div>

                <div className="flex items-start group">
                  <div className="w-14 h-14 rounded-full bg-slate-800 border-4 border-slate-900 flex flex-col items-center justify-center text-white shrink-0 z-10 shadow-[0_0_0_4px_rgba(30,41,59,1)] group-hover:bg-[#2BA774] transition-colors">
                    <span className="text-xl font-black">20<span className="text-xs">%</span></span>
                  </div>
                  <div className="ml-10 pt-2">
                    <h3 className="text-2xl font-bold text-white mb-2">Installation Completion</h3>
                    <p className="text-slate-400 text-lg">Payable upon the physical completion of mounting structures, panel fixing, and all electrical AC/DC wiring.</p>
                  </div>
                </div>

                <div className="flex items-start group">
                  <div className="w-14 h-14 rounded-full bg-[#2BA774] border-4 border-slate-900 flex flex-col items-center justify-center text-black shrink-0 z-10 shadow-[0_0_0_4px_rgba(34,197,94,0.3)]">
                    <span className="text-xl font-black">10<span className="text-xs">%</span></span>
                  </div>
                  <div className="ml-10 pt-2">
                    <h3 className="text-2xl font-bold text-[#2BA774] mb-2">Net Metering & Handover</h3>
                    <p className="text-slate-400 text-lg">Payable after successful grid synchronization, net-meter installation by DISCOM, and final handover of the plant.</p>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </PageWrapper>

        {/* ==================================
            PAGE 9: TERMS & CONDITIONS
        ================================== */}
        <PageWrapper pageNum={9} hideFooter={true}>
          <div className="p-16 h-full flex flex-col relative pb-32">
            <h2 className="text-3xl font-black text-black mb-2 uppercase tracking-wide">Terms & Conditions</h2>
            <div className="w-16 h-1.5 bg-[#2BA774] mb-12"></div>

            <div className="flex-1 space-y-8 text-black text-sm leading-relaxed text-justify">
               
               <div>
                 <h4 className="font-bold text-black text-lg mb-2 flex items-center"><Shield size={18} className="mr-2 text-[#2BA774]"/> 1. Warranties & Guarantees</h4>
                 <p>All warranties are provided strictly as per Original Equipment Manufacturer (OEM) guidelines. Solar modules carry a 10-12 year product warranty and a 25-year linear performance warranty. Inverters carry a standard 5-10 year warranty depending on the make. Structure and workmanship are warranted against manufacturing defects for 5 years.</p>
               </div>

               <div>
                 <h4 className="font-bold text-black text-lg mb-2 flex items-center"><Clock size={18} className="mr-2 text-blue-500"/> 2. Project Timeline</h4>
                 <p>The standard execution timeline for a residential project is 30-45 working days from the receipt of the advance payment, subject to timely approvals from DISCOM and weather conditions. Force Majeure conditions apply.</p>
               </div>

               <div>
                 <h4 className="font-bold text-black text-lg mb-2 flex items-center"><Wrench size={18} className="mr-2 text-orange-500"/> 3. Civil Works & Exclusions</h4>
                 <p>The quote is strictly based on standard RCC flat roof installations. Any requirement for elevated structures, tin-shed walkways, water-proofing, core-cutting, or specialized civil masonry works will be assessed on-site and charged extra on actuals.</p>
               </div>

               <div>
                 <h4 className="font-bold text-black text-lg mb-2 flex items-center"><FileText size={18} className="mr-2 text-purple-500"/> 4. Proposal Validity</h4>
                 <p>Due to the dynamic nature of solar component pricing, this proposal and the commercial offer quoted herein are valid for a period of exactly <strong>15 days</strong> from the date of generation ({formData.proposalDate}).</p>
               </div>
            </div>

            {/* Final Contact Footer Block */}
            <div className="bg-slate-900 text-white rounded-3xl p-10 shadow-2xl relative overflow-hidden mt-8" style={{ printColorAdjust: 'exact', WebkitPrintColorAdjust: 'exact' } as any}>
               <div className="absolute -right-8 -bottom-8 opacity-10"><Building size={200} /></div>
               <h3 className="text-2xl font-bold text-white mb-8 border-b border-white/20 pb-4 relative z-10">We're ready when you are.</h3>
               <div className="space-y-6 relative z-10">
                  <div className="flex items-center">
                    <Building className="text-[#2BA774] mr-4 shrink-0" size={24}/>
                    <span className="font-bold text-xl">{formData.companyName}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-4 text-sm mt-4">
                    <div className="flex items-center"><MapPin className="text-slate-500 mr-2" size={16}/> {formData.companyAddress}</div>
                    <div className="flex items-center"><Phone className="text-slate-500 mr-2" size={16}/> {formData.companyPhone}</div>
                    <div className="flex items-center"><Mail className="text-slate-500 mr-2" size={16}/> {formData.companyEmail}</div>
                    <div className="flex items-center"><Globe className="text-slate-500 mr-2" size={16}/> {formData.companyWebsite}</div>
                  </div>
               </div>
            </div>

            {/* System Footer */}
            <div className="absolute bottom-12 left-0 w-full flex flex-col items-center text-center text-xs text-slate-400 font-medium">
              <span className="mb-2">Document Generated Automatically via</span>
              <div className="flex items-center space-x-1">
                <Sun size={14} className="text-[#2BA774]" />
                <span className="text-black font-black tracking-wide text-sm">Staredge Solar Engine</span>
              </div>
            </div>
          </div>
        </PageWrapper>

      </div>
    </div>
  );
}

// ==========================================
// Component Card used in System Design page
// ==========================================
function ComponentCard({ type, brand, qty, spec, dbList }: any) {
  const brandData = dbList.find((b: any) => b.name.toLowerCase() === brand.toLowerCase()) || { name: brand, country: 'Custom', tier: 'Standard', logo: '' };
  
  // Use logo from brand database (now contains real brand logo URLs)
  const logoUrl = brandData.logo || getBrandLogo(brand);
  
  // Tier-specific color scheme
  const tierColors: Record<string, string> = {
    'Tier 1': 'bg-emerald-50 text-emerald-700 border-emerald-200',
    'Emerging': 'bg-blue-50 text-blue-700 border-blue-200',
    'Budget': 'bg-amber-50 text-amber-700 border-amber-200',
    'Economy': 'bg-slate-50 text-slate-600 border-slate-200',
    'Premium': 'bg-purple-50 text-purple-700 border-purple-200',
    'Mid-Range': 'bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200',
    'ISI Certified': 'bg-teal-50 text-teal-700 border-teal-200',
    'Premium Steel': 'bg-indigo-50 text-indigo-700 border-indigo-200',
    'Mid-Range Steel': 'bg-sky-50 text-sky-700 border-sky-200',
    'Solar-Specific': 'bg-orange-50 text-orange-700 border-orange-200',
    'Aluminium': 'bg-cyan-50 text-cyan-700 border-cyan-200',
    'Custom Fabrication': 'bg-gray-50 text-gray-600 border-gray-200',
    'Standard': 'bg-gray-50 text-gray-600 border-gray-200',
  };

  return (
    <div className="flex items-center p-3 bg-white border border-slate-200 rounded-2xl shadow-sm relative overflow-hidden">
       {/* Brand Logo */}
       <div className="w-14 h-14 rounded-xl shrink-0 bg-white border border-slate-100 shadow-sm flex items-center justify-center p-1.5 overflow-hidden">
          <img 
            src={logoUrl} 
            alt={brand} 
            className="w-full h-full object-contain rounded-lg"
            onError={(e) => { e.currentTarget.src = getBrandLogo(brand); }}
          />
       </div>
       
       <div className="ml-5 flex-1">
         <div className="flex items-center mb-0.5 flex-wrap gap-1.5">
           <h4 className="font-black text-black text-lg mr-2">{brandData.name}</h4>
           {brandData.tier && (
             <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider border ${tierColors[brandData.tier] || 'bg-[#2BA774]/10 text-[#2BA774] border-[#2BA774]/20'}`}>
               {brandData.tier}
             </span>
           )}
           {brandData.country && (
             <span className="bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
               {brandData.country}
             </span>
           )}
         </div>
         <p className="text-sm font-bold text-[#2BA774] mb-0.5">{type}</p>
         <p className="text-xs text-slate-500 font-medium">{spec}</p>
       </div>
       
       <div className="ml-auto text-right pl-4 border-l border-slate-100">
         <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mb-1">Quantity</p>
         <p className="font-black text-black text-lg">{qty}</p>
       </div>
    </div>
  );
}
