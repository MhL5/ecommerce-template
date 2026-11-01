type OrpcContext = {
  headers: Headers;
  /** "external" for requests through the /rpc and /api routes, "internal" for the server-side router client. */
  source: "external" | "internal";
};

export type { OrpcContext };
