import { ZoneDetailPage } from "@/components/ZoneDetailPage";

export default async function ZoneDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <ZoneDetailPage zoneId={decodeURIComponent(id)} />;
}
