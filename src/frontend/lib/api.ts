"use client";

import { getToken } from "./auth";

const BASE = "/api/v1";

export class ApiError extends Error {
  code: string;
  status: number;
  constructor(message: string, code: string, status: number) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

async function request<T>(
  method: string,
  path: string,
  body?: unknown,
  extraHeaders: Record<string, string> = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...extraHeaders,
  };
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      data?.error?.message ?? `HTTP ${res.status}`,
      data?.error?.code ?? "UNKNOWN",
      res.status
    );
  }
  return data as T;
}

// ── Types ─────────────────────────────────────────────

export interface AuthResponse {
  user: { id: string; email: string };
  token: string;
  tokenType: string;
}

export interface Instrument {
  symbol: string;
  name: string;
  price: string;
}

export interface Position {
  symbol: string;
  quantity: string;
  reservedQuantity: string;
  availableQuantity: string;
}

export interface Account {
  cashBalance: string;
  cashReserved: string;
  availableCash: string;
  positions: Position[];
}

export interface Order {
  id: string;
  symbol: string;
  side: "BUY" | "SELL";
  type: "MARKET" | "LIMIT";
  quantity: string;
  limitPrice: string | null;
  status: "ACCEPTED" | "PROCESSING" | "FILLED" | "REJECTED" | "CANCELLED";
  rejectionCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderEvent {
  type: string;
  details: Record<string, unknown>;
  createdAt: string;
}

export interface OrderDetail extends Order {
  events: OrderEvent[];
  execution?: {
    quantity: string;
    price: string;
    fee: string;
    executedAt: string;
  };
}

export interface CreateOrderPayload {
  symbol: string;
  side: "BUY" | "SELL";
  type: "MARKET" | "LIMIT";
  quantity: string;
  limitPrice?: string;
}

// ── API calls ─────────────────────────────────────────

export const api = {
  async register(email: string, password: string): Promise<AuthResponse> {
    return request("POST", "/auth/register", { email, password });
  },

  async login(email: string, password: string): Promise<AuthResponse> {
    return request("POST", "/auth/login", { email, password });
  },

  async getAccount(): Promise<Account> {
    return request("GET", "/account");
  },

  async getInstruments(): Promise<{ instruments: Instrument[] }> {
    return request("GET", "/instruments");
  },

  async submitOrder(
    payload: CreateOrderPayload,
    idempotencyKey: string
  ): Promise<{ order: Order }> {
    return request("POST", "/orders", payload, {
      "Idempotency-Key": idempotencyKey,
    });
  },

  async listOrders(
    limit = 50,
    cursor?: string
  ): Promise<{ orders: Order[]; nextCursor: string | null }> {
    const params = new URLSearchParams({ limit: String(limit) });
    if (cursor) params.set("cursor", cursor);
    return request("GET", `/orders?${params}`);
  },

  async getOrder(orderId: string): Promise<OrderDetail> {
    return request("GET", `/orders/${orderId}`);
  },

  async cancelOrder(orderId: string): Promise<{ order: Order }> {
    return request("POST", `/orders/${orderId}/cancel`);
  },
};
