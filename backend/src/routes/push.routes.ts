import { Router } from "express";
import rateLimit from "express-rate-limit";
import { z } from "zod";
import {
  getPushStatus,
  listPushDevices,
  removePushDevice,
  sendTestPush,
  subscribePush,
  unsubscribePush,
} from "../controllers/push.controller";
import { requireAuth } from "../middlewares/auth.middleware";
import { validate } from "../middlewares/validate.middleware";

const router = Router();

router.use(requireAuth);

const pushActionLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: "Too many push notification requests. Please wait." },
});

const subscribeSchema = z.object({
  endpoint: z.string().url("Invalid push endpoint URL"),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  userAgent: z.string().max(512).optional(),
});

const unsubscribeSchema = z.object({
  endpoint: z.string().min(1),
});

router.get("/status", getPushStatus);
router.get("/devices", listPushDevices);
router.post("/subscribe", pushActionLimiter, validate(subscribeSchema), subscribePush);
router.delete("/subscribe", pushActionLimiter, validate(unsubscribeSchema), unsubscribePush);
router.delete("/devices/:id", pushActionLimiter, removePushDevice);
router.post("/test", pushActionLimiter, sendTestPush);

export default router;
