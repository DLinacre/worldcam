'use client';

import React from 'react';
import { ExternalLink, MapPin, ShieldCheck, X } from 'lucide-react';
import type { CameraProvider, CoverageSummary, RegionPreset } from '@/lib/types';
import { countryFlagEmoji, formatDistanceKm } from '@/lib/catalog';

interface CoverageModalProps {
  summary: CoverageSummary;
  providers: CameraProvider[];
  generatedAt: string;
  onClose: () => void;
  onSelectCountry: (code: string) => void;
  onSelectPreset?: (preset: RegionPreset) => void;
}

export function CoverageModal({
  summary,
  providers,
  generatedAt,
  onClose,
  onSelectCountry,
  onSelectPreset,
}: CoverageModalProps) {
  const playableTotal =
    summary.totalInPagePlayable ??
    summary.verifiedPlayableFeeds + summary.dynamicLiveFeeds;
  const refreshingClips = summary.refreshingClipCameras ?? 0;
  const uk = summary.ukCoverage;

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
                Honest UK, Regional &amp; Global Coverage, Licences &amp; Source Attribution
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
          {/* Transparent Metrics Distinguishing Live Video vs Refreshing Video Clips vs Periodic Snapshots vs External/Unavailable */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[11px] text-slate-400">Total Registered</div>
              <div className="mt-1 text-xl font-bold text-white">
                {summary.totalRegisteredCameras.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                Pole-deduplicated real GPS
              </div>
            </div>

            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
              <div className="text-[11px] text-emerald-300">Live Video Streams</div>
              <div className="mt-1 text-xl font-bold text-emerald-300">
                {(summary.liveVideoCameras ?? 0).toLocaleString()}
              </div>
              <div className="mt-0.5 text-[10px] text-emerald-400/80">
                HLS · MJPEG · Live Embed
              </div>
            </div>

            <div className="rounded-xl border border-purple-500/30 bg-purple-950/20 p-3">
              <div className="text-[11px] text-purple-300">Video Clips</div>
              <div className="mt-1 text-xl font-bold text-purple-300">
                {refreshingClips.toLocaleString()}
              </div>
              <div className="mt-0.5 text-[10px] text-purple-400/80">
                {typeof summary.autoRefreshingClipCameras === 'number'
                  ? `${summary.autoRefreshingClipCameras.toLocaleString()} refreshing · ${(summary.loopingClipCameras ?? 0).toLocaleString()} looping`
                  : 'Periodic MP4 video clips'}
              </div>
            </div>

            <div className="rounded-xl border border-sky-500/30 bg-sky-950/20 p-3">
              <div className="text-[11px] text-sky-300">Periodic Snapshots</div>
              <div className="mt-1 text-xl font-bold text-sky-300">
                {(summary.periodicSnapshotCameras ?? 0).toLocaleString()}
              </div>
              <div className="mt-0.5 text-[10px] text-sky-400/80">
                {(summary.staticSnapshotCameras ?? 0).toLocaleString()} static +{' '}
                {summary.dynamicSnapshotCameras ?? summary.dynamicLiveFeeds} dynamic
              </div>
            </div>

            <div className="rounded-xl border border-indigo-500/30 bg-indigo-950/20 p-3">
              <div className="text-[11px] text-indigo-300">Global Footprint</div>
              <div className="mt-1 text-xl font-bold text-indigo-300">
                {summary.supportedCountriesCount}
              </div>
              <div className="mt-0.5 text-[10px] text-indigo-400/80">
                Countries · {summary.supportedContinentsCount ?? 7} continents
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3">
              <div className="text-[11px] text-slate-400">Portal Link / Offline</div>
              <div className="mt-1 text-xl font-bold text-slate-200">
                {summary.externalLinkOnlyCameras} / {summary.knownUnavailableCameras}
              </div>
              <div className="mt-0.5 text-[10px] text-slate-500">
                {playableTotal.toLocaleString()} playable in-page
              </div>
            </div>
          </div>

          {/* 6-Tier Playback Verification Breakdown */}
          {summary.verificationBreakdown && (
            <div
              data-testid="coverage-verification-breakdown"
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5"
            >
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Playback Verification Evidence Tiers (Never Claimed from Thumbnail/oEmbed Alone)
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-2.5 py-1.5">
                  <div className="text-[10px] text-emerald-300">Continuous Live</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.continuousLiveVerified.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-teal-500/30 bg-teal-950/20 px-2.5 py-1.5">
                  <div className="text-[10px] text-teal-300">Playback Verified</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.playbackVerified.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-sky-500/30 bg-sky-950/20 px-2.5 py-1.5">
                  <div className="text-[10px] text-sky-300">Player Loaded</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.playerLoadedOnly.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-indigo-500/30 bg-indigo-950/20 px-2.5 py-1.5">
                  <div className="text-[10px] text-indigo-300">Embed Permitted</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.embedPermittedOnly.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-300">Thumbnail Verified</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.thumbnailVerifiedOnly.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-700 bg-slate-900/70 px-2.5 py-1.5">
                  <div className="text-[10px] text-slate-400">Metadata Verified</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.metadataVerifiedOnly.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-lg border border-rose-500/20 bg-rose-950/20 px-2.5 py-1.5">
                  <div className="text-[10px] text-rose-300">Unavailable</div>
                  <div className="text-sm font-bold text-white">
                    {summary.verificationBreakdown.unverified.toLocaleString()}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* UK, England, Yorkshire & Barnsley Regional Coverage Breakdown */}
          {uk && (
            <div className="rounded-2xl border border-emerald-500/30 bg-slate-950/70 p-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="flex items-center gap-1.5 text-sm font-bold text-white">
                    <MapPin className="h-4 w-4 text-emerald-400" />
                    <span>
                      United Kingdom, England, Yorkshire &amp; Barnsley Coverage ({uk.totalUkPlayable.toLocaleString()}{' '}
                      in-page playable / {uk.totalUkRegistered.toLocaleString()} catalogued)
                    </span>
                  </h3>
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {uk.totalUkLiveVideo} continuous live video
                    {(uk.totalUkEmbedPermitted ?? 0) > 0
                      ? ` · ${uk.totalUkEmbedPermitted} embed-permitted players`
                      : ''} · {uk.totalUkRefreshingClips} refreshing MP4 video clips ·{' '}
                    {uk.totalUkSnapshots} periodic open-data snapshots · {uk.totalUkExternalOnly} official
                    external links (National Highways M1/M18, Farson Digital Penistone, Traffic Scotland).
                  </p>
                </div>

                {onSelectPreset && (
                  <div className="flex flex-wrap gap-1.5">
                    {(['barnsley', 'yorkshire', 'england', 'uk'] as RegionPreset[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          onSelectPreset(p);
                          onClose();
                        }}
                        className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                      >
                        {p === 'barnsley'
                          ? 'Barnsley (50 km)'
                          : p === 'yorkshire'
                          ? 'Yorkshire'
                          : p === 'england'
                          ? 'England'
                          : 'All UK'}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Proximity Rings from Barnsley */}
              <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-200">
                    Proximity from Barnsley Town Centre (53.5526°N, 1.4797°W)
                  </span>
                  {uk.nearestPlayableToBarnsleyName && uk.nearestPlayableToBarnsleyKm !== null && (
                    <span className="text-[11px] text-emerald-300">
                      Nearest In-Page Playable:{' '}
                      <strong>{uk.nearestPlayableToBarnsleyName}</strong> (
                      {formatDistanceKm(uk.nearestPlayableToBarnsleyKm)})
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-5 gap-2 text-center">
                  {uk.proximityFromBarnsley.map((ring) => (
                    <div
                      key={ring.radiusKm}
                      className="rounded-lg border border-slate-800 bg-slate-950/80 p-2"
                    >
                      <div className="text-[10px] font-medium text-slate-400">
                        ≤ {ring.radiusKm} km
                      </div>
                      <div className="mt-0.5 text-sm font-bold text-emerald-300">
                        {ring.playable} playable
                      </div>
                      <div className="text-[10px] text-slate-500">{ring.total} total</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* UK Nations, Yorkshire Sub-Regions & English Regions */}
              <div className="grid gap-3 md:grid-cols-3">
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <div className="mb-1.5 font-semibold text-slate-200">
                    UK Nations ({uk.nations.length})
                  </div>
                  <div className="space-y-1">
                    {uk.nations.map((n) => (
                      <div key={n.name} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{n.name}</span>
                        <span className="font-mono text-emerald-300">
                          {n.playable} playable / {n.total}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <div className="mb-1.5 font-semibold text-slate-200">
                    Yorkshire Sub-Regions ({uk.yorkshireSubRegions.length})
                  </div>
                  <div className="space-y-1">
                    {uk.yorkshireSubRegions.map((s) => (
                      <div key={s.name} className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-300">{s.name}</span>
                        <span className="font-mono text-sky-300">
                          {s.playable} playable / {s.total}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3">
                  <div className="mb-1.5 font-semibold text-slate-200">
                    English Regions ({uk.englishRegions.length} of 9)
                  </div>
                  <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
                    {uk.englishRegions.map((r) => (
                      <div key={r.name} className="flex items-center justify-between text-[11px]">
                        <span className="truncate text-slate-300">{r.name}</span>
                        <span className="shrink-0 font-mono text-emerald-300">
                          {r.playable} / {r.total}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Country Breakdown */}
          <div>
            <h3 className="mb-2 text-sm font-semibold text-white">
              Actual Coverage by Country / Territory ({summary.supportedCountriesCount})
            </h3>
            <p className="mb-3 text-slate-400">
              WorldCam excludes paid/keyed aggregators (such as Windy Webcams API, paid NYMR members-only streams,
              and webcamromania.ro), email-gated feeds, plain-HTTP mixed-content sources, and agreement-restricted
              hotlinks (such as National Highways raw stills and NYC DOT). Click any country below to filter and
              fly the 3D globe directly there.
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
                    <th className="px-3 py-2.5">Licence &amp; Attribution</th>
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
