function createLimiter(concurrency: number) {
  let active = 0
  const queue: Array<() => void> = []
  const runNext = () => {
    if (active >= concurrency || queue.length === 0) return
    active++
    const run = queue.shift()
    run?.()
  }
  return function limit<T>(fn: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      queue.push(() => {
        fn().then(resolve, reject).finally(() => { active--; runNext() })
      })
      runNext()
    })
  }
}

const googleLimit = createLimiter(8)

const OPENAI_API_URL = "https://api.openai.com/v1/chat/completions"
const OPENAI_MODEL = process.env.OPENAI_EDITORIAL_MODEL || "gpt-4o-mini"

function splitIntoChunks(text: string, maxLen = 480): string[] {
  if (text.length <= maxLen) return [text]
  const chunks: string[] = []
  const sentences = text.split(/(?<=[.!?])\s+/)
  let current = ""
  for (const sentence of sentences) {
    const next = current ? `${current} ${sentence}` : sentence
    if (next.length <= maxLen) {
      current = next
    } else {
      if (current) chunks.push(current)
      current = sentence.length > maxLen ? sentence.slice(0, maxLen) : sentence
    }
  }
  if (current) chunks.push(current)
  return chunks
}

async function translateWithDeepL(text: string, apiKey: string): Promise<string> {
  const apiUrl = apiKey.endsWith(":fx")
    ? "https://api-free.deepl.com/v2/translate"
    : "https://api.deepl.com/v2/translate"
  const res = await fetch(apiUrl, {
    method: "POST",
    headers: { Authorization: `DeepL-Auth-Key ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ text: [text], target_lang: "PT-BR" }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) return text
  const data = (await res.json()) as { translations?: Array<{ text: string }> }
  return data.translations?.[0]?.text || text
}

async function translateChunkWithGoogle(chunk: string): Promise<string | null> {
  return googleLimit(async () => {
    try {
      const url = new URL("https://translate.googleapis.com/translate_a/single")
      url.searchParams.set("client", "gtx")
      url.searchParams.set("sl", "en")
      url.searchParams.set("tl", "pt")
      url.searchParams.set("dt", "t")
      url.searchParams.set("q", chunk)
      const res = await fetch(url.toString(), {
        signal: AbortSignal.timeout(3500),
        headers: { "User-Agent": "Mozilla/5.0" },
      })
      if (!res.ok) return null
      const data = (await res.json()) as unknown
      const segments = Array.isArray(data) ? data[0] : null
      if (!Array.isArray(segments) || segments.length === 0) return null
      return segments.map((s: unknown) => (Array.isArray(s) ? s[0] ?? "" : "")).join("").trim() || null
    } catch {
      return null
    }
  })
}

async function translateWithGoogle(text: string): Promise<string | null> {
  const paragraphs = text.split(/\n\s*\n/)
  const results: string[] = []
  for (const paragraph of paragraphs) {
    const chunks = paragraph.length <= 4500 ? [paragraph] : splitIntoChunks(paragraph, 4500)
    const translated: string[] = []
    for (const chunk of chunks) {
      const result = await translateChunkWithGoogle(chunk)
      if (!result) return null
      translated.push(result)
    }
    results.push(translated.join(" "))
  }
  return results.join("\n\n")
}

// Último recurso quando DeepL não está configurada e o endpoint não-oficial
// do Google falha/é limitado. Diferente do MyMemory (que traduzia em pedaços
// de até 480 caracteres cortados por frase, perdendo contexto entre frases),
// manda o texto inteiro de uma vez — o contexto completo do artigo produz
// uma tradução bem mais natural que tradução frase a frase.
async function translateWithOpenAI(text: string): Promise<string> {
  const apiKey = process.env.OPENAI_API_KEY
  if (!apiKey) return text
  try {
    const res = await fetch(OPENAI_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        temperature: 0.2,
        messages: [
          {
            role: "system",
            content:
              "Você traduz textos jornalísticos do inglês para português do Brasil. Traduza fielmente, sem adicionar, remover ou reinterpretar informações. Preserve nomes próprios, números, datas e citações exatamente como estão no original. Mantenha o tom jornalístico e a divisão em parágrafos do texto original. Responda apenas com a tradução, sem comentários nem explicações.",
          },
          { role: "user", content: text },
        ],
      }),
      signal: AbortSignal.timeout(20000),
    })
    if (!res.ok) return text
    const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
    return data.choices?.[0]?.message?.content?.trim() || text
  } catch {
    return text
  }
}

const translationCache = new Map<string, Promise<string>>()

export async function translateToPortuguese(text: string): Promise<string> {
  if (!text.trim()) return text
  const cacheKey = text.slice(0, 250)
  const cached = translationCache.get(cacheKey)
  if (cached !== undefined) return cached

  const pending = (async (): Promise<string> => {
    try {
      const deeplKey = process.env.DEEPL_API_KEY
      if (deeplKey) return await translateWithDeepL(text, deeplKey)
      const googleResult = await translateWithGoogle(text)
      if (googleResult) return googleResult
      return await translateWithOpenAI(text)
    } catch {
      return text
    }
  })()

  translationCache.set(cacheKey, pending)
  return pending
}
