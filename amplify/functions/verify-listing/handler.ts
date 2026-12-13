// verify-listing Lambda — Amplify Gen 2 Function.
// Exposed to the app as the `verifyListing` GraphQL query (see
// amplify/data/resource.ts). Re-scores a pasted listing on the server
// with the same rules as the browser (scoring.ts) and returns the
// verdict. The rule score is the verdict — always.
//
// Optional Bedrock summary: if the Amplify app sets the
// BEDROCK_MODEL_ID environment variable (Park step: enable model access
// for a text model in the Bedrock console first, then set the env var in
// the Amplify console), the handler also asks Bedrock for a 1–2 sentence
// plain-language explanation of the result. Without the env var the
// Bedrock branch is skipped entirely and aiSummary is null — the
// function works with zero keys, zero model access, and zero extra cost
// beyond the Lambda free tier. A Bedrock failure never fails the query:
// it is caught and aiSummary stays null.
import type { Schema } from "../../data/resource";
import { parseListingServer, scoreServer } from "./scoring";

export const handler: Schema["verifyListing"]["functionHandler"] = async (event) => {
  const text = event.arguments.text ?? "";
  const neighborhoodId = event.arguments.neighborhoodId ?? "manhattan";
  const parsed = parseListingServer(text);
  const result = scoreServer(parsed, neighborhoodId);

  let aiSummary: string | null = null;
  const modelId = process.env.BEDROCK_MODEL_ID;
  if (modelId) {
    try {
      // Lazy import: the SDK is only loaded when Bedrock is configured,
      // so the function runs fine without it.
      const { BedrockRuntimeClient, ConverseCommand } = await import("@aws-sdk/client-bedrock-runtime");
      const client = new BedrockRuntimeClient({});
      const response = await client.send(
        new ConverseCommand({
          modelId,
          messages: [
            {
              role: "user",
              content: [
                {
                  text:
                    `A rental listing scored ${result.score}/100 (${result.verdict}) by fixed rules. ` +
                    `Server summary: ${result.summary} ` +
                    `In one or two plain sentences, explain what the renter should do next. ` +
                    `Do not invent facts about the listing beyond this summary. Do not change the score or verdict.`,
                },
              ],
            },
          ],
          inferenceConfig: { maxTokens: 200, temperature: 0.2 },
        })
      );
      const parts = response.output?.message?.content ?? [];
      const firstText = parts.map((p) => p.text ?? "").join("").trim();
      if (firstText) aiSummary = firstText;
    } catch {
      aiSummary = null; // Bedrock unavailable — the rule verdict still stands.
    }
  }

  return {
    score: result.score,
    verdict: result.verdict,
    redFlags: result.redCount,
    amberFlags: result.amberCount,
    firstMonth: result.firstMonth,
    summary: result.summary,
    aiSummary,
    serverCheckedAt: new Date().toISOString(),
  };
};
