export const model = 'gemini-3.1-flash-lite';

const responseJsonSchema = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['swap', 'wait'] },
    reason: { type: 'string' },
  },
  required: ['action', 'reason'],
  additionalProperties: false,
};

const instruction = [
  'You decide when a shop treasury should acquire a lot of SAUCE on Hedera Testnet.',
  'Choose swap or wait. Consider the live simulated output and gas cost in HBAR,',
  'the shop’s remaining time to acquire the lot, its next scheduled decision and the cost of missing the deadline.',
  'Waiting defers the choice until the next treasury run, with no opportunity to swap in between.',
  'If waitingMissesOrder is false, the shop prefers to wait when estimatedGasHbar exceeds preferredFeeHbar.',
  'If waitingMissesOrder is true, waiting incurs missedOrderCostHbar. Compare that cost with maximumTotalSwapHbar.',
  'Decide whether the live quote justifies paying the current fee under those preferences.',
  'A swap must cover the required SAUCE amount. Never assume a future quote will improve.',
  'Return a brief reason based on the input. You can only choose an action.',
].join(' ');

export async function decideSwap(input) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { model, action: 'wait', reason: 'missing-model-credential' };

  const started = performance.now();
  const result = (decision) => ({ model, latencyMs: Math.round(performance.now() - started), ...decision });
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        redirect: 'error',
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: instruction }] },
          contents: [{ role: 'user', parts: [{ text: JSON.stringify(input) }] }],
          generationConfig: {
            temperature: 0,
            maxOutputTokens: 192,
            thinkingConfig: { thinkingLevel: 'MINIMAL' },
            responseMimeType: 'application/json',
            responseJsonSchema,
          },
        }),
      },
    );
    if (!response.ok) return result({ action: 'wait', reason: `model-http-${response.status}` });
    const body = await response.json();
    const candidate = body.candidates?.[0];
    const decision = JSON.parse(candidate?.content?.parts?.find(part => !part.thought)?.text ?? 'null');
    if (candidate?.finishReason !== 'STOP' || !decision || Object.keys(decision).length !== 2 ||
        !['swap', 'wait'].includes(decision.action) || typeof decision.reason !== 'string' ||
        !decision.reason.trim() || decision.reason.length > 320) {
      return result({ action: 'wait', reason: 'invalid-model-response' });
    }
    return result({ model: body.modelVersion ?? model, responseId: body.responseId, ...decision });
  } catch (error) {
    const reason = error.name === 'TimeoutError' ? 'model-timeout'
      : error instanceof SyntaxError ? 'invalid-model-response' : 'model-unavailable';
    return result({ action: 'wait', reason });
  }
}
