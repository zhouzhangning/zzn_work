// Only the production Pages hostname may forward requests to the private Worker.
export default {
  fetch(request, env) {
    const url = new URL(request.url);
    const local = url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname);
    if (!local && url.origin !== 'https://zznw.pages.dev') {
      return new Response('Not found', { status: 404 });
    }
    return env.ORBIT.fetch(request);
  }
};
