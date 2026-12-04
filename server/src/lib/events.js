/** Tiny progress emitter used by the SSE stream endpoint. */
export function createProgress(onEvent) {
  const started = Date.now();
  let step = 0;
  return {
    emit(stage, message, extra = {}) {
      step++;
      onEvent({ step, stage, message, at: Date.now() - started, ...extra });
    },
    get elapsed() { return Date.now() - started; }
  };
}

export function sse(res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no'
  });
  res.write(': connected\n\n');
  return {
    send(event, data) { res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`); },
    close() { try { res.end(); } catch { /* ignore */ } }
  };
}
