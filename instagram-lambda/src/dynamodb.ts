import { DynamoDBClient } from "@aws-sdk/client-dynamodb"
import { DynamoDBDocumentClient, GetCommand, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb"
import type { RotationState, SiteNewsArticle } from "./types.js"

const TABLE = process.env.DYNAMODB_NOTICIAS_TABLE ?? "eventos-historicos-noticias"
const STATE_KEY = "__instagram_rotation_state__"

let _client: DynamoDBDocumentClient | null = null

function getClient(): DynamoDBDocumentClient {
  if (_client) return _client
  const raw = new DynamoDBClient({ region: process.env.AWS_REGION ?? "us-east-1" })
  _client = DynamoDBDocumentClient.from(raw, {
    marshallOptions: { removeUndefinedValues: true },
  })
  return _client
}

export async function listRecentNews(limit = 30): Promise<SiteNewsArticle[]> {
  try {
    const result = await getClient().send(
      new QueryCommand({
        TableName: TABLE,
        IndexName: "tipo-data-index",
        KeyConditionExpression: "#tipo = :tipo",
        ExpressionAttributeNames: { "#tipo": "tipo" },
        ExpressionAttributeValues: { ":tipo": "rss" },
        ScanIndexForward: false,
        Limit: limit,
      }),
    )
    return (result.Items as SiteNewsArticle[]) ?? []
  } catch (err) {
    console.error("[dynamodb] listRecentNews:", err)
    return []
  }
}

export async function getRotationState(): Promise<RotationState> {
  const fallback: RotationState = {
    postCounter: 0,
    curiosidadeIndex: 0,
    grandeEventoIndex: 0,
    postedNewsSlugs: [],
  }
  try {
    const result = await getClient().send(new GetCommand({ TableName: TABLE, Key: { slug: STATE_KEY } }))
    if (!result.Item) return fallback
    return {
      postCounter: result.Item.postCounter ?? 0,
      curiosidadeIndex: result.Item.curiosidadeIndex ?? 0,
      grandeEventoIndex: result.Item.grandeEventoIndex ?? 0,
      postedNewsSlugs: result.Item.postedNewsSlugs ?? [],
    }
  } catch (err) {
    console.error("[dynamodb] getRotationState:", err)
    return fallback
  }
}

export async function saveRotationState(state: RotationState): Promise<void> {
  try {
    await getClient().send(
      new PutCommand({
        TableName: TABLE,
        Item: { slug: STATE_KEY, tipo: "instagram-state", ...state },
      }),
    )
  } catch (err) {
    console.error("[dynamodb] saveRotationState:", err)
  }
}
