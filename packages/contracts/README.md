# @stockflow/contracts

The shared TypeScript and Zod contract package used by the StockFlow API and web
application.

## Contents

- Zod request schemas for authentication, organization creation, product
  listing and mutations, and checkout.
- Input and parsed-output types inferred from those schemas.
- Public response DTOs for users, products, stock movements, sales, and the
  dashboard.

## Usage

Import runtime schemas and types from `@stockflow/contracts`:

```ts
import { createProductSchema } from "@stockflow/contracts";
import type { CreateProductRequest, ProductDto } from "@stockflow/contracts";
```

The API validates untrusted requests with the exported schemas. The web
application uses the corresponding request and response types so both sides
share one contract definition.

## Development

Build the package with:

```sh
pnpm --filter @stockflow/contracts build
```

The API and web build scripts build this package before compiling or bundling
their own code. Do not import files from the package's `src` or `dist`
directories directly; use the package export.
