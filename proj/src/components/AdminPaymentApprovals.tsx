import React, { useState } from 'react';
import { Check, X, ExternalLink, ShieldCheck, Eye, Clock, ImageOff, CheckCircle2, User, Building2, Smartphone } from 'lucide-react';

export interface PaymentItem {
  _id: string;
  studentId: string;
  studentEmail: string;
  plan: string;
  amount: number;
  transactionId: string;
  receiptUrl: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt?: string;
  targetInstructorId?: string;
  targetInstructorName?: string;
  paymentMethod?: 'telebirr' | 'cbe';
}

export interface AdminPaymentApprovalsProps {
  pendingPayments: PaymentItem[];
  handleApproval: (paymentId: string, status: 'approved' | 'rejected') => void;
  isLoading?: boolean;
  currentInstructorId?: string;
  isSuperAdmin?: boolean;
}

/* ------------------------------------------
   COMPONENT B: Admin Payment Approval UI
   ------------------------------------------ */
export function AdminPaymentApprovals({ 
  pendingPayments = [], 
  handleApproval,
  isLoading = false,
  currentInstructorId,
  isSuperAdmin = false
}: AdminPaymentApprovalsProps) {
  const [selectedReceipt, setSelectedReceipt] = useState<string | null>(null);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [filterInstructor, setFilterInstructor] = useState<string>('all');

  const onApprove = async (id: string) => {
    setProcessingId(id);
    try {
      await handleApproval(id, 'approved');
    } finally {
      setProcessingId(null);
    }
  };

  const onReject = async (id: string) => {
    setProcessingId(id);
    try {
      await handleApproval(id, 'rejected');
    } finally {
      setProcessingId(null);
    }
  };

  // Get unique list of instructors from payments
  const instructorNames = Array.from(new Set(pendingPayments.map(p => p.targetInstructorName).filter(Boolean))) as string[];

  const filteredPayments = pendingPayments.filter(p => {
    if (filterInstructor === 'all') return true;
    return p.targetInstructorName === filterInstructor;
  });

  return (
    <div className="admin-approvals space-y-6">
      {/* Super Admin Notice Banner */}
      {isSuperAdmin && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3">
          <div className="h-8 w-8 rounded-full bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <ShieldCheck className="h-4.5 w-4.5" />
          </div>
          <div className="space-y-0.5">
            <h4 className="font-display font-bold text-xs text-amber-800 dark:text-amber-300">
              Super Admin Audit View &bull; Global Screenshot Ledger
            </h4>
            <p className="text-[11px] text-slate-600 dark:text-zinc-400 leading-relaxed">
              As the Super Admin (Admin of all Admins), you are viewing all screenshot records submitted across all Course Adders. Each Course Adder verifies and confirms their designated student screenshots, while you have global oversight records access.
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            {isSuperAdmin ? 'All Course Adder Payment Records' : 'My Course Adder Payment Approvals'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
            {isSuperAdmin 
              ? 'Complete ledger of all CBE and Telebirr student payment screenshots across all instructors.' 
              : 'Review student CBE and Telebirr receipt screenshots sent to you. Verify the 200 ETB fee and authorize course access.'}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isSuperAdmin && instructorNames.length > 0 && (
            <select
              value={filterInstructor}
              onChange={(e) => setFilterInstructor(e.target.value)}
              className="text-xs rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-slate-700 dark:text-zinc-200 outline-none"
            >
              <option value="all">All Course Adders ({pendingPayments.length})</option>
              {instructorNames.map(name => (
                <option key={name} value={name}>{name}</option>
              ))}
            </select>
          )}

          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 dark:bg-indigo-950/50 px-3 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-800/50">
            <Clock className="h-3.5 w-3.5" />
            {filteredPayments.length} Records
          </span>
        </div>
      </div>

      {filteredPayments.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 dark:border-zinc-800 bg-slate-50/50 dark:bg-zinc-950/30 p-12 text-center">
          <div className="h-12 w-12 rounded-full bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center text-emerald-600 dark:text-emerald-400 mb-3">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">All Caught Up!</h3>
          <p className="text-xs text-slate-500 dark:text-zinc-400 max-w-sm mt-1">
            There are currently no pending receipts awaiting manual verification for the selected filter.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-zinc-800 bg-slate-50/80 dark:bg-zinc-950/60 font-semibold text-slate-600 dark:text-zinc-400">
                <th className="py-3.5 px-4">Student</th>
                <th className="py-3.5 px-4">Selected Course Adder</th>
                <th className="py-3.5 px-4">Plan & Amount</th>
                <th className="py-3.5 px-4">Method & Txn ID</th>
                <th className="py-3.5 px-4">Receipt Screenshot</th>
                <th className="py-3.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filteredPayments.map((payment) => {
                const isItemProcessing = processingId === payment._id;
                return (
                  <tr key={payment._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                    
                    {/* Student Info */}
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-white">{payment.studentEmail}</div>
                      <div className="text-[11px] text-slate-400 dark:text-zinc-500 font-mono mt-0.5">
                        ID: {payment.studentId}
                      </div>
                    </td>

                    {/* Course Adder Recipient */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 flex items-center justify-center font-bold text-xs">
                          {(payment.targetInstructorName || 'A')[0]}
                        </div>
                        <div>
                          <div className="font-bold text-slate-800 dark:text-zinc-200">
                            {payment.targetInstructorName || 'General Administrator'}
                          </div>
                          <div className="text-[10px] text-slate-400 dark:text-zinc-500">
                            Course Creator
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Plan & Amount */}
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-slate-800 dark:text-zinc-200">{payment.plan}</span>
                      <div className="font-mono text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">
                        {payment.amount} ETB
                      </div>
                    </td>

                    {/* Payment Method & Ref */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-1 font-semibold text-[11px] text-slate-700 dark:text-zinc-300 mb-0.5">
                        {payment.paymentMethod === 'cbe' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                            <Building2 className="h-3 w-3" /> CBE Bank
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                            <Smartphone className="h-3 w-3" /> Telebirr
                          </span>
                        )}
                      </div>
                      <span className="bg-slate-100 dark:bg-zinc-800 px-2 py-0.5 rounded text-[11px] font-mono text-slate-600 dark:text-zinc-400">
                        {payment.transactionId}
                      </span>
                    </td>

                    {/* Receipt Screenshot */}
                    <td className="py-3.5 px-4">
                      {payment.receiptUrl ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(payment.receiptUrl)}
                            className="group relative h-12 w-16 overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-100 dark:bg-zinc-800 transition-transform hover:scale-105"
                            title="Click to zoom receipt screenshot"
                          >
                            <img 
                              src={payment.receiptUrl} 
                              alt="Receipt" 
                              className="h-full w-full object-cover" 
                            />
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white">
                              <Eye className="h-4 w-4" />
                            </div>
                          </button>
                          <a 
                            href={payment.receiptUrl} 
                            target="_blank" 
                            rel="noreferrer"
                            className="text-indigo-600 dark:text-indigo-400 hover:underline p-1 text-[11px] flex items-center gap-0.5"
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      ) : (
                        <div className="flex items-center gap-1 text-slate-400 dark:text-zinc-500 text-[11px]">
                          <ImageOff className="h-3.5 w-3.5" /> No screenshot
                        </div>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4 text-right">
                      {isSuperAdmin ? (
                        <div className="inline-flex items-center gap-2 justify-end">
                          <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/20 text-[11px] font-bold">
                            Records View (Adder Confirms)
                          </span>
                          <button 
                            type="button"
                            disabled={isItemProcessing || isLoading}
                            onClick={() => onApprove(payment._id)}
                            className="text-[10px] px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100 font-semibold transition-all cursor-pointer"
                            title="Super Admin override acceptance"
                          >
                            Override Accept
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 justify-end">
                          <button 
                            type="button"
                            disabled={isItemProcessing || isLoading}
                            onClick={() => onApprove(payment._id)}
                            className="flex items-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white px-3 py-1.5 font-bold transition-all disabled:opacity-50 shadow-sm cursor-pointer"
                          >
                            <Check className="h-3.5 w-3.5" />
                            <span>Accept & Grant</span>
                          </button>
                          <button 
                            type="button"
                            disabled={isItemProcessing || isLoading}
                            onClick={() => onReject(payment._id)}
                            className="flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-400 border border-rose-200 dark:border-rose-800/50 px-3 py-1.5 font-semibold transition-all disabled:opacity-50 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                            <span>Reject</span>
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Screenshot Lightbox Modal */}
      {selectedReceipt && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          onClick={() => setSelectedReceipt(null)}
        >
          <div 
            className="relative max-h-[90vh] max-w-2xl overflow-hidden rounded-2xl bg-white dark:bg-zinc-900 p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-3 border-b border-slate-100 dark:border-zinc-800">
              <h4 className="font-bold text-xs text-slate-800 dark:text-white flex items-center gap-1.5">
                <Eye className="h-4 w-4 text-indigo-500" /> Payment Confirmation Screenshot
              </h4>
              <button 
                onClick={() => setSelectedReceipt(null)}
                className="h-7 w-7 rounded-full bg-slate-100 dark:bg-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-200 dark:hover:bg-zinc-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3 flex justify-center max-h-[75vh] overflow-auto">
              <img 
                src={selectedReceipt} 
                alt="Enlarged Receipt Screenshot" 
                className="max-h-full max-w-full rounded-xl object-contain shadow"
              />
            </div>
            <div className="p-3 bg-slate-50 dark:bg-zinc-950/60 border-t border-slate-100 dark:border-zinc-800 text-center">
              <a 
                href={selectedReceipt} 
                target="_blank" 
                rel="noreferrer"
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1"
              >
                Open original in new tab <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminPaymentApprovals;
