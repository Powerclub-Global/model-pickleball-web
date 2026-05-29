// Per-brand Shopify Storefront API client.
//
// Each brand owns its own Shopify store. Credentials live on
// mp_brand.shopify_domain + mp_brand.shopify_storefront_token. Callers
// pass them in; we don't read env at the module level.
//
// Storefront API version pinned to 2024-10 (last stable as of build).

export class ShopifyError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly errors?: unknown,
  ) {
    super(message);
    this.name = 'ShopifyError';
  }
}

export type ShopifyProduct = {
  id: string;
  title: string;
  handle: string;
  featuredImageUrl: string | null;
  variants: Array<{
    id: string;
    title: string;
    priceCents: number | null;
    availableForSale: boolean;
  }>;
};

type StorefrontResponse<T> = {
  data?: T;
  errors?: Array<{ message: string }>;
};

const PRODUCTS_QUERY = /* GraphQL */ `
  query MpProducts($cursor: String) {
    products(first: 50, after: $cursor) {
      pageInfo {
        hasNextPage
        endCursor
      }
      edges {
        node {
          id
          title
          handle
          featuredImage {
            url
          }
          variants(first: 50) {
            edges {
              node {
                id
                title
                availableForSale
                price {
                  amount
                  currencyCode
                }
              }
            }
          }
        }
      }
    }
  }
`;

type ProductsQueryResult = {
  products: {
    pageInfo: { hasNextPage: boolean; endCursor: string | null };
    edges: Array<{
      node: {
        id: string;
        title: string;
        handle: string;
        featuredImage: { url: string } | null;
        variants: {
          edges: Array<{
            node: {
              id: string;
              title: string;
              availableForSale: boolean;
              price: { amount: string; currencyCode: string };
            };
          }>;
        };
      };
    }>;
  };
};

function priceToCents(amount: string): number | null {
  const n = Number(amount);
  if (!Number.isFinite(n)) return null;
  return Math.round(n * 100);
}

async function storefrontFetch<T>(opts: {
  domain: string;
  token: string;
  query: string;
  variables?: Record<string, unknown>;
}): Promise<T> {
  const url = `https://${opts.domain}/api/2024-10/graphql.json`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-shopify-storefront-access-token': opts.token,
    },
    body: JSON.stringify({ query: opts.query, variables: opts.variables ?? {} }),
  });
  const body = (await res.json().catch(() => null)) as StorefrontResponse<T> | null;
  if (!res.ok || !body || body.errors?.length) {
    throw new ShopifyError(
      body?.errors?.[0]?.message ?? `Shopify ${res.status}`,
      res.status,
      body?.errors,
    );
  }
  if (!body.data) throw new ShopifyError('empty response', res.status);
  return body.data;
}

export async function listProducts(opts: {
  domain: string;
  token: string;
}): Promise<ShopifyProduct[]> {
  const out: ShopifyProduct[] = [];
  let cursor: string | null = null;
  while (true) {
    const data: ProductsQueryResult = await storefrontFetch<ProductsQueryResult>({
      domain: opts.domain,
      token: opts.token,
      query: PRODUCTS_QUERY,
      variables: { cursor },
    });
    for (const edge of data.products.edges) {
      const n = edge.node;
      out.push({
        id: n.id,
        title: n.title,
        handle: n.handle,
        featuredImageUrl: n.featuredImage?.url ?? null,
        variants: n.variants.edges.map((v) => ({
          id: v.node.id,
          title: v.node.title,
          priceCents: priceToCents(v.node.price.amount),
          availableForSale: v.node.availableForSale,
        })),
      });
    }
    if (!data.products.pageInfo.hasNextPage || !data.products.pageInfo.endCursor) break;
    cursor = data.products.pageInfo.endCursor;
    if (out.length > 5000) break; // safety
  }
  return out;
}
