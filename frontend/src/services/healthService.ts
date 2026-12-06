import type { HealthResponse } from "../types/health";
import { resolveApiUrl } from "./apiClient";

export class HealthCheckError extends Error {
  public readonly statusCode: number;
  public readonly payload?: HealthResponse;

  constructor(message: string, statusCode: number, payload?: HealthResponse) {
    super(message);
    this.name = "HealthCheckError";
    this.statusCode = statusCode;
    this.payload = payload;
  }
}

export async function fetchHealth(): Promise<HealthResponse> {
  const response = await fetch(resolveApiUrl("/api/v1/health"), {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
    credentials: "include",
  });

  const data = (await response.json()) as HealthResponse;
  if (!response.ok) {
    throw new HealthCheckError(
      `Health check returned HTTP ${response.status}`,
      response.status,
      data,
    );
  }
  return data;
}
