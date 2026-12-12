const GRAPH_API_BASE = "https://graph.facebook.com/v21.0"

export interface PublishResult {
  success: boolean
  postId?: string
  error?: string
}

interface GraphErrorBody {
  error?: { message: string }
}

export async function publishToInstagram(
  igUserId: string,
  accessToken: string,
  imageUrl: string,
  caption: string,
): Promise<PublishResult> {
  try {
    const containerRes = await fetch(`${GRAPH_API_BASE}/${igUserId}/media`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ image_url: imageUrl, caption, access_token: accessToken }),
      signal: AbortSignal.timeout(20000),
    })
    const containerData = (await containerRes.json()) as { id?: string } & GraphErrorBody
    if (!containerRes.ok || !containerData.id) {
      return { success: false, error: containerData.error?.message ?? "falha ao criar container de mídia" }
    }

    const publishRes = await fetch(`${GRAPH_API_BASE}/${igUserId}/media_publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ creation_id: containerData.id, access_token: accessToken }),
      signal: AbortSignal.timeout(20000),
    })
    const publishData = (await publishRes.json()) as { id?: string } & GraphErrorBody
    if (!publishRes.ok || !publishData.id) {
      return { success: false, error: publishData.error?.message ?? "falha ao publicar mídia" }
    }

    return { success: true, postId: publishData.id }
  } catch (err) {
    return { success: false, error: String(err) }
  }
}
