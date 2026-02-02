const WSOL_MINT = 'So11111111111111111111111111111111111111112';

interface QuoteResponse {
  inputMint: string;
  outputMint: string;
  inAmount: string;
  outAmount: string;
  otherAmountThreshold: string;
  swapMode: string;
  slippageBps: number;
  routePlan: any[];
}

export async function getJupiterQuote(
  inputMint: string,
  outputMint: string,
  amount: string,
  slippageBps: number = 50
): Promise<QuoteResponse> {
  const jupiterUrl = process.env.JUPITER_API_URL || 'https://quote-api.jup.ag/v6';
  const params = new URLSearchParams({
    inputMint,
    outputMint,
    amount,
    slippageBps: slippageBps.toString(),
    restrictIntermediateTokens: 'true',
  });

  const res = await fetch(`${jupiterUrl}/quote?${params}`);
  if (!res.ok) throw new Error(`Jupiter quote failed: ${res.statusText}`);
  return res.json();
}

export async function getJupiterSwapTransaction(
  quoteResponse: QuoteResponse,
  userPublicKey: string
): Promise<string> {
  const jupiterUrl = process.env.JUPITER_API_URL || 'https://quote-api.jup.ag/v6';
  const res = await fetch(`${jupiterUrl}/swap`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      quoteResponse,
      userPublicKey,
      wrapAndUnwrapSol: true,
      dynamicComputeUnitLimit: true,
      prioritizationFeeLamports: 'auto',
    }),
  });

  if (!res.ok) throw new Error(`Jupiter swap failed: ${res.statusText}`);
  const data = await res.json();
  return data.swapTransaction; // base64 encoded
}

export async function buildBuyTransaction(
  tokenMint: string,
  walletAddress: string,
  solAmount: string,
  slippageBps?: number
) {
  const amountLamports = Math.floor(parseFloat(solAmount) * 1e9).toString();
  const quote = await getJupiterQuote(WSOL_MINT, tokenMint, amountLamports, slippageBps);
  return getJupiterSwapTransaction(quote, walletAddress);
}

export async function buildSellTransaction(
  tokenMint: string,
  walletAddress: string,
  tokenAmount: string,
  slippageBps?: number
) {
  const quote = await getJupiterQuote(tokenMint, WSOL_MINT, tokenAmount, slippageBps);
  return getJupiterSwapTransaction(quote, walletAddress);
}
