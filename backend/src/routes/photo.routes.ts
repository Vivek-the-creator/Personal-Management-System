import express, { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware";
import { downloadPhotoFile, uploadPhotoFile } from "../controllers/photo.controller";

const router = Router();

router.use(requireAuth);

router.put(
  "/:id/file",
  express.raw({
    type: ["image/jpeg", "image/png", "image/webp", "application/octet-stream"],
    limit: "20mb",
  }),
  uploadPhotoFile
);

router.get("/:id/file", downloadPhotoFile);

export default router;
