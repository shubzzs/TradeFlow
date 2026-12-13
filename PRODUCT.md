# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The primary user is a developer or learner testing the TradeFlow simulator locally. This is inferred from the provided PowerShell API walkthrough and local PostgreSQL setup.

## Product Purpose

TradeFlow demonstrates an order-management workflow with isolated simulated accounts, deterministic synthetic instruments, and visible order lifecycle events. Success means a learner can submit an order and clearly understand its effect on simulated cash, positions, and order status.

## Positioning

An educational order-management simulator that makes the mechanics and lifecycle of orders inspectable without connecting to a broker, exchange, live market, or real funds.

## Operating Context

Users run the API and worker with a local PostgreSQL database and inspect results from a browser or API client. The dashboard is a web interface over the existing local API.

## Capabilities and Constraints

- Users can register or log in, inspect seeded instruments and their fixed simulated prices, view account cash and positions, submit market or limit buy/sell orders, inspect order history and lifecycle events, and cancel eligible queued orders.
- Financial values are represented as decimal strings at API boundaries.
- Limit orders are evaluated once against seeded prices; non-executable orders are rejected.
- The product is educational only. It must not imply live prices, live trading, brokerage connectivity, investment advice, or real-money account activity.
- The dashboard must preserve the existing API and simulator behavior.

## Brand Commitments

The product name is TradeFlow. No visual identity, logo, or typography commitment has been established.

## Evidence on Hand

- The backend API, OpenAPI document, seeded instrument list, account endpoint, order submission endpoint, and order event timeline are implemented in this repository.
- A user-confirmed market buy completed as `FILLED`, and the account response showed the corresponding simulated cash deduction and position.
- No production customers, real-market data, or commercial performance claims are established; do not invent them.

## Product Principles

- Keep simulation boundaries explicit.
- Make order state and its effects inspectable.
- Use the backend as the source of truth for balances and order status.
- Preserve decimal-safe handling of financial values.
