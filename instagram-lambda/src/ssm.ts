import { SSMClient, GetParameterCommand } from "@aws-sdk/client-ssm"

let cachedToken: string | null = null

export async function getAccessToken(): Promise<string | null> {
  if (cachedToken) return cachedToken
  try {
    const client = new SSMClient({ region: process.env.AWS_REGION ?? "us-east-1" })
    const name = process.env.INSTAGRAM_TOKEN_PARAM ?? "eventos-historicos-instagram-access-token"
    const result = await client.send(new GetParameterCommand({ Name: name, WithDecryption: true }))
    cachedToken = result.Parameter?.Value ?? null
    return cachedToken
  } catch (err) {
    console.error("[ssm] erro ao buscar access token:", err)
    return null
  }
}
