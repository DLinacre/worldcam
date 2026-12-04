import Link from 'next/link';
import { Globe2, WifiOff } from 'lucide-react';

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-slate-100">
      <div className="rounded-full bg-amber-500/15 p-4 text-amber-400">
        <WifiOff className="h-10 w-10" />
      </div>
      <h1 className="mt-4 text-2xl font-bold">You Are Currently Offline</h1>
      <p className="mt-2 max-w-md text-sm text-slate-400">
        WorldCam’s app shell and cached camera metadata work offline, while live HLS, MJPEG, MP4,
        and snapshot camera feeds require an active internet connection.
      </p>
      <Link
        href="/"
        className="mt-6 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-sky-400"
      >
        <Globe2 className="h-4 w-4" />
        Open Cached WorldCam Explorer
      </Link>
    </main>
  );
}
