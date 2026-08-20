import { subscribe, subscriberCount } from "@/lib/liveHub";
import { clientKey, rateLimit } from "@/lib/rateLimit";

/** SSE는 응답을 끊지 않고 계속 흘려보내야 하므로 캐시/정적화를 모두 끈다 */
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const fetchCache = "force-no-store";

/**
 * SSE 연결 하나가 함수 인스턴스를 maxDuration만큼 붙잡아둔다.
 * 연결 수 자체에 상한을 두고, 같은 클라이언트가 연결을 계속 새로 열어
 * 재연결 폭주를 일으키는 것도 별도로 제한한다.
 */
const MAX_SUBSCRIBERS = 200;
const CONNECT_RATE_LIMIT = 20;
const CONNECT_RATE_WINDOW_MS = 60_000;
/**
 * Vercel Hobby의 함수 최대 실행 시간(5분)에 맞춘다.
 * 여기서 끊겨도 EventSource가 자동으로 재연결하므로 화면은 이어진다.
 * 다만 Hobby에서는 SSE가 인스턴스를 계속 붙잡아 무료 한도를 빠르게 소모하므로,
 * 프로덕션 기본 갱신 방식은 폴링이다 (NEXT_PUBLIC_LIVE_MODE 참고).
 */
export const maxDuration = 300;

const HEARTBEAT_MS = 25_000;

/**
 * GET /api/stream — 서버가 새 기사를 감지하는 즉시 밀어주는 SSE 엔드포인트.
 * 클라이언트는 EventSource로 연결만 해두면 되고, 폴링하지 않는다.
 */
export async function GET(request: Request) {
  const { ok } = rateLimit(`stream:${clientKey(request)}`, CONNECT_RATE_LIMIT, CONNECT_RATE_WINDOW_MS);
  if (!ok) {
    return new Response("Too many connection attempts", { status: 429 });
  }
  if (subscriberCount() >= MAX_SUBSCRIBERS) {
    return new Response("Too many connections", { status: 503 });
  }

  const encoder = new TextEncoder();

  let unsubscribe: (() => void) | null = null;
  let heartbeat: NodeJS.Timeout | null = null;

  const stream = new ReadableStream({
    async start(controller) {
      let closed = false;

      const write = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          closed = true;
        }
      };

      const cleanup = () => {
        if (closed) return;
        closed = true;
        if (heartbeat) clearInterval(heartbeat);
        unsubscribe?.();
        try {
          controller.close();
        } catch {
          /* 이미 닫힘 */
        }
      };

      request.signal.addEventListener("abort", cleanup);

      // 재연결 간격 힌트 (브라우저가 끊겼을 때 이 간격으로 자동 재연결)
      write("retry: 3000\n\n");

      // 프록시가 유휴 연결을 끊지 않도록 주기적으로 주석 라인을 보낸다
      heartbeat = setInterval(() => write(`: ping ${Date.now()}\n\n`), HEARTBEAT_MS);

      try {
        unsubscribe = await subscribe((payload) => {
          write(`event: ${payload.type}\ndata: ${JSON.stringify(payload)}\n\n`);
        });
      } catch (error) {
        console.error("[api/stream] 구독 실패", error);
        write(`event: error\ndata: ${JSON.stringify({ message: "구독 실패" })}\n\n`);
        cleanup();
      }
    },
    cancel() {
      if (heartbeat) clearInterval(heartbeat);
      unsubscribe?.();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      // nginx 등 리버스 프록시의 버퍼링 방지
      "X-Accel-Buffering": "no",
    },
  });
}
