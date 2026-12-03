// Loading env at boot makes a misconfigured server exit immediately (Docker shows it
// restarting, with the reason in the logs) instead of answering every request with a 500.
export async function validateEnvOrExit() {
  try {
    await import("./lib/env");
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  }
}
