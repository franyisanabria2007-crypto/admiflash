/**
 * Cloudflare Worker opcional para reenviar alertas a WhatsApp (CallMeBot) + ntfy.sh
 * sin problemas de CORS y sin exponer tu API Key en el HTML del navegador.
 *
 * Variables de entorno (Secrets) recomendadas en Cloudflare Workers:
 *   CALLMEBOT_PHONE   = "584141596653"
 *   CALLMEBOT_APIKEY  = "tu_api_key_de_callmebot"
 *   NTFY_TOPIC        = "pf-nirgua-admin-xxxxxx"
 *   NOTIFY_SECRET     = "una_clave_larga_secreta"
 *
 * En tu panel Admin -> Alertas & WS -> Proveedor WhatsApp -> "Webhook JSON":
 *   URL:   https://tu-worker.workers.dev/notify
 *   Token: Bearer una_clave_larga_secreta
 */

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization'
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    if (url.pathname !== '/notify' || request.method !== 'POST') {
      return new Response(JSON.stringify({ ok: false, error: 'Ruta no encontrada' }), {
        status: 404,
        headers: { ...cors, 'Content-Type': 'application/json' }
      });
    }

    if (env.NOTIFY_SECRET) {
      const auth = request.headers.get('Authorization') || '';
      if (auth !== `Bearer ${env.NOTIFY_SECRET}`) {
        return new Response(JSON.stringify({ ok: false, error: 'No autorizado' }), {
          status: 401,
          headers: { ...cors, 'Content-Type': 'application/json' }
        });
      }
    }

    const payload = await request.json().catch(() => ({}));
    const title = String(payload.title || 'Pedidos Flash Admin');
    const message = String(payload.message || 'Nuevo movimiento');
    const text = String(payload.text || `*${title}*\n${message}`);
    const phone = String(payload.phone || env.CALLMEBOT_PHONE || '').replace(/\D/g, '');
    const results = { whatsapp: false, ntfy: false };

    if (phone && env.CALLMEBOT_APIKEY) {
      const waUrl =
        `https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}` +
        `&text=${encodeURIComponent(text)}` +
        `&apikey=${encodeURIComponent(env.CALLMEBOT_APIKEY)}`;
      const waRes = await fetch(waUrl).catch(() => null);
      results.whatsapp = Boolean(waRes && waRes.ok);
    }

    if (env.NTFY_TOPIC) {
      const ntfyRes = await fetch(`https://ntfy.sh/${encodeURIComponent(env.NTFY_TOPIC)}`, {
        method: 'POST',
        headers: {
          'Title': title.replace(/[^\x20-\x7E]/g, '').trim() || 'Pedidos Flash Admin',
          'Priority': payload.urgente ? '5' : '3',
          'Tags': payload.urgente ? 'rotating_light' : 'bell'
        },
        body: `${title}\n${message}`
      }).catch(() => null);
      results.ntfy = Boolean(ntfyRes && ntfyRes.ok);
    }

    return new Response(JSON.stringify({ ok: true, results }), {
      status: 200,
      headers: { ...cors, 'Content-Type': 'application/json' }
    });
  }
};
