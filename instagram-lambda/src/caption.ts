import type { Curiosidade, GrandeEvento, SiteNewsArticle } from "./types.js"

const BIO_LINK_CTA = "Link na bio: eventoshistoricos.com.br"

function truncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  return `${text.slice(0, maxLen - 1).trimEnd()}…`
}

export function buildCuriosidadeCaption(item: Curiosidade): string {
  return [
    `🧠 ${item.titulo}`,
    "",
    truncate(item.descricao, 900),
    "",
    BIO_LINK_CTA,
    "",
    "#historia #curiosidadeshistoricas #eventoshistoricos",
  ].join("\n")
}

export function buildGrandeEventoCaption(item: GrandeEvento): string {
  return [
    `🏛️ ${item.titulo} (${item.ano})`,
    "",
    truncate(item.hook, 900),
    "",
    BIO_LINK_CTA,
    "",
    "#historia #geopolitica #eventoshistoricos",
  ].join("\n")
}

export function buildNoticiaCaption(item: SiteNewsArticle): string {
  return [
    `🌍 ${item.titulo}`,
    "",
    truncate(item.descricao, 900),
    "",
    `Fonte: ${item.fonte}`,
    BIO_LINK_CTA,
    "",
    "#geopolitica #noticias #eventoshistoricos",
  ].join("\n")
}
