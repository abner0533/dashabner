import { buildCreativeLibrary, resolveCreativeConfig } from "@/app/lib/meta";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const config = resolveCreativeConfig(url.searchParams);

  try {
    const data = await buildCreativeLibrary(config);
    return Response.json(data);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha inesperada ao carregar criativos.";
    return Response.json({ error: message }, { status: 500 });
  }
}
