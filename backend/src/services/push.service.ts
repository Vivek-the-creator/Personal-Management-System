import webPush from "web-push";
import { prisma } from "../config/prisma";
import { AppError } from "../middlewares/error.middleware";
import { logger } from "../utils/logger";
import type { PushStatusDTO, PushSubscriptionBody } from "../types/api.types";

let vapidKeys = {
  publicKey: process.env.VAPID_PUBLIC_KEY || "",
  privateKey: process.env.VAPID_PRIVATE_KEY || "",
};

// Auto-generate VAPID keys only for local development when not provided
if (!vapidKeys.publicKey || !vapidKeys.privateKey) {
  if (process.env.NODE_ENV === "production") {
    logger.error(
      "[Push] VAPID_PUBLIC_KEY and VAPID_PRIVATE_KEY must be configured in production! Falling back to ephemeral keys will invalidate subscriptions on restart."
    );
  }
  const generated = webPush.generateVAPIDKeys();
  vapidKeys = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
  };
}

// Configure web-push details
webPush.setVapidDetails(
  process.env.VAPID_SUBJECT || "mailto:support@doodo.app",
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

export function getVapidPublicKey(): string {
  return vapidKeys.publicKey;
}

export async function getPushStatus(userId: string): Promise<PushStatusDTO> {
  const count = await prisma.pushSubscription.count({
    where: { userId },
  });

  return {
    hasSubscription: count > 0,
    vapidPublicKey: vapidKeys.publicKey,
    subscriptionCount: count,
  };
}

export interface PushDeviceDTO {
  id: string;
  userAgent: string | null;
  endpointHost: string;
  createdAt: string;
  updatedAt: string;
}

export async function listPushSubscriptions(userId: string): Promise<PushDeviceDTO[]> {
  const rows = await prisma.pushSubscription.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
  });

  return rows.map((row) => {
    let endpointHost = "push-endpoint";
    try {
      endpointHost = new URL(row.endpoint).hostname;
    } catch {
      // Keep fallback
    }
    return {
      id: row.id,
      userAgent: row.userAgent,
      endpointHost,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

export async function savePushSubscription(
  userId: string,
  body: PushSubscriptionBody
): Promise<void> {
  if (!body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
    throw new AppError(400, "Invalid push subscription body");
  }

  await prisma.pushSubscription.upsert({
    where: { endpoint: body.endpoint },
    create: {
      userId,
      endpoint: body.endpoint,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      userAgent: body.userAgent || null,
    },
    update: {
      userId,
      p256dh: body.keys.p256dh,
      auth: body.keys.auth,
      userAgent: body.userAgent || null,
    },
  });
}

export async function deletePushSubscription(
  userId: string,
  endpoint: string
): Promise<void> {
  await prisma.pushSubscription.deleteMany({
    where: { userId, endpoint },
  });
}

export async function deletePushSubscriptionById(
  userId: string,
  id: string
): Promise<void> {
  const deleted = await prisma.pushSubscription.deleteMany({
    where: { id, userId },
  });
  if (deleted.count === 0) {
    throw new AppError(404, "Push device subscription not found");
  }
}

async function sendWithRetry(
  sub: { endpoint: string; p256dh: string; auth: string },
  notificationPayload: string
): Promise<void> {
  const pushConfig = {
    endpoint: sub.endpoint,
    keys: {
      p256dh: sub.p256dh,
      auth: sub.auth,
    },
  };

  try {
    await webPush.sendNotification(pushConfig, notificationPayload);
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    // Do not retry permanent 4xx errors (e.g. 404/410 expired)
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      throw err;
    }
    // Single transient retry after 500ms
    await new Promise((resolve) => setTimeout(resolve, 500));
    await webPush.sendNotification(pushConfig, notificationPayload);
  }
}

export async function sendPushNotificationToUser(
  userId: string,
  payload: {
    title: string;
    body: string;
    icon?: string;
    tag?: string;
    data?: Record<string, unknown>;
  }
): Promise<{ sent: number; failed: number }> {
  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  if (subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }

  const notificationPayload = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || "/icon-192.png",
    badge: "/badge-96.png",
    tag: payload.tag || "doodo-reminder",
    data: payload.data || { url: "/calendar" },
  });

  let sent = 0;
  let failed = 0;

  for (const sub of subscriptions) {
    try {
      await sendWithRetry(sub, notificationPayload);
      sent++;
    } catch (err: unknown) {
      failed++;
      const statusCode = (err as { statusCode?: number })?.statusCode;
      if (statusCode === 410 || statusCode === 404) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
      }
    }
  }

  return { sent, failed };
}
