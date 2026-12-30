import { createPolar } from "@polar-sh/sdk/2026-10";

type PolarServer = "production" | "sandbox";

function getRequiredEnvVar(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Environment variable ${name} is not set`);
  }
  return value;
}
export function getPolarAccessToken(): string {
  return getRequiredEnvVar("POLAR_ACCESS_TOKEN");
}

export function getPolarProductId(): string {
  return getRequiredEnvVar("POLAR_PRODUCT_ID");
}

export function getPolarCreditsMeterId(): string {
  return getRequiredEnvVar("POLAR_CREDITS_METER_ID");
}

export function getPolarServer(): PolarServer {
  return getRequiredEnvVar("POLAR_SERVER") as PolarServer;
}

function hasStatusCode(error: unknown): error is { statusCode: number } {
  return (
    typeof error === "object" &&
    error !== null &&
    "statusCode" in error &&
    typeof (error as any).statusCode === "number"
  );
}

type CreateCheckoutUrlParams = {
  customerExternalId: string;
  requestUrl: string;
};

const polar = createPolar({
  accessToken: getPolarAccessToken(),
  environment: getPolarServer() as PolarServer,
});

export async function createCheckoutUrl({
  customerExternalId,
  requestUrl,
}: CreateCheckoutUrlParams) {
  const result = await polar.checkouts.create({
    products: [getPolarProductId()],
    success_url: new URL("/billing/success", requestUrl).toString(),
    external_customer_id: customerExternalId,
    metadata: { source: "mantis" },
  });
  return result.url;
}
export async function createCheckoutPortalUrl({
  customerExternalId,
  requestUrl,
}: CreateCheckoutUrlParams) {
  const result = await polar.customerSessions.create({
    return_url: new URL("/billing/success", requestUrl).toString(),
    external_customer_id: customerExternalId,
  });
  return result.customer_portal_url;
}

export async function getCustomerCredits(customerExternalId: string) {
  try {
    const customerState =
      await polar.customers.getStateExternal(customerExternalId);
    const meterId = getPolarCreditsMeterId();

    const creditsMeter = customerState.active_meters.find(
      (meter) => meter.meter_id === meterId,
    );

    if (!creditsMeter) {
      console.warn(
        `No active credits meter found for customer ${customerExternalId}`,
      );

      return 0;
    }

    return creditsMeter.balance;
  } catch (error) {
    console.error(
      `Error fetching customer credits for ${customerExternalId}:`,
      error,
    );

    throw error;
  }
}

type IngestUsageParams = {
  customerExternalId: string;
  eventId: string;
  creditsUsed: number;
};

export async function ingestUsage({
  customerExternalId,
  eventId,
  creditsUsed,
}: IngestUsageParams) {
  if (creditsUsed <= 0) {
    return 0;
  }

  await polar.events.ingest({
    events: [
      {
        name: "mantis_usage",
        external_id: eventId,
        external_customer_id: customerExternalId,
        metadata: { "credits" : creditsUsed },
      },
    ],
  });
}
