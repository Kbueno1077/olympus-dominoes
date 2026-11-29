import { ablyTokenOptions, handleAblyTokenRequest } from "@/lib/ably/token";

export function OPTIONS(req: Request) {
  return ablyTokenOptions(req);
}

export async function POST(req: Request) {
  return handleAblyTokenRequest(req);
}

/** Ably's authUrl defaults to GET; the app should set authMethod: "POST". */
export async function GET(req: Request) {
  return handleAblyTokenRequest(req);
}
