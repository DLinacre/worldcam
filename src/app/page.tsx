import { getServerCatalog, getServerProviders } from '@/lib/server-catalog';
import { WorldCamApp } from '@/components/WorldCamApp';

export default function HomePage() {
  const catalog = getServerCatalog();
  const providers = getServerProviders();

  return (
    <WorldCamApp
      initialProviders={providers}
      initialSummary={catalog.summary}
      initialGeneratedAt={catalog.generatedAt}
    />
  );
}
