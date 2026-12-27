interface Env {
  API_ORIGIN?: string;
  ALLOW_INSECURE_LOCAL_API?: string;
}

export const onRequest = async (context: {
  request: Request;
  env: Env;
}): Promise<Response> => {
  const configuredOrigin = context.env.API_ORIGIN;

  if (!configuredOrigin) {
    return new Response("StockFlow API is not configured.", { status: 503 });
  }

  let apiOrigin: URL;

  try {
    apiOrigin = new URL(configuredOrigin);
  } catch {
    return new Response("StockFlow API configuration is invalid.", {
      status: 500,
    });
  }

  const isLocalDevelopmentOrigin =
    context.env.ALLOW_INSECURE_LOCAL_API === "true" &&
    apiOrigin.protocol === "http:" &&
    (apiOrigin.hostname === "localhost" ||
      apiOrigin.hostname === "127.0.0.1");
  if (
    (apiOrigin.protocol !== "https:" && !isLocalDevelopmentOrigin) ||
    apiOrigin.username !== "" ||
    apiOrigin.password !== ""
  ) {
    return new Response("StockFlow API configuration is invalid.", {
      status: 500,
    });
  }

  const upstreamUrl = new URL(context.request.url);
  upstreamUrl.protocol = apiOrigin.protocol;
  upstreamUrl.host = apiOrigin.host;

  return fetch(new Request(upstreamUrl, context.request));
};
