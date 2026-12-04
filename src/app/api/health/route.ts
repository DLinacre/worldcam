import { NextResponse } from 'next/server';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';

export async function GET() {
  const catalog = getServerCatalog();
  const providers = getServerProviders();

  return NextResponse.json(
    {
      status: 'ok',
      service: 'worldcam',
      requiresApiKey: false,
      keylessPublicAccess: true,
      generatedAt: catalog.generatedAt,
      version: catalog.version,
      summary: {
        totalRegisteredCameras: catalog.summary.totalRegisteredCameras,
        totalInPagePlayable: catalog.summary.totalInPagePlayable,
        verifiedPlayableFeeds: catalog.summary.verifiedPlayableFeeds,
        dynamicLiveFeeds: catalog.summary.dynamicLiveFeeds,
        liveVideoCameras: catalog.summary.liveVideoCameras,
        embedPermittedCameras: catalog.summary.embedPermittedCameras ?? 0,
        refreshingClipCameras: catalog.summary.refreshingClipCameras ?? 0,
        autoRefreshingClipCameras: catalog.summary.autoRefreshingClipCameras ?? 0,
        loopingClipCameras: catalog.summary.loopingClipCameras ?? 0,
        periodicSnapshotCameras: catalog.summary.periodicSnapshotCameras,
        staticSnapshotCameras: catalog.summary.staticSnapshotCameras,
        dynamicSnapshotCameras: catalog.summary.dynamicSnapshotCameras,
        externalLinkOnlyCameras: catalog.summary.externalLinkOnlyCameras,
        knownUnavailableCameras: catalog.summary.knownUnavailableCameras,
        verificationBreakdown: catalog.summary.verificationBreakdown ?? null,
        supportedCountriesCount: catalog.summary.supportedCountriesCount,
        supportedContinentsCount: catalog.summary.supportedContinentsCount,
        verifiedProvidersCount: providers.length,
        ukCoverage: catalog.summary.ukCoverage ?? null,
      },
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=60, stale-while-revalidate=300',
      },
    }
  );
}
