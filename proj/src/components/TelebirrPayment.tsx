import React, { useState, useEffect } from 'react';
import { 
  Upload, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  ShieldCheck, 
  Copy, 
  Check, 
  Smartphone, 
  Building2, 
  Crown, 
  CheckCircle,
  ExternalLink
} from 'lucide-react';
import { InstructorProfile } from '../types';
import { INITIAL_INSTRUCTORS } from '../data/mockData';

export interface TelebirrPaymentProps {
  plan?: string;
  studentId?: string;
  studentEmail?: string;
  defaultInstructorId?: string;
  onPaymentSubmitted?: (payment: any) => void;
}

/* ------------------------------------------
   COMPONENT: Course Adder Profile Table & Payment UI
   ------------------------------------------ */
export function TelebirrPayment({ 
  plan = 'Semester', 
  studentId = 'STU12345', 
  studentEmail = 'student@gmail.com',
  defaultInstructorId,
  onPaymentSubmitted 
}: TelebirrPaymentProps) {
  const isYearly = plan.toLowerCase().includes('year');
  const baseAmount = isYearly ? 500 : 200;

  // Instructors list
  const defaultPayable = INITIAL_INSTRUCTORS.find(i => !i.isSuperAdmin && i.isPayableCourseAdder !== false) || INITIAL_INSTRUCTORS[0];
  const [instructors, setInstructors] = useState<InstructorProfile[]>(INITIAL_INSTRUCTORS);
  const [selectedInstructorId, setSelectedInstructorId] = useState<string>(
    defaultInstructorId || defaultPayable?.id || ''
  );

  // Payment Form States
  const [paymentMethod, setPaymentMethod] = useState<'telebirr' | 'cbe'>('telebirr');
  const [transactionId, setTransactionId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [statusMessage, setStatusMessage] = useState('');

  // Copy feedback states
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Filter: In Semester Pass, Ibrahim Mohammed is the Super Admin (not a payable subject lecturer)
  const payableInstructors = instructors.filter(
    i => isYearly || (!i.isSuperAdmin && i.email?.toLowerCase() !== 'ibrahim7mohammdd@gmail.com' && i.isPayableCourseAdder !== false)
  );

  // Fetch live instructors if server has updates
  useEffect(() => {
    fetch('/api/instructors')
      .then(res => res.json())
      .then(data => {
        if (data.success && data.instructors && data.instructors.length > 0) {
          setInstructors(data.instructors);
          if (defaultInstructorId && data.instructors.some((i: InstructorProfile) => i.id === defaultInstructorId)) {
            setSelectedInstructorId(defaultInstructorId);
          } else if (!isYearly) {
            const firstPayable = data.instructors.find((i: InstructorProfile) => !i.isSuperAdmin && i.isPayableCourseAdder !== false);
            if (firstPayable) setSelectedInstructorId(firstPayable.id);
          }
        }
      })
      .catch(() => {
        // Fallback to INITIAL_INSTRUCTORS
      });
  }, [defaultInstructorId, isYearly]);

  const selectedInstructor = payableInstructors.find(i => i.id === selectedInstructorId) || payableInstructors[0] || instructors[0];
  const feeToPay = isYearly ? 500 : (selectedInstructor?.fee || baseAmount);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0];
    if (selectedFile) {
      setFile(selectedFile);
      setPreview(URL.createObjectURL(selectedFile));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transactionId.trim()) {
      setStatus('error');
      setStatusMessage('Please enter your transaction reference number.');
      return;
    }

    if (!file) {
      setStatus('error');
      setStatusMessage('Please select and attach your payment confirmation screenshot.');
      return;
    }

    setLoading(true);
    setStatus('idle');
    setStatusMessage('');

    try {
      const formData = new FormData();
      formData.append('studentId', studentId);
      formData.append('studentEmail', studentEmail);
      formData.append('plan', isYearly ? 'Yearly' : 'Semester');
      formData.append('amount', String(feeToPay));
      formData.append('transactionId', transactionId.trim());
      formData.append('receiptScreenshot', file);
      formData.append('targetInstructorId', selectedInstructor.id);
      formData.append('targetInstructorName', selectedInstructor.name);
      formData.append('paymentMethod', paymentMethod);

      const response = await fetch('/api/payments/upload-receipt', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (response.ok && data.success) {
        setStatus('success');
        setStatusMessage(data.message || `Receipt submitted to ${selectedInstructor.name} for verification.`);
        if (onPaymentSubmitted) {
          onPaymentSubmitted(data.payment);
        }
      } else {
        setStatus('error');
        setStatusMessage(data.message || 'Failed to submit receipt. Please try again.');
      }
    } catch (err: any) {
      setStatus('error');
      setStatusMessage(err.message || 'Network error while submitting receipt.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* SECTION 1: Course Adder Selection Table (Circle Logo Profiles) */}
      <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-zinc-800 pb-3 mb-4">
          <div>
            <h3 className="font-display text-sm md:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              Select Course Adder / Instructor to Receive Payment
            </h3>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Choose the course creator / admin. When your {feeToPay} ETB registration fee is sent, this instructor will review and approve your receipt.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 text-xs font-bold border border-indigo-200/50 dark:border-indigo-800/40 shrink-0">
            {instructors.length} Verified Course Adders
          </span>
        </div>

        {/* Profile Link Table in Grid/Table Form */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/40 text-slate-600 dark:text-zinc-400 font-semibold">
                <th className="py-3 px-3">Course Adder</th>
                <th className="py-3 px-3">Courses Added</th>
                <th className="py-3 px-3">Registration Fee</th>
                <th className="py-3 px-3">Payment Accounts (CBE & Telebirr)</th>
                <th className="py-3 px-3 text-right">Selection</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {payableInstructors.map((inst) => {
                const isSelected = inst.id === selectedInstructorId;
                return (
                  <tr 
                    key={inst.id}
                    onClick={() => setSelectedInstructorId(inst.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected 
                        ? 'bg-indigo-50/60 dark:bg-indigo-950/30 ring-1 ring-inset ring-indigo-500/30' 
                        : 'hover:bg-slate-50/50 dark:hover:bg-zinc-800/30'
                    }`}
                  >
                    {/* Circle Logo & Name */}
                    <td className="py-3.5 px-3">
                      <div className="flex items-center gap-3">
                        <div className="relative">
                          <img 
                            src={inst.avatar} 
                            alt={inst.name} 
                            className={`h-11 w-11 rounded-full object-cover border-2 shadow-xs transition-transform ${
                              isSelected ? 'border-indigo-600 scale-105 ring-2 ring-indigo-400/40' : 'border-slate-200 dark:border-zinc-700'
                            }`}
                          />
                          {inst.isSuperAdmin && (
                            <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-amber-500 text-white flex items-center justify-center text-[9px] shadow" title="Super Admin">
                              <Crown className="h-2.5 w-2.5" />
                            </span>
                          )}
                          <span className="absolute bottom-0 right-0 h-3 w-3 rounded-full bg-emerald-500 border-2 border-white dark:border-zinc-900" title="Online" />
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <span>{inst.name}</span>
                            {inst.isSuperAdmin && (
                              <span className="text-[10px] bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 px-1.5 py-0.2 rounded font-semibold">
                                Super Admin
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-zinc-400">
                            {inst.roleTitle}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Courses Added */}
                    <td className="py-3.5 px-3">
                      <div className="flex flex-wrap gap-1 max-w-[200px]">
                        {(inst.coursesList || ['University Modules']).map((c, i) => (
                          <span key={i} className="text-[10px] bg-slate-100 dark:bg-zinc-800 text-slate-700 dark:text-zinc-300 px-1.5 py-0.5 rounded truncate max-w-[190px]">
                            {c}
                          </span>
                        ))}
                      </div>
                    </td>

                    {/* Fee under Name/Column */}
                    <td className="py-3.5 px-3 font-mono">
                      <div className="font-extrabold text-indigo-600 dark:text-indigo-400 text-sm">
                        {isYearly ? 500 : (inst.fee || 200)} ETB
                      </div>
                      <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                        {isYearly ? 'Annual VIP Pass' : 'Semester Registration'}
                      </div>
                    </td>

                    {/* Payment Accounts: CBE & Telebirr */}
                    <td className="py-3.5 px-3">
                      <div className="space-y-1.5 font-mono text-[11px]">
                        {/* Telebirr */}
                        <div className="flex items-center gap-1.5 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/50 dark:border-emerald-800/30 px-2 py-1 rounded-lg">
                          <Smartphone className="h-3 w-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span className="font-semibold text-emerald-900 dark:text-emerald-300">Telebirr:</span>
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">{inst.telebirrAccount}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(inst.telebirrAccount, `tlb-${inst.id}`);
                            }}
                            className="ml-auto text-emerald-600 hover:text-emerald-800 dark:text-emerald-400 p-0.5"
                            title="Copy Telebirr Number"
                          >
                            {copiedKey === `tlb-${inst.id}` ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </div>

                        {/* CBE */}
                        <div className="flex items-center gap-1.5 bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/50 dark:border-amber-800/30 px-2 py-1 rounded-lg">
                          <Building2 className="h-3 w-3 text-amber-600 dark:text-amber-400 shrink-0" />
                          <span className="font-semibold text-amber-900 dark:text-amber-300">CBE:</span>
                          <span className="text-amber-700 dark:text-amber-400 font-bold">{inst.cbeAccount}</span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(inst.cbeAccount, `cbe-${inst.id}`);
                            }}
                            className="ml-auto text-amber-600 hover:text-amber-800 dark:text-amber-400 p-0.5"
                            title="Copy CBE Account Number"
                          >
                            {copiedKey === `cbe-${inst.id}` ? <Check className="h-3 w-3 text-amber-600" /> : <Copy className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>
                    </td>

                    {/* Radio Select */}
                    <td className="py-3.5 px-3 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedInstructorId(inst.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          isSelected 
                            ? 'bg-indigo-600 text-white shadow-sm' 
                            : 'bg-slate-100 dark:bg-zinc-800 text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700'
                        }`}
                      >
                        {isSelected ? '✓ Selected' : 'Choose'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECTION 2: Payment Receipt Submission Form */}
      <form onSubmit={handleSubmit} className="space-y-5 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-6 shadow-sm">
        
        {/* Selected Instructor Banner */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-xl bg-slate-50 dark:bg-zinc-950/60 p-4 border border-slate-200/80 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <img 
              src={selectedInstructor.avatar} 
              alt={selectedInstructor.name} 
              className="h-12 w-12 rounded-full object-cover border-2 border-indigo-500 shadow"
            />
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-400 uppercase tracking-wider font-semibold">Paying To Course Adder:</span>
                <span className="text-xs font-bold text-slate-900 dark:text-white">{selectedInstructor.name}</span>
              </div>
              <p className="text-xs text-slate-500 dark:text-zinc-400">{selectedInstructor.roleTitle}</p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-lg font-black text-indigo-600 dark:text-indigo-400 font-mono">{feeToPay} ETB</span>
                <span className="text-[11px] text-slate-500">for {isYearly ? 'Yearly VIP Access' : 'Semester Registration'}</span>
              </div>
            </div>
          </div>

          {/* Quick Copy Accounts */}
          <div className="flex flex-col gap-1.5 text-xs font-mono">
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800">
              <span className="text-slate-500">Telebirr:</span>
              <strong className="text-emerald-600 dark:text-emerald-400">{selectedInstructor.telebirrAccount}</strong>
              <button 
                type="button" 
                onClick={() => handleCopy(selectedInstructor.telebirrAccount, 'sub-tlb')}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {copiedKey === 'sub-tlb' ? <Check className="h-3.5 w-3.5 text-emerald-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 bg-white dark:bg-zinc-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800">
              <span className="text-slate-500">CBE:</span>
              <strong className="text-amber-600 dark:text-amber-400">{selectedInstructor.cbeAccount}</strong>
              <button 
                type="button" 
                onClick={() => handleCopy(selectedInstructor.cbeAccount, 'sub-cbe')}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {copiedKey === 'sub-cbe' ? <Check className="h-3.5 w-3.5 text-amber-500" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Payment Method Switcher */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Payment Method Used
          </label>
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setPaymentMethod('telebirr')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all ${
                paymentMethod === 'telebirr'
                  ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 ring-1 ring-emerald-500/50'
                  : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/30 text-slate-600 dark:text-zinc-400 hover:bg-slate-100'
              }`}
            >
              <Smartphone className="h-4 w-4 text-emerald-500" />
              <span>Telebirr Transfer</span>
            </button>

            <button
              type="button"
              onClick={() => setPaymentMethod('cbe')}
              className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs font-bold transition-all ${
                paymentMethod === 'cbe'
                  ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 ring-1 ring-amber-500/50'
                  : 'border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/30 text-slate-600 dark:text-zinc-400 hover:bg-slate-100'
              }`}
            >
              <Building2 className="h-4 w-4 text-amber-500" />
              <span>Commercial Bank of Ethiopia (CBE)</span>
            </button>
          </div>
        </div>

        {/* Status alerts */}
        {status === 'error' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50/80 dark:border-rose-900/50 dark:bg-rose-950/20 p-3 text-xs text-rose-700 dark:text-rose-400 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {status === 'success' && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 dark:border-amber-700/60 bg-amber-50/90 dark:bg-amber-950/30 p-3.5 text-xs text-amber-800 dark:text-amber-300 font-medium space-y-1">
            <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">Screenshot Uploaded &bull; Pending Manual Approval</p>
              <p className="text-[11px] text-slate-600 dark:text-zinc-300 mt-1 leading-relaxed">
                Your receipt screenshot has been submitted to Course Adder <span className="font-bold">{selectedInstructor.name}</span> for manual verification.
              </p>
              <div className="mt-2 p-2.5 rounded-lg bg-white/70 dark:bg-zinc-900/70 border border-amber-200 dark:border-amber-900/50 text-[11px] text-amber-900 dark:text-amber-200">
                🔒 <strong>Notice:</strong> Approval is <strong>strictly manual</strong> (not automatic). You have immediate access to your system account and the <strong>Pomodoro Study Timer</strong>. Course lectures and videos will unlock the moment your receipt is verified!
              </div>
            </div>
          </div>
        )}

        {/* Transaction ID */}
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
            {paymentMethod === 'telebirr' ? 'Telebirr Transaction ID' : 'CBE Transaction Ref Number'} <span className="text-rose-500">*</span>
          </label>
          <input 
            type="text" 
            placeholder={paymentMethod === 'telebirr' ? 'e.g. TXN98231920 or TLB-82194' : 'e.g. FT2601982381 or CBE-99214'}
            value={transactionId} 
            onChange={(e) => setTransactionId(e.target.value)} 
            required 
            disabled={loading || status === 'success'}
            className="w-full rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/50 px-3.5 py-2.5 text-xs font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white dark:focus:bg-zinc-900 outline-none transition-colors"
          />
        </div>

        {/* Screenshot Upload */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-zinc-300">
            Attach Payment Screenshot Receipt <span className="text-rose-500">*</span>
          </label>
          
          <div className="relative">
            <label className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center cursor-pointer transition-all ${
              preview ? 'border-indigo-300 dark:border-indigo-700 bg-indigo-50/10' : 'border-slate-300 dark:border-zinc-700 hover:border-indigo-400 bg-slate-50/50 dark:bg-zinc-950/40'
            }`}>
              <input 
                type="file" 
                accept="image/*" 
                onChange={handleFileChange} 
                disabled={loading || status === 'success'}
                required={!preview}
                className="sr-only" 
              />
              
              {preview ? (
                <div className="preview-container flex flex-col items-center gap-2">
                  <img 
                    src={preview} 
                    alt="Receipt Preview" 
                    className="max-h-48 w-auto rounded-lg object-contain border border-slate-200 dark:border-zinc-800 shadow-sm" 
                  />
                  <span className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400 underline">
                    Click to replace screenshot
                  </span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2 py-3">
                  <div className="h-10 w-10 rounded-full bg-indigo-50 dark:bg-indigo-950/60 flex items-center justify-center text-indigo-600 dark:text-indigo-400">
                    <Upload className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200">
                      Upload {paymentMethod === 'telebirr' ? 'Telebirr' : 'CBE'} Confirmation Screenshot
                    </p>
                    <p className="text-[11px] text-slate-400 dark:text-zinc-500 mt-0.5">
                      Supports JPG, PNG, WEBP. The course adder will verify this screenshot.
                    </p>
                  </div>
                </div>
              )}
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <button 
          type="submit" 
          disabled={loading || status === 'success'}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] text-white py-3 px-4 text-xs font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-indigo-600/20"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Submitting Screenshot to {selectedInstructor.name}...</span>
            </>
          ) : status === 'success' ? (
            <>
              <CheckCircle className="h-4 w-4" />
              <span>Screenshot Submitted for Course Adder Verification</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-4 w-4" />
              <span>Submit Payment Screenshot to {selectedInstructor.name} ({feeToPay} ETB)</span>
            </>
          )}
        </button>
      </form>
    </div>
  );
}

export default TelebirrPayment;
