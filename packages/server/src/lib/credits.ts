import {
  SUPPORTED_CHAT_MODELS,
  findSupportedChatModel,
  type ModelPricing
} from "@mantis/shared"
import type {LanguageModelUsage} from "ai";



type CalculateCreditsUsageParams = {
  provider: string;
  model: string;
  usage: LanguageModelUsage;
};

type BillableUsage = {
  creditsUsed: number;
};

type TokenCount = {
  inputTokens: number;
  outputTokens: number;
};

const TOKENS_PER_MILLION = 1_000_000;

const INR_PER_USD = 90;
const INR_PER_CREDIT = 0.90;


function getTokenCount(usage: LanguageModelUsage): TokenCount {
  const inputTokens = usage.inputTokens;
  const outputTokens = usage.outputTokens;

  if (inputTokens === undefined || outputTokens === undefined) {
    throw new Error("Input or output token count is undefined");
  }

  return {
    inputTokens,
    outputTokens
  };
};

function getModelPricing(provider: string, model: string): ModelPricing {
  const supportedModel = findSupportedChatModel(model);
  if (!supportedModel || supportedModel.provider !== provider) {
    if(!SUPPORTED_CHAT_MODELS.some((m) => m.provider === provider)){
      throw new Error(`Model ${model} is not supported for provider ${provider}`);
    }
    throw new Error(`Model ${model} is not supported`);
  }
  return supportedModel.pricing;
};


function estimateCostInInr({inputTokens, outputTokens}: TokenCount, pricing: ModelPricing) {
  return (
    (inputTokens * pricing.inputUsdPerMillionToken + 
    outputTokens * pricing.outputUsdPerMillionToken) /TOKENS_PER_MILLION * INR_PER_USD
  );
};

function convertInrToCredits(estimatedCostInr: number) {
  if(estimatedCostInr <= 0){
    return 0;
  }

  return Math.max(1, Math.ceil( estimatedCostInr / INR_PER_CREDIT));
}

export function calculateCreditsUsage({
  provider,
  model,
  usage
}: CalculateCreditsUsageParams): BillableUsage {
  const tokenCount = getTokenCount(usage);
  const pricing = getModelPricing(provider, model);
  const estimatedCostInr = estimateCostInInr(tokenCount, pricing);
  const creditsUsed = convertInrToCredits(estimatedCostInr);

  return {
    creditsUsed
  };
}