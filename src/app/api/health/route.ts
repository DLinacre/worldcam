import { NextResponse } from 'next/server';
import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';

export async function GET() {
  const catalog = getServerCatalog();
  const providers = getServerProviders();

  return NextResponse.json({
    status: 'ok',
    service: 'worldcam',
    freeForever: true,
    requiresApiKey: false,
    generatedAt: catalog.generatedAt,
    version: catalog.version,
    summary: {
      totalRegisteredCameras: catalog.summary.totalRegisteredCameras,
      verifiedPlayableFeeds: catalog.summary.verifiedPlayableFeeds,
      dynamicLiveFeeds: catalog.summary.dynamicLiveFeeds,
      externalLinkOnlyCameras: catalog.summary.externalLinkOnlyCameras,
      knownUnavailableCameras: catalog.summary.knownUnavailableCameras,
      supportedCountriesCount: catalog.summary.supportedCountriesCount,
      verifiedProvidersCount: providers.length,
    },
  });
}
