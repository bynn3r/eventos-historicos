import { pickNextContent } from "./content.js"
import { publishToInstagram } from "./instagram.js"
import { getAccessToken } from "./ssm.js"

export const handler = async () => {
  const post = await pickNextContent()
  if (!post) {
    console.log("[instagram] nenhum conteúdo disponível para publicar nesta rodada")
    return { statusCode: 200, body: JSON.stringify({ ok: true, skipped: true }) }
  }

  const igUserId = process.env.IG_USER_ID
  if (!igUserId) {
    console.error("[instagram] variável IG_USER_ID não configurada")
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: "IG_USER_ID não configurado" }) }
  }

  const accessToken = await getAccessToken()
  if (!accessToken) {
    console.error("[instagram] access token não encontrado no SSM")
    return { statusCode: 500, body: JSON.stringify({ ok: false, error: "access token não encontrado" }) }
  }

  const result = await publishToInstagram(igUserId, accessToken, post.imageUrl, post.caption)

  if (result.success) {
    console.log(`[instagram] publicado: ${post.kind} "${post.key}" -> post ${result.postId}`)
  } else {
    console.error(`[instagram] falha ao publicar ${post.kind} "${post.key}": ${result.error}`)
  }

  return {
    statusCode: result.success ? 200 : 500,
    body: JSON.stringify({
      ok: result.success,
      kind: post.kind,
      key: post.key,
      postId: result.postId,
      error: result.error,
    }),
  }
}
