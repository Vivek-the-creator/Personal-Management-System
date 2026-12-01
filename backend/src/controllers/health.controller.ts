import { Request, Response } from "express";
import { config } from "../config/env";
import { prisma } from "../config/prisma";
import { createResponse } from "../utils/response";
import { HealthCheckData } from "../types/api.types";

export async function getHealth(_req: Request, res: Response): Promise<void> {
  let dbConnected = false;
  try {
    await prisma.$queryRaw`SELECT 1`;
    dbConnected = true;
  } catch {
    dbConnected = false;
  }

  const data: HealthCheckData & { database: string } = {
    status: dbConnected ? "healthy" : "degraded",
    version: "1.0.0",
    environment: config.env,
    uptime: Math.floor(process.uptime()),
    database: dbConnected ? "connected" : "disconnected",
  };

  res
    .status(dbConnected ? 200 : 503)
    .json(createResponse(dbConnected, dbConnected ? "Server is healthy" : "Database unreachable", data));
}
