export async function onRequest(context) {
  const { request } = context;
  const url = new URL(request.url);
  const targetUrl = url.searchParams.get('url');

  if (!targetUrl) {
    return new Response('Missing url parameter', { status: 400 });
  }

  // Basic security: only proxy from elearning.hakka.gov.tw or localhost for development
  // 愛用 URL 解析後个 hostname 判斷，毋好對原始字串做比對：
  // `http://localhost:x@evil.example/` 對字串看起來係 localhost，實際連个係 evil.example（userinfo 繞過）。
  if (!isAllowedTarget(targetUrl)) {
    return new Response('Invalid target URL', { status: 403 });
  }

  try {
    const upstreamHeaders = {
      'User-Agent': request.headers.get('User-Agent') || 'HakSpring-Proxy',
    };
    // Firefox（特別是安卓）播音檔會用 Range 請求，愛轉給上游，毋然就收無 206 / Content-Range
    const range = request.headers.get('Range');
    if (range) upstreamHeaders['Range'] = range;
    const ifRange = request.headers.get('If-Range');
    if (ifRange) upstreamHeaders['If-Range'] = ifRange;

    const response = await fetch(targetUrl, { headers: upstreamHeaders });

    // Create a new response to modify headers
    const newResponse = new Response(response.body, response);

    // 上游 Content-Type 毋係 audio/*（例如 application/octet-stream）時，Firefox 會拒播（Chrome 會自家偵測），共佢校正做 audio/mpeg
    const ctype = newResponse.headers.get('Content-Type') || '';
    // 用 pathname 判斷，網址帶 query 抑係 .MP3 大寫都會中
    let isMp3 = false;
    try {
      isMp3 = new URL(targetUrl).pathname.toLowerCase().endsWith('.mp3');
    } catch (e) {
      /* 網址無效就毋校正 */
    }
    if (response.ok && isMp3 && !/^audio\//i.test(ctype)) {
      newResponse.headers.set('Content-Type', 'audio/mpeg');
    }
    // 上游回 206 先確定佢支援 Range，毋會對回 200 个上游謊報
    if (response.status === 206 && !newResponse.headers.has('Accept-Ranges')) {
      newResponse.headers.set('Accept-Ranges', 'bytes');
    }
    newResponse.headers.set(
      'Access-Control-Expose-Headers',
      'Content-Length, Content-Range, Accept-Ranges',
    );

    // Set permissive CORS and CORP headers
    newResponse.headers.set('Access-Control-Allow-Origin', '*');
    newResponse.headers.set('Cross-Origin-Resource-Policy', 'cross-origin');

    return newResponse;
  } catch (err) {
    // 內部錯誤訊息毋好回分呼叫者
    return new Response('Proxy error', { status: 500 });
  }
}

function isAllowedTarget(targetUrl) {
  let u;
  try {
    u = new URL(targetUrl);
  } catch (e) {
    return false;
  }
  if (u.username || u.password) return false;
  if (u.protocol === 'https:' && u.hostname === 'elearning.hakka.gov.tw' && u.port === '') return true;
  return (u.protocol === 'http:' || u.protocol === 'https:') && u.hostname === 'localhost';
}
