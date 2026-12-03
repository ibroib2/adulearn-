import React, { useState } from 'react';
import { Download, WifiOff, X } from 'lucide-react';
import { usePWAInstall, useOnlineStatus } from '../hooks/usePWAInstall';

/** Install button: native prompt on Chrome/Edge/Android, instructions on iOS Safari. Hidden once installed. */
export function PWAInstallButton({ className = '' }: { className?: string }) {
  const { canInstall, installed, isIOS, install } = usePWAInstall();
  const [showIOS, setShowIOS] = useState(false);
  if (installed || (!canInstall && !isIOS)) return null;
  return (
    <>
      <button
        onClick={() => (canInstall ? install() : setShowIOS(true))}
        className={`inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 ${className}`}
      >
        <Download className="h-4 w-4" /> Install app
      </button>
      {showIOS && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowIOS(false)}>
          <div className="relative max-w-sm rounded-2xl bg-white p-5 text-sm text-slate-700 dark:bg-zinc-900 dark:text-zinc-200" onClick={e => e.stopPropagation()}>
            <button className="absolute right-3 top-3" onClick={() => setShowIOS(false)} aria-label="Close"><X className="h-4 w-4" /></button>
            <p className="font-semibold">Install AduLearn on iPhone / iPad</p>
            <p className="mt-2">In Safari tap the <b>Share</b> icon, then <b>Add to Home Screen</b>.</p>
          </div>
        </div>
      )}
    </>
  );
}

/** Banner shown while the device is offline. */
export function OfflineIndicator() {
  const online = useOnlineStatus();
  if (online) return null;
  return (
    <div className="fixed bottom-3 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-amber-500 px-4 py-2 text-xs font-semibold text-white shadow-lg">
      <WifiOff className="h-4 w-4" /> You're offline — changes will sync when you reconnect.
    </div>
  );
}
