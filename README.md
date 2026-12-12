# retail-software-factories
Building Retail Software Factories to develop retail management

This repository is a high-level starting structure for an agentic software factory
that develops and maintains retail microservices. The directories are placeholders;
there are no implemented services, agents, or deployment pipelines yet.

## Repository structure

```text
services/
  cart/           Shopping carts and their items
  orders/         Order lifecycle and fulfillment coordination
  products/       Product catalog and product information
  payments/       Payment processing and transaction lifecycle
  inventory/      Stock availability and reservations
  customers/      Customer accounts and profiles
factory/
  agents/         Agent definitions and responsibilities
  workflows/      Development, testing, review, and release workflows
  templates/      Reusable service and delivery templates
contracts/        Shared API and event contracts between services
platform/         Shared runtime capabilities such as observability and identity
infrastructure/   Deployment and environment configuration
system-design/    Topic-based architecture studies and design tradeoffs
```

Each directory under `services/` represents an independently owned microservice,
not a shared database or a dependency on another service's internal code. Services
communicate through versioned APIs or events defined in `contracts/`. The `factory/`
directories are intended for the agents, workflows, and templates used to build and
maintain those services, with human review and appropriate security controls.

## System design

Start with the [system design index](system-design/README.md) for topic-based
architecture studies, beginning with a [flash sale](system-design/flash-sale/01-requirements.md).
