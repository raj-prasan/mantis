import open from "open";
import { apiClient } from "./api-client";
import { getErrorMessage } from "./http-errors";

export async function openUpgradeCheckout() {
  try {
    const response = await apiClient.billing.checkout.$post();
    if (!response.ok) {
      const errorMessage = await getErrorMessage(response);
      throw new Error(`${errorMessage}`);
    }

    const data = await response.json();
    if (data.url) {
      await open(data.url);
    } else {
      throw new Error(await getErrorMessage(response));
    }
  } catch (error) {
    throw new Error(` ${error instanceof Error ? error.message : String(error)}`);
  }
}
export async function openBillingPortal() {
  try {
    const response = await apiClient.billing.portal.$post();
    if (!response.ok) {
      const errorMessage = await getErrorMessage(response);
      throw new Error(`${errorMessage}`);
    }

    const data = await response.json();
    if (data.url) {
      await open(data.url);
    } else {
      throw new Error(await getErrorMessage(response));
    }
  } catch (error) {
    throw new Error(` ${error instanceof Error ? error.message : String(error)}`);
  }
}
