import { buildGoogleDashboardData, resolveGoogleConfig } from "@/app/lib/google-ads";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = resolveGoogleConfig(url.searchParams);

  try {
    const data = await buildGoogleDashboardData(config);
    return Response.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha inesperada ao carregar dados.";
    return Response.json({ error: message }, { status: 500 });
  }
}
