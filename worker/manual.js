// Optional operator action. Never send the secret to the client or accept it in a URL.
const headers = {
  "Content-Type": "text/html; charset=utf-8",
  "Cache-Control": "private, no-store",
  "Content-Security-Policy":
    "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "X-Robots-Tag": "noindex, nofollow",
};
function page(message, status = 200, form = false) {
  return new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Gridwatch · Manual collection</title>
<style>
*{box-sizing:border-box}body{background:#f2f6fb;color:#172a46;font:16px/1.55 system-ui,sans-serif;margin:0}
main{max-width:490px;margin:10vh auto;padding:26px}article{background:white;border:1px solid #dde5ec;border-radius:16px;padding:24px}
h1{font-size:25px;margin:14px 0 8px;letter-spacing:-.7px}b,a{color:#304dc7}p{color:#425978;margin:10px 0}
button,input{border-radius:8px;width:100%;font:inherit;padding:12px;border:1px solid #a9bcd3;margin:6px 0 12px}
label{font-size:14px;font-weight:600}button{color:white;background:#344fd0;border:0;font-weight:600;cursor:pointer}
footer{font-size:14px;padding-top:18px;display:flex;gap:18px}small{color:#536984;display:block}
</style></head><body><main><article><b>Gridwatch</b><h1>Manual collection</h1><p>${message}</p>
${form ? `<form action="/manual" method="post" autocomplete="off"><label>Manual refresh key<input type="password" name="key" required minlength="32" maxlength="128" autocomplete="off"></label><button type="submit">Fetch now</button></form><small>One collection across three utilities and weather. Respects provider cooldowns. Scheduled collection settings stay unchanged.</small>` : ""}
<footer><a href="/api/v1/health">Health</a><a href="/api/v1/history">History</a><a href="/latest.json">Latest JSON</a></footer></article></main></body></html>`,
    { status, headers },
  );
}
export async function manual(req, env, refresh, mode) {
  const url = new URL(req.url);
  const key = env.MANUAL_REFRESH_KEY;
  if (
    url.protocol !== "https:" ||
    url.search ||
    typeof key !== "string" ||
    !/^[!-~]{32,128}$/.test(key)
  )
    return page(
      "Manual collection is disabled. Configure a separate 32–128 character secret named MANUAL_REFRESH_KEY in Worker settings.",
      403,
    );
  if (req.method === "GET")
    return page(
      "Scheduled collection is " +
        mode +
        ". Enter your separate manual key. Never use your Cloudflare login or API token here.",
      200,
      true,
    );
  if (req.method !== "POST") return page("Use the manual form.", 405);
  if (
    req.headers.get("Origin") !== url.origin ||
    req.headers.get("Content-Type")?.split(";")[0] !==
      "application/x-www-form-urlencoded" ||
    !(
      Number(req.headers.get("Content-Length")) > 0 &&
      Number(req.headers.get("Content-Length")) <= 512
    )
  )
    return page("Open the form directly on this Worker and try again.", 403);
  const submitted = new URLSearchParams(await req.text()).get("key") ?? "";
  const digest = (value) =>
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  if (
    !crypto.subtle.timingSafeEqual(await digest(key), await digest(submitted))
  )
    return page("Invalid manual key. No collection started.", 403);
  try {
    const result = await refresh(env.DB);
    if (!result)
      return page(
        "Skipped. Another collection is in progress or the previous check was less than 14 minutes ago. See Health.",
        409,
      );
    return page(
      "Snapshot saved at " +
        new Date(result.checked).toISOString() +
        ". " +
        result.reporting +
        " of 3 utility feeds reported. Scheduled collection is " +
        mode +
        ".",
    );
  } catch {
    return page(
      "Collection did not complete normally. Check Health and Worker logs before retrying. A failed-feed snapshot may have been saved.",
      503,
    );
  }
}
