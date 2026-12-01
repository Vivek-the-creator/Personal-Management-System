import { apiClient } from "@/lib/api-client";
import type { ApiResponse } from "@/types";

export interface PushStatus {
  hasSubscription: boolean;
  vapidPublicKey: string;
  subscriptionCount: number;
}

export interface PushDevice {
  id: string;
  userAgent: string | null;
  endpointHost: string;
  createdAt: string;
  updatedAt: string;
}

export async function getPushStatus(): Promise<PushStatus> {
  const res = await apiClient.get<ApiResponse<PushStatus>>("/push/status");
  return (
    res.data ?? {
      hasSubscription: false,
      vapidPublicKey: "",
      subscriptionCount: 0,
    }
  );
}

export async function listPushDevices(): Promise<PushDevice[]> {
  const res = await apiClient.get<ApiResponse<PushDevice[]>>("/push/devices");
  return res.data ?? [];
}

export async function subscribePush(subscription: PushSubscriptionJSON): Promise<void> {
  await apiClient.post("/push/subscribe", {
    endpoint: subscription.endpoint,
    keys: subscription.keys,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : undefined,
  });
}

export async function unsubscribePush(endpoint: string): Promise<void> {
  await apiClient.delete("/push/subscribe", { endpoint });
}

export async function removePushDevice(id: string): Promise<void> {
  await apiClient.delete(`/push/devices/${encodeURIComponent(id)}`);
}

export async function sendTestPush(): Promise<{ sent: number; failed: number }> {
  const res = await apiClient.post<ApiResponse<{ sent: number; failed: number }>>("/push/test");
  return res.data ?? { sent: 0, failed: 0 };
}
