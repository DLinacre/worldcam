'use client';

import React from 'react';
import { ExternalLink, ShieldCheck, X } from 'lucide-react';
import type { CameraProvider, CoverageSummary } from '@/lib/types';
import { countryFlagEmoji } from '@/lib/catalog';

interface CoverageModalProps {
  summary: CoverageSummary;
  providers: CameraProvider[];
  generatedAt: string;
  onClose: () => void;
  onSelectCountry: (code: string) => void;
}

export function CoverageModal({
  summary,
  providers,
  generatedAt,
  onClose,
  onSelectCountry,
}: CoverageModalProps) {
  const playableTotal =
    summary.totalInPagePlayable ??
    summary.verifiedPlayableFeeds + summary.dynamicLiveFeeds;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="coverage-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-3 backdrop-blur-md sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-slate-900 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 bg-slate-950/80 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 id="coverage-modal-title" className="text-base font-bold text-white">
                Honest Global Coverage, Licences & Source Attribution
              </h2>
              <p className="text-xs text-slate-400">
                Catalog verified {new Date(generatedAt).toUTCString()} · Zero API keys · Zero proxy bypasses
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close coverage report"
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 space-y-6 text-xs">
          {/* Transparent Metrics Distinguishing Live Video vs Periodic Snapshots vs External/Unavailable */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
              <div className="text-[11px] text-slate-400">Total Registered</div>
              <div className="mt-1 text-2xl font-bold text-white">
                {summary.totalRegisteredCameras.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                Pole-deduplicated real GPS
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3.5">
              <div className="text-[11px] text-emerald-300">Live Video Streams</div>
              <div className="mt-1 text-2xl font-bold text-emerald-300">
                {(summary.liveVideoCameras ?? 0).toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-400/80">
                HLS · MP4 · MJPEG · Live Embed
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3.5">
              <div className="text-[11px] text-sky-300">Periodic Snapshots</div>
              <div className="mt-1 text-2xl font-bold text-sky-300">
                {(summary.periodicSnapshotCameras ?? 0).toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-sky-400/80">
                {(summary.staticSnapshotCameras ?? 0).toLocaleString()} static +{' '}
                {summary.dynamicSnapshotCameras ?? summary.dynamicLiveFeeds} dynamic API
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3.5">
              <div className="text-[11px] text-indigo-300">Global Footprint</div>
              <div className="mt-1 text-2xl font-bold text-indigo-300">
                {summary.supportedCountriesCount}
              </div>
              <div className="mt-0.5 text-[11px] text-indigo-400/80">
                Countries · {summary.supportedContinentsCount ?? 7} continents
              </div>
            </div>

            <div className="col-span-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5 sm:col-span-1">
              <div className="text-[11px] text-slate-400">Portal Link / Offline</div>
              <div className="mt-1 text-2xl font-bold text-slate-200">
                {summary.externalLinkOnlyCameras} / {summary.knownUnavailableCameras}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-500">
                {playableTotal.toLocaleString()} playable in-page
              </div>
            </div>
          </div>

          {/* Country Breakdown */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-white">
              Actual Coverage by Country / Territory ({summary.supportedCountriesCount})
            </h3>
            <p className="mb-3 text-slate-400">
              WorldCam excludes paid/keyed aggregators (such as Windy Webcams API and webcamromania.ro) and
              agreement-restricted feeds (such as NYC DOT hotlinking and foto-webcam.eu). Click any country below
              to filter and fly the 3D globe directly there.
            </p>
            <div className="flex flex-wrap gap-2">
              {summary.countries.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => {
                    onSelectCountry(c.code);
                    onClose();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1.5 text-xs text-slate-200 transition hover:border-sky-500"
                >
                  <span>{countryFlagEmoji(c.code)}</span>
                  <span className="font-medium">{c.name}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">
                    {c.count.toLocaleString()}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Complete Legal & Attribution Table */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-white">
              Audited Camera Providers ({providers.length})
            </h3>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="w-full border-collapse text-left text-xs">
                <thead className="bg-slate-950 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Provider / Operator</th>
                    <th className="px-3 py-2.5">Licence & Attribution</th>
                    <th className="px-3 py-2.5">Playback</th>
                    <th className="px-3 py-2.5">Embedding</th>
                    <th className="px-3 py-2.5">Links</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 bg-slate-900/50">
                  {providers.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2.5 align-top">
                        <div className="font-semibold text-slate-100">{p.name}</div>
                        <div className="text-[11px] text-slate-400">
                          {countryFlagEmoji(p.countryCode)} {p.operator}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="font-medium text-slate-200">{p.license}</div>
                        <div className="text-[11px] text-slate-400">{p.attribution}</div>
                      </td>
                      <td className="px-3 py-2.5 align-top font-mono text-[11px] uppercase text-sky-300">
                        {p.playbackTypes.join(', ')}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        {p.embedPermitted ? (
                          <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                            Permitted
                          </span>
                        ) : (
                          <span className="rounded bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                            Official Link Only
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 align-top">
                        <div className="flex flex-col gap-1">
                          <a
                            href={p.website}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                          >
                            Source <ExternalLink className="h-3 w-3" />
                          </a>
                          <a
                            href={p.termsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-slate-400 hover:underline"
                          >
                            Terms <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
