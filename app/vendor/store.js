// Public store endpoints only. Check every redirect before following it.
const hosts = new Set(["play.google.com", "itunes.apple.com", "search.itunes.apple.com", "apps.apple.com"]);
const maxBytes = 12 * 1024 * 1024;
export async function storeText(input, {method = "GET", headers = {}, body} = {}) {
  let url = new URL(input);
  const signal = AbortSignal.timeout(18000);
  for (let hop=0; hop<4; hop++) {
    if(url.protocol !== "https:" || url.port || url.username || url.password || !hosts.has(url.hostname))
      throw new Error("Untrusted store address");
    const response = await fetch(url, {method,headers,body,redirect:"manual",signal});
    if (response.status >= 300 && response.status < 400 && method === "GET" && response.headers.has("location")) {
      await response.body?.cancel();
      url = new URL(response.headers.get("location"), url);
      continue;
    }
    if (!response.ok || !response.body || Number(response.headers.get("content-length")) > maxBytes) {
      await response.body?.cancel();
      throw new Error(`Store unavailable (${response.status})`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let result="", length=0;
    for(;;) {
      const {value,done} = await reader.read();
      if(done) return result + decoder.decode();
      length += value.byteLength;
      if(length > maxBytes) {
        await reader.cancel();
        throw new Error("Store response too large");
      }
      result += decoder.decode(value,{stream:true});
    }
  }
  throw new Error("Too many store redirects");
}
