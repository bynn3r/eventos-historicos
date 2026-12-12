import curiosidadesData from "../../eventos-historicos/data/curiosidades.json" with { type: "json" }
import grandesEventosData from "../../eventos-historicos/data/grandes-eventos.json" with { type: "json" }
import { getRotationState, listRecentNews, saveRotationState } from "./dynamodb.js"
import { buildCuriosidadeCaption, buildGrandeEventoCaption, buildNoticiaCaption } from "./caption.js"
import type { Curiosidade, GrandeEvento, InstagramPost } from "./types.js"

const SITE_URL = process.env.SITE_URL ?? "https://eventoshistoricos.com.br"
const ROTATION = ["noticia", "curiosidade", "noticia", "grande-evento"] as const
const MAX_POSTED_NEWS = 100

function toAbsoluteUrl(path: string): string {
  return path.startsWith("http") ? path : `${SITE_URL}${path}`
}

export async function pickNextContent(): Promise<InstagramPost | null> {
  const state = await getRotationState()
  const kind = ROTATION[state.postCounter % ROTATION.length]

  let post: InstagramPost | null = null

  if (kind === "curiosidade") {
    const list = curiosidadesData as Curiosidade[]
    const item = list[state.curiosidadeIndex % list.length]
    post = {
      kind: "curiosidade",
      key: item.slug,
      imageUrl: toAbsoluteUrl(item.imagem),
      caption: buildCuriosidadeCaption(item),
    }
    state.curiosidadeIndex += 1
  } else if (kind === "grande-evento") {
    const list = grandesEventosData as GrandeEvento[]
    const item = list[state.grandeEventoIndex % list.length]
    post = {
      kind: "grande-evento",
      key: item.slug,
      imageUrl: toAbsoluteUrl(item.heroImagem),
      caption: buildGrandeEventoCaption(item),
    }
    state.grandeEventoIndex += 1
  } else {
    const news = await listRecentNews(30)
    const unposted = news.find((n) => n.imagem && !state.postedNewsSlugs.includes(n.slug))
    if (unposted) {
      post = {
        kind: "noticia",
        key: unposted.slug,
        imageUrl: toAbsoluteUrl(unposted.imagem),
        caption: buildNoticiaCaption(unposted),
      }
      state.postedNewsSlugs = [unposted.slug, ...state.postedNewsSlugs].slice(0, MAX_POSTED_NEWS)
    }
  }

  state.postCounter += 1
  await saveRotationState(state)
  return post
}
