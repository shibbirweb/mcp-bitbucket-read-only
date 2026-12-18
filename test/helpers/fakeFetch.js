/**
 * A scripted stand-in for fetch. `routes` maps a full URL to a function that
 * returns a Response (or throws). Every call is recorded with its method and
 * headers, so tests can assert what was sent, not just what came back.
 */
export function fakeFetch(routes) {
  const calls = [];
  const fetchFunction = async (url, init) => {
    calls.push({ url: url.href, method: init.method, headers: { ...init.headers }, redirect: init.redirect, body: init.body });
    const route = routes[url.href];
    if (!route) {
      return new Response(JSON.stringify({ error: { message: `no route for ${url.href}` } }), { status: 404 });
    }
    return route(url, init);
  };
  return { fetchFunction, calls };
}

export const json = (value, status = 200) =>
  new Response(JSON.stringify(value), { status, headers: { "content-type": "application/json" } });

export const text = (value, status = 200) => new Response(value, { status });

export const redirect = (location, status = 302) => new Response(null, { status, headers: { location } });
