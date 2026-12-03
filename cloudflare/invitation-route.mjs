const invitationPath = "/invitation/";
const pagesOrigin = new URL("https://onoff-co.github.io/onoff-introduction/");
const assetPath = /^(?:assets|css|js)\/(?:[a-z0-9_.\-/]|%20|%[89a-f][0-9a-f])+$/i;
const forwardedAssetHeaders = ["range", "if-range", "if-modified-since", "if-none-match"];

function serveInvitationHtml(response) {
  const rewriter = new HTMLRewriter();

  for (const attribute of ["href", "src", "poster"]) {
    rewriter.on(`[${attribute}]`, {
      element(element) {
        const value = element.getAttribute(attribute);
        if (value?.startsWith("../")) {
          element.setAttribute(attribute, `./${value.slice(3)}`);
        }
      },
    });
  }

  return rewriter.transform(response);
}

export default {
  async fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405, headers: { Allow: "GET, HEAD" } });
    }

    const url = new URL(request.url);
    if (url.pathname === invitationPath.slice(0, -1)) {
      url.pathname = invitationPath;
      return Response.redirect(url, 308);
    }
    if (!url.pathname.startsWith(invitationPath)) {
      return new Response("Not found", { status: 404 });
    }

    const path = url.pathname.slice(invitationPath.length);
    const upstream = new URL(path || "pages/index.html", pagesOrigin);
    if (path && (!assetPath.test(path) || !upstream.pathname.startsWith(pagesOrigin.pathname))) {
      return new Response("Not found", { status: 404 });
    }
    upstream.search = url.search;

    const headers = new Headers();
    if (path) {
      for (const name of forwardedAssetHeaders) {
        const value = request.headers.get(name);
        if (value !== null) headers.set(name, value);
      }
    }

    const response = await fetch(upstream, { method: request.method, headers, redirect: "manual" });
    if (response.status >= 300 && response.status < 400 && response.status !== 304) {
      return new Response("Invitation source redirected", { status: 502 });
    }
    if (path || !response.ok || request.method === "HEAD") return response;

    return serveInvitationHtml(response);
  },
};
