import app from "./app";
import { config } from "./config/env";
import { logger } from "./utils/logger";
import { startReminderScheduler, stopReminderScheduler } from "./services/reminder-scheduler.service";

const server = app.listen(config.port, () => {
  logger.info(`Server running in ${config.env} mode`);
  logger.info(`Listening on http://localhost:${config.port}`);
  logger.info(`API available at http://localhost:${config.port}/api/v1`);
  startReminderScheduler();
});

function shutdown(signal: string) {
  logger.info(`${signal} received, shutting down gracefully`);
  stopReminderScheduler();
  server.close(() => process.exit(0));
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled Promise Rejection", { reason });
  server.close(() => process.exit(1));
});
