import type { Request, Response, NextFunction } from "express";
import * as photoService from "../services/photo.service";

export async function uploadPhotoFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    const photoId = req.params.id;
    const variant = req.query.variant === "thumbnail" ? "thumbnail" : "original";
    const mimeType = (req.headers["content-type"] || "image/jpeg").split(";")[0].trim().toLowerCase();
    const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || "");

    const data = await photoService.uploadPhotoBinary({
      userId: req.user.sub,
      photoId,
      variant,
      mimeType,
      buffer,
    });

    res.json({
      success: true,
      message: "Photo uploaded",
      data,
    });
  } catch (err) {
    next(err);
  }
}

export async function downloadPhotoFile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ success: false, message: "Unauthorized" });
      return;
    }

    const photoId = req.params.id;
    const variant = req.query.variant === "thumbnail" ? "thumbnail" : "original";

    const { buffer, mimeType } = await photoService.getPhotoBinary({
      userId: req.user.sub,
      photoId,
      variant,
    });

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "private, max-age=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(buffer);
  } catch (err) {
    next(err);
  }
}
