export interface SiteNewsArticle {
  slug: string
  titulo: string
  descricao: string
  data: string
  categoria: string
  fonte: string
  imagem: string
  tipo: "rss" | "local" | "analysis"
}

export interface Curiosidade {
  id: string
  titulo: string
  slug: string
  descricao: string
  data: string
  categoria: string
  imagem: string
}

export interface GrandeEvento {
  slug: string
  titulo: string
  ano: string
  categoria: string
  hook: string
  heroImagem: string
}

export type ContentKind = "noticia" | "curiosidade" | "grande-evento"

export interface InstagramPost {
  kind: ContentKind
  key: string
  imageUrl: string
  caption: string
}

export interface RotationState {
  postCounter: number
  curiosidadeIndex: number
  grandeEventoIndex: number
  postedNewsSlugs: string[]
}
