import { fetchAdPreview } from "@/app/lib/meta";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const adId = url.searchParams.get("adId");

  if (!adId) {
    return Response.json({ error: "adId é obrigatório." }, { status: 400 });
  }

  try {
    const html = await fetchAdPreview(adId);
    return Response.json({ html });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Falha ao carregar prévia do anúncio.";
    return Response.json({ error: message }, { status: 500 });
  }
}
