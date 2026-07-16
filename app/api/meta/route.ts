import { buildDashboardData, resolveRequestConfig } from "@/app/lib/meta";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = resolveRequestConfig(url.searchParams);

  try {
    const data = await buildDashboardData(config);
    return Response.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha inesperada ao carregar dados.";
    return Response.json({ error: message }, { status: 500 });
  }
}
